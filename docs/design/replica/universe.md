# Shenron — Dragon Ball Universe & Asset Contract (`replica/universe.md`)

Canonical domain inventory, visual ratio geometry, CDN origin routing, and 3-mode visual identity for `dragonballfr.com`. Every count, route, namespace, and WCAG ratio in this contract is grounded in the live PostgreSQL catalogue (`@aphrody/shenron-db`), public origin resolver (`packages/config/src/public-urls.ts`), asset helper (`apps/site/src/lib/assets.ts`), and theme tokens (`replica/design/tokens.json`, `replica/design/themes-3modes.css`).

---

## 1. Canonical Dragon Ball Database Inventory

Production corpus tracked in `@aphrody/shenron-db` (`packages/db/src/full-schema.ts`, `packages/db/src/repos/wiki.ts`, `packages/db/src/repos/chronology.ts`):

| Domain Entity                    | Canonical Count | Primary Route(s)                                                                         | Key Identifiers & Slug Contract                                                                                                                 |
| -------------------------------- | --------------: | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Episodes**                     |         **882** | `/wiki/episodes`, `/wiki/episodes/series/[series]`, `/wiki/episodes/[id]`, `/tv?ep=[id]` | Deterministic `<id>-<slug>` (`episodeSlug()` / `parseEpisodeSlugOrId()` in `apps/site/src/lib/episode-series-links.ts`), max 72-char ASCII slug |
| **Anime Series**                 |           **9** | `/wiki/episodes/series/[series]`, `/tv?series=[code]`                                    | `DB`, `DBZ`, `DBZ_KAI`, `DBZ_KAI_FINAL`, `DBGT`, `DBS`, `DBS_BEERUS`, `DB_DAIMA`, `SDBH`                                                        |
| **Movies, TV Specials & OVAs**   |          **28** | `/wiki/movies`, `/wiki/movies/[slug]`                                                    | Canonical ASCII slug, runtime, era badge, `@modal` quick-view                                                                                   |
| **Sagas & Narrative Arcs**       |          **41** | `/wiki/sagas`, `/wiki/arcs`, `/wiki/timeline`                                            | Chronological Age markers (`AgeTimeline`), canon/non-canon classification                                                                       |
| **Video Games**                  |          **60** | `/games`, `/wiki/games`, `/wiki/games/[slug]`                                            | Platform matrix, release year, Steam AppID (`steamLaunchUrl`), WASM/WebGPU playables                                                            |
| **Characters**                   |       **1,324** | `/wiki/characters`, `/wiki/characters/[slug]`                                            | Portrait + saga variant tabs + transformation trees + power-level ledger                                                                        |
| **Techniques**                   |         **903** | `/wiki/techniques`, `/wiki/techniques/[slug]`                                            | Technique families, ki classification, measured artwork panels                                                                                  |
| **Locations**                    |          **40** | `/wiki/locations`, `/wiki/locations/[slug]`                                              | Universe/realm cosmology (`CosmologyAtlas`), era coordinates                                                                                    |
| **Transformations**              |          **33** | `/wiki/transformations`, `/wiki/transformations/[slug]`                                  | Lineage trees (`TransformationTreesView`), aura/ki visual markers                                                                               |
| **Items & Artifacts**            |          **27** | `/wiki/items`, `/wiki/items/[slug]`                                                      | Dragon Balls, Potara, Senzu, capsules, scouters (`ItemsAtlas`)                                                                                  |
| **Official Sources & Databooks** |          **28** | `/wiki/sources`, `/wiki/databooks`, `/wiki/interviews`                                   | Verified primary prints, Japanese OCR transcriptions, official publications                                                                     |

### 1.1 The 9 Canonical Series Codes (`EPISODE_SERIES_LABELS`)

Defined in `apps/site/src/lib/episode-series-links.ts`:

