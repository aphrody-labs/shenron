// SPDX-License-Identifier: Apache-2.0
//! Shared immutable byte views for workspace bootstrap files (AH-11).
//!
//! Uses `Arc<[u8]>` backed by `std::fs::read` so `shenron-home` remains 100%
//! `#![forbid(unsafe_code)]` with zero `SIGBUS` or concurrent-truncation UB
//! when workspace Markdown files are edited in place while clones are held.

use std::{ops::Deref, path::Path, sync::Arc};

use crate::HomeError;

/// A read-only shared view over a workspace file's bytes, cheap to clone (`Arc`).
#[derive(Clone)]
pub struct MappedBytes {
    bytes: Arc<[u8]>,
}

impl std::fmt::Debug for MappedBytes {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("MappedBytes")
            .field("len", &self.len())
            .field("backed_by", &self.backing_kind())
            .finish()
    }
}

impl MappedBytes {
    /// Load `path` into a [`MappedBytes`] backed by a shared `Arc<[u8]>`.
    ///
    /// # Errors
    /// [`HomeError::Io`] when the file cannot be read.
    pub fn load(path: &Path) -> Result<Self, HomeError> {
        let bytes = std::fs::read(path).map_err(|e| HomeError::io(path, e))?;
        Ok(Self { bytes: Arc::from(bytes.into_boxed_slice()) })
    }

    /// Construct directly from owned bytes (used by tests and the cache when
    /// it already holds the content).
    #[must_use]
    pub fn from_bytes(bytes: impl Into<Arc<[u8]>>) -> Self {
        Self { bytes: bytes.into() }
    }

    /// Byte length.
    #[must_use]
    pub fn len(&self) -> usize {
        self.bytes.len()
    }

    /// True if zero-length.
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.bytes.is_empty()
    }

    /// The bytes as a slice.
    #[must_use]
    pub fn as_slice(&self) -> &[u8] {
        &self.bytes
    }

    /// Interpret the bytes as UTF-8, returning a borrowed `&str`.
    ///
    /// # Errors
    /// Propagates [`std::str::Utf8Error`] when the bytes are not valid UTF-8.
    pub fn as_str(&self) -> Result<&str, std::str::Utf8Error> {
        std::str::from_utf8(self.as_slice())
    }

    /// Lossy UTF-8 view, never failing (used for display / hashing of files
    /// that may contain stray bytes).
    #[must_use]
    pub fn to_string_lossy(&self) -> std::borrow::Cow<'_, str> {
        String::from_utf8_lossy(self.as_slice())
    }

    /// Storage backing kind (`"heap"` — safe immutable `Arc<[u8]>`).
    #[must_use]
    pub fn backing_kind(&self) -> &'static str {
        "heap"
    }
}

impl Deref for MappedBytes {
    type Target = [u8];

    fn deref(&self) -> &Self::Target {
        self.as_slice()
    }
}

#[cfg(test)]
mod tests {
    use tempfile::tempdir;

    use super::*;

    #[test]
    fn loads_file_zero_copy_view() {
        let td = tempdir().unwrap();
        let p = td.path().join("SOUL.md");
        std::fs::write(&p, "hello persona").unwrap();
        let m = MappedBytes::load(&p).unwrap();
        assert_eq!(m.as_str().unwrap(), "hello persona");
        assert_eq!(m.len(), 13);
        assert!(!m.is_empty());
    }

    #[test]
    fn empty_file_uses_heap_backing() {
        let td = tempdir().unwrap();
        let p = td.path().join("EMPTY.md");
        std::fs::write(&p, "").unwrap();
        let m = MappedBytes::load(&p).unwrap();
        assert!(m.is_empty());
        assert_eq!(m.backing_kind(), "heap");
    }

    #[test]
    fn from_bytes_round_trips() {
        let m = MappedBytes::from_bytes(b"abc".to_vec().into_boxed_slice() as Box<[u8]>);
        assert_eq!(&*m, b"abc");
        assert_eq!(m.backing_kind(), "heap");
    }

    #[test]
    fn clone_shares_backing_cheaply() {
        let td = tempdir().unwrap();
        let p = td.path().join("F.md");
        std::fs::write(&p, "shared").unwrap();
        let a = MappedBytes::load(&p).unwrap();
        let b = a.clone();
        assert_eq!(a.as_slice(), b.as_slice());
    }

    #[test]
    fn missing_file_is_io_error() {
        let td = tempdir().unwrap();
        let err = MappedBytes::load(&td.path().join("nope.md")).unwrap_err();
        assert!(matches!(err, HomeError::Io { .. }));
    }
}
