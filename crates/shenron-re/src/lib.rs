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
pub use game::{catalog, error, formats, fs, inventory, live, steam, text, unified, world};
pub use shenron_cri;
pub use shenron_pak;

/// Lists all file entries inside an Unreal Engine `.pak` archive (DBFZ, Kakarot, Sparking! ZERO,
/// Gekishin Squadra) using the in-tree `shenron-pak` core.
#[cfg(not(target_arch = "wasm32"))]
pub fn inspect_ue_pak_file(path: &std::path::Path) -> Result<Vec<String>> {
    let mut reader = std::io::BufReader::new(std::fs::File::open(path)?);
    let pak = shenron_pak::PakBuilder::new()
        .reader(&mut reader)
        .map_err(|e| ReError::ParseError {
            context: "shenron-pak",
            details: e.to_string(),
        })?;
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
/// using `shenron-cri` / `CpkStreamReader` and `shenron-pak`.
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
            let ext = path
                .extension()
                .and_then(|s| s.to_str())
                .map(str::to_ascii_lowercase);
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
                }
                Some("cpk") => {
                    if let Ok(stream) = open_cpk_stream(&path) {
                        out.push(DragonBallArchiveReport {
                            path: path.display().to_string(),
                            kind: DragonBallArchiveKind::CriCpk,
                            byte_len,
                            entry_count: stream.entries.len(),
                            sample_entries: stream
                                .entries
                                .iter()
                                .take(12)
                                .map(|entry| match entry.dir_name.as_deref() {
                                    Some(dir) if !dir.is_empty() => {
                                        format!("{dir}/{}", entry.name)
                                    }
                                    _ => entry.name.clone(),
                                })
                                .collect(),
                        });
                    }
                }
                _ => {}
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

pub use catalog::{
    CANON_STATUS_DERIVED_GAME, DetectedGame, DragonBallGame, GameEngine, Platform, SaveLocation,
    filter_by_engine, filter_by_platform, find_game_by_android_package, find_game_by_id,
    find_game_by_steam_app_id, get_dragon_ball_catalog, scan_all_installed_games,
    scan_installed_android_packages, scan_installed_steam_games, search_catalog,
};
pub use error::{ReError, Result};
pub use formats::{
    bac::{BacFile, BacHitbox, BacMove},
    bdm::{BdmEntry, BdmFile, DamageType},
    cms::{CmsEntry, CmsFile},
    cus::{CusFile, CusSkill, SkillCategory},
    ean::{EanAnimation, EanFile, LocalPose},
    ema::{EmaAnimation, EmaCommand, EmaFile, EmaKeyframe, EmaKind},
    emb::{EmbFile, EmbRgbaTexture, EmbTextureEntry, TexturePixelFormat},
    emd::{EmdFile, EmdMesh, EmdModelPart, EmdSubmesh, EmdVertex},
    emm::{EmmFile, EmmMaterial, EmmParameter},
    emo::{EmgMesh, EmgSampler, EmgSubmesh, EmoFile, EmoNode, EmoPart},
    esk::{EskBone, EskFile},
    model_assemble::{AssembledCharacterModel, ModelPrimitive},
    moveset::{CharacterMoveset, MoveFrameData},
    msg::{MsgEntry, MsgFile},
    pup::{PupEntry, PupFile},
    sav::{Dxbv2Cac, Dxbv2Save},
};
#[cfg(not(target_arch = "wasm32"))]
pub use fs::cpk_stream::{extract_cpk_stream, open_cpk_stream};
pub use fs::{
    cpk::{CpkArchive, CpkEntry},
    cpk_stream::{
        CRI_VIOLA_FIXED_KEY, CpkExtraction, CpkFileRecord, CpkStreamReader, cri_key_from_filename,
        dbxv2_cpk_rank, decrypt_cri_block, decrypt_utf_table, entry_output_path,
    },
    crilayla::{compress_crilayla_mock, decompress_crilayla, decompress_crilayla_raw},
    eac::{
        EAC_MODULES_CDN_BASE_URL, EAC_PLATFORMS, EacCheckSite, EacCompiledPattern,
        EacGameModuleConfig, EacInstallInspection, EacScanReport, decrypt_eac_payload,
        encrypt_eac_payload, inspect_eac_install, is_eac_payload_encrypted, parse_bootstrapper_ini,
        scan_eac_sites,
    },
    vfs::{CacheCpkStats, XenoverseVfs, XenoverseVfsEntry},
};
pub use live::aob::AobPattern;
pub use steam::{
    Dbxv2Install, STEAM_APP_ID_DB_FIGHTERZ, STEAM_APP_ID_DB_KAKAROT, STEAM_APP_ID_DB_SPARKING_ZERO,
    STEAM_APP_ID_DBXV1, STEAM_APP_ID_DBXV2, SteamDepotRecord, SteamGameInstall,
    SteamPlanningLimits, inspect_dbxv2_install, scan_dragon_ball_installs,
};
pub use unified::{
    BinaryFunctionEntry, BinaryReOverview, Dbxv2UnifiedState, LiveWineOverview, ResolvedSkill,
    SaveOverview, UnifiedCharacterProfile,
};
pub use world::xenoverse3::{Xenoverse3Map, xenoverse3_prototype_map};

/// Version of the nie-dbxv2-re reverse engineering engine.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
