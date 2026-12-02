# Shenron Production Component Specifications (`replica/design/components.md`)

Complete engineering and accessibility specification for all **16 production components** of `dragonballfr.com`. Synthesized clean-room from **DeepMind Genie 4** (editorial obsidian hierarchy, monochrome pills, `24px` bento panels, double-ring focus), **Dragon Ball Super: Beerus** (celestial antique gold `#BEAF62`/`#EDC760` hairlines, `45deg` diamond markers, `50px` language rail), **Bandai Namco Xenoverse 3** (50/50 asymmetric showcases, gold video perimeter), **YouTube Watch** (theater cinema, scrubber, playlist rail), and **Crunchyroll Discover** (catalogue rails, `2:3` poster grids, quick-look modals).

Every file path below maps to a live module in `apps/site` or `packages/ui`.

---

## Component Directory Index

| #   | Component              | Primary Screens         | Live Code Path(s)                                                                                                                                                    |
| --- | ---------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `GlobalHeader`         | S01–S08                 | `apps/site/src/components/SiteShell.tsx`, `SiteShellClient.tsx`, `packages/ui/src/navigation/ShellTopBar.tsx`                                                        |
| 2   | `LanguageRail`         | S01–S08                 | `apps/site/src/components/LanguageSwitcher.tsx`, `apps/site/src/i18n/request.ts`                                                                                     |
| 3   | `ThemeSwitcher`        | S02, S03, S07           | `apps/site/src/components/tv/TvWatchView.tsx`, `apps/site/src/components/episodes/EpisodeThemeSwitcher.tsx`, `replica/design/themes-3modes.css`                      |
| 4   | `CategoryChipStrip`    | S01, S02, S03, S04, S06 | `apps/site/src/components/tv/TvWatchView.tsx`, `apps/site/src/components/wiki/WikiCategoryNav.tsx`, `packages/ui/src/public/Chip.tsx`                                |
| 5   | `HeroShowcaseStage`    | S01, S03, S06           | `apps/site/src/components/home/HomeHero.tsx`, `apps/site/src/components/stream/Billboard.tsx`, `apps/site/src/components/streaming/StreamingHero.tsx`                |
| 6   | `VideoStage120fps`     | S02, S03                | `apps/site/src/components/tv/TvPlayer.tsx`, `apps/site/src/components/episodes/VideoPlayer.tsx`, `apps/site/src/components/episodes/HyperFramesPlayer.tsx`           |
| 7   | `SourceFailoverBar`    | S02, S03                | `apps/site/src/components/tv/TvPlayer.tsx`, `apps/site/src/components/episodes/VideoLecteurs.tsx`, `apps/site/src/lib/tv-sources.ts`                                 |
| 8   | `SubtitleTrackMenu`    | S02, S03                | `apps/site/src/components/tv/TvPlayer.tsx`, `apps/site/src/components/episodes/VideoTrackControls.tsx`, `apps/site/src/components/episodes/use-video-text-tracks.ts` |
| 9   | `EpisodePlaylistRail`  | S02                     | `apps/site/src/components/tv/TvWatchView.tsx`, `apps/site/src/components/stream/StreamRail.tsx`                                                                      |
| 10  | `PosterCard2x3`        | S01, S03, S04, S06, S07 | `apps/site/src/components/stream/PosterCard.tsx`, `apps/site/src/components/wiki/CharacterPosterCard.tsx`, `packages/ui/src/public/MangaCard.tsx`                    |
| 11  | `EpisodeCard16x9`      | S01, S02, S03           | `apps/site/src/components/stream/EpisodeCard.tsx`, `apps/site/src/components/episodes/EpisodesCatalogue.tsx`, `packages/ui/src/cinematic/AnimeMomentCard.tsx`        |
| 12  | `SplitShowcaseRow`     | S01, S05, S06           | `apps/site/src/components/home/HomeBeerusFeature.tsx`, `apps/site/src/components/home/HomeSection.tsx`, `apps/site/src/components/home/DbsBeerusSpotlight.tsx`       |
| 13  | `RelatedBentoPanel`    | S02, S03, S04, S07      | `apps/site/src/components/wiki/WikiSectionLinks.tsx`, `apps/site/src/components/wiki/WikiRelatedCharacters.tsx`, `packages/ui/src/components/card.tsx`               |
| 14  | `TimelineChronoTrack`  | S03, S05                | `apps/site/src/components/wiki/AgeTimeline.tsx`, `apps/site/src/components/wiki/ChronologyTimeline.tsx`, `apps/site/src/components/episodes/EpisodeTimeline.tsx`     |
| 15  | `SearchCommandPalette` | S01–S08                 | `apps/site/src/components/CommandPalette.tsx`, `apps/site/src/components/CommandMenu.tsx`, `packages/ui/src/public/CommandPalette.tsx`, `DragonRadarSearch.tsx`      |
| 16  | `StatusToast`          | S01–S08                 | `packages/ui/src/components/toast.tsx`                                                                                                                               |

