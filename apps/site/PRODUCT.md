# Shenron (`apps/site`) — Product Truth

## What Shenron Is

Shenron is the platform behind **dragonballfr.com**: a French-first Dragon Ball encyclopedia, editorial portal, watch directory (`tv.dragonballfr.com`), manga and databook OCR/translation pipeline (Koharu), Discord bot, and MCP/RAG service.

- **Repository**: `github.com/aphrody-labs/shenron` (Bun canary and TypeScript only).
- **Native / Rust companion**: `github.com/aphrody-labs/wiki` (`../wiki`) for engine, API units, Koharu studio, MCP, deployd, edge, and GPUI desktop/canvas shells.
- **Standalone product**: no runtime dependency on the Aphrody monorepo.

## Surfaces and Modes

| Surface | Route / Host | Mode | Role |
| --- | --- | --- | --- |
| Public portal & landing | `/` | Persuade | Present editorial highlights, latest releases, and entry points into the wiki and TV directory. |
| Wiki & encyclopedia | `/wiki/*` | Read | Structured reference for characters, episodes, sagas, movies, manga volumes, and databooks. |
| TV watch & playback | `/tv`, `/wiki/episodes/[id]/watch` | Experience | Distraction-free dark cinema watch view with YouTube/Crunchyroll-grade keyboard shortcuts, theatre mode, and saga playlist rail. |
| Editorial & Koharu admin | `/admin/*` | Operate | Dense, keyboard-first article editor, design token overrides (`/admin/design`), and translation workflows. |

## Stack Truth

- **Runtime & tooling**: Bun upstream `canary` (`oven-sh/bun`, unpinned, tracked in `deploy/environment.json` and `just bun-canary`).
- **Web framework**: Next.js (App Router) for the public site until ADR 0009 step 7 (self-hosted Rust SSR).
- **Styling**: Tailwind CSS v4, CSS-first configuration in `apps/site/src/app/globals.css` (no `tailwind.config.*`).
- **Component boundaries**:
  - Public pages: `apps/site/src/components/kit/` and `.dbz-*` / `--color-dbz-*` tokens.
  - Admin & Koharu editors: `@base-ui/react` primitives wrapped in `packages/ui/src/components/*` and `packages/m3-primitives/src`.
  - Native & canvas surfaces: GPUI (`gpui-kit`, ADR 0008).
- **Internationalization**: `next-intl` catalogues (`fr`, `en`, `ja`). French is the primary editorial language.

## Editorial and Legal Boundary

- Video, streams, and scans referenced on Shenron come from rights holders, official offers (Crunchyroll watch links, official sites), or Shenron's own editorial content.
- Media delivery uses Shenron's CDN, HLS/MP4 playback pipelines, and structured database metadata (`bot.db_episodes`, `bot.db_movies`).
- No hardcoded placeholder episodes, fake metrics, or invented metadata in UI components.

## Language and Content Rules

- **French typography**: guillemets (« »), typographic apostrophe (’), fine non-breaking spaces before `; ! ? :` (OQLF / CNRTL / Académie française).
- **English**: Plain English, active voice, concrete domain terms.
- **Zero emoji**: use SVG icons only.
- **Zero naming slop**: avoid generic buzzwords (`unified`, `stack`, `souverain`, `sovereign`, `kinetic glass`, `constitution`); use concrete domain names (`tv`, `wiki`, `koharu`, `admin`, `kit`).