| Series Code     | Display Label                      | Era Classification                  | Primary Visual Accent Role                          |
| --------------- | ---------------------------------- | ----------------------------------- | --------------------------------------------------- |
| `DB`            | Dragon Ball                        | Classic Origin (Ages 749–756)       | Warm Sunset Gold (`#EDC760`)                        |
| `DBZ`           | Dragon Ball Z                      | Z Core (Ages 761–784)               | Goku SSG Ember (`#FF7A1A`)                          |
| `DBZ_KAI`       | Dragon Ball Z Kai                  | Remastered Z (Saiyan–Cell)          | Editorial Gold (`#BEAF62`)                          |
| `DBZ_KAI_FINAL` | Dragon Ball Z Kai – Final Chapters | Remastered Majin Buu                | Editorial Gold (`#BEAF62`)                          |
| `DBGT`          | Dragon Ball GT                     | Alternate Continuity (Ages 789–790) | Sky Blue (`#7DB3F0`)                                |
| `DBS`           | Dragon Ball Super                  | God Realm (Ages 778–780)            | Beerus Cosmic Violet (`#C84BFF`)                    |
| `DBS_BEERUS`    | Dragon Ball Super: Beerus          | Feature & Spotlight Arc             | Antique Gold + Spatial Blue (`#EDC760` / `#38C6FF`) |
| `DB_DAIMA`      | Dragon Ball Daima                  | Demon Realm (Age 775)               | Warm Crimson Playback (`#E1002D`)                   |
| `SDBH`          | Super Dragon Ball Heroes           | Promotional Multiverse              | Spatial Cyan (`#38C6FF`)                            |

---

## 2. Asset Aspect Ratios & Geometry Contract

Every media surface MUST lock an explicit aspect ratio (`aspect-*` + `width`/`height` attributes) so Cumulative Layout Shift (CLS) remains `0.00` during hydration, streaming, and lazy decoding.

| Ratio    | Class / Dimensions                                    | Target Surfaces                                                                                                                              | Cropping & Focal Policy                                                                                                                                 | Formats & Delivery                                                                          |
| -------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **21:9** | `aspect-[21/9]` (`2520×1080` / `1680×720`)            | Discover Hero Billboard (`HeroShowcaseStage`), Series Detail Banners, Spotlight Drops (`DbsBeerusSpotlight`)                                 | `object-cover object-center` with dark editorial vignette gradient (`linear-gradient(180deg, transparent, #121317)`) for >= 7:1 text legibility         | AVIF / WebP primary, JPEG fallback; `priority` LCP preload on hero                          |
| **16:9** | `aspect-video` (`1920×1080` / `1280×720` / `640×360`) | Watch Stage (`VideoStage120fps`), Episode Cards (`EpisodeCard16x9`), Playlist Rail Thumbs, Official Stills, On-Demand Timeline Frames & GIFs | Strictly contained (`absolute inset-0`) for `<video>` and `<iframe>` — zero overflow; `object-cover` on stills, `object-contain` on letterboxed masters | HLS (`master.m3u8`), MP4, WebP stills, on-demand WebP/GIF via `/api/episodes/[id]/timeline` |
| **2:3**  | `aspect-[2/3]` (`800×1200` / `400×600`)               | Movie Posters (`PosterCard2x3`), Series Key Art, Game Box Art, Databook & Manga Volume Covers                                                | `object-cover object-top` to preserve character faces and title logos; subtle `1px` hairline border (`--sr-border`)                                     | WebP / AVIF; lazy-loaded below fold with `MediaSkeletons` ratio lock                        |
| **1:1**  | `aspect-square` (`512×512` / `256×256` / `128×128`)   | Character Portraits, Transformation Nodes, Item Icons, Discord Member Avatars, Staff Portraits                                               | `object-cover object-top` for human/character heads; `object-contain` with `8px` inner inset for transparent items/emblems                              | WebP / PNG; Discord snowflake fallback via `discordDefaultAvatarUrl()`                      |

---

## 3. CDN Paths, Origins & Media Failover Contract

Origin resolution is centralized in `packages/config/src/public-urls.ts` (`DEFAULT_PUBLIC_ORIGINS`) and normalized for client components by `apps/site/src/lib/assets.ts` (`assetUrl()`, `hlsMasterUrl()`).

### 3.1 Public Origins & Subdomain Topology

| Origin                           | Role                                                                        | Owner / Backing Service          |
| -------------------------------- | --------------------------------------------------------------------------- | -------------------------------- |
| `https://dragonballfr.com`       | Primary public portal (`S01`–`S08`)                                         | Next.js App Router (`apps/site`) |
| `https://tv.dragonballfr.com`    | Dedicated watch cinema subdomain (`S02`)                                    | Routed cleanly to `/tv`          |
| `https://wiki.dragonballfr.com`  | Encyclopaedia subdomain (`S03`–`S05`, `S07`)                                | Routed cleanly to `/wiki/*`      |
| `https://games.dragonballfr.com` | Playable WebGPU/WASM & games hub (`S06`)                                    | Routed cleanly to `/games/*`     |
| `https://cdn.dragonballfr.com`   | Content-addressed object CDN (images, stills, posters, databooks, WASM)     | Garage S3 origin + CDN cache     |
| `https://bot.dragonballfr.com`   | Bot API, IP-bound HLS proxy, profile canvas renderer, asset mirror fallback | Shenron API host (`apps/server`) |

