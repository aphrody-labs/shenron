// SPDX-License-Identifier: Apache-2.0
/**
 * Page renderers for the 4 Native Pillars + Admin telemetry of the Shenron Bun SSR UI.
 * Every string is HTML-escaped, every heading stands on its own (zero eyebrow kickers),
 * zero emoji, zero nested cards.
 */
import type {
  BotEpisodeDetail,
  BotEpisodeSummary,
  LiveCdnFrame,
} from "@aphrody/shenron-api/bot-client";
import { steamStoreUrl } from "@aphrody/shenron-config/public-urls";

import {
  type BackendDataStore,
  type DbHealthStatus,
  type GameItem,
  type MangaVolumeItem,
  type MovieItem,
  SERIES_LABELS,
  type TimelineItem,
} from "../api/data-store";
import { VERSION } from "../version";
import { type Locale, localizedHref, type SsrMessages } from "./i18n";

export interface RenderedPage {
  status: number;
  title: string;
  description: string;
  activeNav: "home" | "tv" | "episodes" | "movies" | "manga" | "timeline" | "games" | "admin" | "none";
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

const PLAY_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
const ARROW_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;
const BOOK_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4h7a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-7a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h8z"/></svg>`;
const GAME_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="4"/><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="15" cy="11" r="1"/><circle cx="18" cy="13" r="1"/></svg>`;
const TV_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="18" x2="12" y2="21"/></svg>`;
const CLOCK_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>`;

function formatDuration(sec: number | null, unit: string): string {
  if (!sec || sec <= 0) return "";
  return `${Math.max(1, Math.round(sec / 60))} ${unit}`;
}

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

export async function renderHomePage(
  store: BackendDataStore,
  locale: Locale,
  msg: SsrMessages,
  origin: string,
): Promise<RenderedPage> {
  const [frames, moviesRes, gamesRes] = await Promise.all([
    store.liveFrames({ limit: 12 }),
    store.listMovies({ limit: 6 }),
    store.listGames({ limit: 3 }),
  ]);
  const lead = frames[0];
  const showcaseFrame = frames.find((f) => f.series === "DBS_BEERUS") ?? frames[1] ?? lead;
  const movieCards = moviesRes.items
    .map((movie: MovieItem) => {
      const year = movie.releaseDate ? new Date(movie.releaseDate * 1000).getUTCFullYear() : null;
      const meta = [year, movie.durationMin ? `${movie.durationMin} ${msg.movies.runtimeMin}` : null]
        .filter(Boolean)
        .join(" · ");
      return `<a class="sr-poster-card" href="${escapeHtml(localizedHref(locale, `/wiki/movies#${movie.slug}`))}">
        <div class="sr-poster-frame">
          ${movie.poster ? `<img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" crossorigin="anonymous" />` : ""}
        </div>
        <div class="sr-poster-body">
          <h3>${escapeHtml(movie.title)}</h3>
          <span class="sr-frame-sub sr-mono">${escapeHtml(meta || movie.series || "")}</span>
        </div>
      </a>`;
    })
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
        <a class="sr-btn sr-btn-primary" href="${escapeHtml(localizedHref(locale, "/tv"))}">${PLAY_ICON}<span>${escapeHtml(msg.home.watchNow)}</span></a>
        <a class="sr-btn sr-btn-secondary" href="${escapeHtml(localizedHref(locale, "/wiki/episodes"))}">${escapeHtml(msg.home.openEncyclopedia)}</a>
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

  <section aria-labelledby="reel-heading">
    <h2 id="reel-heading">${escapeHtml(msg.home.liveReelHeading)}</h2>
    <p>${escapeHtml(msg.home.liveReelLead)}</p>
    <div class="sr-reel-grid" id="sr-live-reel">
      ${frames.map((f, i) => renderFrameTile(f, i)).join("")}
    </div>
  </section>

  <section aria-labelledby="pillars-heading">
    <h2 id="pillars-heading">${escapeHtml(msg.home.pillarsHeading)}</h2>
    <div class="sr-pillars">
      <article class="sr-pillar">
        <div>
          <h3>${TV_ICON} ${escapeHtml(msg.pillars.animeTitle)}</h3>
          <p>${escapeHtml(msg.pillars.animeDesc)}</p>
        </div>
        <a class="sr-pillar-link" href="${escapeHtml(localizedHref(locale, "/tv"))}"><span>${escapeHtml(msg.pillars.animeAction)}</span>${ARROW_ICON}</a>
      </article>
      <article class="sr-pillar">
        <div>
          <h3>${BOOK_ICON} ${escapeHtml(msg.pillars.mangaTitle)}</h3>
          <p>${escapeHtml(msg.pillars.mangaDesc)}</p>
        </div>
        <a class="sr-pillar-link" href="${escapeHtml(localizedHref(locale, "/wiki/manga"))}"><span>${escapeHtml(msg.pillars.mangaAction)}</span>${ARROW_ICON}</a>
      </article>
      <article class="sr-pillar">
        <div>
          <h3>${GAME_ICON} ${escapeHtml(msg.pillars.gamesTitle)}</h3>
          <p>${escapeHtml(msg.pillars.gamesDesc)}</p>
        </div>
        <a class="sr-pillar-link" href="${escapeHtml(localizedHref(locale, "/games"))}"><span>${escapeHtml(msg.pillars.gamesAction)}</span>${ARROW_ICON}</a>
      </article>
      <article class="sr-pillar">
        <div>
          <h3>${CLOCK_ICON} ${escapeHtml(msg.pillars.wikiTitle)}</h3>
          <p>${escapeHtml(msg.pillars.wikiDesc)}</p>
        </div>
        <a class="sr-pillar-link" href="${escapeHtml(localizedHref(locale, "/wiki/timeline"))}"><span>${escapeHtml(msg.pillars.wikiAction)}</span>${ARROW_ICON}</a>
      </article>
    </div>
  </section>

  <section class="sr-split" aria-labelledby="showcase-heading">
    <div>
      <h2 id="showcase-heading" style="margin-top:0">${escapeHtml(msg.home.showcaseHeading)}</h2>
      <p>${escapeHtml(msg.home.showcaseLead)}</p>
      <div class="sr-actions">
        <a class="sr-btn sr-btn-primary" href="${escapeHtml(localizedHref(locale, "/wiki/episodes"))}">${escapeHtml(msg.home.exploreEpisodes)}</a>
        <a class="sr-btn sr-btn-secondary" href="${escapeHtml(localizedHref(locale, "/games"))}">${escapeHtml(msg.home.openGames)}</a>
      </div>
    </div>
    <div class="sr-split-media">
      ${showcaseFrame ? `<img src="${escapeHtml(showcaseFrame.url)}" alt="${escapeHtml(showcaseFrame.title)}" loading="lazy" crossorigin="anonymous" />` : ""}
    </div>
  </section>

  ${
    moviesRes.items.length > 0
      ? `<section aria-labelledby="movies-heading">
          <h2 id="movies-heading">${escapeHtml(msg.home.moviesHeading)}</h2>
          <div class="sr-poster-grid">${movieCards}</div>
        </section>`
      : ""
  }
  ${gamesRes.items.length > 0 ? "" : ""}`;

