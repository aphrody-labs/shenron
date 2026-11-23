// SPDX-License-Identifier: Apache-2.0
/**
 * Pure Bun SSR HTML5 renderer for `apps/server` (ZERO Next.js, ZERO external JS bundles).
 *
 * Serves W3C HTML5 + BCP 47 (`fr`, `en`, `ja`) with:
 *   - `<html lang="{locale}" data-shenron-theme="neutral">`
 *   - `<link rel="alternate" hreflang="fr|en|ja|x-default">`
 *   - JSON-LD (`WebSite`, `TVEpisode`, `VideoObject`, `CollectionPage`)
 *   - 3-Mode AAA Theme Switcher (`Neutre`, `Goku SSG`, `Beerus`) persisted in `localStorage`
 *   - Live 120 FPS `<canvas>` ambient color/luminance extractor (`extractFrameAura`)
 *     honoring `prefers-reduced-motion: reduce`
 */
import {
  compressedResponse,
  readThemeCookie,
  type ShenronTheme,
} from "../api/bun-http";
import type { BackendDataStore } from "../api/data-store";
import { releaseId } from "../version";
import {
  type Locale,
  localizedHref,
  MESSAGES,
  resolveLocale,
  SUPPORTED_LOCALES,
} from "./i18n";
import {
  escapeHtml,
  type RenderedPage,
  renderAdminPage,
  renderEpisodeDetailPage,
  renderEpisodesListPage,
  renderGamesPage,
  renderHomePage,
  renderMangaPage,
  renderMoviesPage,
  renderNotFoundPage,
  renderTimelinePage,
  renderTvPage,
} from "./pages";
import { LIVING_UI_CSS } from "./styles";

export type SsrHandler = (request: Request, url: URL) => Promise<Response>;

