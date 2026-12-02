use crate::schema::header::{StringEncoding, TableHeader};
use encoding_rs::SHIFT_JIS;
use std::collections::HashMap;
use std::error::Error;
use std::ffi::CStr;
use std::io::{Read, Seek, SeekFrom};

pub trait StringPool {
    fn get_string(&self, offset: u32) -> Option<&str>;
}

#[derive(Debug)]
pub struct StringPoolImpl {
    alloc: Vec<u8>,
    encoding: StringEncoding,
}

impl StringPoolImpl {
    pub fn new<C: Read + Seek>(
        handle: &mut C,
        header: &TableHeader,
    ) -> Result<Self, Box<dyn Error>> {
        let string_pool_offset = header.string_pool_offset();
        handle.seek(SeekFrom::Start(string_pool_offset as u64))?;
        if matches!(header.encoding(), StringEncoding::ShiftJIS) {
            return Err(
                "StringPoolImpl reads UTF-8 tables only; use StringPoolFast for Shift-JIS".into()
            );
        }
        let pool_length = pool_length(header)?;
        let mut alloc = vec![0u8; pool_length];
        handle.read_exact(&mut alloc)?;
        Ok(Self { alloc, encoding: header.encoding() })
    }
}

fn pool_length(header: &TableHeader) -> Result<usize, Box<dyn Error>> {
    header
        .data_pool_offset()
        .checked_sub(header.string_pool_offset())
        .map(|len| len as usize)
        .ok_or_else(|| "string pool offset lies after the data pool offset".into())
}

impl StringPool for StringPoolImpl {
    fn get_string(&self, offset: u32) -> Option<&str> {
        if (offset as usize) >= self.alloc.len() {
            return None;
        }
        match self.encoding {
            // Rejected in `StringPoolImpl::new`; Shift-JIS strings need decoding (`StringPoolFast`).
            StringEncoding::ShiftJIS => None,
            StringEncoding::UTF8 => {
                CStr::from_bytes_until_nul(&self.alloc[offset as usize..]).ok()?.to_str().ok()
            },
        }
    }
}

// Faster than StringPoolImpl in Release mode
// This assumes an outer structure which is holding a valid reference to the byte stream
// containing these strings (e.g HighTable in cpk::reader) to avoid making another copy
#[derive(Debug)]
pub struct StringPoolFast(HashMap<usize, String>);

impl StringPoolFast {
    pub fn new<C: Read + Seek>(
        handle: &mut C,
        header: &TableHeader,
    ) -> Result<Self, Box<dyn Error>> {
        let string_pool_offset = header.string_pool_offset();
        handle.seek(SeekFrom::Start(string_pool_offset as u64))?;
        let mut alloc = vec![0u8; pool_length(header)?];
        handle.read_exact(&mut alloc)?;
        Self::new_borrowed(&alloc, header)
    }

    /// Builds the pool from a slice that begins at `string_pool_offset`. Every string must be
    /// NUL-terminated inside the slice; a missing terminator is an error, never an out-of-bounds read.
    pub fn new_borrowed(stream: &[u8], header: &TableHeader) -> Result<Self, Box<dyn Error>> {
        match header.encoding() {
            StringEncoding::ShiftJIS => Self::new_borrowed_shift_jis(stream),
            StringEncoding::UTF8 => Self::new_borrowed_utf8(stream),
        }
    }

    fn new_borrowed_shift_jis(stream: &[u8]) -> Result<Self, Box<dyn Error>> {
        let mut offset = 0;
        let mut pointers = HashMap::new();
        while offset < stream.len() {
            let bytes = CStr::from_bytes_until_nul(&stream[offset..])?.to_bytes();
            let (new, _, _) = SHIFT_JIS.decode(bytes);
            pointers.insert(offset, new.to_string());
            offset += bytes.len() + 1;
        }
        Ok(Self(pointers))
    }

    fn new_borrowed_utf8(stream: &[u8]) -> Result<Self, Box<dyn Error>> {
        let mut offset = 0;
        let mut pointers = HashMap::new();
        while offset < stream.len() {
            let new = CStr::from_bytes_until_nul(&stream[offset..])?.to_str()?;
            pointers.insert(offset, new.to_string());
            offset += new.len() + 1;
        }
        Ok(Self(pointers))
    }
}

impl StringPool for StringPoolFast {
    fn get_string(&self, offset: u32) -> Option<&str> {
        self.0.get(&(offset as usize)).map(|s| s.as_ref())
    }
}

#[cfg(test)]
mod tests {
    use super::{StringPool, StringPoolFast};

    #[test]
    fn utf8_pool_indexes_every_nul_terminated_string() -> Result<(), Box<dyn std::error::Error>> {
        let pool = StringPoolFast::new_borrowed_utf8(b"<NULL>\0bgm\0")?;
        assert_eq!(pool.get_string(0), Some("<NULL>"));
        assert_eq!(pool.get_string(7), Some("bgm"));
        assert_eq!(pool.get_string(42), None);
        Ok(())
    }

    #[test]
    fn shift_jis_pool_decodes_to_utf8() -> Result<(), Box<dyn std::error::Error>> {
        // "\u{30C9}\u{30E9}" (katakana "dora") in Shift-JIS.
        let pool = StringPoolFast::new_borrowed_shift_jis(&[0x83, 0x68, 0x83, 0x89, 0x00])?;
        assert_eq!(pool.get_string(0), Some("\u{30C9}\u{30E9}"));
        Ok(())
    }

    #[test]
    fn missing_terminator_is_an_error_not_an_overread() {
        assert!(StringPoolFast::new_borrowed_utf8(b"ok\0unterminated").is_err());
        assert!(StringPoolFast::new_borrowed_shift_jis(b"unterminated").is_err());
    }
}
