// SPDX-License-Identifier: Apache-2.0
//! Unified Game RE engine, DBXV2 binary formats, CRIWARE CPK/CRILAYLA/UTF VFS,
//! EasyAntiCheat inspection, and live AOB/process memory scanners.
//! Merged cleanly from `nie-dbxv2-re` and `yolo-re-core/game` with zero duplication.

pub mod catalog;
pub mod error;
pub mod formats;
pub mod fs;
pub mod gameplay;
pub mod inventory;
pub mod live;
pub mod reverse;
pub mod steam;
pub mod text;
pub mod unified;
pub mod world;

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
pub use fs::{
    cpk::{CpkArchive, CpkEntry, CpkExtraction, CpkFileRecord, extract_cpk, pack_cpk},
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

/// Crate version of the unified RE engine.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
