// SPDX-License-Identifier: Apache-2.0
/**
 * Refactored Dragon Ball Encyclopedia surfaces for `wiki.dragonballfr.com`
 * (and `/wiki/*` in local dev):
 *  - Wiki Hub (`/`)
 *  - Series Detail (`/series/:slug`)
 *  - Episodes Catalog & Canonical Episode Detail (`/episodes`, `/episodes/:slug`)
 *  - Movies Catalog & Movie Detail (`/films`, `/films/:slug`)
 *  - Characters Catalog & Character Detail (`/personnages`, `/personnages/:slug`)
 *  - Sagas Catalog & Saga Detail (`/sagas`, `/sagas/:slug`)
 *  - Manga Double-Page Spread Reader (`/manga`)
 *  - Canonical Age Chronology (`/chronologie`)
 *  - Cross-Entity Search (`/search`)
 */
import type { BotEpisodeSummary } from "@aphrody/shenron-api/bot-client";

import {
  type BackendDataStore,
  type CharacterItem,
  type MangaVolumeItem,
  type MovieItem,
  resolveSeriesMeta,
  type SagaItem,
  SERIES_REGISTRY,
  type TimelineItem,
} from "../api/data-store";
import type { SsrMessages } from "./i18n";
import { escapeHtml, type RenderedPage, renderLoreMarkdown } from "./pages";
import type { SurfaceContext } from "./subdomains";
import { renderDragonBallSphereSvg, renderKintoUnSvg } from "./toriyama";

const PLAY_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
const AZ_LETTERS = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")] as const;

function renderAzDirectoryBar(
  baseHref: string,
  activeLetter: string | undefined,
  extraParams: Record<string, string | undefined> = {},
): string {
  const buildHref = (letter?: string) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(extraParams)) {
      if (v) params.set(k, v);
    }
    if (letter) params.set("letter", letter);
    const qs = params.toString();
    return qs ? `${baseHref}?${qs}` : baseHref;
  };
  return `<nav class="sr-az-bar" aria-label="Index alphabétique A à Z">
    <a class="sr-az-link sr-mono" href="${escapeHtml(buildHref())}" ${!activeLetter ? 'aria-current="page"' : ""}>TOUS</a>
    ${AZ_LETTERS.map(
      (l) =>
        `<a class="sr-az-link sr-mono" href="${escapeHtml(buildHref(l))}" ${activeLetter === l ? 'aria-current="page"' : ""}>${escapeHtml(l)}</a>`,
    ).join("")}
  </nav>`;
}

function renderPagination(
  baseHref: string,
  currentPage: number,
  totalPages: number,
  extraParams: Record<string, string | undefined> = {},
): string {
  if (totalPages <= 1) return "";
  const buildHref = (page: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(extraParams)) {
      if (v) params.set(k, v);
    }
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return qs ? `${baseHref}?${qs}` : baseHref;
  };
  const pages: number[] = [];
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  if (start > 1) pages.push(1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages) pages.push(totalPages);
  return `<nav class="sr-pagination" aria-label="Pagination">
    ${currentPage > 1 ? `<a class="sr-page-btn" href="${escapeHtml(buildHref(currentPage - 1))}">‹ Précédent</a>` : ""}
    ${pages
      .map(
        (p) =>
          `<a class="sr-page-btn sr-mono" href="${escapeHtml(buildHref(p))}" ${p === currentPage ? 'aria-current="page"' : ""}>${p}</a>`,
      )
      .join("")}
    ${currentPage < totalPages ? `<a class="sr-page-btn" href="${escapeHtml(buildHref(currentPage + 1))}">Suivant ›</a>` : ""}
  </nav>`;
}

