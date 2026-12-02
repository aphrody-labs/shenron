# Shenron Multimedia Portal — Clean-Room Build Log (`replica/build-log.md`)

Chronological record of clean-room specification, design system verification, monorepo consolidation, and production feature delivery across `dragonballfr.com`.

---

## 2026-11-23 (Cutover AAA) — Full Parity (100% Must-Haves) + Subdomain Watch/Discover/Wiki + Social PG + Redis 8

- **Scope**: Completed all 6 Chantiers of the Master Plan (`apps/server`, `@aphrody/shenron-db`, `@aphrody/shenron-pipeline`, Plugin Shenron 1.4.5, and 4-repo alignment).
- **Deliverables Delivered**:
  - **TV Discover & Fast-Feed (`tv.dragonballfr.com/`)**: `21:9` Hero Carousel, `TOUS / VOSTFR / VF` live language tabs, `VF` ribbon badges on cards & posters, 1-click latest episode pills (`EP 07`, `EP 06` + air date) on series cards, _Reprendre la lecture_ rail synced with PostgreSQL + `localStorage` (CLS 0.00 skeleton), and _Prochainement_ release shelf.
  - **YouTube Watch Cinema + VoirAnime Quickbar (`tv.dragonballfr.com/watch/:slug` & `/films/:slug`)**: `#sr-host-select` (in-place switching), `#sr-ep-select`, `VOSTFR / VF / VO` toggle, `← Précédent / Suivant →`, seekbar hover frame preview (`#sr-seek-preview`), recursive failover with R2 presigned fallback (`X-Shenron-Stream-Provider` + CORS `*`), interactive 1–5 star ratings (`#sr-ratings-panel`) and community discussions (`#sr-comments-panel`) backed by PostgreSQL (`site_ratings`, `ContentComment`, `ContentReaction`).
  - **Series & Wiki Surfaces (`wiki.dragonballfr.com`)**: Complete metadata table (Native, Romaji, Type, Status, Studio, Years, Episodes, Era, Versions), _Bande-annonce_ button, `Premier EP` / `Dernier EP`, instant `#sr-ep-sort-btn` ascending/descending reorder, A–Z directory + numbered pagination on `/episodes` & `/personnages`, `/sources` live coverage directory, dynamic `url_redirects`, and multi-criteria + RAG corpus `/search` + `Ctrl+K`.
  - **Verification**: `bun test apps/server`, `bun test packages/db packages/pipeline packages/dbxv2`, `impeccable detect` (0 violations), `parity.py` (`replica/parity.md`).

---

## 2026-11-23 — Complete AAA Universe, 16-Component & 45-Feature Pack

- **Scope**: Upgraded `replica/` from an initial token/recon draft into the full Shenron Design System, Universe Asset Contract, and Feature/Architecture Pack.
- **Deliverables Added & Upgraded**:
  - Created `replica/universe.md`: grounded canonical PostgreSQL inventory (882 episodes across 9 series `DB`–`SDBH`, 28 movies, 41 sagas, 60 games, 1,324 characters, 903 techniques, 40 locations, 33 transformations, 27 items, 28 official sources), strict `21:9` / `16:9` / `2:3` / `1:1` CLS-zero aspect-ratio contracts, `cdn.dragonballfr.com` <-> `bot.dragonballfr.com` mirror & HLS path specs, and verified WCAG 2.2 contrast tables for all 3 theme modes (`Neutre`, `Goku SSG`, `Beerus`).
  - Upgraded `replica/design/components.md`: full production specs for all 16 components (`GlobalHeader`, `LanguageRail`, `ThemeSwitcher`, `CategoryChipStrip`, `HeroShowcaseStage`, `VideoStage120fps`, `SourceFailoverBar`, `SubtitleTrackMenu`, `EpisodePlaylistRail`, `PosterCard2x3`, `EpisodeCard16x9`, `SplitShowcaseRow`, `RelatedBentoPanel`, `TimelineChronoTrack`, `SearchCommandPalette`, `StatusToast`) including variants, states, tokens, keyboard/ARIA contracts, and verified live file paths in `apps/site` & `packages/ui`.
  - Upgraded `replica/features.csv`: expanded from 28 to **45 prioritized features** (`F01`–`F45`) spanning YouTube Watch, Crunchyroll Discover, DBS Beerus, Xenoverse 3 Showcase, DeepMind Genie 4 Editorial, 3-mode themes, recursive player failover, SEO `<id>-<slug>` URLs, OpenAPI 3.1, BCP 47 i18n, timeline/GIF studio, and WebGPU/WASM games (40 `yes`, 4 `partial`, 1 `no`).
  - Upgraded `replica/recon.md` (screens `S01`–`S08`, reference synthesis matrix, subdomain topology, 6 user flows, 5-state UI matrix) and `replica/architecture.md` (updated to the flattened 17-package workspace where `video`/`images`/`crunchyroll`/`hyperframes`/`remotion`/`compression` live in `@aphrody/shenron-media` and `m3-*`/`kit` live in `@aphrody/shenron-ui`).