const DRAGON_MARK_SVG = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="12 7 13.6 10.6 17.5 10.9 14.5 13.4 15.4 17.2 12 15.2 8.6 17.2 9.5 13.4 6.5 10.9 10.4 10.6 12 7" fill="currentColor" stroke="none"/></svg>`;

/**
 * Compact inline browser runtime:
 *  - Anti-FOUC 3-Mode AAA Theme restore + radiogroup keyboard handler
 *  - `extractFrameAura(img, canvas)` sampling active CDN frame color & luminance at 120 FPS
 *  - Live CDN frame tile selector + mirror URL fallback
 *  - TV recursive source failover, theater mode, autoplay toggle, instant episode filter
 *  - Manga spread navigation (RTL/LTR + spread/single + arrow keys)
 *  - WebGPU capability probe on `/games`
 */
const CLIENT_RUNTIME_JS = `(() => {
  const THEME_KEY = "shenron:tv:theme";
  const AUTOPLAY_KEY = "shenron:tv:autoplay";
  const VALID_THEMES = ["neutral", "goku", "beerus"];
  const root = document.documentElement;
  const reducedMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function applyTheme(theme) {
    const next = VALID_THEMES.includes(theme) ? theme : "neutral";
    root.dataset.shenronTheme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch {}
    try { document.cookie = "shenron_theme=" + next + "; Path=/; Max-Age=31536000; SameSite=Lax"; } catch {}
    document.querySelectorAll("[data-theme-mode]").forEach((btn) => {
      btn.setAttribute("aria-checked", String(btn.dataset.themeMode === next));
    });
  }

  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved && VALID_THEMES.includes(saved) && saved !== root.dataset.shenronTheme) applyTheme(saved);
  } catch {}

  const themeBtns = Array.from(document.querySelectorAll("[data-theme-mode]"));
  themeBtns.forEach((btn, idx) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.themeMode));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const nextIdx = (idx + (e.key === "ArrowRight" ? 1 : -1) + themeBtns.length) % themeBtns.length;
        themeBtns[nextIdx].focus();
        applyTheme(themeBtns[nextIdx].dataset.themeMode);
      }
    });
  });

  // 120 FPS Ambient Color & Luminance Extractor from the active real-time CDN frame
  let currentRgb = [237, 199, 96];
  let targetRgb = [237, 199, 96];
  let auraRaf = 0;

  function extractFrameAura(img, canvas) {
    if (!img || !img.complete || !img.naturalWidth) return;
    try {
      const sample = document.createElement("canvas");
      sample.width = 24;
      sample.height = 14;
      const ctx = sample.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 24, 14);
      const data = ctx.getImageData(0, 0, 24, 14).data;
      let rSum = 0, gSum = 0, bSum = 0, weightSum = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const sat = max === 0 ? 0 : (max - min) / max;
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const w = 0.25 + sat * 1.5 + (lum > 0.15 && lum < 0.88 ? 0.6 : 0.1);
        rSum += r * w; gSum += g * w; bSum += b * w; weightSum += w;
      }
      if (weightSum > 0) {
        targetRgb = [Math.round(rSum / weightSum), Math.round(gSum / weightSum), Math.round(bSum / weightSum)];
      }
      if (canvas && !reducedMotion()) {
        const cctx = canvas.getContext("2d");
        if (cctx) {
          cctx.filter = "blur(10px) saturate(1.35)";
          cctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
      }
    } catch {
      // Cross-origin frame without CORS pixels: retain calibrated theme aura cleanly
    }
    if (reducedMotion()) {
      currentRgb = targetRgb.slice();
      root.style.setProperty("--live-aura-rgb", currentRgb.join(", "));
      return;
    }
    if (!auraRaf) {
      const step = () => {
        let delta = 0;
        for (let i = 0; i < 3; i++) {
          const diff = targetRgb[i] - currentRgb[i];
          currentRgb[i] += diff * 0.14;
          delta += Math.abs(diff);
        }
        root.style.setProperty("--live-aura-rgb", currentRgb.map((v) => Math.round(v)).join(", "));
        if (delta > 0.75) {
          auraRaf = requestAnimationFrame(step);
        } else {
          auraRaf = 0;
        }
      };
      auraRaf = requestAnimationFrame(step);
    }
  }
  window.extractFrameAura = extractFrameAura;

  const stageImg = document.getElementById("sr-stage-frame");
  const auraCanvas = document.getElementById("sr-aura-canvas");
  if (stageImg) {
    stageImg.addEventListener("load", () => extractFrameAura(stageImg, auraCanvas));
    if (stageImg.complete) extractFrameAura(stageImg, auraCanvas);
  }

  // Mirror fallback for CDN images
  document.querySelectorAll("img[data-mirror]").forEach((img) => {
    img.addEventListener("error", () => {
      const mirror = img.dataset.mirror;
      if (mirror && img.src !== mirror) {
        img.dataset.mirror = "";
        img.src = mirror;
      }
    });
  });

  // Live frame reel click updates hero/stage frame + recalculates ambient aura
  const frameButtons = Array.from(document.querySelectorAll("button[data-live-frame]"));
  frameButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      frameButtons.forEach((other) => other.setAttribute("aria-pressed", String(other === btn)));
      if (stageImg && btn.dataset.liveFrame) {
        stageImg.src = btn.dataset.liveFrame;
      }
      const heroTitle = document.getElementById("sr-hero-title");
      const heroSub = document.getElementById("sr-hero-sub");
      if (heroTitle && btn.dataset.frameTitle) heroTitle.textContent = btn.dataset.frameTitle;
      if (heroSub && btn.dataset.frameSub) heroSub.textContent = btn.dataset.frameSub;
    });
  });

  // TV Theater controls, recursive source failover & instant episode filter
  const tvLayout = document.getElementById("sr-tv-layout");
  const theaterBtn = document.getElementById("sr-theater-btn");
  if (tvLayout && theaterBtn) {
    theaterBtn.addEventListener("click", () => {
      const next = tvLayout.dataset.theater !== "true";
      tvLayout.dataset.theater = String(next);
      theaterBtn.setAttribute("aria-pressed", String(next));
    });
  }

  const autoplayBtn = document.getElementById("sr-autoplay-btn");
  if (autoplayBtn) {
    try {
      const saved = localStorage.getItem(AUTOPLAY_KEY);
      if (saved === "0") autoplayBtn.setAttribute("aria-checked", "false");
    } catch {}
    autoplayBtn.addEventListener("click", () => {
      const next = autoplayBtn.getAttribute("aria-checked") !== "true";
      autoplayBtn.setAttribute("aria-checked", String(next));
      try { localStorage.setItem(AUTOPLAY_KEY, next ? "1" : "0"); } catch {}
    });
  }

  const tvStage = document.getElementById("sr-tv-stage");
  const sourceButtons = Array.from(document.querySelectorAll("button[data-source-url]"));
  const failoverStatus = document.getElementById("sr-failover-status");
  function activateSource(index) {
    if (!tvStage || index >= sourceButtons.length) return;
    const btn = sourceButtons[index];
    sourceButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === index)));
    const url = btn.dataset.sourceUrl;
    const kind = btn.dataset.sourceKind;
    tvStage.querySelectorAll("video, iframe").forEach((el) => el.remove());
    if (kind === "direct" || kind === "hls") {
      const video = document.createElement("video");
      video.src = url;
      video.controls = true;
      video.playsInline = true;
      video.crossOrigin = "anonymous";
      video.addEventListener("error", () => {
        if (failoverStatus) failoverStatus.textContent = "Failover -> " + (sourceButtons[index + 1]?.textContent || "CDN");
        if (index + 1 < sourceButtons.length) activateSource(index + 1);
      });
      tvStage.appendChild(video);
    } else if (kind === "embed") {
      const iframe = document.createElement("iframe");
      iframe.src = url;
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "no-referrer";
      tvStage.appendChild(iframe);
    }
  }
  sourceButtons.forEach((btn, idx) => btn.addEventListener("click", () => activateSource(idx)));

  const epFilter = document.getElementById("sr-ep-filter");
  const epList = document.getElementById("sr-ep-list");
  const epEmpty = document.getElementById("sr-ep-empty");
  const epReset = document.getElementById("sr-ep-reset");
  if (epFilter && epList) {
    const fold = (s) => s.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
    const runFilter = () => {
      const q = fold(epFilter.value.trim());
      let visible = 0;
      epList.querySelectorAll("li").forEach((li) => {
        const hay = fold(li.dataset.epSearch || "");
        const show = !q || hay.includes(q);
        li.hidden = !show;
        if (show) visible++;
      });
      if (epEmpty) epEmpty.hidden = visible > 0;
    };
    epFilter.addEventListener("input", runFilter);
    epFilter.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { epFilter.value = ""; runFilter(); }
    });
    if (epReset) epReset.addEventListener("click", () => { epFilter.value = ""; runFilter(); epFilter.focus(); });
  }

  // Manga Spread Reader controls
  const spread = document.getElementById("sr-manga-spread");
  if (spread) {
    let pages = [];
    try { pages = JSON.parse(spread.dataset.pages || "[]"); } catch {}
    let idx = 0;
    let mode = "spread";
    const renderSpread = () => {
      spread.dataset.mode = mode;
      const step = mode === "spread" ? 2 : 1;
      const slice = pages.slice(idx, idx + step);
      spread.innerHTML = slice.map((p) => {
        const fig = document.createElement("figure");
        fig.className = "sr-manga-page";
        fig.style.margin = "0";
        const img = document.createElement("img");
        img.src = p.url;
        img.alt = p.label || "";
        img.crossOrigin = "anonymous";
        fig.appendChild(img);
        return fig.outerHTML;
      }).join("");
    };
    const prevBtn = document.getElementById("sr-manga-prev");
    const nextBtn = document.getElementById("sr-manga-next");
    const modeBtn = document.getElementById("sr-manga-mode");
    const dirBtn = document.getElementById("sr-manga-dir");
    const stepBy = (delta) => {
      if (!pages.length) return;
      const stride = mode === "spread" ? 2 : 1;
      idx = Math.max(0, Math.min(Math.max(0, pages.length - stride), idx + delta * stride));
      renderSpread();
    };
    if (prevBtn) prevBtn.addEventListener("click", () => stepBy(-1));
    if (nextBtn) nextBtn.addEventListener("click", () => stepBy(1));
    if (modeBtn) modeBtn.addEventListener("click", () => {
      mode = mode === "spread" ? "single" : "spread";
      modeBtn.setAttribute("aria-pressed", String(mode === "spread"));
      renderSpread();
    });
    if (dirBtn) dirBtn.addEventListener("click", () => {
      const nextDir = spread.getAttribute("dir") === "rtl" ? "ltr" : "rtl";
      spread.setAttribute("dir", nextDir);
      dirBtn.setAttribute("aria-pressed", String(nextDir === "rtl"));
    });
    document.addEventListener("keydown", (e) => {
      if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (e.key === "ArrowLeft") stepBy(spread.getAttribute("dir") === "rtl" ? 1 : -1);
      if (e.key === "ArrowRight") stepBy(spread.getAttribute("dir") === "rtl" ? -1 : 1);
    });
  }

  // WebGPU hardware probe on /games
  const webgpuEl = document.getElementById("sr-webgpu-status");
  if (webgpuEl) {
    const readyText = webgpuEl.dataset.ready || "WebGPU ready";
    const fallbackText = webgpuEl.dataset.fallback || "WebGL2 / WASM fallback";
    if ("gpu" in navigator && navigator.gpu) {
      navigator.gpu.requestAdapter().then((adapter) => {
        webgpuEl.textContent = adapter ? readyText : fallbackText;
      }).catch(() => {
        webgpuEl.textContent = fallbackText;
      });
    } else {
      webgpuEl.textContent = fallbackText;
    }
  }
})();`;

function buildHtmlDocument(
  page: RenderedPage,
  locale: Locale,
  theme: ShenronTheme,
  strippedPath: string,
  origin: string,
): string {
  const msg = MESSAGES[locale];
  const canonicalUrl = `${origin}${localizedHref(locale, strippedPath)}`;
  const alternates = [
    ...SUPPORTED_LOCALES.map(
      (loc) =>
        `<link rel="alternate" hreflang="${loc}" href="${escapeHtml(`${origin}${localizedHref(loc, strippedPath)}`)}" />`,
    ),
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(`${origin}${localizedHref("fr", strippedPath)}`)}" />`,
  ].join("\n  ");

  const langRail = SUPPORTED_LOCALES.map((loc) => {
    const active = loc === locale;
    return `<a class="sr-lang-link" href="${escapeHtml(localizedHref(loc, strippedPath))}" lang="${loc}" hreflang="${loc}" ${active ? 'aria-current="true"' : ""}>
      <span>${loc.toUpperCase()}</span>
      ${active ? '<span class="sr-diamond" aria-hidden="true"></span>' : ""}
    </a>`;
  }).join("");

  const navItems: { key: RenderedPage["activeNav"]; path: string; label: string }[] = [
    { key: "home", path: "/", label: msg.nav.home },
    { key: "tv", path: "/tv", label: msg.nav.tv },
    { key: "episodes", path: "/wiki/episodes", label: msg.nav.episodes },
    { key: "movies", path: "/wiki/movies", label: msg.nav.movies },
    { key: "manga", path: "/wiki/manga", label: msg.nav.manga },
    { key: "timeline", path: "/wiki/timeline", label: msg.nav.timeline },
    { key: "games", path: "/games", label: msg.nav.games },
    { key: "admin", path: "/admin", label: msg.nav.admin },
  ];

  const navLinks = navItems
    .map(
      (item) =>
        `<a class="sr-nav-link" href="${escapeHtml(localizedHref(locale, item.path))}" ${page.activeNav === item.key ? 'aria-current="page"' : ""}>${escapeHtml(item.label)}</a>`,
    )
    .join("");

  const safeJsonLd = JSON.stringify(page.jsonLd).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="${locale}" data-shenron-theme="${theme}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(page.title)}</title>
  <meta name="description" content="${escapeHtml(page.description)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  ${alternates}
  <style>${LIVING_UI_CSS}</style>
  <script type="application/ld+json">${safeJsonLd}</script>
