// SPDX-License-Identifier: Apache-2.0
/**
 * Complete CSS design system for the Bun SSR Real-Time CDN Frame-Driven Living UI.
 *
 * Grounded in:
 *  - `replica/design/tokens.css`
 *  - `replica/design/themes-3modes.css` (Neutre, Goku SSG, Beerus)
 *  - `.agents/skills/impeccable/reference/craft-floor.md`:
 *      * ZERO eyebrow kickers above headings
 *      * ZERO gradient text
 *      * ZERO emoji
 *      * ZERO nested cards
 *      * ZERO one-sided border accent bars
 *      * Custom scrollbars, ::selection, caret-color, tabular-nums, underline-offset
 *      * >= 44px touch targets & double-ring :focus-visible
 *      * prefers-reduced-motion: reduce honored
 */

export const LIVING_UI_CSS = `
@font-face {
  font-family: "Google Sans Flex";
  src: url("/fonts/google-sans-flex.woff2") format("woff2"),
       url("/fonts/google-sans-flex/7e93aa08665b6bd5.woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: "JetBrains Mono";
  src: url("/fonts/jetbrains-mono/83c005d49d8a6a50.woff2") format("woff2");
  font-weight: 400 700;
  font-style: normal;
  font-display: swap;
}

:root,
[data-shenron-theme="neutral"],
[data-episode-theme="neutral"] {
  color-scheme: dark;
  /* Authentic Dragon Ball FR Toriyama palette (packages/ui/src/tokens.ts) */
  --dbz-bg: #0a0a0a;
  --dbz-card: #141410;
  --dbz-border: #2a2a26;
  --dbz-orange: #e78220;
  --dbz-orange-dark: #c46f1b;
  --dbz-yellow: #fefd03;
  --dbz-red: #f10c3b;
  --dbz-green: #2e9b41;
  --dbz-ki: #4ba8ff;
  --dbz-encre: #131b08;
  --dbz-os: #efe9d8;

  --sr-bg: #0a0a0a;
  --sr-surface: #141410;
  --sr-surface-high: #1e1e18;
  --sr-border: #2a2a26;
  --sr-border-input: #5a5a50;
  --sr-text: #efe9d8;
  --sr-text-muted: #b8b29e;
  --sr-accent: #e78220;
  --sr-on-accent: #0a0a0a;
  --sr-accent-gold: #fefd03;
  --sr-accent-sky: #4ba8ff;
  --sr-accent-playback: #f10c3b;
  --sr-on-playback: #ffffff;
  --sr-cta-primary: #e78220;
  --sr-on-cta-primary: #0a0a0a;
  --sr-selection-bg: #e78220;
  --sr-danger: #f10c3b;
  --sr-success: #2e9b41;

  --tv-bg: #0a0a0a;
  --tv-surface: #141410;
  --tv-elevated: #1e1e18;
  --tv-border: #2a2a26;
  --tv-text: #efe9d8;
  --tv-muted: #b8b29e;
  --tv-accent: #e78220;
  --tv-accent-secondary: #4ba8ff;
  --tv-playback: #f10c3b;
  --tv-cta-bg: #e78220;
  --tv-cta-text: #0a0a0a;
  --tv-aura: rgba(231, 130, 32, 0.16);
  --live-aura-rgb: 231, 130, 32;
  --live-aura-alpha: 0.16;

  --sr-font-sans: "Google Sans Flex", "Noto Sans JP", system-ui, -apple-system, sans-serif;
  --sr-font-jp: "Noto Sans JP", "Google Sans Flex", sans-serif;
  --sr-font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;

  --sr-radius-sm: 8px;
  --sr-radius-md: 14px;
  --sr-radius-lg: 20px;
  --sr-radius-pill: 9999px;

  --sr-shadow-stage: 0 20px 56px rgba(0, 0, 0, 0.62);
  --sr-focus-ring: 0 0 0 2px var(--tv-bg), 0 0 0 4px var(--dbz-orange);

  --sr-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  --sr-motion-fast: 120ms;
  --sr-motion-base: 220ms;
  --sr-motion-slow: 420ms;
  --rail-width: 50px;
  --header-height: 68px;
}

/* Authentic Goku Theme (packages/ui/src/episode-themes.css — Light Toriyama Manga Parchment) */
[data-shenron-theme="goku"],
[data-episode-theme="goku"] {
  color-scheme: light;
  --dbz-bg: #fdfae3;
  --dbz-card: #f7f4dd;
  --dbz-border: #aaa88f;
  --dbz-orange: #545400;
  --dbz-yellow: #8000bd;
  --dbz-ki: #005877;
  --dbz-os: #1c1c0e;

  --tv-bg: #fdfae3;
  --tv-surface: #f7f4dd;
  --tv-elevated: #e8e6cf;
  --tv-border: #aaa88f;
  --tv-text: #1c1c0e;
  --tv-muted: #484834;
  --tv-accent: #545400;
  --tv-accent-secondary: #005877;
  --tv-playback: #a6050f;
  --tv-cta-bg: #545400;
  --tv-cta-text: #ffffff;
  --tv-aura: rgba(172, 173, 0, 0.16);
  --live-aura-rgb: 172, 173, 0;
  --live-aura-alpha: 0.14;
}

/* Authentic Beerus Theme (packages/ui/src/episode-themes.css — Episode 875 Cosmic Destruction) */
[data-shenron-theme="beerus"],
[data-episode-theme="beerus"] {
  color-scheme: dark;
  --dbz-bg: #17111a;
  --dbz-card: #201a23;
  --dbz-border: #635866;
  --dbz-orange: #e5b4ff;
  --dbz-yellow: #cdcd00;
  --dbz-ki: #79d1ff;
  --dbz-os: #ebdeec;

  --tv-bg: #17111a;
  --tv-surface: #201a23;
  --tv-elevated: #312a34;
  --tv-border: #635866;
  --tv-text: #ebdeec;
  --tv-muted: #d0c2d3;
  --tv-accent: #e5b4ff;
  --tv-accent-secondary: #79d1ff;
  --tv-playback: #ffb4ab;
  --tv-cta-bg: #e5b4ff;
  --tv-cta-text: #47006c;
  --tv-aura: rgba(229, 180, 255, 0.20);
  --live-aura-rgb: 229, 180, 255;
  --live-aura-alpha: 0.18;
}

*, *::before, *::after {
  box-sizing: border-box;
}

[hidden] {
  display: none !important;
}

html {
  color-scheme: dark;
  background-color: var(--tv-bg);
  color: var(--tv-text);
  font-family: var(--sr-font-sans);
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
  scrollbar-color: var(--tv-border) var(--tv-bg);
  scrollbar-width: thin;
  scroll-padding-top: calc(var(--header-height) + 16px);
  scroll-padding-bottom: calc(76px + env(safe-area-inset-bottom, 0px));
}

body {
  margin: 0;
  min-height: 100vh;
  background-color: var(--tv-bg);
  color: var(--tv-text);
  caret-color: var(--tv-accent);
  transition: background-color var(--sr-motion-base) var(--sr-ease), color var(--sr-motion-base) var(--sr-ease);
}

::selection {
  background: var(--tv-accent);
  color: #ffffff;
}

.sr-pill-count,
.sr-cr-badge,
.sr-ep-pill {
  font-variant-numeric: tabular-nums;
}

h1,
h2 {
  text-wrap: balance;
}

::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

::-webkit-scrollbar-track {
  background: var(--tv-bg);
}

::-webkit-scrollbar-thumb {
  background: var(--tv-border);
  border-radius: 999px;
  border: 2px solid var(--tv-bg);
}

::-webkit-scrollbar-thumb:hover {
  background: var(--sr-border-input);
}

a {
  color: inherit;
  text-decoration: none;
  text-underline-offset: 0.22em;
}

:focus-visible {
  outline: 2px solid var(--tv-accent);
  outline-offset: 2px;
  box-shadow: var(--sr-focus-ring);
}

.sr-skip {
  position: absolute;
  left: -9999px;
  top: 8px;
  z-index: 100;
  background: var(--tv-cta-bg);
  color: var(--tv-cta-text);
  padding: 12px 18px;
  border-radius: var(--sr-radius-pill);
  font-weight: 700;
}

.sr-skip:focus {
  left: 16px;
}

/* Cross-Platform Adaptive App Navigation Rail (68px desktop left, bottom bar mobile) */
.sr-lang-rail,
.sr-app-rail {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: 68px;
  background: color-mix(in srgb, var(--tv-bg) 96%, #000000);
  border-right: 1px solid var(--tv-border);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 14px 6px 12px;
  gap: 8px;
  z-index: 55;
}

.sr-rail-brand {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  transition: transform var(--sr-motion-fast) var(--sr-ease);
}

.sr-rail-brand:hover {
  transform: scale(1.08);
}

.sr-rail-nav {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.sr-rail-item {
  width: 56px;
  min-height: 48px;
  padding: 6px 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border-radius: 12px;
  color: var(--tv-muted);
  text-decoration: none;
  transition: color var(--sr-motion-fast) var(--sr-ease), background-color var(--sr-motion-fast) var(--sr-ease);
}

.sr-rail-item:hover {
  color: var(--tv-text);
  background: var(--tv-elevated);
}

.sr-rail-item[aria-current="page"] {
  color: var(--tv-accent);
  background: color-mix(in srgb, var(--tv-accent) 14%, transparent);
}

.sr-rail-label {
  font-size: 0.65rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  line-height: 1;
}

.sr-rail-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding-top: 8px;
  border-top: 1px solid var(--tv-border);
}

.sr-rail-langs {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.sr-rail-admin {
  min-height: 36px;
  width: 44px;
}

.sr-lang-link {
  width: 44px;
  height: 28px;
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-family: var(--sr-font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--tv-muted);
  border-radius: var(--sr-radius-sm);
  transition: color var(--sr-motion-fast) var(--sr-ease), background-color var(--sr-motion-fast) var(--sr-ease);
}

.sr-lang-link:hover {
  color: var(--tv-text);
  background: var(--tv-elevated);
}

.sr-lang-link[aria-current="true"] {
  color: var(--tv-accent);
}

.sr-diamond {
  width: 6px;
  height: 6px;
  transform: rotate(45deg);
  background: var(--tv-accent);
  display: inline-block;
  flex-shrink: 0;
}

/* Single persistent GlobalHeader */
.sr-shell {
  padding-left: 68px;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  position: relative;
}

.sr-aura-backdrop {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  background: radial-gradient(
    ellipse 72% 48% at 52% 14%,
    rgba(var(--live-aura-rgb), var(--live-aura-alpha)) 0%,
    transparent 70%
  );
  transition: background var(--sr-motion-slow) var(--sr-ease);
}

.sr-header {
  position: sticky;
  top: 0;
  z-index: 40;
  min-height: var(--header-height);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 28px;
  background: color-mix(in srgb, var(--tv-bg) 88%, transparent);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--tv-border);
}

.sr-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  font-weight: 700;
  font-size: 1rem;
  letter-spacing: -0.02em;
  white-space: nowrap;
  flex-shrink: 0;
}

.sr-wordmark-svg {
  display: block;
  height: 36px;
  width: auto;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.45));
}

.sr-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.sr-db-sphere-svg {
  display: inline-block;
  flex-shrink: 0;
}

.sr-kinto-deco {
  position: absolute;
  right: 16px;
  top: 10px;
  pointer-events: none;
  opacity: 0.14;
  z-index: 0;
}

.sr-kinto-footer {
  height: 28px;
  width: auto;
  opacity: 0.85;
}

.sr-footer-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.sr-wiki-banner {
  position: relative;
  overflow: hidden;
  background-image: radial-gradient(color-mix(in srgb, var(--dbz-os) 9%, transparent) 1px, transparent 0);
  background-size: 10px 10px;
}

.sr-wiki-banner > *:not(.sr-kinto-deco) {
  position: relative;
  z-index: 1;
}

.sr-wiki-title-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.sr-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: nowrap;
}

.sr-menu {
  position: relative;
}

.sr-menu > summary {
  list-style: none;
  cursor: pointer;
  gap: 6px;
}

.sr-menu > summary::-webkit-details-marker {
  display: none;
}

.sr-menu[data-active="true"] > summary,
.sr-menu[open] > summary {
  color: var(--tv-text);
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
}

.sr-menu-panel {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  min-width: 228px;
  padding: 6px;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.45);
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 80;
}

.sr-menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  border-radius: var(--sr-radius-sm);
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--tv-text);
  text-decoration: none;
  white-space: nowrap;
}

.sr-menu-item:hover {
  background: var(--tv-elevated);
  color: var(--tv-accent);
}

.sr-menu-badge {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--tv-playback);
  color: #ffffff;
}

@media (max-width: 768px) {
  .sr-lang-rail,
  .sr-app-rail {
    top: auto;
    right: 0;
    left: 0;
    bottom: 0;
    width: 100%;
    min-height: 60px;
    height: auto;
    flex-direction: row;
    justify-content: space-around;
    padding: 4px 8px calc(4px + env(safe-area-inset-bottom, 0px));
    border-right: none;
    border-top: 1px solid var(--tv-border);
  }
  .sr-rail-brand,
  .sr-rail-footer {
    display: none;
  }
  .sr-rail-nav {
    flex-direction: row;
    justify-content: space-around;
  }
  .sr-shell {
    padding-left: 0;
    padding-bottom: calc(68px + env(safe-area-inset-bottom, 0px));
  }
}

.sr-nav-link {
  min-height: 44px;
  padding: 0 10px;
  display: inline-flex;
  align-items: center;
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--tv-muted);
  border-radius: var(--sr-radius-sm);
  white-space: nowrap;
  transition: color var(--sr-motion-fast) var(--sr-ease), background-color var(--sr-motion-fast) var(--sr-ease);
}

.sr-nav-link:hover {
  color: var(--tv-text);
  background: var(--tv-elevated);
}

.sr-nav-link[aria-current="page"] {
  color: var(--tv-text);
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
}

/* 3-Mode AAA Theme Switcher */
.sr-theme-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-pill);
  flex-shrink: 0;
}

.sr-theme-btn {
  min-height: 36px;
  min-width: 44px;
  padding: 6px 12px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border: none;
  border-radius: var(--sr-radius-pill);
  background: transparent;
  color: var(--tv-muted);
  font-family: var(--sr-font-sans);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--sr-motion-fast) var(--sr-ease), color var(--sr-motion-fast) var(--sr-ease);
}

.sr-theme-btn:hover {
  color: var(--tv-text);
}

.sr-theme-btn[aria-checked="true"] {
  background: var(--tv-cta-bg);
  color: var(--tv-cta-text);
}

.sr-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
  flex-shrink: 0;
}

.sr-dot-neutral { background: #e78220; border: 1px solid #131b08; }
.sr-dot-goku { background: #fdfae3; border: 1px solid #545400; }
.sr-dot-beerus { background: #e5b4ff; border: 1px solid #8f00d3; }

/* Main container */
.sr-main {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 1440px;
  margin: 0 auto;
  padding: 28px 28px 64px;
  flex: 1;
}

/* Typography — craft floor: balanced headings, tracking >= -0.03em, zero gradient text */
h1, h2, h3 {
  margin: 0;
  text-wrap: balance;
  color: var(--tv-text);
}

h1 {
  font-size: clamp(2rem, 3.8vw, 3.4rem);
  line-height: 1.08;
  letter-spacing: -0.025em;
  font-weight: 700;
}

h2 {
  font-size: clamp(1.35rem, 2.2vw, 2rem);
  line-height: 1.18;
  letter-spacing: -0.02em;
  font-weight: 700;
  margin-top: 48px;
  margin-bottom: 14px;
}

h3 {
  font-size: 1.08rem;
  line-height: 1.3;
  font-weight: 600;
}

p {
  margin: 0;
  max-width: 68ch;
  color: var(--tv-muted);
}

.sr-mono {
  font-family: var(--sr-font-mono);
  font-variant-numeric: tabular-nums;
}

/* Buttons & Pills (>=44px touch targets) */
.sr-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 22px;
}

.sr-btn {
  min-height: 44px;
  padding: 0 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: var(--sr-radius-pill);
  font-family: var(--sr-font-sans);
  font-size: 0.94rem;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  transition: transform var(--sr-motion-fast) var(--sr-ease), background-color var(--sr-motion-fast) var(--sr-ease), border-color var(--sr-motion-fast) var(--sr-ease);
}

.sr-btn-primary {
  background: var(--tv-cta-bg);
  color: var(--tv-cta-text);
}

.sr-btn-primary:hover {
  transform: translateY(-1px);
}

.sr-btn-secondary {
  background: var(--tv-elevated);
  color: var(--tv-text);
  border-color: var(--tv-border);
}

.sr-btn-secondary:hover {
  border-color: var(--tv-accent);
}

.sr-btn-active {
  background: var(--tv-cta-bg);
  color: var(--tv-cta-text);
  border-color: var(--tv-cta-bg);
}

/* Living Hero Showcase Stage (21:9 desktop / 16:9 mobile) */
.sr-hero {
  position: relative;
  border-radius: var(--sr-radius-lg);
  overflow: hidden;
  border: 1px solid rgba(237, 199, 96, 0.28);
  box-shadow: var(--sr-shadow-stage);
  background: var(--tv-surface);
  min-height: 420px;
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  align-items: end;
}

.sr-hero-media {
  position: absolute;
  inset: 0;
  z-index: 0;
}

.sr-hero-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  opacity: 0.56;
  transition: opacity var(--sr-motion-base) var(--sr-ease);
}

.sr-hero-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, var(--tv-bg) 16%, rgba(18, 19, 23, 0.72) 56%, rgba(18, 19, 23, 0.28) 100%);
}

.sr-hero-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0.28;
  mix-blend-mode: screen;
  pointer-events: none;
}

.sr-hero-copy {
  position: relative;
  z-index: 2;
  padding: 40px 36px;
}

.sr-hero-copy p {
  margin-top: 14px;
  font-size: 1.05rem;
  color: var(--tv-text);
  opacity: 0.88;
}

.sr-hero-meta {
  position: relative;
  z-index: 2;
  padding: 28px 36px;
  justify-self: end;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.sr-aura-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: var(--sr-radius-pill);
  background: color-mix(in srgb, var(--tv-surface) 92%, transparent);
  border: 1px solid var(--tv-border);
  font-size: 0.8rem;
  color: var(--tv-text);
  backdrop-filter: blur(8px);
}

.sr-aura-swatch {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgb(var(--live-aura-rgb));
}

/* Live CDN Frame Reel Strip */
.sr-reel-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 14px;
  margin-top: 18px;
}

.sr-frame-tile {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  overflow: hidden;
  text-align: left;
  cursor: pointer;
  color: inherit;
  transition: border-color var(--sr-motion-fast) var(--sr-ease), transform var(--sr-motion-fast) var(--sr-ease);
}

.sr-frame-tile:hover,
.sr-frame-tile[aria-pressed="true"] {
  border-color: var(--tv-accent);
  transform: translateY(-2px);
}

.sr-frame-media {
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #090a0d;
  overflow: hidden;
  position: relative;
}

.sr-frame-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sr-frame-caption {
  padding: 10px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sr-frame-title {
  font-size: 0.94rem;
  font-weight: 600;
  color: var(--tv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sr-frame-sub {
  font-size: 0.8rem;
  color: var(--tv-muted);
}

/* 4 Native Pillars Grid (editorial rows, zero nested cards) */
.sr-pillars {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-top: 16px;
}

.sr-pillar {
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  padding: 22px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  transition: border-color var(--sr-motion-fast) var(--sr-ease), transform var(--sr-motion-fast) var(--sr-ease);
}

.sr-pillar:hover {
  border-color: var(--tv-accent);
  transform: translateY(-2px);
}

.sr-pillar-link {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 0.9rem;
  color: var(--tv-accent);
}

/* Posters 2:3 Grid */
.sr-poster-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 18px;
  margin-top: 16px;
}

.sr-poster-card {
  display: flex;
  flex-direction: column;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  overflow: hidden;
  transition: border-color var(--sr-motion-fast) var(--sr-ease), transform var(--sr-motion-fast) var(--sr-ease);
}

.sr-poster-card:hover {
  border-color: var(--tv-accent);
  transform: translateY(-2px);
}

.sr-poster-frame {
  position: relative;
  aspect-ratio: 2 / 3;
  background: #0b0c10;
  overflow: hidden;
}

.sr-poster-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sr-poster-body {
  padding: 12px 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

/* Split Showcase Row */
.sr-split {
  margin-top: 48px;
  padding-top: 32px;
  border-top: 1px solid rgba(190, 175, 98, 0.26);
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 36px;
  align-items: center;
}

.sr-split-media {
  aspect-ratio: 16 / 9;
  border-radius: var(--sr-radius-lg);
  overflow: hidden;
  border: 1px solid rgba(237, 199, 96, 0.35);
  background: #090a0d;
}

.sr-split-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* TV Watch Theater */
.sr-tv-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  gap: 24px;
  align-items: start;
}

.sr-tv-layout[data-theater="true"] {
  grid-template-columns: 1fr;
}

.sr-stage-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000000;
  border-radius: var(--sr-radius-md);
  overflow: hidden;
  box-shadow: var(--sr-shadow-stage);
  border: 1px solid var(--tv-border);
}

.sr-stage-wrap video,
.sr-stage-wrap iframe,
.sr-stage-wrap img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  object-fit: cover;
}

.sr-stage-bar {
  margin-top: 14px;
  padding: 14px 16px;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sr-chip-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 14px 0;
}

.sr-chip {
  min-height: 44px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: var(--sr-radius-sm);
  background: var(--tv-elevated);
  border: 1px solid var(--tv-border);
  color: var(--tv-text);
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
}

.sr-chip[aria-current="page"],
.sr-chip[aria-pressed="true"] {
  background: var(--tv-cta-bg);
  color: var(--tv-cta-text);
  border-color: var(--tv-cta-bg);
}

.sr-rail-panel {
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sr-input {
  width: 100%;
  min-height: 44px;
  padding: 10px 14px;
  border-radius: var(--sr-radius-sm);
  border: 1px solid var(--sr-border-input);
  background: var(--tv-bg);
  color: var(--tv-text);
  font-family: var(--sr-font-sans);
  font-size: 0.94rem;
}

.sr-input::placeholder {
  color: var(--tv-muted);
}

.sr-ep-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 540px;
  overflow-y: auto;
}

.sr-ep-item {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  gap: 10px;
  padding: 8px;
  border-radius: var(--sr-radius-sm);
  border: 1px solid transparent;
  align-items: center;
  min-height: 44px;
}

.sr-ep-item:hover {
  background: var(--tv-elevated);
}

.sr-ep-item[aria-current="page"] {
  background: var(--tv-elevated);
  border-color: var(--tv-accent);
}

.sr-ep-thumb {
  width: 112px;
  aspect-ratio: 16 / 9;
  border-radius: 6px;
  overflow: hidden;
  background: #090a0d;
}

.sr-ep-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Manga Spread Reader */
.sr-manga-stage {
  margin-top: 20px;
  padding: 20px;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-lg);
}

.sr-manga-spread {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  max-width: 980px;
  margin: 0 auto;
}

.sr-manga-spread[data-mode="single"] {
  grid-template-columns: minmax(0, 520px);
  justify-content: center;
}

.sr-manga-page {
  aspect-ratio: 2 / 3;
  background: var(--tv-elevated);
  border-radius: var(--sr-radius-sm);
  overflow: hidden;
  border: 2px solid var(--tv-border);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sr-manga-page img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

/* Shenron Studio (manga.dragonballfr.com) — Bird Studio G-Pen Ink & Kanzenban Spread */
.sr-studio-hero {
  padding: 28px 32px;
  border-radius: var(--sr-radius-lg);
  border: 2px solid var(--tv-border);
  background: var(--tv-surface);
}

.sr-studio-hero-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.sr-studio-lead {
  margin-top: 12px;
  max-width: 72ch;
  color: var(--tv-muted);
  line-height: 1.6;
}

.sr-studio-desk {
  margin-top: 22px;
  padding: 18px;
  border-radius: var(--sr-radius-lg);
  border: 2px solid var(--tv-border);
  background: color-mix(in srgb, var(--tv-bg) 82%, var(--tv-surface));
}

.sr-studio-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 14px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--tv-border);
}

.sr-studio-counter {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--tv-text);
  padding: 0 8px;
  font-variant-numeric: tabular-nums;
}

.sr-studio-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.sr-studio-workspace[data-ocr-open="true"] {
  grid-template-columns: minmax(0, 1fr) 320px;
}

.sr-studio-stage {
  overflow: auto;
  padding: 8px 4px;
}

.sr-studio-stage[data-zoom="1.35"] .sr-studio-spread {
  max-width: 1320px;
}

.sr-studio-stage[data-zoom="1.75"] .sr-studio-spread {
  max-width: 1680px;
}

.sr-studio-spread {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px;
  max-width: 980px;
  margin: 0 auto;
  background: #07080b;
  border: 2px solid var(--tv-border);
  border-radius: 10px;
  overflow: hidden;
}

.sr-studio-spread[data-mode="single"] {
  grid-template-columns: minmax(0, 560px);
  justify-content: center;
}

.sr-studio-sheet {
  margin: 0;
  position: relative;
  aspect-ratio: 2 / 3;
  background: var(--tv-elevated);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.sr-studio-spread[data-mode="spread"] .sr-studio-sheet[data-sheet="right"] {
  box-shadow: inset 18px 0 24px -18px rgba(0, 0, 0, 0.72);
}

.sr-studio-spread[data-mode="spread"] .sr-studio-sheet[data-sheet="left"] {
  box-shadow: inset -18px 0 24px -18px rgba(0, 0, 0, 0.72);
}

.sr-studio-sheet img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.sr-studio-caption {
  position: absolute;
  left: 10px;
  bottom: 10px;
  padding: 4px 10px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--tv-bg) 88%, transparent);
  border: 1px solid var(--tv-border);
  color: var(--tv-text);
  font-size: 0.72rem;
  backdrop-filter: blur(8px);
}

.sr-studio-inspector {
  padding: 18px;
  border-radius: var(--sr-radius-md);
  border: 1px solid var(--tv-border);
  background: var(--tv-surface);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sr-studio-ocr-box {
  margin-top: 6px;
  padding: 12px;
  border-radius: var(--sr-radius-sm);
  background: var(--tv-elevated);
  border: 1px solid var(--tv-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 360px;
  overflow-y: auto;
}

.sr-studio-ocr-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.82rem;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--tv-border);
}

.sr-studio-library {
  margin-top: 32px;
}

.sr-studio-lib-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sr-studio-edition-note {
  max-width: 72ch;
  color: var(--tv-muted);
  font-size: 0.92rem;
  line-height: 1.55;
}

.sr-studio-tabs {
  margin-top: 14px;
  flex-wrap: wrap;
  gap: 8px;
}

.sr-studio-vol {
  text-align: left;
  padding: 0;
  cursor: pointer;
  color: inherit;
  font: inherit;
}

@media (max-width: 900px) {
  .sr-studio-workspace[data-ocr-open="true"] {
    grid-template-columns: minmax(0, 1fr);
  }
  .sr-studio-spread {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* Timeline Track */
.sr-chrono-list {
  list-style: none;
  margin: 24px 0 0;
  padding: 0 0 0 22px;
  border-left: 2px solid rgba(190, 175, 98, 0.45);
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.sr-chrono-item {
  position: relative;
  padding: 16px 20px;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
}

.sr-chrono-marker {
  position: absolute;
  left: -29px;
  top: 22px;
  width: 12px;
  height: 12px;
  background: var(--tv-accent);
  transform: rotate(45deg);
}

/* Games Launcher */
.sr-games-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  margin-top: 18px;
}

.sr-game-tile {
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.sr-game-body {
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1;
}

/* Admin Telemetry Table */
.sr-telemetry-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
  margin-top: 20px;
}

.sr-panel {
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sr-kv {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid rgba(230, 234, 240, 0.08);
  font-size: 0.9rem;
}

.sr-kv:last-child {
  border-bottom: 0;
}

.sr-footer {
  position: relative;
  z-index: 1;
  border-top: 1px solid var(--tv-border);
  padding: 20px 28px;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  color: var(--tv-muted);
  font-size: 0.86rem;
}

.sr-footer-links {
  display: flex;
  gap: 16px;
}

.sr-footer-links a:hover {
  color: var(--tv-text);
  text-decoration: underline;
}

.sr-footer-domains {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  font-family: var(--sr-font-mono);
  font-size: 0.8rem;
}

.sr-footer-domains a {
  color: var(--tv-accent);
}

.sr-footer-domains a:hover {
  text-decoration: underline;
}

/* Header layout, surface badge & live global search */
.sr-header-left {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
  flex: 1;
}

.sr-header-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.sr-brand-badge {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--tv-elevated);
  border: 1px solid var(--tv-border);
  color: var(--tv-accent);
  letter-spacing: 0.04em;
}

.sr-search-box {
  position: relative;
  width: 196px;
}

.sr-search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--tv-muted);
  display: inline-flex;
  pointer-events: none;
}

.sr-search-input {
  width: 100%;
  min-height: 40px;
  padding: 6px 104px 6px 36px;
  border-radius: var(--sr-radius-pill);
  border: 1px solid var(--tv-border);
  background: var(--tv-surface);
  color: var(--tv-text);
  font-family: var(--sr-font-sans);
  font-size: 0.86rem;
  transition: border-color var(--sr-motion-fast) var(--sr-ease), background-color var(--sr-motion-fast) var(--sr-ease);
}

.sr-search-input:focus {
  border-color: var(--tv-accent);
  background: var(--tv-bg);
}

.sr-search-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 340px;
  max-height: 420px;
  overflow-y: auto;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  box-shadow: var(--sr-shadow-stage);
  padding: 8px;
  z-index: 80;
}

.sr-search-item {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 10px;
  padding: 8px;
  border-radius: var(--sr-radius-sm);
  align-items: center;
}

.sr-search-item:hover {
  background: var(--tv-elevated);
}

.sr-search-thumb {
  width: 64px;
  aspect-ratio: 16 / 9;
  border-radius: 6px;
  overflow: hidden;
  background: #090a0d;
  display: grid;
  place-items: center;
}

.sr-search-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.sr-search-badge {
  font-family: var(--sr-font-mono);
  font-size: 0.68rem;
  color: var(--tv-accent);
}

.sr-search-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.sr-search-empty {
  padding: 14px;
  font-size: 0.88rem;
  color: var(--tv-muted);
  text-align: center;
}

.sr-search-page-form {
  display: flex;
  gap: 10px;
  margin-top: 18px;
  max-width: 640px;
}

.sr-btn-ghost {
  background: transparent;
  color: var(--tv-muted);
  border-color: transparent;
}

.sr-btn-ghost:hover {
  color: var(--tv-text);
  background: var(--tv-elevated);
}

/* Crunchyroll 21:9 Hero Carousel & Shelves */
.sr-cr-carousel {
  position: relative;
  border-radius: var(--sr-radius-lg);
  overflow: hidden;
  border: 1px solid var(--tv-border);
  box-shadow: var(--sr-shadow-stage);
  background: var(--tv-surface);
}

.sr-cr-hero-slide {
  position: relative;
  min-height: 430px;
  display: flex;
  align-items: flex-end;
}

.sr-hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
  font-size: 0.8rem;
  color: var(--tv-text);
}

.sr-hero-tags span {
  padding: 4px 10px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--tv-surface) 92%, transparent);
  color: var(--tv-text);
  border: 1px solid var(--tv-border);
  backdrop-filter: blur(8px);
}

.sr-carousel-nav {
  position: absolute;
  right: 24px;
  bottom: 24px;
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px;
  border-radius: var(--sr-radius-pill);
  background: rgba(18, 19, 23, 0.82);
  border: 1px solid var(--tv-border);
}

.sr-carousel-arrow {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid var(--tv-border);
  background: var(--tv-elevated);
  color: var(--tv-text);
  font-size: 1.1rem;
  cursor: pointer;
}

.sr-carousel-dots {
  display: inline-flex;
  gap: 6px;
}

.sr-carousel-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 0;
  padding: 0;
  background: var(--tv-border);
  cursor: pointer;
}

.sr-carousel-dot[aria-selected="true"] {
  background: var(--tv-accent);
  width: 24px;
  border-radius: 999px;
}

.sr-series-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 20px;
}

.sr-series-pill {
  min-height: 40px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border-radius: var(--sr-radius-pill);
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--tv-text);
  transition: border-color var(--sr-motion-fast) var(--sr-ease), background-color var(--sr-motion-fast) var(--sr-ease);
}

.sr-series-pill:hover {
  border-color: var(--tv-accent);
  background: var(--tv-elevated);
}

.sr-pill-count {
  font-size: 0.76rem;
  color: var(--tv-muted);
}

.sr-shelf {
  margin-top: 38px;
}

.sr-shelf-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.sr-shelf-head h2 {
  margin: 0;
}

.sr-shelf-more {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--tv-accent);
  min-height: 36px;
  display: inline-flex;
  align-items: center;
}

.sr-shelf-more:hover {
  text-decoration: underline;
}

.sr-cr-grid,
.sr-cr-grid-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(248px, 1fr));
  gap: 16px;
}

.sr-cr-grid-list {
  list-style: none;
  margin: 16px 0 0;
  padding: 0;
}

.sr-cr-card {
  display: flex;
  flex-direction: column;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  overflow: hidden;
  transition: border-color var(--sr-motion-fast) var(--sr-ease), transform var(--sr-motion-fast) var(--sr-ease);
}

.sr-cr-card:hover,
.sr-cr-card[aria-current="page"] {
  border-color: var(--tv-accent);
  transform: translateY(-2px);
}

.sr-cr-thumb {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #0b0c10;
  overflow: hidden;
  display: block;
}

.sr-cr-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sr-thumb-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--tv-surface), var(--tv-elevated));
  color: var(--tv-muted);
  font-size: 0.9rem;
  font-weight: 700;
}

.sr-cr-badge {
  position: absolute;
  right: 8px;
  bottom: 8px;
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(12, 13, 17, 0.86);
  color: #f8f9fc;
  font-size: 0.74rem;
  font-weight: 600;
}

.sr-cr-play-pill {
  position: absolute;
  left: 10px;
  bottom: 10px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgba(18, 19, 23, 0.82);
  color: #ffffff;
  display: grid;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.18);
}

.sr-cr-progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 4px;
  background: rgba(255, 255, 255, 0.22);
}

.sr-cr-progress-fill {
  height: 100%;
  background: var(--tv-playback);
}

.sr-cr-body {
  padding: 12px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex: 1;
}

.sr-cr-series {
  font-size: 0.76rem;
  color: var(--tv-muted);
}

.sr-cr-title,
.sr-ep-title,
.sr-clamp-2 {
  font-size: 0.94rem;
  font-weight: 600;
  color: var(--tv-text);
  line-height: 1.32;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.sr-card-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: auto;
  padding-top: 8px;
}

.sr-inline-link {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--tv-muted);
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.sr-inline-link:hover {
  color: var(--tv-text);
}

.sr-inline-play {
  color: var(--tv-accent);
}

/* YouTube Cinema Video Player */
.sr-cinema-player {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000000;
  border-radius: var(--sr-radius-md);
  overflow: hidden;
  border: 1px solid var(--tv-border);
  box-shadow: var(--sr-shadow-stage);
}

.sr-cinema-player video,
.sr-iframe-host,
.sr-iframe-host iframe {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  background: #000000;
}

.sr-cinema-player video {
  object-fit: contain;
}

.sr-big-play {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 72px;
  height: 72px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.25);
  background: rgba(225, 0, 45, 0.92);
  color: #ffffff;
  display: grid;
  place-items: center;
  cursor: pointer;
  z-index: 4;
  transition: transform var(--sr-motion-fast) var(--sr-ease);
}

.sr-big-play:hover {
  transform: translate(-50%, -50%) scale(1.06);
}

.sr-player-controls {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 5;
  padding: 28px 14px 10px;
  background: linear-gradient(180deg, transparent 0%, rgba(0, 0, 0, 0.88) 100%);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sr-seekbar {
  width: 100%;
  height: 6px;
  accent-color: var(--tv-playback);
  cursor: pointer;
}

.sr-ctrl-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sr-ctrl-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.sr-ctrl-btn,
.sr-ctrl-select {
  min-height: 34px;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(18, 19, 23, 0.78);
  color: #f8f9fc;
  font-family: var(--sr-font-sans);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.sr-ctrl-btn:hover,
.sr-ctrl-select:hover {
  border-color: var(--tv-accent);
}

.sr-vol-slider {
  width: 68px;
  accent-color: var(--tv-accent);
}

.sr-ctrl-time {
  font-size: 0.78rem;
  color: #f8f9fc;
  padding: 0 4px;
}

.sr-upnext-overlay {
  position: absolute;
  inset: 0;
  z-index: 6;
  background: rgba(12, 13, 17, 0.86);
  display: grid;
  place-items: center;
  padding: 24px;
}

.sr-upnext-card {
  max-width: 440px;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  padding: 22px;
}

.sr-stage-empty {
  display: flex;
  align-items: flex-end;
}

.sr-stage-empty-copy {
  position: relative;
  z-index: 3;
  padding: 28px;
}

.sr-source-pills {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sr-watch-head {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sr-watch-title {
  font-size: clamp(1.35rem, 2.3vw, 1.95rem);
  line-height: 1.2;
}

.sr-jp-sub {
  font-family: var(--sr-font-jp);
  font-size: 0.94rem;
  color: var(--tv-muted);
  margin-top: 4px;
}

.sr-channel-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 16px;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
}

.sr-channel-link {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.sr-channel-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--tv-elevated);
  border: 1px solid var(--tv-border);
  color: var(--tv-accent);
  display: grid;
  place-items: center;
  font-size: 0.78rem;
  font-weight: 700;
}

.sr-watch-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.sr-watch-desc {
  margin-top: 14px;
  padding: 18px 20px;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
}

.sr-official-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--tv-border);
}

.sr-rail-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}

.sr-ep-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.sr-ep-dur {
  position: absolute;
  right: 4px;
  bottom: 4px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.82);
  color: #ffffff;
  font-size: 0.68rem;
}

.sr-ep-thumb {
  position: relative;
}

.sr-filter-bar {
  max-width: 420px;
  margin-top: 12px;
}

.sr-empty-state {
  padding: 24px;
  text-align: center;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  border-radius: var(--sr-radius-md);
  margin-top: 16px;
}

/* Wiki Banner, Breadcrumb & Detail Split */
.sr-wiki-banner {
  padding: 32px;
  border-radius: var(--sr-radius-lg);
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
}

.sr-wiki-banner p {
  margin-top: 10px;
}

.sr-stat-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 22px;
}

.sr-stat-pill {
  padding: 10px 16px;
  border-radius: var(--sr-radius-md);
  background: var(--tv-elevated);
  border: 1px solid var(--tv-border);
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
}

.sr-stat-pill:hover {
  border-color: var(--tv-accent);
}

.sr-stat-pill strong {
  color: var(--tv-accent);
  font-size: 1.1rem;
}

.sr-stat-pill span {
  color: var(--tv-muted);
  font-size: 0.82rem;
}

.sr-breadcrumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 0.86rem;
  color: var(--tv-muted);
  margin-bottom: 18px;
}

.sr-breadcrumb a:hover {
  color: var(--tv-text);
  text-decoration: underline;
}

.sr-detail-split {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 32px;
  align-items: start;
}

.sr-detail-poster {
  border-radius: var(--sr-radius-md);
  overflow: hidden;
  border: 1px solid var(--tv-border);
  background: var(--tv-surface);
  aspect-ratio: 2 / 3;
}

.sr-detail-poster img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Dual Quick Search Langs & Discord Account Button */
.sr-search-quick-langs {
  display: inline-flex;
  gap: 4px;
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
}

.sr-qlang {
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--tv-elevated);
  border: 1px solid var(--tv-border);
  font-size: 0.66rem;
  font-weight: 700;
  color: var(--tv-muted);
}

.sr-qlang:hover {
  color: var(--tv-text);
  border-color: var(--tv-accent);
}

.sr-account-btn {
  min-height: 40px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--sr-radius-pill);
  background: var(--tv-elevated);
  border: 1px solid var(--tv-border);
  color: var(--tv-text);
  font-size: 0.82rem;
  font-weight: 600;
  white-space: nowrap;
}

.sr-account-btn:hover,
.sr-account-btn[data-authenticated="true"] {
  border-color: var(--tv-accent);
  color: var(--tv-accent);
}

/* Discover Bar, Language Tabs, VF Ribbon & 1-Click Episode Pills */
.sr-discover-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 20px;
}

.sr-discover-bar .sr-series-strip {
  margin-top: 0;
}

.sr-lang-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
}

.sr-vf-ribbon {
  position: absolute;
  left: 8px;
  top: 8px;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--tv-playback);
  color: #ffffff;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.sr-ep-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.sr-ep-pill {
  min-height: 36px;
  padding: 4px 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 6px;
  background: var(--tv-elevated);
  border: 1px solid var(--tv-border);
  color: var(--tv-text);
  font-size: 0.76rem;
  font-weight: 600;
}

.sr-ep-pill:hover {
  border-color: var(--tv-accent);
  color: var(--tv-accent);
}

.sr-ep-pill-date {
  color: var(--tv-muted);
  font-weight: 400;
}

/* Upcoming & RAG Corpus Grid */
.sr-upcoming-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 14px;
}

.sr-upcoming-tile {
  padding: 18px;
  border-radius: var(--sr-radius-md);
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: border-color var(--sr-motion-fast) var(--sr-ease), transform var(--sr-motion-fast) var(--sr-ease);
}

.sr-upcoming-tile:hover {
  border-color: var(--tv-accent);
  transform: translateY(-2px);
}

/* CLS 0.00 Skeleton Cards */
.sr-skeleton-card {
  aspect-ratio: 16 / 11;
  border-radius: var(--sr-radius-md);
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
}

/* Series Metadata Grid & Toolbar Row */
.sr-meta-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px 16px;
  margin: 18px 0 0;
  padding: 14px 16px;
  border-radius: var(--sr-radius-md);
  background: rgba(18, 19, 23, 0.76);
  border: 1px solid var(--tv-border);
}

.sr-meta-grid dt {
  font-size: 0.72rem;
  color: var(--tv-muted);
}

.sr-meta-grid dd {
  margin: 2px 0 0;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--tv-text);
}

.sr-toolbar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 16px 0;
}

.sr-toolbar-row .sr-input {
  flex: 1 1 260px;
}

/* VoirAnime Watch Quickbar & Seekbar Frame Preview */
.sr-watch-quickbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
  padding: 10px 14px;
  border-radius: var(--sr-radius-md);
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
}

.sr-quickbar-left,
.sr-quickbar-right,
.sr-watch-langs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sr-breadcrumb-chip {
  min-height: 44px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  border-radius: var(--sr-radius-sm);
  background: var(--tv-elevated);
  border: 1px solid var(--tv-border);
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--tv-accent);
}

.sr-quick-select {
  min-height: 44px;
  max-width: 280px;
  padding: 0 12px;
  border-radius: var(--sr-radius-sm);
  border: 1px solid var(--sr-border-input);
  background: var(--tv-bg);
  color: var(--tv-text);
  font-family: var(--sr-font-sans);
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.sr-btn-compact {
  padding: 0 14px;
  font-size: 0.84rem;
}

.sr-seek-wrap {
  position: relative;
  width: 100%;
}

.sr-seek-preview {
  position: absolute;
  bottom: 18px;
  transform: translateX(-50%);
  width: 148px;
  padding: 4px;
  border-radius: 8px;
  background: rgba(12, 13, 17, 0.94);
  border: 1px solid var(--tv-border);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  pointer-events: none;
  z-index: 8;
}

.sr-seek-preview img {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 4px;
  display: block;
}

.sr-seek-preview span {
  font-size: 0.72rem;
  color: #f8f9fc;
}

/* Social Ratings & Comments Panels (flat sibling surfaces, zero nested cards) */
.sr-social-panel {
  margin-top: 22px;
  padding: 20px;
  border-radius: var(--sr-radius-md);
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sr-social-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.sr-social-head h2 {
  margin: 0;
  font-size: 1.18rem;
}

.sr-stars {
  display: inline-flex;
  gap: 6px;
}

.sr-star-btn {
  width: 44px;
  height: 44px;
  display: inline-grid;
  place-items: center;
  border-radius: var(--sr-radius-sm);
  border: 1px solid var(--tv-border);
  background: var(--tv-elevated);
  color: var(--tv-muted);
  cursor: pointer;
}

.sr-star-btn:hover,
.sr-star-btn.sr-star-active {
  color: var(--tv-accent);
  border-color: var(--tv-accent);
}

.sr-comment-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sr-textarea {
  resize: vertical;
  min-height: 84px;
}

.sr-comment-form-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.sr-comment-list {
  list-style: none;
  margin: 6px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sr-comment-item {
  padding-top: 14px;
  border-top: 1px solid var(--tv-border);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sr-comment-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.sr-comment-text {
  color: var(--tv-text);
  white-space: pre-wrap;
}

.sr-react-btn {
  align-self: flex-start;
  min-height: 36px;
  font-size: 0.78rem;
}

/* Wiki A-Z Directory, Subnav, Pagination, Sources Table & Multi-Criteria Search */
.sr-subnav-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 14px 0 6px;
}

.sr-subnav-link {
  min-height: 36px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  border-radius: var(--sr-radius-pill);
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--tv-muted);
}

.sr-subnav-link:hover {
  color: var(--tv-text);
  border-color: var(--tv-accent);
}

.sr-az-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 12px 0;
}

.sr-az-link {
  min-width: 38px;
  min-height: 44px;
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--tv-muted);
}

.sr-az-link:hover,
.sr-az-link[aria-current="page"] {
  background: var(--tv-cta-bg);
  color: var(--tv-cta-text);
  border-color: var(--tv-cta-bg);
}

.sr-pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 28px;
}

.sr-page-btn {
  min-width: 44px;
  min-height: 44px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--sr-radius-sm);
  background: var(--tv-surface);
  border: 1px solid var(--tv-border);
  color: var(--tv-text);
  font-weight: 600;
  font-size: 0.86rem;
}

.sr-page-btn[aria-current="page"] {
  background: var(--tv-cta-bg);
  color: var(--tv-cta-text);
  border-color: var(--tv-cta-bg);
}

.sr-card-excerpt {
  font-size: 0.8rem;
  color: var(--tv-muted);
  margin-top: 4px;
}

.sr-table-wrap {
  margin-top: 24px;
  overflow-x: auto;
  border-radius: var(--sr-radius-md);
  border: 1px solid var(--tv-border);
  background: var(--tv-surface);
}

.sr-sources-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.88rem;
}

.sr-sources-table th,
.sr-sources-table td {
  padding: 12px 16px;
  border-bottom: 1px solid var(--tv-border);
  vertical-align: top;
}

.sr-sources-table th {
  font-size: 0.78rem;
  color: var(--tv-muted);
  background: var(--tv-elevated);
}

.sr-search-page-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 18px;
  max-width: 860px;
}

.sr-search-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.sr-check-chip {
  gap: 8px;
}

@media (max-width: 960px) {
  .sr-search-quick-langs { display: none; }
  .sr-search-box { width: 180px; }
  .sr-detail-split { grid-template-columns: 1fr; }
  .sr-detail-poster { max-width: 260px; }
}

@media (max-width: 640px) {
  .sr-header-right { width: 100%; justify-content: space-between; }
  .sr-search-box { flex: 1; width: auto; }
  .sr-search-dropdown { width: 100%; left: 0; right: 0; }
}

@media (max-width: 1080px) {
  .sr-pillars { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sr-games-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sr-tv-layout { grid-template-columns: 1fr; }
  .sr-hero { grid-template-columns: 1fr; }
  .sr-split { grid-template-columns: 1fr; }
}

@media (max-width: 768px) {
  :root { --rail-width: 0px; }
  .sr-lang-rail {
    position: static;
    width: 100%;
    flex-direction: row;
    justify-content: center;
    padding: 6px 12px;
    border-right: 0;
    border-bottom: 1px solid rgba(190, 175, 98, 0.25);
  }
  .sr-header {
    padding: 10px 16px;
    flex-wrap: wrap;
  }
  .sr-main {
    padding: 20px 16px 48px;
  }
  .sr-pillars,
  .sr-games-grid,
  .sr-manga-spread {
    grid-template-columns: 1fr;
  }
  .sr-hero-copy {
    padding: 24px 20px;
  }
  .sr-hero-meta {
    padding: 0 20px 20px;
    justify-self: start;
    align-items: flex-start;
  }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
  .sr-hero-canvas {
    display: none;
  }
}
`;
