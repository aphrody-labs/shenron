// SPDX-License-Identifier: Apache-2.0
#![deny(unsafe_code)]
// `zerocopy_derive::KnownLayout` emits hygienic non-ASCII identifiers; `non_ascii_idents` is crate-level.
#![allow(non_ascii_idents)]
//! # `nie-dbxv2-re`
//!
//! Dragon Ball Xenoverse 2 reverse engineering: binary formats, CRIWARE CPK archives, live memory
//! inspection and game catalogue (`game`), with Shenron's C ABI (`ffi`), WebAssembly entrypoints
//! (`wasm`) and CLI (`bin/nie-dbxv2-re`).

pub mod game;
pub mod game_runtime;
pub use game::*;
pub use shenron_cri;
pub use shenron_pak;

/// Lists all file entries inside an Unreal Engine `.pak` archive (DBFZ, Kakarot, Sparking! ZERO,
/// Gekishin Squadra) using the in-tree `shenron-pak` core.
#[cfg(not(target_arch = "wasm32"))]
pub fn inspect_ue_pak_file(path: &std::path::Path) -> Result<Vec<String>> {
    let mut reader = std::io::BufReader::new(std::fs::File::open(path)?);
    let pak = shenron_pak::PakBuilder::new()
        .reader(&mut reader)
        .map_err(|e| ReError::ParseError { context: "shenron-pak", details: e.to_string() })?;
    Ok(pak.files())
}

/// Supported native archive container formats across all Dragon Ball PC/console titles.
#[cfg(not(target_arch = "wasm32"))]
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DragonBallArchiveKind {
    CriCpk,
    UnrealPak,
}

/// Summary report for one discovered Dragon Ball archive (`.cpk` or `.pak`).
#[cfg(not(target_arch = "wasm32"))]
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct DragonBallArchiveReport {
    pub path: String,
    pub kind: DragonBallArchiveKind,
    pub byte_len: u64,
    pub entry_count: usize,
    pub sample_entries: Vec<String>,
}

/// Recursively walks a Dragon Ball game installation directory (DBXV1, DBXV2, DBFZ, Kakarot,
/// The Breakers, Sparking! ZERO, Gekishin Squadra) and inspects every `.cpk` and `.pak` archive
/// using `shenron-cri` and `shenron-pak`.
#[cfg(not(target_arch = "wasm32"))]
pub fn scan_dragon_ball_archives(root: &std::path::Path) -> Result<Vec<DragonBallArchiveReport>> {
    fn walk(dir: &std::path::Path, out: &mut Vec<DragonBallArchiveReport>) -> Result<()> {
        for entry in std::fs::read_dir(dir)? {
            let entry = entry?;
            let path = entry.path();
            if path.is_dir() {
                walk(&path, out)?;
                continue;
            }
            let ext = path.extension().and_then(|s| s.to_str()).map(str::to_ascii_lowercase);
            let byte_len = entry.metadata().map(|m| m.len()).unwrap_or(0);
            match ext.as_deref() {
                Some("pak") => {
                    if let Ok(files) = inspect_ue_pak_file(&path) {
                        out.push(DragonBallArchiveReport {
                            path: path.display().to_string(),
                            kind: DragonBallArchiveKind::UnrealPak,
                            byte_len,
                            entry_count: files.len(),
                            sample_entries: files.into_iter().take(12).collect(),
                        });
                    }
                },
                Some("cpk") => {
                    if let Ok(cpk) = shenron_cri::cpk::CpkArchive::open_file(&path) {
                        out.push(DragonBallArchiveReport {
                            path: path.display().to_string(),
                            kind: DragonBallArchiveKind::CriCpk,
                            byte_len,
                            entry_count: cpk.entries.len(),
                            sample_entries: cpk
                                .entries
                                .iter()
                                .take(12)
                                .map(shenron_cri::cpk::CpkEntry::path)
                                .collect(),
                        });
                    }
                },
                _ => {},
            }
        }
        Ok(())
    }

    let mut reports = Vec::new();
    if root.exists() {
        walk(root, &mut reports)?;
    }
    Ok(reports)
}

#[allow(unsafe_code)]
pub mod ffi;
#[cfg(any(feature = "wasm", target_arch = "wasm32", test))]
pub mod wasm;
