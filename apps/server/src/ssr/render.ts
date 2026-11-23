// SPDX-License-Identifier: Apache-2.0
/**
 * Pure Bun SSR HTML5 renderer & host-aware subdomain router for `apps/server`
 * (ZERO Next.js, ZERO external JS frameworks).
 *
 * Surfaces routed natively by `Host` / `X-Forwarded-Host`:
 *   - `dragonballfr.com`       -> Apex Portal (+ 301 canonical redirects for `/wiki/*` & `/tv/*`)
 *   - `tv.dragonballfr.com`    -> YouTube Watch + Crunchyroll Discover (`/`, `/watch/:slug`, `/series/:slug`, `/films`, `/films/:slug`)
 *   - `wiki.dragonballfr.com`  -> Encyclopedia (`/`, `/series/:slug`, `/episodes`, `/episodes/:slug`, `/films`, `/personnages`, `/sagas`, `/manga`, `/chronologie`)
 *   - `games.dragonballfr.com` -> WebGPU/WASM/Steam Games Hub (`/`, `/:slug`)
 *   - `admin.dragonballfr.com` -> Operations & Telemetry
 *   - `localhost` / `127.0.0.1` -> Unified path-prefixed dev/test mode (`/`, `/tv/*`, `/wiki/*`, `/games/*`, `/admin`)
 */
import {
  compressedResponse,
  readThemeCookie,
  type ShenronTheme,
} from "../api/bun-http";
import type { BackendDataStore } from "../api/data-store";
import { resolveSeriesMeta, seriesSlugFromCode } from "../api/slugs";
import { releaseId } from "../version";
import { CLIENT_RUNTIME_JS } from "./client-runtime";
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
  renderGameDetailPage,
  renderGamesPage,
  renderHomePage,
  renderNotFoundPage,
} from "./pages";
import { LIVING_UI_CSS } from "./styles";
import { renderStudioMangaPage } from "./studio-pages";
import { createSurfaceContext, type SurfaceContext } from "./subdomains";
import {
  renderBrandWordmarkSvg,
  renderDragonBallSphereSvg,
  renderKintoUnSvg,
} from "./toriyama";
import {
  renderTvDiscoverPage,
  renderTvMoviesCatalogPage,
  renderTvMovieWatchPage,
  renderTvSeriesPage,
  renderTvWatchPage,
} from "./tv-pages";
import {
  renderSearchPage,
  renderWikiCharacterDetailPage,
  renderWikiCharactersPage,
  renderWikiEpisodeDetailPage,
  renderWikiEpisodesListPage,
  renderWikiHomePage,
  renderWikiMangaPage,
  renderWikiMovieDetailPage,
  renderWikiMoviesPage,
  renderWikiSagaDetailPage,
  renderWikiSagasPage,
  renderWikiSeriesPage,
  renderWikiSourcesPage,
  renderWikiTimelinePage,
} from "./wiki-pages";

export type SsrHandler = (request: Request, url: URL) => Promise<Response>;

const BRAND_WORDMARK_SVG = renderBrandWordmarkSvg("sr-hdr-wm", 36);
const RAIL_SPHERE_SVG = renderDragonBallSphereSvg(4, 28, "sr-rail-db");
const FOOTER_SPHERE_SVG = renderDragonBallSphereSvg(4, 22, "sr-ftr-db");
const FOOTER_KINTO_SVG = renderKintoUnSvg("sr-ftr-kinto", 42, "sr-kinto-footer");
const SEARCH_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
const CHEVRON_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`;
const RAIL_ICONS = {
  portal: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/></svg>`,
  tv: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="2" y="4" width="20" height="14" rx="2.5"/><polygon points="10 8.5 15.5 11 10 13.5" fill="currentColor" stroke="none"/><line x1="8" y1="21" x2="16" y2="21"/></svg>`,
  wiki: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  manga: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/></svg>`,
  games: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="4"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="15.5" cy="11" r="1" fill="currentColor"/><circle cx="18" cy="13" r="1" fill="currentColor"/></svg>`,
  admin: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M12 2 4 5v6c0 5.5 3.4 10.4 8 11 4.6-.6 8-5.5 8-11V5z"/></svg>`,
};

