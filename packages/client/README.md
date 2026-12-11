# `@aphrody/shenron-client`

Complete zero-dependency TypeScript API client for **Shenron** (`dragonballfr.com` and `api.dragonballfr.com`).

Documentation: **https://docs.dragonballfr.com**

## Install

```bash
bun add @aphrody/shenron-client
# or
npm install @aphrody/shenron-client
```

## Quickstart

```ts
import { createShenronClient } from "@aphrody/shenron-client";

const client = createShenronClient({
  baseUrl: "https://dragonballfr.com",
  locale: "fr",
});

const categories = await client.wiki.categories();
if (categories.ok) {
  console.log(categories.value.categories);
}

const goku = await client.wiki.get("characters", "son-goku");
const search = await client.rag.search({ q: "Super Saiyan", limit: 5 });
const mcp = await client.mcp.card();
```

## Authenticated & Admin Calls

```ts
const adminClient = createShenronClient({
  baseUrl: "https://api.dragonballfr.com",
  adminToken: () => process.env.SHENRON_ADMIN_TOKEN,
});

const stats = await adminClient.admin.stats();
```

## License

Apache-2.0
