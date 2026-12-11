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

export const DOCS_CSS = `
:root {
  color-scheme: light dark;
  --bg: #ffffff;
  --bg-subtle: #f8f9fb;
  --border: #e5e7eb;
  --text: #111827;
  --text-muted: #4b5563;
  --accent: #d97706;
  --accent-soft: rgba(217, 119, 6, 0.1);
  --code-bg: #f3f4f6;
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
    --accent-soft: rgba(245, 158, 11, 0.12);
    --code-bg: #161a23;
  }
}
* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
  font-size: 15px;
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }

.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  background: var(--bg);
  border-bottom: 1px solid var(--border);
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--text);
  font-weight: 600;
  font-size: 15px;
  letter-spacing: -0.01em;
}
.brand-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--accent);
}
.topbar-links {
  display: flex;
  align-items: center;
  gap: 18px;
  font-size: 13.5px;
}
.topbar-links a { color: var(--text-muted); font-weight: 500; }
.topbar-links a:hover { color: var(--text); text-decoration: none; }

.layout {
  max-width: 1380px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 256px minmax(0, 1fr) 220px;
  gap: 32px;
  padding: 0 24px;
}
@media (max-width: 1100px) {
  .layout { grid-template-columns: 230px minmax(0, 1fr); }
  .toc { display: none; }
}
@media (max-width: 780px) {
  .layout { grid-template-columns: 1fr; padding: 0 16px; }
  .sidebar { position: static; height: auto; border-right: none; border-bottom: 1px solid var(--border); padding-bottom: 16px; }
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
  margin: 0 0 8px 10px;
  font-size: 11.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
}
.nav-list { list-style: none; margin: 0; padding: 0; }
.nav-list li { margin: 2px 0; }
.nav-link {
  display: block;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 13.5px;
  color: var(--text-muted);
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
  max-width: 780px;
}
.content h1 { font-size: 30px; line-height: 1.2; letter-spacing: -0.02em; margin: 0 0 12px; }
.content .lead { font-size: 16px; color: var(--text-muted); margin: 0 0 28px; }
.content h2 { font-size: 20px; margin: 36px 0 12px; padding-top: 12px; border-top: 1px solid var(--border); }
.content h3 { font-size: 16px; margin: 24px 0 8px; }
.content p { margin: 0 0 14px; }
.content ul, .content ol { margin: 0 0 16px; padding-left: 22px; }
.content li { margin: 4px 0; }
.content code {
  font-family: var(--font-mono);
  font-size: 13px;
  background: var(--code-bg);
  padding: 2px 5px;
  border-radius: 4px;
}
.content pre {
  background: var(--code-bg);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 14px 16px;
  overflow-x: auto;
  margin: 0 0 18px;
}
.content pre code { background: transparent; padding: 0; font-size: 13px; line-height: 1.55; }
.content table {
  width: 100%;
  border-collapse: collapse;
  margin: 0 0 20px;
  font-size: 13.5px;
}
.content th, .content td {
  text-align: left;
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
}
.content th { font-weight: 600; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; }

.callout {
  border: 1px solid var(--border);
  border-left: 3px solid var(--accent);
  background: var(--bg-subtle);
  border-radius: 6px;
  padding: 12px 16px;
  margin: 18px 0;
}
.callout-title { font-weight: 600; margin: 0 0 4px; font-size: 13.5px; }
.callout-body p:last-child { margin-bottom: 0; }

.endpoint-card {
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  border-radius: 8px;
  padding: 12px 14px;
  margin: 12px 0;
}
.endpoint-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.endpoint-path { font-weight: 600; background: transparent !important; padding: 0 !important; }
.endpoint-summary { margin: 6px 0 0 !important; font-size: 13.5px; color: var(--text-muted); }
.method {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
  letter-spacing: 0.04em;
}
.method-get { background: rgba(16, 185, 129, 0.14); color: #059669; }
.method-post { background: rgba(59, 130, 246, 0.14); color: #2563eb; }
.method-put, .method-patch { background: rgba(245, 158, 11, 0.14); color: #d97706; }
.method-delete { background: rgba(239, 68, 68, 0.14); color: #dc2626; }
.method-ws { background: rgba(139, 92, 246, 0.14); color: #7c3aed; }
.auth-badge, .inline-badge {
  font-family: var(--font-mono);
  font-size: 11px;
  padding: 2px 6px;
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
  font-size: 12.5px;
}
.toc-title {
  margin: 0 0 10px;
  font-size: 11.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
}
.toc ul { list-style: none; margin: 0; padding: 0; border-left: 1px solid var(--border); }
.toc li { margin: 0; }
.toc a {
  display: block;
  padding: 4px 0 4px 12px;
  color: var(--text-muted);
}
.toc a:hover { color: var(--text); text-decoration: none; }
.toc li.depth-3 a { padding-left: 22px; }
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
        <title>{`${title} — Shenron Docs`}</title>
        <meta name="description" content={description} />
        <link rel="stylesheet" href="/assets/docs.css" />
      </head>
      <body>
        <header className="topbar">
          <a href="/" className="brand">
            <span className="brand-dot" aria-hidden="true" />
            <span>Shenron Docs</span>
          </a>
          <nav className="topbar-links" aria-label="Top navigation">
            <a href="/api/">API</a>
            <a href="/client/">Client SDK</a>
            <a href="/server/elysia-bun/">Server</a>
            <a href="/openapi.json">OpenAPI 3.1</a>
            <a href="https://dragonballfr.com">dragonballfr.com</a>
          </nav>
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
                      >
                        {item.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </aside>
          <main className="content">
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