function matchesLetter(text: string | null | undefined, letter: string | undefined): boolean {
  if (!letter) return true;
  const clean = (text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
  if (!clean) return letter === "#";
  const first = clean[0] ?? "";
  if (letter === "#") return !/[A-Z]/.test(first);
  return first === letter.toUpperCase();
}

function fmtMin(sec: number | null | undefined, unit: string): string {
  if (!sec || sec <= 0) return "";
  return `${Math.max(1, Math.round(sec / 60))} ${unit}`;
}

/** Wiki Subdomain Landing Hub (`wiki.dragonballfr.com/`). */
export async function renderWikiHomePage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
): Promise<RenderedPage> {
  const [seriesList, stats, charsRes, sagasRes] = await Promise.all([
    store.listSeries(),
    store.botStats(),
    store.listCharacters({ limit: 8 }),
    store.listSagas({ limit: 8 }),
  ]);

  const seriesCards = seriesList
    .map(
      (s) => `<a class="sr-cr-card" href="${escapeHtml(ctx.wikiSeriesUrl(s.slug))}">
        <div class="sr-cr-thumb">
          ${s.heroImage ? `<img src="${escapeHtml(s.heroImage)}" alt="${escapeHtml(s.label)}" loading="lazy" crossorigin="anonymous" />` : `<div class="sr-thumb-fallback sr-mono">${escapeHtml(s.shortLabel)}</div>`}
          <span class="sr-cr-badge sr-mono">${s.episodeCount} ép.</span>
        </div>
        <div class="sr-cr-body">
          <span class="sr-cr-series sr-mono">${escapeHtml(s.years)} · ${escapeHtml(s.era)}</span>
          <span class="sr-cr-title">${escapeHtml(s.label)}</span>
        </div>
      </a>`,
    )
    .join("");

  const charCards = charsRes.items
    .map(
      (c: CharacterItem) => `<a class="sr-poster-card" href="${escapeHtml(ctx.wikiCharacterUrl(c.slug))}">
        <div class="sr-poster-frame">
          ${c.image ? `<img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.name)}" loading="lazy" crossorigin="anonymous" />` : ""}
        </div>
        <div class="sr-poster-body">
          <h3 class="sr-clamp-2">${escapeHtml(c.name)}</h3>
          <span class="sr-frame-sub">${escapeHtml(c.race ?? c.affiliation ?? "Univers Dragon Ball")}</span>
        </div>
      </a>`,
    )
    .join("");

  const sagaCards = sagasRes.items
    .map(
      (s: SagaItem) => `<a class="sr-cr-card" href="${escapeHtml(ctx.wikiSagaUrl(s.slug))}">
        <div class="sr-cr-thumb">
          ${s.image ? `<img src="${escapeHtml(s.image)}" alt="${escapeHtml(s.name)}" loading="lazy" crossorigin="anonymous" />` : ""}
          ${s.episodeStart && s.episodeEnd ? `<span class="sr-cr-badge sr-mono">Ép. ${s.episodeStart}–${s.episodeEnd}</span>` : ""}
        </div>
        <div class="sr-cr-body">
          <span class="sr-cr-series">${escapeHtml(s.series ?? "Dragon Ball")}</span>
          <span class="sr-cr-title">${escapeHtml(s.name)}</span>
        </div>
      </a>`,
    )
    .join("");

  const body = `
  <section class="sr-wiki-banner">
    ${renderKintoUnSvg("wiki-kinto", 148, "sr-kinto-deco")}
    <div class="sr-wiki-title-row">
      ${renderDragonBallSphereSvg(4, 42, "wiki-db")}
      <h1>Encyclopédie Dragon Ball FR</h1>
    </div>
    <p>Base canonique francophone : épisodes, films, personnages, sagas, mangas et chronologie officielle par Âges diégétiques.</p>
    <div class="sr-stat-strip sr-mono">
      <a class="sr-stat-pill" href="${escapeHtml(ctx.wikiUrl("/episodes"))}"><strong>${stats.counts.episodes}</strong><span>Épisodes</span></a>
      <a class="sr-stat-pill" href="${escapeHtml(ctx.wikiUrl("/films"))}"><strong>${stats.counts.movies}</strong><span>Films</span></a>
      <a class="sr-stat-pill" href="${escapeHtml(ctx.wikiUrl("/personnages"))}"><strong>${stats.counts.characters}</strong><span>Personnages</span></a>
      <a class="sr-stat-pill" href="${escapeHtml(ctx.wikiUrl("/sagas"))}"><strong>${stats.counts.sagas}</strong><span>Sagas</span></a>
      <a class="sr-stat-pill" href="${escapeHtml(ctx.wikiUrl("/chronologie"))}"><strong>${stats.counts.timelineEvents}</strong><span>Repères d’Âge</span></a>
    </div>
  </section>

  <section class="sr-shelf" aria-labelledby="wiki-series-h">
    <div class="sr-shelf-head">
      <h2 id="wiki-series-h">Séries animées</h2>
      <a class="sr-shelf-more" href="${escapeHtml(ctx.tvUrl("/"))}">Regarder sur Shenron TV</a>
    </div>
    <div class="sr-cr-grid">${seriesCards}</div>
  </section>

  ${
    charCards
      ? `<section class="sr-shelf" aria-labelledby="wiki-chars-h">
          <div class="sr-shelf-head">
            <h2 id="wiki-chars-h">Personnages</h2>
            <a class="sr-shelf-more" href="${escapeHtml(ctx.wikiUrl("/personnages"))}">Tout voir</a>
          </div>
          <div class="sr-poster-grid">${charCards}</div>
        </section>`
      : ""
  }

  ${
    sagaCards
      ? `<section class="sr-shelf" aria-labelledby="wiki-sagas-h">
          <div class="sr-shelf-head">
            <h2 id="wiki-sagas-h">Sagas canoniques</h2>
            <a class="sr-shelf-more" href="${escapeHtml(ctx.wikiUrl("/sagas"))}">Tout voir</a>
          </div>
          <div class="sr-cr-grid">${sagaCards}</div>
        </section>`
      : ""
  }`;

  return {
    status: 200,
    title: `Encyclopédie Dragon Ball — ${msg.siteName}`,
    description:
      "Encyclopédie Dragon Ball complète : 882 épisodes, 28 films, personnages, sagas, mangas et chronologie officielle.",
    activeNav: "home",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Wiki Dragon Ball FR",
      url: ctx.origin,
      inLanguage: ctx.locale,
    },
    body,
  };
}

/** Wiki Series Detail Page (`wiki.dragonballfr.com/series/:slug`). */
export async function renderWikiSeriesPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
  seriesSlugOrCode: string,
): Promise<RenderedPage | null> {
  const meta = resolveSeriesMeta(seriesSlugOrCode);
  if (!meta) return null;
  const listRes = await store.listEpisodes({ series: meta.code, limit: 200 });
  const lead = listRes.items[0];
  const heroImg = lead?.image ?? "";

  const seriesTabs = SERIES_REGISTRY.map(
    (s) =>
      `<a class="sr-chip" href="${escapeHtml(ctx.wikiSeriesUrl(s.slug))}" ${s.code === meta.code ? 'aria-current="page"' : ""}>${escapeHtml(s.shortLabel)}</a>`,
  ).join("");

  const firstEp = listRes.items[0];
  const latestEp = listRes.items[listRes.items.length - 1];

  const body = `
  <nav class="sr-breadcrumb" aria-label="Fil d’Ariane">
    <a href="${escapeHtml(ctx.wikiUrl("/"))}">Wiki</a>
    <span aria-hidden="true">/</span>
    <a href="${escapeHtml(ctx.wikiUrl("/episodes"))}">Épisodes</a>
    <span aria-hidden="true">/</span>
    <span aria-current="page">${escapeHtml(meta.label)}</span>
  </nav>

  <section class="sr-hero">
    <div class="sr-hero-media">
      ${heroImg ? `<img id="sr-stage-frame" class="sr-hero-img" src="${escapeHtml(heroImg)}" alt="" aria-hidden="true" crossorigin="anonymous" />` : ""}
      <canvas id="sr-aura-canvas" class="sr-hero-canvas" width="64" height="36" aria-hidden="true"></canvas>
      <div class="sr-hero-scrim" aria-hidden="true"></div>
    </div>
    <div class="sr-hero-copy">
      <h1>${escapeHtml(meta.label)}</h1>
      <p>${escapeHtml(meta.description)}</p>
      <dl class="sr-meta-grid sr-mono">
        <div><dt>Titre natif</dt><dd>${escapeHtml(meta.titleNative)}</dd></div>
        <div><dt>Romaji</dt><dd>${escapeHtml(meta.titleRomaji)}</dd></div>
        <div><dt>Type</dt><dd>TV</dd></div>
        <div><dt>Statut</dt><dd>${escapeHtml(meta.status)}</dd></div>
        <div><dt>Studio</dt><dd>${escapeHtml(meta.studio)}</dd></div>
        <div><dt>Période</dt><dd>${escapeHtml(meta.years)}</dd></div>
        <div><dt>Épisodes</dt><dd>${listRes.total}</dd></div>
        <div><dt>Ère</dt><dd>${escapeHtml(meta.era)}</dd></div>
        <div><dt>Versions</dt><dd>${escapeHtml(meta.langs.map((l) => l.toUpperCase()).join(" · "))}</dd></div>
      </dl>
      <div class="sr-actions">
        ${firstEp ? `<a class="sr-btn sr-btn-primary" href="${escapeHtml(ctx.watchEpisodeUrl(firstEp.canonicalSlug))}">${PLAY_SVG}<span>Premier EP</span></a>` : ""}
        ${latestEp && latestEp.id !== firstEp?.id ? `<a class="sr-btn sr-btn-secondary" href="${escapeHtml(ctx.watchEpisodeUrl(latestEp.canonicalSlug))}">${PLAY_SVG}<span>Dernier EP (#${latestEp.numberInSeries ?? latestEp.id})</span></a>` : ""}
        ${meta.trailerUrl ? `<a class="sr-btn sr-btn-secondary" href="${escapeHtml(meta.trailerUrl)}" target="_blank" rel="noopener noreferrer">${PLAY_SVG}<span>Bande-annonce</span></a>` : ""}
        <a class="sr-btn sr-btn-ghost" href="${escapeHtml(ctx.wikiUrl("/chronologie"))}">Chronologie</a>
      </div>
    </div>
  </section>

  <nav class="sr-chip-strip" aria-label="${escapeHtml(msg.tv.seriesHeading)}">${seriesTabs}</nav>

  <div class="sr-toolbar-row">
    <input id="sr-ep-filter" class="sr-input" type="search" placeholder="${escapeHtml(msg.tv.filterPlaceholder)}" autocomplete="off" />
    <button type="button" class="sr-chip" id="sr-ep-sort-btn" data-order="asc" aria-pressed="false">Inverser l’ordre (Récent d’abord)</button>
  </div>

  <ul class="sr-cr-grid-list" id="sr-ep-list">${listRes.items
    .map((ep: BotEpisodeSummary) => {
      const num = ep.numberInSeries
        ? `${msg.tv.episodePrefix} ${String(ep.numberInSeries).padStart(3, "0")}`
        : `#${ep.id}`;
      return `<li data-ep-num="${ep.numberInSeries ?? ep.id}" data-ep-search="${escapeHtml(`${ep.numberInSeries ?? ep.id} ${ep.title ?? ""} ${ep.titleJa ?? ""}`.toLowerCase())}">
        <article class="sr-cr-card">
          <a class="sr-cr-thumb" href="${escapeHtml(ctx.wikiEpisodeUrl(ep.canonicalSlug))}">
            ${ep.image ? `<img src="${escapeHtml(ep.image)}" alt="${escapeHtml(ep.title ?? num)}" loading="lazy" crossorigin="anonymous" />` : `<div class="sr-thumb-fallback sr-mono">${escapeHtml(num)}</div>`}
            <span class="sr-cr-badge sr-mono">${escapeHtml(num)}</span>
          </a>
          <div class="sr-cr-body">
            <a class="sr-cr-title" href="${escapeHtml(ctx.wikiEpisodeUrl(ep.canonicalSlug))}">${escapeHtml(ep.title ?? num)}</a>
            <div class="sr-card-actions">
              <a class="sr-inline-link" href="${escapeHtml(ctx.wikiEpisodeUrl(ep.canonicalSlug))}">Fiche</a>
              <a class="sr-inline-link sr-inline-play" href="${escapeHtml(ctx.watchEpisodeUrl(ep.canonicalSlug))}">${PLAY_SVG}<span>Regarder</span></a>
            </div>
          </div>
        </article>
      </li>`;
    })
    .join("")}</ul>
  <div id="sr-ep-empty" class="sr-empty-state" hidden>
    <p>${escapeHtml(msg.tv.emptyFilter)}</p>
    <button type="button" class="sr-btn sr-btn-secondary" id="sr-ep-reset">${escapeHtml(msg.tv.resetFilter)}</button>
  </div>`;

  return {
    status: 200,
    title: `${meta.label} — Épisodes — ${msg.siteName}`,
    description: meta.description,
    activeNav: "episodes",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "TVSeries",
      name: meta.label,
      numberOfEpisodes: listRes.total,
      url: `${ctx.origin}${ctx.wikiSeriesUrl(meta.slug)}`,
      inLanguage: ctx.locale,
    },
    body,
  };
}

/** Episodes Catalog with A-Z Directory & Numbered Pagination (`wiki.dragonballfr.com/episodes`). */
export async function renderWikiEpisodesListPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
  url: URL,
): Promise<RenderedPage> {
  const series = url.searchParams.get("series")?.trim() || undefined;
  const letter = url.searchParams.get("letter")?.trim().toUpperCase() || undefined;
  const pageSize = 48;
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);

  const res = letter
    ? await store.listEpisodes({ series, limit: 200, offset: 0 })
    : await store.listEpisodes({ series, limit: pageSize, offset: (page - 1) * pageSize });

  const filteredItems = letter
    ? res.items.filter((ep) => matchesLetter(ep.title ?? ep.canonicalSlug, letter))
    : res.items;
  const totalCount = letter ? filteredItems.length : res.total;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = letter
    ? filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize)
    : filteredItems;

  const chips = [
    `<a class="sr-chip" href="${escapeHtml(ctx.wikiUrl("/episodes"))}" ${!series ? 'aria-current="page"' : ""}>${escapeHtml(msg.tv.allSeries)}</a>`,
    ...SERIES_REGISTRY.map((meta) => {
      const active = series?.toUpperCase() === meta.code || series?.toLowerCase() === meta.slug;
      return `<a class="sr-chip" href="${escapeHtml(ctx.wikiSeriesUrl(meta.slug))}" ${active ? 'aria-current="page"' : ""}>${escapeHtml(meta.shortLabel)}</a>`;
    }),
  ].join("");

  const genreSubnav = [
    { label: "Sagas canoniques", href: ctx.wikiUrl("/sagas") },
    { label: "Films & OAV", href: ctx.wikiUrl("/films") },
    { label: "Personnages", href: ctx.wikiUrl("/personnages") },
    { label: "Chronologie", href: ctx.wikiUrl("/chronologie") },
    { label: "Sources & Index", href: ctx.wikiUrl("/sources") },
  ]
    .map((g) => `<a class="sr-subnav-link" href="${escapeHtml(g.href)}">${escapeHtml(g.label)}</a>`)
    .join("");

  const azBar = renderAzDirectoryBar(ctx.wikiUrl("/episodes"), letter, { series });
  const pagination = renderPagination(ctx.wikiUrl("/episodes"), safePage, totalPages, {
    series,
    letter,
  });

  const grid =
    pageItems.length > 0
      ? `<div class="sr-cr-grid">
          ${pageItems
            .map((ep) => {
              const num = ep.numberInSeries
                ? `${msg.tv.episodePrefix} ${String(ep.numberInSeries).padStart(3, "0")}`
                : `#${ep.id}`;
              const meta = resolveSeriesMeta(ep.series);
              const hasVf = meta?.langs.includes("vf") ?? false;
              return `<article class="sr-cr-card">
                <a class="sr-cr-thumb" href="${escapeHtml(ctx.wikiEpisodeUrl(ep.canonicalSlug))}">
                  ${ep.image ? `<img src="${escapeHtml(ep.image)}" alt="${escapeHtml(ep.title ?? num)}" loading="lazy" crossorigin="anonymous" />` : `<div class="sr-thumb-fallback sr-mono">${escapeHtml(num)}</div>`}
                  ${hasVf ? `<span class="sr-vf-ribbon sr-mono">VF</span>` : ""}
                  <span class="sr-cr-badge sr-mono">${escapeHtml(num)}</span>
                </a>
                <div class="sr-cr-body">
                  <span class="sr-cr-series">${escapeHtml(meta?.shortLabel ?? ep.series)}</span>
                  <a class="sr-cr-title" href="${escapeHtml(ctx.wikiEpisodeUrl(ep.canonicalSlug))}">${escapeHtml(ep.title ?? num)}</a>
                  <div class="sr-card-actions">
                    <a class="sr-inline-link" href="${escapeHtml(ctx.wikiEpisodeUrl(ep.canonicalSlug))}">Fiche</a>
                    <a class="sr-inline-link sr-inline-play" href="${escapeHtml(ctx.watchEpisodeUrl(ep.canonicalSlug))}">${PLAY_SVG}<span>Regarder</span></a>
                  </div>
                </div>
              </article>`;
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
      url: `${ctx.origin}${ctx.wikiUrl("/episodes")}`,
      inLanguage: ctx.locale,
    },
    body: `<h1>${escapeHtml(msg.episodes.title)}</h1>
      <nav class="sr-subnav-strip" aria-label="Catégories encyclopédiques">${genreSubnav}</nav>
      <nav class="sr-chip-strip" aria-label="${escapeHtml(msg.tv.seriesHeading)}">${chips}</nav>
      ${azBar}
      <p class="sr-frame-sub sr-mono" style="margin:10px 0 14px">${totalCount} épisode(s) · Page ${safePage}/${totalPages}</p>
      ${grid}
      ${pagination}`,
  };
}