---

## 1. `GlobalHeader`

- **Purpose**: Single persistent top navigation chrome across all public subdomains (`dragonballfr.com`, `tv.`, `wiki.`, `games.`). Never stacked with a secondary duplicate header (purged on `/tv` in `e89f46d5`).
- **Variants**:
  - `portal` (default on S01, S03–S08): brand wordmark, primary domain links (Découvrir, TV, Wiki, Films, Chronologie, Jeux), instant search trigger, `NavAuth` Discord session badge.
  - `cinema` (compact `56px` height on S02 `/tv`): minimal transparent-to-obsidian bar that stays out of the 16:9 stage's vertical budget.
  - `mobile` (`< 768px`): brand mark + search trigger + drawer button (`MobileNavFrame.tsx`).
- **States**: `default`, `scrolled` (`backdrop-filter: blur(12px)` + `1px` `--sr-border` bottom hairline), `menu-open` (mobile drawer focus-trapped), `auth-loading`, `authenticated`, `unauthenticated`.
- **Tokens**: height `64px` (`56px` cinema), bg `rgba(18, 19, 23, 0.88)` (`--sr-bg`), border-bottom `1px solid var(--sr-border)`, text `--sr-text`, active underline `--sr-accent`, z-index `40`, motion `--sr-motion-fast`.
- **Keyboard & ARIA**: `<header role="banner">` + `<nav aria-label="...">`; skip-to-content link first in tab order; `aria-current="page"` on active route; `Esc` closes mobile drawer and restores trigger focus; min touch target `44×44px`.
- **Files**: `apps/site/src/components/SiteShell.tsx`, `apps/site/src/components/SiteShellClient.tsx`, `apps/site/src/components/NavAuth.tsx`, `packages/ui/src/navigation/ShellTopBar.tsx`, `packages/ui/src/navigation/MobileNavFrame.tsx`.

---

## 2. `LanguageRail`

- **Purpose**: Persistent BCP 47 locale selector inspired by _Dragon Ball Super: Beerus_ (`fr`, `en`, `ja`) backed by `next-intl` catalogues and `<link rel="alternate" hreflang="...">`.
- **Variants**:
  - `rail` (desktop): `50px` fixed vertical left rail with upright 2-letter codes (`FR` / `EN` / `JA`) and a `45deg` rotated `6px` gold diamond active indicator.
  - `compact` (mobile & inline header): horizontal segmented pill bar inside the header or mobile drawer.
- **States**: `active` (`--sr-accent` `#EDC760` + `45deg` diamond marker), `inactive` (`--sr-text-muted` `#B2BBC5`), `hover` (`--sr-text` `#F8F9FC`), `focus-visible` (`--sr-focus-ring`), `switching` (`aria-busy="true"`).
- **Tokens**: width `50px` (rail), bg `--sr-bg` (`#121317`), border-right `1px solid rgba(190, 175, 98, 0.30)` (`--sr-accent-gold`), font `--sr-font-mono` `12px/16px 600`.
- **Keyboard & ARIA**: `<nav aria-label="Langue">`; real `<a>` or `<button>` elements with `lang` and `hreflang` (`fr`, `en`, `ja`) attributes; `aria-current="true"` on active locale; Tab + Enter/Space navigation.
- **Files**: `apps/site/src/components/LanguageSwitcher.tsx`, `apps/site/src/i18n/request.ts`, `apps/site/messages/{fr,en,ja}.json`.

---

## 3. `ThemeSwitcher`

