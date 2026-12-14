---
name: aphrody-brand
description: "Declarative product identity pipeline driven by product.toml and src/brand. Use when changing product names, domains, URLs, app IDs, icons, or verifying Material 3 baseline and Zed compatibility alignment."
---

# Aphrody Declarative Identity Pipeline

Non-visual product metadata flows from [`product.toml`](../../../../product.toml). Do not scatter hardcoded product strings across crates.

> **Visual Brand Rule**: Official Material 3 Expressive (`configs/design/material3.json`, compiled from `androidx.compose.material3.tokens` by `tools/m3-kotlin-json.ts`) defines all colors, typography, shapes, elevations, and springs. Never add custom color seeds (`seed`, `seed_hex`) or custom M3 palettes to `product.toml`, `src/brand/`, or `src/ui/`.

## Components

1. **`product.toml`** (repo root): Declares `name`, `display_name`, `version`, `license`, `organization`, `orchestrator`, and `[layout]` directory map.
2. **`src/brand/`** (`src/brand/Cargo.toml`, `src/brand/src/brand.rs`): Compile-time and runtime product identity constants (`APP_NAME`, `APP_SLUG`, `ORG_NAME`, `HOMEPAGE_URL`, `URL_SCHEME`, `COMPAT_URL_SCHEME`, `CONFIG_DIR_NAME`, `LEGACY_CONFIG_DIR_NAME`), depending on `src/design/crates/m3`.
3. **`src/xtask/`** (`aphrody-xtask`): Pure-Rust workspace task runner and manifest/build checks.
4. **Live Brand Assets**: Verified R2 brand assets live at `https://aphrody.com/r2-assets/v1/brand/aphrody/avatar-512.png` and `favicon-64.png` (referenced in `src/ui/src/tokens.rs`).

## Verification Checklist

1. After editing `product.toml`, sync generated docs and run crate tests:
   ```powershell
   bun tools/sync-docs-from-code.ts --write
   bun tools/sync-docs-from-code.ts --check
   cargo test --manifest-path src/brand/Cargo.toml
   cargo test --manifest-path src/ui/Cargo.toml
   ```
2. Keep `zed://` and `.zed` compatibility constants intact in `src/brand/` so Zed extensions, settings, keymaps, and themes keep working without disruption.
