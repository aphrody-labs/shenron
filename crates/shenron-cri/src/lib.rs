// SPDX-License-Identifier: Apache-2.0
#![forbid(unsafe_code)]
//! CRIWARE containers in safe Rust: `@UTF` tables ([`utf`]), CRILAYLA compression ([`layla`]),
//! CPK table and file encryption ([`crypt`]), and CPK archives ([`cpk`]) read from memory or
//! through positioned byte-range reads (multi-gigabyte archives are never loaded whole).

pub mod cpk;
pub mod crypt;
pub mod layla;
pub mod utf;

/// Errors raised while reading or writing CRIWARE data.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("I/O error: {0}")]
    Io(#[from] std::io::Error),
    #[error("invalid magic: expected {expected:?}, found {found:?}")]
    InvalidMagic { expected: &'static [u8], found: Vec<u8> },
    #[error("truncated data: {required} bytes required, {available} available")]
    Truncated { required: usize, available: usize },
    #[error("corrupt {context}: {details}")]
    Corrupt { context: &'static str, details: String },
}

impl Error {
    pub(crate) fn corrupt(context: &'static str, details: impl Into<String>) -> Self {
        Self::Corrupt { context, details: details.into() }
    }
}

pub type Result<T> = std::result::Result<T, Error>;

/// Bounds-checked `data[offset..offset + len]`.
pub(crate) fn slice_at(data: &[u8], offset: usize, len: usize) -> Result<&[u8]> {
    let end = offset.checked_add(len).ok_or_else(|| Error::corrupt("range", "offset overflow"))?;
    data.get(offset..end).ok_or(Error::Truncated { required: end, available: data.len() })
}

/// Bounds-checked fixed-size read of `N` bytes at `offset`.
pub(crate) fn array_at<const N: usize>(data: &[u8], offset: usize) -> Result<[u8; N]> {
    let mut out = [0u8; N];
    out.copy_from_slice(slice_at(data, offset, N)?);
    Ok(out)
}
