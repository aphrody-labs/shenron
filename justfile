# SPDX-License-Identifier: Apache-2.0
# One entry point for the unified Bun + Rust Shenron monorepo: `just` lists all recipes.
# Recipes call workspace Cargo and Bun scripts and never duplicate their logic.

# Bun Shell runs every recipe line, on Linux, WSL and Windows alike.
set shell := ["bun", "exec"]
set windows-shell := ["bun", "exec"]

[private]
default:
    @just --list --unsorted

# Build the single self-hostable unified Rust binary (`shenron serve|api|mcp|edge|...`)
[group('rust')]
build-shenron *args="":
    cargo build --release -p shenron-cli --features selfhost {{ args }}

# Type-check the Rust workspace crates
[group('rust')]
cargo-check *args="":
    cargo check --workspace --all-targets {{ args }}

# Run unit tests for the unified `shenron` binary (API + MCP + CLI)
[group('rust')]
cargo-test *args="":
    cargo test -p shenron-cli -p shenron-api -p shenron-mcp {{ args }}

# Clippy gate on the unified `shenron` binary crates
[group('rust')]
cargo-lint *args="":
    cargo clippy -p shenron-cli -p shenron-api -p shenron-mcp --features shenron-cli/selfhost --lib --bins -- -D warnings {{ args }}

# Launch the unified Shenron Zellij workspace (API + MCP + Pingora edge + xh probes)
[group('rust')]
zellij:
    zellij --layout deploy/zellij/shenron.kdl

# Probe the unified Shenron HTTP/MCP endpoints using xh (https://github.com/ducaale/xh)
[group('rust')]
probe base="http://127.0.0.1:5013":
    xh --check-status GET "{{ base }}/health"
    xh --check-status GET "{{ base }}/api/health"
    xh --check-status GET "{{ base }}/.well-known/mcp.json"

# Reproducible automated ops (native `shenron ops` replacing isolated shell/Python scripts)
[group('ops')]
ops-backup-pg *args="--dry-run --json":
    cargo run --release -p shenron-cli -- ops backup-pg {{ args }}

[group('ops')]
ops-migrate dir="apps/site/src/db/migrations" *args="":
    cargo run --release -p shenron-cli -- ops migrate --dir "{{ dir }}" {{ args }}

[group('ops')]
ops-verify *args="--json":
    cargo run --release -p shenron-cli -- ops verify {{ args }}

# Automatic SemVer bump & sync across package.json + Cargo.toml (`--auto --apply` to write)
[group('ops')]
bump *args="--check --json":
    cargo run --release -p shenron-cli -- bump {{ args }}

# Persistent SQLite parallel job queue (enqueue | list | run | cancel | stats)
[group('ops')]
queue *args="stats --json":
    cargo run --release -p shenron-cli -- queue {{ args }}

# Launch isolated Control Plane Dashboard (Web UI + HTTP API + Queue + Skills + MCP on 127.0.0.1:5090)
[group('ops')]
dashboard listen="127.0.0.1:5090":
    cargo run --release -p shenron-cli -- dashboard --listen "{{ listen }}"

# Type-check everything: native bun check (packages and scripts)
[group('all')]
check: typecheck

# Lint everything: native bun lint on apps, packages and scripts
[group('all')]
lint: bun-lint

# Test everything: Bun packages, then root scripts
[group('all')]
test: bun-test test-scripts

# Check formatting: native bun fmt
[group('all')]
format-check: bun-format-check

# Format everything: native bun fmt
[group('all')]
fmt:
    bun scripts/testing/native-quality.ts fmt

# Generated files are up to date (OpenAPI, UI tokens, AI contracts)
[group('all')]
drift:
    bun packages/api/scripts/openapi.ts --check
    bun packages/api/scripts/api-fixtures.ts --check
    bun packages/ui/scripts/generate-tokens.ts --check
    bun packages/pipeline/scripts/ai/check-contracts.ts

# What the CI runs (ci.yml), in one go
[group('all')]
ci: drift typecheck bun-lint bun-test test-scripts

