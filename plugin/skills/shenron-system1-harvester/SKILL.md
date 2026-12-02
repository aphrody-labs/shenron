---
name: shenron-system1-harvester
description: >-
  Operate Shenron's unified ML Dragon Ball harvester, native Bun Web API runtime,
  Bun FFI / Rust PyO3 / Python ctypes ABI 6 bridges, 7-domain System 1 Jev decision
  engine, hardware auto-detection (RTX 4070 / CPU / WebGPU-WASM), and FluxDown/Hurl ops.
---

# Shenron System 1 & Unified Harvester Playbook

## 1. Hardware Auto-Detection & Model Switching

- Probe live hardware & selected engine/model: `just runtime-probe` (`scripts/ops/shenron-runtime.ts probe`)
- Hot-switch mode: `just runtime-switch --mode rtx4070|cpu|wasm|auto`
- Canonical 3-mode catalog (`packages/config/src/chat-model.ts` -> `SYSTEM1_MODEL_CATALOG`):
  - `rtx4070`: `unsloth/Qwen3-8B-GGUF` (`Q4_K_M`, `gpuLayers: -1`, `llama-server-gpu`, `/no_think`)
  - `cpu`: `HuggingFaceTB/SmolLM3-3B-GGUF` (`Q4_K_M`, `gpuLayers: 0`, `llama-server-cpu`, `/no_think`)
  - `wasm`: `onnx-community/Qwen3-0.6B-ONNX` (`q4`, `@huggingface/transformers` v4 + `onnxruntime-web`)

## 2. Native Bridges (Bun <-> Rust <-> Python)

- **Bun -> Rust**: `bun:ffi` via `@aphrody/shenron-native/worker` (`ShenronWorkerPool.jevDecide` / `jevRerank`) auto-resolving `/opt/shenron/current/native/libshenron_ffi.so` (ABI 6).
- **Python -> Rust**: `src/py/media/shenron_media/native_bridge.py` (`ShenronNativeBridge`) binds `libshenron_ffi.so` (ABI 6) through `ctypes`.

## 3. System 1 Decision Engine (7 Domains)

- CLI: `just system1-status` / `just system1-decide <crawl|index|rag|canon|wiki|manga|databook> ...`
- Cascade: `rust-bun-ffi` -> `provider-http` (TypeSafe / `llama-server`) -> `python-bridge` -> strict `abstention`.
- Databook freeze guard: passing `--frozen` returns `status: "frozen_blocked"` before any model call.

## 4. Unified Worldwide Harvester & Bun Web APIs

- CLI: `just harvest` / `just harvest-status` / `bun scripts/ops/dragon-ball-harvester.ts serve --port 17900`
- Uses `HTMLRewriter`, `Bun.FetchSession`, `Bun.CookieMap`, `Bun.dns.prefetch`, `fetch.preconnect`, `Bun.WebView`, `Bun.XML`/`JSONL`/`YAML`/`TOML`/`JSON5`, `Bun.zstdCompressSync`, `Bun.gunzipSync`, `Bun.hash.xxHash64`, `Bun.randomUUIDv7`, `URLPattern`, and `Bun.serve({ routes, websocket })`.
- Multi-process SQLite WAL safety: always wrap writes in `db.transaction(fn).immediate()` (`BEGIN IMMEDIATE`) so systemd timers and manual CLI runs never hit `SQLITE_BUSY` on lock upgrade.

## 5. Live Production Verification

- Always prove health with `hurl --test infra/hurl/shenron-health.hurl`.
- Scheduled runs: `.github/workflows/manga-factory.yml` (every 6 h).