/** Canonical Episode Detail Page (`wiki.dragonballfr.com/episodes/:slug`). */
export async function renderWikiEpisodeDetailPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
  slugOrId: string,
): Promise<RenderedPage | null> {
  const ep = await store.getEpisode(slugOrId);
  if (!ep) return null;
  const [neighbors, seriesList] = await Promise.all([
    store.getEpisodeNeighbors(ep),
    store.listEpisodes({ series: ep.series, limit: 12 }),
  ]);

  const lead = ep.frames[0]?.url ?? ep.image ?? "";
  const seriesMeta = resolveSeriesMeta(ep.series);
  const duration = fmtMin(ep.durationSec, msg.episodes.durationMin);
  const officialSources = ep.sources.filter((s) => s.kind === "official");
  const playableSources = ep.sources.filter((s) => s.kind !== "official");
  const numLabel = ep.numberInSeries
    ? `${msg.tv.episodePrefix} ${String(ep.numberInSeries).padStart(3, "0")}`
    : `#${ep.id}`;

  const body = `
  <nav class="sr-breadcrumb" aria-label="Fil d’Ariane">
    <a href="${escapeHtml(ctx.wikiUrl("/"))}">Wiki</a>
    <span aria-hidden="true">/</span>
    <a href="${escapeHtml(ctx.wikiSeriesUrl(ep.series))}">${escapeHtml(seriesMeta?.label ?? ep.series)}</a>
    <span aria-hidden="true">/</span>
    <span aria-current="page">${escapeHtml(numLabel)}</span>
  </nav>

  <section class="sr-hero">
    <div class="sr-hero-media">
      ${lead ? `<img id="sr-stage-frame" class="sr-hero-img" src="${escapeHtml(lead)}" alt="" aria-hidden="true" crossorigin="anonymous" />` : ""}
      <canvas id="sr-aura-canvas" class="sr-hero-canvas" width="64" height="36" aria-hidden="true"></canvas>
      <div class="sr-hero-scrim" aria-hidden="true"></div>
    </div>
    <div class="sr-hero-copy">
      <h1>${escapeHtml(ep.title ?? `${ep.series} #${ep.numberInSeries ?? ep.id}`)}</h1>
      ${ep.titleJa ? `<p class="sr-jp-sub">${escapeHtml(ep.titleJa)}</p>` : ""}
      ${ep.synopsis ? `<div class="sr-lore" style="margin-top:12px">${renderLoreMarkdown(ep.synopsis)}</div>` : ""}
      <div class="sr-actions">
        <a class="sr-btn sr-btn-primary" href="${escapeHtml(ctx.watchEpisodeUrl(ep.canonicalSlug))}">${PLAY_SVG}<span>${escapeHtml(msg.episodes.watchInTheater)}</span></a>
        ${neighbors.prev ? `<a class="sr-btn sr-btn-secondary" href="${escapeHtml(ctx.wikiEpisodeUrl(neighbors.prev.canonicalSlug))}">‹ ${escapeHtml(msg.episodes.previousEpisode)}</a>` : ""}
        ${neighbors.next ? `<a class="sr-btn sr-btn-secondary" href="${escapeHtml(ctx.wikiEpisodeUrl(neighbors.next.canonicalSlug))}">${escapeHtml(msg.episodes.nextEpisode)} ›</a>` : ""}
      </div>
    </div>
    <div class="sr-hero-meta">
      <a class="sr-aura-chip sr-mono" href="${escapeHtml(ctx.wikiSeriesUrl(ep.series))}">${escapeHtml(seriesMeta?.label ?? ep.series)} · ${escapeHtml(numLabel)}</a>
      ${duration ? `<span class="sr-frame-sub sr-mono">${escapeHtml(duration)} · ${ep.frameCount} ${escapeHtml(msg.episodes.framesUnit)}</span>` : ""}
    </div>
  </section>

  ${
    officialSources.length > 0 || playableSources.length > 0
      ? `<section aria-labelledby="ep-sources">
          <h2 id="ep-sources">${escapeHtml(msg.episodes.sourcesHeading)}</h2>
          <div class="sr-stage-bar">
            <div class="sr-source-pills">
              <a class="sr-btn sr-btn-primary" href="${escapeHtml(ctx.watchEpisodeUrl(ep.canonicalSlug))}">${PLAY_SVG}<span>Lire sur Shenron TV (${playableSources.length} flux)</span></a>
              ${officialSources
                .map(
                  (src) =>
                    `<a class="sr-btn sr-btn-secondary" href="${escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.label)}</a>`,
                )
                .join("")}
            </div>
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
              .slice(0, 12)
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
  }

  ${
    seriesList.items.length > 1
      ? `<section class="sr-shelf" aria-labelledby="ep-more-series">
          <div class="sr-shelf-head">
            <h2 id="ep-more-series">Dans ${escapeHtml(seriesMeta?.label ?? ep.series)}</h2>
            <a class="sr-shelf-more" href="${escapeHtml(ctx.wikiSeriesUrl(ep.series))}">Toute la série</a>
          </div>
          <div class="sr-cr-grid">
            ${seriesList.items
              .slice(0, 8)
              .map((item) => {
                const n = item.numberInSeries ? `${msg.tv.episodePrefix} ${String(item.numberInSeries).padStart(3, "0")}` : `#${item.id}`;
                return `<a class="sr-cr-card" href="${escapeHtml(ctx.wikiEpisodeUrl(item.canonicalSlug))}" ${item.id === ep.id ? 'aria-current="page"' : ""}>
                  <div class="sr-cr-thumb">
                    ${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title ?? n)}" loading="lazy" crossorigin="anonymous" />` : `<div class="sr-thumb-fallback sr-mono">${escapeHtml(n)}</div>`}
                    <span class="sr-cr-badge sr-mono">${escapeHtml(n)}</span>
                  </div>
                  <div class="sr-cr-body">
                    <span class="sr-cr-title">${escapeHtml(item.title ?? n)}</span>
                  </div>
                </a>`;
              })
              .join("")}
          </div>
        </section>`
      : ""
  }`;

  return {
    status: 200,
    title: `${ep.title ?? ep.canonicalSlug} — ${seriesMeta?.label ?? ep.series} — ${msg.siteName}`,
    description: ep.synopsis ?? msg.episodes.detailDescription,
    activeNav: "episodes",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "TVEpisode",
      name: ep.title ?? ep.canonicalSlug,
      episodeNumber: ep.numberInSeries ?? undefined,
      partOfSeries: { "@type": "TVSeries", name: seriesMeta?.label ?? ep.series },
      description: ep.synopsis ?? undefined,
      image: lead || undefined,
      url: `${ctx.origin}${ctx.wikiEpisodeUrl(ep.canonicalSlug)}`,
      inLanguage: ctx.locale,
    },
    body,
  };
}

/** Movies Encyclopedia Catalog (`wiki.dragonballfr.com/films`). */
export async function renderWikiMoviesPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
): Promise<RenderedPage> {
  const res = await store.listMovies({ limit: 60 });
  const cards = res.items
    .map((movie: MovieItem) => {
      const year = movie.releaseDate ? new Date(movie.releaseDate * 1000).getUTCFullYear() : null;
      const meta = [year, movie.durationMin ? `${movie.durationMin} ${msg.movies.runtimeMin}` : null]
        .filter(Boolean)
        .join(" · ");
      return `<article class="sr-poster-card" id="${escapeHtml(movie.slug)}">
        <a class="sr-poster-frame" href="${escapeHtml(ctx.wikiMovieUrl(movie.slug))}">
          ${movie.poster ? `<img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" crossorigin="anonymous" />` : ""}
        </a>
        <div class="sr-poster-body">
          <h3 class="sr-clamp-2"><a href="${escapeHtml(ctx.wikiMovieUrl(movie.slug))}">${escapeHtml(movie.title)}</a></h3>
          <span class="sr-frame-sub sr-mono">${escapeHtml(meta || movie.series || "")}</span>
          <div class="sr-card-actions">
            <a class="sr-inline-link" href="${escapeHtml(ctx.wikiMovieUrl(movie.slug))}">Fiche</a>
            <a class="sr-inline-link sr-inline-play" href="${escapeHtml(ctx.watchMovieUrl(movie.slug))}">${PLAY_SVG}<span>TV</span></a>
          </div>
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
      url: `${ctx.origin}${ctx.wikiUrl("/films")}`,
      inLanguage: ctx.locale,
    },
    body: `<h1>${escapeHtml(msg.movies.title)}</h1>
      <p style="margin-top:10px">${escapeHtml(msg.movies.description)}</p>
      <div class="sr-poster-grid">${cards || `<p>${escapeHtml(msg.movies.empty)}</p>`}</div>`,
  };
}

