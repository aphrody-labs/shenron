# Shenron Studio — Manga & Databooks (`manga.dragonballfr.com`)

Overrides `MASTER.md` where they conflict.

## Visual World — Bird Studio (バードスタジオ)

- **Subdomain**: `https://manga.dragonballfr.com/` (aliases `studio.dragonballfr.com`, `koharu.dragonballfr.com`).
- **Inspiration**: Akira Toriyama's Bird Studio drafting desk — crisp 2px G-pen ink panel borders, clean gutters, uncluttered spatial clarity, Kanzenban A5 double-page RTL spread with subtle central binding shadow, and Tankōbon edition spine/metadata shelf.
- **Engine**: Pure Bun SSR (`apps/server/src/ssr/studio-pages.ts`) + Koharu Rust pipeline (`crates/shenron-manga`, `crates/koharu-*`, `crates/shenron-ocr-core`).

## Core Studio Rules

- **RTL-first reading (`dir="rtl"`, `rtl_level: full`)**: Double-page A5 spread by default, one-tap switch to single-page Tankōbon or LTR; `ArrowLeft`/`ArrowRight` keyboard navigation respects reading direction.
- **Zero cropping**: Manga covers and scans ALWAYS render with `object-fit: contain` inside their 2:3 sheet frame so no Toriyama linework is ever clipped.
- **Detachable OCR & Translation Inspector (`O` key)**: Toggleable side drawer querying `/api/v1/manga/pages` with provenance from `shenron-ocr-core`, never baked onto the scan.
- **Zoom & Fullscreen (`Z` / `F` keys)**: `100% -> 135% -> 175%` stage zoom and native fullscreen reading desk.
- **Edition-aware 329-volume library**: Tankōbon FR (`42`), Kanzenban A5 (`34`), Dragon Ball Super (`24`), Édition JP (`42`), Sōshūhen (`18`), Anime Comics (`45`), DB SD (`24`), Dr. Slump (`51`), SDBH (`19`) — clicking any volume loads it immediately onto the reading desk.
