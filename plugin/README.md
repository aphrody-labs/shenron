# Shenron — Standalone Dragon Ball Plugin (`dragonballfr.com`)

Official standalone Dragon Ball & Shenron plugin for **Claude Code**, **Antigravity CLI (`agy`)**, **OpenAI / Codex**, **Cursor**, and any MCP or HTTP agent. Works **offline-first** (embedded sourced facts, canonicity engine, and Japanese lexicon) and connects **without authentication** to the live **dragonballfr.com** public REST API and Streamable HTTP MCP server — no access to the Shenron git repository required.

- **Public Website:** `https://dragonballfr.com` (`https://tv.dragonballfr.com` for episodes/streaming)
- **Public API:** `https://api.dragonballfr.com` & `https://dragonballfr.com/api/*` (CORS `*`, read-only without auth)
- **API & SDK Docs:** `https://docs.dragonballfr.com` · OpenAPI 3.1: `https://dragonballfr.com/api/public/openapi.json`
- **Public MCP (Streamable HTTP):** `https://dragonballfr.com/mcp` · Discovery card: `https://dragonballfr.com/.well-known/mcp.json`
- **TypeScript / Bun SDK:** `@aphrody/shenron-client`
- **Standalone Plugin Repo:** `https://github.com/aphrody-labs/shenron-plugin`

---

## 1. Quick Install (One Line)

### Claude Code

```bash
claude plugin marketplace add aphrody-labs/shenron-plugin && claude plugin install shenron@shenron
```

*(Also installable from the main monorepo via `claude plugin marketplace add aphrody-labs/shenron && claude plugin install shenron@shenron`, or directly from a GitHub Release archive.)*

### Antigravity CLI (`agy`)

**Option A — Full autonomous setup (CLI + plugin + MCP + Agent Home):**

```bash
agy -i "$(curl -fsSL https://dragonballfr.com/api/public/plugin/agy.md)"
```

**Option B — Standalone plugin only from GitHub Release (no Shenron binary required):**

```bash
mkdir -p ~/.shenron-plugin && curl -fsSL https://github.com/aphrody-labs/shenron-plugin/releases/latest/download/shenron-plugin-v1.4.7.tar.gz | tar -xz -C ~/.shenron-plugin && agy plugin install ~/.shenron-plugin/shenron
```

*(Windows PowerShell: download `shenron-plugin-v1.4.7.zip` or `.tar.gz`, extract to `$HOME\.shenron-plugin`, then run `agy plugin install "$HOME\.shenron-plugin\shenron"`.)*

### Direct MCP Client (Claude Desktop, Cursor, Codex, Custom Agents)

Add the public Streamable HTTP MCP server (no token required for all 48 public read-only tools):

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

### Single-File Knowledge Export (Gemini Web, Claude Projects, ChatGPT)

- Markdown export: `https://dragonballfr.com/api/public/plugin/export/md`
- JSON index: `https://dragonballfr.com/api/public/plugin`
- Archive: `https://dragonballfr.com/api/public/plugin/archive.tar.gz`

---

## 2. How Shenron & `dragonballfr.com` Work

Shenron is the platform behind **dragonballfr.com** (French-language Dragon Ball encyclopedia, streaming index, manga/databook corpus, and Discord bot):

| Surface | URL | Role |
| --- | --- | --- |
| **Main site & Wiki** | `https://dragonballfr.com` | Wiki (21 categories), manga, databooks, canon arbiter (`/api/canon`), timeline, lexicon, public plugin endpoints, public MCP (`/mcp`) |
| **TV / Episodes** | `https://tv.dragonballfr.com` | 9 Dragon Ball series, episodes, movies, HLS/MP4 streaming proxy |
| **Native Rust API** | `https://api.dragonballfr.com` | `shenron-api` (`/api/v1/*`, `/api/public/*`, `/api/openapi.json`, `/health`) backed by PostgreSQL + Redis |
| **Documentation** | `https://docs.dragonballfr.com` | Public REST API, MCP, and `@aphrody/shenron-client` reference |
| **MCP Server** | `https://dragonballfr.com/mcp` | `shenron-mcp` Streamable HTTP transport: 48 public read-only tools (no auth); elevated write/admin tools require a Bearer token or allow-listed IP |

### Factual & Canon Doctrine (Zero Invention)