/** Movie Detail Page (`wiki.dragonballfr.com/films/:slug`). */
export async function renderWikiMovieDetailPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
  slugOrId: string,
): Promise<RenderedPage | null> {
  const movie = await store.getMovie(slugOrId);
  if (!movie) return null;
  const year = movie.releaseDate ? new Date(movie.releaseDate * 1000).getUTCFullYear() : null;

  const body = `
  <nav class="sr-breadcrumb" aria-label="Fil d’Ariane">
    <a href="${escapeHtml(ctx.wikiUrl("/"))}">Wiki</a>
    <span aria-hidden="true">/</span>
    <a href="${escapeHtml(ctx.wikiUrl("/films"))}">Films</a>
    <span aria-hidden="true">/</span>
    <span aria-current="page">${escapeHtml(movie.title)}</span>
  </nav>
  <section class="sr-detail-split">
    <div class="sr-detail-poster">
      ${movie.poster ? `<img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" crossorigin="anonymous" />` : ""}
    </div>
    <div class="sr-detail-info">
      <h1>${escapeHtml(movie.title)}</h1>
      ${movie.titleJa ? `<p class="sr-jp-sub">${escapeHtml(movie.titleJa)}</p>` : ""}
      <div class="sr-hero-tags sr-mono" style="margin-top:12px">
        ${year ? `<span>${year}</span>` : ""}
        ${movie.durationMin ? `<span>${movie.durationMin} min</span>` : ""}
        ${movie.series ? `<span>${escapeHtml(movie.series)}</span>` : ""}
      </div>
      ${movie.synopsis ? `<div class="sr-lore" style="margin-top:18px">${renderLoreMarkdown(movie.synopsis)}</div>` : ""}
      <div class="sr-actions">
        <a class="sr-btn sr-btn-primary" href="${escapeHtml(ctx.watchMovieUrl(movie.slug))}">${PLAY_SVG}<span>Regarder sur Shenron TV</span></a>
        ${movie.trailerUrl ? `<a class="sr-btn sr-btn-secondary" href="${escapeHtml(movie.trailerUrl)}" target="_blank" rel="noopener noreferrer">Bande-annonce</a>` : ""}
      </div>
    </div>
  </section>`;

  return {
    status: 200,
    title: `${movie.title} — ${msg.siteName}`,
    description: movie.synopsis ?? msg.movies.description,
    activeNav: "movies",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Movie",
      name: movie.title,
      image: movie.poster ?? undefined,
      description: movie.synopsis ?? undefined,
      url: `${ctx.origin}${ctx.wikiMovieUrl(movie.slug)}`,
      inLanguage: ctx.locale,
    },
    body,
  };
}

/** Characters Encyclopedia with A-Z Directory & Numbered Pagination (`wiki.dragonballfr.com/personnages`). */
export async function renderWikiCharactersPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
  url: URL,
): Promise<RenderedPage> {
  const q = url.searchParams.get("q")?.trim() || undefined;
  const race = url.searchParams.get("race")?.trim() || undefined;
  const letter = url.searchParams.get("letter")?.trim().toUpperCase() || undefined;
  const pageSize = 48;
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);

  const res = letter
    ? await store.listCharacters({ q, race, limit: 200, offset: 0 })
    : await store.listCharacters({ q, race, limit: pageSize, offset: (page - 1) * pageSize });

  const filtered = letter ? res.items.filter((c) => matchesLetter(c.name, letter)) : res.items;
  const totalCount = letter ? filtered.length : res.total;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = letter
    ? filtered.slice((safePage - 1) * pageSize, safePage * pageSize)
    : filtered;

  const raceFilters = ["Saiyan", "Terrien", "Namek", "Dieu de la Destruction", "Cyborg", "Démon"]
    .map((r) => {
      const active = race?.toLowerCase() === r.toLowerCase();
      return `<a class="sr-chip" href="${escapeHtml(ctx.wikiUrl(`/personnages?race=${encodeURIComponent(r)}`))}" ${active ? 'aria-current="page"' : ""}>${escapeHtml(r)}</a>`;
    })
    .join("");

  const azBar = renderAzDirectoryBar(ctx.wikiUrl("/personnages"), letter, { q, race });
  const pagination = renderPagination(ctx.wikiUrl("/personnages"), safePage, totalPages, {
    q,
    race,
    letter,
  });

  const cards = pageItems
    .map(
      (c) => `<a class="sr-poster-card" href="${escapeHtml(ctx.wikiCharacterUrl(c.slug))}">
        <div class="sr-poster-frame">
          ${c.image ? `<img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.name)}" loading="lazy" crossorigin="anonymous" />` : ""}
        </div>
        <div class="sr-poster-body">
          <h3 class="sr-clamp-2">${escapeHtml(c.name)}</h3>
          <span class="sr-frame-sub">${escapeHtml([c.race, c.affiliation].filter(Boolean).join(" · ") || "Dragon Ball")}</span>
          ${c.description ? `<p class="sr-card-excerpt sr-clamp-2">${escapeHtml(c.description)}</p>` : ""}
        </div>
      </a>`,
    )
    .join("");

  return {
    status: 200,
    title: `Personnages Dragon Ball — ${msg.siteName}`,
    description:
      "Encyclopédie des personnages Dragon Ball : Saiyans, Dieux de la Destruction, Terriens, Nameks et cyborgs.",
    activeNav: "episodes",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Personnages Dragon Ball",
      url: `${ctx.origin}${ctx.wikiUrl("/personnages")}`,
      inLanguage: ctx.locale,
    },
    body: `<h1>Personnages Dragon Ball</h1>
      <p style="margin-top:8px">${totalCount} fiches canoniques répertoriées · Page ${safePage}/${totalPages}.</p>
      <nav class="sr-chip-strip" aria-label="Filtrer par espèce">
        <a class="sr-chip" href="${escapeHtml(ctx.wikiUrl("/personnages"))}" ${!race ? 'aria-current="page"' : ""}>Toutes les espèces</a>
        ${raceFilters}
      </nav>
      ${azBar}
      <div class="sr-poster-grid" style="margin-top:20px">${cards || "<p>Aucun personnage trouvé.</p>"}</div>
      ${pagination}`,
  };
}

/** Character Detail Page (`wiki.dragonballfr.com/personnages/:slug`). */
export async function renderWikiCharacterDetailPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
  slugOrId: string,
): Promise<RenderedPage | null> {
  const c = await store.getCharacter(slugOrId);
  if (!c) return null;

  const body = `
  <nav class="sr-breadcrumb" aria-label="Fil d’Ariane">
    <a href="${escapeHtml(ctx.wikiUrl("/"))}">Wiki</a>
    <span aria-hidden="true">/</span>
    <a href="${escapeHtml(ctx.wikiUrl("/personnages"))}">Personnages</a>
    <span aria-hidden="true">/</span>
    <span aria-current="page">${escapeHtml(c.name)}</span>
  </nav>
  <section class="sr-detail-split">
    <div class="sr-detail-poster">
      ${c.image ? `<img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.name)}" crossorigin="anonymous" />` : ""}
    </div>
    <div class="sr-detail-info">
      <h1>${escapeHtml(c.name)}</h1>
      ${c.nameJa ? `<p class="sr-jp-sub">${escapeHtml(c.nameJa)}${c.nameRomaji ? ` · ${escapeHtml(c.nameRomaji)}` : ""}</p>` : ""}
      <div class="sr-hero-tags sr-mono" style="margin-top:12px">
        ${c.race ? `<span>${escapeHtml(c.race)}</span>` : ""}
        ${c.affiliation ? `<span>${escapeHtml(c.affiliation)}</span>` : ""}
        ${c.maxKi ? `<span>Forme max : ${escapeHtml(c.maxKi)}</span>` : ""}
      </div>
      ${c.description ? `<div class="sr-lore" style="margin-top:18px">${renderLoreMarkdown(c.description)}</div>` : ""}
      ${c.article ? `<div class="sr-lore" style="margin-top:18px">${renderLoreMarkdown(c.article)}</div>` : ""}
    </div>
  </section>`;

  return {
    status: 200,
    title: `${c.name} — Personnages — ${msg.siteName}`,
    description: c.description ?? `Fiche encyclopédique de ${c.name}.`,
    activeNav: "episodes",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Person",
      name: c.name,
      image: c.image ?? undefined,
      description: c.description ?? undefined,
      url: `${ctx.origin}${ctx.wikiCharacterUrl(c.slug)}`,
    },
    body,
  };
}

/** Sagas Encyclopedia (`wiki.dragonballfr.com/sagas` & `/sagas/:slug`). */
export async function renderWikiSagasPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
): Promise<RenderedPage> {
  const res = await store.listSagas({ limit: 80 });
  const cards = res.items
    .map(
      (s) => `<a class="sr-cr-card" href="${escapeHtml(ctx.wikiSagaUrl(s.slug))}">
        <div class="sr-cr-thumb">
          ${s.image ? `<img src="${escapeHtml(s.image)}" alt="${escapeHtml(s.name)}" loading="lazy" crossorigin="anonymous" />` : ""}
          ${s.episodeStart && s.episodeEnd ? `<span class="sr-cr-badge sr-mono">Ép. ${s.episodeStart}–${s.episodeEnd}</span>` : ""}
        </div>
        <div class="sr-cr-body">
          <span class="sr-cr-series">${escapeHtml(s.series ?? "Dragon Ball")}</span>
          <span class="sr-cr-title">${escapeHtml(s.name)}</span>
        </div>
      </a>`,
    )
    .join("");
  return {
    status: 200,
    title: `Sagas Dragon Ball — ${msg.siteName}`,
    description: "Toutes les sagas de Dragon Ball, DBZ, GT, Super et DAIMA avec leurs plages d’épisodes et de tomes.",
    activeNav: "timeline",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Sagas Dragon Ball",
      url: `${ctx.origin}${ctx.wikiUrl("/sagas")}`,
      inLanguage: ctx.locale,
    },
    body: `<h1>Sagas Dragon Ball</h1>
      <div class="sr-cr-grid" style="margin-top:20px">${cards}</div>`,
  };
}

export async function renderWikiSagaDetailPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
  slugOrId: string,
): Promise<RenderedPage | null> {
  const saga = await store.getSaga(slugOrId);
  if (!saga) return null;
  const epCards = saga.episodes
    .map((ep) => {
      const n = ep.numberInSeries ? `${msg.tv.episodePrefix} ${String(ep.numberInSeries).padStart(3, "0")}` : `#${ep.id}`;
      return `<a class="sr-cr-card" href="${escapeHtml(ctx.watchEpisodeUrl(ep.canonicalSlug))}">
        <div class="sr-cr-thumb">
          ${ep.image ? `<img src="${escapeHtml(ep.image)}" alt="${escapeHtml(ep.title ?? n)}" loading="lazy" crossorigin="anonymous" />` : `<div class="sr-thumb-fallback sr-mono">${escapeHtml(n)}</div>`}
          <span class="sr-cr-badge sr-mono">${escapeHtml(n)}</span>
        </div>
        <div class="sr-cr-body">
          <span class="sr-cr-title">${escapeHtml(ep.title ?? n)}</span>
        </div>
      </a>`;
    })
    .join("");

  return {
    status: 200,
    title: `${saga.name} — Sagas — ${msg.siteName}`,
    description: saga.description ?? saga.name,
    activeNav: "timeline",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CreativeWorkSeries",
      name: saga.name,
      url: `${ctx.origin}${ctx.wikiSagaUrl(saga.slug)}`,
    },
    body: `<nav class="sr-breadcrumb" aria-label="Fil d’Ariane">
        <a href="${escapeHtml(ctx.wikiUrl("/"))}">Wiki</a>
        <span aria-hidden="true">/</span>
        <a href="${escapeHtml(ctx.wikiUrl("/sagas"))}">Sagas</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">${escapeHtml(saga.name)}</span>
      </nav>
      <h1>${escapeHtml(saga.name)}</h1>
      ${saga.nameJa ? `<p class="sr-jp-sub">${escapeHtml(saga.nameJa)}</p>` : ""}
      ${saga.description ? `<div class="sr-lore" style="margin-top:14px">${renderLoreMarkdown(saga.description)}</div>` : ""}
      ${epCards ? `<h2 style="margin-top:32px">Épisodes de la saga (${saga.episodes.length})</h2><div class="sr-cr-grid">${epCards}</div>` : ""}`,
  };
}