interface NavMenuGroup {
  label: string;
  activeKeys: RenderedPage["activeNav"][];
  items: Array<{ href: string; label: string; badge?: string }>;
}

function buildTopMenus(ctx: SurfaceContext, msg: (typeof MESSAGES)[Locale]): NavMenuGroup[] {
  return [
    {
      label: "Encyclopédie",
      activeKeys: ["characters", "sagas", "timeline", "sources"],
      items: [
        { href: ctx.wikiUrl("/"), label: "Accueil Wiki" },
        { href: ctx.wikiUrl("/personnages"), label: "Personnages" },
        { href: ctx.wikiUrl("/sagas"), label: "Sagas & Arcs" },
        { href: ctx.wikiUrl("/chronologie"), label: msg.nav.timeline },
        { href: ctx.wikiUrl("/sources"), label: "Sources officielles" },
      ],
    },
    {
      label: "Œuvres & Diffusion",
      activeKeys: ["tv", "episodes", "movies"],
      items: [
        { href: ctx.tvUrl("/"), label: "Shenron TV" },
        { href: ctx.tvSeriesUrl("DBS_BEERUS"), label: "DBS : Beerus", badge: "LIVE" },
        { href: ctx.tvSeriesUrl("DB_DAIMA"), label: "Dragon Ball DAIMA" },
        { href: ctx.wikiUrl("/episodes"), label: msg.nav.episodes },
        { href: ctx.tvUrl("/films"), label: msg.nav.movies },
      ],
    },
    {
      label: "Livres & Archives",
      activeKeys: ["manga"],
      items: [
        { href: ctx.mangaUrl("/"), label: "Shenron Studio · Manga (329 tomes)", badge: "STUDIO" },
        { href: ctx.wikiUrl("/sources"), label: "Databooks & Guides" },
        { href: ctx.wikiUrl("/chronologie"), label: "Âges canoniques" },
      ],
    },
    {
      label: "Communauté",
      activeKeys: ["games", "admin"],
      items: [
        { href: ctx.gamesUrl("/"), label: "Jeux WebGPU & WASM" },
        { href: ctx.portalUrl("/"), label: "Portail Dragon Ball FR" },
        { href: ctx.adminUrl("/"), label: msg.nav.admin },
      ],
    },
  ];
}

function redirect(location: string, status: 301 | 302 = 301): Response {
  return new Response(null, {
    status,
    headers: {
      Location: location,
      "Cache-Control": status === 301 ? "public, max-age=3600" : "no-store",
    },
  });
}

function surfaceBadge(surface: SurfaceContext["surface"], isDev: boolean): string {
  const label =
    surface === "tv"
      ? "TV"
      : surface === "wiki"
        ? "WIKI"
        : surface === "manga"
          ? "STUDIO"
          : surface === "games"
            ? "JEUX"
            : surface === "admin"
              ? "ADMIN"
              : "";
  const badges: string[] = [];
  if (label) badges.push(`<span class="sr-brand-badge sr-mono">${label}</span>`);
  if (isDev) badges.push(`<span class="sr-brand-badge sr-mono">DEV</span>`);
  return badges.join("");
}

