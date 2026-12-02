# SPDX-License-Identifier: Apache-2.0
# Single industrial command surface for the unified Rust + Bun Shenron monorepo.
# Specialized editorial, crawl, and design scripts live in `scripts/ops.just` (`just ops ...`).

set shell := ["bun", "exec"]
set windows-shell := ["bun", "exec"]

mod ops 'scripts/ops.just'

[private]
default:
    @just --list --unsorted

# ── CI & Quality Gates ────────────────────────────────────────────────────────

# Full CI gate (drift, typecheck, lint, package tests, script tests)
[group('ci')]
ci: drift typecheck bun-lint bun-test test-scripts

# Type-check Bun apps, packages, and scripts
[group('ci')]
check: typecheck

[group('ci')]
typecheck:
    bun scripts/testing/native-quality.ts check

# Lint Bun apps, packages, and scripts
[group('ci')]
lint: bun-lint

[group('ci')]
bun-lint:
    bun scripts/testing/native-quality.ts lint

# Format check and auto-format (native bun fmt)
[group('ci')]
format-check: bun-format-check

[group('ci')]
bun-format-check:
    bun fmt --check --ignore-pattern "**/examples/**" --ignore-pattern "**/*.min.js" --ignore-pattern "**/packages/koharu/src/wasm/**" --ignore-pattern "**/packages/engine/src/wasm/**" --ignore-pattern "**/packages/pipeline/src/wasm/**" --ignore-pattern "**/packages/koharu/src/protocol.ts" --ignore-pattern "**/packages/native/src/generated/**" --ignore-pattern "**/plugin/references/**" --ignore-pattern "**/packages/ui/src/tokens.ts" --ignore-pattern "**/packages/lexicon/src/terms.generated.ts" --ignore-pattern "**/packages/ui/src/m3/tokens/compose-m3.generated.ts" --ignore-pattern "**/apps/site/public/wasm/**" --ignore-pattern "**/packages/api/openapi/public.json" --ignore-pattern "**/apps/site/public/fonts/fonts.css" --ignore-pattern "**/apps/site/scripts/fonts.lock.json" apps packages scripts

[group('ci')]
fmt:
    bun scripts/testing/native-quality.ts fmt

# Verify generated files (OpenAPI, API fixtures, UI tokens, AI contracts, Rust FFI bindings)
[group('ci')]
drift:
    bun packages/api/scripts/openapi.ts --check
    bun packages/api/scripts/api-fixtures.ts --check
    bun packages/ui/scripts/generate-tokens.ts --check
    bun packages/pipeline/scripts/ai/check-contracts.ts
    bun packages/native/scripts/generate.ts --check

# Sync TypeScript FFI table from crates/shenron-ffi/generated into packages/native
[group('ci')]
sync-native:
    bun packages/native/scripts/generate.ts

# Fast zero-Cargo deploy environment & lane checks (mirrors `shenron deploy check|plan`)
[group('ci')]
deploy-check-fast:
    bun scripts/audit/check-deploy-env.ts --check

[group('ci')]
deploy-plan-fast base="HEAD~1" head="HEAD":
    bun scripts/audit/check-deploy-env.ts --plan --base "{{ base }}" --head "{{ head }}"

# Full Rust CI gate (runs on GitHub Actions ubuntu-24.04, independent of Bun CI)
[group('rust')]
ci-rust: cargo-lint cargo-test deploy-check

# Run all Bun tests (packages + root scripts)
[group('ci')]
test: bun-test test-scripts

[group('ci')]
bun-test:
    bun scripts/testing/workspace-gates.ts test

[group('ci')]
test-scripts:
    bun test --path-ignore-patterns='**/*.live.test.ts' ./scripts

[group('ci')]
test-live:
    bun --filter @aphrody/shenron-pipeline rag:test

[group('ci')]
check-paths:
    bun scripts/audit/check-paths.ts

# ── Rust Unified Backend & Binaries (heavy builds run on GitHub Actions) ────

# Build unified self-hostable binary (`shenron serve|api|mcp|edge|dashboard|ops|deploy`)
[group('rust')]
build-shenron *args="":
    cargo build --release -p shenron-cli --features selfhost {{ args }}

[group('rust')]
cargo-check *args="":
    cargo check --workspace --all-targets {{ args }}

[group('rust')]
cargo-test *args="":
    cargo test -p shenron-cli -p shenron-api -p shenron-mcp {{ args }}

[group('rust')]
cargo-lint *args="":
    cargo clippy -p shenron-cli -p shenron-api -p shenron-mcp --features shenron-cli/selfhost --lib --bins -- -D warnings {{ args }}