- **Purpose**: 3-mode visual identity selector switching the watch theater and editorial surfaces between **Neutre** (`neutral`), **Goku SSG** (`goku`), and **Beerus** (`beerus`).
- **Variants**:
  - `pill-group` (S02 `/tv` watch bar): 3 compact pills with live color dot (`#F8F9FC`, `#FF7A1A`, `#C84BFF`) and localized label.
  - `episode-palette` (S03 `/wiki/episodes/[id]`): contextual era/episode theme selector (`EpisodeThemeSwitcher.tsx`).
- **States**: `active` (filled `--tv-cta-bg` / `--tv-cta-text` or highlighted `--tv-accent` ring), `inactive` (`--tv-elevated` bg + `--tv-muted` ink), `hover`, `focus-visible` (`--sr-focus-ring`), `persisted` (`localStorage["shenron:tv:theme"]`).
- **Tokens**: container `--tv-surface`, border `1px solid var(--tv-border)`, radius `--sr-radius-pill`, dot `8×8px`, transition `--sr-motion-base` `--sr-ease`.
- **Keyboard & ARIA**: `role="radiogroup"` with `aria-label` ("Thème visuel"); each mode is `role="radio"` with `aria-checked="true|false"`; Left/Right arrow keys cycle modes; writes `data-shenron-theme` on container without layout shift.
- **Files**: `apps/site/src/components/tv/TvWatchView.tsx`, `apps/site/src/components/episodes/EpisodeThemeSwitcher.tsx`, `replica/design/themes-3modes.css`.

---

## 4. `CategoryChipStrip`

- **Purpose**: Single-row horizontally scrollable filter strip for switching series (`DB`, `DBZ`, `DBZ_KAI`, `DBZ_KAI_FINAL`, `DBGT`, `DBS`, `DBS_BEERUS`, `DB_DAIMA`, `SDBH`), catalogue categories, or era slices.
- **Variants**:
  - `series-tabs` (S02 `/tv?series=<code>`): links to first playable episode of each series with optional episode count badge.
  - `filter-chips` (S01, S03, S04, S06): toggles or route links for wiki categories, canon layers, and game platforms.
- **States**: `active` (`#F8F9FC` bg / `#121317` ink in neutral, `--tv-cta-bg` / `--tv-cta-text` in themed modes), `inactive` (`--tv-elevated` / `--tv-text`), `hover` (+6% surface overlay), `focus-visible` (`--sr-focus-ring`), `overflow-scroll` (edge fade mask + scroll snap).
- **Tokens**: height `36px`, padding `0 14px`, gap `8px`, radius `--sr-radius-sm` (`8px`), font `12px/16px 600` (`xs`).
- **Keyboard & ARIA**: `<nav aria-label="...">` (when links) or `role="tablist"` (when client filter); `aria-current="page"` or `aria-selected="true"` on active chip; horizontal wheel & keyboard scroll support; touch target expanded to `40px` vertical hit area.
- **Files**: `apps/site/src/components/tv/TvWatchView.tsx`, `apps/site/src/components/wiki/WikiCategoryNav.tsx`, `apps/site/src/components/catalog/CatalogControls.tsx`, `packages/ui/src/public/Chip.tsx`.

---

## 5. `HeroShowcaseStage`

- **Purpose**: Full-bleed `21:9` editorial hero stage for Discover Hub (S01), Series Detail billboards (S03), and Games Hub lead showcase (S06). Zero eyebrow kickers above `<h1>`.
- **Variants**:
  - `discover-billboard` (S01): rotating or featured episode/drop backdrop, `2:3` crisp key poster inset on desktop right, title `<h1>` (`display` 54px/58px), concise 2-line synopsis, monochrome primary watch pill + secondary wiki pill.
  - `series-billboard` (S03): era-tinted radial glow, series title, episode count & source coverage badge, direct Watch Ep. 1 and Timeline CTAs.
  - `beerus-carousel` (S01): multi-slide official _DBS: Beerus_ showcase with `1px` antique gold frame and `45deg` diamond slide indicators.
