# Shenron Multimedia Portal — Clean-Room Recon Map (`replica/recon.md`)

> Clean-room product specification for `dragonballfr.com` (`tv.`, `wiki.`, `games.`), synthesizing **YouTube Watch**, **Crunchyroll Discover**, **Dragon Ball Super: Beerus**, **Bandai Namco Xenoverse 3**, and **DeepMind Genie 4** into one coherent Dragon Ball portal backed by `@aphrody/shenron-db`, `@aphrody/shenron-media`, and `@aphrody/shenron-ui`. Zero copied code, assets, or prose.

---

## 1. Visual & Interaction Reference Synthesis

| Reference Product | Adopted Pattern in Shenron | Clean-Room Adaptation |
| --- | --- | --- |
| **DeepMind Genie 4** | Obsidian dark editorial hierarchy (`#121317` / `#18191D`), monochrome inverted primary pills (`#F8F9FC` / `#121317`), `24px` bento panels, double-ring keyboard focus, zero eyebrow kickers | Default `Neutre` theme across Discover, Wiki, and Watch metadata (`tokens.json`) |
| **Dragon Ball Super: Beerus** | Celestial antique gold `1px` hairlines (`#BEAF62` / `#EDC760`), `45deg` diamond active markers, persistent `50px` BCP 47 language rail | `LanguageRail`, `DbsBeerusSpotlight`, `Beerus` violet/spatial-blue watch theme |
| **Bandai Namco Xenoverse 3** | Alternating 50/50 asymmetric feature showcases, subtle gold stage perimeter, sky-blue metadata labels, interactive tab-stage switcher | `SplitShowcaseRow`, `HomeBeerusFeature`, Games & DBXV2 showcase |
| **YouTube Watch** | `16:9` theater cinema stage, ambient radial aura, guarded keyboard shortcuts (`k/j/l/m/c/t/f`), right-hand filterable playlist rail with autoplay switch | `VideoStage120fps`, `SourceFailoverBar`, `SubtitleTrackMenu`, `EpisodePlaylistRail` |
| **Crunchyroll Discover** | `21:9` hero billboards, `2:3` poster grids, `16:9` episode grids, Continue Watching progress bars, quick-look `@modal` previews, official legal watch routing | `HeroShowcaseStage`, `PosterCard2x3`, `EpisodeCard16x9`, `OfficialEpisodeSourceLinks` |
| **VoirAnime (`voiranime.cx`)** | 1-click latest episode pills on feed cards, `Premier EP` / `Dernier EP` CTAs, `TOUS`/`VOSTFR`/`VF` filter tabs, structured metadata table, `Change Order` (`⇅`) episode sort, in-place host `<select>` + episode `<select>` + Prev/Next controls | Full recon in [`replica/recon-voiranime.md`](./recon-voiranime.md) & [`replica/features.csv`](./features.csv); merged cleanly into `tv.dragonballfr.com` & `wiki.dragonballfr.com` without duplicate `-vf` series splitting |

---

## 2. Screen Inventory (S01–S08)

| ID | Screen | Public Route(s) & Subdomain | Primary Purpose | Live `apps/site` Entry |
| --- | --- | --- | --- | --- |
| **S01** | **Discover Hub** | `/` (`dragonballfr.com`) | `21:9` hero billboard, Continue Watching rail, 9-series carousels, DBS Beerus spotlight, 50/50 showcases, Cmd+K search | `apps/site/src/app/page.tsx` |
| **S02** | **Watch Stage & Playlist** | `/tv`, `/tv?ep=<id>&series=<code>`, `/watch`, `/wiki/episodes/[id]/watch` (`tv.dragonballfr.com`) | `16:9` HLS/direct/iframe stage, 3-mode theme switcher, recursive source failover bar, CC menu, filterable playlist rail, autoplay countdown | `apps/site/src/app/tv/page.tsx`, `apps/site/src/app/wiki/episodes/[id]/watch/page.tsx` |
| **S03** | **Series Detail & Episode Grid** | `/wiki/episodes`, `/wiki/episodes/series/[series]`, `/wiki/episodes/[id]` (`wiki.dragonballfr.com`) | Static series billboard (ISR 3600s), 882-episode grid across 9 series, `@modal` preview, `<id>-<slug>` SEO detail page, official stills fallback, on-demand frame timeline & GIF studio | `apps/site/src/app/wiki/episodes/` |
| **S04** | **Movies & OVAs Catalogue** | `/wiki/movies`, `/wiki/movies/[slug]` | 28 films/specials/OVAs in `2:3` poster grid with era filtering, `@modal` quick-look, cast/runtime/watch sheet | `apps/site/src/app/wiki/movies/` |
| **S05** | **Canon Timeline & Sagas** | `/wiki/timeline`, `/wiki/canon`, `/wiki/sagas`, `/wiki/arcs` | 41 chronological sagas with localized Age labels (`AgeTimeline`), canon/non-canon arbiter, deep links to S03/S04 | `apps/site/src/app/wiki/timeline/page.tsx`, `apps/site/src/app/wiki/canon/page.tsx` |
| **S06** | **Games & WebGPU/WASM Hub** | `/games`, `/games/budokai-tenkaichi-3`, `/games/dragon-pixel/arena`, `/games/xenoverse-2`, `/wiki/games/*` (`games.dragonballfr.com`) | 60-game encyclopaedia + in-browser Gecko BT3 WASM, Bevy/WebGPU Dragon Pixel 3D arena, Xenoverse 2 CPK explorer, DB 2048 & Canon game | `apps/site/src/app/games/page.tsx`, `apps/site/src/app/wiki/games/` |
| **S07** | **Wiki Entity Encyclopaedia** | `/wiki/characters/*`, `/wiki/techniques/*`, `/wiki/locations/*`, `/wiki/transformations/*`, `/wiki/items/*`, `/wiki/databooks/*`, `/wiki/sources/*` | Full canonical reference: 1,324 characters, 903 techniques, 40 locations, 33 transformations, 27 items, 28 official sources, databook OCR reader | `apps/site/src/app/wiki/` |
| **S08** | **OpenAPI 3.1 & Agent Surface** | `/api/openapi.json`, `/api/public/openapi.json`, `/api/agent/v1/openapi.json`, `/api/episodes/*`, `/api/episodes/[id]/timeline` | Machine-readable OpenAPI 3.1 contracts, paginated episodes & timeline frame/GIF endpoints, CORS headers, agent contribution schema | `apps/site/src/app/api/openapi.json/route.ts` |