</head>
<body>
  <a class="sr-skip" href="#main-content">${escapeHtml(msg.skipToContent)}</a>
  <nav class="sr-lang-rail" aria-label="${escapeHtml(msg.langLabel)}">${langRail}</nav>
  <div class="sr-shell">
    <div class="sr-aura-backdrop" aria-hidden="true"></div>
    <header class="sr-header" role="banner">
      <a class="sr-brand" href="${escapeHtml(localizedHref(locale, "/"))}">${DRAGON_MARK_SVG}<span>Dragon Ball FR</span></a>
      <nav class="sr-nav" aria-label="${escapeHtml(msg.navLabel)}">${navLinks}</nav>
      <div class="sr-theme-group" role="radiogroup" aria-label="${escapeHtml(msg.themeLabel)}">
        <button type="button" class="sr-theme-btn" role="radio" aria-checked="${theme === "neutral"}" data-theme-mode="neutral"><span class="sr-dot sr-dot-neutral" aria-hidden="true"></span><span>${escapeHtml(msg.themes.neutral)}</span></button>
        <button type="button" class="sr-theme-btn" role="radio" aria-checked="${theme === "goku"}" data-theme-mode="goku"><span class="sr-dot sr-dot-goku" aria-hidden="true"></span><span>${escapeHtml(msg.themes.goku)}</span></button>
        <button type="button" class="sr-theme-btn" role="radio" aria-checked="${theme === "beerus"}" data-theme-mode="beerus"><span class="sr-dot sr-dot-beerus" aria-hidden="true"></span><span>${escapeHtml(msg.themes.beerus)}</span></button>
      </div>
    </header>
    <main class="sr-main" id="main-content" tabindex="-1">
      ${page.body}
    </main>
    <footer class="sr-footer">
      <span>${escapeHtml(msg.footer.note)}</span>
      <div class="sr-footer-links">
        <a href="/api/openapi.json">${escapeHtml(msg.footer.openapi)}</a>
        <a href="/api/v1/health">${escapeHtml(msg.footer.health)}</a>
      </div>
    </footer>
  </div>
  <script>${CLIENT_RUNTIME_JS}</script>
