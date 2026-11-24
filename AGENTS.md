# Shenron: agent contract (`AGENTS.md`)

Shenron is the platform behind dragonballfr.com: web portal, Discord bot, API, editorial pipeline (databook OCR and translation), Shenron Studio (manga translation, code name Koharu), media pipelines, RAG and MCP server. It is a standalone product repository (`github.com/aphrody-labs/shenron`, branch `main`) with no dependency on the Aphrody monorepo. `CLAUDE.md` imports this file.

## Stack

- Runtime and tooling: unified Bun `canary` (official upstream `oven-sh/bun` canary channel, no version or hash pin, actively following upstream changelogs via `just bun-canary`; no fork) + Rust workspace (`Cargo.toml`, `crates/*`) in a single unified monorepo (`github.com/aphrody-labs/shenron`). Single self-hostable binary: `shenron` (`crates/shenron-cli`, `--features selfhost`: `shenron serve|api|mcp|edge|...`, systemd unit `deploy/systemd/shenron.service`, docs `docs/development/rust.md`).
- Dependencies come from public npm and PyPI at their newest versions, read live. Code that used to come from Aphrody packages lives in this repository.
- Backend and boundaries (ADR 0010, completed): 100% of the HTTP backend, public/v1/local/internal-bot APIs, MCP, subdomain routing, streaming media/HLS proxy, OCR/ML/RAG/Studio, and deploy/ops control plane live in native Rust (`crates/shenron-api` + `crates/shenron-cli`, single binary `shenron serve --listen 127.0.0.1:3000 --site-upstream http://127.0.0.1:3001 --public`, systemd unit `deploy/systemd/shenron.service`). The legacy Bun backend `apps/server` is retired. Bun runs ONLY the web UI (`apps/site`, `apps/activity`), the pure Discord.js v14 Gateway bot (`apps/bot` calling `SHENRON_API_URL`), and the Drizzle DB schema/migrations (`packages/db`). Frontends and `apps/bot` never open direct database connections or embed backend HTTP servers.
- UI (ADR 0010, resolving ADR 0008 vs ADR 0009): `apps/site` (Bun UI on `127.0.0.1:3001` behind Rust `shenron serve`) alongside Dioxus 0.8 (`crates/shenron-site`) and `gpui-kit` / Blitz (`crates/shenron-studio`) for GPU desktop and studio surfaces.
- Data: native PostgreSQL under systemd on `prd` with daily pure-Rust `shenron ops backup-pg` backups (`deploy/systemd/shenron-postgres-backup.timer`) and native Redis 8 via `REDIS_URL` with transparent fallback to bounded in-process `MemoryCache` (LRU 10k) in Rust `shenron-api` (no Docker).
- Direction: native self-hosted Rust backend (`shenron.service`, `shenron-control.service`, `shenron-edge.service`) + Bun UI/Bot (`shenron-site.service`, `shenron-bot.service`) under hardened systemd units without PaaS, Docker, Compose, SSH or nginx (`docs/decisions/0009-auto-hebergement-rust-integral.md`, `docs/decisions/0010-backend-unique-dioxus-ssr-purge-docker-next.md`). Step status and evidence: `.claude/goal.json`. Runbooks: `docs/runbooks/` (deployd, Garage CDN, MCP admin); skill `shenron-selfhost`.

## Layout

- `crates/*` (full native Rust backend `shenron-api`, unified CLI/server/control-plane `shenron-cli`, Pingora `shenron-edge`, `shenron-mcp`, 2026 ONNX OCR `shenron-ocr-core`, hybrid BM25/ONNX RAG `shenron-rag`, native manga pipeline `shenron-manga`, GPUI `shenron-studio`).
- `apps/site` (pure Bun web UI fronted by Rust `shenron serve`), `apps/bot` (pure Discord.js v14 Gateway bot), `apps/activity` (Discord Activity UI).
- `packages/*` (`@aphrody/shenron-*` workspace packages, including `packages/db` Drizzle schema/migrations), `data/` (canonical Dragon Ball content; `SHENRON_DATA_DIR`).
- `deploy/` (systemd units, nginx during transition, SQL migrations, environment manifest), `scripts/`, `docs/` (ADRs and runbooks), `.agents/skills` (skills).
- Map: `MAP.tsv` lists every area with its tracked file count, bytes, tier and gate; default searches skip vendored trees, lockfiles and generated output (`.rgignore`, `.fdignore`). Rust work and how Bun consumes it: `docs/development/rust.md`.

## Hosts