  return {
    status: 200,
    title: msg.home.title,
    description: msg.home.description,
    activeNav: "home",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: msg.siteName,
      url: origin,
      inLanguage: locale,
      description: msg.home.description,
      potentialAction: {
        "@type": "SearchAction",
        target: `${origin}/api/v1/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    body,
  };
}

export async function renderTvPage(
  store: BackendDataStore,
  locale: Locale,
  msg: SsrMessages,
  origin: string,
  url: URL,
): Promise<RenderedPage> {
  const seriesParam = url.searchParams.get("series")?.trim() || undefined;
  const epParam = url.searchParams.get("ep")?.trim() || undefined;
  const listRes = await store.listEpisodes({ series: seriesParam, limit: 100 });
  const chosenSummary =
    (epParam
      ? listRes.items.find(
          (e) =>
            e.canonicalSlug === epParam || e.slug === epParam || String(e.id) === epParam,
        )
      : undefined) ?? listRes.items[0];

  const activeEpisode: BotEpisodeDetail | null = chosenSummary
    ? await store.getEpisode(chosenSummary.canonicalSlug)
    : null;
  const leadFrameUrl = activeEpisode?.frames[0]?.url ?? activeEpisode?.image ?? "";
  const seriesKeys = Object.keys(SERIES_LABELS);

  const seriesTabs = [
    `<a class="sr-chip" href="${escapeHtml(localizedHref(locale, "/tv"))}" ${!seriesParam ? 'aria-current="page"' : ""}>${escapeHtml(msg.tv.allSeries)}</a>`,
    ...seriesKeys.map((code) => {
      const active = seriesParam?.toUpperCase() === code;
      return `<a class="sr-chip" href="${escapeHtml(localizedHref(locale, `/tv?series=${code}`))}" ${active ? 'aria-current="page"' : ""}>${escapeHtml(SERIES_LABELS[code]?.label ?? code)}</a>`;
    }),
  ].join("");

  const sourcesBar = activeEpisode
    ? activeEpisode.sources
        .map((src, idx) => {
          if (src.kind === "official") {
            return `<a class="sr-btn sr-btn-secondary" href="${escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.label)}</a>`;
          }
          return `<button type="button" class="sr-chip" data-source-url="${escapeHtml(src.url)}" data-source-kind="${escapeHtml(src.kind)}" aria-pressed="${idx === 0 ? "true" : "false"}">${escapeHtml(src.label)}</button>`;
        })
        .join("")
    : "";

  const scrubberFrames = activeEpisode?.frames.length
    ? `<div class="sr-reel-grid" aria-label="${escapeHtml(msg.tv.scrubberLabel)}">
        ${activeEpisode.frames
          .map(
            (frame, idx) => `<button type="button" class="sr-frame-tile" data-live-frame="${escapeHtml(frame.url)}" data-frame-title="${escapeHtml(frame.caption ?? activeEpisode.title ?? "")}" aria-pressed="${idx === 0 ? "true" : "false"}">
              <div class="sr-frame-media"><img src="${escapeHtml(frame.url)}" alt="${escapeHtml(frame.caption ?? activeEpisode.title ?? "")}" loading="lazy" crossorigin="anonymous" /></div>
              <div class="sr-frame-caption"><span class="sr-frame-sub sr-mono">${frame.timecodeSec !== null ? `${Math.floor(frame.timecodeSec / 60)}:${String(frame.timecodeSec % 60).padStart(2, "0")}` : `#${idx + 1}`}</span></div>
            </button>`,
          )
          .join("")}
      </div>`
    : "";

  const playlistItems = listRes.items
    .map((ep: BotEpisodeSummary) => {
      const isCurrent = activeEpisode?.id === ep.id;
      const numLabel = ep.numberInSeries ? `${msg.tv.episodePrefix} ${String(ep.numberInSeries).padStart(3, "0")}` : `#${ep.id}`;
      const href = localizedHref(
        locale,
        `/tv?${seriesParam ? `series=${encodeURIComponent(seriesParam)}&` : ""}ep=${encodeURIComponent(ep.canonicalSlug)}`,
      );
      return `<li data-ep-search="${escapeHtml(`${ep.numberInSeries ?? ep.id} ${ep.title ?? ""} ${ep.titleJa ?? ""}`.toLowerCase())}">
        <a class="sr-ep-item" href="${escapeHtml(href)}" ${isCurrent ? 'aria-current="page"' : ""}>
          <div class="sr-ep-thumb">${ep.image ? `<img src="${escapeHtml(ep.image)}" alt="" loading="lazy" crossorigin="anonymous" />` : ""}</div>
          <div>
            <div class="sr-frame-sub sr-mono">${escapeHtml(numLabel)}</div>
            <div class="sr-frame-title">${escapeHtml(ep.title ?? numLabel)}</div>
          </div>
        </a>
      </li>`;
    })
    .join("");

  const body = `
  <h1>${escapeHtml(activeEpisode?.title ?? msg.tv.title)}</h1>
  <nav class="sr-chip-strip" aria-label="${escapeHtml(msg.tv.seriesHeading)}">${seriesTabs}</nav>

  <div class="sr-tv-layout" id="sr-tv-layout" data-theater="false">
    <div>
      <div class="sr-stage-wrap" id="sr-tv-stage" data-sources="${escapeHtml(JSON.stringify(activeEpisode?.sources ?? []))}">
        ${
          leadFrameUrl
            ? `<img id="sr-stage-frame" src="${escapeHtml(leadFrameUrl)}" alt="${escapeHtml(activeEpisode?.title ?? msg.tv.title)}" crossorigin="anonymous" />`
            : ""
        }
        <canvas id="sr-aura-canvas" class="sr-hero-canvas" width="64" height="36" aria-hidden="true"></canvas>
      </div>

      <div class="sr-stage-bar" role="group" aria-label="${escapeHtml(msg.tv.sourcesHeading)}">
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
          ${sourcesBar}
          <span id="sr-failover-status" class="sr-frame-sub sr-mono" aria-live="polite">${escapeHtml(msg.tv.failoverReady)}</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <button type="button" class="sr-chip" id="sr-theater-btn" aria-pressed="false">${escapeHtml(msg.tv.theaterToggle)}</button>
          <button type="button" class="sr-chip" id="sr-autoplay-btn" role="switch" aria-checked="true">${escapeHtml(msg.tv.autoplayLabel)}</button>
        </div>
      </div>

      ${activeEpisode?.synopsis ? `<div class="sr-lore" style="margin-top:18px">${renderLoreMarkdown(activeEpisode.synopsis)}</div>` : ""}
      ${scrubberFrames}
    </div>

    <aside class="sr-rail-panel" aria-label="${escapeHtml(msg.nav.episodes)}">
      <label for="sr-ep-filter" class="sr-frame-sub">${escapeHtml(msg.tv.filterLabel)}</label>
      <input id="sr-ep-filter" class="sr-input" type="search" placeholder="${escapeHtml(msg.tv.filterPlaceholder)}" autocomplete="off" />
      <ul class="sr-ep-list" id="sr-ep-list">${playlistItems}</ul>
      <div id="sr-ep-empty" hidden>
        <p>${escapeHtml(msg.tv.emptyFilter)}</p>
        <button type="button" class="sr-btn sr-btn-secondary" id="sr-ep-reset" style="margin-top:10px">${escapeHtml(msg.tv.resetFilter)}</button>
      </div>
    </aside>
  </div>`;

  return {
    status: 200,
    title: activeEpisode?.title ? `${activeEpisode.title} — ${msg.tv.title}` : msg.tv.title,
    description: activeEpisode?.synopsis ?? msg.tv.description,
    activeNav: "tv",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: activeEpisode?.title ?? msg.tv.title,
      description: activeEpisode?.synopsis ?? msg.tv.description,
      thumbnailUrl: leadFrameUrl || undefined,
      embedUrl: `${origin}${localizedHref(locale, "/tv")}`,
      inLanguage: locale,
    },
    body,
  };
}

