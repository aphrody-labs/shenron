---
name: autonomous-loop
description: Run Aphrody's 7-phase autonomous Antigravity loop (Plan, Design, Refactor, Clean, Reorganize, Test, Execute) with auto-compaction (/compact) and sanctioned session-limit restart via agy CLI, run_workflow, and hooks.json.
---

# Autonomous Loop (Antigravity Native)

Use this skill to execute multi-phase engineering campaigns without manual babysitting, keeping context compact and recovering cleanly from official Antigravity session limits (`MAX_INVOCATIONS`, `MAX_TOKEN_BUDGET_EXCEEDED`).

## 7-Phase Pipeline

1. **Plan** — Inspect repo on disk via `git`, `bun run app:graph`, and Tree-sitter/AST tools.
2. **Design** — Define acyclic boundaries, Linux ABI invariants, and design tokens.
3. **Refactor** — Implement real, compilable changes (zero stubs, Framekernel Rust, erasable TS).
4. **Clean** — Purge dead code, duplicates, and hardcoded strings/secrets without archiving.
5. **Reorganize** — Enforce concise names, acyclic DAG, and synced configs (`bun run app:agents:sync`).
6. **Test** — Run real verification gates (`typecheck`, `lint:ts`, `test:ts`, `test:ts:aot`, `app:doctor`, `app:abi`, `app:i18n`, `cargo check`/`cargo test`).
7. **Execute** — Run end-to-end runtime smoke checks and summarize verified evidence.

## Three Sanctioned Execution Modes

### 1. Unattended External Supervisor (Auto-Compact + Auto-Restart on Session Limits)

Drives `agy -p --mode auto --output-format stream-json`, persists durable state in `.cache/agy-loop/state.json`, invokes `/compact <checkpoint>` between phases, and spawns a fresh session seeded with the compact checkpoint when Antigravity hits `MAX_INVOCATIONS` or `MAX_TOKEN_BUDGET_EXCEEDED`. Hard auth/quota errors pause cleanly without bypassing controls.

```bash
# Preview the 7-phase plan without spawning agy
bun apps/app/cli.ts loop start "Refactor and verify subsystem" --dry-run

# Run end-to-end unattended with auto-compaction and auto-restart
bun apps/app/cli.ts loop start "Refactor and verify subsystem" --max-restarts 5

# Inspect live checkpoint or resume after a pause
bun apps/app/cli.ts loop status
bun apps/app/cli.ts loop resume
bun apps/app/cli.ts loop reset
```

### 2. In-Session Isolated Workflow (`run_workflow`)

Inside an active Antigravity session, invoke `run_workflow` with `scripts/agy-autonomous-workflow.py`. Every phase executes in a fresh `agent()` context and passes only compact JSON schema outputs forward, preventing context bloat naturally:

```python
run_workflow(
    ScriptPath="C:/src/aphrody/scripts/agy-autonomous-workflow.py",
    Description="Aphrody 7-phase autonomous loop",
    Args={"goal": "<objective>", "scope": "<paths>", "dry_run": False},
)
```

### 3. Interactive `/goal` + Lifecycle Hooks (`.agents/hooks.json`)

Start with `/goal <objective>`. The repo's `.agents/hooks.json` invokes `scripts/agy-hook.ts`:
- `SessionStart`: injects the compact checkpoint if `.cache/agy-loop/state.json` is `running`.
- `PostToolUse`: tracks tool count since last compaction (non-blocking, returns `{}`).
- `Stop`: never blocks `USER_CANCELED`; records `needsRestart` on `MAX_INVOCATIONS` / `MAX_TOKEN_BUDGET_EXCEEDED`; returns `{ "decision": "continue" }` on premature idle stops when active loop phases remain.
- Run `/compact <next phase checkpoint>` at any time to compress conversation history immediately.