# Install the Bun dependencies from the lockfile
[group('bun')]
install:
    BUN_INSTALL_GLOBAL_STORE=0 bun install --frozen-lockfile

# bun check on every workspace that defines a typecheck script
[group('bun')]
typecheck:
    bun scripts/testing/native-quality.ts check

# bun lint on apps, packages and scripts
[group('bun')]
bun-lint:
    bun scripts/testing/native-quality.ts lint

# bun test of every package (live suites excluded)
[group('bun')]
bun-test:
    bun scripts/testing/workspace-gates.ts test

# Tests of the root scripts (scripts/)
[group('bun')]
test-scripts:
    bun test --path-ignore-patterns='**/*.live.test.ts' ./scripts

# Live suites against real services (SHENRON_LIVE=1)
[group('bun')]
test-live:
    bun --filter @aphrody/shenron-pipeline rag:test

# bun fmt --check on apps, packages and scripts
[group('bun')]
bun-format-check:
    bun fmt --check --ignore-pattern "**/examples/**" --ignore-pattern "**/*.min.js" --ignore-pattern "**/packages/koharu/src/wasm/**" --ignore-pattern "**/packages/engine/src/wasm/**" --ignore-pattern "**/packages/pipeline/src/wasm/**" --ignore-pattern "**/packages/koharu/src/protocol.ts" --ignore-pattern "**/packages/native/src/generated/**" --ignore-pattern "**/plugin/references/**" --ignore-pattern "**/packages/ui/src/tokens.ts" --ignore-pattern "**/packages/lexicon/src/terms.generated.ts" --ignore-pattern "**/packages/ui/src/m3/tokens/compose-m3.generated.ts" --ignore-pattern "**/apps/site/public/wasm/**" --ignore-pattern "**/packages/api/openapi/public.json" --ignore-pattern "**/apps/site/public/fonts/fonts.css" --ignore-pattern "**/apps/site/scripts/fonts.lock.json" apps packages scripts

# Dragon Ball Ultimate Games Package Manager (SteamDB, Libretro, R2, SteamCMD)
[group('games')]
db-games *args="help":
    bun scripts/ops/dragon-ball-games-manager.ts {{args}}

# Check upstream oven-sh/bun canary changelog vs local Bun revision (--upgrade to update)
[group('bun')]
bun-canary *args="":
    bun scripts/ops/bun-canary-watch.ts {{ args }}

# Local pure Bun UI dev server (calls Rust backend on SHENRON_API_URL=http://127.0.0.1:3000)
[group('bun')]
dev-site:
    bun --filter @aphrody/shenron-site dev

# Local native Rust unified backend API + MCP + subdomain router + media proxy
[group('rust')]
dev-backend listen="127.0.0.1:3000" site_upstream="http://127.0.0.1:3001":
    cargo run -p shenron-cli --features selfhost -- serve --listen "{{ listen }}" --site-upstream "{{ site_upstream }}" --public

# Remote dev on the build VPS: up | gates | dev | stop | sync | doctor | clean-wsl | backup
[group('bun')]
remote *args="up":
    bun scripts/dev/remote-dev.ts {{args}}

[group('bun')]
env *args="pull":
    bun scripts/dev/env-pull.ts {{args}}

# Discord bot in watch mode
[group('bun')]
dev-bot:
    bun --filter @aphrody/shenron-bot dev

# Pure Bun UI standalone build (`apps/site` only; backend is native Rust `just build-shenron`)
[group('bun')]
build-site-ui *args:
    bun scripts/build/site.ts {{ args }}

# shenron-bot binary
[group('bun')]
build-bot *args:
    bun scripts/build/bot.ts {{ args }}

# Regenerate the discordx barrel apps/bot/src/_entries.ts
[group('bun')]
entries:
    bun --filter @aphrody/shenron-bot gen:entries

# Gate: staged Dragon Pixel wasm binary and JS glue under apps/site/public/wasm/
[group('wiki-artifacts')]
dragon-pixel-wasm-check:
    DRAGON_PIXEL_WASM_STRICT=1 bun test apps/site/tests/dragon-pixel-wasm.test.ts