---

## 3. Core User Flows

1. **Discover -> Watch Cinema (S01 -> S02)**
   - User opens `/` (`S01`), triggers Hero CTA, DBS Beerus spotlight, or Continue Watching card.
   - Navigates to `/tv?ep=<id>` or `/wiki/episodes/<id>-<slug>/watch`.
   - `TvPlayer` initializes HLS (`hls.js` 1.7.4) or direct stream, restores resume timestamp, loads WebVTT subtitles, applies persisted `Neutre`/`Goku SSG`/`Beerus` theme (`shenron:tv:theme`), and populates `EpisodePlaylistRail` with surrounding series episodes.
2. **Automatic Stream Failover (S02)**
   - If the active stream fails to load or errors mid-init, `TvPlayer` records the failed index in `failedSourcesRef` and recursively steps to the next viable source in `SourceFailoverBar` without breaking layout or trapping the user.
   - If an episode has zero playable sources (`tvSourcesForEpisode(ep).length === 0`), `/wiki/episodes/[id]/watch` redirects cleanly to `/wiki/episodes/<id>-<slug>`.
3. **Series Browse -> Slug Detail -> Frame/GIF Studio (S01 -> S03 -> S02)**
   - User picks one of the 9 series (`DB` through `SDBH`), browses the static grid, previews via `@modal/(.)[id]`, or opens `/wiki/episodes/<id>-<slug>` (canonical URL with `hreflang` alternates and JSON-LD).
   - User inspects verified official stills or scrubs `EpisodeTimeline` (`/api/episodes/[id]/timeline`) to preview WebP frames and export a custom GIF.
4. **Chronology & Canon Exploration (S01 -> S05 -> S03/S04/S07)**
   - User navigates `/wiki/timeline` or `/wiki/canon`, switches canon layers, inspects localized era milestones across 41 sagas, and drills directly into linked episodes, movies, or characters.
5. **Playable WebGPU/WASM Games & CPK Exploration (S01 -> S06)**
   - User launches `/games/budokai-tenkaichi-3` (Gecko WASM + WebGPU check), `/games/dragon-pixel/arena` (Bevy WebGPU 3D), or `/games/xenoverse-2` (`@aphrody/shenron-pipeline/re-wasm-web` CPK/3D viewer), or browses the 60-game wiki catalogue.
6. **Global Search, Watchlist & Multi-Locale Navigation (All Screens)**
   - User hits `Cmd+K` / `Ctrl+K` (`SearchCommandPalette`) to jump to any of the 3,300+ indexed Dragon Ball entities, switches locale (`fr`/`en`/`ja`) via `LanguageRail`, and saves favorites/watchlist via `@aphrody/shenron-db/repos/favorites`.

---

## 4. Five-State UI Matrix (Mandatory on S01–S08)

| State | Expected Clean-Room Contract |
| --- | --- |
| **Empty** | Structured `EmptyState` panel with localized i18n copy (zero raw `"0 results"` strings) and a clear primary recovery action (clear filter, switch series, or return to Discover). |
| **Loading** | Route-level `loading.tsx` skeletons locking exact aspect ratios (`21:9` hero, `16:9` stage/episode cards, `2:3` posters, `1:1` portraits) so CLS stays `0.00`. |
| **Filled** | Fully hydrated view with `assetUrl()` CDN delivery, `assetMirrorUrl()` error fallback, JSON-LD metadata, `hreflang` alternates, and WCAG AA/AAA verified contrast across all 3 theme modes. |
| **Error** | Route-level `error.tsx` + `SectionUnavailable` fallback when PostgreSQL is unreachable, WebGPU adapter is absent (`gpuMissing`), or all stream sources fail — always offering retry plus a safe fallback link. |
| **Mobile** | Single-column layout `< 768px`: full-width `16:9` player pinned above `SourceFailoverBar` and collapsible `EpisodePlaylistRail` on S02; 2-column compact grids on S03/S04/S06/S07; horizontal snap rails on S01/S05; compact language bar; touch targets `>= 44×44px`. |
