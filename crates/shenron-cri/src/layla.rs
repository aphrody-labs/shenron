// SPDX-License-Identifier: Apache-2.0
//! CRILAYLA, the LZSS variant CRIWARE uses inside CPK and AWB containers.
//!
//! Layout: `CRILAYLA`, `u32` LE uncompressed size (excluding the prefix), `u32` LE length of the
//! compressed bitstream, the bitstream, then the first `0x100` bytes of the file stored raw.
//! The bitstream is read backwards (last byte first, most significant bit first) and fills the
//! output from its end down to the raw prefix:
//!
//! - `0` + 8 bits: literal byte;
//! - `1` + 13 bits (`offset - 3`) + length: copy from `offset` bytes above the write cursor. The
//!   length starts at 3 and adds fields of 2, 3, 5 then 8 bits, reading the next field while the
//!   current one is saturated (the 8-bit field repeats).

use crate::{Error, Result, array_at, slice_at};
use std::collections::HashMap;

/// `CRILAYLA` magic.
pub const MAGIC: &[u8; 8] = b"CRILAYLA";
/// Bytes at the start of every file stored uncompressed after the bitstream.
pub const PREFIX_LEN: usize = 0x100;
const HEADER_LEN: usize = 0x10;
const MIN_COPY: usize = 3;
const MAX_OFFSET: usize = (1 << 13) - 1 + MIN_COPY;
const LENGTH_WIDTHS: [u32; 3] = [2, 3, 5];
const LAST_LENGTH_WIDTH: u32 = 8;
/// Hash-chain candidates examined per position by [`compress`].
const MAX_CANDIDATES: usize = 64;

fn corrupt(details: &str) -> Error {
    Error::corrupt("CRILAYLA", details)
}

/// Whether `data` starts with the CRILAYLA magic.
#[must_use]
pub fn is_compressed(data: &[u8]) -> bool {
    data.starts_with(MAGIC)
}

/// Backward, most-significant-bit-first reader over the compressed bitstream.
struct BitReader<'a> {
    data: &'a [u8],
    pos: usize,
    pool: u32,
    bits: u32,
}

impl<'a> BitReader<'a> {
    fn new(data: &'a [u8]) -> Self {
        Self { data, pos: data.len(), pool: 0, bits: 0 }
    }

    fn read(&mut self, width: u32) -> Result<u32> {
        while self.bits < width {
            self.pos = self.pos.checked_sub(1).ok_or_else(|| corrupt("bitstream exhausted"))?;
            self.pool = (self.pool << 8) | u32::from(self.data[self.pos]);
            self.bits += 8;
        }
        self.bits -= width;
        let value = (self.pool >> self.bits) & ((1 << width) - 1);
        self.pool &= (1 << self.bits) - 1;
        Ok(value)
    }
}

/// Decodes `stream` into `out[floor..]`, from the end of `out` downwards.
fn decode(stream: &[u8], out: &mut [u8], floor: usize) -> Result<()> {
    let mut bits = BitReader::new(stream);
    let mut cursor = out.len();
    while cursor > floor {
        if bits.read(1)? == 0 {
            cursor -= 1;
            out[cursor] = bits.read(8)? as u8;
            continue;
        }
        let offset = bits.read(13)? as usize + MIN_COPY;
        let mut length = MIN_COPY;
        let mut widths = LENGTH_WIDTHS.into_iter();
        loop {
            let width = widths.next().unwrap_or(LAST_LENGTH_WIDTH);
            let part = bits.read(width)?;
            length += part as usize;
            if part != (1 << width) - 1 {
                break;
            }
        }
        for _ in 0..length.min(cursor - floor) {
            cursor -= 1;
            out[cursor] = *out
                .get(cursor + offset)
                .ok_or_else(|| corrupt("back-reference beyond the end of the output"))?;
        }
    }
    Ok(())
}

/// Decompresses a CRILAYLA file (header, bitstream and raw prefix).
pub fn decompress(input: &[u8]) -> Result<Vec<u8>> {
    if !is_compressed(input) {
        return Err(Error::InvalidMagic {
            expected: MAGIC,
            found: input.get(..MAGIC.len()).unwrap_or(input).to_vec(),
        });
    }
    let size = u32::from_le_bytes(array_at(input, 8)?) as usize;
    let stream_len = u32::from_le_bytes(array_at(input, 12)?) as usize;
    let stream = slice_at(input, HEADER_LEN, stream_len)?;
    let prefix = slice_at(input, HEADER_LEN + stream_len, PREFIX_LEN)?;
    // A saturated 8-bit length field yields 255 bytes, so one input byte never expands past 256.
    if size > stream_len.saturating_mul(256) {
        return Err(corrupt("uncompressed size exceeds the bitstream capacity"));
    }
    let mut out = vec![0u8; PREFIX_LEN + size];
    out[..PREFIX_LEN].copy_from_slice(prefix);
    decode(stream, &mut out, PREFIX_LEN)?;
    Ok(out)
}

