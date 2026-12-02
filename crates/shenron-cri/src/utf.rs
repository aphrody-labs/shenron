// SPDX-License-Identifier: Apache-2.0
//! CRIWARE `@UTF` tables: the typed, column-oriented tables behind CPK headers and TOCs and
//! ACB/ACF/AWB sound banks. Big-endian; offsets in the header are relative to byte 8; strings
//! live in a NUL-terminated pool (Shift-JIS or UTF-8) and blobs in a trailing data pool.

use crate::crypt::decrypt_utf_table;
use crate::{Error, Result, array_at, slice_at};
use encoding_rs::SHIFT_JIS;
use std::collections::HashMap;
use zerocopy::byteorder::{BigEndian, U16, U32};
use zerocopy::{FromBytes, Immutable, IntoBytes, Unaligned};

/// `@UTF` magic.
pub const UTF_MAGIC: [u8; 4] = *b"@UTF";
const HEADER_LEN: usize = 0x20;
const BASE: usize = 8;
const FLAG_NAME: u8 = 0x10;
const FLAG_DEFAULT: u8 = 0x20;
const FLAG_ROW: u8 = 0x40;
const ENCODING_SHIFT_JIS: u8 = 0;
const ENCODING_UTF8: u8 = 1;
const NULL_STRING: &str = "<NULL>";

/// On-disk table header.
#[derive(FromBytes, IntoBytes, Immutable, Unaligned)]
#[repr(C)]
struct RawHeader {
    magic: [u8; 4],
    table_size: U32<BigEndian>,
    version: u8,
    encoding: u8,
    rows_offset: U16<BigEndian>,
    strings_offset: U32<BigEndian>,
    data_offset: U32<BigEndian>,
    name_offset: U32<BigEndian>,
    column_count: U16<BigEndian>,
    row_size: U16<BigEndian>,
    row_count: U32<BigEndian>,
}

/// Column value type (low nibble of the column flags).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ColumnType {
    U8,
    I8,
    U16,
    I16,
    U32,
    I32,
    U64,
    I64,
    F32,
    F64,
    String,
    Data,
    Guid,
}

impl ColumnType {
    const ALL: [Self; 13] = [
        Self::U8,
        Self::I8,
        Self::U16,
        Self::I16,
        Self::U32,
        Self::I32,
        Self::U64,
        Self::I64,
        Self::F32,
        Self::F64,
        Self::String,
        Self::Data,
        Self::Guid,
    ];

    fn from_code(code: u8) -> Option<Self> {
        Self::ALL.get(usize::from(code)).copied()
    }

    fn code(self) -> u8 {
        self as u8
    }

    /// Encoded size in bytes.
    #[must_use]
    pub const fn size(self) -> usize {
        match self {
            Self::U8 | Self::I8 => 1,
            Self::U16 | Self::I16 => 2,
            Self::U32 | Self::I32 | Self::F32 | Self::String => 4,
            Self::U64 | Self::I64 | Self::F64 | Self::Data => 8,
            Self::Guid => 16,
        }
    }
}

/// One decoded cell.
#[derive(Debug, Clone, PartialEq)]
pub enum Value {
    /// Column without per-row storage nor default.
    None,
    U8(u8),
    I8(i8),
    U16(u16),
    I16(i16),
    U32(u32),
    I32(i32),
    U64(u64),
    I64(i64),
    F32(f32),
    F64(f64),
    String(String),
    Data(Vec<u8>),
    Guid([u8; 16]),
}

impl Value {
    /// Any non-negative integer cell, widened.
    #[must_use]
    pub fn as_u64(&self) -> Option<u64> {
        match *self {
            Self::U8(v) => Some(u64::from(v)),
            Self::U16(v) => Some(u64::from(v)),
            Self::U32(v) => Some(u64::from(v)),
            Self::U64(v) => Some(v),
            Self::I8(v) => u64::try_from(v).ok(),
            Self::I16(v) => u64::try_from(v).ok(),
            Self::I32(v) => u64::try_from(v).ok(),
            Self::I64(v) => u64::try_from(v).ok(),
            _ => None,
        }
    }

    #[must_use]
    pub fn as_str(&self) -> Option<&str> {
        match self {
            Self::String(s) => Some(s),
            _ => None,
        }
    }

    #[must_use]
    pub fn as_bytes(&self) -> Option<&[u8]> {
        match self {
            Self::Data(bytes) => Some(bytes),
            _ => None,
        }
    }

