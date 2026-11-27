# GEMINI.md

@AGENTS.md

Gemini and Antigravity guidance. The contract is `AGENTS.md`: read it first (hosts `fr1`, `fr2`, `prd`, rules, commit discipline).

- Read exact line ranges or symbols, not whole files.
- Do not poll background tasks or subagents: end the turn and wait for their notification.
- Report verified facts, commands run and results; cite files as links.
- Gates before a commit: `just ci` (drift, typecheck, lint, tests); scoped tests with `bun test <package>`.
- PowerShell 5.1 SSH: wrap remote bash in single-quoted `@' ... '@` here-strings (never double-quoted `@" ... "@`) and pipe base64 over SSH; stream large files via `Get-Content -Raw | ssh <host> "cat > ..."`.
- SQLite WAL concurrency: use `db.transaction(fn).immediate()` (`BEGIN IMMEDIATE`) for any multi-worker or timer-shared SQLite database.
- `prd` deploys: `mktemp -d` stages must be `chmod 0755` for `User=shenron`; `shenron-site.service` loads `/etc/shenron/server.env` before `site.env`; keep `bun.lock` synced (`bun install --lockfile-only`) whenever `package.json` overrides change.
- Sanctioned tools first: use repo CLIs (`just`, `shenron deploy|ops`, `deploy/cloudflare/cli/deploy-worker.ts`, `hurl`, `impeccable`) and MCP tools (`fw`: `rg_search`, `fd_find`, `ast_grep_scan`, `xh_get`; `shenron_*`) instead of ad-hoc PowerShell/bash/curl pipelines. On Windows PowerShell 5.1, always use `-LiteralPath` for bracketed paths (`[slug]`), `${var}` before `?`/`:`, strip `\r` before piping patches to Linux, and never combine heredoc + file stdin on one `ssh` call.
- Deep end-to-end verification: never claim done on `HEAD` or a bare HTTP status. Verify real `GET` JSON payloads against Zod/Serde contracts, verify rendered DOM + 0 console/network 404s in browser across every affected subdomain (`dragonballfr.com`, `tv.`, `mcp.`, `cdn.`), and confirm `readlink -f /opt/shenron/lanes/*/current` + `systemctl is-active` after `prd` deploys.
- Full-monorepo scope: when asked to audit, fix, redesign, or ensure parity, enumerate from `MAP.tsv` and cover the entire monorepo (`apps/*`, `packages/*`, `crates/*`, `deploy/{cloudflare,edge,garage,nginx,sql,systemd}`), not only one app or a subset of routes.
