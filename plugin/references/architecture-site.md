# Shenron Architecture, Database & Public Page Map

Standalone architectural reference for **dragonballfr.com** — everything an external developer or AI agent needs to understand the platform without cloning the Shenron repository.

## Production Surfaces

| Surface | Hostname | Runtime & Role |
| --- | --- | --- |
| **Main Web App & Wiki** | `https://dragonballfr.com` | Cloudflare Worker (`shenron-site`, vinext + Hyperdrive) serving all wiki, manga, databooks, canon, timeline, search, and public edge API routes |
| **TV & Episodes Portal** | `https://tv.dragonballfr.com` | Dedicated Dragon Ball anime, movies, and timeline streaming interface |
| **Native Rust API & MCP** | `https://api.dragonballfr.com` | Unified Rust server (`shenron-api` + `shenron-mcp`) on `n3` behind Cloudflare Tunnel, backed by **PostgreSQL 18 (`pgvector`)** and **Redis 8** |
| **API & SDK Docs** | `https://docs.dragonballfr.com` | Cloudflare Workers Static Assets (`shenron-docs`) built from MDX to JSX + live `/openapi.json` |
| **Immutable Media CDN** | `https://cdn.dragonballfr.com` | Cloudflare Worker (`shenron-cdn`) backed by Cloudflare R2 (images, covers, plates, assets, `CORS: *`) |
| **Public Streamable HTTP MCP** | `https://dragonballfr.com/mcp` | Remote MCP server (`/.well-known/mcp.json`, `/api/mcp/card`) exposing public read-only Dragon Ball tools with `CORS: *` |

## Live PostgreSQL 18 Catalog (`GET https://api.dragonballfr.com/api/public/vfs/info`)

| Dataset | Live Records | API / Page |
| --- | ---: | --- |
| Anime Episodes (9 series) | **881** | `/api/episodes` · `https://tv.dragonballfr.com/` |
| Movies, TV Specials & OVAs | **28** | `/api/movies` · `https://tv.dragonballfr.com/movies` |
| Wiki Characters | **683** | `/api/public/wiki/characters` · `https://dragonballfr.com/wiki/characters` |
| Sagas | **41** | `/api/public/wiki/sagas` · `https://dragonballfr.com/wiki/sagas` |
| Manga Volumes / Chapters | **329** / **979** | `/api/manga` · `https://dragonballfr.com/wiki/manga` |
| Official Databooks & Guides | **448** | `/api/databooks` · `https://dragonballfr.com/wiki/databooks` |
| Video Games | **70** | `/api/public/wiki/games` · `https://dragonballfr.com/wiki/games` |
| Editorial Timeline Events | **32** | `/api/timeline` · `https://dragonballfr.com/timeline` |
| Official Indexed External Sources | **28** | `/api/v1/sources` · `https://dragonballfr.com/sources/dragon-ball` |

## Public Website Page Map (`dragonballfr.com`)

### Encyclopedia & Lore
- `/wiki` — Encyclopedia hub
- `/wiki/characters`, `/wiki/characters/[slug]` — 683 character profiles
- `/wiki/sagas`, `/wiki/sagas/[slug]` — 41 sagas
- `/wiki/arcs`, `/wiki/arcs/[slug]` — Story arcs
- `/wiki/transformations`, `/wiki/transformations/[slug]` — Forms and transformations
- `/wiki/techniques`, `/wiki/techniques/[slug]` — Combat techniques & Ki arts
- `/wiki/races`, `/wiki/races/[slug]` — Species & races
- `/wiki/items`, `/wiki/items/[slug]` — Artifacts, Dragon Balls, items
- `/wiki/locations`, `/wiki/locations/[slug]` — Planets, realms, universes
- `/wiki/dragons` — Eternal Dragons (Shenron, Porunga, Super Shenron, etc.)
- `/wiki/power-levels` — Official sourced power levels (Scouters & guides)
- `/wiki/canon` — Deterministic Dragon Ball canon arbiter & doctrine
- `/wiki/search` — Full wiki search

### Books, Interviews & Creators
- `/wiki/manga`, `/wiki/manga/volume/[id]`, `/wiki/manga/[id]` — 329 volumes, 979 chapters
- `/wiki/databooks`, `/wiki/databooks/[id]` — 448 official databooks, artbooks & guides (`/databooks` redirects 308 here)
- `/wiki/interviews`, `/wiki/interviews/[slug]`, `/wiki/toriyama` — Akira Toriyama & staff interviews
- `/wiki/contributors`, `/wiki/contributors/[slug]`, `/wiki/staff` — Authors, editors, animators, composers, voice actors
- `/wiki/music`, `/wiki/games`, `/wiki/cards`, `/wiki/gifs` — Music, 70 video games, cards, GIFs

### Anime, Movies & Timeline
- `https://tv.dragonballfr.com/` — Anime hub across all 9 series (`/episodes` redirects 308 here)
- `https://tv.dragonballfr.com/movies` — 28 movies, OVAs & TV specials
- `https://tv.dragonballfr.com/gallery` — Public TV & Encyclopaedia Gallery (images, videos, SVGs & community uploads)
- `https://tv.dragonballfr.com/timeline` & `https://dragonballfr.com/timeline` — Official chronological order

### RAG, Sources & Community
- `/ask` — Grounded Dragon Ball Q&A
- `/sources`, `/sources/dragon-ball`, `/sources/dragon-ball/[sourceId]` — 28 official indexed sources
- `/news`, `/leaderboard`, `/rankings`, `/tierlists`, `/stats`, `/catalog`
