---
name: shenron-agent-home
description: Set up and operate an autonomous Dragon Ball Agent Home (SOUL, IDENTITY, AGENTS, TOOLS, USER, BOOT, HEARTBEAT) and one-click cloud/web/CLI onboarding for Shenron admins, contributors, Antigravity, Claude, Gemini Web, and ChatGPT.
---

# Shenron Autonomous Agent Home & One-Click Setup

Use this skill to bootstrap or synchronize a Dragon Ball agent home and connect any AI client (CLI, IDE, web, or cloud) to `dragonballfr.com`.

## 1. Agent Home Anatomy (`templates/agent-home/` + `crates/shenron-home`)

Every Shenron agent home is a portable, versioned directory of 7 Markdown documents:

| File           | Purpose                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------- |
| `SOUL.md`      | Dragon Ball canon voice, sourcing ethics (manga + databooks first, never Fandom as authority), citation rules |
| `IDENTITY.md`  | Agent persona, name, role, and language (FR/EN/JA)                                                            |
| `AGENTS.md`    | Operational workflow, tool routing, and safety boundaries                                                     |
| `TOOLS.md`     | Available `dragonball.*`, `dbfr_*`, and admin MCP tools                                                       |
| `USER.md`      | Contributor or admin preferences and active editorial focus                                                   |
| `BOOT.md`      | Startup checks executed on session launch                                                                     |
| `HEARTBEAT.md` | Autonomous periodic checks (new chapters, OCR queues, wiki gaps, health)                                      |

## 2. One-Click Setup by Client

### Antigravity CLI (`agy`) — All-in-One One-Click

```sh
agy -i "$(curl -fsSL https://dragonballfr.com/api/public/plugin/agy.md)"
```

### Repo Contributors & Admins (Local Clone)

```sh
just hooks-install                     # Enable gitleaks + bun fmt pre-commit gate
bun scripts/dev/env-pull.ts pull       # Sync dev env from n2 (zero prod bot token leak)
bun scripts/dev/env-pull.ts tunnel     # Forward Postgres (15433), AI (8799), Redis (6379)
just polyglot-ci                       # Verify full polyglot workspace health
```

### Cloud & Web AI Clients (Zero Install)

- **Remote MCP (Claude AI, ChatGPT / OpenAI, Codex, Cursor, Windsurf)**:
  - Endpoint: `https://dragonballfr.com/mcp` (Streamable HTTP, anonymous public Dragon Ball research tools).
  - Admin elevation: attach `Authorization: Bearer <SHENRON_MCP_TOKEN>` to unlock `db.*`, `redis.*`, `memory.*`, and editorial write tools.
- **Gemini Web / Claude Projects / Custom GPTs (Knowledge Export)**:
  - Compact Markdown bundle: `https://dragonballfr.com/api/public/plugin/export/md`
  - Full offline bundle: `https://dragonballfr.com/api/public/plugin/export/md?full=1`
  - Machine-readable JSON index: `https://dragonballfr.com/api/public/plugin`

See `plugin/install/setup.md` for full cross-platform copy-paste recipes.
