<!-- impeccable:schema=2 platform=web -->

# Shenron (`apps/site`) — Product Truth

## Positioning

Shenron is the French-first reference platform behind **dragonballfr.com**: a canonical Dragon Ball encyclopedia, watch directory (`tv.dragonballfr.com`), manga and databook OCR/translation studio (Koharu), Discord bot, and MCP/RAG service.

- **Repository**: `github.com/aphrody-labs/shenron` — single monorepo with native Rust backend (`crates/shenron-api`, `crates/shenron-cli`, `crates/shenron-edge`, `crates/shenron-mcp`, `crates/shenron-ocr-core`, `crates/shenron-rag`, `crates/shenron-manga`, `crates/shenron-studio`) and Bun UI/Bot/DB (`apps/site`, `apps/activity`, `apps/bot`, `packages/db`).
- **Standalone product**: zero runtime dependency on external monorepos.

## Operating Context

| Surface                  | Route / Host                             | Mode       | Role                                                                                                  |
| ------------------------ | ---------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------- |
| Public portal & landing  | `/`                                      | Persuade   | Editorial highlights, live CDN frames, and direct entry into wiki, manga, games, and TV.              |
| Wiki & encyclopedia      | `/wiki/*`                                | Read       | Structured canonical reference for characters, episodes, sagas, movies, manga volumes, and databooks. |
| TV watch & playback      | `tv.dragonballfr.com`, `/tv`, `/watch/*` | Experience | Dark cinema player with keyboard shortcuts, theater mode, subtitle tracks, and saga playlist rail.    |
| Editorial & Koharu admin | `/admin/*`, `/studio`                    | Operate    | Keyboard-first article editor, live theme overrides, and manga translation workspace.                 |

- **Runtime**: Cloudflare Worker `shenron-site` (Next.js App Router built by vinext); `/api/v1/*`, `/api/internal/*`, `/api/local/*` and `/mcp*` reach the native Rust backend `shenron serve` on n3.
- **Styling**: Tailwind CSS v4 CSS-first (`src/app/globals.css`, `@aphrody/shenron-ui` tokens).
- **Locales**: `fr` (primary), `en`, `ja` via `next-intl`.

## Evidence on Hand

- Canonical Dragon Ball catalogues and metadata live in PostgreSQL (`bot.*`) and `data/` (`SHENRON_DATA_DIR`), served through `crates/shenron-api`.
- Visual tokens and theme scales are checked by `packages/ui/scripts/generate-tokens.ts --check` and live Chromium audits (`1440x900` and `390x844`).
- OpenAPI and golden API parity are verified by `cargo test --locked -p shenron-api`.

## Product Principles

- **Primary sources first**: media, streams, and citations trace to rights holders, official offers, or verified Shenron editorial work — never fabricated episodes, scores, or placeholder metrics.
- **Editorial craft**: French typography (« », ’, fine non-breaking spaces before `; ! ? :`), zero emoji (SVG icons only), direct domain language.
- **Accessible by default**: WCAG AA/AAA contrast, >= 44 x 44 px touch targets, visible `:focus-visible` outlines, intentional `prefers-reduced-motion` handling.