- **Verification**:
  - Ran `.agents/skills/replica-design/contrast.py replica/design/tokens.json`: **15 pairs, 0 failing AA** (12 AAA, 2 AA, 1 UI PASS).
  - Verified Goku SSG and Beerus palettes with the same WCAG 2.2 luminance calculator: all primary text, muted, accent, secondary, and CTA pairs pass AA/AAA (`5.60:1` to `18.53:1`).

---

## 2026-11-22 (Late) — 3-Mode Themes, OpenAPI 3.1, Recursive Failover & SEO Slugs

- **`6c89de14`**: Shipped 3-mode theme architecture (`Neutre`, `Goku SSG` red/orange/gold, `Beerus` violet/spatial-blue) in `replica/design/themes-3modes.css` and `apps/site/src/components/tv/TvWatchView.tsx` with `localStorage["shenron:tv:theme"]` persistence.
- **`f4559fbb`**: Synthesized WCAG-verified Celestial Editorial design tokens (`replica/design/tokens.json`, `tokens.css`) combining DeepMind Genie 4, DBS Beerus, and Xenoverse 3.
- **`8f7ef54e`**: Exposed live public OpenAPI 3.1 spec at `/api/openapi.json` (`apps/site/src/app/api/openapi.json/route.ts` + tests), added automatic recursive dead-source failover in `TvPlayer.tsx`, and updated `NavCard` links to canonical episode slugs.
- **`598b044c`**: Added deterministic ASCII SEO episode slugs (`<id>-<slug>` via `episodeSlug()` / `parseEpisodeSlugOrId()`), `hreflang` i18n alternates, official stills gallery fallback, and removed eyebrow kickers on episode pages.
- **`48ec3c4b` & `5116e9da` & `73c8426a`**: Fixed verified-origin font preloading (`Google Sans Flex` with `ACAO *`, eliminating CDN 404/CORS) and localized French era labels in `AgeTimeline.tsx`.

---

## 2026-11-22 (Mid) — Monorepo Consolidation & `/tv` Cinema Rebuild

- **`668a3032`, `1bcbff80`, `36a2f843`, `79fa7bff`**: Completed Waves 1–4 monorepo flattening down to 17 clean workspace packages (0 errors in `check-workspace-packages.ts`, 0 typecheck errors across all 17 packages).
- **`e89f46d5` & `486a18b8` & `5c1fd5b5`**: Rebuilt `/tv` in clean YouTube Dark Cinema craft — purged duplicate header and floating source overlay, locked `<iframe>` inside `aspect-video`, deduped VF/VOSTFR labels in `tv-sources.ts`, added real `ep.subtitles` CC menu, `?series=<code>` switching, persisted `Autoplay suivant` toggle, and accent-insensitive playlist filter.
- **`262af4be` & `c733e4dd`**: Added clean subdomain routing for `wiki.dragonballfr.com` alongside `tv.`, `games.`, and `admin.`.

---

## 2026-11-22 (Initial) — First Clean-Room Recon & Architecture Draft

- Audited `apps/site/src/app/` routes and workspace package exports, creating initial `recon.md`, `architecture.md`, and 28-row `features.csv`.

---

## Active Next Build Priorities (Remaining `partial` / `no` Items)

1. **`F09` & `F13` (`must`, `partial`)**: Complete end-to-end watch-progress server heartbeat verification in `TvPlayer` (`S02`) and cross-device Continue Watching rail hydration on `S01`.
2. **`F45` (`must`, `partial`)**: Finish final mobile drawer (`< 768px`) and empty-state visual sweep across `S01`–`S07`.
3. **`F21` (`should`, `partial`)**: Ship the fixed `50px` desktop vertical `LanguageRail` variant alongside the compact mobile `LanguageSwitcher`.
4. **`F10` (`could`, `no`)**: Wire skip-intro / skip-outro chapter markers from episode scene timestamps in `@aphrody/shenron-db`.
