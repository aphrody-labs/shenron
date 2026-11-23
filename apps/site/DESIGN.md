# Shenron (`apps/site`) — Design System (`DESIGN.md`)

This document defines the 3-Mode AAA Living UI tokens, real-time CDN frame-driven architecture, runtime surfaces, typography, and accessibility floor for **dragonballfr.com** (ADR 0010). It aligns `apps/site` (static public assets and trilingual i18n catalogues), `apps/server/src/ssr` (Bun 1.4.5 SSR), `wiki/crates/shenron-site` (Rust Dioxus 0.8 + Axum 0.8 + Blitz 2026.11 GPU), and `replica/design/`.

## 1. Real-Time CDN Frame-Driven Architecture

The interface is constructed directly from live verified Dragon Ball media frames fetched from `cdn.dragonballfr.com` via `GET /api/v1/frames/live`:

- **Live frame reel & ambient lighting**: `apps/server/src/ssr/` renders semantic HTML5 and drives a client-side `<canvas>` ambient color/luminance extractor (`extractFrameAura`) from the active CDN frame to modulate `--live-aura-rgb` / `--live-aura-alpha` stage lighting at up to 120 FPS (automatically frozen when `prefers-reduced-motion: reduce` is active).
- **Four living pillars in one shell**:
  1. **Anime Theater** (`/tv`, `/wiki/episodes/:slug`): 16:9 cinema stage, live CDN frame scrubber, recursive source failover bar, keyboard shortcuts, and saga playlist rail.
  2. **Manga Spread Reader** (`/wiki/manga`): 2:3 spread and single-page reader fed by verified CDN volumes and editions.
  3. **Native Games WebGPU / WASM** (`/games`): browser and desktop launcher for staged WebAssembly builds under `apps/site/public/wasm/` (Dragon Pixel, Budokai Tenkaichi 3, Xenoverse 2).
  4. **Wiki Encyclopedia & Chronology** (`/wiki/*`, `/wiki/movies`, `/wiki/timeline`): structured editorial index over canonical Dragon Ball series, episodes, movies, sagas, characters, techniques, and timelines.
- **CLS-zero media ratios**: `21:9` desktop hero stage (`16:9` mobile), `16:9` episode frames and split showcases, `2:3` movie and manga posters, `1:1` portraits.

## 2. Three-Mode AAA Visual Identity (`Neutre · Goku SSG · Beerus`)

Themes are toggled via `data-shenron-theme` on `<html>` (persisted in `localStorage` and exposed through an accessible ARIA `radiogroup` switcher in both `apps/server/src/ssr/styles.ts` and `wiki/crates/shenron-site/src/theme.rs`). All text/surface pairs meet WCAG 2.2 AA (>= 4.5:1) or AAA (>= 7:1):

