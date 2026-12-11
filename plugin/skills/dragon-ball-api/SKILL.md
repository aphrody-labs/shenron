---
name: dragon-ball-api
description: "Query the public dragonballfr.com & api.dragonballfr.com REST APIs, OpenAPI 3.1 specification, and @aphrody/shenron-client TypeScript/Bun SDK without repository access."
---

# Dragon Ball Public REST API & SDK

Use this skill whenever an agent or developer needs to query live Dragon Ball data over HTTP or TypeScript without cloning the Shenron repository.

## Base URLs & Discovery

| Surface | Base URL | Auth (Reads) | CORS |
| --- | --- | --- | --- |
| Public Site & Edge API | `https://dragonballfr.com` | None | `*` |
| Native Rust Backend API | `https://api.dragonballfr.com` | None | `*` |
| API & SDK Documentation | `https://docs.dragonballfr.com` | None | `*` |
| OpenAPI 3.1 Spec | `https://dragonballfr.com/api/openapi.json` | None | `*` |

## Core Live Endpoints

- **Health**: `GET /api/v1/health`, `GET /api/health`, `GET /api/health/ready`, `GET https://docs.dragonballfr.com/health`
- **Wiki & Search**: `GET /api/public/wiki/categories`, `GET /api/public/wiki/{category}`, `GET /api/public/wiki/{category}/{idOrSlug}`, `GET /api/search?q=<term>`
- **Series, Episodes & Movies**: `GET https://api.dragonballfr.com/api/v1/series`, `GET /api/episodes?series=DBZ`, `GET /api/episodes/{id}`, `GET /api/movies`, `GET /api/crunchyroll/series`, `GET /api/crunchyroll/resolve?series=DBZ&number=1`
- **Manga & Databooks**: `GET /api/manga`, `GET /api/manga/search?q=<term>`, `GET /api/databooks`, `GET /api/databooks/search?q=<term>`
- **Canon & Timeline**: `GET /api/canon?q=<topic>`, `GET /api/canon/references`, `GET /api/timeline`, `GET https://api.dragonballfr.com/api/v1/wiki/timeline/events?era=<era>`
- **Lexicon & RAG**: `GET /api/public/lexicon?q=<term>`, `GET /api/public/rag/search?q=<query>&limit=5`, `GET /api/public/rag/context?q=<query>&maxChars=6000`
- **Sources & Stats**: `GET https://api.dragonballfr.com/api/v1/sources`, `GET https://api.dragonballfr.com/api/public/vfs/info`, `GET /api/public/leaderboard?limit=10`

## Turnkey Bun Setup & TypeScript SDK (`@aphrody/shenron-client`)

> **Mandatory for local/CLI agents**: install **Bun** first if missing (`curl -fsSL https://bun.sh/install | bash` on macOS/Linux, `powershell -c "irm bun.sh/install.ps1 | iex"` on Windows). Never use `node`, `npm`, `yarn`, or `pnpm`.

```bash
command -v bun >/dev/null 2>&1 || curl -fsSL https://bun.sh/install | bash
bun add @aphrody/shenron-client
```

```ts
import { createShenronClient } from "@aphrody/shenron-client";

const client = createShenronClient({
  baseUrl: "https://dragonballfr.com",
  locale: "en",
});

const categories = await client.wiki.categories();
const goku = await client.wiki.get("characters", "son-goku");
const canon = await client.canon.check("Broly");
const rag = await client.rag.search({ q: "Super Saiyan", limit: 5 });
```

Full reference: [api-rest.md](../../references/api-rest.md) and [client-sdk.md](../../references/client-sdk.md).