/// Decompresses a headerless CRILAYLA bitstream (no raw prefix) into `size` bytes.
pub fn decompress_raw(stream: &[u8], size: usize) -> Result<Vec<u8>> {
    if size > stream.len().saturating_mul(256) {
        return Err(corrupt("uncompressed size exceeds the bitstream capacity"));
    }
    let mut out = vec![0u8; size];
    decode(stream, &mut out, 0)?;
    Ok(out)
}

/// Forward bit sink whose bytes are reversed at the end, matching [`BitReader`].
#[derive(Default)]
struct BitWriter {
    bytes: Vec<u8>,
    acc: u8,
    len: u32,
}

impl BitWriter {
    fn write(&mut self, value: usize, width: u32) {
        for bit in (0..width).rev() {
            self.acc = (self.acc << 1) | ((value >> bit) & 1) as u8;
            self.len += 1;
            if self.len == 8 {
                self.bytes.push(self.acc);
                self.acc = 0;
                self.len = 0;
            }
        }
    }

    fn finish(mut self) -> Vec<u8> {
        if self.len > 0 {
            self.bytes.push(self.acc << (8 - self.len));
        }
        self.bytes.reverse();
        self.bytes
    }
}

fn trigram(data: &[u8], end: usize) -> Option<[u8; 3]> {
    Some([data[end], data[end.checked_sub(1)?], data[end.checked_sub(2)?]])
}

/// Longest copy for the byte at `cursor` (written downwards) among already-emitted positions.
fn longest_match(
    data: &[u8],
    cursor: usize,
    chains: &HashMap<[u8; 3], Vec<usize>>,
) -> (usize, usize) {
    let mut best = (0, 0);
    let Some(candidates) = trigram(data, cursor).and_then(|key| chains.get(&key)) else {
        return best;
    };
    let limit = cursor + 1 - PREFIX_LEN;
    for &source in candidates.iter().rev().take(MAX_CANDIDATES) {
        let offset = source - cursor;
        if offset > MAX_OFFSET {
            break;
        }
        if offset < MIN_COPY {
            continue;
        }
        let length = (0..limit).take_while(|k| data[cursor - k] == data[source - k]).count();
        if length > best.0 {
            best = (length, offset);
            if length == limit {
                break;
            }
        }
    }
    best
}

