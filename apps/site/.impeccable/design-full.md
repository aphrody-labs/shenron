# Shenron Web UI — Design System

Normative tokens, typography, and component boundaries (`src/app/globals.css`, `src/app/neutral-theme.css`, `../../packages/ui/src/tokens.ts`).

## Colors

| Surface / Theme        | Background | Primary Ink | Accent    | Muted Ink | Focus Ring | Danger    |
| ---------------------- | ---------- | ----------- | --------- | --------- | ---------- | --------- |
| Shenron Nuit (default) | `#0a0a0a`  | `#efe9d8`   | `#e78220` | `#a39e90` | `#4ba8ff`  | `#ff9593` |
| Shenron Jour           | `#efe9d8`  | `#131b08`   | `#e78220` | `#5b584f` | `#4ba8ff`  | `#a70025` |
| TV Dark Cinema         | `#0F0F0F`  | `#F1F1F1`   | `#FF0033` | `#A1A1AA` | `#4BA8FF`  | `#FF0033` |

Cinema surface: `#181818`; playback red `#FF0033` is strictly reserved for playback progress, active episode badge, autoplay toggle, and retry CTA.

## Typography

- **Families**: Inter / Google Sans Flex for UI, CJK fallback for Japanese titles, monospace `tabular-nums` for counters, timestamps, and IDs.
- **Measure & balance**: 16 px body (`leading-relaxed`), 65–75 ch editorial measure, `text-wrap: balance` on headings.
- **Browser surfaces**: themed `::selection`, `caret-color`, `scrollbar-color`, `text-underline-offset: 0.22em`, visible `:focus-visible` ring.
- **Bans**: zero gradient text, zero eyebrow kickers, zero emoji (SVG icons only), zero one-sided accent bars on rounded boxes, zero global `0.01ms` motion kills.

## Components

| Layer          | Location                                                                  | Primitives                         | Surfaces            |
| -------------- | ------------------------------------------------------------------------- | ---------------------------------- | ------------------- |
| Admin & Studio | `../../packages/ui/src/components`, `../../packages/ui/src/m3-primitives` | Base UI (`cva` + semantic tokens)  | Admin and Studio    |
| Public Kit     | `src/components/kit`                                                      | Native HTML + Tailwind v4 `.dbz-*` | Portal, Wiki, Games |
| TV Watch       | `src/components/tv`                                                       | Native HTML + Cinema/Red tokens    | TV & Watch          |

Base UI rules (Admin & Studio only): subpath imports, `render` prop composition (never Radix `asChild`), `data-[open]`/`data-[disabled]`/`data-[highlighted]` state styling, >= 44 x 44 px touch targets (>= 8 px gap), >= 4.5:1 contrast.
