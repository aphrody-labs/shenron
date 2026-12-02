use crate::schema::header::HEADER_SIGNATURE;
use crate::schema::rows::RowValue;
use crate::schema::strings::StringPoolFast;
use crate::utils::error::GenericResult;
use crate::utils::table::HighTable;
use std::collections::HashMap;
use std::error::Error;
use std::fmt::{Debug, Display, Formatter};
use std::ptr::NonNull;

pub type Table = HighTable<NonNull<[u8]>, StringPoolFast>;

#[derive(Debug)]
pub enum ReaderBaseError {
    TableMissing(String),
    FieldMissing(String),
    FieldWrongDataType(String),
}

impl ReaderBaseError {
    pub fn table_missing(name: &str) -> Self {
        Self::TableMissing(name.to_owned())
    }

    pub fn field_missing(name: &str) -> Self {
        Self::FieldMissing(name.to_owned())
    }

    pub fn wrong_data_type(name: &str) -> Self {
        Self::FieldWrongDataType(name.to_owned())
    }
}

impl Error for ReaderBaseError {}
impl Display for ReaderBaseError {
    fn fmt(&self, f: &mut Formatter<'_>) -> std::fmt::Result {
        <Self as Debug>::fmt(self, f)
    }
}

#[derive(Debug)]
#[allow(dead_code)]
pub struct ReaderBase {
    stream: Vec<u8>,
    header: Table,
    table_columns: HashMap<String, Table>,
}

impl ReaderBase {
    pub fn create_table_inner(header: &Table, name: &str) -> GenericResult<Option<Table>> {
        let value = header.get_value_header(name);
        if let Some(RowValue::Data(data)) = value {
            let file_offset =
                (header.get_table_header().data_pool_offset() + data.get_offset()) as usize;
            let slice = unsafe {
                NonNull::new_unchecked(&raw const header.get_slice()[file_offset..] as *mut [u8])
            };
            if HEADER_SIGNATURE.as_bytes() == unsafe { &slice.as_ref()[..4] } {
                return Ok(Some(HighTable::new(slice)?));
            }
        }
        Ok(None)
    }

    pub fn create_table_static(
        header: &Table,
        name: &str,
        table_columns: &mut HashMap<String, Table>,
    ) -> GenericResult<()> {
        if let Some(tbl) = Self::create_table_inner(&header, name)? {
            table_columns.insert(name.to_string(), tbl);
        }
        Ok(())
    }

    pub fn create_table(&mut self, name: &str) -> GenericResult<()> {
        if self.table_columns.contains_key(name) {
            return Ok(());
        }
        match Self::create_table_inner(&self.header, name) {
            Ok(Some(tbl)) => {
                self.table_columns.insert(name.to_string(), tbl);
            },
            Ok(None) => (),
            Err(e) => return Err(e),
        }
        Ok(())
    }

    pub fn get_header(&self) -> &Table {
        &self.header
    }

    pub fn get_table(&self, name: &str) -> Result<&Table, ReaderBaseError> {
        self.table_columns.get(name).ok_or(ReaderBaseError::table_missing(name))
    }

    pub fn new(stream: Vec<u8>) -> GenericResult<Self> {
        let stream_raw = unsafe { NonNull::new_unchecked(&raw const *stream.as_slice() as _) };
        let header = HighTable::new(stream_raw)?;
        Ok(Self { stream, header, table_columns: HashMap::new() })
    }
}