export async function renderEpisodesListPage(
  store: BackendDataStore,
  locale: Locale,
  msg: SsrMessages,
  origin: string,
  url: URL,
): Promise<RenderedPage> {
  const series = url.searchParams.get("series")?.trim() || undefined;
  const res = await store.listEpisodes({ series, limit: 60 });
  const chips = [
    `<a class="sr-chip" href="${escapeHtml(localizedHref(locale, "/wiki/episodes"))}" ${!series ? 'aria-current="page"' : ""}>${escapeHtml(msg.tv.allSeries)}</a>`,
    ...Object.entries(SERIES_LABELS).map(([code, meta]) => {
      const active = series?.toUpperCase() === code;
      return `<a class="sr-chip" href="${escapeHtml(localizedHref(locale, `/wiki/episodes?series=${code}`))}" ${active ? 'aria-current="page"' : ""}>${escapeHtml(meta.label)}</a>`;
    }),
  ].join("");

  const grid =
    res.items.length > 0
      ? `<div class="sr-reel-grid">
          ${res.items
            .map((ep) => {
              const num = ep.numberInSeries ? `${msg.tv.episodePrefix} ${String(ep.numberInSeries).padStart(3, "0")}` : `#${ep.id}`;
              return `<a class="sr-frame-tile" href="${escapeHtml(localizedHref(locale, `/wiki/episodes/${ep.canonicalSlug}`))}">
                <div class="sr-frame-media">
                  ${ep.image ? `<img src="${escapeHtml(ep.image)}" alt="${escapeHtml(ep.title ?? num)}" loading="lazy" crossorigin="anonymous" />` : ""}
                </div>
                <div class="sr-frame-caption">
                  <span class="sr-frame-title">${escapeHtml(ep.title ?? num)}</span>
                  <span class="sr-frame-sub sr-mono">${escapeHtml(`${ep.series} · ${num}`)}</span>
                </div>
              </a>`;
            })
            .join("")}
        </div>`
      : `<p style="margin-top:20px">${escapeHtml(msg.episodes.noEpisodes)}</p>`;

  return {
    status: 200,
    title: msg.episodes.title,
    description: msg.episodes.description,
    activeNav: "episodes",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: msg.episodes.title,
      url: `${origin}${localizedHref(locale, "/wiki/episodes")}`,
      inLanguage: locale,
    },
    body: `<h1>${escapeHtml(msg.episodes.title)}</h1>
      <nav class="sr-chip-strip" aria-label="${escapeHtml(msg.tv.seriesHeading)}">${chips}</nav>
      ${grid}`,
  };
}

export async function renderEpisodeDetailPage(
  store: BackendDataStore,
  locale: Locale,
  msg: SsrMessages,
  origin: string,
  slugOrId: string,
): Promise<RenderedPage> {
  const ep = await store.getEpisode(slugOrId);
  if (!ep) {
    return renderNotFoundPage(locale, msg, origin);
  }
  const lead = ep.frames[0]?.url ?? ep.image ?? "";
  const seriesMeta = SERIES_LABELS[ep.series] ?? { label: ep.series, era: "Dragon Ball" };
  const duration = formatDuration(ep.durationSec, msg.episodes.durationMin);

  const body = `
  <section class="sr-hero">
    <div class="sr-hero-media">
      ${lead ? `<img id="sr-stage-frame" class="sr-hero-img" src="${escapeHtml(lead)}" alt="" aria-hidden="true" crossorigin="anonymous" />` : ""}
      <canvas id="sr-aura-canvas" class="sr-hero-canvas" width="64" height="36" aria-hidden="true"></canvas>
      <div class="sr-hero-scrim" aria-hidden="true"></div>
    </div>
    <div class="sr-hero-copy">
      <h1>${escapeHtml(ep.title ?? `${ep.series} #${ep.numberInSeries ?? ep.id}`)}</h1>
      ${ep.titleJa ? `<p style="font-family:var(--sr-font-jp)">${escapeHtml(ep.titleJa)}</p>` : ""}
      ${ep.synopsis ? `<div class="sr-lore">${renderLoreMarkdown(ep.synopsis)}</div>` : ""}
      <div class="sr-actions">
        <a class="sr-btn sr-btn-primary" href="${escapeHtml(localizedHref(locale, `/tv?series=${encodeURIComponent(ep.series)}&ep=${encodeURIComponent(ep.canonicalSlug)}`))}">${PLAY_ICON}<span>${escapeHtml(msg.episodes.watchInTheater)}</span></a>
      </div>
    </div>
    <div class="sr-hero-meta">
      <span class="sr-aura-chip sr-mono">${escapeHtml(seriesMeta.label)}${ep.numberInSeries ? ` · ${msg.tv.episodePrefix} ${ep.numberInSeries}` : ""}</span>
      ${duration ? `<span class="sr-frame-sub sr-mono">${escapeHtml(duration)} · ${ep.frameCount} ${escapeHtml(msg.episodes.framesUnit)}</span>` : ""}
    </div>
  </section>

  ${
    ep.sources.length > 0
      ? `<section aria-labelledby="ep-sources">
          <h2 id="ep-sources">${escapeHtml(msg.episodes.sourcesHeading)}</h2>
          <div class="sr-stage-bar">
            ${ep.sources
              .map(
                (src) =>
                  `<a class="sr-btn sr-btn-secondary" href="${escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.label)}</a>`,
              )
              .join("")}
          </div>
        </section>`
      : ""
  }

  ${
    ep.frames.length > 0
      ? `<section aria-labelledby="ep-stills">
          <h2 id="ep-stills">${escapeHtml(msg.episodes.stillsHeading)}</h2>
          <div class="sr-reel-grid">
            ${ep.frames
              .map(
                (frame, idx) => `<button type="button" class="sr-frame-tile" data-live-frame="${escapeHtml(frame.url)}" data-frame-title="${escapeHtml(frame.caption ?? ep.title ?? "")}" aria-pressed="${idx === 0 ? "true" : "false"}">
                  <div class="sr-frame-media"><img src="${escapeHtml(frame.url)}" alt="${escapeHtml(frame.caption ?? ep.title ?? "")}" loading="lazy" crossorigin="anonymous" /></div>
                  <div class="sr-frame-caption"><span class="sr-frame-sub sr-mono">${escapeHtml(frame.caption ?? `#${idx + 1}`)}</span></div>
                </button>`,
              )
              .join("")}
          </div>
        </section>`
      : ""
  }`;

  return {
    status: 200,
    title: `${ep.title ?? ep.canonicalSlug} — ${msg.siteName}`,
    description: ep.synopsis ?? msg.episodes.detailDescription,
    activeNav: "episodes",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "TVEpisode",
      name: ep.title ?? ep.canonicalSlug,
      episodeNumber: ep.numberInSeries ?? undefined,
      partOfSeries: { "@type": "TVSeries", name: seriesMeta.label },
      description: ep.synopsis ?? undefined,
      image: lead || undefined,
      url: `${origin}${localizedHref(locale, `/wiki/episodes/${ep.canonicalSlug}`)}`,
      inLanguage: locale,
    },
    body,
  };
}

export async function renderMoviesPage(
  store: BackendDataStore,
  locale: Locale,
  msg: SsrMessages,
  origin: string,
): Promise<RenderedPage> {
  const res = await store.listMovies({ limit: 60 });
  const cards = res.items
    .map((movie) => {
      const year = movie.releaseDate ? new Date(movie.releaseDate * 1000).getUTCFullYear() : null;
      const meta = [year, movie.durationMin ? `${movie.durationMin} ${msg.movies.runtimeMin}` : null]
        .filter(Boolean)
        .join(" · ");
      return `<article class="sr-poster-card" id="${escapeHtml(movie.slug)}">
        <div class="sr-poster-frame">
          ${movie.poster ? `<img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" crossorigin="anonymous" />` : ""}
        </div>
        <div class="sr-poster-body">
          <h3>${escapeHtml(movie.title)}</h3>
          <span class="sr-frame-sub sr-mono">${escapeHtml(meta || movie.series || "")}</span>
          ${movie.synopsis ? `<div class="sr-lore" style="margin-top:6px;font-size:0.86rem">${renderLoreMarkdown(movie.synopsis)}</div>` : ""}
        </div>
      </article>`;
    })
    .join("");

  return {
    status: 200,
    title: msg.movies.title,
    description: msg.movies.description,
    activeNav: "movies",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: msg.movies.title,
      url: `${origin}${localizedHref(locale, "/wiki/movies")}`,
      inLanguage: locale,
    },
    body: `<h1>${escapeHtml(msg.movies.title)}</h1>
      <p style="margin-top:10px">${escapeHtml(msg.movies.description)}</p>
      <div class="sr-poster-grid">${cards || `<p>${escapeHtml(msg.movies.empty)}</p>`}</div>`,
  };
}

export async function renderMangaPage(
  store: BackendDataStore,
  locale: Locale,
  msg: SsrMessages,
  origin: string,
): Promise<RenderedPage> {
  const res = await store.listMangaVolumes({ limit: 50 });
  const pages = res.items
    .filter((v): v is MangaVolumeItem & { cover: string } => Boolean(v.cover))
    .map((v) => ({
      url: v.cover,
      label: `${v.series} · ${msg.manga.volumePrefix} ${v.volumeNumber ?? v.id} — ${v.title ?? ""}`,
    }));
  const firstTwo = pages.slice(0, 2);

  return {
    status: 200,
    title: msg.manga.title,
    description: msg.manga.description,
    activeNav: "manga",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: msg.manga.title,
      url: `${origin}${localizedHref(locale, "/wiki/manga")}`,
      inLanguage: locale,
    },
    body: `<h1>${escapeHtml(msg.manga.title)}</h1>
      <p style="margin-top:10px">${escapeHtml(msg.manga.description)}</p>

      <section class="sr-manga-stage" aria-label="${escapeHtml(msg.manga.title)}">
        <div class="sr-stage-bar" style="margin-top:0;margin-bottom:16px">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="sr-chip" id="sr-manga-prev">${escapeHtml(msg.manga.prevSpread)}</button>
            <button type="button" class="sr-chip" id="sr-manga-next">${escapeHtml(msg.manga.nextSpread)}</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="sr-chip" id="sr-manga-mode" aria-pressed="true">${escapeHtml(msg.manga.spreadMode)}</button>
            <button type="button" class="sr-chip" id="sr-manga-dir" aria-pressed="true">${escapeHtml(msg.manga.rtlMode)}</button>
          </div>
        </div>
        <div class="sr-manga-spread" id="sr-manga-spread" dir="rtl" data-mode="spread" data-pages="${escapeHtml(JSON.stringify(pages))}">
          ${firstTwo
            .map(
              (page) => `<figure class="sr-manga-page" style="margin:0">
                <img src="${escapeHtml(page.url)}" alt="${escapeHtml(page.label)}" crossorigin="anonymous" />
              </figure>`,
            )
            .join("")}
        </div>
      </section>

      <h2 id="manga-vols">${escapeHtml(msg.manga.volumesHeading)}</h2>
      <div class="sr-poster-grid">
        ${res.items
          .map(
            (vol) => `<article class="sr-poster-card">
              <div class="sr-poster-frame">
                ${vol.cover ? `<img src="${escapeHtml(vol.cover)}" alt="${escapeHtml(vol.title ?? vol.series)}" loading="lazy" crossorigin="anonymous" />` : ""}
              </div>
              <div class="sr-poster-body">
                <h3>${escapeHtml(vol.title ?? `${msg.manga.volumePrefix} ${vol.volumeNumber ?? vol.id}`)}</h3>
                <span class="sr-frame-sub sr-mono">${escapeHtml(`${vol.series} · ${msg.manga.volumePrefix} ${vol.volumeNumber ?? vol.id}`)}</span>
              </div>
            </article>`,
          )
          .join("")}
      </div>`,
  };
}

export async function renderTimelinePage(
  store: BackendDataStore,
  locale: Locale,
  msg: SsrMessages,
  origin: string,
  url: URL,
): Promise<RenderedPage> {
  const canonOnly = url.searchParams.get("canon") === "true";
  const res = await store.listTimeline({ canon: canonOnly ? true : undefined, limit: 200 });

  const itemsHtml = res.items
    .map(
      (ev: TimelineItem) => `<li class="sr-chrono-item" id="age-${ev.ageYear}">
        <span class="sr-chrono-marker" aria-hidden="true"></span>
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline">
          <h3>${escapeHtml(ev.title)}</h3>
          <span class="sr-frame-sub sr-mono">${escapeHtml(`${msg.timeline.agePrefix} ${ev.ageYear}`)} · ${escapeHtml(ev.canon ? msg.timeline.canonBadge : msg.timeline.nonCanonBadge)}</span>
        </div>
        <div class="sr-lore" style="margin-top:8px">${renderLoreMarkdown(ev.description)}</div>
        ${ev.sourceRef ? `<div class="sr-frame-sub sr-mono" style="margin-top:8px">${escapeHtml(msg.timeline.sourcePrefix)} ${escapeHtml(ev.sourceRef)}</div>` : ""}
      </li>`,
    )
    .join("");

  return {
    status: 200,
    title: msg.timeline.title,
    description: msg.timeline.description,
    activeNav: "timeline",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: msg.timeline.title,
      url: `${origin}${localizedHref(locale, "/wiki/timeline")}`,
      inLanguage: locale,
    },
    body: `<h1>${escapeHtml(msg.timeline.title)}</h1>
      <p style="margin-top:10px">${escapeHtml(msg.timeline.description)}</p>
      <div class="sr-chip-strip">
        <a class="sr-chip" href="${escapeHtml(localizedHref(locale, "/wiki/timeline"))}" ${!canonOnly ? 'aria-current="page"' : ""}>${escapeHtml(msg.timeline.allEvents)}</a>
        <a class="sr-chip" href="${escapeHtml(localizedHref(locale, "/wiki/timeline?canon=true"))}" ${canonOnly ? 'aria-current="page"' : ""}>${escapeHtml(msg.timeline.canonOnly)}</a>
      </div>
      <ol class="sr-chrono-list">${itemsHtml}</ol>`,
  };
}

export async function renderGamesPage(
  store: BackendDataStore,
  locale: Locale,
  msg: SsrMessages,
  origin: string,
): Promise<RenderedPage> {
  const res = await store.listGames({ limit: 40 });
  const featured = [
    {
      slug: "budokai-tenkaichi-3",
      title: "Dragon Ball Z: Budokai Tenkaichi 3",
      runtime: "WebGPU / WASM",
      description: msg.games.bt3Desc,
      href: "/games#budokai-tenkaichi-3",
      cover:
        res.items.find((g) => g.slug === "budokai-tenkaichi-3")?.cover ??
        "https://cdn.dragonballfr.com/assets/games/budokai-tenkaichi-3.webp",
    },
    {
      slug: "dragon-ball-xenoverse-2",
      title: "Dragon Ball Xenoverse 2",
      runtime: "Steam / Native PC",
      description: msg.games.xv2Desc,
      href: steamStoreUrl(454650),
      cover:
        res.items.find((g) => g.slug === "dragon-ball-xenoverse-2")?.cover ??
        "https://cdn.dragonballfr.com/assets/games/xenoverse-2.webp",
    },
    {
      slug: "dragon-pixel",
      title: "Dragon Pixel",
      runtime: "WebGPU 120 FPS",
      description: msg.games.dragonPixelDesc,
      href: "/games#dragon-pixel",
      cover:
        res.items.find((g) => g.slug === "dragon-pixel")?.cover ??
        "https://cdn.dragonballfr.com/assets/games/dragon-pixel.webp",
    },
  ];

  const launcherCards = featured
    .map(
      (game) => `<article class="sr-game-tile" id="${escapeHtml(game.slug)}">
        <div class="sr-frame-media">
          <img src="${escapeHtml(game.cover)}" alt="${escapeHtml(game.title)}" loading="eager" crossorigin="anonymous" />
        </div>
        <div class="sr-game-body">
          <h3>${escapeHtml(game.title)}</h3>
          <span class="sr-frame-sub sr-mono">${escapeHtml(game.runtime)}</span>
          <p>${escapeHtml(game.description)}</p>
          <div class="sr-actions" style="margin-top:auto">
            <a class="sr-btn sr-btn-primary" href="${escapeHtml(game.href)}" ${game.href.startsWith("http") ? 'target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(game.href.startsWith("http") ? msg.games.openStore : msg.games.launchNative)}</a>
          </div>
        </div>
      </article>`,
    )
    .join("");

  const catalogCards = res.items
    .map(
      (game: GameItem) => `<article class="sr-frame-tile">
        <div class="sr-frame-media">
          ${game.cover ? `<img src="${escapeHtml(game.cover)}" alt="${escapeHtml(game.title)}" loading="lazy" crossorigin="anonymous" />` : ""}
        </div>
        <div class="sr-frame-caption">
          <span class="sr-frame-title">${escapeHtml(game.title)}</span>
          <span class="sr-frame-sub sr-mono">${escapeHtml(game.platforms ?? game.publisher ?? "")}</span>
        </div>
      </article>`,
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
      url: `${origin}${localizedHref(locale, "/games")}`,
      inLanguage: locale,
    },
    body: `<h1>${escapeHtml(msg.games.title)}</h1>
      <p style="margin-top:10px">${escapeHtml(msg.games.description)}</p>
      <div class="sr-stage-bar" style="margin-top:18px">
        <span id="sr-webgpu-status" class="sr-mono" data-ready="${escapeHtml(msg.games.webgpuReady)}" data-fallback="${escapeHtml(msg.games.webgpuFallback)}">${escapeHtml(msg.games.webgpuChecking)}</span>
      </div>
      <h2>${escapeHtml(msg.games.launcherHeading)}</h2>
      <div class="sr-games-grid">${launcherCards}</div>
      <h2>${escapeHtml(msg.games.catalogHeading)}</h2>
      <div class="sr-reel-grid">${catalogCards}</div>`,
  };
}

export async function renderAdminPage(
  store: BackendDataStore,
  locale: Locale,
  msg: SsrMessages,
  origin: string,
): Promise<RenderedPage> {
  const [dbHealth, stats]: [DbHealthStatus, Awaited<ReturnType<BackendDataStore["botStats"]>>] =
    await Promise.all([store.checkDb(), store.botStats()]);

  return {
    status: 200,
    title: msg.admin.title,
    description: msg.admin.description,
    activeNav: "admin",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: msg.admin.title,
      url: `${origin}${localizedHref(locale, "/admin")}`,
      inLanguage: locale,
    },
    body: `<h1>${escapeHtml(msg.admin.title)}</h1>
      <p style="margin-top:10px">${escapeHtml(msg.admin.description)}</p>
      <div class="sr-telemetry-grid">
        <section class="sr-panel">
          <h3>${escapeHtml(msg.admin.runtimeHeading)}</h3>
          <div class="sr-kv"><span>Server</span><span class="sr-mono">shenron-server ${escapeHtml(VERSION)}</span></div>
          <div class="sr-kv"><span>Bun</span><span class="sr-mono">${escapeHtml(Bun.version)}</span></div>
          <div class="sr-kv"><span>SSR</span><span class="sr-mono">Native Bun.serve</span></div>
        </section>
        <section class="sr-panel">
          <h3>${escapeHtml(msg.admin.databaseHeading)}</h3>
          <div class="sr-kv"><span>Status</span><span class="sr-mono">${escapeHtml(dbHealth.connected ? msg.admin.connected : msg.admin.fallbackMode)}</span></div>
          <div class="sr-kv"><span>Episodes</span><span class="sr-mono">${stats.counts.episodes}</span></div>
          <div class="sr-kv"><span>Movies</span><span class="sr-mono">${stats.counts.movies}</span></div>
          <div class="sr-kv"><span>Games</span><span class="sr-mono">${stats.counts.games}</span></div>
          <div class="sr-kv"><span>Timeline</span><span class="sr-mono">${stats.counts.timelineEvents}</span></div>
        </section>
        <section class="sr-panel">
          <h3>${escapeHtml(msg.admin.apiHeading)}</h3>
          <a class="sr-pillar-link" href="/api/openapi.json">${escapeHtml(msg.admin.openSpec)}</a>
          <a class="sr-pillar-link" href="/api/v1/frames/live">${escapeHtml(msg.admin.liveFramesEndpoint)}</a>
          <a class="sr-pillar-link" href="/api/v1/health">${escapeHtml(msg.admin.healthEndpoint)}</a>
        </section>
      </div>`,
  };
}

export function renderNotFoundPage(
  locale: Locale,
  msg: SsrMessages,
  origin: string,
): RenderedPage {
  return {
    status: 404,
    title: msg.notFound.title,
    description: msg.notFound.detail,
    activeNav: "none",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: msg.notFound.title,
      url: origin,
      inLanguage: locale,
    },
    body: `<section style="padding:48px 0">
      <h1>${escapeHtml(msg.notFound.heading)}</h1>
      <p style="margin-top:14px">${escapeHtml(msg.notFound.detail)}</p>
      <div class="sr-actions">
        <a class="sr-btn sr-btn-primary" href="${escapeHtml(localizedHref(locale, "/"))}">${escapeHtml(msg.notFound.backHome)}</a>
      </div>
    </section>`,
  };
}
