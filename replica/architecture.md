# Shenron Multimedia Portal — Clean-Room Architecture

## 1. Guiding Principles

- **100% Clean-Room**: All UI components, layout tokens, playback controls, and copy are authored natively for Shenron (`dragonballfr.com`) using `@aphrody/shenron-ui` (`@base-ui/react`), Tailwind CSS v4, and i18n catalogues.
- **Single Runtime & Toolchain**: Bun 1.4.5 (`bun test <package>`, `just ci`). Heavy Rust builds live in `aphrody-labs/wiki` (`../wiki`).
- **Database-First**: PostgreSQL is the source of truth via Drizzle ORM (`@aphrody/shenron-db`), with `postgres-js` for Next.js server rendering and `Bun.SQL` (`@aphrody/shenron-db/bun-sql`) for Bun scripts, workers, and API services.

## 2. Workspace Packages & Boundaries

### `@aphrody/shenron-db` (`packages/db`)
Shared PostgreSQL layer, Drizzle schemas, and domain repositories:
- `@aphrody/shenron-db/bun-sql`: Native `Bun.SQL` driver for Bun API services, ingestion scripts, and background workers (`runtime: "bun"`).
- `@aphrody/shenron-db/postgres-js`: `postgres-js` connection pool for Next.js App Router server components (`runtime: "server"`).
- `@aphrody/shenron-db/schema` & `./full-schema`: Canonical tables for episodes, series, movies, sagas, arcs, games, chronology, favorites, and watch progress.
- Domain repositories:
  - `@aphrody/shenron-db/repos/home`: Discover Hub (S01) rails and featured slots.
  - `@aphrody/shenron-db/repos/watch-progress`: Per-user playback timestamps and resume state for S01/S02.
  - `@aphrody/shenron-db/repos/favorites`: User watchlist and favorites persistence.
  - `@aphrody/shenron-db/repos/chronology`: Canon Timeline (S05) ordering and era mapping.
  - `@aphrody/shenron-db/repos/page-banners`: Series and section hero banners.
  - `@aphrody/shenron-db/repos/wiki`: Canonical wiki entities (episodes, movies, games, sagas).

### `@aphrody/shenron-media` (`packages/media`)
Pure TypeScript media planning, playback resolution, and asset pipeline (`runtime: "pure"`):
- `@aphrody/shenron-media/episode-playback`: Resolves playable episode sources, audio tracks, and subtitle manifests.
- `@aphrody/shenron-media/video-plan` & `./video-ladder`: ABR transcoding ladders and HLS packaging plans.
- `@aphrody/shenron-media/crunchyroll-mapping`: Canonical mapping between Shenron episode IDs and official external watch URLs.
- `@aphrody/shenron-media/r2-sync` & `./sha256`: Content-addressed object sync to CDN/Garage storage.
- `@aphrody/shenron-media/video-download`, `./hyperframes-stream`, `./remotion-engine`: Offline/studio media utilities.

### `@aphrody/shenron-video` (`packages/video`)
Browser HLS playback and official provider clients:
- `@aphrody/shenron-video/hls` (`runtime: "react"`): `hls.js` 1.7.4 wrapper for adaptive HLS streaming in S02.
- `@aphrody/shenron-video/playback` (`runtime: "react"`): Player state machine, quality selection, keyboard shortcuts, and ambient lighting hooks.
- `@aphrody/shenron-video/crunchyroll` & `./crunchyroll/api` (`runtime: "server"`): Server-side official Crunchyroll catalogue resolver.

## 3. `apps/site` Route Architecture

| Screen | App Router Path | Rendering Mode | Key Data & Components |
| --- | --- | --- | --- |
| **S01 Discover Hub** | `apps/site/src/app/page.tsx` | ISR / Server | `repos/home`, `repos/watch-progress`, `Billboard`, `DbsBeerusSpotlight` |
| **S02 Watch Stage** | `apps/site/src/app/tv/page.tsx` | `force-dynamic` | `dbUniverse.episode`, `tvSourcesForEpisode`, `TvWatchView`, `@aphrody/shenron-video/hls` |
| **S02 Watch Alias** | `apps/site/src/app/watch/page.tsx` | Redirect -> `/tv` | Permanent entry alias |
| **S02 Episode Watch** | `apps/site/src/app/wiki/episodes/[id]/watch/page.tsx` | `force-dynamic` | `dbUniverse.episodeNav`, `TvWatchView`, fallback redirect to `/wiki/episodes/[id]` |
| **S03 Series & Episodes** | `apps/site/src/app/wiki/episodes/(index)/page.tsx`, `series/[series]/page.tsx`, `[id]/page.tsx`, `@modal/(.)[id]` | Static / ISR (`revalidate = 3600`) | `getEpisodesCached`, `EpisodeSeriesGrid`, `VideoSourceSummary`, `OfficialEpisodeSourceLinks` |
| **S04 Movies Catalogue** | `apps/site/src/app/wiki/movies/(index)/page.tsx`, `[slug]/page.tsx`, `@modal/(.)[slug]` | Static / ISR | Canonical movie records, `@modal` quick preview, `loading.tsx`, `error.tsx` |
| **S05 Canon Timeline** | `apps/site/src/app/wiki/timeline/page.tsx`, `wiki/canon/page.tsx`, `wiki/sagas/(index)/page.tsx` | Static / ISR | `repos/chronology`, `@aphrody/shenron-config/chronology` (`eraOf`, `ERA_ACCENT`) |
| **S06 Games Hub** | `apps/site/src/app/games/page.tsx`, `wiki/games/(index)/page.tsx`, `wiki/games/[slug]/page.tsx` | Static / ISR | Canonical game catalogue, platform/era filters, `loading.tsx`, `error.tsx` |

## 4. Data Flow

```text
PostgreSQL (canonical DB)
  ├── Next.js Server Components (apps/site) via @aphrody/shenron-db/postgres-js
  ├── Bun API & Ingestion Workers (apps/server, scripts/) via @aphrody/shenron-db/bun-sql
  └── Playback & Source Resolution via @aphrody/shenron-media/episode-playback
        └── Browser Player (S02 TvWatchView) via @aphrody/shenron-video/hls + /playback
```

## 5. Future Target Alignment (ADR 0009)

- Keep all data access behind `@aphrody/shenron-db` repositories so migrating from Next.js (`apps/site`) to the self-hosted Rust/GPUI surfaces (`aphrody-labs/wiki`) preserves the exact screen contracts (S01-S06) and database schemas without rewriting business logic.
