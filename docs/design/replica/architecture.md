# Shenron Multimedia Portal — Clean-Room Architecture (`replica/architecture.md`)

Grounded in the live **17-package flattened Bun/TypeScript workspace** (post Waves 1–4 monorepo consolidation) and aligned with the self-hosted Rust/GPUI roadmap (`docs/decisions/0009-auto-hebergement-rust-integral.md`).

---

## 1. Guiding Principles

- **100% Clean-Room Craft**: Every UI primitive, token, player state machine, and i18n string is authored natively for `dragonballfr.com` on `@aphrody/shenron-ui` (`@base-ui/react`), Tailwind CSS v4, and `next-intl` (`fr`, `en`, `ja`).
- **Single JS/TS Runtime**: Bun 1.4.5 pinned in `package.json#packageManager` and `deploy/environment.json`. Rust crates (engine, Koharu studio, MCP, `shenron-re`, deployd, edge, desktop GPUI) live in `aphrody-labs/wiki` (`../wiki`).
- **Database-First PostgreSQL**: Canonical corpus (882 episodes, 28 movies, 41 sagas, 60 games, 1,324 characters, 903 techniques, 40 locations, 33 transformations, 27 items, 28 official sources) lives in PostgreSQL via Drizzle ORM (`@aphrody/shenron-db`).
- **Zero Duplicate Workspace Layers**: After Waves 1–4, 16 obsolete micro-packages (`video`, `compression`, `hyperframes`, `remotion`, `images`, `crunchyroll`, `m3-theme`, `m3-ai`, `m3-tokens`, `m3-motion`, `m3-reader`, `kit`, `stores`, `decision`, `test-dom`, `next-host`) were absorbed into the core pillar packages or `scripts/`.

---

## 2. Core Workspace Pillars & Runtime Boundaries

### `@aphrody/shenron-db` (`packages/db`)

Canonical PostgreSQL schemas, drivers, VFS/RAG, and domain repositories:

- `@aphrody/shenron-db/postgres-js` (`server`): Connection pool for Next.js App Router Server Components (`apps/site`).
- `@aphrody/shenron-db/bun-sql` (`bun`): Native `Bun.SQL` driver for `apps/server`, ingestion scripts, and workers.
- `@aphrody/shenron-db/schema`, `./bot-schema`, `./full-schema` (`pure`): Complete Drizzle schema.
- `@aphrody/shenron-db/stores` (`server`/`bun`): Consolidated data stores (absorbed from former `packages/stores`).
- Domain repositories: `./repos/home`, `./repos/wiki`, `./repos/chronology`, `./repos/watch-progress`, `./repos/favorites`, `./repos/page-banners`, `./repos/site-theme`, `./repos/agent-keys`, `./repos/accounts`.

### `@aphrody/shenron-media` (`packages/media`)

Single media engine absorbing former `video`, `images`, `crunchyroll`, `compression`, `hyperframes`, and `remotion` packages:

- `./video/hls` (`bun`) & `./video/playback` (`react`, browser-safe `hls-browser.ts` wrapping `hls.js` 1.7.4): Adaptive HLS playback and player controls for `VideoStage120fps`.
- `./video/crunchyroll` & `./video/crunchyroll/api` (`server`, `node:crypto`): Official Crunchyroll catalogue resolver.
- `./episode-playback`, `./video-plan`, `./video-ladder`, `./crunchyroll-mapping` (`pure`): Playable source resolution, ABR ladders, and legal watch mapping.
- `./images/*` (`pure`/`bun`): Image variant resolution, `sharp` transforms, RGBA & ink-stroke utilities.
- `./hyperframes/*` (`pure`): Virtual frame streaming (`dragonball.ts`, `stream.ts`, `decoder.ts`).
- `./remotion/*` (`react`/`pure`): Timeline, waveform, and subtitle utilities.
- `./compression/*` (`bun`): Texture, mesh, and PAK optimization pipelines.
- `./r2-sync`, `./sha256`, `./ocr`, `./manga`: Content-addressed CDN/Garage sync and databook OCR helpers.

