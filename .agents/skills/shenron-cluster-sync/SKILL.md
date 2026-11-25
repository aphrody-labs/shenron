---
name: shenron-cluster-sync
description: Operate Shenron's reproducible 3-container OCI architecture (shenron-site, shenron-bot, shenron-wasm on GHCR), Cloudflare R2 + Workers, MCP endpoint, GitHub Actions single-workflow ship pipeline, and zero-downtime cluster sync.
metadata:
  short-description: 3-container GHCR, Cloudflare R2/Workers & Cluster Sync
---

# Shenron Cluster Sync (3 OCI Containers + Cloudflare + Single Workflow)

Never run manual builds or ad-hoc SSH deploys to `prd`. All production changes ship through the single reproducible GitHub Actions workflow `.github/workflows/shenron-ship.yml`.

## Architecture

1. **3 immutable OCI containers (GitHub Packages / GHCR)**:
   - `ghcr.io/aphrody-labs/shenron-site@sha256:...` (`deploy/containers/Containerfile.site`, Bun canary Next.js standalone on `:3001`, `SHENRON_AUTH_LOCAL=1`, writable `/var/cache/shenron-site`)
   - `ghcr.io/aphrody-labs/shenron-bot@sha256:...` (`deploy/containers/Containerfile.bot`, Bun canary Discord.js v14 Gateway bot)
   - `ghcr.io/aphrody-labs/shenron-wasm@sha256:...` (`deploy/containers/Containerfile.wasm`, Rust `shenron serve` API + Streamable HTTP MCP `/mcp` + WASM modules on `:3000`)
2. **Cloudflare R2 + Workers**:
   - `deploy/cloudflare/wrangler.jsonc` (`shenron-cdn` Worker + R2 bucket `shenron-cdn`, `keep_vars: true`).
   - Verified locally via `just cf-check`; deployed automatically by the `cloudflare` job in `shenron-ship.yml`.
3. **GitHub Actions, Tags & Reproducible Releases**:
   - `.github/workflows/shenron-ship.yml`: `verify` -> `packages` (GHCR + SBOM + `actions/attest-build-provenance`) -> `cloudflare` -> `release` (`release-manifest.json` + `SHA256SUMS.txt` on `v*` tag) -> `cluster-sync` -> `hurl --test deploy/hurl/shenron-health.hurl`.
   - Daily regression guard: `.github/workflows/auto-audit.yml` opens/updates a deduplicated `auto-audit` GitHub Issue on any contract failure.
4. **Zero-Downtime Cluster Sync (`prd`)**:
   - `deploy/containers/cluster-sync.ts` pre-pulls all 3 `@sha256` digests while current production continues serving, takes `/var/lock/shenron-deploy.lock`, optionally disables legacy Shenron systemd units (`--purge-legacy`, never touching `rosegriffon`), brings up `deploy/containers/compose.yaml`, verifies `:3000/api/health`, `:3001/api/auth/get-session`, and `:3000/api/public/leaderboard`, and records `/opt/shenron/active-release.json`.
5. **MCP Surface**:
   - Public Streamable HTTP MCP lives at `https://dragonballfr.com/mcp` (`/.well-known/mcp.json`), served by `shenron-wasm`.
   - Local agent MCP tools: `shenron_ops`, `shenron_pg`, `shenron_redis`, `shenron_cf`, `shenron_s3`.

## Commands

```sh
just hooks-install   # Activate .githooks (gitleaks + bun fmt --staged + i18n parity)
just cf-check        # Verify Cloudflare Worker + R2 CLI tests and types
just prod-audit      # Run i18n parity + deploy manifest + Hurl E2E contracts
gh workflow run shenron-ship.yml -f purge_legacy=true   # First cutover from legacy systemd
```