- **States**: `loading` (21:9 shimmer skeleton with zero CLS), `hydrated`, `paused` (on hover/focus or `prefers-reduced-motion: reduce`), `image-fallback` (`assetMirrorUrl()` retry -> gradient fallback).
- **Tokens**: aspect `21:9` (desktop) / `16:9` (mobile), radius `--sr-radius-lg` (`24px`), shadow `--sr-shadow-stage`, perimeter `1px solid rgba(237, 199, 96, 0.28)`, primary CTA `--sr-cta-primary` / `--sr-on-cta-primary`.
- **Keyboard & ARIA**: `<section aria-roledescription="carousel">` (when multi-slide) with previous/next controls and pause toggle; single `<h1>` per page; decorative backdrop `alt=""` with `aria-hidden="true"`; CTA contrast >= 10:1.
- **Files**: `apps/site/src/components/home/HomeHero.tsx`, `apps/site/src/components/home/HomeBeerusCarousel.tsx`, `apps/site/src/components/stream/Billboard.tsx`, `apps/site/src/components/streaming/StreamingHero.tsx`, `packages/ui/src/layout/PageHero.tsx`.

---

## 6. `VideoStage120fps`

- **Purpose**: Primary `16:9` high-frame-rate video stage supporting adaptive HLS (`hls.js` 1.7.4 via `@aphrody/shenron-media/video/hls`), direct MP4/WebM streams, strictly contained fallback `<iframe>` embeds, ambient lighting canvas, and theater/fullscreen modes.
- **Variants**:
  - `standard`: `16:9` rounded `16px` (`--sr-radius-md`) inside the primary watch column with `--sr-shadow-stage` and subtle gold hover edge (`--sr-shadow-gold-edge`).
  - `theater`: full viewport width up to `82vh` height (`isTheater = true`), pushing `EpisodePlaylistRail` cleanly beneath the stage.
  - `hyperframes`: frame-accurate Remotion/HyperFrames inspection view (`HyperFramesPlayer.tsx`) for episode analysis.
- **States**: `idle/poster`, `buffering` (spinner overlay, non-blocking controls), `playing`, `paused`, `scrubbing` (hover timecode tooltip + live ratio preview), `failover` (auto-advancing dead source), `error` (all sources exhausted -> retry + wiki fallback CTA), `ended` (triggers `onEnded` -> autoplay countdown), `fullscreen`.
- **Tokens**: stage bg `#000000`, scrub active `--tv-playback` (`#E1002D` / `#FF2E4D` / `#C84BFF`), buffered track `rgba(248, 249, 252, 0.28)`, ambient aura `--tv-aura`, radius `--sr-radius-md` (`16px` standard, `0px` fullscreen), motion `--sr-motion-fast`.
- **Keyboard & ARIA**:
  - Guarded by `isPlayerShortcut()` (ignores inputs, textareas, selects, `contentEditable`, and button Space/Enter activation).
  - Shortcuts: `Space`/`k` play/pause, `j`/`ArrowLeft` seek -10s/-5s, `l`/`ArrowRight` seek +10s/+5s, `m` mute, `c` toggle captions, `t` theater mode, `f` fullscreen, `0`–`9` seek percentage, `Shift+N`/`Shift+P` next/prev episode.
  - Scrubber uses `role="slider"` with `aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext`.
  - Center action feedback announced via `aria-live="polite"`.
  - Strict iframe containment: `position: absolute; inset: 0; width: 100%; height: 100%;` — never overflows container.
- **Files**: `apps/site/src/components/tv/TvPlayer.tsx`, `apps/site/src/components/episodes/VideoPlayer.tsx`, `apps/site/src/components/episodes/HyperFramesPlayer.tsx`, `apps/site/src/components/episodes/use-video-source.ts`, `packages/media/src/video/hls.ts`, `packages/media/src/video/playback.ts`.

---

## 7. `SourceFailoverBar`

- **Purpose**: Dedicated horizontal stream-source switcher bar positioned strictly **below** `VideoStage120fps` (never floating over the video frame or iframe). Displays language-deduped labels (VF / VOSTFR / Direct / HLS / Crunchyroll) and reflects automatic recursive failover status.
- **Variants**:
  - `watch-bar` (S02 `/tv`): inline pill list with quality badge (`1080p`, `HLS`, `Officiel`) and active state indicator.
  - `wiki-sources` (S03 `/wiki/episodes/[id]`): full source coverage summary (`VideoSourceSummary`) paired with `OfficialEpisodeSourceLinks`.