    fn column_type(&self) -> Option<ColumnType> {
        Some(match self {
            Self::None => return None,
            Self::U8(_) => ColumnType::U8,
            Self::I8(_) => ColumnType::I8,
            Self::U16(_) => ColumnType::U16,
            Self::I16(_) => ColumnType::I16,
            Self::U32(_) => ColumnType::U32,
            Self::I32(_) => ColumnType::I32,
            Self::U64(_) => ColumnType::U64,
            Self::I64(_) => ColumnType::I64,
            Self::F32(_) => ColumnType::F32,
            Self::F64(_) => ColumnType::F64,
            Self::String(_) => ColumnType::String,
            Self::Data(_) => ColumnType::Data,
            Self::Guid(_) => ColumnType::Guid,
        })
    }
}

/// Column schema.
#[derive(Debug, Clone, PartialEq)]
pub struct Column {
    pub name: String,
    pub kind: ColumnType,
    /// Value stored in the schema, used by rows without per-row storage.
    pub default: Option<Value>,
    /// Whether every row stores its own value.
    pub per_row: bool,
}

impl Column {
    /// Per-row column.
    #[must_use]
    pub fn new(name: &str, kind: ColumnType) -> Self {
        Self { name: name.to_owned(), kind, default: None, per_row: true }
    }
}

/// A decoded `@UTF` table.
#[derive(Debug, Clone, PartialEq)]
pub struct UtfTable {
    pub name: String,
    pub columns: Vec<Column>,
    pub rows: Vec<Vec<Value>>,
}

struct StringPool<'a> {
    bytes: &'a [u8],
    shift_jis: bool,
}

impl StringPool<'_> {
    fn get(&self, offset: u32) -> Result<String> {
        let tail = self
            .bytes
            .get(offset as usize..)
            .ok_or_else(|| Error::corrupt("@UTF", format!("string offset {offset} out of pool")))?;
        let len = tail
            .iter()
            .position(|&b| b == 0)
            .ok_or_else(|| Error::corrupt("@UTF", "unterminated string"))?;
        let raw = &tail[..len];
        Ok(if self.shift_jis {
            SHIFT_JIS.decode_without_bom_handling(raw).0.into_owned()
        } else {
            String::from_utf8_lossy(raw).into_owned()
        })
    }
}

fn read_value(
    table: &[u8],
    at: usize,
    kind: ColumnType,
    strings: &StringPool<'_>,
    data: &[u8],
) -> Result<Value> {
    let u32_at = |at| array_at(table, at).map(u32::from_be_bytes);
    Ok(match kind {
        ColumnType::U8 => Value::U8(array_at::<1>(table, at)?[0]),
        ColumnType::I8 => Value::I8(i8::from_be_bytes(array_at(table, at)?)),
        ColumnType::U16 => Value::U16(u16::from_be_bytes(array_at(table, at)?)),
        ColumnType::I16 => Value::I16(i16::from_be_bytes(array_at(table, at)?)),
        ColumnType::U32 => Value::U32(u32_at(at)?),
        ColumnType::I32 => Value::I32(i32::from_be_bytes(array_at(table, at)?)),
        ColumnType::U64 => Value::U64(u64::from_be_bytes(array_at(table, at)?)),
        ColumnType::I64 => Value::I64(i64::from_be_bytes(array_at(table, at)?)),
        ColumnType::F32 => Value::F32(f32::from_be_bytes(array_at(table, at)?)),
        ColumnType::F64 => Value::F64(f64::from_be_bytes(array_at(table, at)?)),
        ColumnType::String => Value::String(strings.get(u32_at(at)?)?),
        ColumnType::Data => {
            let offset = u32_at(at)? as usize;
            let len = u32_at(at + 4)? as usize;
            Value::Data(slice_at(data, offset, len)?.to_vec())
        },
        ColumnType::Guid => Value::Guid(array_at(table, at)?),
    })
}

impl UtfTable {
    /// Parses a table, removing the CRI XOR mask first when the magic is scrambled.
    pub fn parse(bytes: &[u8]) -> Result<Self> {
        if bytes.starts_with(&UTF_MAGIC) {
            return Self::parse_plain(bytes);
        }
        let mut plain = bytes.to_vec();
        decrypt_utf_table(&mut plain);
        Self::parse_plain(&plain)
    }