# Run native Rust backend locally (proxies HTML UI to apps/site on :3001)
[group('rust')]
dev-backend listen="127.0.0.1:3000" site_upstream="http://127.0.0.1:3001":
    cargo run -p shenron-cli --features selfhost -- serve --listen "{{ listen }}" --site-upstream "{{ site_upstream }}" --public

# Launch isolated Control Plane Dashboard (Web UI + HTTP API + LLM Gateway + Queue + Skills + MCP on 127.0.0.1:5090)
[group('rust')]
dashboard listen="127.0.0.1:5090":
    cargo run --release -p shenron-cli -- dashboard --listen "{{ listen }}"

# Launch standalone zero-friction LLM Data & Server Gateway (PG + Redis + Proxy + Full-Scope API + MCP on 127.0.0.1:5091)
[group('rust')]
llm-gateway listen="127.0.0.1:5091":
    cargo run --release -p shenron-cli -- llm-gateway --listen "{{ listen }}"

# Probe local Shenron endpoints with xh
[group('rust')]
probe base="http://127.0.0.1:3000":
    xh --check-status GET "{{ base }}/api/v1/health"
    xh --check-status GET "{{ base }}/api/local/health"
    xh --check-status GET "{{ base }}/.well-known/mcp.json"

# Run chained HTTP/JSON production contract assertions with Hurl
[group('deploy')]
hurl-check:
    hurl --test infra/hurl/shenron-health.hurl

# Install repo-managed git hooks (.githooks: gitleaks + bun fmt --staged + i18n/env gates)
[group('ci')]
hooks-install:
    git config core.hooksPath .githooks

# Verify fr/en/ja i18n catalogue key parity
[group('ci')]
audit-i18n:
    bun scripts/audit/check-i18n-parity.ts

# Deep real-Chrome CDP video player, embed, image & overlap audit across live sitemap
[group('ci')]
audit-video-cdp *args="":
    bun scripts/ops/audit-video-players-cdp.ts {{ args }}

# Probe, reorder and deduplicate TV episode/movie video sources against PostgreSQL
[group('deploy')]
refresh-tv-sources *args="":
    bun scripts/ops/refresh-tv-sources.ts {{ args }}

# Run fast production + repo audit suite (Hurl contracts + i18n + deploy manifest)
[group('deploy')]
prod-audit: audit-i18n deploy-check-fast hurl-check

# Automated FluxDown CDN + PostgreSQL gap backfill (--dry-run by default)
[group('deploy')]
fluxdown-backfill *args="--dry-run --limit 50":
    bun scripts/ops/fluxdown-backfill.ts {{ args }}

# ── Bun UI, Bot & DB ──────────────────────────────────────────────────────────

[group('bun')]
install:
    BUN_INSTALL_GLOBAL_STORE=0 bun install --frozen-lockfile

[group('bun')]
bun-canary *args="":
    bun scripts/ops/bun-canary-watch.ts {{ args }}

[group('bun')]
dev-site:
    bun --filter @aphrody/shenron-site dev

[group('bun')]
start-site:
    bun --filter @aphrody/shenron-site start

[group('bun')]
dev-bot:
    bun --filter @aphrody/shenron-bot dev

[group('bun')]
entries:
    bun --filter @aphrody/shenron-bot gen:entries

[group('bun')]
build-site-ui *args="":
    bun scripts/build/site.ts {{ args }}

[group('bun')]
build-bot *args="":
    bun scripts/build/bot.ts {{ args }}

[group('bun')]
build: build-shenron build-site-ui build-bot

[group('bun')]
dragon-pixel-wasm-check:
    DRAGON_PIXEL_WASM_STRICT=1 bun test apps/site/tests/dragon-pixel-wasm.test.ts

# ── Native Rust Ops, Queue, SemVer Bump & Deploy ──────────────────────────────

[group('deploy')]
deploy-check:
    cargo run --release -p shenron-cli -- deploy check

[group('deploy')]
deploy-plan base="HEAD~1" head="HEAD":
    cargo run --release -p shenron-cli -- deploy plan --base "{{ base }}" --head "{{ head }}"

[group('deploy')]
bump *args="--check --json":
    cargo run --release -p shenron-cli -- bump {{ args }}

[group('deploy')]
queue *args="stats --json":
    cargo run --release -p shenron-cli -- queue {{ args }}

[group('deploy')]
ops-backup-pg *args="--dry-run --json":
    cargo run --release -p shenron-cli -- ops backup-pg {{ args }}

[group('deploy')]
ops-migrate dir="apps/site/src/db/migrations" *args="":
    cargo run --release -p shenron-cli -- ops migrate --dir "{{ dir }}" {{ args }}

[group('deploy')]
ops-verify *args="--json":
    cargo run --release -p shenron-cli -- ops verify {{ args }}

[group('deploy')]
ship *args="":
    cargo run --release -p shenron-cli -- deploy ship {{ args }}