/// Compresses `data` (at least [`PREFIX_LEN`] bytes) into a CRILAYLA file with greedy
/// hash-chain matching over the 8 KiB window.
pub fn compress(data: &[u8]) -> Result<Vec<u8>> {
    if data.len() < PREFIX_LEN {
        return Err(corrupt("input is shorter than the 0x100-byte raw prefix"));
    }
    let size = u32::try_from(data.len() - PREFIX_LEN)
        .map_err(|_| corrupt("input exceeds the 4 GiB format limit"))?;
    let mut bits = BitWriter::default();
    let mut chains: HashMap<[u8; 3], Vec<usize>> = HashMap::new();
    let mut cursor = data.len();
    while cursor > PREFIX_LEN {
        let (length, offset) = longest_match(data, cursor - 1, &chains);
        let consumed = if length >= MIN_COPY {
            bits.write(1, 1);
            bits.write(offset - MIN_COPY, 13);
            let mut rest = length - MIN_COPY;
            let mut widths = LENGTH_WIDTHS.into_iter();
            loop {
                let width = widths.next().unwrap_or(LAST_LENGTH_WIDTH);
                let max = (1usize << width) - 1;
                let part = rest.min(max);
                bits.write(part, width);
                if part < max {
                    break;
                }
                rest -= max;
            }
            length
        } else {
            bits.write(0, 1);
            bits.write(usize::from(data[cursor - 1]), 8);
            1
        };
        // Newly emitted positions become copy sources, kept in descending order per chain.
        for position in (cursor - consumed..cursor).rev() {
            if let Some(key) = trigram(data, position) {
                chains.entry(key).or_default().push(position);
            }
        }
        cursor -= consumed;
    }
    let stream = bits.finish();
    let stream_len = u32::try_from(stream.len()).map_err(|_| corrupt("bitstream exceeds 4 GiB"))?;
    let mut out = Vec::with_capacity(HEADER_LEN + stream.len() + PREFIX_LEN);
    out.extend_from_slice(MAGIC);
    out.extend_from_slice(&size.to_le_bytes());
    out.extend_from_slice(&stream_len.to_le_bytes());
    out.extend_from_slice(&stream);
    out.extend_from_slice(&data[..PREFIX_LEN]);
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bit_reader_reads_backwards_msb_first() {
        let mut single = BitReader::new(&[0xAA]);
        let bits: Vec<u32> = (0..8).map(|_| single.read(1).unwrap()).collect();
        assert_eq!(bits, [1, 0, 1, 0, 1, 0, 1, 0]);

        let mut pairs = BitReader::new(&[0x93, 0x93]);
        let values: Vec<u32> = (0..8).map(|_| pairs.read(2).unwrap()).collect();
        assert_eq!(values, [2, 1, 0, 3, 2, 1, 0, 3]);

        let mut unaligned = BitReader::new(&[0xCA; 8]);
        assert_eq!(unaligned.read(5).unwrap(), 0b11001);
        let bytes: Vec<u32> = (0..7).map(|_| unaligned.read(8).unwrap()).collect();
        assert_eq!(bytes, [0x59; 7]);
        assert!(unaligned.read(8).is_err());
    }

    #[test]
    fn bit_reader_matches_crifsv2lib_13_bit_vector() {
        let stream = [
            0xcb, 0xa6, 0x69, 0x75, 0x4e, 0x32, 0xb1, 0xfb, 0x3b, 0x53, 0x7d, 0x38, 0x02, 0x7d,
            0xd7, 0xe4, 0xed, 0xf0, 0xa5, 0x2f, 0x57, 0x6d, 0x3b, 0x2c, 0x0c, 0x77, 0x02, 0x9e,
            0x45, 0x3d, 0x30, 0x35, 0x6e, 0xed, 0xa7, 0x8d, 0x5c, 0x91, 0x0c, 0xc9, 0x90, 0x59,
            0x4d, 0x76, 0xe6, 0xe1, 0x68, 0x00, 0x03, 0x69, 0xd7, 0x3b, 0x41, 0xe4, 0x11, 0xd4,
            0x7f, 0x60, 0x70u8,
        ];
        let expected = [
            3596, 511, 2568, 7748, 631, 5594, 2072, 104, 7228, 6617, 1708, 6412, 4633, 1111, 1133,
            2029, 3526, 5312, 7842, 6624, 1262, 779, 475, 3415, 1524, 6083, 5874, 3447, 6660, 3615,
            2713, 7163, 5670, 2361, 6836, 6764u32,
        ];
        let mut reader = BitReader::new(&stream);
        let actual: Vec<u32> = (0..expected.len()).map(|_| reader.read(13).unwrap()).collect();
        assert_eq!(actual, expected);
    }

    #[test]
    fn decodes_a_hand_assembled_stream() {
        // Output (after the prefix) "abcabcabcX": literal 'X', literals 'c','b','a' are emitted
        // last-to-first, then a copy of 6 bytes at offset 3.
        let mut bits = BitWriter::default();
        bits.write(0, 1);
        bits.write(usize::from(b'X'), 8);
        for &byte in b"cba" {
            bits.write(0, 1);
            bits.write(usize::from(byte), 8);
        }
        bits.write(1, 1);
        bits.write(0, 13);
        bits.write(3, 2);
        bits.write(0, 3);
        let stream = bits.finish();
        let mut file = MAGIC.to_vec();
        file.extend_from_slice(&10u32.to_le_bytes());
        file.extend_from_slice(&(stream.len() as u32).to_le_bytes());
        file.extend_from_slice(&stream);
        file.extend_from_slice(&[7u8; PREFIX_LEN]);
        let out = decompress(&file).unwrap();
        assert_eq!(&out[..PREFIX_LEN], &[7u8; PREFIX_LEN]);
        assert_eq!(&out[PREFIX_LEN..], b"abcabcabcX");
    }

    #[test]
    fn compress_roundtrips_and_shrinks_repetitive_data() {
        let mut data: Vec<u8> = (0..PREFIX_LEN as u32).map(|i| (i * 7) as u8).collect();
        for i in 0..20_000u32 {
            data.extend_from_slice(format!("skill {} kamehameha ", i % 37).as_bytes());
            data.push((i.wrapping_mul(2_654_435_761) >> 24) as u8);
        }
        let packed = compress(&data).unwrap();
        assert!(packed.len() < data.len() / 3, "{} >= {}", packed.len(), data.len() / 3);
        assert_eq!(decompress(&packed).unwrap(), data);

        let exact = vec![0x41; PREFIX_LEN];
        assert_eq!(decompress(&compress(&exact).unwrap()).unwrap(), exact);
        assert!(compress(&exact[1..]).is_err());
    }

    #[test]
    fn raw_streams_and_corrupt_inputs() {
        let data: Vec<u8> = b"0123456789".iter().copied().cycle().take(PREFIX_LEN + 300).collect();
        let packed = compress(&data).unwrap();
        let stream_len = u32::from_le_bytes(packed[12..16].try_into().unwrap()) as usize;
        let stream = &packed[HEADER_LEN..HEADER_LEN + stream_len];
        assert_eq!(decompress_raw(stream, 300).unwrap(), data[PREFIX_LEN..]);

        assert!(decompress(b"SHORT").is_err());
        assert!(decompress(b"NOT_A_VALID_MAGIC_").is_err());
        let mut truncated = packed.clone();
        truncated.truncate(packed.len() - 1);
        assert!(decompress(&truncated).is_err());
        let mut oversized = packed;
        oversized[8..12].copy_from_slice(&u32::MAX.to_le_bytes());
        assert!(decompress(&oversized).is_err());
    }
}