    fn parse_plain(bytes: &[u8]) -> Result<Self> {
        let (header, _) = RawHeader::read_from_prefix(bytes)
            .map_err(|_| Error::Truncated { required: HEADER_LEN, available: bytes.len() })?;
        if header.magic != UTF_MAGIC {
            return Err(Error::InvalidMagic { expected: &UTF_MAGIC, found: header.magic.to_vec() });
        }
        let table = slice_at(bytes, 0, BASE + header.table_size.get() as usize)?;
        let rows_at = BASE + usize::from(header.rows_offset.get());
        let strings_at = BASE + header.strings_offset.get() as usize;
        let data_at = BASE + header.data_offset.get() as usize;
        if strings_at > data_at || data_at > table.len() {
            return Err(Error::corrupt("@UTF", "string pool and data pool offsets disagree"));
        }
        let strings = StringPool {
            bytes: &table[strings_at..data_at],
            shift_jis: header.encoding == ENCODING_SHIFT_JIS,
        };
        let data = &table[data_at..];

        let mut columns = Vec::with_capacity(usize::from(header.column_count.get()));
        let mut at = HEADER_LEN;
        for index in 0..header.column_count.get() {
            let flags = array_at::<1>(table, at)?[0];
            at += 1;
            let kind = ColumnType::from_code(flags & 0x0F).ok_or_else(|| {
                Error::corrupt("@UTF", format!("column {index} has unknown type {flags:#04x}"))
            })?;
            let name = if flags & FLAG_NAME != 0 {
                let name = strings.get(u32::from_be_bytes(array_at(table, at)?))?;
                at += 4;
                name
            } else {
                String::new()
            };
            let default = if flags & FLAG_DEFAULT != 0 {
                let value = read_value(table, at, kind, &strings, data)?;
                at += kind.size();
                Some(value)
            } else {
                None
            };
            columns.push(Column { name, kind, default, per_row: flags & FLAG_ROW != 0 });
        }

        let row_size = usize::from(header.row_size.get());
        let row_count = header.row_count.get() as usize;
        let rows_end = row_size.checked_mul(row_count).and_then(|len| len.checked_add(rows_at));
        if rows_end.is_none_or(|end| end > table.len()) {
            return Err(Error::corrupt("@UTF", "rows overflow the table"));
        }
        let mut rows = Vec::with_capacity(row_count);
        for row in 0..row_count {
            let mut at = rows_at + row * row_size;
            let mut cells = Vec::with_capacity(columns.len());
            for column in &columns {
                cells.push(if column.per_row {
                    let value = read_value(table, at, column.kind, &strings, data)?;
                    at += column.kind.size();
                    value
                } else {
                    column.default.clone().unwrap_or(Value::None)
                });
            }
            rows.push(cells);
        }

        let name = strings.get(header.name_offset.get())?;
        Ok(Self { name, columns, rows })
    }

    /// Index of the column called `name`.
    #[must_use]
    pub fn column_index(&self, name: &str) -> Option<usize> {
        self.columns.iter().position(|column| column.name == name)
    }

    /// Cell of `row` in the column called `name`.
    #[must_use]
    pub fn get(&self, row: usize, name: &str) -> Option<&Value> {
        self.rows.get(row)?.get(self.column_index(name)?)
    }

    #[must_use]
    pub fn get_u64(&self, row: usize, name: &str) -> Option<u64> {
        self.get(row, name)?.as_u64()
    }

    #[must_use]
    pub fn get_str(&self, row: usize, name: &str) -> Option<&str> {
        self.get(row, name)?.as_str()
    }

    #[must_use]
    pub fn get_data(&self, row: usize, name: &str) -> Option<&[u8]> {
        self.get(row, name)?.as_bytes()
    }

