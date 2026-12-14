---
name: aphrody-factory
description: >-
  Aphrody engineering reference: Bun + Rust flat workspace (src/), Fat-LTO/AOT builds,
  CachyOS Linux + Kiri + Asterinas OS, WGPU 30 WGSL dual-mode Hyprland/Gamescope compositor,
  Dioxus 0.8 + NSH + Material 3 Expressive UI, and Cloudflare Worker (src/edge, src/estate).
---

# Aphrody Factory — Domain Reference

## 1. Build & Verification Matrix

- **Orchestrator** (`product.toml`): `bun bd`, `just`, `depot_tools` (`DEPS`), `ninja`, `mold`, and `bun run aphrody check`.
- **Docs & Design Sync**: `bun tools/sync-docs-from-code.ts --check`, `bun tools/design-workflow.ts`, `bun tools/auto-deploy.ts verify`, `bun tools/humanize-check.ts`.
- **Compiler & LTO**: `rustc` (`opt-level=3`, `lto=fat`, `codegen-units=1`, `panic=abort`), `clang -O3 -flto=full -fuse-ld=mold`, Wasm32 (`-Oz` + `wasm-opt`), Bun AOT (`--compile --aot --trim`).
- **Windows Cargo Safety**: Never run cold `--workspace` builds on PC CPU; set `$env:RUSTC_WRAPPER = ""` and `$env:CARGO_TARGET_DIR = "$env:USERPROFILE\.cache\cargo-target"` for single-crate checks, or dispatch heavy builds to fleet nodes (`n1` / `n2`).

## 2. OS & Kernel (`crates/os/linux/`, `src/kiri/`, `src/os_kernel/`)

- **Declarative Kernel Pins**: `crates/os/linux/kernel.toml` tracks mainline, stable, CachyOS kernel, PKGBUILDs, and `chwd` hardware profiles (managed by `aphrody-linux` in `crates/os/linux/`).
- **FFI & Isolation**: `packages/linux-types` (`bun:ffi`), `crates/os/kiri_vmm` (MicroVM), `crates/os/linux` (framekernel). Zero WSL2.

## 3. Dual-Mode Wayland Compositor & 3D (`src/wayland/`, `src/world/`, `src/android/`)

- **WGPU 30 / WGSL 4K 120 Hz**: Zero WebGL 2. `src/wayland/src/session_modes.rs` hot-switches `HyprlandDesktop` (`Operate`) and `GamescopeBigPicture` (`Experience`, Bevy + Project Genie 4) without restarting apps.
- **Measured Ecosystem Configs**: `configs/design/desktop-systems.json` (`googlebook_m3`, `omarchy_hyprland`, `hyprmac_bsp`, `android_freeform`, `fluent_mica`), `configs/ecosystem/omarchy-themes.json` (12 themes with R2 previews), `configs/ecosystem/hyprland-plugins.json` (21 plugins).
- **3D & Android Surfaces**: `src/world/` (`aphrody-world-forge`, GLB magic `676c5446`), `src/android/wl/` (Wayland bridge), `src/android/web/` (single WebGPU `<canvas>`).

## 4. UI Shell, Design Engine & Edge (`src/ui/`, `crates/design/`, `src/edge/`, `src/estate/`)

- **Pure-Rust UI**: `src/ui/` (Dioxus 0.8 SSR + Wasm + Blitz, `validate_safe_slug` CWE-22 guard, zero inline `<script>` tags in SSR HTML) and `src/nsh-cli/` (Native Shell).
- **Material 3 Expressive**: `configs/design/material3.json` (compiled by `tools/m3-kotlin-json.ts` from `androidx.compose.material3.tokens`), audited by `crates/design/src/audit.rs` (WCAG 2.2 AA, `>= 48px` touch targets, `prefers-reduced-motion`, zero raw hex).
- **Cloudflare Edge**: `src/edge/` (`fw-edge` Rust/Wasm Worker + Durable Objects, `src/edge/wrangler.jsonc`) and `src/estate/` (`aphrody-estate` DNS/R2/Worker reconciliation).
