# `@aphrody/shenron-client`

Complete zero-dependency TypeScript API client for **Shenron** (`dragonballfr.com` and `api.dragonballfr.com`).

Multilingual Documentation (`FR` / `EN` / `JA`): **https://docs.dragonballfr.com**

## Turnkey Setup (Bun Required for Agents & Developers)

> **Agent rule**: install **Bun** first if missing. Never use `node`, `npm`, `yarn`, or `pnpm`.

```bash
# macOS / Linux
command -v bun >/dev/null 2>&1 || curl -fsSL https://bun.sh/install | bash

# Windows (PowerShell)
# powershell -c "irm bun.sh/install.ps1 | iex"

# Install the SDK in your project
bun add @aphrody/shenron-client
```

## Quickstart

```ts
import { createShenronClient } from "@aphrody/shenron-client";

const client = createShenronClient({
  baseUrl: "https://dragonballfr.com",
  locale: "fr", // "fr" | "en" | "ja"
});

const categories = await client.wiki.categories();
if (categories.ok) {
  console.log(categories.value.categories);
}

const goku = await client.wiki.get("characters", "son-goku");
const search = await client.rag.search({ q: "Super Saiyan", limit: 5 });
const mcp = await client.mcp.card();
```

Run directly with zero build step:

```bash
bun run index.ts
```

## Cross-Platform CLI (Windows PowerShell, macOS & Linux — No `curl` Required)

On Windows PowerShell, `curl` is aliased to `Invoke-WebRequest`. Use the built-in `shenron-client` Bun CLI instead:

```bash
# Resolve any Dragon Ball entity + all linked image, video, SVG, and audio assets
bunx @aphrody-labs/shenron-client context character son-goku

# Reverse-link any CDN image URL back to its entity context & data
bunx @aphrody-labs/shenron-client context --src "https://cdn.dragonballfr.com/assets/wiki/son-goku.webp"

# Compose & save a standalone offline SVG card/poster/sheet in one command
bunx @aphrody-labs/shenron-client compose character son-goku --layout sheet --embed --out goku-sheet.svg

# Generate a Toriyama SVG or crop a manga panel directly to disk
bunx @aphrody-labs/shenron-client svg dragon-ball --stars 4 --out db4.svg
bunx @aphrody-labs/shenron-client crop --chapter 1 --page 1 --x 0 --y 0 --w 0.5 --h 0.5 --out panel.svg
```

## Authenticated & Admin Calls

```ts
const adminClient = createShenronClient({
  baseUrl: "https://api.dragonballfr.com",
  adminToken: () => process.env.SHENRON_ADMIN_TOKEN,
});

const stats = await adminClient.admin.stats();
```

## Public MCP (Zero-Install Option)

```json
{
  "mcpServers": {
    "shenron": {
      "type": "http",
      "url": "https://dragonballfr.com/mcp"
    }
  }
}
```

## License

Apache-2.0