- **States**: `active` (`--tv-cta-bg` / `--tv-cta-text` high-contrast pill), `available` (`--tv-elevated` / `--tv-text`), `failed` (muted ink + line-through + non-blocking retry option), `external-crunchyroll` (distinct outbound icon), `hover`, `focus-visible` (`--sr-focus-ring`).
- **Tokens**: container `--tv-surface`, border `1px solid var(--tv-border)`, radius `--sr-radius-md` (`16px`), padding `12px 16px`, gap `8px`, pill radius `--sr-radius-pill`.
- **Keyboard & ARIA**: `role="group"` with localized `aria-label` ("Sources de lecture"); each source is a `<button type="button" aria-pressed="true|false">` (or `<a target="_blank" rel="noopener noreferrer">` for official Crunchyroll watch pages); status changes announced via polite live region when automatic failover switches source.
- **Files**: `apps/site/src/components/tv/TvPlayer.tsx`, `apps/site/src/components/episodes/VideoLecteurs.tsx`, `apps/site/src/components/episodes/VideoSourceSummary.tsx`, `apps/site/src/components/episodes/OfficialEpisodeSourceLinks.tsx`, `apps/site/src/lib/tv-sources.ts`.

---

## 8. `SubtitleTrackMenu`

- **Purpose**: In-player popover menu for selecting WebVTT caption/subtitle tracks (`fr`, `en`, `ja`, or `Off`) and adjusting playback speed (`0.5x`–`2x`) without leaving `VideoStage120fps`.
- **Variants**:
  - `captions-popover` (S02 `TvPlayer`): anchored above the `CC` control button inside the player control bar.
  - `track-bar` (S03 `VideoTrackControls`): standalone audio/subtitle selector strip for wiki embedded players.
- **States**: `closed`, `open`, `track-active` (gold checkmark + `--sr-accent`), `track-off`, `empty` (hidden or disabled with tooltip when `subtitles.length === 0`), `focus-visible`.
- **Tokens**: panel bg `rgba(18, 19, 23, 0.96)`, border `1px solid var(--sr-border)`, radius `--sr-radius-sm` (`8px`), shadow `--sr-shadow-stage`, item height `36px`, font `14px/20px 500`.
- **Keyboard & ARIA**: Trigger button has `aria-haspopup="menu"`, `aria-expanded`, `aria-controls`; menu uses `role="menu"` with `role="menuitemradio"` and `aria-checked`; `ArrowUp`/`ArrowDown` navigate items; `Esc` or outside click closes menu and returns focus to trigger; shortcut `c` toggles last active track.
- **Files**: `apps/site/src/components/tv/TvPlayer.tsx`, `apps/site/src/components/episodes/VideoTrackControls.tsx`, `apps/site/src/components/episodes/use-video-text-tracks.ts`.

---

## 9. `EpisodePlaylistRail`

- **Purpose**: Right-hand scrollable playlist column on S02 `/tv` (or full-width collapsible list below stage in theater/mobile layouts) featuring instant accent-insensitive episode filtering (`filterTvEpisodes`), persisted `Autoplay suivant` toggle (`shenron:tv:autoplay`), and live next-episode countdown.
- **Variants**:
  - `desktop-sidebar` (`>= 1024px`, standard mode): `380px`–`400px` sticky column aligned with `VideoStage120fps` height.
  - `theater-drawer` (theater mode & `< 1024px` mobile): stacked below metadata bar with compact 1-column/2-column scroll list.
- **States**: `filled`, `filtered-empty` (contextual i18n message + clear filter button), `item-active` (highlighted left accent bar `--tv-accent` + "En lecture" badge), `autoplay-on`, `autoplay-off`, `countdown-active` (5s cancelable overlay bar before routing to next episode).
- **Tokens**: bg `--tv-surface`, border `1px solid var(--tv-border)`, radius `--sr-radius-md` (`16px`), item thumb `16:9` `120×68px` (`radius-sm`), tabular episode numbers (`--sr-font-mono`).
- **Keyboard & ARIA**: `<aside aria-label="...">`; filter input has explicit `<label>`/`aria-label` (excluded from player shortcuts via `isPlayerShortcut`); autoplay switch uses `role="switch"` + `aria-checked`; active episode link carries `aria-current="page"`.
- **Files**: `apps/site/src/components/tv/TvWatchView.tsx`, `apps/site/src/components/stream/StreamRail.tsx`, `apps/site/src/components/continue-watching/ContinueWatchingRail.tsx`.

