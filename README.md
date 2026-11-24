# Shenron

Platform behind `dragonballfr.com`: Bun 1.4.5 HTTP API & SSR server, Discord bot, manga translation studio, and Akira Toriyama databook pipeline. The Rust workspace (`shenron-site` Dioxus 0.8 SSR, `shenron-edge`, `shenron-mcp`, Koharu studio, FFI) lives in [aphrody-labs/wiki](https://github.com/aphrody-labs/wiki).

[![license](https://img.shields.io/github/license/aphrody-labs/shenron)](LICENSE)

## Why

Maintaining community wikis, bilingual manga chapter scans, search indexes, and Discord bots across disconnected scripts creates drift between canonical lore data and production apps. `shenron` brings the web portal, API, Discord bot, and pipeline tools into a single Bun workspace (`@aphrody/shenron-*` packages). The Rust workspace (engine, Koharu studio, `shenron-mcp`, FFI, deployd, edge, desktop) lives in [aphrody-labs/wiki](https://github.com/aphrody-labs/wiki).

## Layout

| Path | Role |
|---|---|
| `crates/*` | Full native Rust backend (`shenron-api`, `shenron-cli`, `shenron-edge`, `shenron-mcp`, `shenron-ocr-core`, `shenron-rag`, `shenron-manga`, `shenron-studio`) |
| `apps/site` | Pure Bun web UI (`127.0.0.1:3001`, fronted by Rust `shenron serve`) |
| `apps/bot` | Pure Discord.js v14 Gateway bot (`discordx`) calling Rust `SHENRON_API_URL` |
| `apps/activity` | Discord Embedded Activity UI |
| `packages/*` | Shared TypeScript packages (`@aphrody/shenron-*`, including `packages/db` Drizzle schema/migrations) |
| `services/python-media` | Python media crawler and yt-dlp backend |
| `data/` | Canonical Dragon Ball content; the wiki repository reads it through `../shenron/data` (`SHENRON_DATA_DIR`) |
| `deploy/` | Kiri + Alpine 3.21 musl images (`deploy/kiri/`), edge & Garage config, SQL migrations, Cloudflare Access |
| `scripts/` | Build, audit, translation, and ship automation |

## Install & Development

```sh
bun install
just check
just lint
just test
```

## Self-hosting

Production moves to a Rust stack on our own hosts, without a PaaS, Docker, SSH or nginx: [ADR 0009](docs/decisions/0009-auto-hebergement-rust-integral.md). Status per step lives in `.claude/goal.json`; dated dependency versions in [`docs/research/rust-stack-2026-11-19.md`](docs/research/rust-stack-2026-11-19.md). The Rust pieces are built in [aphrody-labs/wiki](https://github.com/aphrody-labs/wiki); this repository consumes their output through `packages/config/src/wiki-artifacts.ts` ([`docs/development/rust.md`](docs/development/rust.md)).

| Piece | Location | Replaces |
|---|---|---|
| Release agent, signed manifests, atomic swap and rollback | `shenron-deployd` (wiki) | SSH and `git pull` deploys |
| Reverse proxy, TLS, ACME, disk cache | `shenron-edge` (wiki), `deploy/edge` | nginx, certbot |
| Object storage and CDN origin | `deploy/garage` | Cloudflare R2 and the CDN Worker |
| MCP server, public and admin tiers | `shenron-mcp` (wiki) | ad-hoc SQL consoles |

Bun is pinned once: `package.json#packageManager` and `deploy/environment.json` (checked by `bun scripts/deploy/environment.ts --check`). Deploys follow `docs/runbooks/` and `just deploy-check`; a prd change takes the deploy lock first.

Contributions follow the [organization guide](https://github.com/aphrody-labs/.github/blob/main/CONTRIBUTING.md). Report vulnerabilities as described in the [security policy](https://github.com/aphrody-labs/.github/blob/main/SECURITY.md).

## License

Apache-2.0, see [LICENSE](LICENSE).
