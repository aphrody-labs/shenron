// SPDX-License-Identifier: Apache-2.0
/**
 * Shared SSR primitives plus Apex Portal (`dragonballfr.com`), Games Hub (`games.dragonballfr.com`),
 * Admin telemetry (`admin.dragonballfr.com`), and 404 renderers.
 */
import type { LiveCdnFrame } from "@aphrody/shenron-api/bot-client";
import { steamStoreUrl } from "@aphrody/shenron-config/public-urls";

import {
  type BackendDataStore,
  type DbHealthStatus,
  type GameItem,
  type MovieItem,
  resolveCdnUrl,
} from "../api/data-store";
import { VERSION } from "../version";
import type { SsrMessages } from "./i18n";
import type { SurfaceContext } from "./subdomains";

export interface RenderedPage {
  status: number;
  title: string;
  description: string;
  activeNav:
    | "home"
    | "tv"
    | "characters"
    | "sagas"
    | "episodes"
    | "movies"
    | "manga"
    | "timeline"
    | "games"
    | "sources"
    | "admin"
    | "none";
  needsHls?: boolean;
  jsonLd: Record<string, unknown>;
  body: string;
}

/** SIMD-native HTML escaping powered by `Bun.escapeHTML`. */
export function escapeHtml(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "";
  return Bun.escapeHTML(String(input));
}

/** Native Bun 1.4.5 Markdown renderer for episode synopses and lore descriptions (raw HTML disabled). */
export function renderLoreMarkdown(text: string | null | undefined): string {
  if (!text) return "";
  return Bun.markdown.html(text, {
    tables: true,
    strikethrough: true,
    wikiLinks: true,
    tagFilter: true,
    noHtmlBlocks: true,
    noHtmlSpans: true,
  });
}