# Systemd native release: compile Rust backend binary + Bun site UI + Bun Discord bot (no Docker)
[group('systemd')]
systemd-build *args="":
    cargo build --release -p shenron-cli --features selfhost
    bun scripts/build/site.ts --flavor production {{args}}
    bun scripts/build/bot.ts --target linux-x64 {{args}}

# Systemd native cutover on prd (Full Rust `shenron deploy ship`, --dry-run by default)
[group('systemd')]
systemd-cutover *args="":
    cargo run --release -p shenron-cli -- deploy ship {{args}}

# Systemd service status on prd (Full Rust `shenron deploy status`)
[group('systemd')]
systemd-status host="prd":
    cargo run --release -p shenron-cli -- deploy status --host "{{host}}"

# Systemd rollback on prd under /run/lock/shenron-deploy.lock (Full Rust)
[group('systemd')]
systemd-rollback *args="":
    cargo run --release -p shenron-cli -- deploy rollback {{args}}

# Connectors: generate ready-to-use configs for Codex, AGY and Claude Code
[group('connectors')]
setup-connectors:
    bun scripts/ops/setup-agent-connectors.ts --write --status

# Connectors: verify connectivity to public and private MCP / A2A / LLM endpoints
[group('connectors')]
connectors-status:
    bun scripts/ops/setup-agent-connectors.ts --status


# Local Docker build into dist/local/ (site|bot|server|image|all; --target linux-x64|windows-x64; image needs the wiki native binaries)
[group('build-local')]
build-local component="all" *args="":
    bun scripts/build/local.ts {{ component }} {{ args }}

# Private-data guard of the local build (--static --context --artifacts <dir>)
[group('build-local')]
build-local-guard *args="--static --context":
    bun scripts/build/local-guard.ts {{ args }}

# Deploy plan of a revision against HEAD~1 (Full Rust `shenron deploy plan`)
[group('deploy')]
deploy-plan base="HEAD~1" head="HEAD":
    cargo run --release -p shenron-cli -- deploy plan --base "{{ base }}" --head "{{ head }}"

# Deploy definition gates: Full Rust check (pins, systemd, zero Docker/Bash/PS1, git classification) + playback proof
[group('deploy')]
deploy-check:
    cargo run --release -p shenron-cli -- deploy check
    bun scripts/ops/verify-player-deployment-gate.ts --episode 875
    bun scripts/ops/verify-player-deployment-gate.ts --episode 1

# Dragon Ball FighterZ: full dump, asset conversion, Zstd compression, and R2 CDN sync
[group('games')]
dbfz-pipeline *args="":
    bun scripts/ops/dbfz-full-dump-converter.ts {{ args }}

# Benchmark compression, decompression, and asset conversion suite
[group('games')]
compression-bench:
    bun scripts/ops/compression-benchmark.ts

# Fail when a workspace manifest pins a version the root catalog already defines
[group('tools')]
check-catalog:
    bun scripts/audit/check-workspace-catalog.ts

# Click through the public catalogues (episodes, movies, manga, databooks); report in var/reports/click-through
[group('tools')]
audit-click-through:
    bun scripts/audit/click-through.ts

# Crawl /api/episodes and probe the player embeds for reachability
[group('tools')]
audit-players:
    bun scripts/ops/crawl-and-audit-players.ts

# Create an article draft from a file
[group('tools')]
article-draft file *args:
    bun scripts/ops/create-article-draft.ts {{ file }} {{ args }}

# Record the owner's short-lived Crunchyroll bearer (needs CRUNCHYROLL_COOKIES_FILE and CRUNCHYROLL_TOKEN_FILE)
[group('tools')]
crunchyroll-session *args:
    bun scripts/ops/crunchyroll-session.ts {{ args }}

# Install the pinned visual skills of .agents/visual-skills.lock.json (--check verifies only)
[group('tools')]
visual-skills *args:
    bun scripts/ops/install-visual-skills.ts {{ args }}

# Ingest OCR results into bot.db_databooks (simulated unless --appliquer; honours the databooks freeze)
[group('tools')]
nourrir-shenron *args:
    bun scripts/ops/nourrir-shenron.ts {{ args }}

