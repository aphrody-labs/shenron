use crate::schema::columns::{Column, ColumnType};
use crate::schema::header::{HEADER_SIGNATURE, TableHeader};
use crate::schema::rows::{DataValue, Row, RowValue};
use crate::schema::strings::{StringPool, StringPoolFast};
use crate::utils::error::GenericResult;
use std::collections::HashMap;
use std::error::Error;
use std::fmt::{Debug, Display, Formatter};
use std::io::Cursor;
use std::ptr::NonNull;

pub trait Bytes {
    fn bytes(&self) -> &[u8];
}

impl Bytes for &[u8] {
    fn bytes(&self) -> &[u8] {
        *self
    }
}

impl Bytes for Vec<u8> {
    fn bytes(&self) -> &[u8] {
        self.as_slice()
    }
}

impl Bytes for NonNull<[u8]> {
    fn bytes(&self) -> &[u8] {
        unsafe { self.as_ref() }
    }
}

#[derive(Debug)]
pub enum TableError {
    BadSignature,
    FieldMissing(String),
    FieldWrongType((String, ColumnType)),
    CouldNotGetString(u32),
}

impl TableError {
    pub fn field_missing(name: &str) -> Self {
        Self::FieldMissing(name.to_string())
    }

    pub fn field_wrong_type(name: &str, column: ColumnType) -> Self {
        Self::FieldWrongType((name.to_string(), column))
    }
}

impl Display for TableError {
    fn fmt(&self, f: &mut Formatter<'_>) -> std::fmt::Result {
        match self {
            TableError::FieldWrongType((s, t)) => {
                write!(f, "Field \"{}\" uses the data type {:?}!", s, t)
            },
            TableError::FieldMissing(s) => write!(f, "Field \"{}\" missing from table", s),
            _ => <Self as Debug>::fmt(self, f),
        }
    }
}
impl Error for TableError {}

#[derive(Debug)]
pub struct HighTable<A: Bytes, S: StringPool> {
    alloc: A,
    header: TableHeader,
    columns: Vec<Column>,
    strings: S,
    rows: Vec<Row>,
    indices: HashMap<&'static str, usize>,
}

impl<A: Bytes> HighTable<A, StringPoolFast> {
    pub fn new(alloc: A) -> GenericResult<Self> {
        let header = TableHeader::new(alloc.bytes());
        if header.signature() != HEADER_SIGNATURE.as_bytes() {
            return Err(Box::new(TableError::BadSignature));
        }
        let mut cursor = Cursor::new(alloc.bytes());
        cursor.set_position(crate::schema::header::HEADER_SIZE as u64);
        let columns = Column::new_list(&mut cursor, &header)?;
        let str_raw = &alloc.bytes()
            [header.string_pool_offset() as usize..header.data_pool_offset() as usize];
        let rows = Row::new_list(&mut cursor, &header, columns.as_ref())?;
        let strings = unsafe { StringPoolFast::new_borrowed(&str_raw, &header)? };
        let indices = HashMap::from_iter(columns.iter().enumerate().filter_map(|(i, col)| {
            strings.get_string(col.get_string_offset()).map(|str| {
                (
                    unsafe {
                        std::str::from_utf8_unchecked(std::slice::from_raw_parts(
                            str.as_ptr(),
                            str.len(),
                        ))
                    },
                    i,
                )
            })
        }));
        Ok(Self { alloc, header, columns, strings, rows, indices })
    }
}

macro_rules! handle_required_field {
    ($self:expr, $ty:path, $row:expr, $name:expr) => {
        match $row.map_or_else(|| $self.get_value_header($name), |r| $self.get_value(r, $name)) {
            Some($ty(v)) => Ok(Some(*v)),
            Some(RowValue::None) => Ok(None),
            Some(v) => Err(TableError::field_wrong_type($name, v.get_column_type())),
            None => Err(TableError::field_missing($name)),
        }
    };
}