---

## 10. `PosterCard2x3`

- **Purpose**: Vertical `2:3` editorial catalogue card for Movies (S04), Series Key Art (S01/S03), Games (S06), Characters (S07), and Databooks.
- **Variants**:
  - `catalogue-grid`: clean `2:3` poster frame, optional top-right era/year badge, 2-line clamped title + single metadata line below.
  - `character-poster`: `2:3` framed portrait with transformation count indicator and saga badge (`CharacterPosterCard.tsx`).
  - `quick-look-trigger`: links to intercepted `@modal/(.)[slug]` route on S04 while preserving full SSR URL for middle-click/SEO.
- **States**: `default`, `hover` (subtle `translateY(-2px)` + `--sr-shadow-gold-edge` hairline glow; zero jarring scale jitter), `focus-visible` (`--sr-focus-ring`), `loading` (`aspect-[2/3]` skeleton), `image-error` (canonical `assetMirrorUrl()` fallback -> typographic series monolith).
- **Tokens**: aspect `2:3`, radius `--sr-radius-md` (`16px` outer / `12px` inner), bg `--sr-surface`, border `1px solid var(--sr-border)`, title `16px/22px 600`, meta `12px/16px 500` `--sr-text-muted`.
- **Keyboard & ARIA**: Single full-card `<Link>` anchor (never nested interactive elements); meaningful `alt` text on poster; `aria-label` combines title + year/series when metadata is abbreviated.
- **Files**: `apps/site/src/components/stream/PosterCard.tsx`, `apps/site/src/components/wiki/CharacterPosterCard.tsx`, `apps/site/src/components/stream/QuickLook.tsx`, `packages/ui/src/public/MangaCard.tsx`.

---

## 11. `EpisodeCard16x9`

- **Purpose**: Horizontal `16:9` episode card used on S01 Discover rails, S01 Continue Watching, and S03 Series Episode Grids (scaling statically up to 1,000 episodes per series).
- **Variants**:
  - `grid-card` (S03): `16:9` thumbnail, episode number badge (`EP. 001` tabular mono), air date, playable source indicator, canonical link to `/wiki/episodes/<id>-<slug>`.
  - `resume-card` (S01 Continue Watching): overlays a `3px` `--tv-playback` progress bar along the bottom edge of the thumbnail + remaining timecode.
  - `moment-card` (`AnimeMomentCard.tsx`): high-contrast cinematic scene still with timestamp pill.
- **States**: `default`, `hover` (subtle play chevron reveal + `--sr-accent` border tint), `watched` (completed check indicator), `in-progress` (bottom progress bar `0–100%`), `no-stream` (routes cleanly to wiki episode sheet without broken play badge), `loading` (`aspect-video` skeleton), `focus-visible`.
- **Tokens**: aspect `16:9`, radius `--sr-radius-md` (`16px`), bg `--sr-surface`, progress bar `3px` `--sr-accent-playback` (`#E1002D`), duration badge `rgba(18, 19, 23, 0.85)` + `--sr-text` tabular mono.
- **Keyboard & ARIA**: Semantic `<article>` with primary `<Link href="/wiki/episodes/...">`; progress bar exposes `role="progressbar"` with `aria-valuenow` when in-progress; supports `@modal/(.)[id]` quick preview.
- **Files**: `apps/site/src/components/stream/EpisodeCard.tsx`, `apps/site/src/components/episodes/EpisodesCatalogue.tsx`, `apps/site/src/components/continue-watching/ContinueWatchingRail.tsx`, `packages/ui/src/cinematic/AnimeMomentCard.tsx`.

---

## 12. `SplitShowcaseRow`

- **Purpose**: Alternating 50/50 asymmetric editorial band inspired by _Bandai Namco Xenoverse 3_ and _DeepMind Genie 4_ for spotlighting arcs (_DBS: Beerus_), canon milestones, and flagship games (Budokai Tenkaichi 3, Dragon Pixel, Xenoverse 2).
- **Variants**:
  - `media-left` / `media-right`: `1fr 1fr` desktop grid (`>= 1024px`), stacking media-first on mobile (`< 1024px`).
  - `interactive-tabs`: paired with clickable feature/episode selector tabs that cross-fade the adjacent `16:9` visual stage.
