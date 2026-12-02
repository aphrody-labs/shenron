# Recon map: VoirAnime (`voiranime.cx`) — Web

Scope: Public anime catalogue, series detail, episode list, dual-language (`VOSTFR`/`VF`) search/filtering, and multi-mirror watch player (`https://voiranime.cx/anime/dragon-ball-super-beerus` and top-level discovery routes).
For: Shenron (`tv.dragonballfr.com` & `wiki.dragonballfr.com`) clean-room feature synthesis alongside YouTube Watch and Crunchyroll Discover.
Date: 2026-11-23

## Sources

| #   | source                  | URL                                                                                       | notes                                                                                                                                              |
| --- | ----------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Anime detail page       | `https://voiranime.cx/anime/dragon-ball-super-beerus/`                                    | HTTP 200; hero metadata card, synopsis, `Premier EP` / `Dernier EP`, sortable 7-episode list                                                       |
| 2   | Episode watch page      | `https://voiranime.cx/anime/dragon-ball-super-beerus/dragon-ball-super-beerus-01-vostfr/` | HTTP 200; host/mirror dropdown (`myTV`, `MOON`, `VOE`, `Stape`), episode dropdown, Prev/Next buttons, iframe stage                                 |
| 3   | Homepage / ongoing feed | `https://voiranime.cx/`                                                                   | HTTP 200; `EN COURS` feed with `TOUS`/`VOSTFR`/`VF` filter tabs, 2-col cards with episode pills, dual search sidebar, pagination (`Page 1 of 106`) |
| 4   | A–Z directory           | `https://voiranime.cx/liste-danimes/`                                                     | HTTP 200; `ALL`/`#`/`A–Z` alphabet filter + `TOUS`/`VOSTFR`/`VF` tabs + synopsis list                                                              |
| 5   | New additions           | `https://voiranime.cx/nouveaux-ajouts/`                                                   | HTTP 200; newly added catalogue feed                                                                                                               |
| 6   | Upcoming releases       | `https://voiranime.cx/prochainement/`                                                     | HTTP 200; upcoming series grid with `TOUS`/`VOSTFR`/`VF` tabs                                                                                      |
| 7   | Advanced search         | `https://voiranime.cx/?s=&post_type=wp-manga`                                             | HTTP 200; keyword, status/type dropdowns, genre checkboxes (6,863 entries)                                                                         |

## Core loop

Find an anime series in `VOSTFR` or `VF`, jump in 1–2 clicks to the latest or first episode, and switch seamlessly between video hosts when a mirror fails.

## Screens

| ID  | screen               | route / how to reach                                   | purpose                                                 | key components                                                                                                                                                                                                             | states seen                                                                                                                                                      |
| --- | -------------------- | ------------------------------------------------------ | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S01 | Ongoing Feed (Home)  | `/` (`?filter=all\|subbed\|dubbed`, `/page/<n>/`)      | Browse latest released episodes across ongoing series   | Dark top nav, genre bar, `EN COURS` language tabs, 2-col series cards with `07`/`06` episode pills + `VF` ribbon, dual VOSTFR/VF search sidebar, numbered pagination                                                       | filled, filtered (`VOSTFR`/`VF`), mobile (`390×844` 1-col)                                                                                                       |
| S02 | A–Z Directory        | `/liste-danimes/` (`?start=a..z\|non-char&filter=...`) | Alphabetical catalogue browsing with excerpts           | Language tabs, `ALL`/`#`/`A–Z` letter grid, 1-col poster+synopsis rows, `Older Posts` pagination                                                                                                                           | filled, broken-poster 404 fallback observed                                                                                                                      |
| S03 | New & Upcoming Feeds | `/nouveaux-ajouts/`, `/prochainement/`                 | Discover newly added or upcoming anime                  | Language tabs, 2-col poster + rating card grid                                                                                                                                                                             | filled, broken-poster 404 fallback observed                                                                                                                      |
| S04 | Genre Taxonomy       | `/anime-genre/<slug>/`                                 | Browse series by genre (`Action`, `Adventure`, etc.)    | Genre sub-nav bar, series card grid, pagination                                                                                                                                                                            | filled, mobile truncated genre bar (`⋮` overflow)                                                                                                                |
| S05 | Advanced Search      | `/?s=<q>&post_type=wp-manga`                           | Multi-criteria search across 6,863+ titles              | Dual quick search (VOSTFR blue / VF red), advanced filter form (text, 3 selects, genre checkboxes), result counter                                                                                                         | filled, empty query (returns full count)                                                                                                                         |
| S06 | Anime Detail         | `/anime/<series-slug>/`                                | Series overview, structured metadata, and episode index | Breadcrumb, full-width patterned hero, poster + Play Trailer overlay, star rating (`4.9 / 5`), key-value metadata table, `Premier EP` & `Dernier EP` CTAs, `SYNOPSIS`, `LISTE D'ÉPISODES` with `Change Order` (`⇅`) toggle | filled, ascending/descending sorted; absent: episode search, watchlist, comments, inline VF/VOSTFR tabs                                                          |
| S07 | Episode Watch        | `/anime/<series-slug>/<episode-slug>/`                 | Watch episode and switch mirrors/episodes rapidly       | Breadcrumb, host `<select>` (`myTV`, `MOON`, `VOE`, `Stape`), episode `<select>`, `← Prev` / `Next →` buttons, full-width embedded `<iframe>` player                                                                       | filled, ep-1 boundary (no `← Prev`), ep-2 (both Prev/Next), in-place mirror swap; absent: native HLS/MP4 controls, cinema toggle, progress resume, playlist rail |