const PLAY_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
const ARROW_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;
const BOOK_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4h7a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-7a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h8z"/></svg>`;
const GAME_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="4"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="15" cy="11" r="1"/><circle cx="18" cy="13" r="1"/></svg>`;
const TV_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="18" x2="12" y2="21"/></svg>`;
const CLOCK_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>`;

function renderFrameTile(frame: LiveCdnFrame, index: number): string {
  const pressed = index === 0 ? "true" : "false";
  return `<button type="button" class="sr-frame-tile" data-live-frame="${escapeHtml(frame.url)}" data-frame-title="${escapeHtml(frame.title)}" data-frame-sub="${escapeHtml(frame.subtitle ?? frame.era)}" data-frame-href="${escapeHtml(frame.href)}" aria-pressed="${pressed}">
    <div class="sr-frame-media">
      <img src="${escapeHtml(frame.url)}" alt="${escapeHtml(frame.title)}" loading="${index < 4 ? "eager" : "lazy"}" crossorigin="anonymous" data-mirror="${escapeHtml(frame.mirrorUrl ?? "")}" />
    </div>
    <div class="sr-frame-caption">
      <span class="sr-frame-title">${escapeHtml(frame.title)}</span>
      <span class="sr-frame-sub sr-mono">${escapeHtml(frame.subtitle ?? frame.era)}</span>
    </div>
  </button>`;
}

/** Apex Portal Hub (`dragonballfr.com/`). */
export async function renderHomePage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
): Promise<RenderedPage> {
  const [frames, moviesRes, seriesList] = await Promise.all([
    store.liveFrames({ limit: 12 }),
    store.listMovies({ limit: 6 }),
    store.listSeries(),
  ]);
  const lead = frames[0];
  const showcaseFrame = frames.find((f) => f.series === "DBS_BEERUS") ?? frames[1] ?? lead;

  const movieCards = moviesRes.items
    .map((movie: MovieItem) => {
      const year = movie.releaseDate ? new Date(movie.releaseDate * 1000).getUTCFullYear() : null;
      const meta = [year, movie.durationMin ? `${movie.durationMin} ${msg.movies.runtimeMin}` : null]
        .filter(Boolean)
        .join(" · ");
      return `<a class="sr-poster-card" href="${escapeHtml(ctx.watchMovieUrl(movie.slug))}">
        <div class="sr-poster-frame">
          ${movie.poster ? `<img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" crossorigin="anonymous" />` : ""}
        </div>
        <div class="sr-poster-body">
          <h3 class="sr-clamp-2">${escapeHtml(movie.title)}</h3>
          <span class="sr-frame-sub sr-mono">${escapeHtml(meta || movie.series || "")}</span>
        </div>
      </a>`;
    })
    .join("");

  const seriesQuickLinks = seriesList
    .slice(0, 9)
    .map(
      (s) =>
        `<a class="sr-series-pill" href="${escapeHtml(ctx.wikiSeriesUrl(s.slug))}">
          <span>${escapeHtml(s.shortLabel)}</span>
          <span class="sr-mono sr-pill-count">${s.episodeCount}</span>
        </a>`,
    )
    .join("");

  const body = `
  <section class="sr-hero" aria-label="${escapeHtml(msg.siteName)}">
    <div class="sr-hero-media">
      ${lead ? `<img id="sr-stage-frame" class="sr-hero-img" src="${escapeHtml(lead.url)}" alt="" aria-hidden="true" crossorigin="anonymous" data-mirror="${escapeHtml(lead.mirrorUrl ?? "")}" />` : ""}
      <canvas id="sr-aura-canvas" class="sr-hero-canvas" width="64" height="36" aria-hidden="true"></canvas>
      <div class="sr-hero-scrim" aria-hidden="true"></div>
    </div>
    <div class="sr-hero-copy">
      <h1 id="sr-hero-title">${escapeHtml(lead?.title ?? msg.siteName)}</h1>
      <p id="sr-hero-lead">${escapeHtml(msg.tagline)}</p>
      <div class="sr-actions">
        <a class="sr-btn sr-btn-primary" href="${escapeHtml(ctx.tvUrl("/"))}">${PLAY_ICON}<span>${escapeHtml(msg.home.watchNow)}</span></a>
        <a class="sr-btn sr-btn-secondary" href="${escapeHtml(ctx.wikiUrl("/"))}">${escapeHtml(msg.home.openEncyclopedia)}</a>
        <a class="sr-btn sr-btn-ghost" href="${escapeHtml(ctx.gamesUrl("/"))}">${escapeHtml(msg.home.openGames)}</a>
      </div>
    </div>
    <div class="sr-hero-meta">
      <div class="sr-aura-chip">
        <span class="sr-aura-swatch" aria-hidden="true"></span>
        <span id="sr-aura-label" class="sr-mono">${escapeHtml(msg.home.frameSampleActive)}</span>
      </div>
      ${lead ? `<span id="sr-hero-sub" class="sr-frame-sub sr-mono">${escapeHtml(lead.subtitle ?? lead.era)}</span>` : ""}
    </div>
  </section>

  <nav class="sr-series-strip" aria-label="Séries Dragon Ball">${seriesQuickLinks}</nav>

  <section aria-labelledby="pillars-heading">
    <h2 id="pillars-heading">${escapeHtml(msg.home.pillarsHeading)}</h2>
    <div class="sr-pillars">
      <article class="sr-pillar">
        <div>
          <h3>${TV_ICON} ${escapeHtml(msg.pillars.animeTitle)}</h3>
          <p>${escapeHtml(msg.pillars.animeDesc)}</p>
        </div>
        <a class="sr-pillar-link" href="${escapeHtml(ctx.tvUrl("/"))}"><span>${escapeHtml(msg.pillars.animeAction)}</span>${ARROW_ICON}</a>
      </article>
      <article class="sr-pillar">
        <div>
          <h3>${BOOK_ICON} ${escapeHtml(msg.pillars.mangaTitle)}</h3>
          <p>${escapeHtml(msg.pillars.mangaDesc)}</p>
        </div>
        <a class="sr-pillar-link" href="${escapeHtml(ctx.wikiUrl("/manga"))}"><span>${escapeHtml(msg.pillars.mangaAction)}</span>${ARROW_ICON}</a>
      </article>
      <article class="sr-pillar">
        <div>
          <h3>${GAME_ICON} ${escapeHtml(msg.pillars.gamesTitle)}</h3>
          <p>${escapeHtml(msg.pillars.gamesDesc)}</p>
        </div>
        <a class="sr-pillar-link" href="${escapeHtml(ctx.gamesUrl("/"))}"><span>${escapeHtml(msg.pillars.gamesAction)}</span>${ARROW_ICON}</a>
      </article>
      <article class="sr-pillar">
        <div>
          <h3>${CLOCK_ICON} ${escapeHtml(msg.pillars.wikiTitle)}</h3>
          <p>${escapeHtml(msg.pillars.wikiDesc)}</p>
        </div>
        <a class="sr-pillar-link" href="${escapeHtml(ctx.wikiUrl("/chronologie"))}"><span>${escapeHtml(msg.pillars.wikiAction)}</span>${ARROW_ICON}</a>
      </article>
    </div>
  </section>

  <section aria-labelledby="reel-heading">
    <h2 id="reel-heading">${escapeHtml(msg.home.liveReelHeading)}</h2>
    <p>${escapeHtml(msg.home.liveReelLead)}</p>
    <div class="sr-reel-grid" id="sr-live-reel">
      ${frames.map((f, i) => renderFrameTile(f, i)).join("")}
    </div>
  </section>

  <section class="sr-split" aria-labelledby="showcase-heading">
    <div>
      <h2 id="showcase-heading" style="margin-top:0">${escapeHtml(msg.home.showcaseHeading)}</h2>
      <p>${escapeHtml(msg.home.showcaseLead)}</p>
      <div class="sr-actions">
        <a class="sr-btn sr-btn-primary" href="${escapeHtml(ctx.wikiSeriesUrl("DBS_BEERUS"))}">${escapeHtml(msg.home.exploreEpisodes)}</a>
        <a class="sr-btn sr-btn-secondary" href="${escapeHtml(ctx.gamesUrl("/"))}">${escapeHtml(msg.home.openGames)}</a>
      </div>
    </div>
    <div class="sr-split-media">
      ${showcaseFrame ? `<img src="${escapeHtml(showcaseFrame.url)}" alt="${escapeHtml(showcaseFrame.title)}" loading="lazy" crossorigin="anonymous" />` : ""}
    </div>
  </section>

  ${
    moviesRes.items.length > 0
      ? `<section class="sr-shelf" aria-labelledby="movies-heading">
          <div class="sr-shelf-head">
            <h2 id="movies-heading">${escapeHtml(msg.home.moviesHeading)}</h2>
            <a class="sr-shelf-more" href="${escapeHtml(ctx.tvUrl("/films"))}">Voir sur Shenron TV</a>
          </div>
          <div class="sr-poster-grid">${movieCards}</div>
        </section>`
      : ""
  }`;

  return {
    status: 200,
    title: msg.home.title,
    description: msg.home.description,
    activeNav: "home",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: msg.siteName,
      url: ctx.origin,
      inLanguage: ctx.locale,
      description: msg.home.description,
      potentialAction: {
        "@type": "SearchAction",
        target: `${ctx.origin}/api/v1/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    body,
  };
}