| Mode (`data-shenron-theme`) | Canvas (`--tv-bg`) | Surface (`--tv-surface`) | Elevated (`--tv-elevated`) | Border (`--tv-border`) | Primary Ink (`--tv-text`) | Muted Ink (`--tv-muted`) | Primary Accent (`--tv-accent`) | Secondary Accent (`--tv-accent-secondary`) | Primary CTA (`--tv-cta-bg` / `--tv-cta-text`) | Playback (`--tv-playback`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Neutre** (`neutral`, default) | `#121317` | `#18191d` | `#212226` | `#2f3034` | `#f8f9fc` | `#b2bbc5` | `#edc760` | `#7db3f0` | `#f8f9fc` / `#121317` | `#e1002d` |
| **Goku SSG** (`goku`) | `#120906` | `#1c100b` | `#281710` | `#4d2a1a` | `#fff7ed` | `#d6b49b` | `#ff7a1a` | `#ffd147` | `#ffd147` / `#120906` | `#ff2e4d` |
| **Beerus** (`beerus`) | `#0b0714` | `#130d22` | `#1d1533` | `#36275c` | `#f7f2ff` | `#b8a8d9` | `#c84bff` | `#38c6ff` | `#38c6ff` / `#0b0714` | `#c84bff` |

Shared structural tokens:
- **Selection**: `#7833ce` background with `#f8f9fc` foreground (`--sr-selection-bg`).
- **Focus ring**: double-ring `--sr-focus-ring: 0 0 0 2px var(--tv-bg), 0 0 0 4px var(--tv-text)` on `:focus-visible`.
- **Playback red (`--tv-playback`)**: reserved exclusively for active playback progress, live "En cours" state, autoplay switch, and retry actions — never for decorative headings or neutral chips.
- **Radii & motion**: `--sr-radius-sm: 8px`, `--sr-radius-md: 16px`, `--sr-radius-lg: 24px`, `--sr-radius-pill: 9999px`; `--sr-ease: cubic-bezier(0.2, 0.8, 0.2, 1)` (`120ms` fast / `220ms` base / `420ms` slow).

## 3. Runtime & Package Boundaries (ADR 0010)

| Layer | Location | Technology | Responsibility |
| --- | --- | --- | --- |
| Static assets & i18n manifest | `apps/site` (`public/`, `messages/`, `src/index.ts`) | Pure TypeScript + static assets | Self-hosted fonts, staged WebAssembly, favicons, trilingual JSON catalogues (`fr`, `en`, `ja`). Zero HTTP server, zero UI framework, zero DB client. |
| Transition Backend API + SSR | `apps/server` (`src/api/`, `src/ssr/`) | Bun 1.4.5 `Bun.serve` + `Bun.SQL` + Drizzle + Zod/OpenAPI 3.1 | Single backend API (`/api/v1/*`, `/api/openapi.json`, `/api/internal/bot/*`), static asset serving from `apps/site/public`, and native HTML5 SSR Living UI. |
| Native Rust Web + Desktop UI | `wiki/crates/shenron-site` | Dioxus 0.8 (`0.8.0-alpha.3`) + Axum 0.8.9 + Blitz `2026.11.0` (`vello-hybrid`) | Fullstack SSR (`server`), browser WASM (`web`), and native GPU desktop (`native`) consuming `${SHENRON_API_URL}` over HTTP only (zero direct DB access). |
| Koharu & Admin UI primitives | `packages/ui` | `@base-ui/react` (`cva` + semantic tokens) | Dense keyboard-first Koharu manga editor and editorial admin panels. |

## 4. Typography, i18n, and Craft-Floor Rules

- **Self-hosted font families** (`apps/site/public/fonts/`, verified by `bun apps/site/scripts/fonts.ts --check`):
  - UI & display: `Google Sans Flex` (`--sr-font-sans`)
  - Japanese titles & canon terms: `Noto Sans JP` (`--sr-font-jp`, automatically promoted on `html[lang="ja"]`)
  - Editorial long-form: `Newsreader` (`--font-editorial`)
  - Timestamps, episode counters, IDs, technical readouts: `JetBrains Mono` (`--sr-font-mono`, `font-variant-numeric: tabular-nums`)
- **Trilingual BCP 47 i18n**: all user-facing strings live in `apps/site/messages/{fr,en,ja}.json` and `apps/server/src/ssr/i18n.ts` / `wiki/crates/shenron-site/src/routes.rs` with `<html lang="...">` and `<link rel="alternate" hreflang="fr|en|ja|x-default">`.
- **French typography**: guillemets (« »), typographic apostrophe (’), fine non-breaking spaces before `; ! ? :`.
- **Strict craft floor**:
  - **Zero eyebrow kickers**: never stack uppercase tracked micro-labels above section or hero headings.
  - **Zero gradient text**: headings render in solid high-contrast ink (`var(--tv-text)`).
  - **Zero emoji**: inline SVG icons only (`aria-hidden="true"` on decorative glyphs).
  - **Zero nested cards & zero one-sided accent bars**: use flat structural borders (`var(--tv-border)`) and clear typographic rhythm.
  - **Custom chrome details**: themed scrollbars (`scrollbar-color`), `::selection`, `caret-color: var(--tv-accent)`, `text-wrap: balance` on headings, `max-width: 68ch` on prose.

## 5. Accessibility & Interaction Floor

- **Contrast**: >= 4.5:1 normal text, >= 3:1 large text and UI controls across all 3 themes (`Neutre`, `Goku SSG`, `Beerus`), validated by `.agents/skills/replica-design/contrast.py replica/design/tokens.json`.
- **Touch targets**: >= 44 × 44 px minimum on every interactive link, button, language rail item, and theme toggle.
- **Keyboard & focus**: skip link (`.sr-skip`), full keyboard reachability, double-ring `:focus-visible`, and semantic HTML5 landmarks (`header`, `nav`, `main`, `article`, `footer`).
- **Player shortcuts**: `Space` / `k` (play/pause), `j` / `l` (-10s / +10s), `ArrowLeft` / `ArrowRight` (-5s / +5s), `m` (mute), `f` (fullscreen), `t` (theater), `0`–`9` (seek percentage), ignoring text inputs.
- **Motion**: honor `prefers-reduced-motion: reduce` for transitions, hover transforms, and live canvas aura animation.
