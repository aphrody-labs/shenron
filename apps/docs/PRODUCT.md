<!-- impeccable:schema=2 platform=web -->

# Shenron Docs (`apps/docs`) — Product Truth

## Positioning

`docs.dragonballfr.com` is the complete multilingual (**FR / EN / JA**) developer and Dragon Ball corpus documentation portal for **Shenron** (`dragonballfr.com`).

- **Mode**: Read (technical-editorial grounded in the authentic Shenron / Akira Toriyama visual identity).
- **Audience**: Developers, contributors, and AI agents integrating `dragonballfr.com` REST, WebSocket, OpenAPI 3.1, Streamable HTTP MCP, `@aphrody/shenron-client`, and Open/Dev AI plugins.
- **Multilingual static output**: 45 pre-rendered MDX → JSX pages across `/fr/`, `/en/`, `/ja/` + root `/`, build-time OpenAPI 3.1 endpoint table, instant `Ctrl+K` client search (`/assets/search-index.{fr,en,ja}.json`), Shenron Nuit / Jour theme toggle, `/openapi.json`, `/sitemap.xml`, and `/llms.txt`.

## Pipeline & Runtime

- **Authoring**: MDX files under `src/content/docs/{fr,en,ja}/` with YAML frontmatter (`title`, `description`, `section`, `order`).
- **Build**: `scripts/mdx-to-jsx.ts` compiles `.mdx` → `.jsx` (`mdxjs-rs` when `SHENRON_MDXRS_BIN` is set, otherwise `@mdx-js/mdx`), renders static HTML with React 19 `renderToStaticMarkup` inside `DocsShell` (`src/layout/shell.tsx`), copies measured brand SVGs (`kinto-un-mark.svg`) and self-hosted fonts (`Google Sans Flex`, `JetBrains Mono`, `Newsreader`), emits `dist/openapi.json`, `dist/llms.txt`, `dist/sitemap.xml`, and `dist/_headers`.
- **Hosting**: Cloudflare Workers Static Assets (`worker/index.ts`, `wrangler.jsonc`) with `/health`, CORS on `/openapi.json` & `/llms.txt`, `Accept-Language` legacy redirects, and strict security headers.