### 3.2 Canonical CDN & API Media Namespaces

| Path Pattern                                            | Owner Host                                                  | Content & Caching Policy                                                                 |
| ------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `/assets/wiki/<entity>/<slug-or-hash>.webp`             | `cdn.dragonballfr.com` (UUID uploads on `dragonballfr.com`) | Canonical wiki artwork (characters, techniques, items, locations, movies)                |
| `/assets/ext/<hash>.<ext>`                              | `cdn.dragonballfr.com`                                      | Verified mirrored external press/official assets                                         |
| `/assets/dbz/<manifest-path>`                           | `cdn.dragonballfr.com`                                      | Legacy DBZ artwork remapped via `canonicalDbzAssetUrl()`                                 |
| `/episodes/<id>/<file>` & `/episodes/beerus-01/<file>`  | `cdn.dragonballfr.com`                                      | Episode posters, official stills gallery, VTT subtitle tracks, direct video files        |
| `/dragonball-super/<sha256>.(svg\|jpg\|webp)`           | `cdn.dragonballfr.com`                                      | Verified Dragon Ball Super: Beerus key art and logo marks (`official-beerus-artwork.ts`) |
| `/publications/<slug>/objects/<sha256>.png`             | `cdn.dragonballfr.com`                                      | Reviewed official publication scans and interview archives                               |
| `/adn/<sha256>.png`                                     | `cdn.dragonballfr.com`                                      | Content-addressed stills migrated from legacy workers (`canonicalLegacyCdnAssetUrl()`)   |
| `/cdn/shenron/games/<file>` & `/wasm/<module>.wasm`     | `cdn.dragonballfr.com` / `dragonballfr.com`                 | WebGPU/WASM game runtimes (Gecko BT3, Bevy Dragon Pixel, `shenron-re` CPK reader)        |
| `/api/hls/<id>/master.m3u8?lang=vf\|vostfr`             | `bot.dragonballfr.com`                                      | Adaptive HLS master playlist (`hlsMasterUrl()` — always bound to API host)               |
| `/api/episodes/<id>/timeline?kind=frame\|gif&index=<n>` | `dragonballfr.com`                                          | On-demand episode frame metadata, WebP frame extraction, and GIF generation              |
| `/api/public/profile/<discordId>/card.png?theme=<t>`    | `bot.dragonballfr.com`                                      | Dynamic PNG member profile card renderer                                                 |

### 3.3 Asset & Stream Failover Policy

1. **Image Mirror Failover**: `assetMirrorUrl()` swaps `cdn.dragonballfr.com` <-> `bot.dragonballfr.com` on image load error because both serve the identical `/assets/**` tree.
2. **Episode Stills Fallback**: When an episode lacks custom scene captures, `/wiki/episodes/[id]` falls back to verified official stills and the episode poster without empty placeholders.
3. **Recursive Player Source Failover**: `TvPlayer` tracks failed stream indices in `failedSourcesRef` and automatically advances to the next available source (direct -> HLS -> iframe -> official Crunchyroll link) before exposing a retry state.

---

## 4. Three-Mode Visual Identity (Neutre / Goku SSG / Beerus)

Synthesized from **DeepMind Genie 4** (obsidian editorial restraint, monochrome primary pills, generous `24px` bento geometry), **Dragon Ball Super: Beerus** (celestial antique gold `1px` hairlines, `45deg` diamond markers, persistent `50px` BCP 47 language rail), and **Bandai Namco Xenoverse 3** (asymmetric 50/50 showcases, glowing stage perimeter, sky-blue metadata labels).

Implemented via `data-shenron-theme="neutral" | "goku" | "beerus"` in `replica/design/themes-3modes.css` and `apps/site/src/components/tv/TvWatchView.tsx` (persisted in `localStorage` under `shenron:tv:theme`).

### 4.1 Semantic Token Matrix Across All 3 Modes

