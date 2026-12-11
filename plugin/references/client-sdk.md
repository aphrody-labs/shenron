# `@aphrody/shenron-client` — Official TypeScript / Bun / Edge SDK

Zero-dependency TypeScript client for `https://dragonballfr.com` and `https://api.dragonballfr.com`.

- **Package**: `@aphrody/shenron-client` (Apache-2.0, ESM + `.d.ts`, works in Bun, Node 20+, Cloudflare Workers, and browsers)
- **Docs**: `https://docs.dragonballfr.com/client/`

## Turnkey Install (Bun Required for Local Agents)

> **Agent rule**: install **Bun** first if missing. Never use `node`, `npm`, `yarn`, or `pnpm`.

```bash
# macOS / Linux
command -v bun >/dev/null 2>&1 || curl -fsSL https://bun.sh/install | bash

# Windows (PowerShell): powershell -c "irm bun.sh/install.ps1 | iex"

bun add @aphrody/shenron-client
```

## Client Initialization

```ts
import { createShenronClient } from "@aphrody/shenron-client";

const shenron = createShenronClient({
  baseUrl: "https://dragonballfr.com", // or "https://api.dragonballfr.com"
  locale: "en",                        // Accept-Language: fr | en | ja
  timeoutMs: 15_000,
  token: () => process.env.SHENRON_USER_TOKEN,
  adminToken: () => process.env.SHENRON_ADMIN_TOKEN,
});
```

Every method returns a non-throwing `ApiResult<T>`:

```ts
const res = await shenron.wiki.get("characters", "son-goku");
if (res.ok) {
  console.log(res.status, res.etag, res.value);
} else {
  console.error(res.kind, res.path, res.detail);
}
```

## Available Namespaces

| Namespace | Methods |
| --- | --- |
| **Root** | `health()`, `siteHealth()`, `siteReady()`, `localHealth()`, `openApi()`, `publicStats()`, `leaderboard(q)`, `search(q)`, `protocols()`, `publicDb()`, `request(method, path, opts)`, `binary(path, opts)` |
| `wiki` | `categories()`, `list(category, query)`, `get(category, idOrSlug)` |
| `series` | `list()`, `get(slugOrCode)` |
| `episodes` | `list(query)`, `get(idOrSlug)`, `neighbors(idOrSlug)`, `timeline(id, query)` |
| `movies` | `list(query)`, `get(idOrSlug)` |
| `crunchyroll` | `series()`, `seriesDetail(series)`, `resolve(query)` |
| `manga` | `list(query)`, `volumes(query)`, `chapters(query)`, `pages(query)`, `search(q)` |
| `databooks` | `list(query)` |
| `canon` | `check(q)` |
| `timeline` | `list(query)`, `events(query)`, `atlas()` |
| `lexicon` | `list(query)`, `get(idOrForm)` |
| `rag` | `search(query)`, `context(query)` |
| `chat` | `models()`, `send(body)`, `stream(body)` (async SSE iterator), `cancel(streamId)` |
| `memory` | `list(query)`, `delete(id)`, `clear()` |
| `account` | `session()`, `favorites()`, `saveFavorites(body)`, `watchProgress()`, `saveWatchProgress(body)`, `removeWatchProgress(body)` |
| `site` | `config(section)`, `saveConfig(section, config)` |
| `plugin` | `index()`, `export(format)`, `archive()`, `file(path)` |
| `vfs` | `info()`, `stat(path)`, `list(path)`, `file(path)`, `query(q)` |
| `cdn` | `url(path)`, `health()`, `healthJson()`, `head(path)`, `fetch(path, opts)`, `wikiAssetUrl(path)`, `extImageUrl(path)` |
| `media` | `episodeVideoUrl(id)`, `episodeVideoHead(id)`, `episodeVideoRange(id, range)`, `videoProxyUrl(sourceUrl)`, `interviewVideoUrl(slug)`, `episodeTimeline(id, query)` |
| `assets` | `toriyamaSvgCatalog()`, `toriyamaSvgUrl(asset, query)`, `toriyamaSvg(asset, query)`, `cropUrl(query)`, `cropJson(query)`, `episodeClipUrl(query)`, `context(query)`, `composeUrl(query)`, `compose(query)`, `composeJson(query)` |
| `gallery` | `search(query)` |
| `mcp` | `card()`, `call(method, params)`, `initialize(clientInfo)`, `listTools()`, `callTool(name, args)`, `listResources()`, `readResource(uri)` |
| `admin` | `stats()`, `economyStats()`, `bots()`, `monitoring()`, `pipeline()`, `moderation()` |

## Cross-Platform CLI (Windows / macOS / Linux — Zero `curl`)

Use `bunx @aphrody-labs/shenron-client` to query the live API and render standalone assets from Windows PowerShell, CMD, macOS, or Linux without `curl` quoting or alias issues:

```bash
bunx @aphrody-labs/shenron-client health
bunx @aphrody-labs/shenron-client search "kamehameha"
bunx @aphrody-labs/shenron-client canon "Dragon Ball GT"
bunx @aphrody-labs/shenron-client context character son-goku
bunx @aphrody-labs/shenron-client context --src https://cdn.dragonballfr.com/assets/wiki/son-goku.webp
bunx @aphrody-labs/shenron-client compose character son-goku --layout sheet --theme nuit --embed --out goku-sheet.svg
bunx @aphrody-labs/shenron-client svg dragon-ball --stars 4 --size 512 --out db4.svg
bunx @aphrody-labs/shenron-client crop --chapter 1 --page 1 --x 0 --y 0 --w 0.5 --h 0.5 --out panel.svg
```