- `prd`: production, shenron and rosegriffon only. `fr1`: builds and CI. `fr2`: previews, tests, edge (self-hosted Cloudflare). Always `timeout N ssh <host>`.
- rosegriffon is a separate product repo (`$WORKSPACE_ROOT/rosegriffon`) and a separate agent: coordinate through files, never touch its services, take `$DEPLOY_LOCK` before a prd deploy.

## Rules

- Commit directly on `main` in logical commits; run gitleaks before every push. Never `git add -A`, stash or reset on a shared tree. Commit with `git commit -- <paths>`: a plain `git commit` takes every file other agents have staged in the shared index. `git pull --rebase` refuses while the tree has unstaged edits: `git fetch`, then push only when behind is 0.
- Tags: `v*` triggers `release.yml`; snapshots use `session-<date>-<sha>`.
- No hardcoded Bun version or hash pin anywhere: `deploy/environment.json` tracks upstream `oven-sh/bun` `canary`, enforced in pure Rust by `shenron deploy check` (zero Bash/PowerShell/JS deploy scripts; `just bun-canary` inspects live upstream changelogs). The Shenron app release version source is root `package.json#version` (`scripts/release/check-version.ts`).
- fr1 is shared and often loaded (load above 90 on 12 cores was measured): one heavy build at a time, and clean only build outputs you created. Linux checkouts on `fr1` live under `/srv/xbuild/src`, never in `/root` or `/home/ubuntu/src`. Garage replicates every object on each node: check `df` before a mirror or rebalance, and cap the rate, since an uncapped resync to prd (about 1.3 GB/min over WireGuard) cut its inbound UDP and returned 504 on the public site.
- Heavy Rust builds (`cargo build --release -p shenron-cli --features selfhost`, `just cargo-test`, `just cargo-lint`) run on `fr1`, never on the local workstation. Never run bare `bun test` at the root: `bun test <package>`.
- Secrets: never print, log or commit values; only `.env.example` is committed. No private data or generated artifact in a tracked file (a generated file is fixed at its generator).
- Bun only, on upstream `canary` (no version pin, actively tracking upstream changelogs); no Node, npm, yarn or pnpm. Code identifiers and comments in English, documentation in French (agent contracts in English). Heavy builds run on `fr1`, never on the workstation. Per-package `AGENTS.md` files add only what is specific to their directory.
- Proof is a screenshot of the rendered page or a checked API response, never an HTTP status alone.
- User-facing text goes through the i18n catalogues; no emoji, no AI attribution in code, docs or commits.
- Commands: `just` (see `justfile`): `just check`, `just test`, `just deploy-check`.

## Shared with the sibling product

Shenron (`$WORKSPACE_ROOT/shenron`, dragonballfr.com) and Rose Griffon (`$WORKSPACE_ROOT/rosegriffon`, rosegriffon.fr) share prd and part of their needs. Shared code exists once: a published crate or package, or a git dependency on the product that owns it; never a copy. The owner column is proposed; either agent may change it by editing this table in both files in the same step, and the other agent's work is never overwritten.

| Need | Owner | Consumer |
| --- | --- | --- |
| Koharu: OCR, translation, typesetting (service `koharu.`) | shenron | rosegriffon (wiki, zukan, databooks) calls the service or depends on the `koharu-*` crates of `aphrody-labs/wiki` |
| Video, anime, film (`tv.`): FFmpeg, libvlc, yt-dlp, HLS | shenron | rosegriffon |
| `filmcraft` (video engine): one source `github.com/aphrody-labs/filmcraft`, the vendored copies in both repos are removed | filmcraft repo | both |
| Admin dashboard (Rust, desktop first, web second) | shenron | rosegriffon plugs its own panels in |
| Auth and SSO (Better Auth: oauth-provider, passkey, api-key, agent-auth) | rosegriffon (`@rosegriffon/auth`, superset) | shenron-auth shrinks to Shenron configuration over it |
| Wiki and databook formats, CPK and game archive readers (`shenron-re` game module, `yolo-re-core`) | rosegriffon for Inazuma Eleven formats, shenron for Dragon Ball formats; one shared crate for the generic archive code | both |
| CDN (R2 origin, cdn-sync) | rosegriffon (`infra/docker/cdn-sync`) | shenron |
| Deploy on prd: compose per product, `$DEPLOY_LOCK` (flock) before any prd change, nginx and tunnel routes in each product's own files | each product for its own units | never touch the other product's units |

Coordination goes through files (this table, `docs/` notes, commits on `main`), not through live edits of the other repository.