/** Games Hub (`games.dragonballfr.com/`). */
export async function renderGamesPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
): Promise<RenderedPage> {
  const res = await store.listGames({ limit: 60 });
  const bt3Item = res.items.find((g) => g.slug.includes("budokai-tenkaichi-3") || g.slug.includes("sparking-zero"));
  const xv2Item = res.items.find((g) => g.slug.includes("xenoverse-2"));
  const pixelItem = res.items.find((g) => g.slug === "dragon-pixel");
  const featured = [
    {
      slug: bt3Item?.slug ?? "budokai-tenkaichi-3",
      title: bt3Item?.title ?? "Dragon Ball Z: Budokai Tenkaichi 3",
      runtime: [bt3Item?.platforms, bt3Item?.developer].filter(Boolean).join(" · ") || "WebGPU / WASM",
      description: bt3Item?.description ?? msg.games.bt3Desc,
      href: ctx.gameDetailUrl(bt3Item?.slug ?? "budokai-tenkaichi-3"),
      cover:
        bt3Item?.cover ??
        "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1790600/header.jpg",
    },
    {
      slug: xv2Item?.slug ?? "dragon-ball-xenoverse-2",
      title: xv2Item?.title ?? "Dragon Ball Xenoverse 2",
      runtime: [xv2Item?.platforms, xv2Item?.developer].filter(Boolean).join(" · ") || "Steam / PC",
      description: xv2Item?.description ?? msg.games.xv2Desc,
      href: xv2Item?.officialUrl ?? steamStoreUrl(454650),
      cover:
        xv2Item?.cover ??
        "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/454650/header.jpg",
    },
    {
      slug: pixelItem?.slug ?? "dragon-pixel",
      title: pixelItem?.title ?? "Dragon Pixel",
      runtime: [pixelItem?.platforms, pixelItem?.developer].filter(Boolean).join(" · ") || "WebGPU / WASM",
      description: pixelItem?.description ?? msg.games.dragonPixelDesc,
      href: ctx.gameDetailUrl(pixelItem?.slug ?? "dragon-pixel"),
      cover:
        pixelItem?.cover ??
        resolveCdnUrl("assets/crawl/dragon-ball-super.com/st06-01.jpg") ??
        "",
    },
  ];

  const launcherCards = featured
    .map(
      (game) => `<article class="sr-game-tile" id="${escapeHtml(game.slug)}">
        <div class="sr-frame-media">
          <img src="${escapeHtml(game.cover)}" alt="${escapeHtml(game.title)}" loading="eager" referrerpolicy="no-referrer" />
        </div>
        <div class="sr-game-body">
          <h3>${escapeHtml(game.title)}</h3>
          <span class="sr-frame-sub sr-mono">${escapeHtml(game.runtime)}</span>
          <p>${escapeHtml(game.description)}</p>
          <div class="sr-actions" style="margin-top:auto">
            <a class="sr-btn sr-btn-primary" href="${escapeHtml(game.href)}" ${game.href.startsWith("http") && !game.href.includes("dragonballfr.com") ? 'target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(game.href.includes("steampowered.com") ? msg.games.openStore : msg.games.launchNative)}</a>
          </div>
        </div>
      </article>`,
    )
    .join("");

  const catalogCards = res.items
    .map(
      (game: GameItem) => `<a class="sr-cr-card" href="${escapeHtml(ctx.gameDetailUrl(game.slug))}">
        <div class="sr-cr-thumb">
          ${game.cover ? `<img src="${escapeHtml(game.cover)}" alt="${escapeHtml(game.title)}" loading="lazy" referrerpolicy="no-referrer" />` : ""}
        </div>
        <div class="sr-cr-body">
          <span class="sr-cr-title">${escapeHtml(game.title)}</span>
          <span class="sr-frame-sub sr-mono">${escapeHtml(game.platforms ?? game.publisher ?? "")}</span>
        </div>
      </a>`,
    )
    .join("");

  return {
    status: 200,
    title: msg.games.title,
    description: msg.games.description,
    activeNav: "games",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: msg.games.title,
      url: `${ctx.origin}${ctx.gamesUrl("/")}`,
      inLanguage: ctx.locale,
    },
    body: `<h1>${escapeHtml(msg.games.title)}</h1>
      <p style="margin-top:10px">${escapeHtml(msg.games.description)}</p>
      <div class="sr-stage-bar" style="margin-top:18px">
        <span id="sr-webgpu-status" class="sr-mono" data-ready="${escapeHtml(msg.games.webgpuReady)}" data-fallback="${escapeHtml(msg.games.webgpuFallback)}">${escapeHtml(msg.games.webgpuChecking)}</span>
        <div class="sr-actions">
          <a class="sr-btn sr-btn-secondary sr-btn-compact" href="/api/v1/games/cdn/manifest">Manifeste CDN Jeux</a>
          <a class="sr-btn sr-btn-secondary sr-btn-compact" href="/api/v1/indexer/status">Index &amp; VFS</a>
          <a class="sr-btn sr-btn-secondary sr-btn-compact" href="https://cdn.dragonballfr.com/wasm/shenron_re.js" target="_blank" rel="noopener">WASM RE</a>
          <a class="sr-btn sr-btn-secondary sr-btn-compact" href="/wiki-diorama/kenney-nature/tree_default.glb" target="_blank" rel="noopener">Diorama 3D GLB</a>
        </div>
      </div>
      <h2>${escapeHtml(msg.games.launcherHeading)}</h2>
      <div class="sr-games-grid">${launcherCards}</div>
      <h2>${escapeHtml(msg.games.catalogHeading)} (${res.total})</h2>
      <div class="sr-cr-grid">${catalogCards}</div>`,
  };
}

