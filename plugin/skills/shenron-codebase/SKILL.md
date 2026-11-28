---
name: shenron-codebase
description: Engineering contract and best practices for contributing to the Shenron (dragonballfr.com) monorepo — Rust backend, Bun web/bot, zerocopy FFI, Python uv/ruff, Go probe, C11 ABI, and zero-drift CI gates.
---

# Shenron Codebase Best Practices

Use this skill for any code, test, script, or architecture change inside `github.com/aphrody-labs/shenron`.

## 1. Repository Boundaries (Dragon Ball Product Only)

- `apps/site`, `apps/activity` — Pure Bun web UI served behind Rust `shenron serve` (never open direct DB connections or embed backend servers).
- `apps/bot` — Pure Discord.js v14 Gateway bot calling `SHENRON_API_URL`.
- `crates/*` — Native Rust backend (`shenron-api`, `shenron-cli`, `shenron-mcp`, `shenron-home`, `shenron-re`, `shenron-py`, `koharu-*`).
- `packages/*` — Shared Bun workspace packages (`@aphrody/shenron-*`, Drizzle schema in `packages/db`).
- `src/{py,go,native}` — Python media/crawler backend (`uv` + `ruff`), Go manifest/HTTP probe (`shenron-probe`), C11/C++20 ABI headers (`shenron_re.h`).
- `data/` — Canonical Dragon Ball datasets and trilingual lexicon (`SHENRON_DATA_DIR`).
- `plugin/` — Repo-scoped Dragon Ball + Agent Home + MCP plugin (never installed globally outside `shenron`).
- Cluster-wide infra (Garage S3, Pingora, Zellij, Nginx, WireGuard/Nomad) lives in `yoyo`, never duplicated here.

## 2. Code Quality & Soundness Invariants

- **Rust**: Edition 2024, `#![forbid(unsafe_code)]` on all domain crates (`shenron-home`, `shenron-py`, etc.), `clippy::unwrap_used = "deny"`, no `mod.rs`. Isolate C ABI FFI with audited `ffi_slice` (`len <= isize::MAX`), strict-provenance `ptr::slice_from_raw_parts_mut`, and `zerocopy` (`FromBytes`, `IntoBytes`, `Unaligned`, `little_endian::*`) for wire/archive buffers.
- **Bun / TypeScript 7**: Bun `canary` only (no Node/npm/yarn/pnpm), strict TS7, `bun fmt`, `oxlint`, zero hardcoded IPs or secrets.
- **Python / Go / C11**: `ruff check` + `ruff format --check` + `uv` tests (`src/py/media`), `go vet` + `go test` (`src/go`), `cc -std=c11 -Wall -Wextra -Werror` (`src/native`).

## 3. Verification Before Commit & Push

```sh
just polyglot-ci   # deploy-check-fast + py-check + go-check + native-check
just drift         # OpenAPI, API fixtures, UI tokens, AI contracts, native FFI bindings
just audit-i18n    # fr/en/ja 3266-key parity
just typecheck     # 20/20 workspaces, 0 TS errors
just test-scripts  # 100+ Bun script test suites
bun scripts/plugin/sync.ts --check  # Run without --check after editing plugin/skills/*/SKILL.md
```

## 4. Workflows, BOM & Cluster Sync (`n1`)

- **Reusable workflows**: `triage-and-automerge.yml` and `auto-audit.yml` call `aphrody-labs/aphrody-kit/.github/workflows/reusable-repo-automation.yml@main`; guard `actions/attest-build-provenance` with `if: ${{ github.event.repository.visibility == 'public' }}` so private repo builds do not fail on org attestation billing; always verify live GitHub Actions acceptance via `gh run list --repo aphrody-labs/shenron --limit 5` after workflow pushes to catch missing `required: true` inputs (`startup_failure`).
- **Fleet BOM parity**: Run `bun scripts/fleet-bom.ts check --repos shenron` from `../aphrody-kit` to keep shared pins (including `zerocopy` and SHA-pinned actions) aligned.
- **Syncing `n1` (`/srv/xbuild/src/shenron`, NFS `/srv/cluster/src/shenron`)**: Verify `ps aux | grep -E "cargo|rustc|bun"` has no active build, stash stale build edits if `--ff-only` blocks, and pull over `n1`'s SSH key without slow submodule recursion:
  `git -c url."git@github.com:".insteadOf="https://github.com/" -C /srv/xbuild/src/shenron pull --ff-only --no-recurse-submodules origin main`

Always commit explicit paths (`git commit --only -m "<scope>: <change>" -- <paths>`); `.githooks/pre-commit` enforces `gitleaks` and `bun fmt --check --staged`.