</body>
</html>`;
}

/** Create the standalone Bun SSR handler mounted as the HTML layer of `front.ts`. */
export function createSsrHandler(
  store: BackendDataStore,
  options: { publicOrigin?: string } = {},
): SsrHandler {
  return async (request: Request, url: URL): Promise<Response> => {
    const method = request.method.toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    const origin = options.publicOrigin ?? url.origin;
    const { locale, strippedPath } = resolveLocale(url.pathname, url, request);
    const theme = readThemeCookie(request);
    const normalized = strippedPath !== "/" ? strippedPath.replace(/\/+$/, "") : "/";
    const msg = MESSAGES[locale];

    let page: RenderedPage;
    if (normalized === "/") {
      page = await renderHomePage(store, locale, msg, origin);
    } else if (normalized === "/tv") {
      page = await renderTvPage(store, locale, msg, origin, url);
    } else if (normalized === "/wiki/episodes") {
      page = await renderEpisodesListPage(store, locale, msg, origin, url);
    } else if (normalized.startsWith("/wiki/episodes/")) {
      const slugOrId = decodeURIComponent(normalized.slice("/wiki/episodes/".length));
      page = await renderEpisodeDetailPage(store, locale, msg, origin, slugOrId);
    } else if (normalized === "/wiki/movies") {
      page = await renderMoviesPage(store, locale, msg, origin);
    } else if (normalized === "/wiki/manga") {
      page = await renderMangaPage(store, locale, msg, origin);
    } else if (normalized === "/wiki/timeline") {
      page = await renderTimelinePage(store, locale, msg, origin, url);
    } else if (normalized === "/games") {
      page = await renderGamesPage(store, locale, msg, origin);
    } else if (normalized === "/admin") {
      page = await renderAdminPage(store, locale, msg, origin);
    } else {
      page = renderNotFoundPage(locale, msg, origin);
    }

    const html = buildHtmlDocument(page, locale, theme, normalized, origin);
    const headers = new Headers({
      "Content-Language": locale,
      "Cache-Control":
        normalized === "/admin"
          ? "private, no-store"
          : "public, max-age=30, s-maxage=60, stale-while-revalidate=180",
      Vary: "Accept-Language, Cookie",
    });
    const release = releaseId();
    if (release) headers.set("x-shenron-release", release);
    return compressedResponse(request, html, {
      status: page.status,
      contentType: "text/html; charset=utf-8",
      headers,
    });
  };
}
