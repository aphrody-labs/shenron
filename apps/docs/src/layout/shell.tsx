// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";

export interface NavItem {
  title: string;
  href: string;
  order: number;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export interface TocHeading {
  id: string;
  text: string;
  depth: number;
}

export const DOCS_CSS = `/* Hallmark: v2.0.0 | mode: read | theme: shenron-docs-sober | tone: technical-austere */
/* critique: sober 3-column read layout, tokenized light/dark surfaces, full-border callouts, zero decorative chrome */
:root {
  color-scheme: light dark;
  --bg: #ffffff;
  --bg-subtle: #f8f9fb;
  --border: #e5e7eb;
  --text: #111827;
  --text-muted: #4b5563;
  --accent: #b45309;
  --accent-soft: rgba(180, 83, 9, 0.1);
  --code-bg: #f3f4f6;
  --callout-note-bg: #f8f9fb;
  --callout-note-border: #d1d5db;
  --callout-tip-bg: rgba(5, 150, 105, 0.08);
  --callout-tip-border: rgba(5, 150, 105, 0.32);
  --callout-tip-fg: #047857;
  --callout-warning-bg: rgba(180, 83, 9, 0.08);
  --callout-warning-border: rgba(180, 83, 9, 0.34);
  --callout-warning-fg: #b45309;
  --method-get-bg: rgba(5, 150, 105, 0.12);
  --method-get-fg: #047857;
  --method-post-bg: rgba(37, 99, 235, 0.12);
  --method-post-fg: #1d4ed8;
  --method-put-bg: rgba(180, 83, 9, 0.12);
  --method-put-fg: #b45309;
  --method-delete-bg: rgba(220, 38, 38, 0.12);
  --method-delete-fg: #b91c1c;
  --method-ws-bg: rgba(124, 58, 237, 0.12);
  --method-ws-fg: #6d28d9;
  --font-sans: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0c0e12;
    --bg-subtle: #12151c;
    --border: #232834;
    --text: #f3f4f6;
    --text-muted: #9ca3af;
    --accent: #f59e0b;
    --accent-soft: rgba(245, 158, 11, 0.14);
    --code-bg: #161a23;
    --callout-note-bg: #12151c;
    --callout-note-border: #2b3240;
    --callout-tip-bg: rgba(16, 185, 129, 0.12);
    --callout-tip-border: rgba(52, 211, 153, 0.32);
    --callout-tip-fg: #34d399;
    --callout-warning-bg: rgba(245, 158, 11, 0.12);
    --callout-warning-border: rgba(251, 191, 36, 0.34);
    --callout-warning-fg: #fbbf24;
    --method-get-bg: rgba(16, 185, 129, 0.16);
    --method-get-fg: #34d399;
    --method-post-bg: rgba(59, 130, 246, 0.16);
    --method-post-fg: #60a5fa;
    --method-put-bg: rgba(245, 158, 11, 0.16);
    --method-put-fg: #fbbf24;
    --method-delete-bg: rgba(239, 68, 68, 0.16);
    --method-delete-fg: #f87171;
    --method-ws-bg: rgba(139, 92, 246, 0.16);
    --method-ws-fg: #a78bfa;
  }
}
* { box-sizing: border-box; }
html {
  overflow-x: clip;
  scrollbar-color: var(--border) transparent;
}
html, body {
  margin: 0;
  padding: 0;
  overflow-x: clip;
  background: var(--bg);
  color: var(--text);
  caret-color: var(--accent);
  font-family: var(--font-sans);
  font-size: 16px;
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}
::selection {
  background: var(--accent-soft);
  color: var(--text);
}
a {
  color: var(--accent);
  text-decoration: none;
  text-underline-offset: 0.18em;
}
a:hover { text-decoration: underline; }
a:active,
button:active,
summary:active {
  opacity: 0.78;
}
a:focus-visible,
button:focus-visible,
summary:focus-visible,
[tabindex]:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  border-radius: 3px;
}

.skip-link {
  position: absolute;
  left: -9999px;
  top: 8px;
  z-index: 40;
  padding: 8px 16px;
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--accent);
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
}
.skip-link:focus-visible {
  left: 16px;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  background: var(--bg);
  border-bottom: 1px solid var(--border);
}
.topbar-inner {
  max-width: 1320px;
  margin: 0 auto;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 24px;
}
.brand {
  display: inline-flex;
  align-items: center;
  color: var(--text);
  font-weight: 600;
  font-size: 15px;
  letter-spacing: -0.01em;
}
.brand:hover { text-decoration: none; color: var(--accent); }
.topbar-links {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
  font-size: 14px;
}
.topbar-links a {
  color: var(--text-muted);
  font-weight: 500;
  transition: color 120ms ease-out;
}
.topbar-links a:hover { color: var(--text); text-decoration: none; }

.layout {
  max-width: 1320px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr) 216px;
  gap: 32px;
  padding: 0 24px;
}
@media (max-width: 1100px) {
  .layout { grid-template-columns: 224px minmax(0, 1fr); }
  .toc { display: none; }
}
@media (max-width: 780px) {
  .topbar-inner { padding: 0 16px; }
  .layout { grid-template-columns: minmax(0, 1fr); padding: 0 16px; }
  .sidebar { position: static; height: auto; border-right: none; border-bottom: 1px solid var(--border); padding: 16px 0; }
}

.sidebar {
  position: sticky;
  top: 56px;
  height: calc(100vh - 56px);
  overflow-y: auto;
  padding: 24px 16px 32px 0;
  border-right: 1px solid var(--border);
}
.nav-section { margin-bottom: 20px; }
.nav-section-title {
  margin: 0 0 8px 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}
.nav-list { list-style: none; margin: 0; padding: 0; }
.nav-list li { margin: 4px 0; }
.nav-link {
  display: block;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 14px;
  color: var(--text-muted);
  transition: color 120ms ease-out, background-color 120ms ease-out;
}
.nav-link:hover { background: var(--bg-subtle); color: var(--text); text-decoration: none; }
.nav-link.active {
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.content {
  min-width: 0;
  padding: 32px 0 64px;
  max-width: 72ch;
}
.content h1,
.content h2,
.content h3 {
  overflow-wrap: break-word;
  min-width: 0;
  scroll-margin-top: 72px;
  text-wrap: balance;
}
.content h1 { font-size: 30px; line-height: 1.2; letter-spacing: -0.02em; margin: 0 0 12px; }
.content .lead { font-size: 17px; color: var(--text-muted); margin: 0 0 28px; line-height: 1.55; }
.content h2 { font-size: 21px; line-height: 1.3; margin: 40px 0 12px; padding-top: 16px; border-top: 1px solid var(--border); }
.content h3 { font-size: 17px; line-height: 1.35; margin: 28px 0 8px; }
.content p { margin: 0 0 16px; }
.content ul, .content ol { margin: 0 0 16px; padding-left: 24px; }
.content li { margin: 4px 0; }
.content code {
  font-family: var(--font-mono);
  font-size: 0.875em;
  background: var(--code-bg);
  padding: 0 4px;
  border-radius: 4px;
}
.content pre {
  background: var(--code-bg);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 16px;
  overflow-x: auto;
  margin: 0 0 20px;
}
.content pre code { background: transparent; padding: 0; font-size: 13.5px; line-height: 1.55; }
.table-wrap {
  width: 100%;
  overflow-x: auto;
  margin: 0 0 20px;
}
.content table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.content th, .content td {
  text-align: left;
  padding: 8px 12px;
  border-bottom: 1px solid var(--border);
}
.content th { font-weight: 600; color: var(--text-muted); font-size: 13.5px; }

.callout {
  border: 1px solid var(--callout-note-border);
  background: var(--callout-note-bg);
  color: var(--text);
  border-radius: 8px;
  padding: 16px;
  margin: 20px 0;
}
.callout-tip {
  border-color: var(--callout-tip-border);
  background: var(--callout-tip-bg);
}
.callout-tip .callout-title { color: var(--callout-tip-fg); }
.callout-warning {
  border-color: var(--callout-warning-border);
  background: var(--callout-warning-bg);
}
.callout-warning .callout-title { color: var(--callout-warning-fg); }
.callout-title { font-weight: 600; margin: 0 0 4px; font-size: 14px; color: var(--text); }
.callout-body p:last-child { margin-bottom: 0; }

.endpoint-card {
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text);
  border-radius: 8px;
  padding: 12px 16px;
  margin: 12px 0;
}
.endpoint-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; min-width: 0; }
.content .endpoint-path { font-weight: 600; background: transparent; padding: 0; overflow-wrap: anywhere; }
.content .endpoint-summary { margin: 8px 0 0; font-size: 14px; color: var(--text-muted); }
.method {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 4px;
}
.method-get { background: var(--method-get-bg); color: var(--method-get-fg); }
.method-post { background: var(--method-post-bg); color: var(--method-post-fg); }
.method-put, .method-patch { background: var(--method-put-bg); color: var(--method-put-fg); }
.method-delete { background: var(--method-delete-bg); color: var(--method-delete-fg); }
.method-ws { background: var(--method-ws-bg); color: var(--method-ws-fg); }
.auth-badge, .inline-badge {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  padding: 4px 8px;
  border-radius: 4px;
  border: 1px solid var(--border);
  color: var(--text-muted);
  margin-left: auto;
}

.toc {
  position: sticky;
  top: 56px;
  height: calc(100vh - 56px);
  overflow-y: auto;
  padding: 28px 0 32px;
  font-size: 13px;
}
.toc-title {
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}
.toc ul { list-style: none; margin: 0; padding: 0; border-left: 1px solid var(--border); }
.toc li { margin: 0; }
.toc a {
  display: block;
  padding: 4px 0 4px 12px;
  color: var(--text-muted);
  transition: color 120ms ease-out;
}
.toc a:hover { color: var(--text); text-decoration: none; }
.toc li.depth-3 a { padding-left: 24px; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

export function DocsShell({
  title,
  description,
  currentHref,
  sections,
  headings,
  children,
}: {
  title: string;
  description: string;
  currentHref: string;
  sections: NavSection[];
  headings: TocHeading[];
  children?: ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{`${title} | Shenron Docs`}</title>
        <meta name="description" content={description} />
        <link rel="stylesheet" href="/assets/docs.css" />
      </head>
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <header className="topbar">
          <div className="topbar-inner">
            <a href="/" className="brand">
              Shenron Docs
            </a>
            <nav className="topbar-links" aria-label="Top navigation">
              <a href="/api/">API</a>
              <a href="/client/">Client SDK</a>
              <a href="/server/elysia-bun/">Server</a>
              <a href="/openapi.json">OpenAPI 3.1</a>
              <a href="https://dragonballfr.com">dragonballfr.com</a>
            </nav>
          </div>
        </header>
        <div className="layout">
          <aside className="sidebar" aria-label="Documentation sidebar">
            {sections.map((section) => (
              <div className="nav-section" key={section.title}>
                <p className="nav-section-title">{section.title}</p>
                <ul className="nav-list">
                  {section.items.map((item) => (
                    <li key={item.href}>
                      <a
                        href={item.href}
                        className={`nav-link${item.href === currentHref ? " active" : ""}`}
                        aria-current={item.href === currentHref ? "page" : undefined}
                      >
                        {item.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </aside>
          <main id="main-content" className="content">
            <h1>{title}</h1>
            {description ? <p className="lead">{description}</p> : null}
            {children}
          </main>
          <aside className="toc" aria-label="On this page">
            {headings.length > 0 ? (
              <>
                <p className="toc-title">On this page</p>
                <ul>
                  {headings.map((h) => (
                    <li key={h.id} className={`depth-${h.depth}`}>
                      <a href={`#${h.id}`}>{h.text}</a>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </aside>
        </div>
      </body>
    </html>
  );
}
