// SPDX-License-Identifier: Apache-2.0
//! CPK archives: a `CPK ` header table pointing at a `TOC ` table of files, each stored raw or
//! CRILAYLA-compressed, the whole archive optionally under the position-keyed CRI cipher.
//!
//! [`CpkArchive::open`] reads only the header and TOC ranges through a positioned
//! `read_at(offset, len)` callback (file handles, HTTP ranges, memory), so multi-gigabyte
//! archives are never loaded whole; [`CpkArchive::read_entry`] then fetches one file.

use crate::crypt::{cri_key_from_filename, decrypt_cri_block};
use crate::utf::{Column, ColumnType, UtfTable, Value};
use crate::{Error, Result, array_at, layla, slice_at};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};

/// `CPK ` magic.
pub const CPK_MAGIC: &[u8; 4] = b"CPK ";
const TOC_MAGIC: &[u8; 4] = b"TOC ";
const CONTAINER_LEN: usize = 0x10;
const MAX_TABLE_BYTES: usize = 64 * 1024 * 1024;
/// Steam application prefix some Dragon Ball Xenoverse 2 archives mix into their key.
const DBXV2_KEY_PREFIX: &str = "002AB8F4-";
const ALIGN: u64 = 0x800;

/// One file of a CPK archive.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CpkEntry {
    pub id: u32,
    pub name: String,
    pub dir_name: Option<String>,
    /// Stored size.
    pub file_size: u64,
    /// Size once decompressed.
    pub extract_size: u64,
    /// Absolute offset in the archive.
    pub file_offset: u64,
    pub is_compressed: bool,
}

impl CpkEntry {
    /// `DirName/FileName` as stored in the TOC.
    #[must_use]
    pub fn path(&self) -> String {
        match self.dir_name.as_deref().map(|dir| dir.trim_matches(['/', '\\'])) {
            Some(dir) if !dir.is_empty() => format!("{dir}/{}", self.name),
            _ => self.name.clone(),
        }
    }

    /// Relative output path, rejecting traversal (`..`), drive prefixes and control characters.
    #[must_use]
    pub fn output_path(&self) -> Option<PathBuf> {
        fn safe(component: &str) -> bool {
            !component.is_empty()
                && component != "."
                && component != ".."
                && !component.contains(':')
                && !component.chars().any(char::is_control)
        }
        let mut output = PathBuf::new();
        for component in self.dir_name.iter().flat_map(|dir| dir.split(['/', '\\'])) {
            if component.is_empty() {
                continue;
            }
            if !safe(component) {
                return None;
            }
            output.push(component);
        }
        if !safe(&self.name) || self.name.contains(['/', '\\']) {
            return None;
        }
        output.push(&self.name);
        Some(output)
    }
}

/// Parsed CPK table of contents.
#[derive(Debug, Clone)]
pub struct CpkArchive {
    pub entries: Vec<CpkEntry>,
    /// CRI cipher key when the archive is encrypted.
    pub file_key: Option<u32>,
    by_path: HashMap<String, usize>,
}

fn path_key(path: &str) -> String {
    path.trim_matches(['/', '\\']).replace('\\', "/").to_ascii_lowercase()
}

/// Cell `index` of `row`, when the column exists.
fn cell(row: &[Value], index: Option<usize>) -> Option<&Value> {
    row.get(index?)
}

fn slice_reader(bytes: &[u8]) -> impl FnMut(u64, usize) -> Result<Vec<u8>> + '_ {
    move |offset, len| {
        let offset = usize::try_from(offset)
            .map_err(|_| Error::Truncated { required: usize::MAX, available: bytes.len() })?;
        slice_at(bytes, offset, len).map(<[u8]>::to_vec)
    }
}

/// Length of the table that follows a 16-byte `CPK `/`TOC ` container header, or of a bare
/// `@UTF` table starting at `prefix`.
fn table_len(prefix: &[u8]) -> Result<(usize, usize)> {
    let len = if prefix.starts_with(b"@UTF") {
        (0, 8 + u32::from_be_bytes(array_at(prefix, 4)?) as usize)
    } else {
        (CONTAINER_LEN, u32::from_le_bytes(array_at(prefix, 8)?) as usize)
    };
    if len.1 == 0 || len.1 > MAX_TABLE_BYTES {
        return Err(Error::corrupt("CPK", format!("table length {} out of range", len.1)));
    }
    Ok(len)
}