function buildHtmlDocument(
  page: RenderedPage,
  ctx: SurfaceContext,
  theme: ShenronTheme,
  strippedPath: string,
): string {
  const { locale, origin } = ctx;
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

  const topMenus = buildTopMenus(ctx, msg);
  const navLinks = topMenus
    .map((group) => {
      const isActive = group.activeKeys.includes(page.activeNav);
      const menuItems = group.items
        .map(
          (item) =>
            `<a class="sr-menu-item" href="${escapeHtml(item.href)}"><span>${escapeHtml(item.label)}</span>${item.badge ? `<span class="sr-menu-badge sr-mono">${escapeHtml(item.badge)}</span>` : ""}</a>`,
        )
        .join("");
      return `<details class="sr-menu" ${isActive ? 'data-active="true"' : ""}>
        <summary class="sr-nav-link"><span>${escapeHtml(group.label)}</span>${CHEVRON_SVG}</summary>
        <div class="sr-menu-panel" role="menu">${menuItems}</div>
      </details>`;
    })
    .join("");

  const railDestinations = [
    { key: "home", href: ctx.portalUrl("/"), label: "Portail", icon: RAIL_ICONS.portal, active: ctx.surface === "portal" && page.activeNav === "home" },
    { key: "tv", href: ctx.tvUrl("/"), label: "TV", icon: RAIL_ICONS.tv, active: ctx.surface === "tv" || page.activeNav === "tv" },
    { key: "wiki", href: ctx.wikiUrl("/"), label: "Wiki", icon: RAIL_ICONS.wiki, active: (ctx.surface === "wiki" && page.activeNav !== "manga") || ["characters", "sagas", "timeline", "sources"].includes(page.activeNav) },
    { key: "manga", href: ctx.mangaUrl("/"), label: "Manga", icon: RAIL_ICONS.manga, active: ctx.surface === "manga" || page.activeNav === "manga" },
    { key: "games", href: ctx.gamesUrl("/"), label: "Jeux", icon: RAIL_ICONS.games, active: ctx.surface === "games" || page.activeNav === "games" },
  ]
    .map(
      (d) => `<a class="sr-rail-item" href="${escapeHtml(d.href)}" ${d.active ? 'aria-current="page"' : ""} title="${escapeHtml(d.label)}">
        <span class="sr-rail-icon">${d.icon}</span>
        <span class="sr-rail-label">${escapeHtml(d.label)}</span>
      </a>`,
    )
    .join("");

  const safeJsonLd = JSON.stringify(page.jsonLd).replace(/</g, "\\u003c");
  const brandHref =
    ctx.surface === "tv"
      ? ctx.tvUrl("/")
      : ctx.surface === "wiki"
        ? ctx.wikiUrl("/")
        : ctx.surface === "games"
          ? ctx.gamesUrl("/")
          : ctx.portalUrl("/");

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
  <script>try{const s=document.documentElement.dataset.shenronTheme||"neutral";const ls=localStorage.getItem("shenron:episode-theme")||localStorage.getItem("shenron:tv:theme");const t=(ls==="goku"||ls==="beerus"||ls==="neutral")?ls:s;document.documentElement.dataset.shenronTheme=t;document.documentElement.dataset.episodeTheme=t;document.documentElement.classList.toggle("dark",t!=="goku");}catch{}</script>
  <script type="application/ld+json">${safeJsonLd}</script>
  ${page.needsHls ? '<script defer src="/vendor/hls.min.js"></script>' : ""}
</head>
<body>
  <a class="sr-skip" href="#main-content">${escapeHtml(msg.skipToContent)}</a>
  <aside class="sr-lang-rail sr-app-rail" aria-label="Navigation principale">
    <a class="sr-rail-brand" href="${escapeHtml(ctx.portalUrl("/"))}" aria-label="Dragon Ball FR">${RAIL_SPHERE_SVG}</a>
    <nav class="sr-rail-nav" aria-label="Surfaces Dragon Ball FR">${railDestinations}</nav>
    <div class="sr-rail-footer">
      <div class="sr-rail-langs" aria-label="${escapeHtml(msg.langLabel)}">${langRail}</div>
      <a class="sr-rail-item sr-rail-admin" href="${escapeHtml(ctx.adminUrl("/"))}" ${ctx.surface === "admin" ? 'aria-current="page"' : ""} title="${escapeHtml(msg.nav.admin)}">
        <span class="sr-rail-icon">${RAIL_ICONS.admin}</span>
      </a>
    </div>
  </aside>
  <div class="sr-shell">
    <div class="sr-aura-backdrop" aria-hidden="true"></div>
    <header class="sr-header" role="banner">
      <div class="sr-header-left">
        <a class="sr-brand" href="${escapeHtml(brandHref)}" aria-label="Dragon Ball FR — Accueil">${BRAND_WORDMARK_SVG}<span class="sr-sr-only">Dragon Ball FR</span>${surfaceBadge(ctx.surface, ctx.isDevDomain || process.env.SHENRON_ENV === "development")}</a>
        <nav class="sr-nav" aria-label="${escapeHtml(msg.navLabel)}">${navLinks}</nav>
      </div>
      <div class="sr-header-right">
        <form class="sr-search-box" action="${escapeHtml(ctx.searchUrl())}" method="get" role="search">
          <span class="sr-search-icon" aria-hidden="true">${SEARCH_SVG}</span>
          <input id="sr-global-search" class="sr-search-input" type="search" name="q" placeholder="Rechercher VOSTFR / VF (Ctrl+K)…" autocomplete="off" aria-label="Rechercher dans Dragon Ball FR" />
          <div class="sr-search-quick-langs" aria-label="Filtre rapide recherche">
            <a class="sr-qlang sr-mono" href="${escapeHtml(`${ctx.searchUrl()}?lang=vostfr`)}">VOSTFR</a>
            <a class="sr-qlang sr-mono" href="${escapeHtml(`${ctx.searchUrl()}?lang=vf`)}">VF</a>
          </div>
          <div id="sr-search-dropdown" class="sr-search-dropdown" hidden></div>
        </form>
        <a id="sr-account-btn" class="sr-account-btn" href="/api/auth/sign-in/social?provider=discord" aria-label="Connexion Discord">Discord</a>
        <div class="sr-theme-group" role="radiogroup" aria-label="${escapeHtml(msg.themeLabel)}">
          <button type="button" class="sr-theme-btn" role="radio" aria-checked="${theme === "neutral"}" data-theme-mode="neutral"><span class="sr-dot sr-dot-neutral" aria-hidden="true"></span><span>${escapeHtml(msg.themes.neutral)}</span></button>
          <button type="button" class="sr-theme-btn" role="radio" aria-checked="${theme === "goku"}" data-theme-mode="goku"><span class="sr-dot sr-dot-goku" aria-hidden="true"></span><span>${escapeHtml(msg.themes.goku)}</span></button>
          <button type="button" class="sr-theme-btn" role="radio" aria-checked="${theme === "beerus"}" data-theme-mode="beerus"><span class="sr-dot sr-dot-beerus" aria-hidden="true"></span><span>${escapeHtml(msg.themes.beerus)}</span></button>
        </div>
      </div>
    </header>
    <main class="sr-main" id="main-content" tabindex="-1">
      ${page.body}
    </main>
    <footer class="sr-footer">
      <div class="sr-footer-brand">
        ${FOOTER_SPHERE_SVG}
        <div class="sr-footer-domains">
          <a href="${escapeHtml(ctx.portalUrl("/"))}">dragonballfr.com</a>
          <a href="${escapeHtml(ctx.tvUrl("/"))}">tv.dragonballfr.com</a>
          <a href="${escapeHtml(ctx.wikiUrl("/"))}">wiki.dragonballfr.com</a>
          <a href="${escapeHtml(ctx.mangaUrl("/"))}">manga.dragonballfr.com</a>
          <a href="${escapeHtml(ctx.gamesUrl("/"))}">games.dragonballfr.com</a>
        </div>
      </div>
      <span>${escapeHtml(msg.footer.note)}</span>
      <div class="sr-footer-links">
        ${FOOTER_KINTO_SVG}
        <a href="/api/openapi.json">${escapeHtml(msg.footer.openapi)}</a>
        <a href="/api/v1/health">${escapeHtml(msg.footer.health)}</a>
      </div>
    </footer>
  </div>
  <script>${CLIENT_RUNTIME_JS}</script>
</body>
</html>`;
}

/** Dispatch routes for the TV surface (`tv.dragonballfr.com` or `/tv/*`). */
async function dispatchTvRoute(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: (typeof MESSAGES)[Locale],
  subPath: string,
  url: URL,
): Promise<RenderedPage | Response> {
  // Handle legacy `?v=<uuid|slug|id>` or `?ep=<slug|id>` on `/`
  if (subPath === "/" || subPath === "/watch") {
    const vParam = url.searchParams.get("v")?.trim();
    const epParam = url.searchParams.get("ep")?.trim();
    const seriesParam = url.searchParams.get("series")?.trim();
    if (vParam) {
      const ep = await store.getEpisode(vParam);
      if (ep) return redirect(ctx.watchEpisodeUrl(ep.canonicalSlug), 302);
      const mv = await store.getMovie(vParam);
      if (mv) return redirect(ctx.watchMovieUrl(mv.slug), 302);
      // Old standalone Sintel demo UUID or unknown ?v -> land cleanly on TV Discover
      return redirect(ctx.tvUrl("/"), 302);
    }
    if (epParam) {
      return (await renderTvWatchPage(store, ctx, msg, epParam, url)) ?? renderNotFoundPage(ctx, msg);
    }
    if (seriesParam) {
      const meta = resolveSeriesMeta(seriesParam);
      if (meta) return (await renderTvSeriesPage(store, ctx, msg, meta.slug)) ?? renderNotFoundPage(ctx, msg);
    }
    if (subPath === "/watch") {
      return (await renderTvWatchPage(store, ctx, msg, undefined, url)) ?? renderNotFoundPage(ctx, msg);
    }
    return renderTvDiscoverPage(store, ctx, msg);
  }
  if (subPath.startsWith("/watch/")) {
    const slugOrId = decodeURIComponent(subPath.slice("/watch/".length));
    const ep = await store.getEpisode(slugOrId);
    if (ep && /^\d+$/.test(slugOrId) && ep.canonicalSlug !== slugOrId) {
      return redirect(ctx.watchEpisodeUrl(ep.canonicalSlug), 301);
    }
    return (await renderTvWatchPage(store, ctx, msg, slugOrId, url)) ?? renderNotFoundPage(ctx, msg);
  }
  if (subPath.startsWith("/series/")) {
    const raw = decodeURIComponent(subPath.slice("/series/".length));
    const meta = resolveSeriesMeta(raw);
    if (meta && raw !== meta.slug) return redirect(ctx.tvSeriesUrl(meta.slug), 301);
    return (await renderTvSeriesPage(store, ctx, msg, raw)) ?? renderNotFoundPage(ctx, msg);
  }
  if (subPath === "/films" || subPath === "/movies") {
    return renderTvMoviesCatalogPage(store, ctx, msg);
  }
  if (subPath.startsWith("/films/") || subPath.startsWith("/movies/")) {
    const slug = decodeURIComponent(subPath.replace(/^\/(films|movies)\//, ""));
    return (await renderTvMovieWatchPage(store, ctx, msg, slug)) ?? renderNotFoundPage(ctx, msg);
  }
  if (subPath === "/search") {
    return renderSearchPage(store, ctx, msg, url);
  }
  return renderNotFoundPage(ctx, msg);
}

/** Dispatch routes for the Wiki surface (`wiki.dragonballfr.com` or `/wiki/*`). */
async function dispatchWikiRoute(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: (typeof MESSAGES)[Locale],
  subPath: string,
  url: URL,
): Promise<RenderedPage | Response> {
  if (subPath === "/") return renderWikiHomePage(store, ctx, msg);
  if (subPath === "/search") return renderSearchPage(store, ctx, msg, url);

  // Legacy `/episodes/series/DBS_BEERUS` -> 301 to canonical `/series/dragon-ball-super-beerus`
  if (subPath.startsWith("/episodes/series/")) {
    const raw = decodeURIComponent(subPath.slice("/episodes/series/".length));
    return redirect(ctx.wikiSeriesUrl(raw), 301);
  }
  if (subPath.startsWith("/series/")) {
    const raw = decodeURIComponent(subPath.slice("/series/".length));
    const meta = resolveSeriesMeta(raw);
    if (meta && raw !== meta.slug) return redirect(ctx.wikiSeriesUrl(meta.slug), 301);
    return (await renderWikiSeriesPage(store, ctx, msg, raw)) ?? renderNotFoundPage(ctx, msg);
  }
  if (subPath === "/episodes") return renderWikiEpisodesListPage(store, ctx, msg, url);
  if (subPath.startsWith("/episodes/")) {
    const rest = subPath.slice("/episodes/".length);
    if (rest.endsWith("/watch")) {
      const token = decodeURIComponent(rest.slice(0, -"/watch".length));
      const ep = await store.getEpisode(token);
      return redirect(ctx.watchEpisodeUrl(ep?.canonicalSlug ?? token), 301);
    }
    const slugOrId = decodeURIComponent(rest);
    const ep = await store.getEpisode(slugOrId);
    if (ep && /^\d+$/.test(slugOrId) && ep.canonicalSlug !== slugOrId) {
      return redirect(ctx.wikiEpisodeUrl(ep.canonicalSlug), 301);
    }
    return (await renderWikiEpisodeDetailPage(store, ctx, msg, slugOrId)) ?? renderNotFoundPage(ctx, msg);
  }
  if (subPath === "/films" || subPath === "/movies") {
    return renderWikiMoviesPage(store, ctx, msg);
  }
  if (subPath.startsWith("/films/") || subPath.startsWith("/movies/")) {
    const slug = decodeURIComponent(subPath.replace(/^\/(films|movies)\//, ""));
    return (await renderWikiMovieDetailPage(store, ctx, msg, slug)) ?? renderNotFoundPage(ctx, msg);
  }
  if (subPath === "/personnages" || subPath === "/characters") {
    return renderWikiCharactersPage(store, ctx, msg, url);
  }
  if (subPath.startsWith("/personnages/") || subPath.startsWith("/characters/")) {
    const slug = decodeURIComponent(subPath.replace(/^\/(personnages|characters)\//, ""));
    return (await renderWikiCharacterDetailPage(store, ctx, msg, slug)) ?? renderNotFoundPage(ctx, msg);
  }
  if (subPath === "/sagas") return renderWikiSagasPage(store, ctx, msg);
  if (subPath.startsWith("/sagas/")) {
    const slug = decodeURIComponent(subPath.slice("/sagas/".length));
    return (await renderWikiSagaDetailPage(store, ctx, msg, slug)) ?? renderNotFoundPage(ctx, msg);
  }
  if (subPath === "/manga") return renderWikiMangaPage(store, ctx, msg);
  if (subPath === "/sources") return renderWikiSourcesPage(store, ctx, msg);
  if (subPath === "/chronologie" || subPath === "/timeline" || subPath === "/canon") {
    return renderWikiTimelinePage(store, ctx, msg, url);
  }
  return renderNotFoundPage(ctx, msg);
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

    const { locale, strippedPath } = resolveLocale(url.pathname, url, request);
    const ctx = createSurfaceContext(request, url, locale, options.publicOrigin ?? url.origin);
    const theme = readThemeCookie(request);
    const normalized = strippedPath !== "/" ? strippedPath.replace(/\/+$/, "") : "/";
    const msg = MESSAGES[locale];

    let result: RenderedPage | Response;

    if (ctx.surface === "tv") {
      const tvSub = normalized.startsWith("/tv/")
        ? normalized.slice(3)
        : normalized === "/tv"
          ? "/"
          : normalized;
      result = await dispatchTvRoute(store, ctx, msg, tvSub, url);
    } else if (ctx.surface === "wiki") {
      const wikiSub = normalized.startsWith("/wiki/")
        ? normalized.slice(5)
        : normalized === "/wiki"
          ? "/"
          : normalized;
      result = await dispatchWikiRoute(store, ctx, msg, wikiSub, url);
    } else if (ctx.surface === "manga") {
      result = await renderStudioMangaPage(store, ctx, msg);
    } else if (ctx.surface === "games") {
      const gamesSub = normalized.startsWith("/games/")
        ? normalized.slice(6)
        : normalized === "/games"
          ? "/"
          : normalized;
      if (gamesSub === "/") {
        result = await renderGamesPage(store, ctx, msg);
      } else {
        const slug = decodeURIComponent(gamesSub.slice(1));
        result = (await renderGameDetailPage(store, ctx, msg, slug)) ?? renderNotFoundPage(ctx, msg);
      }
    } else if (ctx.surface === "admin") {
      result = await renderAdminPage(store, ctx, msg);
    } else {
      // Apex `dragonballfr.com` or localhost dev mode
      if (ctx.isProdDomain) {
        if (normalized === "/tv" || normalized.startsWith("/tv/") || normalized === "/watch") {
          const targetSub = normalized === "/tv" ? "/" : normalized.startsWith("/tv/") ? normalized.slice(3) : "/watch";
          return redirect(`${ctx.tvUrl(targetSub)}${url.search}`, 301);
        }
        if (normalized === "/wiki" || normalized.startsWith("/wiki/")) {
          const wikiSub = normalized === "/wiki" ? "/" : normalized.slice(5);
          if (wikiSub.startsWith("/episodes/series/")) {
            const raw = decodeURIComponent(wikiSub.slice("/episodes/series/".length));
            return redirect(ctx.wikiSeriesUrl(seriesSlugFromCode(raw)), 301);
          }
          if (wikiSub.startsWith("/episodes/") && !wikiSub.endsWith("/watch")) {
            const token = decodeURIComponent(wikiSub.slice("/episodes/".length));
            const ep = await store.getEpisode(token);
            if (ep) return redirect(ctx.wikiEpisodeUrl(ep.canonicalSlug), 301);
          }
          return redirect(`${ctx.wikiUrl(wikiSub)}${url.search}`, 301);
        }
        if (normalized === "/games" || normalized.startsWith("/games/")) {
          const gSub = normalized === "/games" ? "/" : normalized.slice(6);
          return redirect(`${ctx.gamesUrl(gSub)}${url.search}`, 301);
        }
      }

      if (normalized === "/") {
        result = await renderHomePage(store, ctx, msg);
      } else if (normalized === "/search") {
        result = await renderSearchPage(store, ctx, msg, url);
      } else if (normalized === "/tv" || normalized.startsWith("/tv/") || normalized === "/watch") {
        const tvSub = normalized === "/tv" ? "/" : normalized.startsWith("/tv/") ? normalized.slice(3) : "/watch";
        result = await dispatchTvRoute(store, ctx, msg, tvSub, url);
      } else if (normalized === "/wiki" || normalized.startsWith("/wiki/")) {
        const wikiSub = normalized === "/wiki" ? "/" : normalized.slice(5);
        result = await dispatchWikiRoute(store, ctx, msg, wikiSub, url);
      } else if (normalized === "/games") {
        result = await renderGamesPage(store, ctx, msg);
      } else if (normalized.startsWith("/games/")) {
        const slug = decodeURIComponent(normalized.slice("/games/".length));
        result = (await renderGameDetailPage(store, ctx, msg, slug)) ?? renderNotFoundPage(ctx, msg);
      } else if (normalized === "/admin") {
        result = await renderAdminPage(store, ctx, msg);
      } else {
        result = renderNotFoundPage(ctx, msg);
      }
    }

    if (result instanceof Response) return result;

    if (result.status === 404) {
      const dbRedirect = await store.resolveRedirect(normalized);
      if (dbRedirect) {
        return redirect(dbRedirect.targetPath, dbRedirect.statusCode === 302 ? 302 : 301);
      }
    }

    const html = buildHtmlDocument(result, ctx, theme, normalized);
    const headers = new Headers({
      "Content-Language": locale,
      "Cache-Control":
        normalized === "/admin" || ctx.surface === "admin"
          ? "private, no-store"
          : "public, max-age=30, s-maxage=60, stale-while-revalidate=180",
      Vary: "Accept-Language, Cookie, Host",
    });
    const release = releaseId();
    if (release) headers.set("x-shenron-release", release);
    return compressedResponse(request, html, {
      status: result.status,
      contentType: "text/html; charset=utf-8",
      headers,
    });
  };
}
