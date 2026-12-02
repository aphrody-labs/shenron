# Shenron agent contract

Platform behind dragonballfr.com. `CLAUDE.md` and `GEMINI.md` import this file.

## Layout

- `crates/*`: Rust workspace. `shenron-cli` builds the single `shenron` binary (`serve`, `mcp`, `deploy`, `ops`) over `shenron-api`.
- `apps/site`, `apps/activity` (web UI), `apps/bot` (Discord.js gateway calling `SHENRON_API_URL`), `packages/*` (Bun workspace; Drizzle schema in `packages/db`, SQL in `infra/sql`).
- `infra/`: systemd units, `environment.json` (read by `shenron deploy check`), Hurl checks. `.cloudflare/`: Workers and R2.
- Production and hosts: `docs/operations/production.md`. Rust: `docs/development/rust.md`.

## Rules

- Commit on `main` with `git commit -- <paths>`; never `git add -A`, stash or reset (shared tree). Run `gitleaks protect --staged` before committing. `git fetch`, push only when behind is 0.
- Bun canary only, no version pin; no Node, npm, yarn or pnpm. Release version: root `package.json` (`shenron bump --check`).
- Never bare `bun test` at the root: `bun test <path>`. Gates: `just check`, `just test`, `just deploy-check-fast`.
- Deploy: Workers via `shenron deploy cloudflare`; `n3` pulls from R2 (`scripts/release/publish-server.ts` -> `shenron-pull.timer`), never SSH/scp. Verify with `hurl --test infra/hurl/shenron-health.hurl`. The production host is `n3`; no other VPS. No Python.
- Frontends and the bot never open database connections.
- Secrets never printed or committed; only `.env.example` is tracked. Fix generated files at their generator.
- Code and comments in English, docs in French. User-facing text through i18n catalogues. No emoji, no AI attribution.
- No hollow media entities (`apps/site/src/lib/media-completeness.ts`). Refactors update every caller in one pass.
- Each fixed failure adds a guard in `apps/site/tests/anti-slop-contract.test.ts` and an entry in `docs/development/learned-failure-modes.md`.
- Shared needs with Rose Griffon: `docs/coordination/shared-with-rosegriffon.md`.