# Copy RAG chunks from a SQLite database into the private Shenron corpus (--apply or --pg-csv <out>)
[group('tools')]
rag-offload *args:
    bun scripts/ops/offload-rag-to-shenron.ts {{ args }}

# Plan or run the DBXV2 structured-layer build (needs DBXV2_SERVER_URL, DBXV2_TOKEN, SHENRON_DBXV2_SRC)
[group('tools')]
dbxv2-structured *args:
    bun scripts/data/build-dbxv2-structured.ts {{ args }}

# Export the public catalogues (JSON, CSV, manifest) to var/reports/catalogues
[group('tools')]
export-catalogues *args:
    bun scripts/data/export-catalogues.ts {{ args }}

# Build the Dragon Ball wordmark
[group('tools')]
wordmark *args:
    bun scripts/design/build-dragon-wordmark.ts {{ args }}

# Browser proof of the koharu, dbxv2 and player stacks
[group('tools')]
prove-browser *args:
    bun scripts/ops/prove-browser.ts {{ args }}

# Rebuild the Redis article mirror from PostgreSQL (dry run; --apply writes; needs DATABASE_URL)
[group('tools')]
news-redis-rebuild *args:
    bun scripts/ops/rebuild-news-redis.ts {{ args }}

# Ingest the DBFZ reverse-engineering audit into var/re-telemetry.sqlite
[group('tools')]
re-telemetry-sync:
    bun scripts/ops/sync-re-telemetry.ts

# Type-check scripts/ only
[group('bun')]
typecheck-scripts:
    bun check -p scripts

# Cross-package integration suite
[group('bun')]
test-integration:
    bun scripts/testing/integration/run.ts

# Production pure Bun UI server (`apps/site` on 127.0.0.1:3001 behind Rust `shenron serve`)
[group('bun')]
start-site:
    bun --filter @aphrody/shenron-site start

# Build the Rust backend, Bun UI, and Bun Discord bot
[group('bun')]
build: build-shenron build-site-ui build-bot

# Sync static public assets for the site (zero Next.js build)
[group('bun')]
build-site:
    bun scripts/build/site.ts --skip-next

# Release: Full-Rust deploy ship (`--apply` to activate on prd)
[group('deploy')]
ship *args="":
    cargo run --release -p shenron-cli -- deploy ship {{ args }}

# Every i18n catalogue is complete
[group('bun')]
i18n-contract:
    bun scripts/i18n/complete-contract.ts

# Path guards
[group('bun')]
check-paths:
    bun scripts/audit/check-paths.ts

# Duplicate assets audit
[group('tools')]
audit-assets:
    bun scripts/audit/assets-dedup.ts

# UI and UX audit of the crawled site
[group('tools')]
audit-uiux *args:
    bun scripts/audit/uiux-audit.ts {{ args }}

# Crawl the site
[group('tools')]
crawl-site *args:
    bun scripts/ops/crawl-site.ts {{ args }}

# Capture one page
[group('tools')]
capture-page *args:
    bun scripts/ops/capture-page.ts {{ args }}

# Read-only production source readiness audit
[group('tools')]
source-readiness *args:
    bun scripts/audit/source-readiness.ts {{ args }}

# Build the private DBXV2 SQLite on the build host: build, embed or plan
[group('tools')]
dbxv2-db *args="plan":
    bun scripts/data/build-dbxv2-db.ts {{ args }}

# Recurring Beerus official-site capture (--out must be outside the repository)
[group('tools')]
beerus-site-sync *args:
    bun scripts/data/sync-beerus-site.ts {{ args }}

# Regenerate the Shenron text font (fontTools through uv)
[group('tools')]
font-build *args:
    bun scripts/design/build-shenron-font.ts {{ args }}

# Regenerate the Shenron lettering font
[group('tools')]
lettering-build *args:
    bun scripts/design/build-shenron-lettering.ts {{ args }}

# Toriyama catalogue freshness gate
[group('tools')]
toriyama-catalog-check:
    bun scripts/design/build-toriyama-catalog.ts --check