| Token (`--tv-*`)        | Neutre (`neutral` — default) | Goku SSG (`goku`)          | Beerus (`beerus`)          | Role                                          |
| ----------------------- | ---------------------------- | -------------------------- | -------------------------- | --------------------------------------------- |
| `--tv-bg`               | `#121317`                    | `#120906`                  | `#0B0714`                  | Primary canvas / watch theater backdrop       |
| `--tv-surface`          | `#18191D`                    | `#1C100B`                  | `#130D22`                  | Cards, panels, source bar, playlist rail      |
| `--tv-elevated`         | `#212226`                    | `#281710`                  | `#1D1533`                  | Inactive chips, buttons, elevated menus       |
| `--tv-border`           | `#2F3034`                    | `#4D2A1A`                  | `#36275C`                  | `1px` structural hairlines & dividers         |
| `--tv-text`             | `#F8F9FC`                    | `#FFF7ED`                  | `#F7F2FF`                  | Primary headings & body ink                   |
| `--tv-muted`            | `#B2BBC5`                    | `#D6B49B`                  | `#B8A8D9`                  | Secondary metadata, timestamps, captions      |
| `--tv-accent`           | `#EDC760`                    | `#FF7A1A`                  | `#C84BFF`                  | Active markers, focus highlights, aura core   |
| `--tv-accent-secondary` | `#7DB3F0`                    | `#FFD147`                  | `#38C6FF`                  | Secondary metadata labels & subtle highlights |
| `--tv-playback`         | `#E1002D`                    | `#FF2E4D`                  | `#C84BFF`                  | Scrub progress bar & active playback track    |
| `--tv-cta-bg`           | `#F8F9FC`                    | `#FFD147`                  | `#38C6FF`                  | Primary inverted action pill background       |
| `--tv-cta-text`         | `#121317`                    | `#120906`                  | `#0B0714`                  | Primary inverted action pill ink              |
| `--tv-aura`             | `rgba(237, 199, 96, 0.14)`   | `rgba(255, 122, 26, 0.24)` | `rgba(200, 75, 255, 0.24)` | Radial ambient cinema glow behind stage       |

### 4.2 Verified WCAG 2.2 Contrast Ratios

All ratios below were computed with `.agents/skills/replica-design/contrast.py`:

| Pair                        |        Neutre        |     Goku SSG      |      Beerus       | Threshold    |
| --------------------------- | :------------------: | :---------------: | :---------------: | ------------ |
| `text` on `bg`              |  **17.63:1** (AAA)   | **18.53:1** (AAA) | **18.11:1** (AAA) | >= 7.0:1 AAA |
| `text` on `surface`         |  **16.68:1** (AAA)   | **17.53:1** (AAA) | **17.23:1** (AAA) | >= 7.0:1 AAA |
| `muted` on `bg`             |   **9.55:1** (AAA)   | **10.18:1** (AAA) | **9.14:1** (AAA)  | >= 7.0:1 AAA |
| `accent` on `bg`            |  **11.44:1** (AAA)   | **7.54:1** (AAA)  |  **5.60:1** (AA)  | >= 4.5:1 AA  |
| `secondary` on `bg`         |   **8.47:1** (AAA)   | **13.55:1** (AAA) | **10.14:1** (AAA) | >= 7.0:1 AAA |
| `cta-text` on `cta-bg`      |  **17.63:1** (AAA)   | **13.55:1** (AAA) | **10.14:1** (AAA) | >= 7.0:1 AAA |
| `on-playback` on `playback` |   **4.95:1** (AA)    |         —         |         —         | >= 4.5:1 AA  |
| `border-input` on `bg`      | **3.94:1** (PASS ui) |         —         |         —         | >= 3.0:1 UI  |

### 4.3 Typography & Surface Discipline

- **Latin Display & UI**: `"Google Sans Flex", Inter, system-ui, -apple-system, sans-serif` (served from verified site origin `/fonts/` with `Access-Control-Allow-Origin: *`, zero external font 404/CORS).
- **Japanese & Databook Kana/Kanji**: `"Noto Sans JP", "M PLUS 1", sans-serif` for episode original titles, databook scans, and `ja` locale routes.
- **Technical & Tabular Data**: `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace` (`font-variant-numeric: tabular-nums`) for timecodes, frame indices, episode numbers, power levels, and OpenAPI docs.
- **Zero-Slop Rules**: No eyebrow kicker labels above headings, no floating source bars over video/iframes, no double headers on `/tv`, no raw emoji in chrome, and mandatory `prefers-reduced-motion: reduce` static fallbacks on every aura/Ken Burns animation.
