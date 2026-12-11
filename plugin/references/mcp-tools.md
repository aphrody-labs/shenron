# Verified Public MCP Tools Reference (`https://dragonballfr.com/mcp`)

The Shenron Streamable HTTP MCP server at **`https://dragonballfr.com/mcp`** requires **no authentication** for all public read-only Dragon Ball tools and sets `Access-Control-Allow-Origin: *`.

Discovery metadata: `GET https://dragonballfr.com/.well-known/mcp.json` or `GET https://dragonballfr.com/api/mcp/card`.

## Public Read-Only Dragon Ball Tools

### RAG & Cross-Entity Search
| Tool | Purpose |
| --- | --- |
| `dragonball.rag_search` | Hybrid search (BM25 + embeddings, RRF fusion, reranking) over manga, databooks, Kanzenshuu & wiki; returns sourced passages with URLs |
| `dragonball.rag_context` | Full-text numbered `[n]` passages with absolute URLs within a `maxChars` budget (default `6000`) |
| `dragonball.rag_ask` | Grounded natural-language answer citing retrieved Dragon Ball passages |
| `dragonball.search` | Typo-tolerant cross-entity search across characters, places, techniques, sagas, films, episodes, volumes, databooks & contributors |
| `dragonball.sources` | Lists indexed Dragon Ball corpora and official external sources |
| `dragonball.sources_search` | Searches external official sources (archives, interviews, press) |
| `dragonball.data_coverage` | Real indexed coverage per corpus, kind, embedding model, and wiki section |

### Wiki, Lore & Creators
| Tool | Purpose |
| --- | --- |
| `dragonball.wiki_categories` | Registry of wiki categories with live entity totals |
| `dragonball.wiki_list` | Paginated entity list for a wiki category |
| `dragonball.wiki_get` | Detailed entity record by numeric ID or canonical slug |
| `dragonball.wiki_search` | Full-text search across wiki entities |
| `dragonball.wiki_variants` | Character forms and variants grouped by saga |
| `dragonball.wiki_contributors` | Authors, editors, screenwriters, animators, voice actors & composers |
| `dragonball.wiki_media` | Media works and editions (tankobon, kanzenban, full color, guides, novels) |

### Canon & Timelines
| Tool | Purpose |
| --- | --- |
| `dragonball.canon_check` | Deterministic canonicity verdict (5 ranks, score, rules, Toriyama statements, databook plates) |
| `dragonball.canon_references` | Primary canon evidence corpus filterable by `q` and `provenance` |
| `dragonball.timeline` | Official editorial timeline in narrative order (filters: `era`, `kind`) |
| `dragonball.wiki_timelines` | Narrative continuities (`manga-canon`, `anime-toei`, `movies-dbz`, `xenoverse`) with event counts |
| `dragonball.wiki_events` | Unified search over battles, tournaments, and story events (`canon`, `series`, `kind`) |

### Manga (329 Volumes · 979 Chapters)
| Tool | Purpose |
| --- | --- |
| `dragonball.manga_catalog` | Entry point of the manga on `dragonballfr.com` (series, volumes, chapters, transcribed pages & URLs) |
| `dragonball.manga_volumes` | List manga volumes or one volume's pages by `series` + `volume` |
| `dragonball.manga_volume` | Single manga volume and its addressable chapters |
| `dragonball.manga_chapter` | One chapter page-by-page with transcriptions and reading URLs |
| `dragonball.manga_chapter_page` | One chapter page: image, OCR transcription, speech bubbles, neighbors & URL |
| `dragonball.manga_page` | Metadata and image URL of one page (`series`, `volume`, `page`) |
| `dragonball.manga_search` | OCR text search across manga pages (`limit <= 50`) |
| `dragonball.manga_search_pages` | Search transcribed pages with citable reading URLs (`limit <= 100`) |

### Databooks & Official Guides (448 Works)
| Tool | Purpose |
| --- | --- |
| `dragonball.databooks_search` | Search databook work records (title, author, description, cover, plate count) |
| `dragonball.databooks_plates` | Search phrases inside transcribed databook plates with excerpts |
| `dragonball.databooks_get` | Detailed databook metadata, cover & transcribed plates |
| `dbfr_databooks` | List Dragon Ball FR databook catalog records |
| `dbfr_pages` | Report a databook's plate image & transcription coverage |
| `dbfr_texts` | Read stored transcriptions of specific databook plates (up to 40 per call) |

### Trilingual Lexicon & Community
| Tool | Purpose |
| --- | --- |
| `dragonball.lexicon_search` | Offline-capable search across 772 Japanese / French / English Dragon Ball terms |
| `dragonball.news` | Latest Dragon Ball news from `dragonballfr.com` |
| `dragonball.bot_stats` | Public Discord community & server statistics |
| `dragonball.bot_leaderboard` | Public member leaderboard by level/XP |
| `dragonball.bot_commands` | Public Discord bot commands |

## Elevated Tier (Authentication Required)

Write and administrative tools (`dbfr_deposit`, `dragonball.admin_*`, `dragonball.databook_*`, `dragonball.agent_*`, `dragonball.site_config_*`, `db.*`, `redis.*`, `memory.*`) are hidden from anonymous callers and require a valid `Authorization: Bearer <token>` or allow-listed admin IP.
