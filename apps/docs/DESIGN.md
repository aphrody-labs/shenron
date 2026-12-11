<!-- impeccable:schema=2 platform=web -->

# Shenron Docs (`apps/docs`) — Design System

## Authentic Brand Identity

All visual assets and tokens come directly from `packages/ui/src/` and `docs/design/design-system/shenron/MASTER.md`:

- **Header Wordmark**: Measured `Dragon Ball France` SVG (`packages/ui/src/toriyama-svg/wordmark.ts`) + `Docs` pill in Goku Gi Orange (`#e78220`).
- **Footer Mark**: `DBFR` + measured 4-star crystal sphere (`packages/ui/src/toriyama-svg/sphere.ts`), matching `apps/site/src/components/SiteFooter.tsx`.
- **Favicon**: Official `kinto-un-mark.svg` served at `/icon.svg`.
- **Typography**: Self-hosted `Google Sans Flex` (`ROND 100` headings), `JetBrains Mono` (code, HTTP verbs, shortcuts), `Newsreader` (blockquotes), and Japanese fallback stack for `html[lang="ja"]`.

## Palette (`Shenron Nuit` Default Dark & `Shenron Jour` Warm Parchment Light)

Zero literal colour values outside `:root`, `:root[data-theme="light"]`, and `@media (prefers-color-scheme: light)`:

- **Shenron Nuit**: `--bg: #0a0a0a`, `--bg-subtle: #141410`, `--border: #2a2a26`, `--text: #efe9d8`, `--text-muted: #a39e90`, `--accent: #e78220`, `--accent-link: #ff9c48`, `--focus-ring: #4ba8ff`, `--shenron-green: #2e9b41`.
- **Shenron Jour**: `--bg: #efe9d8`, `--bg-subtle: #e7dfc9`, `--bg-elevated: #fcf8ef`, `--border: #cfc5aa`, `--text: #131b08`, `--text-muted: #5b584f`, `--accent: #c46f1b`, `--accent-link: #844500`, `--focus-ring: #087cb2`, `--shenron-green: #1b7340`.

## Craft Floor

- Hallmark stamp on line 1, 4px spacing scale, `overflow-x: clip` on `html, body`.
- No `transition: all`, no tracked uppercase eyebrows, no one-sided callout bars, no decorative status dots.
- Skip link, `aria-current="page"`, `:focus-visible` with Ki Blue ring, `prefers-reduced-motion`, mobile drawer, `Ctrl+K` search dialog, and Copy Code buttons.
