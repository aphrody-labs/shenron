<!-- impeccable:schema=2 platform=web -->

# Shenron Docs (`apps/docs`) — Design System

## Architecture

- **Grid**: 3-column Cloudflare-docs layout (`248px minmax(0, 1fr) 216px`), centred at `1320px`. Hides TOC < `1100px`; stacks sidebar above `minmax(0, 1fr)` content < `780px`.
- **Header**: Sticky `56px` `.topbar` with centred `.topbar-inner` and plain text `.brand` (no status dot).
- **Source**: `src/layout/shell.tsx` (`DOCS_CSS`, `DocsShell`) and `src/components/mdx.tsx` (`Callout`, `Endpoint`, `Badge`, `Heading`, `.table-wrap`).

## Tokens (`:root` Light / Dark)

Zero literal colours past `:root` and `@media (prefers-color-scheme: dark)`:

- **Surfaces**: `--bg` (`#ffffff` / `#0c0e12`), `--bg-subtle` (`#f8f9fb` / `#12151c`), `--border` (`#e5e7eb` / `#232834`), `--text` (`#111827` / `#f3f4f6`), `--text-muted` (`#4b5563` / `#9ca3af`), `--code-bg` (`#f3f4f6` / `#161a23`).
- **Accent**: `--accent` (`#b45309` / `#f59e0b`, AA+), `--accent-soft`.
- **Semantic**: `--callout-{note,tip,warning}-*`, `--method-{get,post,put,delete,ws}-*`.
- **Type**: `--font-sans` (`16px`, `1.65` leading, `72ch`), `--font-mono` (code, HTTP verbs).

## Craft Floor

- Hallmark stamp on line 1, 4px spacing scale, `overflow-x: clip` on `html, body`.
- Headings: `overflow-wrap: break-word; min-width: 0; scroll-margin-top: 72px; text-wrap: balance;`.
- No tracked uppercase, no one-sided callout bars, no `transition: all`.
- Skip link, `aria-current="page"`, `:focus-visible` + `:active`, `prefers-reduced-motion`, themed selection/caret/scrollbar.
