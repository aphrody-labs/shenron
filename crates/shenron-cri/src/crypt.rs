// SPDX-License-Identifier: Apache-2.0
//! CPK obfuscation layers: the progressive XOR mask of `@UTF` tables and the position-keyed CRI
//! XOR cipher applied to whole archives (key derived from the archive file name by CRC32).

/// Descrambles (or scrambles: the mask is an involution) an `@UTF` table in place. The mask
/// starts at `0x5F` and is multiplied by `0x15` (mod 256) after every byte.
pub fn decrypt_utf_table(data: &mut [u8]) {
    let mut xor = 0x5Fu8;
    for byte in data {
        *byte ^= xor;
        xor = xor.wrapping_mul(0x15);
    }
}

/// CRI archive key derived from a file name (standard CRC32 of its bytes).
#[must_use]
pub fn cri_key_from_filename(name: &str) -> u32 {
    crc32fast::hash(name.as_bytes())
}

/// Mask byte `lane` (0..4) of the 32-bit word whose keyed CRC is `crc`.
fn xor_byte(crc: u32, lane: u32) -> u8 {
    let shift = lane * 2;
    let mut r = (crc >> (shift + 8)) & 3;
    r |= (((crc >> shift) & 0xFF) << 2) & 0xFF;
    r = ((r << 2) & 0xFF) | ((crc >> (shift + 16)) & 3);
    r = ((r << 2) & 0xFF) | ((crc >> (shift + 24)) & 3);
    r as u8
}

/// Position-keyed CRI XOR cipher (an involution). `file_offset` is the absolute offset of
/// `buffer[0]` in the archive, so any byte range can be decrypted independently.
pub fn decrypt_cri_block(buffer: &mut [u8], file_offset: u64, key: u32) {
    let key = key.to_le_bytes();
    let mut word = None;
    let mut crc = 0;
    for (position, byte) in (file_offset..).zip(buffer.iter_mut()) {
        let aligned = position & !3;
        if word != Some(aligned) {
            word = Some(aligned);
            // The archive cipher keys a CRC32 seeded with the low 32 bits of the word offset.
            let mut hasher = crc32fast::Hasher::new_with_initial(aligned as u32);
            hasher.update(&key);
            crc = hasher.finalize();
        }
        *byte ^= xor_byte(crc, (position & 3) as u32);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn utf_mask_matches_the_cri_encrypted_magic() {
        let mut magic = *b"@UTF";
        decrypt_utf_table(&mut magic);
        // CriFsV2Lib `TableDecryptor.ENCRYPT_MAGIC` (0xF5F39E1F little-endian).
        assert_eq!(magic, [0x1F, 0x9E, 0xF3, 0xF5]);
        decrypt_utf_table(&mut magic);
        assert_eq!(&magic, b"@UTF");
    }

    #[test]
    fn archive_cipher_matches_reference_vectors() {
        let key = cri_key_from_filename("data2.cpk");
        assert_eq!(key, 0x048A_CB50);
        assert_eq!(cri_key_from_filename("1d08dda99e8549431c6c7b459ed8deab.cpk"), 0xBD28_1847);

        let mut header = *b"CPK \xFF\0\0\0";
        decrypt_cri_block(&mut header, 0, key);
        assert_eq!(header, [0x9A, 0x20, 0x54, 0xEA, 0xDD, 0x23, 0x47, 0xAC]);

        let mut unaligned = *b"@UTF";
        decrypt_cri_block(&mut unaligned, 5, key);
        assert_eq!(unaligned, [0x63, 0x12, 0xF8, 0x5E]);
    }

    #[test]
    fn archive_cipher_decrypts_any_sub_range() {
        let key = cri_key_from_filename("data.cpk");
        let plain = b"CPK \0\0\0\0@UTF stream range verification payload!".to_vec();
        let mut full = plain.clone();
        decrypt_cri_block(&mut full, 0, key);
        assert_ne!(full, plain);
        let mut slice = full[7..29].to_vec();
        decrypt_cri_block(&mut slice, 7, key);
        assert_eq!(slice, plain[7..29]);
    }
}
