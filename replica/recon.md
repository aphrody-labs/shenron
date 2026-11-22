# Shenron Multimedia Portal — Clean-Room Recon Map

> Clean-room product specification for Shenron's multimedia portal (`dragonballfr.com`), synthesizing Discover-style catalogue browsing, YouTube-style watch stage + playlist ergonomics, and anime episode player flows. Zero copied assets, code, or copy; 100% backed by Shenron's canonical database (`@aphrody/shenron-db`) and media pipeline (`@aphrody/shenron-media`, `@aphrody/shenron-video`).

## 1. Screen Inventory

| ID | Screen | Target Route(s) | Primary Purpose | Current `apps/site` Route |
| --- | --- | --- | --- | --- |
| **S01** | **Discover Hub** | `/` | Editorial hero billboard, Continue Watching rail, series/era carousels, spotlight drops, quick search entry | `apps/site/src/app/page.tsx` |
| **S02** | **Watch Stage & Playlist** | `/tv`, `/watch` (redirect), `/wiki/episodes/[id]/watch` | 16:9 HLS/direct player stage, ambient lighting, keyboard shortcuts, audio/subtitle/source switcher, up-next playlist rail, watch-progress sync | `apps/site/src/app/tv/page.tsx`, `apps/site/src/app/wiki/episodes/[id]/watch/page.tsx` |
| **S03** | **Series Detail & Episode Grid** | `/wiki/episodes`, `/wiki/episodes/series/[series]`, `/wiki/episodes/[id]` | Series billboard, era accent, source coverage summary, full static episode grid with modal preview (`@modal`), episode detail + scenes | `apps/site/src/app/wiki/episodes/` |
| **S04** | **Movies Catalogue** | `/wiki/movies`, `/wiki/movies/[slug]` | Filterable film/OVA/special catalogue with modal quick-view (`@modal`), runtime/era metadata, watch/source links | `apps/site/src/app/wiki/movies/` |
| **S05** | **Canon Timeline** | `/wiki/timeline`, `/wiki/canon`, `/wiki/sagas`, `/wiki/arcs` | Chronological Dragon Ball universe timeline, canon/non-canon classification, saga and arc drill-downs | `apps/site/src/app/wiki/timeline/page.tsx`, `apps/site/src/app/wiki/canon/page.tsx` |
| **S06** | **Games Hub** | `/games`, `/wiki/games`, `/wiki/games/[slug]` | Interactive games hub and Dragon Ball video game encyclopaedia (platforms, release years, DBXV2/asset links) | `apps/site/src/app/games/page.tsx`, `apps/site/src/app/wiki/games/` |

## 2. Core User Flows

1. **Discover -> Watch (S01 -> S02)**
   - User lands on S01 Discover Hub, clicks a featured billboard CTA or a Continue Watching card.
   - Navigates directly to `/tv?ep=<id>` or `/wiki/episodes/<id>/watch`.
   - Player initializes HLS/direct stream via `@aphrody/shenron-video/hls`, restores last timestamp from `watch_progress`, and loads surrounding episodes into the playlist rail.
2. **Series Browse -> Preview -> Watch (S01 -> S03 -> S02)**
   - User selects a series (DB, DBZ, GT, Kai, Super, Daima) on S01 or `/wiki/episodes`.
   - S03 renders the static series billboard and complete episode grid (`revalidate = 3600`).
   - Clicking a card opens the `@modal` quick preview or full episode sheet; clicking Watch launches S02.
   - If an episode has zero playable sources (`tvSourcesForEpisode(ep).length === 0`), S02 redirects cleanly to `/wiki/episodes/[id]`.
3. **Movies Browse -> Detail (S01 -> S04)**
   - User opens `/wiki/movies`, filters by era/category, previews in `@modal`, or opens `/wiki/movies/[slug]` for full cast, synopsis, and official links.
4. **Chronology Exploration (S01 -> S05 -> S03/S04)**
   - User inspects `/wiki/timeline` or `/wiki/canon`, toggles canon layers, and jumps from a saga/arc node directly to corresponding episodes (S03) or films (S04).
5. **Games Discovery (S01 -> S06)**
   - User browses `/games` or `/wiki/games`, filters by era/platform, and opens `/wiki/games/[slug]` for release metadata and media.
6. **Watchlist & Favorites Persistence (All Screens)**
   - Authenticated user bookmarks episodes, series, or movies via `@aphrody/shenron-db/repos/favorites` and tracks playback via `@aphrody/shenron-db/repos/watch-progress`, surfaced on `/watchlist` and `/favorites`.

## 3. UI States Matrix

Every screen (S01-S06) MUST explicitly implement all five states:

| State | Expected Clean-Room Behavior |
| --- | --- |
| **Empty** | Structured empty panel with contextual i18n message (no raw "0 results" text) and primary recovery action (reset filters, browse all series, or return to Discover). |
| **Loading** | Route-level `loading.tsx` skeletons matching card aspect ratios (16:9 episode thumbs, 2:3 movie/game posters, 16:9 player stage) with zero layout shift. |
| **Filled** | Full hydrated catalogue/stage with lazy-loaded CDN artwork (`assetUrl`), keyboard navigation, JSON-LD structured data, and i18n labels. |
| **Error** | Route-level `error.tsx` boundary + `SectionUnavailable` fallback when the editorial database is unreachable or a stream source fails, offering retry and fallback to the episode wiki sheet. |
| **Mobile** | Single-column responsive stack (< 768px): full-bleed 16:9 player pinned above collapsible playlist drawer on S02; 2-column compact card grids on S03/S04/S06; horizontal scroll snap rails on S01/S05; >= 44px touch targets. |