macro_rules! handle_optional_field {
    ($self:expr, $ty:path, $row:expr, $name:expr) => {
        match $row.map_or_else(|| $self.get_value_header($name), |r| $self.get_value(r, $name)) {
            Some($ty(v)) => Ok(Some(*v)),
            Some(RowValue::None) | None => Ok(None),
            Some(v) => Err(TableError::field_wrong_type($name, v.get_column_type())),
        }
    };
}

impl<A: Bytes, S: StringPool> HighTable<A, S> {
    pub fn get_table_header(&self) -> &TableHeader {
        &self.header
    }
    pub fn get_columns(&self) -> &[Column] {
        self.columns.as_ref()
    }
    pub fn get_strings(&self) -> &S {
        &self.strings
    }
    pub fn get_rows(&self) -> &[Row] {
        &self.rows
    }
    pub fn get_slice(&self) -> &[u8] {
        self.alloc.bytes()
    }
    pub fn get_value_header(&self, name: &str) -> Option<&RowValue> {
        let row = &self.rows[0];
        self.indices.get(&name).map(|i| &row[*i])
    }
    pub fn get_value<'a>(&'a self, row: &'a Row, name: &'a str) -> Option<&'a RowValue> {
        self.indices.get(&name).map(|i| &row[*i])
    }

    pub fn get_u8(&self, row: Option<&Row>, name: &str) -> Result<Option<u8>, TableError> {
        handle_required_field!(self, RowValue::Byte, row, name)
    }

    pub fn get_u8_opt(&self, row: Option<&Row>, name: &str) -> Result<Option<u8>, TableError> {
        handle_optional_field!(self, RowValue::Byte, row, name)
    }

    pub fn get_i8(&self, row: Option<&Row>, name: &str) -> Result<Option<i8>, TableError> {
        handle_required_field!(self, RowValue::SByte, row, name)
    }

    pub fn get_i8_opt(&self, row: Option<&Row>, name: &str) -> Result<Option<i8>, TableError> {
        handle_optional_field!(self, RowValue::SByte, row, name)
    }

    pub fn get_u16(&self, row: Option<&Row>, name: &str) -> Result<Option<u16>, TableError> {
        handle_required_field!(self, RowValue::UInt16, row, name)
    }

    pub fn get_u16_opt(&self, row: Option<&Row>, name: &str) -> Result<Option<u16>, TableError> {
        handle_optional_field!(self, RowValue::UInt16, row, name)
    }

    pub fn get_i16(&self, row: Option<&Row>, name: &str) -> Result<Option<i16>, TableError> {
        handle_required_field!(self, RowValue::Int16, row, name)
    }

    pub fn get_i16_opt(&self, row: Option<&Row>, name: &str) -> Result<Option<i16>, TableError> {
        handle_optional_field!(self, RowValue::Int16, row, name)
    }

    pub fn get_u32(&self, row: Option<&Row>, name: &str) -> Result<Option<u32>, TableError> {
        handle_required_field!(self, RowValue::UInt32, row, name)
    }

    pub fn get_u32_opt(&self, row: Option<&Row>, name: &str) -> Result<Option<u32>, TableError> {
        handle_optional_field!(self, RowValue::UInt32, row, name)
    }

    pub fn get_i32(&self, row: Option<&Row>, name: &str) -> Result<Option<i32>, TableError> {
        handle_required_field!(self, RowValue::Int32, row, name)
    }

    pub fn get_i32_opt(&self, row: Option<&Row>, name: &str) -> Result<Option<i32>, TableError> {
        handle_optional_field!(self, RowValue::Int32, row, name)
    }

    pub fn get_u64(&self, row: Option<&Row>, name: &str) -> Result<Option<u64>, TableError> {
        handle_required_field!(self, RowValue::UInt64, row, name)
    }

    pub fn get_u64_opt(&self, row: Option<&Row>, name: &str) -> Result<Option<u64>, TableError> {
        handle_optional_field!(self, RowValue::UInt64, row, name)
    }

    pub fn get_i64(&self, row: Option<&Row>, name: &str) -> Result<Option<i64>, TableError> {
        handle_required_field!(self, RowValue::Int64, row, name)
    }

    pub fn get_i64_opt(&self, row: Option<&Row>, name: &str) -> Result<Option<i64>, TableError> {
        handle_optional_field!(self, RowValue::Int64, row, name)
    }

    pub fn get_f32(&self, row: Option<&Row>, name: &str) -> Result<Option<f32>, TableError> {
        handle_required_field!(self, RowValue::Single, row, name)
    }

    pub fn get_f32_opt(&self, row: Option<&Row>, name: &str) -> Result<Option<f32>, TableError> {
        handle_optional_field!(self, RowValue::Single, row, name)
    }

    pub fn get_f64(&self, row: Option<&Row>, name: &str) -> Result<Option<f64>, TableError> {
        handle_required_field!(self, RowValue::Double, row, name)
    }

    pub fn get_f64_opt(&self, row: Option<&Row>, name: &str) -> Result<Option<f64>, TableError> {
        handle_optional_field!(self, RowValue::Double, row, name)
    }

    pub fn get_string(&self, row: Option<&Row>, name: &str) -> Result<Option<&str>, TableError> {
        match row.map_or_else(|| self.get_value_header(name), |r| self.get_value(r, name)) {
            Some(RowValue::String(v)) => self
                .get_strings()
                .get_string(*v)
                .map(|v| Some(v))
                .ok_or(TableError::CouldNotGetString(*v)),
            Some(RowValue::None) => Ok(None),
            Some(v) => Err(TableError::field_wrong_type(name, v.get_column_type())),
            None => Err(TableError::field_missing(name)),
        }
    }

    pub fn get_string_opt(
        &self,
        row: Option<&Row>,
        name: &str,
    ) -> Result<Option<&str>, TableError> {
        match row.map_or_else(|| self.get_value_header(name), |r| self.get_value(r, name)) {
            Some(RowValue::String(v)) => self
                .get_strings()
                .get_string(*v)
                .map(|v| Some(v))
                .ok_or(TableError::CouldNotGetString(*v)),
            Some(RowValue::None) | None => Ok(None),
            Some(v) => Err(TableError::field_wrong_type(name, v.get_column_type())),
        }
    }

    pub fn get_data<'a>(
        &'a self,
        row: Option<&'a Row>,
        name: &'a str,
    ) -> Result<Option<&'a DataValue>, TableError> {
        match row.map_or_else(|| self.get_value_header(name), |r| self.get_value(r, name)) {
            Some(RowValue::Data(v)) => Ok(Some(v)),
            Some(v) => Err(TableError::field_wrong_type(name, v.get_column_type())),
            None => Err(TableError::field_missing(name)),
        }
    }

    pub fn get_data_opt<'a>(
        &'a self,
        row: Option<&'a Row>,
        name: &'a str,
    ) -> Result<Option<&'a DataValue>, TableError> {
        match row.map_or_else(|| self.get_value_header(name), |r| self.get_value(r, name)) {
            Some(RowValue::Data(v)) => Ok(Some(v)),
            Some(v) => Err(TableError::field_wrong_type(name, v.get_column_type())),
            None => Ok(None),
        }
    }

    pub fn get_guid(&self, row: Option<&Row>, name: &str) -> Result<Option<[u32; 4]>, TableError> {
        match row.map_or_else(|| self.get_value_header(name), |r| self.get_value(r, name)) {
            Some(RowValue::Guid(v)) => Ok(Some(v.clone())),
            Some(RowValue::None) => Ok(None),
            Some(v) => Err(TableError::field_wrong_type(name, v.get_column_type())),
            None => Err(TableError::field_missing(name)),
        }
    }

    pub fn get_guid_opt(
        &self,
        row: Option<&Row>,
        name: &str,
    ) -> Result<Option<[u32; 4]>, TableError> {
        match row.map_or_else(|| self.get_value_header(name), |r| self.get_value(r, name)) {
            Some(RowValue::Guid(v)) => Ok(Some(v.clone())),
            Some(RowValue::None) | None => Ok(None),
            Some(v) => Err(TableError::field_wrong_type(name, v.get_column_type())),
        }
    }
}