[group('deploy')]
deploy-cloudflare *args="":
    cargo run --release -p shenron-cli -- deploy cloudflare {{ args }}

[group('deploy')]
deploy-bot *args="":
    cargo run --release -p shenron-cli -- deploy bot {{ args }}

[group('deploy')]
systemd-status host="n3":
    cargo run --release -p shenron-cli -- deploy status --host "{{ host }}"

[group('deploy')]
systemd-rollback *args="":
    cargo run --release -p shenron-cli -- deploy rollback {{ args }}

[group('deploy')]
cf-check:
    bun test ./.cloudflare/cdn-worker.test.ts ./.cloudflare/cdn-origin.test.ts ./.cloudflare/cli
    bun check -p .cloudflare
    bun .cloudflare/cli/cf-deploy.ts --check

[group('deploy')]
cf-deploy *args="--dry-run": cf-check
    bun .cloudflare/cli/deploy-worker.ts {{ args }}

[group('deploy')]
release-preflight tag="":
    bun scripts/audit/check-deploy-env.ts --check
    bun packages/native/scripts/generate.ts --check
    bun -e 'const pkg = await Bun.file("package.json").json(); const tag = process.argv[1] || `v${pkg.version}`; const p = Bun.spawnSync(["bun", "scripts/release/check-version.ts", tag], { stdout: "inherit", stderr: "inherit" }); process.exit(p.exitCode);' -- {{ tag }}
    just cf-check
    DRAGON_PIXEL_WASM_STRICT=1 bun test apps/site/tests/dragon-pixel-wasm.test.ts
    bun test packages/pipeline/src/re-wasm.test.ts packages/koharu/test/canvas-wasm.test.ts

# ── Unified ML Dragon Ball Harvester ──────────────────────────────────────────

[group('ops')]
harvest *args="--max-pages 60 --workers 12":
    bun scripts/ops/dragon-ball-harvester.ts run {{ args }}

[group('ops')]
harvest-status *args="":
    bun scripts/ops/dragon-ball-harvester.ts status {{ args }}

# ── Shenron System 1 Decision Engine (Bun FFI + Rust Jev + Python PyO3) ───────

[group('ops')]
system1-status:
    bun scripts/ops/shenron-system1.ts status

[group('ops')]
system1-decide *args="":
    bun scripts/ops/shenron-system1.ts {{ args }}

[group('ops')]
runtime-probe:
    bun scripts/ops/shenron-runtime.ts probe

[group('ops')]
runtime-switch *args="--mode auto":
    bun scripts/ops/shenron-runtime.ts switch {{ args }}

# ── Startup Team Workspace (Discord Category 1564390638177353880 & A2A) ──────

[group('team')]
team-setup *args="":
    bun scripts/ops/team-discord.ts setup {{ args }}

[group('team')]
team-status:
    bun scripts/ops/team-discord.ts status

[group('team')]
team-post channel title text kind="info":
    bun scripts/ops/team-discord.ts post --channel "{{ channel }}" --title "{{ title }}" --text "{{ text }}" --kind "{{ kind }}"

[group('team')]
team-read channel limit="10":
    bun scripts/ops/team-discord.ts read --channel "{{ channel }}" --limit "{{ limit }}"

[group('team')]
workspace-status:
    bun scripts/ops/setup-agent-connectors.ts --status
    bun scripts/audit/check-deploy-env.ts --check

# ── Polyglot Toolchains (Python uv/ruff, Go infra, Native C/C++ ABI, Nextest, AST) ──

[group('polyglot')]
py-lint:
    ruff check --config src/py/media/pyproject.toml src/py/media

[group('polyglot')]
py-fmt-check:
    ruff format --config src/py/media/pyproject.toml --check src/py/media

[group('polyglot')]
py-fmt:
    ruff format --config src/py/media/pyproject.toml src/py/media

[group('polyglot')]
py-test:
    uv run --directory src/py/media python -m unittest discover -s tests -p "test_media_backend.py"

[group('polyglot')]
py-check: py-lint py-fmt-check py-test

[group('polyglot')]
go-check:
    go -C src/go vet ./...
    go -C src/go test -v ./...

[group('polyglot')]
go-probe *args="":
    go -C src/go run ./cmd/shenron-probe --root ../.. {{ args }}

[group('polyglot')]
native-check:
    cc -std=c11 -Wall -Wextra -Werror -Isrc/native/include -fsyntax-only src/native/test_abi.c

[group('polyglot')]
nextest *args="-p aphrody-re --lib":
    cargo nextest run {{ args }}

[group('polyglot')]
ast-grep pattern="" lang="ts":
    ast-grep --config sgconfig.yml -l "{{ lang }}" -p "{{ pattern }}"

[group('polyglot')]
polyglot-ci: deploy-check-fast py-check go-check native-check

