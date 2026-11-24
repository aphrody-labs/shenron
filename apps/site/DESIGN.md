# Shenron (`apps/site`) — Design System (`DESIGN.md`)

This document defines the visual tokens, component boundaries, accessibility floor, and typography rules for `apps/site`. It complements `docs/design/design-system/shenron/MASTER.md` and `apps/site/src/app/globals.css`.

## 1. Visual Worlds and Color Tokens

### 1.1 Public Site (Shenron Nuit / Shenron Jour)

Public wiki, news, and catalog pages read semantic `--color-dbz-*` / `.dbz-*` tokens declared in `apps/site/src/app/globals.css` (overridable at runtime via `/admin/design`):

| Theme | Background | Primary Ink | Primary Accent / Ink | Secondary | Muted Ink | Focus Ring | Danger Ink | Link |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Shenron Nuit (default) | `#0a0a0a` | `#efe9d8` | `#e78220` / `#0a0a0a` | `#1e244d` | `#a39e90` | `#4ba8ff` | `#ff9593` | `#ff9c48` |
| Shenron Jour | `#efe9d8` | `#131b08` | `#e78220` / `#0a0a0a` | `#1e244d` | `#5b584f` | `#4ba8ff` | `#a70025` | `#844500` |

### 1.2 TV & Watch Surface (YouTube Dark Cinema)

The watch experience (`TvWatchView.tsx`, `TvPlayer.tsx`) uses a dedicated YouTube Dark Cinema palette so video frames remain the sole focal point:

| Role | Hex / Value | Usage |
| --- | --- | --- |
| Cinema Canvas | `#0F0F0F` | Primary page backdrop and input wells inside dark surfaces |
| Cinema Surface | `#181818` | Synopsis card, playlist rail container, source selector bar, autoplay toast, player chrome |
| Cinema Elevated / Hover | `white/[0.08]` – `white/[0.14]` | Inactive/hover series chips, active playlist rows (`white/[0.11]`), secondary action buttons |
| Cinema Hairline | `white/[0.08]` | 1 px structural borders and dividers |
| Cinema Ink Primary | `#F1F1F1` | Titles, active labels, timestamps, active filter/source chip fill (`#0F0F0F` ink on `#F1F1F1`) |
| Cinema Ink Muted | `#A1A1AA` | Secondary metadata, inactive labels, placeholders (WCAG AA >= 4.5:1 on `#0F0F0F` and `#181818`) |
| YouTube New Red | `#FF0033` | Strictly reserved for playback progress, active « En cours » episode badge, autoplay active switch, and playback retry CTA — never for decorative headings, gradient text, or neutral chips |
| Focus Ring | `#4BA8FF` | Keyboard `:focus-visible` outlines on all interactive controls |

## 2. Component Boundaries (`@base-ui/react` vs Public Kit)

| Layer | Location | Primitives | Allowed Surfaces |
| --- | --- | --- | --- |
| Admin & Koharu UI | `packages/ui/src/components/*`, `packages/m3-primitives/src` | `@base-ui/react` (`cva` + semantic tokens) | `/admin/*`, `/admin/posts/*`, Koharu editor |
| Public Site Kit | `apps/site/src/components/kit/*` | Native HTML + Tailwind v4 `.dbz-*` / `--color-dbz-*` | Public wiki, news, catalog, landing pages |
| TV Cinema Watch | `apps/site/src/components/tv/*` | Native HTML + Tailwind v4 Cinema/Red tokens | `/tv`, `/wiki/episodes/[id]/watch` |

### Base UI Rules (Admin / Koharu Only)

1. Import primitives by subpath: `import { Dialog } from "@base-ui/react/dialog"`.
2. Compose with the `render` prop (`render={<Link href="..." />}`), never Radix `asChild`.
3. Style states via Base UI data attributes (`data-[open]`, `data-[disabled]`, `data-[highlighted]`, `data-[starting-style]`, `data-[ending-style]`), never `data-state="open"`.
4. Portal parts (Popover, Select, Menu, Dialog, Tooltip) require `*.Portal` + `*.Positioner` (or `Backdrop` / `Popup` for Dialog) inside `"use client"` components.
5. Never spread `packages/ui` `<Button>` into public pages.

## 3. Typography and Copy Rules

- **Font families**: Inter for UI and headings; Japanese system fallback for `name_ja` / `title_ja`; monospace for timestamps, episode counters, IDs, and technical readouts.
- **Scale & measure**: 16 px body on web (`leading-relaxed` / 1.5), 65–75 characters per line on editorial text. No clipped fixed-height text containers.
- **French typography**: « », ’, fine non-breaking spaces before `; ! ? :` (e.g., `Épisode 1 :`, `Diffusion :`, `Lien copié !`).
- **i18n**: all user-facing strings go through `next-intl` catalogues (`fr`, `en`, `ja`).
- **Zero gradient text**: headings render in solid, high-contrast ink (`#F1F1F1` on TV cinema surfaces, semantic ink tokens on public wiki pages) — never `bg-clip-text` gradient fills.
- **Zero eyebrow kickers**: never stack uppercase tracked micro-labels above section or hero headings; let the primary heading and concise metadata establish hierarchy.
- **Zero emoji**: SVG icons only (`aria-hidden="true"` on decorative icons).
- **Zero buzzwords**: use direct, factual labels.

## 4. Accessibility and Interaction Floor

- **Contrast**: >= 4.5:1 for all normal text, >= 3:1 for large text and UI controls.
- **Touch targets**: >= 44 × 44 px (`min-w-[44px] min-h-[44px]`) on all interactive controls, with >= 8 px gap between adjacent targets.
- **Keyboard & focus**: every control reachable via keyboard with a visible `:focus-visible` ring (`focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]`).
- **Player shortcuts**: `Space` / `k` (play/pause), `j` / `l` (-10s / +10s), `ArrowLeft` / `ArrowRight` (-5s / +5s), `m` (mute), `f` (fullscreen), `t` (theater), `0`–`9` (seek percentage). Shortcuts ignore text inputs and native button/slider activation.
- **Motion**: honor `prefers-reduced-motion: reduce` (`motion-reduce:transition-none`). No gratuitous bounce on data lists.
- **Tailwind v4 conventions**: CSS-first (`globals.css`), slash opacity (`bg-black/75`), `outline-hidden` instead of `outline-none`, `shadow-xs`/`shadow-sm` v4 scale, no drop shadows on `components/kit/` cards.