/** Game Detail Page (`games.dragonballfr.com/:slug`). */
export async function renderGameDetailPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
  slugOrId: string,
): Promise<RenderedPage | null> {
  const game = await store.getGame(slugOrId);
  if (!game) return null;
  const year = game.releaseDate ? new Date(game.releaseDate * 1000).getUTCFullYear() : null;

  return {
    status: 200,
    title: `${game.title} — Jeux — ${msg.siteName}`,
    description: game.description ?? msg.games.description,
    activeNav: "games",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "VideoGame",
      name: game.title,
      image: game.cover ?? undefined,
      description: game.description ?? undefined,
      url: `${ctx.origin}${ctx.gameDetailUrl(game.slug)}`,
    },
    body: `<nav class="sr-breadcrumb" aria-label="Fil d’Ariane">
        <a href="${escapeHtml(ctx.gamesUrl("/"))}">Jeux</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">${escapeHtml(game.title)}</span>
      </nav>
      <section class="sr-detail-split">
        <div class="sr-detail-poster">
          ${game.cover ? `<img src="${escapeHtml(game.cover)}" alt="${escapeHtml(game.title)}" referrerpolicy="no-referrer" />` : ""}
        </div>
        <div class="sr-detail-info">
          <h1>${escapeHtml(game.title)}</h1>
          ${game.titleJa ? `<p class="sr-jp-sub">${escapeHtml(game.titleJa)}</p>` : ""}
          <div class="sr-hero-tags sr-mono" style="margin-top:12px">
            ${year ? `<span>${year}</span>` : ""}
            ${game.platforms ? `<span>${escapeHtml(game.platforms)}</span>` : ""}
            ${game.developer ? `<span>${escapeHtml(game.developer)}</span>` : ""}
          </div>
          ${game.description ? `<div class="sr-lore" style="margin-top:18px">${renderLoreMarkdown(game.description)}</div>` : ""}
          <div class="sr-actions">
            ${game.officialUrl ? `<a class="sr-btn sr-btn-primary" href="${escapeHtml(game.officialUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(msg.games.openStore)}</a>` : ""}
            <a class="sr-btn sr-btn-secondary" href="${escapeHtml(ctx.gamesUrl("/"))}">Tous les jeux</a>
          </div>
        </div>
      </section>`,
  };
}

/** Admin Telemetry (`admin.dragonballfr.com/` & `/admin`). */
export async function renderAdminPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
): Promise<RenderedPage> {
  const [dbHealth, stats]: [DbHealthStatus, Awaited<ReturnType<BackendDataStore["botStats"]>>] =
    await Promise.all([store.checkDb(), store.botStats()]);
  const cache = store.cacheStatus();

  return {
    status: 200,
    title: msg.admin.title,
    description: msg.admin.description,
    activeNav: "admin",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: msg.admin.title,
      url: `${ctx.origin}${ctx.adminUrl("/")}`,
      inLanguage: ctx.locale,
    },
    body: `<h1>${escapeHtml(msg.admin.title)}</h1>
      <p style="margin-top:10px">${escapeHtml(msg.admin.description)}</p>
      <div class="sr-telemetry-grid">
        <section class="sr-panel">
          <h3>${escapeHtml(msg.admin.runtimeHeading)}</h3>
          <div class="sr-kv"><span>Server</span><span class="sr-mono">shenron-server ${escapeHtml(VERSION)}</span></div>
          <div class="sr-kv"><span>Bun</span><span class="sr-mono">${escapeHtml(Bun.version)}</span></div>
          <div class="sr-kv"><span>Cache</span><span class="sr-mono">${escapeHtml(cache.mode === "redis" ? "Redis 8 (Bun.RedisClient)" : "MemoryCache LRU 10k")}</span></div>
          <div class="sr-kv"><span>Surface</span><span class="sr-mono">${escapeHtml(ctx.surface)} (${escapeHtml(ctx.host || "local")})</span></div>
        </section>
        <section class="sr-panel">
          <h3>${escapeHtml(msg.admin.databaseHeading)}</h3>
          <div class="sr-kv"><span>Status</span><span class="sr-mono">${escapeHtml(dbHealth.connected ? msg.admin.connected : msg.admin.fallbackMode)}</span></div>
          <div class="sr-kv"><span>Episodes</span><span class="sr-mono">${stats.counts.episodes}</span></div>
          <div class="sr-kv"><span>Movies</span><span class="sr-mono">${stats.counts.movies}</span></div>
          <div class="sr-kv"><span>Characters</span><span class="sr-mono">${stats.counts.characters}</span></div>
          <div class="sr-kv"><span>Games</span><span class="sr-mono">${stats.counts.games}</span></div>
          <div class="sr-kv"><span>Timeline</span><span class="sr-mono">${stats.counts.timelineEvents}</span></div>
        </section>
        <section class="sr-panel">
          <h3>${escapeHtml(msg.admin.apiHeading)}</h3>
          <a class="sr-pillar-link" href="/api/openapi.json">${escapeHtml(msg.admin.openSpec)}</a>
          <a class="sr-pillar-link" href="/api/v1/series">Séries /api/v1/series</a>
          <a class="sr-pillar-link" href="/api/v1/sources">Sources &amp; couverture /api/v1/sources</a>
          <a class="sr-pillar-link" href="/api/v1/corpus/search?q=Beerus">Corpus RAG /api/v1/corpus/search</a>
          <a class="sr-pillar-link" href="/api/v1/frames/live">${escapeHtml(msg.admin.liveFramesEndpoint)}</a>
          <a class="sr-pillar-link" href="/api/v1/health">${escapeHtml(msg.admin.healthEndpoint)}</a>
        </section>
      </div>`,
  };
}

export function renderNotFoundPage(ctx: SurfaceContext, msg: SsrMessages): RenderedPage {
  return {
    status: 404,
    title: msg.notFound.title,
    description: msg.notFound.detail,
    activeNav: "none",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: msg.notFound.title,
      url: ctx.origin,
      inLanguage: ctx.locale,
    },
    body: `<section style="padding:48px 0">
      <h1>${escapeHtml(msg.notFound.heading)}</h1>
      <p style="margin-top:14px">${escapeHtml(msg.notFound.detail)}</p>
      <div class="sr-actions">
        <a class="sr-btn sr-btn-primary" href="${escapeHtml(ctx.portalUrl("/"))}">${escapeHtml(msg.notFound.backHome)}</a>
        <a class="sr-btn sr-btn-secondary" href="${escapeHtml(ctx.tvUrl("/"))}">Shenron TV</a>
        <a class="sr-btn sr-btn-secondary" href="${escapeHtml(ctx.wikiUrl("/"))}">Wiki Dragon Ball</a>
      </div>
    </section>`,
  };
}