# Extract the home palette from the key visual (--write persists it)
[group('tools')]
home-palette image *args:
    bun scripts/design/extract-home-palette.ts {{ image }} {{ args }}

# Placeholder and key parity of edited site message files against a git ref
[group('tools')]
i18n-parity base="origin/main":
    bun scripts/dev/i18n-parity-check.ts {{ base }}

# Read-only inventory of reviewed databook scans
[group('tools')]
databook-sources-audit *args:
    bun scripts/editorial/audit-variant-databook-sources.ts {{ args }}

# Export verified episode frames for wiki scenes
[group('tools')]
wiki-scene-episode *args:
    bun scripts/media/wiki-scene-assets/prepare-episode.ts {{ args }}

# Write the private agent-home knowledge map (dry run unless --apply)
[group('tools')]
agent-home-knowledge-map *args:
    bun scripts/ops/agent-home-knowledge-map.ts {{ args }}

# Archive divergent bot SQLite rows into PostgreSQL (dry run unless --apply)
[group('tools')]
archive-bot-sqlite *args:
    bun scripts/ops/archive-bot-sqlite-variants.ts {{ args }}

# Public CDN HEAD verification of previously missing routes
[group('tools')]
audit-cdn-gaps *args:
    bun scripts/ops/audit-cdn-gaps.ts {{ args }}

# Reader audit of the public site
[group('tools')]
audit-readers *args:
    bun scripts/ops/audit-readers.ts {{ args }}

# Capture a Shueisha public preview: <job> <source-url> <total-pages> <title>
[group('tools')]
capture-shueisha-preview *args:
    bun scripts/ops/capture-shueisha-public-preview.ts {{ args }}

# Official Dragon Ball site crawl: --status, --dry-run or --apply
[group('tools')]
crawl-official *args="--status":
    bun scripts/ops/crawl-dragon-ball-official.ts {{ args }}

# Import the owner's Crunchyroll HAR and cookie export (metadata only)
[group('tools')]
crunchyroll-import *args:
    bun scripts/ops/crunchyroll-har-import.ts {{ args }}

# Editorial collections inventory (output under var/reports)
[group('tools')]
editorial-inventory *args:
    bun scripts/ops/editorial-collection-catalog.ts {{ args }}

# Internet Archive metadata enrichment
[group('tools')]
enrich-internet-archive *args:
    bun scripts/ops/enrich-internet-archive.ts {{ args }}

# Lint, typecheck and format fix loop (report only by default)
[group('tools')]
fix-loop *args="--report-only":
    bun scripts/ops/fix-loop.ts {{ args }}

# Hand the reviewed reader bundle to the outbox
[group('tools')]
manga-reader-handoff *args:
    bun scripts/ops/manga-reader-handoff.ts {{ args }}

# Manga source pool worker queue
[group('tools')]
manga-source-pool *args:
    bun scripts/ops/manga-source-pool.ts {{ args }}

# Find and stage missing databook and manga plates (missing, discover, stage, plan, all)
[group('tools')]
planches-complete *args:
    bun scripts/ops/planches-complete.ts {{ args }}

# Crawl, plan and publish an external source (dry run unless --apply)
[group('tools')]
publish-source *args:
    bun scripts/ops/publish-source.ts {{ args }}

# Wiki proposals: plan or apply MANIFEST SHA256 PLAN [BACKUP_RECEIPT]
[group('tools')]
publish-wiki-proposals *args:
    bun scripts/ops/publish-wiki-proposals.ts {{ args }}

# Off-host copy of the latest verified container snapshot
[group('tools')]
offsite-backup *args:
    bun scripts/ops/shenron-offsite-backup.ts {{ args }}

# Sync the bot private SQLite stores into PostgreSQL (--sqlite PATH --source-id ID)
[group('tools')]
bot-sqlite-to-postgres *args:
    bun scripts/ops/sync-bot-private-sqlite-to-postgres.ts {{ args }}

# Train the Shenron chat model in guarded cycles
[group('tools')]
train-chat *args:
    bun scripts/ops/train-shenron-chat-loop.ts {{ args }}