impl CpkArchive {
    /// Reads the header and TOC through `read_at(offset, len)`. `file_name` is the archive
    /// basename, from which the key of encrypted archives is derived.
    pub fn open<F>(file_name: &str, mut read_at: F) -> Result<Self>
    where
        F: FnMut(u64, usize) -> Result<Vec<u8>>,
    {
        let probe = read_at(0, CONTAINER_LEN)?;
        let magic: [u8; 4] = array_at(&probe, 0)?;
        let file_key = if &magic == CPK_MAGIC {
            None
        } else {
            let candidates = [format!("{DBXV2_KEY_PREFIX}{file_name}"), file_name.to_owned()];
            let key = candidates.iter().map(|name| cri_key_from_filename(name)).find(|&key| {
                let mut test = magic;
                decrypt_cri_block(&mut test, 0, key);
                &test == CPK_MAGIC
            });
            Some(key.ok_or_else(|| Error::InvalidMagic {
                expected: CPK_MAGIC,
                found: magic.to_vec(),
            })?)
        };
        let mut read = |offset: u64, len: usize| -> Result<Vec<u8>> {
            let mut region = read_at(offset, len)?;
            if region.len() != len {
                return Err(Error::Truncated { required: len, available: region.len() });
            }
            if let Some(key) = file_key {
                decrypt_cri_block(&mut region, offset, key);
            }
            Ok(region)
        };
        let mut read_table = |offset: u64| -> Result<UtfTable> {
            let (skip, len) = table_len(&read(offset, CONTAINER_LEN)?)?;
            UtfTable::parse(&read(offset + skip as u64, len)?)
        };

        let header = read_table(0)?;
        let toc_offset = header
            .get_u64(0, "TocOffset")
            .ok_or_else(|| Error::corrupt("CPK", "header lacks TocOffset"))?;
        // File offsets count from the TOC when it precedes the content (CriFsV2Lib rule).
        let base = header.get_u64(0, "ContentOffset").map_or(toc_offset, |c| c.min(toc_offset));
        let toc = read_table(toc_offset)?;

        let column = |name| toc.column_index(name);
        let (dir, file, size, extract, offset, id) = (
            column("DirName"),
            column("FileName"),
            column("FileSize"),
            column("ExtractSize"),
            column("FileOffset"),
            column("ID"),
        );
        let mut entries = Vec::with_capacity(toc.rows.len());
        for (index, row) in toc.rows.iter().enumerate() {
            let name = cell(row, file)
                .and_then(Value::as_str)
                .map_or_else(|| format!("file_{index}"), str::to_owned);
            let file_size = cell(row, size).and_then(Value::as_u64).unwrap_or(0);
            let extract_size = cell(row, extract).and_then(Value::as_u64).unwrap_or(file_size);
            let file_offset = cell(row, offset)
                .and_then(Value::as_u64)
                .and_then(|relative| relative.checked_add(base))
                .ok_or_else(|| Error::corrupt("CPK", format!("invalid FileOffset for {name}")))?;
            entries.push(CpkEntry {
                id: cell(row, id)
                    .and_then(Value::as_u64)
                    .and_then(|id| u32::try_from(id).ok())
                    .unwrap_or(index as u32),
                dir_name: cell(row, dir)
                    .and_then(Value::as_str)
                    .filter(|dir| !dir.is_empty() && *dir != "<NULL>")
                    .map(str::to_owned),
                name,
                file_size,
                extract_size,
                file_offset,
                is_compressed: extract_size > file_size,
            });
        }
        let by_path =
            entries.iter().enumerate().map(|(index, e)| (path_key(&e.path()), index)).collect();
        Ok(Self { entries, file_key, by_path })
    }

    /// Parses an archive held in memory (unencrypted, or keyed by `file_name` through
    /// [`CpkArchive::open`]).
    pub fn parse(bytes: &[u8]) -> Result<Self> {
        Self::open("", slice_reader(bytes))
    }

    /// Opens an archive on disk, reading only its header and TOC.
    pub fn open_file(path: &Path) -> Result<Self> {
        let mut file = std::fs::File::open(path)?;
        let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
        Self::open(&name, |offset, len| read_file_range(&mut file, offset, len))
    }

