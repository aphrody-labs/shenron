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
[data-shenron-theme="neutral"] {
  --sr-bg: #121317;
  --sr-surface: #18191d;
  --sr-surface-high: #212226;
  --sr-border: #2f3034;
  --sr-border-input: #6d7480;
  --sr-text: #f8f9fc;
  --sr-text-muted: #b2bbc5;
  --sr-accent: #edc760;
  --sr-on-accent: #121317;
  --sr-accent-gold: #beaf62;
  --sr-accent-sky: #7db3f0;
  --sr-accent-playback: #e1002d;
  --sr-on-playback: #ffffff;
  --sr-cta-primary: #f8f9fc;
  --sr-on-cta-primary: #121317;
  --sr-selection-bg: #7833ce;
  --sr-danger: #ff6b6b;
  --sr-success: #4ade80;

  --tv-bg: #121317;
  --tv-surface: #18191d;
  --tv-elevated: #212226;
  --tv-border: #2f3034;
  --tv-text: #f8f9fc;
  --tv-muted: #b2bbc5;
  --tv-accent: #edc760;
  --tv-accent-secondary: #7db3f0;
  --tv-playback: #e1002d;
  --tv-cta-bg: #f8f9fc;
  --tv-cta-text: #121317;
  --tv-aura: rgba(237, 199, 96, 0.14);
  --live-aura-rgb: 237, 199, 96;
  --live-aura-alpha: 0.16;

  --sr-font-sans: "Google Sans Flex", "Noto Sans JP", system-ui, -apple-system, sans-serif;
  --sr-font-jp: "Noto Sans JP", "Google Sans Flex", sans-serif;
  --sr-font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;

  --sr-radius-sm: 8px;
  --sr-radius-md: 16px;
  --sr-radius-lg: 24px;
  --sr-radius-pill: 9999px;

  --sr-shadow-stage: 0 20px 56px rgba(0, 0, 0, 0.55);
  --sr-focus-ring: 0 0 0 2px var(--tv-bg), 0 0 0 4px var(--tv-text);

  --sr-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  --sr-motion-fast: 120ms;
  --sr-motion-base: 220ms;
  --sr-motion-slow: 420ms;
  --rail-width: 50px;
  --header-height: 64px;
}

[data-shenron-theme="goku"] {
  --tv-bg: #120906;
  --tv-surface: #1c100b;
  --tv-elevated: #281710;
  --tv-border: #4d2a1a;
  --tv-text: #fff7ed;
  --tv-muted: #d6b49b;
  --tv-accent: #ff7a1a;
  --tv-accent-secondary: #ffd147;
  --tv-playback: #ff2e4d;
  --tv-cta-bg: #ffd147;
  --tv-cta-text: #120906;
  --tv-aura: rgba(255, 122, 26, 0.24);
  --live-aura-rgb: 255, 122, 26;
  --live-aura-alpha: 0.22;
}

[data-shenron-theme="beerus"] {
  --tv-bg: #0b0714;
  --tv-surface: #130d22;
  --tv-elevated: #1d1533;
  --tv-border: #36275c;
  --tv-text: #f7f2ff;
  --tv-muted: #b8a8d9;
  --tv-accent: #c84bff;
  --tv-accent-secondary: #38c6ff;
  --tv-playback: #c84bff;
  --tv-cta-bg: #38c6ff;
  --tv-cta-text: #0b0714;
  --tv-aura: rgba(200, 75, 255, 0.24);
  --live-aura-rgb: 200, 75, 255;
  --live-aura-alpha: 0.22;
}

*, *::before, *::after {
  box-sizing: border-box;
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
  background: var(--sr-selection-bg);
  color: #f8f9fc;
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
  outline: none;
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

/* Fixed 50px vertical LanguageRail (desktop) */
.sr-lang-rail {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: var(--rail-width);
  background: var(--tv-bg);
  border-right: 1px solid rgba(190, 175, 98, 0.28);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 18px 0;
  gap: 10px;
  z-index: 50;
}

.sr-lang-link {
  width: 44px;
  height: 44px;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-family: var(--sr-font-mono);
  font-size: 12px;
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
  padding-left: var(--rail-width);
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
  gap: 10px;
  min-height: 44px;
  font-weight: 700;
  font-size: 1rem;
  letter-spacing: -0.02em;
  white-space: nowrap;
}

.sr-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}

.sr-nav::-webkit-scrollbar {
  display: none;
}

.sr-nav-link {
  min-height: 44px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  font-size: 0.92rem;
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

.sr-dot-neutral { background: #f8f9fc; border: 1px solid #6d7480; }
.sr-dot-goku { background: #ff7a1a; }
.sr-dot-beerus { background: #c84bff; }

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
  background: rgba(18, 19, 23, 0.82);
  border: 1px solid var(--tv-border);
  font-size: 0.8rem;
  color: var(--tv-text);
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
  background: #090a0d;
  border-radius: var(--sr-radius-sm);
  overflow: hidden;
  border: 1px solid var(--tv-border);
  position: relative;
}

.sr-manga-page img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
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
