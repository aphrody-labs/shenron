# Verified Public REST API Reference (`dragonballfr.com` & `api.dragonballfr.com`)

All public read endpoints below require **no authentication** and return `Access-Control-Allow-Origin: *`.
Full machine-readable OpenAPI 3.1 spec: `https://dragonballfr.com/api/openapi.json` and `https://docs.dragonballfr.com/openapi.json`.

## 1. Health, Discovery & Docs

| Method | URL | Description |
| --- | --- | --- |
| `GET` | `https://dragonballfr.com/api/health` | Site Cloudflare Worker liveness probe |
| `GET` | `https://dragonballfr.com/api/health/ready` | Site readiness probe (API, PostgreSQL, RAG) |
| `GET` | `https://api.dragonballfr.com/api/v1/health` | Rust backend health (PostgreSQL 18 + Redis 8) |
| `GET` | `https://api.dragonballfr.com/api/local/health` | Local runtime, corpus, and OCR health |
| `GET` | `https://docs.dragonballfr.com/health` | Docs Worker health |
| `GET` | `https://dragonballfr.com/api/openapi.json` | Canonical OpenAPI 3.1 schema (site + contract) |
| `GET` | `https://api.dragonballfr.com/api/openapi.json` | Native Rust backend OpenAPI 3.1 schema |
| `GET` | `https://dragonballfr.com/.well-known/mcp.json` | Public MCP discovery card |
| `GET` | `https://dragonballfr.com/api/mcp/card` | Public MCP card endpoint |

## 2. Wiki, Search & Trilingual Lexicon

| Method | URL | Description |
| --- | --- | --- |
| `GET` | `https://dragonballfr.com/api/public/wiki/categories` | Live wiki categories & counts (`characters`, `sagas`, `manga`, `databooks`, `games`) |
| `GET` | `https://dragonballfr.com/api/public/wiki/{category}?q=&limit=&offset=` | Paginated wiki category list |
| `GET` | `https://dragonballfr.com/api/public/wiki/{category}/{idOrSlug}` | Single wiki entity by numeric ID or slug (e.g. `son-goku`, `vegeta`, `freezer`) |
| `GET` | `https://dragonballfr.com/api/search?q=<query>` | Cross-entity typo-tolerant search across wiki, episodes, movies, manga & databooks |
| `GET` | `https://dragonballfr.com/api/public/lexicon?q=<term>&lang=fr\|en\|ja` | Search 772 canonical trilingual Dragon Ball terms |
| `GET` | `https://dragonballfr.com/api/public/lexicon/{idOrForm}` | Lookup one attested term |
| `GET` | `https://dragonballfr.com/api/wiki/contributors` | Creators, editors, animators, voice actors & composers |
| `GET` | `https://dragonballfr.com/api/wiki/events` | Battles, tournaments & story events |
| `GET` | `https://dragonballfr.com/api/wiki/media` | Media editions (tankobon, kanzenban, full color, guides) |
| `GET` | `https://dragonballfr.com/api/wiki/timelines` | Narrative continuities (`manga-canon`, `anime-toei`, `movies-dbz`, `xenoverse`) |
| `GET` | `https://dragonballfr.com/api/wiki/variants` | Character forms and variants grouped by saga |

## 3. Anime Series, Episodes, Movies & Crunchyroll

| Method | URL | Description |
| --- | --- | --- |
| `GET` | `https://api.dragonballfr.com/api/v1/series` | All 9 indexed Dragon Ball series (`DBS_BEERUS`, `DB_DAIMA`, `DB`, `DBZ`, `DBZ_KAI`, `DBZ_KAI_FINAL`, `DBGT`, `DBS`, `SDBH`) |
| `GET` | `https://api.dragonballfr.com/api/v1/series/{slugOrCode}` | Single series detail |
| `GET` | `https://dragonballfr.com/api/episodes?series=DBZ&limit=20` | Paginated episode list (881 episodes) |
| `GET` | `https://dragonballfr.com/api/episodes/{id}` | Episode detail, playback offers, subtitles & metadata |
| `GET` | `https://api.dragonballfr.com/api/v1/episodes/{slugOrId}/neighbors` | Previous/next episode navigation |
| `GET` | `https://dragonballfr.com/api/movies` | All 28 movies, TV specials & OVAs |
| `GET` | `https://dragonballfr.com/api/movies/{id}` | Single movie detail |
| `GET` | `https://dragonballfr.com/api/crunchyroll/series` | Official Crunchyroll series watch-offer coverage |
| `GET` | `https://dragonballfr.com/api/crunchyroll/series/{series}` | All Crunchyroll offers for one series |
| `GET` | `https://dragonballfr.com/api/crunchyroll/resolve?series=DBZ&number=1` | Resolve an official Crunchyroll offer (`episode`, `series`+`number`, or `crunchyroll`) |

## 4. Manga, Databooks, Canon, Timeline & RAG

| Method | URL | Description |
| --- | --- | --- |
| `GET` | `https://dragonballfr.com/api/manga` | Manga catalog (329 volumes, 979 chapters) |
| `GET` | `https://dragonballfr.com/api/manga/search?q=<term>` | Search transcribed manga pages |
| `GET` | `https://api.dragonballfr.com/api/v1/manga/volumes` | Paginated manga volumes |
| `GET` | `https://api.dragonballfr.com/api/v1/manga/chapters` | Paginated manga chapters |
| `GET` | `https://api.dragonballfr.com/api/v1/manga/pages` | Paginated manga pages |
| `GET` | `https://dragonballfr.com/api/databooks` | 448 official databooks, artbooks & interviews |
| `GET` | `https://dragonballfr.com/api/databooks/search?q=<term>` | Search databook plate transcriptions |
| `GET` | `https://dragonballfr.com/api/canon?q=<topic>` | Deterministic canon verdict (5 tiers, score, Toriyama statements) |
| `GET` | `https://dragonballfr.com/api/canon/references?q=<topic>` | Primary canon evidence corpus |
| `GET` | `https://dragonballfr.com/api/timeline` | Official editorial timeline |
| `GET` | `https://api.dragonballfr.com/api/v1/wiki/timeline/events?era=<era>` | Era-filtered timeline events |
| `GET` | `https://api.dragonballfr.com/api/v1/wiki/timeline/atlas` | Timeline atlas payload |
| `GET` | `https://api.dragonballfr.com/api/public/rag/search?q=<query>&limit=5` | Grounded RAG passage search |
| `GET` | `https://api.dragonballfr.com/api/public/rag/context?q=<query>&maxChars=6000` | Bounded citation-ready RAG context |
| `GET` | `https://api.dragonballfr.com/api/v1/sources` | 28 official indexed Dragon Ball external sources |
| `GET` | `https://api.dragonballfr.com/api/public/vfs/info` | Live catalog & RAG corpus counts |
| `GET` | `https://dragonballfr.com/api/public/leaderboard?limit=10` | Community XP leaderboard |
| `GET` | `https://dragonballfr.com/plugin` | Public plugin index & download links |

## Authentication (Privileged Routes Only)

Admin and user-write endpoints (`/api/stats/totals`, `/api/economy/stats`, `/api/bots`, `/api/health/monitoring`, `/api/admin/pipeline`, `/api/moderation/stats`, `/api/v1/memory*`, `POST /api/v1/site/{section}`, `/api/agent/v1/*`) are **fail-closed** and require a valid `Authorization: Bearer <token>`, signed session/admin cookie, or Cloudflare Access service token.