    /// Entry at `path` (`DirName/FileName`, case-insensitive), else the first entry whose
    /// basename matches.
    #[must_use]
    pub fn find(&self, path: &str) -> Option<&CpkEntry> {
        let key = path_key(path);
        if let Some(&index) = self.by_path.get(&key) {
            return self.entries.get(index);
        }
        let basename = key.rsplit('/').next().unwrap_or(&key);
        self.entries.iter().find(|entry| entry.name.eq_ignore_ascii_case(basename))
    }

    /// Reads one entry through `read_at`, decrypting and decompressing it.
    pub fn read_entry<F>(&self, entry: &CpkEntry, mut read_at: F) -> Result<Vec<u8>>
    where
        F: FnMut(u64, usize) -> Result<Vec<u8>>,
    {
        let size = usize::try_from(entry.file_size).map_err(|_| {
            Error::corrupt("CPK", format!("{} exceeds the address space", entry.name))
        })?;
        if size == 0 {
            return Ok(Vec::new());
        }
        let mut raw = read_at(entry.file_offset, size)?;
        if raw.len() != size {
            return Err(Error::Truncated { required: size, available: raw.len() });
        }
        if let Some(key) = self.file_key {
            decrypt_cri_block(&mut raw, entry.file_offset, key);
        }
        if !layla::is_compressed(&raw) {
            return Ok(raw);
        }
        let decoded = layla::decompress(&raw)?;
        if entry.is_compressed && decoded.len() as u64 != entry.extract_size {
            return Err(Error::corrupt(
                "CPK",
                format!(
                    "{} decoded to {} bytes, expected {}",
                    entry.name,
                    decoded.len(),
                    entry.extract_size
                ),
            ));
        }
        Ok(decoded)
    }

    /// Reads one entry from the in-memory archive `bytes`.
    pub fn extract_entry(&self, bytes: &[u8], entry: &CpkEntry) -> Result<Vec<u8>> {
        self.read_entry(entry, slice_reader(bytes))
    }

    /// Finds `path` (see [`CpkArchive::find`]) and reads it from the in-memory archive `bytes`.
    pub fn extract(&self, bytes: &[u8], path: &str) -> Result<Vec<u8>> {
        let entry = self
            .find(path)
            .ok_or_else(|| Error::corrupt("CPK", format!("`{path}` is not in the archive")))?;
        self.extract_entry(bytes, entry)
    }
}