# Six-hour private wiki proposal supervision: once or smoke --job <absolute path>
[group('tools')]
wiki-fill-supervisor *args:
    bun scripts/ops/wiki-fill-supervisor.ts {{ args }}

# Portable plugin pack in var/plugin-pack (--drive <rclone remote> syncs it)
[group('tools')]
plugin-pack *args:
    bun scripts/plugin/pack.ts {{ args }}

# Pack and audit the public npm packages (--publish uploads absent versions)
[group('release')]
package-publication *args:
    bun scripts/release/publication.ts {{ args }}

# Verify release readiness: toolchain pins, manifest versions, Cloudflare config, and staged WASM bundles
[group('release')]
release-preflight tag="":
    cargo run -p shenron-cli -- deploy check
    bun -e 'const pkg = await Bun.file("package.json").json(); const tag = process.argv[1] || `v${pkg.version}`; const p = Bun.spawnSync(["bun", "scripts/release/check-version.ts", tag], { stdout: "inherit", stderr: "inherit" }); process.exit(p.exitCode);' -- {{ tag }}
    just cf-check
    DRAGON_PIXEL_WASM_STRICT=1 bun test apps/site/tests/dragon-pixel-wasm.test.ts
    bun test packages/pipeline/src/re-wasm.test.ts packages/koharu/test/canvas-wasm.test.ts

# Validate Cloudflare Worker, origin, CLI tests, TypeScript check, and wrangler.jsonc (read-only)
[group('cloudflare')]
cf-check:
    bun test deploy/cloudflare/cdn-worker.test.ts deploy/cloudflare/cdn-origin.test.ts deploy/cloudflare/cli
    bun check -p deploy/cloudflare
    bun deploy/cloudflare/cli/cf-deploy.ts --check

# Verify and deploy the shenron-cdn Cloudflare Worker (--dry-run by default; pass --apply to deploy)
[group('cloudflare')]
cf-deploy *args="--dry-run": cf-check
    bun deploy/cloudflare/cli/deploy-worker.ts {{ args }}

# Check the wiki object store
[group('tools')]
wiki-objects-check:
    bun scripts/build/wiki-objects.ts --check

# Qualify a wiki scene video against its manifest
[group('tools')]
wiki-scene-qualify-video manifest output:
    bun scripts/media/wiki-scene-assets/qualify-video.ts {{ manifest }} {{ output }}

# Databooks corpus translation (status by default)
[group('tools')]
databooks-translate *args="--statut":
    bun scripts/ops/translate-databooks-corpus.ts {{ args }}

# Stage the dragon-pixel wasm built in aphrody-labs/wiki (SHENRON_DRAGON_PIXEL_WASM_DIR or <wiki>/target/wasm/dragon-pixel)
[group('wiki-artifacts')]
dragon-pixel-stage *args:
    bun scripts/ops/stage-dragon-pixel-wasm.ts {{ args }}

# Copy the wasm modules built in aphrody-labs/wiki into the tracked src/wasm trees (koharu, engine, shenron-re)
[group('wiki-artifacts')]
wasm-sync:
    bun packages/koharu/scripts/sync-wasm.ts
    bun packages/engine/scripts/sync-wasm.ts
    bun packages/pipeline/scripts/sync-re-wasm.ts

# Stage and verify all WASM bundles from aphrody-labs/wiki (koharu_canvas, shenron_engine, shenron_re, dragon_pixel)
[group('wiki-artifacts')]
wasm-stage-all *args="": wasm-sync
    bun scripts/ops/stage-dragon-pixel-wasm.ts {{ args }}
    DRAGON_PIXEL_WASM_STRICT=1 bun test apps/site/tests/dragon-pixel-wasm.test.ts
    bun test packages/pipeline/src/re-wasm.test.ts packages/koharu/test/canvas-wasm.test.ts

# Native FFI TypeScript tables generated by aphrody-labs/wiki (--check fails when stale)
[group('wiki-artifacts')]
native-generate *args:
    bun packages/native/scripts/generate.ts {{ args }}