    /// Serializes the table (UTF-8 strings, unscrambled).
    pub fn to_bytes(&self) -> Result<Vec<u8>> {
        let mut writer = Writer::default();
        writer.string(NULL_STRING)?;
        let name_offset = writer.string(&self.name)?;

        let mut schema = Vec::new();
        let mut row_size = 0usize;
        for column in &self.columns {
            let mut flags = column.kind.code() | FLAG_NAME;
            if column.default.is_some() {
                flags |= FLAG_DEFAULT;
            }
            if column.per_row {
                flags |= FLAG_ROW;
                row_size += column.kind.size();
            }
            schema.push(flags);
            schema.extend_from_slice(&writer.string(&column.name)?.to_be_bytes());
            if let Some(value) = &column.default {
                writer.value(&mut schema, column.kind, value)?;
            }
        }

        let mut rows = Vec::with_capacity(row_size * self.rows.len());
        for cells in &self.rows {
            if cells.len() != self.columns.len() {
                return Err(Error::corrupt("@UTF", "row width differs from the schema"));
            }
            for (column, value) in self.columns.iter().zip(cells).filter(|(c, _)| c.per_row) {
                writer.value(&mut rows, column.kind, value)?;
            }
        }

        let rows_at = HEADER_LEN + schema.len();
        let strings_at = rows_at + rows.len();
        let data_at = strings_at + writer.strings.len();
        let end = data_at + writer.data.len();
        let narrow = |value: usize, what: &str| {
            u32::try_from(value - BASE)
                .map_err(|_| Error::corrupt("@UTF", format!("{what} exceeds 4 GiB")))
        };
        let header = RawHeader {
            magic: UTF_MAGIC,
            table_size: narrow(end, "table")?.into(),
            version: 0,
            encoding: ENCODING_UTF8,
            rows_offset: u16::try_from(rows_at - BASE)
                .map_err(|_| Error::corrupt("@UTF", "schema exceeds 64 KiB"))?
                .into(),
            strings_offset: narrow(strings_at, "rows")?.into(),
            data_offset: narrow(data_at, "string pool")?.into(),
            name_offset: name_offset.into(),
            column_count: u16::try_from(self.columns.len())
                .map_err(|_| Error::corrupt("@UTF", "more than 65535 columns"))?
                .into(),
            row_size: u16::try_from(row_size)
                .map_err(|_| Error::corrupt("@UTF", "row exceeds 64 KiB"))?
                .into(),
            row_count: u32::try_from(self.rows.len())
                .map_err(|_| Error::corrupt("@UTF", "more than 2^32 rows"))?
                .into(),
        };
        let mut out = Vec::with_capacity(end);
        out.extend_from_slice(header.as_bytes());
        out.extend_from_slice(&schema);
        out.extend_from_slice(&rows);
        out.extend_from_slice(&writer.strings);
        out.extend_from_slice(&writer.data);
        Ok(out)
    }
}

/// String and data pools accumulated while serializing.
#[derive(Default)]
struct Writer {
    strings: Vec<u8>,
    offsets: HashMap<String, u32>,
    data: Vec<u8>,
}

impl Writer {
    fn string(&mut self, value: &str) -> Result<u32> {
        if let Some(&offset) = self.offsets.get(value) {
            return Ok(offset);
        }
        let offset = u32::try_from(self.strings.len())
            .map_err(|_| Error::corrupt("@UTF", "string pool exceeds 4 GiB"))?;
        self.strings.extend_from_slice(value.as_bytes());
        self.strings.push(0);
        self.offsets.insert(value.to_owned(), offset);
        Ok(offset)
    }