/// Packs `(path, bytes)` files into a CPK archive: header table at 0x10, `TOC ` at 0x800, files
/// 0x800-aligned after it. With `compress`, files over 0x100 bytes are stored CRILAYLA-compressed
/// when that makes them smaller.
pub fn pack_cpk(files: &[(&str, &[u8])], compress: bool) -> Result<Vec<u8>> {
    let mut stored = Vec::with_capacity(files.len());
    for &(_, data) in files {
        let packed = if compress && data.len() > layla::PREFIX_LEN {
            Some(layla::compress(data)?).filter(|packed| packed.len() < data.len())
        } else {
            None
        };
        stored.push(packed);
    }
    let toc_offset = ALIGN;
    let toc = |content_offset: u64| -> Result<UtfTable> {
        let mut rows = Vec::with_capacity(files.len());
        let mut cursor = content_offset - toc_offset;
        for (id, ((path, data), packed)) in files.iter().zip(&stored).enumerate() {
            let (dir, name) = path.rsplit_once('/').unwrap_or(("", *path));
            let size = packed.as_ref().map_or(data.len(), Vec::len);
            let narrow = |len: usize| {
                u32::try_from(len).map_err(|_| Error::corrupt("CPK", "file exceeds 4 GiB"))
            };
            rows.push(vec![
                Value::String(dir.to_owned()),
                Value::String(name.to_owned()),
                Value::U32(narrow(size)?),
                Value::U32(narrow(data.len())?),
                Value::U64(cursor),
                Value::U32(u32::try_from(id).map_err(|_| Error::corrupt("CPK", "too many files"))?),
            ]);
            cursor = (cursor + size as u64).next_multiple_of(ALIGN);
        }
        Ok(UtfTable {
            name: "CpkTocInfo".into(),
            columns: vec![
                Column::new("DirName", ColumnType::String),
                Column::new("FileName", ColumnType::String),
                Column::new("FileSize", ColumnType::U32),
                Column::new("ExtractSize", ColumnType::U32),
                Column::new("FileOffset", ColumnType::U64),
                Column::new("ID", ColumnType::U32),
            ],
            rows,
        })
    };
    // Row values are fixed-width, so the TOC length does not depend on the content offset.
    let toc_len = toc(0x1_0000_0000)?.to_bytes()?.len() as u64;
    let content_offset = (toc_offset + CONTAINER_LEN as u64 + toc_len).next_multiple_of(ALIGN);
    let toc_bytes = toc(content_offset)?.to_bytes()?;
    let content_len: u64 = stored
        .iter()
        .zip(files)
        .map(|(packed, (_, data))| packed.as_ref().map_or(data.len(), Vec::len) as u64)
        .map(|len| len.next_multiple_of(ALIGN))
        .sum();
    let header_bytes = UtfTable {
        name: "CpkHeader".into(),
        columns: vec![
            Column::new("ContentOffset", ColumnType::U64),
            Column::new("ContentSize", ColumnType::U64),
            Column::new("TocOffset", ColumnType::U64),
            Column::new("TocSize", ColumnType::U64),
            Column::new("Files", ColumnType::U32),
            Column::new("Align", ColumnType::U16),
        ],
        rows: vec![vec![
            Value::U64(content_offset),
            Value::U64(content_len),
            Value::U64(toc_offset),
            Value::U64(CONTAINER_LEN as u64 + toc_len),
            Value::U32(
                u32::try_from(files.len()).map_err(|_| Error::corrupt("CPK", "too many files"))?,
            ),
            Value::U16(ALIGN as u16),
        ]],
    }
    .to_bytes()?;
    if (CONTAINER_LEN + header_bytes.len()) as u64 > toc_offset {
        return Err(Error::corrupt("CPK", "header table overflows the TOC offset"));
    }

    let container = |magic: &[u8; 4], table: &[u8], out: &mut Vec<u8>| {
        out.extend_from_slice(magic);
        out.extend_from_slice(&0xFFu32.to_le_bytes());
        out.extend_from_slice(&(table.len() as u64).to_le_bytes());
        out.extend_from_slice(table);
    };
    let mut out = Vec::with_capacity((content_offset + content_len) as usize);
    container(CPK_MAGIC, &header_bytes, &mut out);
    out.resize(toc_offset as usize, 0);
    container(TOC_MAGIC, &toc_bytes, &mut out);
    out.resize(content_offset as usize, 0);
    for (packed, (_, data)) in stored.iter().zip(files) {
        out.extend_from_slice(packed.as_deref().unwrap_or(*data));
        out.resize((out.len() as u64).next_multiple_of(ALIGN) as usize, 0);
    }
    Ok(out)
}

/// One extracted file of a [`CpkExtraction`].
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CpkFileRecord {
    pub id: usize,
    pub file: String,
    pub size_bytes: u64,
}

/// Summary of [`extract_cpk`].
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CpkExtraction {
    pub archive: String,
    pub entry_count: usize,
    pub total_bytes: u64,
    pub files: Vec<CpkFileRecord>,
}

fn read_file_range(file: &mut std::fs::File, offset: u64, len: usize) -> Result<Vec<u8>> {
    use std::io::{Read, Seek, SeekFrom};
    let mut buffer = vec![0u8; len];
    file.seek(SeekFrom::Start(offset))?;
    file.read_exact(&mut buffer)?;
    Ok(buffer)
}

