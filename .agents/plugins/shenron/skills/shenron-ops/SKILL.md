---
name: shenron-ops
description: Gate, deploy-plan, control-plane, and zero-friction LLM gateway commands for the unified Rust + Bun Shenron repository.
---

# shenron-ops

- **Full CI gates**: `just ci` (`just drift`, `just check`, `just lint`, `just test`).
- **Scoped Bun tests**: `bun --filter @aphrody/shenron-bot test`, `bun test scripts/`.
- **Rust heavy builds & tests (run on `fr1`)**: `just build-shenron`, `just cargo-test`, `just cargo-lint`.
- **Full-Rust deploy & version gates**: `just deploy-check`, `just deploy-plan`, `just bump`.
- **Isolated Control Plane (`127.0.0.1:5090`)**: `just dashboard` (Web UI + Queue + Skills + MCP + `/api/llm/*`).
- **Zero-Friction LLM Data Gateway (`127.0.0.1:5091`)**: `just llm-gateway` (`GET /api/llm/status|schema`, `POST /api/llm/pg|pg/batch|redis|proxy|api`, `ANY /api/llm/server/*`).
- **Native Rust backend probes (`shenron serve`, port `3000`)**: `/api/v1/health`, `/api/local/health`, `/api/v1/series`, `/api/v1/sources`, `/api/public/rag/search?q=...`, `/.well-known/mcp.json`.