const MANGA_SERIES_LABELS: Record<string, string> = {
  DB: "Dragon Ball (Tankōbon FR)",
  DBKZ: "Kanzenban (Perfect Edition)",
  DBJP: "Dragon Ball (Édition JP)",
  DBS: "Dragon Ball Super",
  SOSH: "Sōshūhen / Full Color",
  DBZ_ANIME_COMICS: "DBZ Anime Comics",
  DBS_ANIME_COMICS: "DBS Anime Comics",
  DBGT_ANIME_COMICS: "DBGT Anime Comics",
  DB_SD: "Dragon Ball SD",
  DB_MOVIES: "Films Anime Comics",
  ARALE: "Dr. Slump",
  JACO: "Jaco le Patrouilleur",
  NEKOMAJIN: "Neko Majin",
  DB_GAIDEN_YAMCHA: "Gaiden : Yamcha",
  DB_LIGHT_NOVELS: "Light Novels",
};

/** Manga Spread Reader (`wiki.dragonballfr.com/manga`). */
export async function renderWikiMangaPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
): Promise<RenderedPage> {
  const res = await store.listMangaVolumes({ limit: 350 });
  const seriesCounts = new Map<string, number>();
  for (const v of res.items) {
    seriesCounts.set(v.series, (seriesCounts.get(v.series) ?? 0) + 1);
  }
  const preferredOrder = ["DB", "DBKZ", "DBS", "DBJP", "SOSH", "DBZ_ANIME_COMICS", "DB_SD", "ARALE"];
  const orderedSeries = [
    ...preferredOrder.filter((s) => seriesCounts.has(s)),
    ...[...seriesCounts.keys()].filter((s) => !preferredOrder.includes(s)).sort(),
  ];

  const pages = res.items
    .filter((v): v is MangaVolumeItem & { cover: string } => Boolean(v.cover))
    .map((v) => ({
      url: v.cover,
      series: v.series,
      label: `${MANGA_SERIES_LABELS[v.series] ?? v.series} · ${msg.manga.volumePrefix} ${v.volumeNumber ?? v.id}${v.title ? ` — ${v.title}` : ""}`,
    }));
  const firstTwo = pages.slice(0, 2);

  const filterChips = [
    `<button type="button" class="sr-chip" data-manga-series="ALL" aria-pressed="true">Toutes (${res.items.length})</button>`,
    ...orderedSeries.map(
      (s) =>
        `<button type="button" class="sr-chip" data-manga-series="${escapeHtml(s)}" aria-pressed="false">${escapeHtml(MANGA_SERIES_LABELS[s] ?? s)} (${seriesCounts.get(s) ?? 0})</button>`,
    ),
  ].join("");

  return {
    status: 200,
    title: msg.manga.title,
    description: msg.manga.description,
    activeNav: "manga",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: msg.manga.title,
      url: `${ctx.origin}${ctx.wikiUrl("/manga")}`,
      inLanguage: ctx.locale,
    },
    body: `<h1>${escapeHtml(msg.manga.title)}</h1>
      <p style="margin-top:10px">${escapeHtml(msg.manga.description)}</p>
      <section class="sr-manga-stage" aria-label="${escapeHtml(msg.manga.title)}">
        <div class="sr-stage-bar" style="margin-top:0;margin-bottom:12px;flex-wrap:wrap;gap:8px">
          <div class="sr-source-pills">
            <button type="button" class="sr-chip" id="sr-manga-prev">${escapeHtml(msg.manga.prevSpread)}</button>
            <button type="button" class="sr-chip" id="sr-manga-next">${escapeHtml(msg.manga.nextSpread)}</button>
          </div>
          <div class="sr-source-pills" style="align-items:center;gap:8px">
            <select id="sr-manga-chapter-select" class="sr-chip" hidden aria-label="Choisir un chapitre"></select>
            <span id="sr-manga-status" class="sr-frame-sub sr-mono" aria-live="polite"></span>
          </div>
          <div class="sr-source-pills">
            <button type="button" class="sr-chip" id="sr-manga-mode" aria-pressed="true">${escapeHtml(msg.manga.spreadMode)}</button>
            <button type="button" class="sr-chip" id="sr-manga-dir" aria-pressed="true">${escapeHtml(msg.manga.rtlMode)}</button>
          </div>
        </div>
        <div class="sr-manga-spread" id="sr-manga-spread" dir="rtl" data-mode="spread" data-pages="${escapeHtml(JSON.stringify(pages))}">
          ${firstTwo
            .map(
              (page) => `<figure class="sr-manga-page" style="margin:0">
                <img src="${escapeHtml(page.url)}" alt="${escapeHtml(page.label)}" referrerpolicy="no-referrer" />
              </figure>`,
            )
            .join("")}
        </div>
      </section>
      <div class="sr-stage-bar" style="margin-top:28px;flex-wrap:wrap;gap:8px" role="group" aria-label="Filtrer par édition manga">
        ${filterChips}
      </div>
      <h2 id="manga-vols">${escapeHtml(msg.manga.volumesHeading)} (${res.items.length})</h2>
      <div class="sr-poster-grid" id="sr-manga-grid">
        ${res.items
          .map(
            (vol) => `<article class="sr-poster-card" role="button" tabindex="0" style="cursor:pointer" data-series="${escapeHtml(vol.series)}" data-volume-id="${vol.id}" data-volume-title="${escapeHtml(vol.title ?? `${msg.manga.volumePrefix} ${vol.volumeNumber ?? vol.id}`)}" data-volume-cover="${escapeHtml(vol.cover ?? "")}">
              <div class="sr-poster-frame">
                ${vol.cover ? `<img src="${escapeHtml(vol.cover)}" alt="${escapeHtml(vol.title ?? vol.series)}" loading="lazy" referrerpolicy="no-referrer" />` : `<div class="sr-thumb-fallback sr-mono">${escapeHtml(`${vol.series} #${vol.volumeNumber ?? vol.id}`)}</div>`}
              </div>
              <div class="sr-poster-body">
                <h3 class="sr-clamp-2">${escapeHtml(vol.title ?? `${msg.manga.volumePrefix} ${vol.volumeNumber ?? vol.id}`)}</h3>
                ${vol.titleJa ? `<span class="sr-frame-sub">${escapeHtml(vol.titleJa)}</span>` : ""}
                <span class="sr-frame-sub sr-mono">${escapeHtml(`${MANGA_SERIES_LABELS[vol.series] ?? vol.series} · ${msg.manga.volumePrefix} ${vol.volumeNumber ?? vol.id}`)}</span>
                ${vol.isbn ? `<span class="sr-frame-sub sr-mono">ISBN ${escapeHtml(vol.isbn)}</span>` : ""}
              </div>
            </article>`,
          )
          .join("")}
      </div>
      <script>
        (function(){
          const btns = document.querySelectorAll("[data-manga-series]");
          const cards = document.querySelectorAll("#sr-manga-grid [data-series]");
          const spread = document.getElementById("sr-manga-spread");
          const statusEl = document.getElementById("sr-manga-status");
          const chSelect = document.getElementById("sr-manga-chapter-select");
          btns.forEach((btn) => btn.addEventListener("click", () => {
            const target = btn.getAttribute("data-manga-series");
            btns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
            cards.forEach((c) => {
              c.hidden = target !== "ALL" && c.getAttribute("data-series") !== target;
            });
          }));
          const loadPages = async (params, fallbackTitle, fallbackCover) => {
            if (!spread) return;
            if (statusEl) statusEl.textContent = "Chargement des planches…";
            try {
              const res = await fetch("/api/v1/manga/pages?" + params.toString());
              if (!res.ok) throw new Error("HTTP " + res.status);
              const data = await res.json();
              if (chSelect) {
                if (Array.isArray(data.chapters) && data.chapters.length > 1) {
                  chSelect.innerHTML = data.chapters.map((ch) =>
                    '<option value="' + ch.id + '">' + (ch.title || ('Chapitre ' + (ch.chapterNumber ?? ch.id))) + ' (' + ch.pageCount + ' p.)</option>'
                  ).join("");
                  chSelect.hidden = false;
                } else {
                  chSelect.hidden = true;
                }
              }
              const list = Array.isArray(data.pages) && data.pages.length > 0
                ? data.pages.map((p) => ({
                    url: p.url,
                    label: (p.chapterTitle || fallbackTitle) + " — Page " + p.pageNumber,
                  }))
                : (fallbackCover ? [{ url: fallbackCover, label: fallbackTitle + " (Couverture)" }] : []);
              if (list.length > 0) {
                spread.dispatchEvent(new CustomEvent("sr:manga:load", { detail: { pages: list, title: fallbackTitle } }));
              } else if (statusEl) {
                statusEl.textContent = fallbackTitle + " — Aucune planche disponible";
              }
            } catch {
              if (fallbackCover) {
                spread.dispatchEvent(new CustomEvent("sr:manga:load", { detail: { pages: [{ url: fallbackCover, label: fallbackTitle }], title: fallbackTitle } }));
              } else if (statusEl) {
                statusEl.textContent = "Impossible de charger les planches.";
              }
            }
          };
          if (chSelect) {
            chSelect.addEventListener("change", () => {
              const cid = chSelect.value;
              if (!cid) return;
              const opt = chSelect.options[chSelect.selectedIndex];
              const q = new URLSearchParams({ chapterId: cid, limit: "500" });
              void loadPages(q, opt ? opt.textContent : "Chapitre", "");
            });
          }
          cards.forEach((card) => {
            const openVol = () => {
              const volId = card.getAttribute("data-volume-id");
              const title = card.getAttribute("data-volume-title") || "Tome";
              const cover = card.getAttribute("data-volume-cover") || "";
              if (!volId) return;
              const q = new URLSearchParams({ volumeId: volId, limit: "500" });
              void loadPages(q, title, cover);
              if (spread) spread.scrollIntoView({ behavior: "smooth", block: "start" });
            };
            card.addEventListener("click", openVol);
            card.addEventListener("keydown", (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openVol();
              }
            });
          });
        })();
      </script>`,
  };
}