### `@aphrody/shenron-ui` (`packages/ui`)

Single UI layer wrapping `@base-ui/react` primitives and design tokens (absorbing former `m3-theme`, `m3-ai`, `m3-tokens`, `m3-motion`, `m3-reader`, `kit`):

- `./*` (`packages/ui/src/components/*.tsx`): Accessible Base UI primitives (`toast.tsx`, `dialog.tsx`, `tabs.tsx`, `card.tsx`, `button.tsx`, `select.tsx`, `switch.tsx`, `slider.tsx`, etc.).
- `./navigation/*` & `./layout/*`: `ShellTopBar`, `MobileNavFrame`, `AppShell`, `PageHero`, `PageShell`.
- `./public/*` & `./cinematic/*`: `CommandPalette`, `DragonRadarSearch`, `Chip`, `MangaCard`, `EmptyState`, `AnimeMomentCard`, `OfficialMediaCard`.
- `./reader/*`: `MangaReader`, `DatabookReader`, `use-focus-trap.ts`.
- `./m3/{theme,tokens,motion,ai}`: Material/dynamic color tokens, breakpoints, and motion curves.
- `./toriyama/*`, `./toriyama-svg/*`, `./scene3d/*`, `./studio/*`, `./koharu/*`: Measured Toriyama SVGs, WebGPU scenes, and Koharu manga studio surfaces.

### `@aphrody/shenron-config` & `@aphrody/shenron-pipeline`

- `@aphrody/shenron-config/public-urls` (`pure`): Single source of truth for `DEFAULT_PUBLIC_ORIGINS` (`dragonballfr.com`, `bot.dragonballfr.com`, `cdn.dragonballfr.com`), `canonicalDbzAssetUrl()`, `canonicalLegacyCdnAssetUrl()`, `assetMirrorUrl()`, and `steamLaunchUrl()`.
- `@aphrody/shenron-config/chronology`: Canonical era mapping and accent palette.
- `@aphrody/shenron-pipeline/re-wasm-web`: Browser WASM bridge for `shenron-re` CPK/archive inspection in `/games/xenoverse-2` and `/games/dragon-pixel`.

---

## 3. `apps/site` Route & Subdomain Architecture

| Screen                     | Route Path(s)                                                                                                                   | Subdomain                                   | Rendering Mode                         | Key Modules                                                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **S01 Discover Hub**       | `/`                                                                                                                             | `dragonballfr.com`                          | ISR / Server                           | `repos/home`, `HomeHero`, `Billboard`, `DbsBeerusSpotlight`, `HomeBeerusCarousel`, `ContinueWatchingRail`                         |
| **S02 Watch Stage**        | `/tv`, `/watch` (redirect), `/wiki/episodes/[id]/watch`                                                                         | `tv.dragonballfr.com`                       | `force-dynamic`                        | `TvWatchView`, `TvPlayer`, `tvSourcesForEpisode`, `@aphrody/shenron-media/video/hls`                                              |
| **S03 Series & Episodes**  | `/wiki/episodes`, `/wiki/episodes/series/[series]`, `/wiki/episodes/[id]`, `@modal/(.)[id]`                                     | `wiki.dragonballfr.com`                     | Static / ISR (`3600s`)                 | `episodeSlug`, `parseEpisodeSlugOrId`, `EpisodesCatalogue`, `EpisodeTimeline`, `VideoSourceSummary`, `OfficialEpisodeSourceLinks` |
| **S04 Movies Catalogue**   | `/wiki/movies`, `/wiki/movies/[slug]`, `@modal/(.)[slug]`                                                                       | `wiki.dragonballfr.com`                     | Static / ISR                           | `PosterCard`, `QuickLook`, canonical movie records                                                                                |
| **S05 Canon Timeline**     | `/wiki/timeline`, `/wiki/canon`, `/wiki/sagas`, `/wiki/arcs`                                                                    | `wiki.dragonballfr.com`                     | Static / ISR                           | `repos/chronology`, `AgeTimeline`, `ChronologyTimeline`, `HomeCanonArbitre`                                                       |
| **S06 Games & WASM Hub**   | `/games`, `/games/budokai-tenkaichi-3`, `/games/dragon-pixel/arena`, `/games/xenoverse-2`, `/wiki/games/*`                      | `games.dragonballfr.com`                    | Static / Client WebGPU                 | `Bt3Player` (`GECKO_WASM`), `DragonPixelArena` (`DRAGON_PIXEL_WASM`), `Xenoverse2Explorer` (`re-wasm-web`), `GamesExplorer`       |
| **S07 Wiki Encyclopaedia** | `/wiki/{characters,techniques,locations,transformations,items,databooks,sources}/*`                                             | `wiki.dragonballfr.com`                     | Static / ISR                           | `repos/wiki`, `CharacterPosterCard`, `TechniqueGrid`, `CosmologyAtlas`, `DatabookReader`                                          |
| **S08 OpenAPI 3.1 & API**  | `/api/openapi.json`, `/api/public/openapi.json`, `/api/agent/v1/openapi.json`, `/api/episodes/*`, `/api/episodes/[id]/timeline` | `dragonballfr.com` / `bot.dragonballfr.com` | `force-static` (spec) / Dynamic (data) | `packages/api/openapi/public.json`, `apps/site/src/app/api/openapi.json/route.ts`, `agent-openapi.ts`                             |