/// Extracts every entry of the archive at `archive` below `destination` with `threads` workers
/// doing positioned reads. Every output path is validated (traversal, duplicates) before the
/// first write; `create_new` refuses to overwrite existing files.
pub fn extract_cpk(
    archive: &Path,
    destination: &Path,
    create_new: bool,
    threads: usize,
) -> Result<CpkExtraction> {
    use std::collections::HashSet;
    use std::io::Write;
    use std::sync::Mutex;
    use std::sync::atomic::{AtomicUsize, Ordering};

    let cpk = CpkArchive::open_file(archive)?;
    let mut paths = Vec::with_capacity(cpk.entries.len());
    let mut unique = HashSet::with_capacity(cpk.entries.len());
    for entry in &cpk.entries {
        let path = entry
            .output_path()
            .ok_or_else(|| Error::corrupt("CPK", format!("unsafe path {}", entry.path())))?;
        if !unique.insert(path.to_string_lossy().replace('\\', "/").to_ascii_lowercase()) {
            return Err(Error::corrupt("CPK", format!("duplicate path {}", path.display())));
        }
        paths.push(path);
    }

    std::fs::create_dir_all(destination)?;
    let next = AtomicUsize::new(0);
    let failure: Mutex<Option<Error>> = Mutex::new(None);
    let sizes: Vec<AtomicUsize> = paths.iter().map(|_| AtomicUsize::new(0)).collect();
    let fail = |error: Error| {
        if let Ok(mut slot) = failure.lock() {
            slot.get_or_insert(error);
        }
    };
    std::thread::scope(|scope| {
        for _ in 0..threads.clamp(1, 32) {
            scope.spawn(|| {
                let mut file = match std::fs::File::open(archive) {
                    Ok(file) => file,
                    Err(error) => return fail(error.into()),
                };
                loop {
                    let index = next.fetch_add(1, Ordering::Relaxed);
                    if index >= paths.len() || failure.lock().ok().is_none_or(|slot| slot.is_some())
                    {
                        return;
                    }
                    let result = cpk
                        .read_entry(&cpk.entries[index], |offset, len| {
                            read_file_range(&mut file, offset, len)
                        })
                        .and_then(|bytes| {
                            let output = destination.join(&paths[index]);
                            if let Some(parent) = output.parent() {
                                std::fs::create_dir_all(parent)?;
                            }
                            let mut options = std::fs::OpenOptions::new();
                            options.write(true);
                            if create_new {
                                options.create_new(true);
                            } else {
                                options.create(true).truncate(true);
                            }
                            options.open(&output)?.write_all(&bytes)?;
                            sizes[index].store(bytes.len(), Ordering::Relaxed);
                            Ok(())
                        });
                    if let Err(error) = result {
                        return fail(error);
                    }
                }
            });
        }
    });
    if let Some(error) = failure.into_inner().ok().flatten() {
        return Err(error);
    }

    let files: Vec<CpkFileRecord> = paths
        .iter()
        .zip(&sizes)
        .enumerate()
        .map(|(id, (path, size))| CpkFileRecord {
            id,
            file: path.to_string_lossy().replace('\\', "/"),
            size_bytes: size.load(Ordering::Relaxed) as u64,
        })
        .collect();
    Ok(CpkExtraction {
        archive: archive.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
        entry_count: files.len(),
        total_bytes: files.iter().map(|file| file.size_bytes).sum(),
        files,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn text(len: usize) -> Vec<u8> {
        b"Kamehameha! ".iter().copied().cycle().take(len).collect()
    }

    #[test]
    fn packed_archive_lists_and_extracts_raw_and_compressed_files() {
        let model = text(5000);
        let archive = pack_cpk(
            &[
                ("chara/GOK/GOK.emd", &model),
                ("system/custom_skill.cus", b"CUS"),
                ("root.bin", b""),
            ],
            true,
        )
        .unwrap();
        let cpk = CpkArchive::parse(&archive).unwrap();
        assert_eq!(cpk.file_key, None);
        assert_eq!(cpk.entries.len(), 3);

        let goku = &cpk.entries[0];
        assert_eq!(goku.dir_name.as_deref(), Some("chara/GOK"));
        assert_eq!(goku.name, "GOK.emd");
        assert!(goku.is_compressed);
        assert_eq!(goku.extract_size, 5000);
        assert!(goku.file_size < 500);
        assert_eq!(goku.file_offset % ALIGN, 0);
        assert_eq!(cpk.extract(&archive, "CHARA/gok/gok.EMD").unwrap(), model);
        assert_eq!(cpk.extract(&archive, "custom_skill.cus").unwrap(), b"CUS");
        assert_eq!(cpk.entries[2].dir_name, None);
        assert_eq!(cpk.extract(&archive, "root.bin").unwrap(), b"");
        assert!(cpk.extract(&archive, "missing.bin").is_err());
    }

    #[test]
    fn encrypted_archives_are_keyed_by_file_name() {
        let payload = text(700);
        let mut archive =
            pack_cpk(&[("GOK.cus", &payload), ("VEG.bac", b"Final Flash")], true).unwrap();
        for name in ["data2.cpk", "002AB8F4-data2.cpk"] {
            let mut encrypted = archive.clone();
            decrypt_cri_block(&mut encrypted, 0, cri_key_from_filename(name));
            let cpk = CpkArchive::open("data2.cpk", slice_reader(&encrypted)).unwrap();
            assert_eq!(cpk.file_key, Some(cri_key_from_filename(name)));
            let gok = cpk.find("GOK.cus").unwrap();
            assert_eq!(cpk.extract_entry(&encrypted, gok).unwrap(), payload);
            assert!(CpkArchive::parse(&encrypted).is_err());
        }
        archive[0x10] ^= 0xFF;
        assert!(CpkArchive::parse(&archive).is_err());
    }

    #[test]
    fn scrambled_tables_and_bare_utf_tocs_are_read() {
        let mut archive = pack_cpk(&[("a/b.bin", b"payload")], false).unwrap();
        // Scramble the header table in place (the CPK container stays plain).
        let header_len = u32::from_le_bytes(archive[8..12].try_into().unwrap()) as usize;
        crate::crypt::decrypt_utf_table(&mut archive[0x10..0x10 + header_len]);
        // Replace the `TOC ` container by its bare @UTF table at the same offset.
        let toc = ALIGN as usize;
        let toc_len = u32::from_le_bytes(archive[toc + 8..toc + 12].try_into().unwrap()) as usize;
        archive.copy_within(toc + 0x10..toc + 0x10 + toc_len, toc);
        let cpk = CpkArchive::parse(&archive).unwrap();
        assert_eq!(cpk.extract(&archive, "a/b.bin").unwrap(), b"payload");
    }

    #[test]
    fn corrupt_archives_are_errors() {
        let archive = pack_cpk(&[("x.bin", b"0123456789")], false).unwrap();
        assert!(CpkArchive::parse(&archive[..0x20]).is_err());
        assert!(CpkArchive::parse(&archive[..ALIGN as usize + 0x18]).is_err());
        let cpk = CpkArchive::parse(&archive).unwrap();
        assert!(cpk.extract(&archive[..archive.len() - ALIGN as usize], "x.bin").is_err());
        assert!(CpkArchive::parse(b"NOPE").is_err());
    }

    #[test]
    fn output_paths_reject_traversal_and_drives() {
        let entry = |dir: Option<&str>, name: &str| CpkEntry {
            id: 0,
            name: name.into(),
            dir_name: dir.map(str::to_owned),
            file_size: 0,
            extract_size: 0,
            file_offset: 0,
            is_compressed: false,
        };
        assert_eq!(
            entry(Some("data/chara"), "GOK.cms").output_path(),
            Some(PathBuf::from("data/chara/GOK.cms"))
        );
        assert!(entry(Some("../x"), "a.bin").output_path().is_none());
        assert!(entry(Some("C:"), "a.bin").output_path().is_none());
        assert!(entry(Some("data"), "..").output_path().is_none());
        assert!(entry(None, "sub/evil.bin").output_path().is_none());
    }

    #[test]
    fn extracts_archives_on_disk() {
        let temp = std::env::temp_dir().join(format!("shenron-cri-{}", std::process::id()));
        std::fs::create_dir_all(&temp).unwrap();
        let path = temp.join("data.cpk");
        let big = text(3000);
        std::fs::write(&path, pack_cpk(&[("ui/a.txt", &big), ("b.txt", b"B")], true).unwrap())
            .unwrap();
        let out = temp.join("out");
        let report = extract_cpk(&path, &out, true, 4).unwrap();
        assert_eq!(report.entry_count, 2);
        assert_eq!(report.total_bytes, 3001);
        assert_eq!(std::fs::read(out.join("ui/a.txt")).unwrap(), big);
        assert!(extract_cpk(&path, &out, true, 2).is_err());
        assert_eq!(extract_cpk(&path, &out, false, 2).unwrap().total_bytes, 3001);
        std::fs::remove_dir_all(&temp).unwrap();
    }
}