- **States**: `default`, `hover` (gold edge glow on media container), `reduced-motion` (disables Ken Burns / reveal slide via `@media (prefers-reduced-motion: reduce)`).
- **Tokens**: max-width `1440px`, gap `48px` desktop / `24px` mobile, top divider `1px solid rgba(190, 175, 98, 0.25)` (`--sr-accent-gold`), body measure `65ch`, media radius `--sr-radius-lg` (`24px`), heading `2xl` (`42px/46px 700`), zero eyebrow kickers.
- **Keyboard & ARIA**: Semantic `<section aria-labelledby="...">` with `<h2>` heading; explicit `16:9` media wrapper (`CLS 0`); interactive selector tabs follow WAI-ARIA Tabs pattern (`role="tablist"`, arrow-key navigation).
- **Files**: `apps/site/src/components/home/HomeBeerusFeature.tsx`, `apps/site/src/components/home/DbsBeerusSpotlight.tsx`, `apps/site/src/components/home/HomeSection.tsx`, `apps/site/src/components/home/HomeGames.tsx`.

---

## 13. `RelatedBentoPanel`

- **Purpose**: Elevated `24px`-rounded obsidian bento container inspired by _DeepMind Genie 4_ grouping cross-linked wiki entities (related episodes, characters, techniques, official sources, and previous/next episode navigation cards).
- **Variants**:
  - `two-column-list`: asymmetric 2-column hairline-divided directory list with tabular metadata on the right.
  - `nav-pair`: previous/next episode cards (`NavCard` on `/wiki/episodes/[id]`) linked to canonical `<id>-<slug>` URLs.
  - `entity-grid`: compact 2–4 column bento tiles for cast, staff, and databook citations.
- **States**: `default`, `hover` (item text shifts `--sr-text-muted` -> `--sr-text` + subtle right arrow nudge), `focus-visible` (`--sr-focus-ring`), `empty` (omits section cleanly or renders contextual `EmptyState`).
- **Tokens**: bg `--sr-surface` (`#18191D`), border `1px solid var(--sr-border)`, internal divider `1px solid rgba(230, 234, 240, 0.06)`, radius `--sr-radius-lg` (`24px`), padding `24px` (`16px` mobile).
- **Keyboard & ARIA**: Semantic `<section>` + heading + `<ul>/<li>` list; full-row link hit targets (`min-height: 44px`); tabular dates/IDs use `font-variant-numeric: tabular-nums`.
- **Files**: `apps/site/src/components/wiki/WikiSectionLinks.tsx`, `apps/site/src/components/wiki/WikiRelatedCharacters.tsx`, `apps/site/src/app/wiki/episodes/[id]/page.tsx`, `packages/ui/src/components/card.tsx`.

---

## 14. `TimelineChronoTrack`

- **Purpose**: Dual-purpose chronological track powering (a) the Dragon Ball Universe Age & Saga timeline (`/wiki/timeline`, `/wiki/canon`) with localized French/English/Japanese era labels, and (b) the on-demand virtual episode frame timeline & GIF generator (`/api/episodes/[id]/timeline`).
- **Variants**:
  - `universe-chrono` (`AgeTimeline.tsx`, `ChronologyTimeline.tsx`): horizontal/vertical rail of 41 sagas across Dragon Ball Ages with canon vs. non-canon layer toggles and deep links to S03 episodes and S04 movies.
  - `episode-frame-studio` (`EpisodeTimeline.tsx`): virtual frame scrubber over `frameCount` at source `fps` without eager decoding, live WebP frame preview, step selector (`1s`/`5s`/`10s`), and on-demand GIF export (`duration`, `fps`, `width`).