## Flows

```
F01 Jump from Homepage straight to latest episode
    S01 (click episode pill "07" on card) -> S07
    happy path clicks: 1
    edge: active mirror fails -> change host dropdown in-place on S07 without reload

F02 Discover series -> inspect metadata -> start from Episode 1 or latest
    S01 (click series card) -> S06 (click "Premier EP" or "Dernier EP") -> S07
    happy path clicks: 2
    edge: user wants oldest-first order -> click "Change Order" on S06 (reverses 07..01 to 01..07)

F03 Binge consecutive episodes & recover from dead host
    S07 (switch host dropdown if dead) -> S07 (click "Next →" or pick episode in dropdown) -> S07
    happy path clicks: 1 per episode
    edge: Episode 1 hides "← Prev"; latest episode hides "Next →"

F04 Language-scoped quick search
    Any screen (click magnifier or use right sidebar) -> type in VOSTFR (blue) or VF (red) box -> S05 -> S06 -> S07
    happy path clicks: 3
    edge: VF and VOSTFR are stored as separate series entities on voiranime.cx (Shenron merges them into unified language tabs per series/episode)

F05 Alphabetical / Genre discovery
    Any screen -> S02 ("LISTE") or S04 (genre bar) -> filter by letter + language -> S06 -> S07
    happy path clicks: 4
    edge: missing poster thumbnails (404) require clean visual fallback
```

## Components

| component           | variants                                                                                                           | states                                                                 | used on                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- | -------------------------- |
| GlobalHeader        | dark charcoal bar (`#181818`), mobile collapse                                                                     | default, active link, search-drawer open                               | all                        |
| GenreSubNav         | white bar + `PLUS ►` / mobile `⋮` overflow                                                                         | default, active genre                                                  | all                        |
| DualLanguageSearch  | VOSTFR (blue `#4c6ef5` border), VF (red `#d32f2f` border)                                                          | idle, focus, submitting                                                | all (sidebar + top drawer) |
| LanguageFilterTabs  | `TOUS`, `VOSTFR`, `VF`                                                                                             | inactive, active underline                                             | S01, S02, S03              |
| SeriesFeedCard      | poster left + `VF` bottom ribbon + 5-star rating + 2 latest episode pills                                          | default, hover, missing-poster fallback                                | S01, S03, S04              |
| EpisodePill         | gray pill (`07`) + relative/date timestamp                                                                         | default, hover                                                         | S01                        |
| SeriesHeroCard      | patterned light band, poster with Play Trailer overlay, key-value metadata table, `Premier EP` / `Dernier EP` CTAs | default                                                                | S06                        |
| SortableEpisodeList | single-column divider list + `Change Order` (`⇅`) button                                                           | descending (default), ascending                                        | S06                        |
| WatchControlStrip   | host `<select>`, episode `<select>`, `← Prev` / `Next →` black buttons                                             | first ep (no prev), mid ep (both), last ep (no next), mirror switching | S07                        |
| NumberedPagination  | `Page X of Y`, numbered jumps, `»`, `Last »`                                                                       | active page, link, mobile compact                                      | S01, S02, S04, S05         |

## Inferred data model

```
Series   id, slug, title, native_title, romaji_title, language_variant (vostfr | vf),
         poster_url, trailer_url, type (TV | Movie | OVA), status (ongoing | completed | upcoming),
         studios[], start_date, genres[], synopsis, rating_avg, rating_count
         evidence: S01 cards, S06 hero metadata table & synopsis
         confidence: high

Episode  id, series_id, slug, number_in_series, display_title, language (vostfr | vf),
         published_at, mirrors[]
         evidence: S01 episode pills, S06 episode list, S07 breadcrumb & episode dropdown
         confidence: high

Mirror   id, episode_id, host_label (myTV | MOON | VOE | Stape), embed_url, lang, priority
         evidence: S07 host selector dropdown & in-place iframe swap
         confidence: high

Genre    id, slug, name
         evidence: GenreSubNav links (`/anime-genre/<slug>/`), S05 checkboxes, S06 Genre(s) row
         confidence: high
```

Relationships: `Series 1-n Episode`, `Episode 1-n Mirror`, `Series n-m Genre`.
Key improvement in Shenron (`@aphrody/shenron-db`): instead of duplicating a `Series` row for `-vf` vs `-vostfr`, Shenron keeps one canonical `Series` + `Episode` row and stores `VF` / `VOSTFR` / `VO` streams and mirrors together.

## Feature matrix

See `replica/features.csv`. Must: 14, should: 6, could: 3, skip: 5.

## Out of scope (cannot or should not be cloned)

- Third-party copyrighted video streams and external ad-laden embed hosts (`voembed.net`, `mfw09.org`, etc.) — Shenron uses its own CDN / R2 / Garage pipeline and official legal links.
- VoirAnime's WordPress/Madara theme assets, branding, copy, and user rating counts (`1.6K`).
- External sister site `voirdrama.to` and third-party ad networks / popunders.
- Duplicate `-vf` series splitting anti-pattern (replaced in Shenron by unified language tabs).

## Size

Screens: 7, flows: 5, entities: 4.
Hard parts: resilient multi-source HLS/MP4 + mirror failover playback, reliable asset/thumbnail CDN mirroring (eliminating 404 posters), and unifying VF/VOSTFR tracks under canonical slugs across `tv.dragonballfr.com` and `wiki.dragonballfr.com`.
Size: **M** (already mapped directly into `apps/server` Bun SSR + `@aphrody/shenron-db` + Cloudflare R2/CDN).