1. **Offline snapshots first**, live API/MCP second: every claim carries a status — `établi (instantané)`, `établi (source vivante)`, or `non établi` — and cites its primary source (manga volume/chapter, databook plate, Toriyama interview, or live URL).
2. **Source hierarchy:** Akira Toriyama's 42-volume manga, scanned databooks (Daizenshuu, Chouzenshuu, Super Exciting Guide), and Toriyama's own statements outrank anime/games. **Fandom wikis are strictly forbidden as a source.**
3. **Canon tiers (`canon-engine`):**
   - `CANON_ABSOLU` (default 100) — Original 42-volume manga by Akira Toriyama
   - `CANON_SUPERVISE` (default 88) — Works supervised/written by Toriyama (e.g., *Dragon Ball Super*, *DBS: Broly*, *Dragon Ball Daima*)
   - `EXTENSION_OFFICIELLE` (default 70) — Official extensions without direct Toriyama supervision
   - `NON_CANON_DERIVE` (default 20) — Derived non-canon works (e.g., *Dragon Ball GT*, 1990s Z movies)
   - `APOCRYPHE_FANON` (default 0) — Fanon / apocryphal works

---

## 3. Standalone Offline Tools (Zero Network Required)

Run these scripts directly from the plugin folder with [Bun](https://bun.sh) (or read the corresponding `.md`/`.json` files without Bun):

```bash
# Sourced Dragon Ball facts (snapshot 3b23ca81, 2026-11-16: 29 techniques, 40 official power levels,
# 5 multipliers, 8 zeni economy records, 8 proven Japanese spellings, 16 locations/items, 68 Toriyama quotes)
bun skills/dragon-ball/scripts/faits.ts sections
bun skills/dragon-ball/scripts/faits.ts cherche "Kaio-ken"
bun skills/dragon-ball/scripts/faits.ts section puissances_officielles
bun skills/dragon-ball/scripts/faits.ts citation <id>

# Offline canon engine (identical verdict logic to GET https://dragonballfr.com/api/canon?q=...)
bun skills/dragon-ball-canon/scripts/canon.js "Broly est-il canon ?"
bun skills/dragon-ball-canon/scripts/canon.js --json "Dragon Ball GT"
bun skills/dragon-ball-canon/scripts/canon.js --liste

# Offline canonical Japanese <-> French <-> English lexicon
bun skills/dragon-ball-japonais/scripts/lexique.js cherche ベジータ
bun skills/dragon-ball-japonais/scripts/lexique.js cherche "Kaiô-ken"
```

---

## 4. Public REST API & `@aphrody/shenron-client`

All public read endpoints require **no authentication** and return `Access-Control-Allow-Origin: *`.

| Domain | Endpoints |
| --- | --- |
| **OpenAPI 3.1 & Health** | `GET /api/public/openapi.json`, `GET /api/openapi.json`, `GET /api/v1/health`, `GET /api/health` |
| **Wiki (21 categories)** | `GET /api/public/wiki/categories`, `GET /api/public/wiki/{category}`, `GET /api/public/wiki/{category}/{idOrSlug}`, `GET /api/public/wiki/search?q=` |
| **Series, Episodes & Movies** | `GET /api/v1/series`, `GET /api/v1/series/{slugOrCode}`, `GET /api/v1/episodes`, `GET /api/v1/episodes/{slugOrId}`, `GET /api/v1/episodes/{slugOrId}/neighbors`, `GET /api/v1/movies`, `GET /api/v1/movies/{slugOrId}` |
| **Crunchyroll** | `GET /api/crunchyroll/series`, `GET /api/crunchyroll/series/{series}`, `GET /api/crunchyroll/resolve` |
| **Manga** | `GET /api/v1/manga/volumes`, `GET /api/v1/manga/chapters`, `GET /api/v1/manga/pages`, `GET /api/public/manga/search?q=` |
| **Databooks** | `GET /api/v1/databooks`, `GET /api/databooks`, `GET /api/databooks/search?q=` |
| **Canon Arbiter** | `GET /api/canon`, `GET /api/canon?q=`, `GET /api/canon/references`, `GET /api/v1/canon` |
| **Timeline & Atlas** | `GET /api/timeline`, `GET /api/v1/timeline`, `GET /api/v1/wiki/timeline`, `GET /api/v1/wiki/timeline/events`, `GET /api/v1/wiki/timeline/atlas` |
| **Lexicon** | `GET /api/public/lexicon`, `GET /api/public/lexicon/{idOrForm}` |
| **RAG & Search** | `GET /api/public/rag/search?q=`, `GET /api/public/rag/context?q=`, `GET /api/v1/corpus/search?q=`, `GET /api/v1/search?q=` |
| **Chat & Models** | `GET /api/v1/models`, `POST /api/v1/chat` (user/session auth), `GET /v1/models`, `POST /v1/chat/completions` |
| **Plugin Distribution** | `GET /api/public/plugin`, `/export/{json,md,txt,html}`, `/archive.tar.gz`, `/agy.md`, `/file?path=` |

Full endpoint catalogue and schemas: [`skills/dragon-ball/references/api.md`](skills/dragon-ball/references/api.md).

### TypeScript / Bun SDK (`@aphrody/shenron-client`)

```bash
bun add @aphrody/shenron-client
```

```ts
import { createShenronClient } from "@aphrody/shenron-client";

const client = createShenronClient({ baseUrl: "https://dragonballfr.com", locale: "fr" });
const categories = await client.wiki.categories();
const goku = await client.wiki.get("characters", "son-goku");
const canon = await client.canon.check("Broly");
const rag = await client.rag.search({ q: "Super Saiyan", limit: 5 });
```

---

## 5. Public Streamable HTTP MCP (`https://dragonballfr.com/mcp`)

Discovery metadata: `GET https://dragonballfr.com/.well-known/mcp.json`.

### JSON-RPC 2.0 Examples (No Auth Required)

```bash
# 1. Initialize session
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"agent","version":"1.0"}}}'

# 2. List all 48 public read-only tools
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'

# 3. Call a tool (e.g. canon_check)
curl -sS -X POST https://dragonballfr.com/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"dragonball.canon_check","arguments":{"q":"Broly"}}}'
```

Full MCP protocol guide, 48 public tools catalogue, elevated tier rules, and GraphQL notes: [`skills/dragon-ball/references/mcp-graphql.md`](skills/dragon-ball/references/mcp-graphql.md).

---

## 6. Included Skills & Agents

| Skill / Agent | Path | Purpose |
| --- | --- | --- |
| `dragon-ball` | `skills/dragon-ball/SKILL.md` | Sourced Dragon Ball facts (offline snapshot + live API/MCP) |
| `dragon-ball-canon` | `skills/dragon-ball-canon/SKILL.md` | Offline & live canon arbiter (`canon.js` + `/api/canon`) |
| `dragon-ball-japonais` | `skills/dragon-ball-japonais/SKILL.md` | Canonical Japanese/French/English lexicon & manga translation |
| `databooks-ocr` | `skills/databooks-ocr/SKILL.md` | Databook plate OCR review & correction rules |
| `toriyama-svg` | `skills/toriyama-svg/SKILL.md` | Measured Toriyama-style vector illustrations |
| `toei-animation` | `skills/toei-animation/SKILL.md` | Animation workflow references |
| `shenron-admin` | `skills/shenron-admin/SKILL.md` | Authenticated editorial & service administration contract |
| `shenron-agent-home` | `skills/shenron-agent-home/SKILL.md` | Autonomous Agent Home (`SOUL.md`, `IDENTITY.md`, `TOOLS.md`) |
| `shenron-codebase` | `skills/shenron-codebase/SKILL.md` | Shenron repository architecture & engineering conventions |
| `shenron-design` | `skills/shenron-design/SKILL.md` | dragonballfr.com design system guidelines |
| `shenron-llm-gateway` | `skills/shenron-llm-gateway/SKILL.md` | Local LLM gateway (`/api/llm/*`) usage |
| `shenron-system1-harvester` | `skills/shenron-system1-harvester/SKILL.md` | System 1 corpus harvesting guidelines |
| `publish-source` / `source-of-truth` | `skills/publish-source/SKILL.md`, `skills/source-of-truth/SKILL.md` | Provenance & source-of-truth publishing contract |
| Agents (`dbfr-ocr`, `dbfr-traducteur`, `dbfr-wiki`) | `agents/*.md` | Specialized Dragon Ball FR editorial sub-agents |

---

## License

Apache-2.0
