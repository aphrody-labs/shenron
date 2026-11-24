# GEMINI.md

Gemini and Antigravity guidance. The contract is `AGENTS.md`: read it first (hosts `fr1`, `fr2`, `prd`, rules, commit discipline).

- Read exact line ranges or symbols, not whole files.
- Do not poll background tasks or subagents: end the turn and wait for their notification.
- Report verified facts, commands run and results; cite files as links.
- Gates before a commit: `just ci` (drift, typecheck, lint, tests); scoped tests with `bun test <package>`.
- PowerShell 5.1 SSH: wrap remote bash in single-quoted `@' ... '@` here-strings (never double-quoted `@" ... "@`) and pipe base64 over SSH; stream large files via `Get-Content -Raw | ssh <host> "cat > ..."`.
- SQLite WAL concurrency: use `db.transaction(fn).immediate()` (`BEGIN IMMEDIATE`) for any multi-worker or timer-shared SQLite database.
- `prd` deploys: `mktemp -d` stages must be `chmod 0755` for `User=shenron`; `shenron-site.service` loads `/etc/shenron/server.env` before `site.env`; keep `bun.lock` synced (`bun install --lockfile-only`) whenever `package.json` overrides change.