- **States**: `loading` (metadata fetch skeleton), `ready`, `scrubbing`, `gif-encoding` (`aria-busy="true"` + abort controller on unmount/episode change), `unavailable` (clean fallback when episode lacks decodable media), `canon-filtered`.
- **Tokens**: track line `2px` `--sr-accent-gold`, node markers `45deg` diamond (`8×8px`) active `--sr-accent`, era pill badges `--sr-surface-high`, timecodes `--sr-font-mono` `MM:SS.mmm` (`tabular-nums`).
- **Keyboard & ARIA**: Range/frame scrubber uses `role="slider"` + `ArrowLeft`/`ArrowRight` step controls + `PageUp`/`PageDown` coarse jump; canon layer filter uses `aria-pressed` toggle buttons; GIF download link appears with descriptive `download` filename once ready.
- **Files**: `apps/site/src/components/wiki/AgeTimeline.tsx`, `apps/site/src/components/wiki/ChronologyTimeline.tsx`, `apps/site/src/components/wiki/ChronologieTabs.tsx`, `apps/site/src/components/episodes/EpisodeTimeline.tsx`, `apps/site/src/components/media/encodeGif.ts`.

---

## 15. `SearchCommandPalette`

- **Purpose**: Instant modal command & entity search (`Ctrl+K` / `Cmd+K` / `/`) querying across all 882 episodes, 28 movies, 41 sagas, 60 games, 1,324 characters, 903 techniques, 40 locations, 33 transformations, and 27 items, plus Dragon Radar quick-jumps.
- **Variants**:
  - `global-palette` (`CommandPalette.tsx`): centered `640px` modal dialog with categorized result groups, entity type badges, and instant keyboard execution.
  - `dragon-radar` (`DragonRadarSearch.tsx` in `packages/ui`): inline search input with debounced live suggestions and `/wiki/search` full-page handoff.
- **States**: `closed`, `open-empty` (recent searches & top quick destinations), `searching` (debounced live indicator), `results`, `no-results` (structured i18n recovery panel with browse links), `error`.
- **Tokens**: overlay `rgba(0, 0, 0, 0.72)` with `backdrop-filter: blur(8px)`, dialog bg `--sr-surface` (`#18191D`), border `1px solid var(--sr-border)`, radius `--sr-radius-lg` (`24px`), active option `--sr-surface-high` + left `--sr-accent` bar, shadow `--sr-shadow-stage`.
- **Keyboard & ARIA**: Global `Cmd+K` / `Ctrl+K` opener; `role="dialog" aria-modal="true"`; input uses `role="combobox"` with `aria-expanded`, `aria-controls`, `aria-activedescendant`; results list uses `role="listbox"` / `role="option"`; `ArrowUp`/`ArrowDown` move selection, `Enter` navigates, `Esc` closes and restores focus; focus trapped inside dialog (`use-focus-trap.ts`).
- **Files**: `apps/site/src/components/CommandPalette.tsx`, `apps/site/src/components/CommandMenu.tsx`, `packages/ui/src/public/CommandPalette.tsx`, `packages/ui/src/public/DragonRadarSearch.tsx`, `packages/ui/src/reader/use-focus-trap.ts`.

---

## 16. `StatusToast`

- **Purpose**: Non-blocking transient notification system built on `@base-ui/react/toast` for copy-link confirmations, watchlist/favorite toggles, source failover notices, GIF export completion, and recoverable network errors.
- **Variants** (grounded in `packages/ui/src/components/toast.tsx`):
  - `shenron` (default dark editorial toast: `#0E0E14` bg, high-contrast ink)
  - `planche` (light/editorial surface-aware popover toast)
  - `scouter` (mono telemetry toast for HUD/game surfaces)
  - `warning` (amber `#140E06` / `#FDE68A` for degraded failover or quota warnings)
  - `danger` (crimson `#160608` / `#FECACA` for failed mutations or stream exhaustion)
- **States**: `entering`, `visible`, `hover-paused` (pauses auto-dismiss timer while pointer or focus is inside), `dismissing`, `closed`.
- **Tokens**: viewport `fixed bottom-4 right-4 z-50 max-w-sm`, gap `8px`, radius `--sr-radius-sm` (`8px`), close button min `36×36px` (`40×40px` touch), motion `--sr-motion-base` `--sr-ease`.
- **Keyboard & ARIA**: Powered by `ToastPrimitive.Provider`, `ToastPrimitive.Viewport`, and `ToastPrimitive.Root` (`@base-ui/react/toast`); status toasts announce politely (`role="status"`), danger toasts announce assertively (`role="alert"`); explicit localized `closeLabel` on dismiss button; `Esc` dismisses focused toast without stealing page focus.
- **Files**: `packages/ui/src/components/toast.tsx`, `packages/ui/src/components/surface.tsx`.
