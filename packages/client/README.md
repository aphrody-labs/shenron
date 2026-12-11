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
