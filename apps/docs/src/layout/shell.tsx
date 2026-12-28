// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import { DOCS_LOCALES, DOCS_STRINGS, LOCALE_META, localizedHref, type DocsLocale } from "../i18n";
import {
  DragonBallFourStar,
  MenuIcon,
  SearchIcon,
  ShenronWordmark,
  ThemeIcon,
} from "../components/brand";
import { DOCS_THEME_BOOT_JS } from "../assets/docs-client";

export interface NavItem {
  title: string;
  href: string;
  order: number;
}

export interface NavSection {
  key: string;
  title: string;
  items: NavItem[];
}

export interface TocHeading {
  id: string;
  text: string;
  depth: number;
}

export interface PageLink {
  title: string;
  href: string;
}

export const DOCS_CSS = `/* Hallmark: v2.0.0 | mode: read | theme: shenron-toriyama-docs | tone: technical-editorial */
/* critique: authentic Shenron Nuit/Jour Toriyama palette from packages/ui + MASTER.md, measured wordmark & 4-star sphere, Google Sans Flex + JetBrains Mono + Newsreader, zero decorative chrome */

@font-face {
  font-family: "Google Sans Flex";
  font-style: normal;
  font-weight: 1 1000;
  font-display: swap;
  src: url(/assets/fonts/google-sans-flex-latin.woff2) format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
@font-face {
  font-family: "Google Sans Flex";
  font-style: normal;
  font-weight: 1 1000;
  font-display: swap;
  src: url(/assets/fonts/google-sans-flex-latin-ext.woff2) format("woff2");
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1E00-1E9F, U+1EF2-1EFF;
}
@font-face {
  font-family: "JetBrains Mono";
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  src: url(/assets/fonts/jetbrains-mono-latin.woff2) format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
@font-face {
  font-family: "Newsreader";
  font-style: normal;
  font-weight: 200 800;
  font-display: swap;
  src: url(/assets/fonts/newsreader-latin.woff2) format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122, U+FEFF, U+FFFD;
}

:root {
  color-scheme: dark light;
  /* Shenron Nuit (default dark — measured Toriyama palette from MASTER.md & packages/ui) */
  --bg: #0a0a0a;
  --bg-subtle: #141410;
  --bg-elevated: #1c1c16;
  --border: #2a2a26;
  --border-strong: #3d3c34;
  --text: #efe9d8;
  --text-muted: #a39e90;
  --accent: #e78220;
  --accent-link: #ff9c48;
  --accent-ink: #0a0a0a;
  --accent-soft: rgba(231, 130, 32, 0.16);
  --focus-ring: #4ba8ff;
  --shenron-green: #2e9b41;
  --code-bg: #11110d;
  --backdrop: rgba(10, 10, 10, 0.76);

  --callout-note-bg: #141410;
  --callout-note-border: #33322b;
  --callout-note-fg: #efe9d8;
  --callout-tip-bg: rgba(46, 155, 65, 0.12);
  --callout-tip-border: rgba(46, 155, 65, 0.42);
  --callout-tip-fg: #4ade80;
  --callout-warning-bg: rgba(231, 130, 32, 0.12);
  --callout-warning-border: rgba(231, 130, 32, 0.44);
  --callout-warning-fg: #ff9c48;

  --method-get-bg: rgba(46, 155, 65, 0.18);
  --method-get-fg: #4ade80;
  --method-post-bg: rgba(75, 168, 255, 0.18);
  --method-post-fg: #7cc4ff;
  --method-put-bg: rgba(231, 130, 32, 0.18);
  --method-put-fg: #ff9c48;
  --method-delete-bg: rgba(241, 12, 59, 0.18);
  --method-delete-fg: #ff9593;
  --method-ws-bg: rgba(168, 85, 247, 0.18);
  --method-ws-fg: #d8b4fe;

  --font-sans: "Google Sans Flex", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-serif: "Newsreader", Georgia, "Times New Roman", serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

:root[data-theme="light"] {
  color-scheme: light;
  /* Shenron Jour (warm Toriyama manga parchment — MASTER.md) */
  --bg: #efe9d8;
  --bg-subtle: #e7dfc9;
  --bg-elevated: #fcf8ef;
  --border: #cfc5aa;
  --border-strong: #b4a889;
  --text: #131b08;
  --text-muted: #5b584f;
  --accent: #c46f1b;
  --accent-link: #844500;
  --accent-ink: #0a0a0a;
  --accent-soft: rgba(196, 111, 27, 0.15);
  --focus-ring: #087cb2;
  --shenron-green: #1b7340;
  --code-bg: #f6f1e3;
  --backdrop: rgba(19, 27, 8, 0.56);

  --callout-note-bg: #fcf8ef;
  --callout-note-border: #c5baa0;
  --callout-note-fg: #131b08;
  --callout-tip-bg: rgba(27, 115, 64, 0.1);
  --callout-tip-border: rgba(27, 115, 64, 0.38);
  --callout-tip-fg: #145c32;
  --callout-warning-bg: rgba(196, 111, 27, 0.12);
  --callout-warning-border: rgba(196, 111, 27, 0.42);
  --callout-warning-fg: #844500;

  --method-get-bg: rgba(27, 115, 64, 0.14);
  --method-get-fg: #145c32;
  --method-post-bg: rgba(8, 124, 178, 0.14);
  --method-post-fg: #075985;
  --method-put-bg: rgba(196, 111, 27, 0.15);
  --method-put-fg: #844500;
  --method-delete-bg: rgba(167, 0, 37, 0.14);
  --method-delete-fg: #a70025;
  --method-ws-bg: rgba(126, 34, 206, 0.12);
  --method-ws-fg: #6b21a8;
}

@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) {
    color-scheme: light;
    --bg: #efe9d8;
    --bg-subtle: #e7dfc9;
    --bg-elevated: #fcf8ef;
    --border: #cfc5aa;
    --border-strong: #b4a889;
    --text: #131b08;
    --text-muted: #5b584f;
    --accent: #c46f1b;
    --accent-link: #844500;
    --accent-ink: #0a0a0a;
    --accent-soft: rgba(196, 111, 27, 0.15);
    --focus-ring: #087cb2;
    --shenron-green: #1b7340;
    --code-bg: #f6f1e3;
    --backdrop: rgba(19, 27, 8, 0.56);
    --callout-note-bg: #fcf8ef;
    --callout-note-border: #c5baa0;
    --callout-note-fg: #131b08;
    --callout-tip-bg: rgba(27, 115, 64, 0.1);
    --callout-tip-border: rgba(27, 115, 64, 0.38);
    --callout-tip-fg: #145c32;
    --callout-warning-bg: rgba(196, 111, 27, 0.12);
    --callout-warning-border: rgba(196, 111, 27, 0.42);
    --callout-warning-fg: #844500;
    --method-get-bg: rgba(27, 115, 64, 0.14);
    --method-get-fg: #145c32;
    --method-post-bg: rgba(8, 124, 178, 0.14);
    --method-post-fg: #075985;
    --method-put-bg: rgba(196, 111, 27, 0.15);
    --method-put-fg: #844500;
    --method-delete-bg: rgba(167, 0, 37, 0.14);
    --method-delete-fg: #a70025;
    --method-ws-bg: rgba(126, 34, 206, 0.12);
    --method-ws-fg: #6b21a8;
  }
}

html[lang="ja"] {
  --font-sans: "Google Sans Flex", system-ui, sans-serif;
}

* { box-sizing: border-box; }
html {
  overflow-x: clip;
  scrollbar-color: var(--border-strong) transparent;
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
  color: var(--accent-link);
  text-decoration: none;
  text-underline-offset: 0.2em;
}
a:hover { text-decoration: underline; }
a:active,
button:active,
summary:active {
  opacity: 0.8;
}
button:disabled,
input:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}
a:focus-visible,
button:focus-visible,
input:focus-visible,
summary:focus-visible,
[tabindex]:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
  border-radius: 4px;
}

.skip-link {
  position: absolute;
  left: -9999px;
  top: 8px;
  z-index: 60;
  padding: 8px 16px;
  background: var(--bg-elevated);
  color: var(--text);
  border: 1px solid var(--accent);
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
}
.skip-link:focus-visible {
  left: 16px;
}

/* Header */
.topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  background: var(--bg);
  border-bottom: 1px solid var(--border);
}
.topbar-inner {
  max-width: 1400px;
  margin: 0 auto;
  min-height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 24px;
}
.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: var(--text);
  flex-shrink: 0;
}
.brand:hover { text-decoration: none; }
.brand-wordmark {
  height: 32px;
  width: auto;
  display: block;
}
.brand-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--accent);
  color: var(--accent-ink);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}
.topbar-links {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 14px;
}
.topbar-links a {
  color: var(--text-muted);
  font-weight: 500;
  white-space: nowrap;
  transition: color 120ms ease-out;
}
.topbar-links a:hover,
.topbar-links a.active {
  color: var(--text);
  text-decoration: none;
}
.topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.search-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 4px 12px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-muted);
  font-family: var(--font-sans);
  font-size: 13.5px;
  cursor: pointer;
  transition: border-color 120ms ease-out, color 120ms ease-out;
}
.search-trigger:hover {
  border-color: var(--accent);
  color: var(--text);
}
.search-kbd {
  font-family: var(--font-mono);
  font-size: 11px;
  padding: 4px 8px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text-muted);
}

.lang-switcher {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-subtle);
  padding: 4px;
  gap: 4px;
}
.lang-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  min-height: 32px;
  padding: 0 8px;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-muted);
  transition: background-color 120ms ease-out, color 120ms ease-out;
}
.lang-link:hover {
  color: var(--text);
  text-decoration: none;
}
.lang-link.active {
  background: var(--accent);
  color: var(--accent-ink);
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  min-height: 36px;
  padding: 0 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text);
  cursor: pointer;
  transition: border-color 120ms ease-out;
}
.icon-btn:hover {
  border-color: var(--accent);
}
.mobile-only {
  display: none;
}

/* 3-Column Layout */
.layout {
  max-width: 1400px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 268px minmax(0, 1fr) 224px;
  gap: 32px;
  padding: 0 24px;
}
@media (max-width: 1160px) {
  .layout { grid-template-columns: 244px minmax(0, 1fr); }
  .toc { display: none; }
}
@media (max-width: 960px) {
  .topbar-links { display: none; }
}
@media (max-width: 820px) {
  .topbar-inner { padding: 8px 16px; }
  .brand-wordmark { height: 26px; }
  .search-trigger-label, .search-kbd { display: none; }
  .mobile-only { display: inline-flex; }
  .layout { grid-template-columns: minmax(0, 1fr); padding: 0 16px; gap: 0; }
  .sidebar {
    display: none;
    position: static;
    height: auto;
    border-right: none;
    border-bottom: 1px solid var(--border);
    padding: 16px 0;
  }
  .sidebar.is-open { display: block; }
}

/* Sidebar */
.sidebar {
  position: sticky;
  top: 64px;
  height: calc(100vh - 64px);
  overflow-y: auto;
  padding: 24px 16px 40px 0;
  border-right: 1px solid var(--border);
}
.nav-section { margin-bottom: 24px; }
.nav-section-title {
  margin: 0 0 8px 12px;
  font-size: 13px;
  font-weight: 700;
  color: var(--accent-link);
}
.nav-list { list-style: none; margin: 0; padding: 0; }
.nav-list li { margin: 4px 0; }
.nav-link {
  display: block;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 14px;
  line-height: 1.4;
  color: var(--text-muted);
  transition: color 120ms ease-out, background-color 120ms ease-out;
}
.nav-link:hover {
  background: var(--bg-subtle);
  color: var(--text);
  text-decoration: none;
}
.nav-link.active {
  background: var(--accent-soft);
  color: var(--accent-link);
  font-weight: 600;
}

/* Main Content */
.content {
  min-width: 0;
  padding: 32px 0 64px;
  max-width: 74ch;
}
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px;
  font-size: 13.5px;
  color: var(--text-muted);
}
.breadcrumb-sep { color: var(--border-strong); }
.content h1,
.content h2,
.content h3 {
  overflow-wrap: break-word;
  min-width: 0;
  scroll-margin-top: 80px;
  text-wrap: balance;
  font-variation-settings: "ROND" 100;
}
.content h1 {
  font-size: 32px;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.02em;
  margin: 0 0 12px;
}
.content .lead {
  font-size: 17px;
  color: var(--text-muted);
  margin: 0 0 28px;
  line-height: 1.6;
}
.content h2 {
  position: relative;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
  margin: 40px 0 12px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
}
.content h3 {
  position: relative;
  font-size: 17.5px;
  font-weight: 700;
  line-height: 1.35;
  margin: 28px 0 8px;
}
.heading-anchor {
  margin-right: 8px;
  color: var(--border-strong);
  font-weight: 500;
  text-decoration: none;
}
.heading-anchor:hover {
  color: var(--text-muted);
  text-decoration: none;
}
.content p { margin: 0 0 16px; }
.content ul, .content ol { margin: 0 0 16px; padding-left: 24px; }
.content li { margin: 4px 0; }
.content blockquote {
  margin: 20px 0;
  padding: 16px 20px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg-elevated);
  font-family: var(--font-serif);
  font-size: 17px;
  color: var(--text);
}
.content blockquote p:last-child { margin-bottom: 0; }
.content code {
  font-family: var(--font-mono);
  font-size: 0.875em;
  background: var(--code-bg);
  border: 1px solid var(--border);
  padding: 0 4px;
  border-radius: 4px;
}
.content pre {
  position: relative;
  background: var(--code-bg);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px 20px;
  overflow-x: auto;
  margin: 0 0 20px;
}
.content pre code {
  background: transparent;
  border: none;
  padding: 0;
  font-size: 13.5px;
  line-height: 1.6;
}
.copy-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 4px 12px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  color: var(--text-muted);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 120ms ease-out, color 120ms ease-out;
}
.copy-btn:hover {
  border-color: var(--accent);
  color: var(--text);
}
.copy-btn.copied {
  border-color: var(--shenron-green);
  color: var(--callout-tip-fg);
}

/* Tables */
.table-wrap {
  width: 100%;
  overflow-x: auto;
  margin: 0 0 24px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg);
}
.content table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.content th, .content td {
  text-align: left;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
  vertical-align: top;
}
.content tr:last-child td { border-bottom: none; }
.content th {
  font-weight: 600;
  color: var(--text);
  background: var(--bg-elevated);
  font-size: 13.5px;
}

/* Cards & Stats */
.card-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin: 20px 0 28px;
}
@media (max-width: 640px) {
  .card-grid { grid-template-columns: minmax(0, 1fr); }
}
.link-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 20px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text);
  transition: border-color 140ms ease-out, background-color 140ms ease-out;
}
.link-card:hover {
  border-color: var(--accent);
  background: var(--bg-elevated);
  text-decoration: none;
}
.link-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.link-card-title {
  font-weight: 700;
  font-size: 15.5px;
  color: var(--text);
}
.link-card-meta {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--accent-link);
  white-space: nowrap;
}
.link-card-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-muted);
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin: 20px 0 28px;
}
@media (max-width: 680px) {
  .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-elevated);
}
.stat-value {
  font-size: 24px;
  font-weight: 800;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
  color: var(--accent-link);
}
.stat-label {
  font-size: 13px;
  color: var(--text-muted);
}

/* Callouts */
.callout {
  border: 1px solid var(--callout-note-border);
  background: var(--callout-note-bg);
  color: var(--text);
  border-radius: 12px;
  padding: 16px 20px;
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
.callout-title { font-weight: 700; margin: 0 0 8px; font-size: 14px; color: var(--callout-note-fg); }
.callout-body p:last-child { margin-bottom: 0; }

/* Endpoints */
.endpoint-card {
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  color: var(--text);
  border-radius: 8px;
  padding: 12px 16px;
  margin: 12px 0;
}
.endpoint-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; min-width: 0; }
.content .endpoint-path {
  font-weight: 600;
  background: transparent;
  border: none;
  padding: 0;
  overflow-wrap: anywhere;
}
.endpoint-host { color: var(--text-muted); font-weight: 400; }
.content .endpoint-summary { margin: 8px 0 0; font-size: 14px; color: var(--text-muted); }
.method {
  display: inline-block;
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
  display: inline-block;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  padding: 4px 8px;
  border-radius: 4px;
  border: 1px solid var(--border);
  color: var(--text-muted);
  margin-left: auto;
}

/* Prev / Next pagination */
.pager {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 48px;
  padding-top: 24px;
  border-top: 1px solid var(--border);
}
@media (max-width: 600px) {
  .pager { grid-template-columns: minmax(0, 1fr); }
}
.pager-link {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text);
  transition: border-color 140ms ease-out;
}
.pager-link:hover {
  border-color: var(--accent);
  text-decoration: none;
}
.pager-next { text-align: right; }
.pager-kicker { font-size: 12.5px; color: var(--text-muted); }
.pager-title { font-size: 15px; font-weight: 700; color: var(--accent-link); }

.edit-row {
  margin-top: 20px;
  font-size: 13.5px;
  color: var(--text-muted);
}

/* TOC */
.toc {
  position: sticky;
  top: 64px;
  height: calc(100vh - 64px);
  overflow-y: auto;
  padding: 28px 0 32px;
  font-size: 13px;
}
.toc-title {
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 700;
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

/* Footer */
.site-footer {
  border-top: 1px solid var(--border);
  background: var(--bg-subtle);
  margin-top: 40px;
}
.footer-inner {
  max-width: 1400px;
  margin: 0 auto;
  padding: 40px 24px 32px;
  display: grid;
  grid-template-columns: 1.5fr 1fr 1fr 1fr;
  gap: 32px;
}
@media (max-width: 900px) {
  .footer-inner { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 560px) {
  .footer-inner { grid-template-columns: minmax(0, 1fr); padding: 32px 16px; }
}
.footer-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: var(--text);
  font-size: 22px;
  font-weight: 800;
}
.footer-brand:hover { text-decoration: none; }
.footer-brand-fr { color: var(--accent); }
.footer-tagline {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-muted);
  max-width: 38ch;
}
.footer-col-title {
  margin: 0 0 12px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--text);
}
.footer-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.footer-list li { margin: 8px 0; }
.footer-list a {
  font-size: 14px;
  color: var(--text-muted);
}
.footer-list a:hover { color: var(--text); }
.footer-bottom {
  max-width: 1400px;
  margin: 0 auto;
  padding: 16px 24px 28px;
  border-top: 1px solid var(--border);
  font-size: 13px;
  color: var(--text-muted);
}

/* Search Modal */
.search-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: var(--backdrop);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 72px 16px 24px;
}
.search-backdrop[hidden] { display: none; }
.search-dialog {
  position: static;
  margin: 0;
  padding: 0;
  width: 100%;
  max-width: 640px;
  background: var(--bg-elevated);
  color: var(--text);
  border: 1px solid var(--border-strong);
  border-radius: 16px;
  overflow: hidden;
}
.search-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
}
.search-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--text);
  font-family: var(--font-sans);
  font-size: 16px;
  padding: 4px 0;
  outline: none;
}
.search-input::placeholder { color: var(--text-muted); }
.search-results {
  list-style: none;
  margin: 0;
  padding: 8px;
  max-height: 420px;
  overflow-y: auto;
}
.search-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border-radius: 8px;
  color: var(--text);
}
.search-item:hover,
.search-item.is-active {
  background: var(--accent-soft);
  text-decoration: none;
}
.search-item-meta {
  font-size: 12px;
  color: var(--accent-link);
  font-weight: 600;
}
.search-item-title {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--text);
}
.search-item-desc {
  font-size: 13px;
  color: var(--text-muted);
}
.search-empty {
  padding: 24px 16px;
  text-align: center;
  font-size: 14px;
  color: var(--text-muted);
}
.search-footer {
  padding: 12px 16px;
  border-top: 1px solid var(--border);
  font-size: 12px;
  color: var(--text-muted);
}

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
  locale,
  slugPath,
  title,
  description,
  sectionKey,
  sectionTitle,
  currentHref,
  sections,
  headings,
  prev,
  next,
  githubPath,
  keywords,
  dateModified,
  isNotFound = false,
  children,
}: {
  locale: DocsLocale;
  slugPath: string;
  title: string;
  description: string;
  sectionKey?: string;
  sectionTitle: string;
  currentHref: string;
  sections: NavSection[];
  headings: TocHeading[];
  prev?: PageLink;
  next?: PageLink;
  githubPath?: string;
  keywords?: readonly string[];
  dateModified?: string;
  isNotFound?: boolean;
  children?: ReactNode;
}) {
  const s = DOCS_STRINGS[locale];
  const meta = LOCALE_META[locale];
  const homeHref = localizedHref(locale, "");
  const homeUrl = `https://docs.dragonballfr.com${homeHref}`;
  const canonicalUrl = `https://docs.dragonballfr.com${localizedHref(locale, slugPath)}`;
  const ogImageUrl = "https://dragonballfr.com/opengraph-image";
  const isHome = !isNotFound && slugPath === "";
  const pageTitle = isHome ? s.homeTitle : `${title} — Shenron Docs | DBFR`;
  const alternateLocales = DOCS_LOCALES.filter((loc) => loc !== locale);

  const mergedKeywords: string[] = [];
  const seenKeywords = new Set<string>();
  for (const kw of [...(keywords ?? []), ...s.defaultKeywords]) {
    const cleaned = kw.trim();
    const low = cleaned.toLowerCase();
    if (!cleaned || seenKeywords.has(low)) continue;
    seenKeywords.add(low);
    mergedKeywords.push(cleaned);
  }
  const keywordsContent = mergedKeywords.join(", ");

  const activeSection = sections.find(
    (sec) => (sectionKey && sec.key === sectionKey) || (sectionTitle && sec.title === sectionTitle),
  );
  const sectionLandingHref =
    activeSection?.items.find((item) => item.href !== homeHref)?.href ?? activeSection?.items[0]?.href;
  const sectionLandingUrl = sectionLandingHref
    ? `https://docs.dragonballfr.com${sectionLandingHref}`
    : undefined;
  const isSectionLanding = Boolean(sectionLandingUrl && sectionLandingUrl === canonicalUrl);

  const breadcrumbItems: Array<{ "@type": string; position: number; name: string; item: string }> =
    [{ "@type": "ListItem", position: 1, name: "Shenron Docs", item: homeUrl }];
  if (!isHome && !isNotFound) {
    if (sectionTitle && sectionLandingUrl && sectionLandingUrl !== homeUrl) {
      breadcrumbItems.push({
        "@type": "ListItem",
        position: 2,
        name: sectionTitle,
        item: sectionLandingUrl,
      });
      if (!isSectionLanding) {
        breadcrumbItems.push({
          "@type": "ListItem",
          position: 3,
          name: title,
          item: canonicalUrl,
        });
      }
    } else {
      breadcrumbItems.push({
        "@type": "ListItem",
        position: 2,
        name: title,
        item: canonicalUrl,
      });
    }
  }

  const publisher = {
    "@type": "Organization",
    name: "DBFR — Dragon Ball FR",
    url: "https://dragonballfr.com",
    logo: {
      "@type": "ImageObject",
      url: "https://docs.dragonballfr.com/icon.svg",
    },
  };
  const author = {
    "@type": "Organization",
    name: "DBFR — Dragon Ball FR",
    url: "https://dragonballfr.com",
  };
  const modifiedDate = dateModified ?? new Date().toISOString().slice(0, 10);

  const isApiPage = isHome || slugPath === "api" || slugPath.startsWith("api/");
  const isSoftwarePage =
    isHome ||
    slugPath === "client" ||
    slugPath.startsWith("client/") ||
    slugPath === "api/mcp" ||
    slugPath.startsWith("api/mcp/") ||
    slugPath === "plugins" ||
    slugPath.startsWith("plugins/");

  const graph: Array<Record<string, unknown>> = [
    isHome
      ? {
          "@type": "WebSite",
          name: s.siteTitle,
          url: homeUrl,
          inLanguage: meta.htmlLang,
          description,
          image: ogImageUrl,
          keywords: keywordsContent,
          publisher,
        }
      : {
          "@type": "TechArticle",
          headline: title,
          description,
          url: canonicalUrl,
          mainEntityOfPage: {
            "@type": "WebPage",
            "@id": canonicalUrl,
          },
          inLanguage: meta.htmlLang,
          image: ogImageUrl,
          ...(sectionTitle ? { articleSection: sectionTitle } : {}),
          keywords: keywordsContent,
          dateModified: modifiedDate,
          author,
          isPartOf: {
            "@type": "WebSite",
            name: s.siteTitle,
            url: homeUrl,
          },
          publisher,
        },
    {
      "@type": "BreadcrumbList",
      itemListElement: breadcrumbItems,
    },
  ];

  if (isApiPage) {
    graph.push({
      "@type": "WebAPI",
      name: "Shenron Dragon Ball API",
      description,
      url: "https://api.dragonballfr.com",
      documentation: isHome ? homeUrl : canonicalUrl,
      termsOfService: "https://dragonballfr.com",
      provider: publisher,
    });
  }

  if (isSoftwarePage) {
    const appName =
      slugPath === "api/mcp" || slugPath.startsWith("api/mcp/")
        ? "Shenron Public MCP Server"
        : slugPath === "plugins" || slugPath.startsWith("plugins/")
          ? "Shenron AI Plugins"
          : "@aphrody/shenron-client";
    graph.push({
      "@type": "SoftwareApplication",
      name: appName,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Cross-platform",
      url: isHome ? homeUrl : canonicalUrl,
      description,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "EUR",
      },
      author,
      publisher,
    });
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": graph,
  };
  const jsonLdScript = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
  const speculationRulesScript = JSON.stringify({
    prefetch: [
      {
        tag: "shenron-docs-prefetch",
        where: {
          and: [
            { href_matches: "/*" },
            { not: { href_matches: "/openapi.json" } },
            { not: { href_matches: "/llms.txt" } },
            { not: { href_matches: "/robots.txt" } },
            { not: { href_matches: "/sitemap.xml" } },
            { not: { href_matches: "/health" } },
            { not: { href_matches: "/404*" } },
            { not: { href_matches: "/assets/*" } },
            { not: { selector_matches: "[rel~=nofollow]" } },
          ],
        },
        eagerness: "moderate",
      },
    ],
  }).replace(/</g, "\\u003c");

  return (
    <html
      lang={meta.htmlLang}
      data-locale={locale}
      data-copy-label={s.copyCode}
      data-copied-label={s.copiedCode}
      data-no-results={s.searchNoResults}
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{pageTitle}</title>
        <meta name="description" content={description} />
        <meta name="keywords" content={keywordsContent} />
        <meta
          name="robots"
          content={
            isNotFound
              ? "noindex, nofollow"
              : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
          }
        />
        <meta name="theme-color" content="#0b0f19" />
        <link rel="icon" type="image/svg+xml" href="/icon.svg" />
        {!isNotFound ? (
          <>
            <link rel="canonical" href={canonicalUrl} />
            {DOCS_LOCALES.map((loc) => (
              <link
                key={loc}
                rel="alternate"
                hrefLang={loc}
                href={`https://docs.dragonballfr.com${localizedHref(loc, slugPath)}`}
              />
            ))}
            <link
              rel="alternate"
              hrefLang="x-default"
              href={`https://docs.dragonballfr.com${localizedHref("fr", slugPath)}`}
            />
          </>
        ) : null}
        <link rel="alternate" type="text/plain" title="llms.txt" href="/llms.txt" />
        <meta property="og:type" content={isHome ? "website" : "article"} />
        <meta property="og:site_name" content="Shenron Docs — DBFR" />
        <meta property="og:locale" content={meta.ogLocale} />
        {alternateLocales.map((loc) => (
          <meta
            key={`og-locale-${loc}`}
            property="og:locale:alternate"
            content={LOCALE_META[loc].ogLocale}
          />
        ))}
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={description} />
        {!isNotFound ? <meta property="og:url" content={canonicalUrl} /> : null}
        <meta property="og:image" content={ogImageUrl} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content={s.ogImageAlt} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={pageTitle} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={ogImageUrl} />
        <meta name="twitter:image:alt" content={s.ogImageAlt} />
        {!isNotFound ? (
          <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript }} />
            <script
              type="speculationrules"
              dangerouslySetInnerHTML={{ __html: speculationRulesScript }}
            />
          </>
        ) : null}
        <link rel="stylesheet" href="/assets/docs.css" />
        <script dangerouslySetInnerHTML={{ __html: DOCS_THEME_BOOT_JS }} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">
          {s.skipToContent}
        </a>
        <header className="topbar">
          <div className="topbar-inner">
            <div className="topbar-left">
              <button
                id="mobile-menu-toggle"
                type="button"
                className="icon-btn mobile-only"
                aria-label={s.menuOpen}
                aria-expanded="false"
                aria-controls="docs-sidebar"
              >
                <MenuIcon />
              </button>
              <a href={homeHref} className="brand" aria-label={s.siteTitle}>
                <ShenronWordmark />
                <span className="brand-pill">{s.docsBadge}</span>
              </a>
            </div>

            <nav className="topbar-links" aria-label={s.topNavLabel}>
              <a
                href={localizedHref(locale, "api")}
                className={slugPath.startsWith("api") ? "active" : undefined}
              >
                {s.navApi}
              </a>
              <a
                href={localizedHref(locale, "api/mcp")}
                className={slugPath === "api/mcp" ? "active" : undefined}
              >
                {s.navMcp}
              </a>
              <a
                href={localizedHref(locale, "client")}
                className={
                  slugPath.startsWith("client") || slugPath.startsWith("plugins")
                    ? "active"
                    : undefined
                }
              >
                {s.navSdk}
              </a>
              <a
                href={localizedHref(locale, "corpus")}
                className={slugPath.startsWith("corpus") ? "active" : undefined}
              >
                {s.navCorpus}
              </a>
              <a href="/openapi.json">{s.navOpenApi}</a>
              <a href="https://dragonballfr.com">{s.navSite}</a>
            </nav>

            <div className="topbar-actions">
              <button
                id="search-open"
                type="button"
                className="search-trigger"
                aria-label={s.searchButton}
              >
                <SearchIcon />
                <span className="search-trigger-label">{s.searchButton}</span>
                <span className="search-kbd">Ctrl K</span>
              </button>

              <nav className="lang-switcher" aria-label={s.langSwitcherLabel}>
                {DOCS_LOCALES.map((loc) => (
                  <a
                    key={loc}
                    href={localizedHref(loc, slugPath)}
                    hrefLang={loc}
                    lang={loc}
                    title={LOCALE_META[loc].nativeName}
                    className={`lang-link${loc === locale ? " active" : ""}`}
                    aria-current={loc === locale ? "true" : undefined}
                  >
                    {LOCALE_META[loc].shortLabel}
                  </a>
                ))}
              </nav>

              <button
                id="theme-toggle"
                type="button"
                className="icon-btn"
                aria-label={s.themeToggleLabel}
                title={s.themeToggleLabel}
              >
                <ThemeIcon />
              </button>
            </div>
          </div>
        </header>

        <div className="layout">
          <aside id="docs-sidebar" className="sidebar" aria-label={s.sidebarLabel}>
            {sections.map((section) => (
              <div className="nav-section" key={section.key}>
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
            {sectionTitle ? (
              <div className="breadcrumb">
                <a href={homeHref}>Shenron Docs</a>
                <span className="breadcrumb-sep" aria-hidden="true">
                  /
                </span>
                <span>{sectionTitle}</span>
              </div>
            ) : null}
            <h1>{title}</h1>
            {description ? <p className="lead">{description}</p> : null}
            {children}

            {prev || next ? (
              <nav className="pager" aria-label="Pagination">
                {prev ? (
                  <a className="pager-link" href={prev.href}>
                    <span className="pager-kicker">{s.prevPage}</span>
                    <span className="pager-title">{prev.title}</span>
                  </a>
                ) : (
                  <div />
                )}
                {next ? (
                  <a className="pager-link pager-next" href={next.href}>
                    <span className="pager-kicker">{s.nextPage}</span>
                    <span className="pager-title">{next.title}</span>
                  </a>
                ) : null}
              </nav>
            ) : null}

            {githubPath ? (
              <p className="edit-row">
                <a
                  href={`https://github.com/aphrody-labs/shenron/blob/main/${githubPath}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {s.editOnGithub}
                </a>
              </p>
            ) : null}
          </main>

          <aside className="toc" aria-label={s.tocLabel}>
            {headings.length > 0 ? (
              <>
                <p className="toc-title">{s.tocTitle}</p>
                <ul>
                  {headings.map((h) => (
                    <li key={`${h.depth}-${h.id}`} className={`depth-${h.depth}`}>
                      <a href={`#${h.id}`}>{h.text}</a>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </aside>
        </div>

        <footer className="site-footer">
          <div className="footer-inner">
            <div>
              <a href={homeHref} className="footer-brand" aria-label="DBFR">
                <span>DB</span>
                <span className="footer-brand-fr">FR</span>
                <DragonBallFourStar size={22} />
              </a>
              <p className="footer-tagline">{s.footer.tagline}</p>
            </div>

            <div>
              <p className="footer-col-title">{s.footer.colDocs}</p>
              <ul className="footer-list">
                <li>
                  <a href={localizedHref(locale, "quickstart")}>{s.sections["getting-started"]}</a>
                </li>
                <li>
                  <a href={localizedHref(locale, "api")}>{s.sections["api-reference"]}</a>
                </li>
                <li>
                  <a href={localizedHref(locale, "client")}>{s.sections["sdk-plugins"]}</a>
                </li>
                <li>
                  <a href={localizedHref(locale, "server/elysia-bun")}>
                    {s.sections["server-runtime"]}
                  </a>
                </li>
                <li>
                  <a href={localizedHref(locale, "corpus")}>{s.sections.corpus}</a>
                </li>
              </ul>
            </div>

            <div>
              <p className="footer-col-title">{s.footer.colEcosystem}</p>
              <ul className="footer-list">
                <li>
                  <a href="https://dragonballfr.com/wiki">{s.footer.links.wiki}</a>
                </li>
                <li>
                  <a href="https://tv.dragonballfr.com/">{s.footer.links.tv}</a>
                </li>
                <li>
                  <a href="https://dragonballfr.com/.well-known/mcp.json">{s.footer.links.mcp}</a>
                </li>
                <li>
                  <a href="https://github.com/aphrody-labs/shenron-plugin">
                    {s.footer.links.pluginOpen}
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="footer-col-title">{s.footer.colResources}</p>
              <ul className="footer-list">
                <li>
                  <a href="https://github.com/aphrody-labs/shenron">{s.footer.links.github}</a>
                </li>
                <li>
                  <a href="/openapi.json">{s.footer.links.openApi}</a>
                </li>
                <li>
                  <a href="/llms.txt">{s.footer.links.llmsTxt}</a>
                </li>
                <li>
                  <a href="/sitemap.xml">sitemap.xml</a>
                </li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">{s.footer.legal}</div>
        </footer>

        <div id="search-modal" className="search-backdrop" hidden>
          <dialog className="search-dialog" open aria-label={s.searchButton}>
            <div className="search-header">
              <SearchIcon />
              <input
                id="search-input"
                type="search"
                className="search-input"
                placeholder={s.searchPlaceholder}
                autoComplete="off"
              />
              <button
                id="search-close"
                type="button"
                className="icon-btn"
                aria-label={s.searchClose}
              >
                Esc
              </button>
            </div>
            <ul id="search-results" className="search-results" />
            <div className="search-footer">{s.searchHint}</div>
          </dialog>
        </div>

        <script src="/assets/docs.js" defer />
      </body>
    </html>
  );
}
