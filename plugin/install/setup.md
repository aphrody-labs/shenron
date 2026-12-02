# Shenron — All-in-One Setup (CLI, Contributors, Admins, Web & Cloud)

Connect any Dragon Ball contributor, admin, or AI assistant to **dragonballfr.com** in one step.

## 1. Antigravity CLI (`agy`) — One-Click Autonomous Setup

```sh
agy -i "$(curl -fsSL https://dragonballfr.com/api/public/plugin/agy.md)"
```

Installs `shenron` + `shenron-mcp`, configures the repo-scoped plugin, links the remote/local MCP server, and initializes your Dragon Ball Agent Home (`SOUL.md`, `IDENTITY.md`, `AGENTS.md`, `TOOLS.md`, `USER.md`, `BOOT.md`, `HEARTBEAT.md`).

## 2. Cloud & Web Clients (Gemini Web, Claude AI, ChatGPT / OpenAI)

| Client                           | Connection Method               | URL / Action                                                                             |
| -------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------- |
| **Claude AI / Codex / Cursor**   | Streamable HTTP MCP             | `https://dragonballfr.com/mcp`                                                           |
| **ChatGPT / OpenAI Agents**      | Agent Plugin (`plugin/openai/`) | Import `https://dragonballfr.com/api/public/plugin` + MCP `https://dragonballfr.com/mcp` |
| **Gemini Web / Claude Projects** | Single-file Markdown Knowledge  | Paste or attach `https://dragonballfr.com/api/public/plugin/export/md`                   |
| **Admins (Elevated MCP)**        | Bearer Token Header             | `Authorization: Bearer $SHENRON_MCP_TOKEN` against `https://dragonballfr.com/mcp`        |

## 3. Shenron Repo Contributors & Admins (Local Dev + Cluster Tunnel)

```sh
git clone https://github.com/aphrody-labs/shenron && cd shenron
just install
just hooks-install
bun scripts/dev/env-pull.ts pull       # Pulls dev env from n3 into ~/.shenron/private/shenron/env
bun scripts/dev/env-pull.ts status     # Verify contract keys (never prints secret values)
just polyglot-ci                       # Verify Bun, Python (uv/ruff), Go, and C11 ABI
```

Start the local tunnel to `n3` when developing against live dev services:

```sh
bun scripts/dev/env-pull.ts tunnel
```
