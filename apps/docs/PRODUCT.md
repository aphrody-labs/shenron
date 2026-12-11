<!-- impeccable:schema=2 platform=web -->

# Shenron Docs (`apps/docs`) — Product Truth

## Positioning

`docs.dragonballfr.com` is the developer reference site for the Shenron public API, Streamable HTTP MCP server, `@aphrody/shenron-client` SDK, and Bun/Elysia server runtime.

- **Mode**: Read (technical-austere, zero decorative chrome).
- **Audience**: Developers and AI agents integrating `dragonballfr.com` REST, WebSocket, and MCP endpoints.
- **Standalone static output**: zero client-side JavaScript bundle; every page is pre-rendered static HTML + a single tokenized stylesheet (`/assets/docs.css`) + `/openapi.json`.

## Pipeline & Runtime

- **Authoring**: MDX files under `src/content/docs/` with YAML frontmatter (`title`, `description`, `section`, `order`).
- **Build**: `scripts/mdx-to-jsx.ts` compiles `.mdx` to `.jsx` (`mdxjs-rs` when `SHENRON_MDXRS_BIN` is set, otherwise `@mdx-js/mdx`), renders static HTML with React 19 `renderToStaticMarkup` inside `DocsShell` (`src/layout/shell.tsx`) and `mdxComponents` (`src/components/mdx.tsx`), copies `packages/api/openapi/public.json` to `dist/openapi.json`, and emits `dist/_headers`.
- **Hosting**: Cloudflare Workers Static Assets (`worker/index.ts`, `wrangler.jsonc`) with `/health`, CORS on `/openapi.json`, and strict security headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`).

## Verification

- `bun --filter @aphrody/shenron-docs build`, `test`, `typecheck`, `lint`.
- Hallmark `sloplint` against `dist/index.html` and `dist/assets/docs.css`.
