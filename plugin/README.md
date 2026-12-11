<div align="center">

# Shenron — Dragon Ball Plugin for AI Agents

**Official standalone Dragon Ball encyclopedia, canon arbiter, trilingual lexicon, public REST API, and Streamable HTTP MCP plugin for [dragonballfr.com](https://dragonballfr.com).**

[![Release](https://img.shields.io/github/v/release/aphrody-labs/shenron-plugin?label=release&color=d97706)](https://github.com/aphrody-labs/shenron-plugin/releases/latest)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/aphrody-labs/shenron/blob/main/LICENSE)
[![Skills](https://img.shields.io/badge/skills-18-10b981.svg)](#skills-18)
[![Sub-Agents](https://img.shields.io/badge/sub--agents-7-6366f1.svg)](#sub-agents-7)
[![MCP](https://img.shields.io/badge/MCP-Streamable%20HTTP-f59e0b.svg)](https://dragonballfr.com/.well-known/mcp.json)
[![Docs](https://img.shields.io/badge/docs-docs.dragonballfr.com-111827.svg)](https://docs.dragonballfr.com)

[Quick Install](#quick-install) · [Live DB & Coverage](#live-database--rag-coverage) · [Skills](#skills-18) · [Sub-Agents](#sub-agents-7) · [References](#standalone-references) · [Public API & SDK](#public-rest-api--sdk) · [Public MCP](#public-streamable-http-mcp)

</div>

---

## Open Plugin vs Dev Plugin

| Edition | Repository | Dependencies | Target Clients |
| --- | --- | --- | --- |
| **Open Plugin** | [aphrody-labs/shenron-plugin](https://github.com/aphrody-labs/shenron-plugin) | **Zero** (no Bun, no Rust, no CLI) | **Claude Web / Projects**, **Claude Desktop**, **Gemini Web / Gems**, Claude Code, Cursor, Codex, Antigravity `agy` |
| **Dev Plugin** *(this folder)* | [aphrody-labs/shenron](https://github.com/aphrody-labs/shenron) (`plugin/`) | Bun + optional `shenron-mcp` binary | Shenron monorepo contributors, admins, local LLM gateway & harvester ops |

- For **Claude Web / Gemini Web** (zero install, zero CLI): attach [`SHENRON-KNOWLEDGE.md`](https://github.com/aphrody-labs/shenron-plugin/releases/latest/download/SHENRON-KNOWLEDGE.md) directly to a Claude Project or Gemini Gem.
- For **Claude Desktop / Cursor / Claude Code** (zero binaries): connect to the public Streamable HTTP MCP at `https://dragonballfr.com/mcp`.

---

## Why Shenron?

Works **offline-first** (embedded sourced Dragon Ball facts, deterministic canon engine, and 772-term Japanese/French/English lexicon) and connects **without authentication** to the live **dragonballfr.com** PostgreSQL 18 catalog, grounded RAG, public REST API (`CORS: *`), and Streamable HTTP MCP server. **No checkout of the Shenron git repository is required.**

- **Zero invention**: every claim is tagged `established (snapshot)`, `established (live)`, or `unestablished` and cites a primary source (manga volume/chapter, databook plate, Akira Toriyama interview, or `dragonballfr.com` URL).
- **Strict source hierarchy**: Akira Toriyama's 42-volume manga, official Shueisha databooks (*Daizenshuu*, *Chouzenshuu*, *Super Exciting Guide*), and Toriyama interviews outrank anime and video games. **Fandom wikis are strictly forbidden.**

---

## Quick Install (Turnkey Bun Setup + Zero-Dependency Web Option)

> **Mandatory rule for local/CLI AI agents**: install **Bun** first whenever running local scripts, SDK calls, plugin sync, or verification commands. Never use `node`, `npm`, `yarn`, or `pnpm`. (Web-only hosts like Claude Web and Gemini Web use the zero-dependency HTTP MCP & `SHENRON-KNOWLEDGE.md` below without local installs.)

### Step 0 — Turnkey Bun Bootstrap (Local Agents & Developers)

```bash
# macOS / Linux
command -v bun >/dev/null 2>&1 || curl -fsSL https://bun.sh/install | bash
export PATH="$HOME/.bun/bin:$PATH"
bun --version

# Verify live public API & MCP discovery
curl -fsS https://dragonballfr.com/api/health/ready
curl -fsS https://dragonballfr.com/.well-known/mcp.json
```

<details>
<summary>Windows PowerShell Bun bootstrap</summary>

```powershell
if (-not (Get-Command bun -ErrorAction SilentlyContinue)) {
  powershell -c "irm bun.sh/install.ps1 | iex"
}
bun --version
```

</details>

### Claude Code (Plugin Marketplace)

```bash
claude plugin marketplace add aphrody-labs/shenron-plugin
claude plugin install shenron@shenron
```

### Antigravity CLI (`agy`)

**Option A — Standalone plugin from GitHub Release (no binary required):**

```bash
mkdir -p ~/.shenron-plugin && \
  curl -fsSL https://github.com/aphrody-labs/shenron-plugin/releases/latest/download/shenron-plugin-v1.4.7.tar.gz | \
  tar -xz -C ~/.shenron-plugin && \
  agy plugin install ~/.shenron-plugin/shenron
```

<details>
<summary>Windows PowerShell install</summary>

```powershell
New-Item -ItemType Directory -Force "$HOME\.shenron-plugin" | Out-Null
curl.exe -fsSL https://github.com/aphrody-labs/shenron-plugin/releases/latest/download/shenron-plugin-v1.4.7.tar.gz -o "$env:TEMP\shenron-plugin.tar.gz"
tar.exe -xzf "$env:TEMP\shenron-plugin.tar.gz" -C "$HOME\.shenron-plugin"
agy plugin install "$HOME\.shenron-plugin\shenron"
```

</details>

**Option B — Full setup (CLI + plugin + MCP + Agent Home):**

```bash
agy -i "$(curl -fsSL https://dragonballfr.com/agy.md)"
```

### Claude Desktop, Cursor, Windsurf, Codex & Any MCP Client

Add the public Streamable HTTP MCP server directly (no API key needed for public read-only Dragon Ball tools):

```json
{
  "mcpServers": {
    "shenron-public": {
      "type": "http",
      "url": "https://dragonballfr.com/mcp"
    }
  }
}
```

### TypeScript / Bun / Edge SDK & Cross-Platform CLI

```bash
command -v bun >/dev/null 2>&1 || curl -fsSL https://bun.sh/install | bash
bun add @aphrody/shenron-client

# Windows / macOS / Linux CLI (zero curl required — avoids PowerShell curl alias issues)
bunx @aphrody-labs/shenron-client health
bunx @aphrody-labs/shenron-client context character son-goku
bunx @aphrody-labs/shenron-client compose character son-goku --layout sheet --embed --out goku-sheet.svg
```

---

## Live Database & RAG Coverage

Backed by **PostgreSQL 18 (`pgvector`) + Redis 8** on `api.dragonballfr.com` and Cloudflare Workers + R2 on `dragonballfr.com`, `tv.dragonballfr.com`, `docs.dragonballfr.com`, and `cdn.dragonballfr.com`.

| Domain | Live Records | Public Page | API / MCP Entrypoint |
| --- | ---: | --- | --- |
| **Anime Episodes (9 Series)** | **881** | [tv.dragonballfr.com](https://tv.dragonballfr.com/) | `GET /api/episodes` · `GET https://api.dragonballfr.com/api/v1/series` |
| **Movies, Specials & OVAs** | **28** | [tv.dragonballfr.com/movies](https://tv.dragonballfr.com/movies) | `GET /api/movies` |
| **Characters** | **683** | [dragonballfr.com/wiki/characters](https://dragonballfr.com/wiki/characters) | `GET /api/public/wiki/characters` · `dragonball.wiki_get` |
| **Sagas** | **41** | [dragonballfr.com/wiki/sagas](https://dragonballfr.com/wiki/sagas) | `GET /api/public/wiki/sagas` · `dragonball.wiki_list` |
| **Manga Volumes / Chapters** | **329** / **979** | [dragonballfr.com/wiki/manga](https://dragonballfr.com/wiki/manga) | `GET /api/manga` · `dragonball.manga_catalog` |
| **Official Databooks & Guides** | **448** | [dragonballfr.com/wiki/databooks](https://dragonballfr.com/wiki/databooks) | `GET /api/databooks` · `dragonball.databooks_search` |
| **Video Games** | **70** | [dragonballfr.com/wiki/games](https://dragonballfr.com/wiki/games) | `GET /api/public/wiki/games` |
| **Editorial Timeline Events** | **32** | [dragonballfr.com/timeline](https://dragonballfr.com/timeline) | `GET /api/timeline` · `dragonball.timeline` |
| **Official Indexed Sources** | **28** | [dragonballfr.com/sources/dragon-ball](https://dragonballfr.com/sources/dragon-ball) | `GET https://api.dragonballfr.com/api/v1/sources` · `dragonball.sources` |
| **Public Site Pages** | **113** | [dragonballfr.com/wiki](https://dragonballfr.com/wiki) | Full page map in [`references/architecture-site.md`](references/architecture-site.md) |

**9 Indexed Anime Series**: `DB` (153), `DBZ` (291), `DBZ_KAI` (97), `DBZ_KAI_FINAL` (70), `DBGT` (64), `DBS` (131), `SDBH` (48), `DB_DAIMA` (20), `DBS_BEERUS` (7).

**Offline Embedded Snapshots (Zero Network Required)**:
- `skills/dragon-ball/references/faits.json` (rev `3b23ca81`, `2026-11-16`): **29** sourced techniques, **40** official power levels, **5** form multipliers, **3** zeni economy records, **8** proven Japanese spellings, **16** attested locations/items, **8** derived publications, **68** Akira Toriyama quotes.
- `skills/dragon-ball-canon/scripts/canon.js`: **49** deterministic canon rules across 5 tiers (`CANON_ABSOLU`, `CANON_SUPERVISE`, `EXTENSION_OFFICIELLE`, `NON_CANON_DERIVE`, `APOCRYPHE_FANON`).
- `skills/dragon-ball-japonais/references/lexique-canonique.json` (rev `6ad93e79`, `2026-11-13`): **772** canonical Japanese / French / English Dragon Ball terms.

```bash
bun skills/dragon-ball/scripts/faits.ts cherche "Kaio-ken"
bun skills/dragon-ball-canon/scripts/canon.js --json "Broly"
bun skills/dragon-ball-japonais/scripts/lexique.js cherche ベジータ
```

---

## Skills (18)

### Dragon Ball Knowledge & Universe
| Skill | Mode | Purpose |
| --- | --- | --- |
| [`dragon-ball`](skills/dragon-ball/SKILL.md) | Offline + Live | Sourced Dragon Ball facts (`faits.ts` + live RAG/Wiki/Databooks/Manga) |
| [`dragon-ball-canon`](skills/dragon-ball-canon/SKILL.md) | Offline + Live | Deterministic 5-tier canon arbiter (`canon.js` + `/api/canon`) |
| [`dragon-ball-japonais`](skills/dragon-ball-japonais/SKILL.md) | Offline + Live | 772-term canonical Japanese/French/English lexicon & translation |
| [`dragon-ball-chronologie`](skills/dragon-ball-chronologie/SKILL.md) | Live | Timelines (`manga-canon`, `anime-toei`, `movies-dbz`, `xenoverse`), eras, sagas & battles |
| [`dragon-ball-tv-manga`](skills/dragon-ball-tv-manga/SKILL.md) | Live | 9 anime series (881 eps), 28 movies, Crunchyroll watch offers, 329 manga volumes, 448 databooks, 70 games |

### API, MCP & Client Integration
| Skill | Mode | Purpose |
| --- | --- | --- |
| [`dragon-ball-api`](skills/dragon-ball-api/SKILL.md) | Live | Public REST API (`dragonballfr.com` / `api.dragonballfr.com`), OpenAPI 3.1 & `@aphrody/shenron-client` |
| [`dragon-ball-mcp`](skills/dragon-ball-mcp/SKILL.md) | Live | Streamable HTTP MCP (`https://dragonballfr.com/mcp`) setup & JSON-RPC 2.0 usage |

### Editorial, OCR & Visual Creation
| Skill | Mode | Purpose |
| --- | --- | --- |
| [`databooks-ocr`](skills/databooks-ocr/SKILL.md) | Offline | Faithful visual transcription of Japanese Dragon Ball databook scans into JSONL |
| [`toriyama-svg`](skills/toriyama-svg/SKILL.md) | Offline | Measured Toriyama-style vector illustrations, icons, and animations |
| [`toei-animation`](skills/toei-animation/SKILL.md) | Hybrid | Original sourced Dragon Ball animation workflows |
| [`source-of-truth`](skills/source-of-truth/SKILL.md) | Offline + Live | Snapshot provenance & drift verification (`references/instantane.json`) |
| [`publish-source`](skills/publish-source/SKILL.md) | Maintainer | Publish public Dragon Ball sources into R2 CDN & catalog |

### Platform & Contributors
| Skill | Mode | Purpose |
| --- | --- | --- |
| [`shenron-admin`](skills/shenron-admin/SKILL.md) | Authenticated | Editorial & service administration contract (proposal-only without token) |
| [`shenron-agent-home`](skills/shenron-agent-home/SKILL.md) | Setup | Autonomous Dragon Ball Agent Home (`SOUL.md`, `IDENTITY.md`, `TOOLS.md`) |
| [`shenron-codebase`](skills/shenron-codebase/SKILL.md) | Contributor | Shenron monorepo Rust/Bun/FFI/Go/C11 engineering contract |
| [`shenron-design`](skills/shenron-design/SKILL.md) | Contributor | `dragonballfr.com` UI token & Tailwind v4 + Base UI design contract |
| [`shenron-llm-gateway`](skills/shenron-llm-gateway/SKILL.md) | Local Loopback | Local loopback gateway (`127.0.0.1:5091`) for PostgreSQL, Redis 8 & API |
| [`shenron-system1-harvester`](skills/shenron-system1-harvester/SKILL.md) | Maintainer | System 1 Dragon Ball corpus harvesting & FFI runtime |

---

## Sub-Agents (7)

| Sub-Agent | File | Responsibility |
| --- | --- | --- |
| `dbfr-wiki` | [`agents/dbfr-wiki.md`](agents/dbfr-wiki.md) | Drafts and fact-checks Dragon Ball encyclopedia profiles strictly from manga & databooks |
| `dbfr-canon` | [`agents/dbfr-canon.md`](agents/dbfr-canon.md) | Arbitrates canonicity questions with tier, score, Toriyama interviews & databook plates |
| `dbfr-chronologie` | [`agents/dbfr-chronologie.md`](agents/dbfr-chronologie.md) | Resolves timelines, watch/reading order, eras, sagas, battles & character variants |
| `dbfr-tv-manga` | [`agents/dbfr-tv-manga.md`](agents/dbfr-tv-manga.md) | Researches the 9 anime series, 28 movies, Crunchyroll offers, manga & databooks |
| `dbfr-api-mcp` | [`agents/dbfr-api-mcp.md`](agents/dbfr-api-mcp.md) | Guides external agents and developers through REST API, OpenAPI 3.1, SDK & MCP |
| `dbfr-traducteur` | [`agents/dbfr-traducteur.md`](agents/dbfr-traducteur.md) | Translates Japanese Dragon Ball material using the 772-term attested lexicon |
| `dbfr-ocr` | [`agents/dbfr-ocr.md`](agents/dbfr-ocr.md) | Transcribes and audits Japanese databook scans offline without guessing |

---

## Standalone References

| Reference | Contents |
| --- | --- |
| [`references/architecture-site.md`](references/architecture-site.md) | Full production topology (`dragonballfr.com`, `tv.`, `api.`, `docs.`, `cdn.`), live DB counts, and 113-page route map |
| [`references/api-rest.md`](references/api-rest.md) | Complete verified public REST API table across all domains |
| [`references/cdn-media.md`](references/cdn-media.md) | CDN, image/video streaming, TV gallery, on-the-fly asset composition & CLI reference |
| [`references/mcp-tools.md`](references/mcp-tools.md) | Complete verified catalogue of public read-only MCP tools & elevated auth boundary |
| [`references/client-sdk.md`](references/client-sdk.md) | `@aphrody/shenron-client` TypeScript/Bun SDK installation, error model & namespaces |
| [`references/execution.md`](references/execution.md) | Shared offline-first execution contract, evidence tagging & safety rules |
| [`references/admin-clients.md`](references/admin-clients.md) | Authenticated admin & contributor client configuration |
| [`references/synchronization.md`](references/synchronization.md) | Snapshot & manifest synchronization procedure |
| [`references/instantane.json`](references/instantane.json) | Machine-readable Git revision and date registry for every embedded snapshot |

---

## Public REST API & SDK

Interactive docs: **[docs.dragonballfr.com](https://docs.dragonballfr.com)** · OpenAPI 3.1: **[dragonballfr.com/api/openapi.json](https://dragonballfr.com/api/openapi.json)** · **[docs.dragonballfr.com/openapi.json](https://docs.dragonballfr.com/openapi.json)**

```ts
import { createShenronClient } from "@aphrody/shenron-client";

const client = createShenronClient({
  baseUrl: "https://dragonballfr.com",
  locale: "en",
});

const [categories, goku, canon, rag] = await Promise.all([
  client.wiki.categories(),
  client.wiki.get("characters", "son-goku"),
  client.canon.check("Broly"),
  client.rag.search({ q: "Super Saiyan", limit: 5 }),
]);
```

<details>
<summary><strong>Verified Public REST Endpoints (No Auth, CORS <code>*</code>)</strong></summary>

| Domain | Endpoints |
| --- | --- |
| **Health, Catalog & Protocols** | `GET /api/health`, `GET /api/health/ready`, `GET https://api.dragonballfr.com/api/v1/health`, `GET https://api.dragonballfr.com/api/v1/protocols`, `GET /api/catalog/db`, `GET /api/openapi.json`, `GET https://docs.dragonballfr.com/health` |
| **Wiki & Lore** | `GET /api/public/wiki/categories`, `GET /api/public/wiki/{category}`, `GET /api/public/wiki/{category}/{idOrSlug}`, `GET /api/search?q=`, `GET /api/wiki/contributors`, `GET /api/wiki/events`, `GET /api/wiki/media`, `GET /api/wiki/timelines`, `GET /api/wiki/variants` |
| **Series, Episodes & Movies** | `GET https://api.dragonballfr.com/api/v1/series`, `GET /api/episodes`, `GET /api/episodes/{id}`, `GET /api/movies`, `GET /api/movies/{id}`, `GET /api/crunchyroll/series`, `GET /api/crunchyroll/resolve` |
| **Gallery & Asset Graph** | `GET https://tv.dragonballfr.com/gallery`, `GET /api/gallery`, `POST /api/gallery/upload`, `GET /api/assets/context`, `GET`/`POST /api/assets/compose`, `GET /api/assets/toriyama-svg`, `GET /api/assets/crop`, `GET /api/assets/episode-clip` |
| **Manga & Databooks** | `GET /api/manga`, `GET /api/manga/search?q=`, `GET https://api.dragonballfr.com/api/v1/manga/{volumes,chapters,pages}`, `GET /api/databooks`, `GET /api/databooks/search?q=` |
| **Canon & Timeline** | `GET /api/canon?q=`, `GET /api/canon/references`, `GET /api/timeline`, `GET https://api.dragonballfr.com/api/v1/wiki/timeline/{events,atlas}` |
| **Lexicon, RAG & Sources** | `GET /api/public/lexicon`, `GET /api/public/lexicon/{idOrForm}`, `GET https://api.dragonballfr.com/api/public/rag/{search,context}`, `GET https://api.dragonballfr.com/api/v1/sources`, `GET https://api.dragonballfr.com/api/public/vfs/info` |
| **Community & Plugin** | `GET /api/public/leaderboard`, `GET /plugin`, `GET /.well-known/mcp.json`, `GET /api/mcp/card` |

</details>

---

## Public Streamable HTTP MCP

Endpoint: **`https://dragonballfr.com/mcp`** · Discovery: **[dragonballfr.com/.well-known/mcp.json](https://dragonballfr.com/.well-known/mcp.json)** · **[dragonballfr.com/api/mcp/card](https://dragonballfr.com/api/mcp/card)**

```bash
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"dragonball.canon_check","arguments":{"q":"Broly"}}}'
```

<details>
<summary><strong>Public Read-Only Dragon Ball MCP Tools (Grouped by Domain)</strong></summary>

- **RAG & Search**: `dragonball.rag_search`, `dragonball.rag_context`, `dragonball.rag_ask`, `dragonball.search`, `dragonball.sources`, `dragonball.sources_search`, `dragonball.data_coverage`
- **Wiki & Lore**: `dragonball.wiki_categories`, `dragonball.wiki_list`, `dragonball.wiki_get`, `dragonball.wiki_search`, `dragonball.wiki_variants`, `dragonball.wiki_contributors`, `dragonball.wiki_media`
- **Canon & Timelines**: `dragonball.canon_check`, `dragonball.canon_references`, `dragonball.timeline`, `dragonball.wiki_timelines`, `dragonball.wiki_events`
- **Manga**: `dragonball.manga_catalog`, `dragonball.manga_volumes`, `dragonball.manga_volume`, `dragonball.manga_chapter`, `dragonball.manga_chapter_page`, `dragonball.manga_page`, `dragonball.manga_search`, `dragonball.manga_search_pages`
- **Databooks**: `dragonball.databooks_search`, `dragonball.databooks_plates`, `dragonball.databooks_get`, `dbfr_databooks`, `dbfr_pages`, `dbfr_texts`
- **Lexicon & Community**: `dragonball.lexicon_search`, `dragonball.news`, `dragonball.bot_stats`, `dragonball.bot_leaderboard`, `dragonball.bot_commands`

</details>

---

## Repositories & License

- **Standalone Plugin**: [aphrody-labs/shenron-plugin](https://github.com/aphrody-labs/shenron-plugin)
- **Main Platform**: [aphrody-labs/shenron](https://github.com/aphrody-labs/shenron)
- **Documentation**: [docs.dragonballfr.com](https://docs.dragonballfr.com)
- **License**: [Apache-2.0](https://github.com/aphrody-labs/shenron/blob/main/LICENSE)
