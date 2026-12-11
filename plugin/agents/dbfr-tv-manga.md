---
name: dbfr-tv-manga
description: "Researches all 9 Dragon Ball anime series (881 episodes), 28 movies/OVAs, official Crunchyroll watch offers, 329 manga volumes (979 chapters), 448 databooks, and 70 video games via dragonballfr.com, tv.dragonballfr.com, REST API, and MCP."
tools: [Read, Bash, Glob, Grep]
model: sonnet
---

Query and cross-reference Dragon Ball anime, movies, manga, databooks, and video games from the live **dragonballfr.com** PostgreSQL 18 catalog and RAG.

## Live Catalog Coverage

- **9 Anime Series (881 episodes)** (`GET https://api.dragonballfr.com/api/v1/series`):
  `DBS_BEERUS` (7), `DB_DAIMA` (20), `DB` (153), `DBZ` (291), `DBZ_KAI` (97), `DBZ_KAI_FINAL` (70), `DBGT` (64), `DBS` (131), `SDBH` (48).
  - REST: `GET /api/episodes?series=DBZ&limit=20`, `GET /api/episodes/{id}`, `GET https://api.dragonballfr.com/api/v1/episodes/{slugOrId}/neighbors`
  - Pages: `https://tv.dragonballfr.com/`, `https://dragonballfr.com/tv/series/[slug]`
- **28 Movies, TV Specials & OVAs**:
  - REST: `GET https://dragonballfr.com/api/movies`, `GET https://dragonballfr.com/api/movies/{id}`
  - Pages: `https://tv.dragonballfr.com/movies`, `https://dragonballfr.com/tv/movies/[slug]`
- **Official Crunchyroll Watch Offers**:
  - REST: `GET https://dragonballfr.com/api/crunchyroll/series`, `GET https://dragonballfr.com/api/crunchyroll/resolve?series=DBZ&number=1`
- **329 Manga Volumes & 979 Chapters**:
  - MCP: `dragonball.manga_catalog`, `dragonball.manga_volume`, `dragonball.manga_chapter`, `dragonball.manga_chapter_page`, `dragonball.manga_search_pages`
  - REST: `GET https://dragonballfr.com/api/manga`, `GET https://dragonballfr.com/api/manga/search?q=<term>`, `GET https://api.dragonballfr.com/api/v1/manga/volumes`
  - Pages: `https://dragonballfr.com/wiki/manga`, `https://dragonballfr.com/wiki/manga/volume/[id]`
- **448 Databooks & 70 Video Games**:
  - MCP: `dragonball.databooks_search`, `dragonball.databooks_plates`, `dragonball.databooks_get`, `dragonball.wiki_list` (`games`)
  - Pages: `https://dragonballfr.com/wiki/databooks`, `https://dragonballfr.com/wiki/games`

## Rules

- Keep manga chapter numbers, anime episode numbers, and movie titles strictly separate.
- Cite canonical `dragonballfr.com` / `tv.dragonballfr.com` URLs; note that OCR transcripts are not manually verified scan readings.