/** Canonical Age Chronology (`wiki.dragonballfr.com/chronologie`). */
export async function renderWikiTimelinePage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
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
      url: `${ctx.origin}${ctx.wikiUrl("/chronologie")}`,
      inLanguage: ctx.locale,
    },
    body: `<h1>${escapeHtml(msg.timeline.title)}</h1>
      <p style="margin-top:10px">${escapeHtml(msg.timeline.description)}</p>
      <div class="sr-chip-strip">
        <a class="sr-chip" href="${escapeHtml(ctx.wikiUrl("/chronologie"))}" ${!canonOnly ? 'aria-current="page"' : ""}>${escapeHtml(msg.timeline.allEvents)}</a>
        <a class="sr-chip" href="${escapeHtml(ctx.wikiUrl("/chronologie?canon=true"))}" ${canonOnly ? 'aria-current="page"' : ""}>${escapeHtml(msg.timeline.canonOnly)}</a>
      </div>
      <ol class="sr-chrono-list">${itemsHtml}</ol>`,
  };
}

/** Canonical Sources & Live Coverage Directory (`wiki.dragonballfr.com/sources`). */
export async function renderWikiSourcesPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
): Promise<RenderedPage> {
  const overview = await store.listSources();
  const cov = overview.coverage;
  const rows = overview.items
    .map(
      (src) => `<tr>
        <td><strong>${escapeHtml(src.name)}</strong><div class="sr-frame-sub sr-mono">${escapeHtml(src.id)}</div></td>
        <td>${src.url ? `<a class="sr-inline-link" href="${escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.url)}</a>` : "—"}</td>
        <td class="sr-mono">${escapeHtml(src.licenseKey ?? "reference")}</td>
        <td class="sr-frame-sub">${escapeHtml(src.attributionTemplate ?? "Source indexée Shenron")}</td>
      </tr>`,
    )
    .join("");

  const body = `
  <nav class="sr-breadcrumb" aria-label="Fil d’Ariane">
    <a href="${escapeHtml(ctx.wikiUrl("/"))}">Wiki</a>
    <span aria-hidden="true">/</span>
    <span aria-current="page">Sources &amp; Couverture</span>
  </nav>

  <section class="sr-wiki-banner">
    <h1>Sources canoniques &amp; Indexation temps réel</h1>
    <p>Registre public des sources web, databooks japonais, références officielles et couverture média synchronisés vers PostgreSQL et le CDN R2.</p>
    <div class="sr-stat-strip sr-mono">
      <div class="sr-stat-pill"><strong>${overview.total}</strong><span>Sources actives</span></div>
      <div class="sr-stat-pill"><strong>${cov.episodesTotal}</strong><span>Épisodes</span></div>
      <div class="sr-stat-pill"><strong>${cov.episodesPlayable}</strong><span>Flux jouables</span></div>
      <div class="sr-stat-pill"><strong>${cov.episodesWithFrames}</strong><span>Avec frises</span></div>
      <div class="sr-stat-pill"><strong>${cov.assetsTotal}</strong><span>Assets CDN</span></div>
      <div class="sr-stat-pill"><strong>${cov.externalRecordsTotal}</strong><span>Documents RAG</span></div>
      <div class="sr-stat-pill"><strong>${cov.canonReferencesTotal}</strong><span>Réf. canon</span></div>
      <div class="sr-stat-pill"><strong>${cov.databooksTotal}</strong><span>Databooks</span></div>
    </div>
    <div class="sr-actions">
      <a class="sr-btn sr-btn-secondary" href="/api/v1/sources">JSON /api/v1/sources</a>
      <a class="sr-btn sr-btn-ghost" href="${escapeHtml(ctx.searchUrl("Beerus"))}">Explorer le corpus RAG</a>
    </div>
  </section>

  <div class="sr-table-wrap">
    <table class="sr-sources-table">
      <thead>
        <tr>
          <th scope="col">Source</th>
          <th scope="col">Origine</th>
          <th scope="col">Licence</th>
          <th scope="col">Attribution</th>
        </tr>
      </thead>
      <tbody>${rows || `<tr><td colspan="4">Aucune source enregistrée.</td></tr>`}</tbody>
    </table>
  </div>`;

  return {
    status: 200,
    title: `Sources & Indexation — ${msg.siteName}`,
    description:
      "Registre transparent des sources officielles, databooks et couverture en direct de l’encyclopédie Dragon Ball FR.",
    activeNav: "sources",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: "Sources et corpus Dragon Ball FR",
      url: `${ctx.origin}${ctx.wikiUrl("/sources")}`,
      inLanguage: ctx.locale,
    },
    body,
  };
}

/** Global Multi-Criteria + RAG Corpus Search Results Page (`/search?q=...`). */
export async function renderSearchPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
  url: URL,
): Promise<RenderedPage> {
  const q = url.searchParams.get("q")?.trim() ?? "";
  const category = url.searchParams.get("category")?.trim() || undefined;
  const seriesFilter = url.searchParams.get("series")?.trim() || undefined;
  const langFilter = url.searchParams.get("lang")?.trim().toLowerCase() || undefined;
  const canonOnly = url.searchParams.get("canon") === "true";

  const [rawResults, corpus] = q
    ? await Promise.all([
        store.search({ q, category, limit: 60 }),
        store.corpusSearch({ q, limit: 12 }),
      ])
    : [
        { query: "", total: 0, items: [] },
        { query: "", total: 0, hits: [] },
      ];

  const filteredItems = rawResults.items.filter((item) => {
    if (seriesFilter && item.kind === "episode") {
      const meta = resolveSeriesMeta(seriesFilter);
      const hay = `${item.subtitle ?? ""} ${item.href}`.toLowerCase();
      if (meta && !hay.includes(meta.code.toLowerCase()) && !hay.includes(meta.slug)) {
        return false;
      }
    }
    if (langFilter && (langFilter === "vf" || langFilter === "vostfr") && item.kind === "episode") {
      const meta = SERIES_REGISTRY.find(
        (m) =>
          (item.subtitle ?? "").toLowerCase().includes(m.code.toLowerCase()) ||
          item.href.toLowerCase().includes(m.slug),
      );
      if (meta && !meta.langs.includes(langFilter as "vostfr" | "vf")) return false;
    }
    if (canonOnly && item.kind === "timeline" && (item.subtitle ?? "").toLowerCase().includes("hors-canon")) {
      return false;
    }
    return true;
  });

  const cards = filteredItems
    .map((item) => {
      const targetHref =
        item.kind === "episode" && ctx.surface === "tv"
          ? ctx.watchEpisodeUrl(item.href.replace(/^\/wiki\/episodes\//, ""))
          : item.kind === "episode"
            ? ctx.wikiEpisodeUrl(item.href.replace(/^\/wiki\/episodes\//, ""))
            : item.kind === "movie"
              ? ctx.surface === "tv"
                ? ctx.watchMovieUrl(item.href.replace(/^\/wiki\/movies\//, ""))
                : ctx.wikiMovieUrl(item.href.replace(/^\/wiki\/movies\//, ""))
              : item.kind === "character"
                ? ctx.wikiCharacterUrl(item.href.replace(/^\/wiki\/characters\//, ""))
                : item.kind === "saga"
                  ? ctx.wikiSagaUrl(item.href.replace(/^\/wiki\/sagas\//, ""))
                  : item.kind === "game"
                    ? ctx.gameDetailUrl(item.href.replace(/^\/games\//, ""))
                    : ctx.wikiUrl("/chronologie");
      return `<a class="sr-cr-card" href="${escapeHtml(targetHref)}">
        <div class="sr-cr-thumb">
          ${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" crossorigin="anonymous" />` : `<div class="sr-thumb-fallback sr-mono">${escapeHtml(item.kind.toUpperCase())}</div>`}
          <span class="sr-cr-badge sr-mono">${escapeHtml(item.kind.toUpperCase())}</span>
        </div>
        <div class="sr-cr-body">
          ${item.subtitle ? `<span class="sr-cr-series">${escapeHtml(item.subtitle)}</span>` : ""}
          <span class="sr-cr-title">${escapeHtml(item.title)}</span>
        </div>
      </a>`;
    })
    .join("");

  const corpusHtml =
    corpus.hits.length > 0
      ? `<section class="sr-shelf" aria-labelledby="corpus-heading">
          <div class="sr-shelf-head">
            <h2 id="corpus-heading">Corpus &amp; Sources indexées (RAG · ${corpus.total})</h2>
            <a class="sr-shelf-more" href="${escapeHtml(ctx.wikiUrl("/sources"))}">Toutes les sources</a>
          </div>
          <div class="sr-upcoming-grid">
            ${corpus.hits
              .map(
                (hit) => `<a class="sr-upcoming-tile" href="${escapeHtml(hit.url)}" ${hit.url.startsWith("http") ? 'target="_blank" rel="noopener noreferrer"' : ""}>
                  <span class="sr-frame-sub sr-mono">${escapeHtml(hit.kind.toUpperCase())} · ${escapeHtml(hit.source)}</span>
                  <strong>${escapeHtml(hit.title)}</strong>
                  <span class="sr-frame-sub sr-clamp-2">${escapeHtml(hit.snippet)}</span>
                </a>`,
              )
              .join("")}
          </div>
        </section>`
      : "";

  const categoryOpts = [
    ["", "Toutes catégories"],
    ["episode", "Épisodes"],
    ["movie", "Films"],
    ["character", "Personnages"],
    ["saga", "Sagas"],
    ["game", "Jeux vidéo"],
    ["timeline", "Chronologie"],
  ]
    .map(
      ([val, lbl]) =>
        `<option value="${val}"${(category ?? "") === val ? " selected" : ""}>${escapeHtml(lbl)}</option>`,
    )
    .join("");

  const seriesOpts = [
    `<option value="">Toutes les séries</option>`,
    ...SERIES_REGISTRY.map(
      (m) =>
        `<option value="${escapeHtml(m.slug)}"${seriesFilter === m.slug || seriesFilter === m.code ? " selected" : ""}>${escapeHtml(m.shortLabel)}</option>`,
    ),
  ].join("");

  const langOpts = [
    ["", "Toutes versions"],
    ["vostfr", "VOSTFR"],
    ["vf", "VF"],
  ]
    .map(
      ([val, lbl]) =>
        `<option value="${val}"${(langFilter ?? "") === val ? " selected" : ""}>${escapeHtml(lbl)}</option>`,
    )
    .join("");

  return {
    status: 200,
    title: q ? `Recherche « ${q} » — ${msg.siteName}` : `Recherche — ${msg.siteName}`,
    description:
      "Recherche multi-critères et corpus RAG dans les épisodes, films, personnages, sagas, jeux, databooks et chronologie Dragon Ball.",
    activeNav: "none",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "SearchResultsPage",
      name: q ? `Recherche : ${q}` : "Recherche",
      url: `${ctx.origin}${ctx.searchUrl(q)}`,
    },
    body: `<h1>${q ? `Résultats pour « ${escapeHtml(q)} »` : "Rechercher dans l’univers Dragon Ball"}</h1>
      <form class="sr-search-page-form" action="${escapeHtml(ctx.searchUrl())}" method="get">
        <input class="sr-input" type="search" name="q" value="${escapeHtml(q)}" placeholder="Goku, Beerus, Namek, Broly, Xenoverse…" />
        <div class="sr-search-filters">
          <select name="category" class="sr-quick-select" aria-label="Catégorie">${categoryOpts}</select>
          <select name="series" class="sr-quick-select" aria-label="Série">${seriesOpts}</select>
          <select name="lang" class="sr-quick-select" aria-label="Version audio">${langOpts}</select>
          <label class="sr-chip sr-check-chip"><input type="checkbox" name="canon" value="true"${canonOnly ? " checked" : ""} /><span>Canon uniquement</span></label>
          <button type="submit" class="sr-btn sr-btn-primary">Rechercher</button>
        </div>
      </form>
      ${q ? `<p style="margin-top:14px">${filteredItems.length} résultat(s) catalogue${corpus.total > 0 ? ` · ${corpus.total} extrait(s) corpus RAG` : ""}.</p><div class="sr-cr-grid" style="margin-top:20px">${cards || "<p>Aucun résultat catalogue pour ces filtres.</p>"}</div>${corpusHtml}` : ""}`,
  };
}