    fn value(&mut self, out: &mut Vec<u8>, kind: ColumnType, value: &Value) -> Result<()> {
        if value.column_type().is_some_and(|actual| actual != kind) {
            return Err(Error::corrupt("@UTF", format!("{value:?} stored in a {kind:?} column")));
        }
        match value {
            Value::None => out.resize(out.len() + kind.size(), 0),
            Value::U8(v) => out.push(*v),
            Value::I8(v) => out.extend_from_slice(&v.to_be_bytes()),
            Value::U16(v) => out.extend_from_slice(&v.to_be_bytes()),
            Value::I16(v) => out.extend_from_slice(&v.to_be_bytes()),
            Value::U32(v) => out.extend_from_slice(&v.to_be_bytes()),
            Value::I32(v) => out.extend_from_slice(&v.to_be_bytes()),
            Value::U64(v) => out.extend_from_slice(&v.to_be_bytes()),
            Value::I64(v) => out.extend_from_slice(&v.to_be_bytes()),
            Value::F32(v) => out.extend_from_slice(&v.to_be_bytes()),
            Value::F64(v) => out.extend_from_slice(&v.to_be_bytes()),
            Value::String(s) => out.extend_from_slice(&self.string(s)?.to_be_bytes()),
            Value::Data(bytes) => {
                let too_big = |_| Error::corrupt("@UTF", "data pool exceeds 4 GiB");
                let offset = u32::try_from(self.data.len()).map_err(too_big)?;
                let len = u32::try_from(bytes.len()).map_err(too_big)?;
                self.data.extend_from_slice(bytes);
                out.extend_from_slice(&offset.to_be_bytes());
                out.extend_from_slice(&len.to_be_bytes());
            },
            Value::Guid(bytes) => out.extend_from_slice(bytes),
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample() -> UtfTable {
        UtfTable {
            name: "CueSheet".into(),
            columns: vec![
                Column::new("Id", ColumnType::U32),
                Column::new("Name", ColumnType::String),
                Column {
                    name: "Version".into(),
                    kind: ColumnType::U16,
                    default: Some(Value::U16(7)),
                    per_row: false,
                },
                Column::new("Volume", ColumnType::F32),
                Column::new("Delta", ColumnType::I64),
                Column::new("Hash", ColumnType::Data),
                Column::new("Guid", ColumnType::Guid),
                Column {
                    name: "Unused".into(),
                    kind: ColumnType::U8,
                    default: None,
                    per_row: false,
                },
            ],
            rows: vec![
                vec![
                    Value::U32(1),
                    Value::String("bgm_goku".into()),
                    Value::U16(7),
                    Value::F32(0.5),
                    Value::I64(-3),
                    Value::Data(vec![0xEC, 0x67, 0x61]),
                    Value::Guid([9; 16]),
                    Value::None,
                ],
                vec![
                    Value::U32(2),
                    Value::String("bgm_vegeta".into()),
                    Value::U16(7),
                    Value::F32(1.0),
                    Value::I64(i64::MAX),
                    Value::Data(Vec::new()),
                    Value::Guid([1; 16]),
                    Value::None,
                ],
            ],
        }
    }

    #[test]
    fn table_roundtrips_every_storage_kind() {
        let table = sample();
        let bytes = table.to_bytes().unwrap();
        assert_eq!(&bytes[..4], b"@UTF");
        assert_eq!(
            bytes.len(),
            BASE + u32::from_be_bytes(bytes[4..8].try_into().unwrap()) as usize
        );
        let parsed = UtfTable::parse(&bytes).unwrap();
        assert_eq!(parsed, table);
        assert_eq!(parsed.get_u64(1, "Id"), Some(2));
        assert_eq!(parsed.get_str(0, "Name"), Some("bgm_goku"));
        assert_eq!(parsed.get_u64(1, "Version"), Some(7));
        assert_eq!(parsed.get_u64(0, "Delta"), None);
        assert_eq!(parsed.get_data(0, "Hash"), Some(&[0xEC, 0x67, 0x61][..]));
        assert_eq!(parsed.get(0, "Missing"), None);
    }

    #[test]
    fn scrambled_tables_are_unmasked() {
        let mut bytes = sample().to_bytes().unwrap();
        decrypt_utf_table(&mut bytes);
        assert_ne!(&bytes[..4], b"@UTF");
        assert_eq!(UtfTable::parse(&bytes).unwrap(), sample());
    }

    #[test]
    fn shift_jis_strings_are_decoded() {
        let mut bytes = UtfTable {
            name: "T".into(),
            columns: vec![Column::new("S", ColumnType::String)],
            rows: vec![vec![Value::String("abc".into())]],
        }
        .to_bytes()
        .unwrap();
        // Rewrite the pooled "abc" as the Shift-JIS katakana "doragon" prefix (same length + 1).
        let pool = bytes.windows(4).position(|w| w == b"abc\0").unwrap();
        bytes[pool..pool + 4].copy_from_slice(&[0x83, 0x68, 0x83, 0x89]);
        bytes.insert(pool + 4, 0);
        let size = u32::from_be_bytes(bytes[4..8].try_into().unwrap()) + 1;
        bytes[4..8].copy_from_slice(&size.to_be_bytes());
        let data = u32::from_be_bytes(bytes[0x10..0x14].try_into().unwrap()) + 1;
        bytes[0x10..0x14].copy_from_slice(&data.to_be_bytes());
        bytes[9] = ENCODING_SHIFT_JIS;
        let parsed = UtfTable::parse(&bytes).unwrap();
        assert_eq!(parsed.get_str(0, "S"), Some("\u{30C9}\u{30E9}"));
    }

    #[test]
    fn malformed_tables_are_errors_not_panics() {
        let bytes = sample().to_bytes().unwrap();
        for len in [0, 4, HEADER_LEN, bytes.len() / 2, bytes.len() - 1] {
            assert!(UtfTable::parse(&bytes[..len]).is_err(), "len {len}");
        }
        let mut bad_type = bytes.clone();
        bad_type[HEADER_LEN] = FLAG_NAME | FLAG_ROW | 0x0E;
        assert!(UtfTable::parse(&bad_type).is_err());
        let mut many_rows = bytes;
        many_rows[0x1C..0x20].copy_from_slice(&u32::MAX.to_be_bytes());
        assert!(UtfTable::parse(&many_rows).is_err());
    }
}