---

## 4. Design Token & Three-Mode Theme Pipeline

```text
replica/design/tokens.json (WCAG 2.2 AA/AAA gate: contrast.py — 15/15 pairs PASS)
  ├── replica/design/tokens.css          (--sr-* base editorial obsidian tokens)
  ├── replica/design/themes-3modes.css   (--tv-* 3-mode tokens: neutral | goku | beerus)
  └── apps/site/src/components/tv/TvWatchView.tsx (data-shenron-theme + localStorage["shenron:tv:theme"])
```

- **Fonts**: `Google Sans Flex`, `Noto Sans JP`, and `JetBrains Mono` are served from the verified site origin (`/fonts/`) with `Access-Control-Allow-Origin: *` and single-prefix preload guards in `layout.tsx` and `GameSurfaceLayout.tsx`.
- **i18n**: `next-intl` catalogues (`apps/site/messages/{fr,en,ja}.json` + domain splits) with `<link rel="alternate" hreflang="fr|en|ja">` on canonical episode and wiki routes.

---

## 5. Data & Media Flow

```text
PostgreSQL (canonical DB: 882 eps, 28 movies, 41 sagas, 60 games, 1,324 chars, 903 techs, 40 locs, 33 forms, 27 items, 28 sources)
  ├── apps/site (Next.js Server Components via @aphrody/shenron-db/postgres-js)
  ├── apps/server & scripts/ (Bun API & workers via @aphrody/shenron-db/bun-sql)
  ├── CDN Assets (cdn.dragonballfr.com <-> bot.dragonballfr.com failover via assetUrl() / assetMirrorUrl())
  ├── HLS Proxy (bot.dragonballfr.com/api/hls/<id>/master.m3u8?lang=vf|vostfr via hlsMasterUrl())
  └── Browser Watch Stage (TvWatchView -> TvPlayer -> hls.js 1.7.4 + recursive source failover + /api/episodes/<id>/timeline)
```

---

## 6. ADR 0009 Target Alignment (Rust / GPUI / Garage)

- Business logic, domain repositories (`@aphrody/shenron-db/repos/*`), OpenAPI 3.1 contracts (`/api/openapi.json`), and token definitions (`replica/design/tokens.json`) remain completely decoupled from Next.js internals.
- Migrating public web and desktop surfaces to the self-hosted Rust/GPUI workspace in `aphrody-labs/wiki` preserves identical screen contracts (`S01`–`S08`), URL slug contracts (`<id>-<slug>`), CDN namespaces, and 3-mode theme semantics without rewriting domain models.
