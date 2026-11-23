// SPDX-License-Identifier: Apache-2.0
/**
 * YouTube Watch + Crunchyroll Discover clean-room SSR surfaces for `tv.dragonballfr.com`
 * (and `/tv/*` in local development).
 */
import type { BotEpisodeDetail, BotEpisodeSummary } from "@aphrody/shenron-api/bot-client";

import {
  type BackendDataStore,
  type MovieDetail,
  type MovieItem,
  resolveSeriesMeta,
  SERIES_REGISTRY,
} from "../api/data-store";
import type { SsrMessages } from "./i18n";
import { escapeHtml, type RenderedPage, renderLoreMarkdown } from "./pages";
import type { SurfaceContext } from "./subdomains";

const PLAY_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
const PLAY_LG_SVG = `<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
const BOOKMARK_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
const SHARE_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`;
const WIKI_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 4h7a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-7a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h8z"/></svg>`;
const STAR_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;

function fmtMin(sec: number | null | undefined): string {
  if (!sec || sec <= 0) return "24 min";
  return `${Math.max(1, Math.round(sec / 60))} min`;
}

function fmtAirDate(epochSec: number | null | undefined, locale: string): string {
  if (!epochSec) return "";
  try {
    return new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "fr-FR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date(epochSec * 1000));
  } catch {
    return "";
  }
}

function fmtShortDate(epochSec: number | null | undefined): string {
  if (!epochSec) return "";
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    }).format(new Date(epochSec * 1000));
  } catch {
    return "";
  }
}

function renderSocialPanels(targetType: "episode" | "movie", targetId: string): string {
  const commentTargetId = `${targetType}:${targetId}`;
  const starButtons = [1, 2, 3, 4, 5]
    .map(
      (score) =>
        `<button type="button" class="sr-star-btn" data-rating-score="${score}" aria-label="Noter ${score} sur 5" aria-pressed="false">${STAR_SVG}</button>`,
    )
    .join("");
  return `
  <section class="sr-social-panel" id="sr-ratings-panel" data-target-type="${escapeHtml(targetType)}" data-target-id="${escapeHtml(targetId)}" aria-labelledby="sr-ratings-heading">
    <div class="sr-social-head">
      <h2 id="sr-ratings-heading">Note de la communauté</h2>
      <span class="sr-frame-sub sr-mono" id="sr-rating-summary">Chargement des notes…</span>
    </div>
    <div class="sr-stars" role="group" aria-label="Attribuer une note de 1 à 5 étoiles">${starButtons}</div>
    <span class="sr-frame-sub" id="sr-rating-feedback" aria-live="polite"></span>
  </section>

  <section class="sr-social-panel" id="sr-comments-panel" data-target-kind="wiki" data-target-id="${escapeHtml(commentTargetId)}" aria-labelledby="sr-comments-heading">
    <div class="sr-social-head">
      <h2 id="sr-comments-heading">Discussion</h2>
      <span class="sr-frame-sub sr-mono" id="sr-comments-count">0 avis</span>
    </div>
    <form class="sr-comment-form" id="sr-comment-form">
      <textarea id="sr-comment-body" class="sr-input sr-textarea" rows="3" maxlength="2000" placeholder="Partagez votre analyse, vos références manga ou un moment marquant…" aria-label="Écrire un commentaire" required></textarea>
      <div class="sr-comment-form-foot">
        <span class="sr-frame-sub" id="sr-comment-status" aria-live="polite">Connectez Discord pour afficher votre pseudo vérifié, ou publiez en invité.</span>
        <button type="submit" class="sr-btn sr-btn-primary">Publier</button>
      </div>
    </form>
    <ul class="sr-comment-list" id="sr-comment-list"></ul>
  </section>`;
}

function renderEpisodeCard(ep: BotEpisodeSummary, ctx: SurfaceContext, msg: SsrMessages): string {
  const meta = resolveSeriesMeta(ep.series);
  const langs = meta?.langs ?? ["vostfr"];
  const hasVf = langs.includes("vf");
  const numLabel = ep.numberInSeries
    ? `${msg.tv.episodePrefix} ${String(ep.numberInSeries).padStart(3, "0")}`
    : `#${ep.id}`;
  const href = ctx.watchEpisodeUrl(ep.canonicalSlug);
  const airDate = fmtShortDate(ep.airDate);
  return `<a class="sr-cr-card" href="${escapeHtml(href)}" data-langs="${escapeHtml(langs.join(","))}">
    <div class="sr-cr-thumb">
      ${ep.image ? `<img src="${escapeHtml(ep.image)}" alt="${escapeHtml(ep.title ?? numLabel)}" loading="lazy" crossorigin="anonymous" />` : `<div class="sr-thumb-fallback sr-mono">${escapeHtml(numLabel)}</div>`}
      ${hasVf ? `<span class="sr-vf-ribbon sr-mono">VF</span>` : ""}
      <span class="sr-cr-badge sr-mono">${escapeHtml(fmtMin(ep.durationSec))}</span>
      ${ep.playable ? `<span class="sr-cr-play-pill" aria-hidden="true">${PLAY_SVG}</span>` : ""}
    </div>
    <div class="sr-cr-body">
      <span class="sr-cr-series">${escapeHtml(meta?.shortLabel ?? ep.series)} · <span class="sr-mono">${escapeHtml(numLabel)}</span>${airDate ? ` · <span class="sr-mono">${escapeHtml(airDate)}</span>` : ""}</span>
      <span class="sr-cr-title">${escapeHtml(ep.title ?? numLabel)}</span>
    </div>
  </a>`;
}

function renderMoviePosterCard(movie: MovieItem, ctx: SurfaceContext, msg: SsrMessages): string {
  const year = movie.releaseDate ? new Date(movie.releaseDate * 1000).getUTCFullYear() : null;
  const sub = [year, movie.durationMin ? `${movie.durationMin} ${msg.movies.runtimeMin}` : null]
    .filter(Boolean)
    .join(" · ");
  return `<a class="sr-poster-card" href="${escapeHtml(ctx.watchMovieUrl(movie.slug))}" data-langs="vostfr,vf">
    <div class="sr-poster-frame">
      ${movie.poster ? `<img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" crossorigin="anonymous" />` : ""}
      <span class="sr-vf-ribbon sr-mono">VF</span>
      ${movie.playable ? `<span class="sr-cr-play-pill" aria-hidden="true">${PLAY_SVG}</span>` : ""}
    </div>
    <div class="sr-poster-body">
      <h3 class="sr-clamp-2">${escapeHtml(movie.title)}</h3>
      <span class="sr-frame-sub sr-mono">${escapeHtml(sub || movie.series || "")}</span>
    </div>
  </a>`;
}

/** Crunchyroll Discover + VoirAnime Fast-Feed (`tv.dragonballfr.com/`). */
export async function renderTvDiscoverPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
): Promise<RenderedPage> {
  const [seriesList, beerusEps, daimaEps, dbzEps, moviesRes, gamesRes] = await Promise.all([
    store.listSeries(),
    store.listEpisodes({ series: "DBS_BEERUS", limit: 12 }),
    store.listEpisodes({ series: "DB_DAIMA", limit: 12 }),
    store.listEpisodes({ series: "DBZ", limit: 12 }),
    store.listMovies({ limit: 12 }),
    store.listGames({ limit: 6 }),
  ]);

  const featuredSeries = seriesList.filter((s) => s.episodeCount > 0).slice(0, 4);
  const slides = (featuredSeries.length > 0 ? featuredSeries : seriesList.slice(0, 3)).map((s, idx) => {
    const startHref = s.firstEpisodeSlug ? ctx.watchEpisodeUrl(s.firstEpisodeSlug) : ctx.tvSeriesUrl(s.slug);
    return `<article class="sr-cr-hero-slide" data-hero-slide="${idx}" ${idx > 0 ? "hidden" : ""}>
      <div class="sr-hero-media">
        ${s.heroImage ? `<img ${idx === 0 ? 'id="sr-stage-frame"' : ""} class="sr-hero-img" src="${escapeHtml(s.heroImage)}" alt="" aria-hidden="true" crossorigin="anonymous" />` : ""}
        ${idx === 0 ? '<canvas id="sr-aura-canvas" class="sr-hero-canvas" width="64" height="36" aria-hidden="true"></canvas>' : ""}
        <div class="sr-hero-scrim" aria-hidden="true"></div>
      </div>
      <div class="sr-hero-copy">
        <h1>${escapeHtml(s.label)}</h1>
        <p>${escapeHtml(s.description)}</p>
        <div class="sr-hero-tags sr-mono">
          <span>${escapeHtml(s.years)}</span>
          <span>${s.episodeCount} épisodes</span>
          <span>${escapeHtml(s.era)}</span>
          <span>${escapeHtml(s.langs.map((l) => l.toUpperCase()).join(" · "))}</span>
        </div>
        <div class="sr-actions">
          <a class="sr-btn sr-btn-primary" href="${escapeHtml(startHref)}">${PLAY_SVG}<span>Regarder maintenant</span></a>
          <a class="sr-btn sr-btn-secondary" href="${escapeHtml(ctx.tvSeriesUrl(s.slug))}">Voir les épisodes</a>
          <a class="sr-btn sr-btn-ghost" href="${escapeHtml(ctx.wikiSeriesUrl(s.slug))}">${WIKI_SVG}<span>Fiche Wiki</span></a>
        </div>
      </div>
    </article>`;
  });

  const carouselDots = slides
    .map(
      (_, idx) =>
        `<button type="button" class="sr-carousel-dot" data-hero-dot="${idx}" role="tab" aria-selected="${idx === 0 ? "true" : "false"}" aria-label="Slide ${idx + 1}"></button>`,
    )
    .join("");

  const seriesStrip = seriesList
    .map(
      (s) =>
        `<a class="sr-series-pill" href="${escapeHtml(ctx.tvSeriesUrl(s.slug))}" data-langs="${escapeHtml(s.langs.join(","))}">
          <span>${escapeHtml(s.shortLabel)}</span>
          <span class="sr-mono sr-pill-count">${s.episodeCount}</span>
        </a>`,
    )
    .join("");

  const ongoingCards = seriesList
    .map((s) => {
      const hasVf = s.langs.includes("vf");
      const pills = s.latestEpisodes
        .slice(0, 2)
        .map((ep) => {
          const epCode = String(ep.numberInSeries ?? ep.id).padStart(2, "0");
          const dt = fmtShortDate(ep.airDate);
          return `<a class="sr-ep-pill sr-mono" href="${escapeHtml(ctx.watchEpisodeUrl(ep.canonicalSlug))}" title="${escapeHtml(ep.title ?? `Épisode ${epCode}`)}">
            <span>EP ${escapeHtml(epCode)}</span>
            ${dt ? `<span class="sr-ep-pill-date">${escapeHtml(dt)}</span>` : ""}
          </a>`;
        })
        .join("");
      return `<article class="sr-cr-card sr-series-feed-card" data-langs="${escapeHtml(s.langs.join(","))}">
        <a class="sr-cr-thumb" href="${escapeHtml(ctx.tvSeriesUrl(s.slug))}">
          ${s.heroImage ? `<img src="${escapeHtml(s.heroImage)}" alt="${escapeHtml(s.label)}" loading="lazy" crossorigin="anonymous" />` : `<div class="sr-thumb-fallback sr-mono">${escapeHtml(s.shortLabel)}</div>`}
          ${hasVf ? `<span class="sr-vf-ribbon sr-mono">VF</span>` : ""}
          <span class="sr-cr-badge sr-mono">${escapeHtml(s.status)} · ${s.episodeCount} ép.</span>
        </a>
        <div class="sr-cr-body">
          <span class="sr-cr-series sr-mono">${escapeHtml(s.years)} · ${escapeHtml(s.langs.map((l) => l.toUpperCase()).join(" / "))}</span>
          <a class="sr-cr-title" href="${escapeHtml(ctx.tvSeriesUrl(s.slug))}">${escapeHtml(s.label)}</a>
          ${pills ? `<div class="sr-ep-pills" aria-label="Derniers épisodes">${pills}</div>` : ""}
        </div>
      </article>`;
    })
    .join("");

  const maxBeerusEp = beerusEps.items.reduce(
    (max, ep) => Math.max(max, ep.numberInSeries ?? 0),
    0,
  );
  const upcomingItems = [
    {
      badge: "ANIME · SIMULCAST",
      title: `Dragon Ball Super : Beerus — Épisode ${String(maxBeerusEp + 1).padStart(2, "0")}`,
      sub: "Prochaine diffusion Fuji TV / Simulcast VOSTFR",
      href: ctx.tvSeriesUrl("DBS_BEERUS"),
    },
    {
      badge: "ANIME · SIMULCAST",
      title: `Dragon Ball Super : Beerus — Épisode ${String(maxBeerusEp + 2).padStart(2, "0")}`,
      sub: "Arc du Dieu de la Destruction — indexation automatique",
      href: ctx.wikiSeriesUrl("DBS_BEERUS"),
    },
    ...gamesRes.items.slice(0, 2).map((g) => ({
      badge: "JEUX · MAJ",
      title: g.title,
      sub: [g.developer, g.platforms].filter(Boolean).join(" · ") || "Fiche jeu Dragon Ball",
      href: ctx.gameDetailUrl(g.slug),
    })),
  ];

  const upcomingGrid = upcomingItems
    .map(
      (item) => `<a class="sr-upcoming-tile" href="${escapeHtml(item.href)}">
        <span class="sr-frame-sub sr-mono">${escapeHtml(item.badge)}</span>
        <strong>${escapeHtml(item.title)}</strong>
        <span class="sr-frame-sub">${escapeHtml(item.sub)}</span>
      </a>`,
    )
    .join("");

  const renderShelf = (id: string, title: string, moreHref: string, eps: BotEpisodeSummary[]) =>
    eps.length > 0
      ? `<section class="sr-shelf" aria-labelledby="${id}">
          <div class="sr-shelf-head">
            <h2 id="${id}">${escapeHtml(title)}</h2>
            <a class="sr-shelf-more" href="${escapeHtml(moreHref)}">Tout voir</a>
          </div>
          <div class="sr-cr-grid">${eps.slice(0, 8).map((e) => renderEpisodeCard(e, ctx, msg)).join("")}</div>
        </section>`
      : "";

  const body = `
  <section class="sr-cr-carousel" id="sr-cr-carousel" aria-label="Séries à l’affiche">
    ${slides.join("")}
    ${
      slides.length > 1
        ? `<div class="sr-carousel-nav">
            <button type="button" class="sr-carousel-arrow" data-hero-prev aria-label="Précédent">‹</button>
            <div class="sr-carousel-dots" role="tablist">${carouselDots}</div>
            <button type="button" class="sr-carousel-arrow" data-hero-next aria-label="Suivant">›</button>
          </div>`
        : ""
    }
  </section>

  <div class="sr-discover-bar">
    <div class="sr-lang-tabs" id="sr-lang-tabs" role="tablist" aria-label="Filtrer par version audio">
      <button type="button" class="sr-chip" role="tab" data-lang-filter="all" aria-selected="true" aria-pressed="true">TOUS</button>
      <button type="button" class="sr-chip" role="tab" data-lang-filter="vostfr" aria-selected="false" aria-pressed="false">VOSTFR</button>
      <button type="button" class="sr-chip" role="tab" data-lang-filter="vf" aria-selected="false" aria-pressed="false">VF</button>
    </div>
    <nav class="sr-series-strip" aria-label="${escapeHtml(msg.tv.seriesHeading)}">${seriesStrip}</nav>
  </div>

  <section class="sr-shelf" id="sr-continue-watching" hidden aria-labelledby="cw-heading">
    <div class="sr-shelf-head">
      <h2 id="cw-heading">Reprendre la lecture</h2>
    </div>
    <div class="sr-cr-grid" id="sr-continue-grid">
      <div class="sr-skeleton-card" aria-hidden="true"></div>
      <div class="sr-skeleton-card" aria-hidden="true"></div>
      <div class="sr-skeleton-card" aria-hidden="true"></div>
      <div class="sr-skeleton-card" aria-hidden="true"></div>
    </div>
  </section>

  <section class="sr-shelf" aria-labelledby="shelf-ongoing">
    <div class="sr-shelf-head">
      <h2 id="shelf-ongoing">Séries &amp; Derniers épisodes</h2>
      <a class="sr-shelf-more" href="${escapeHtml(ctx.wikiUrl("/episodes"))}">Catalogue A–Z</a>
    </div>
    <div class="sr-cr-grid">${ongoingCards}</div>
  </section>

  ${renderShelf("shelf-beerus", "Dragon Ball Super : Beerus", ctx.tvSeriesUrl("DBS_BEERUS"), beerusEps.items)}
  ${renderShelf("shelf-daima", "Dragon Ball DAIMA", ctx.tvSeriesUrl("DB_DAIMA"), daimaEps.items)}
  ${renderShelf("shelf-dbz", "Dragon Ball Z — Épisodes cultes", ctx.tvSeriesUrl("DBZ"), dbzEps.items)}

  <section class="sr-shelf" aria-labelledby="shelf-upcoming">
    <div class="sr-shelf-head">
      <h2 id="shelf-upcoming">Prochainement</h2>
      <a class="sr-shelf-more" href="${escapeHtml(ctx.wikiUrl("/sources"))}">Suivi d’indexation</a>
    </div>
    <div class="sr-upcoming-grid">${upcomingGrid}</div>
  </section>

  ${
    moviesRes.items.length > 0
      ? `<section class="sr-shelf" aria-labelledby="shelf-movies">
          <div class="sr-shelf-head">
            <h2 id="shelf-movies">${escapeHtml(msg.home.moviesHeading)}</h2>
            <a class="sr-shelf-more" href="${escapeHtml(ctx.tvUrl("/films"))}">Tous les films</a>
          </div>
          <div class="sr-poster-grid">${moviesRes.items.slice(0, 10).map((m) => renderMoviePosterCard(m, ctx, msg)).join("")}</div>
        </section>`
      : ""
  }`;

  return {
    status: 200,
    title: msg.tv.title,
    description: msg.tv.description,
    activeNav: "tv",
    needsHls: false,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Shenron TV — Dragon Ball FR",
      url: ctx.origin,
      inLanguage: ctx.locale,
    },
    body,
  };
}

/** Crunchyroll Series Browse Page on `tv.dragonballfr.com/series/:slug`. */
export async function renderTvSeriesPage(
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
      `<a class="sr-chip" href="${escapeHtml(ctx.tvSeriesUrl(s.slug))}" ${s.code === meta.code ? 'aria-current="page"' : ""}>${escapeHtml(s.shortLabel)}</a>`,
  ).join("");

  const firstEp = listRes.items[0];
  const latestEp = listRes.items[listRes.items.length - 1];

  const body = `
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
        <a class="sr-btn sr-btn-ghost" href="${escapeHtml(ctx.wikiSeriesUrl(meta.slug))}">${WIKI_SVG}<span>Page Wiki</span></a>
      </div>
    </div>
  </section>

  <nav class="sr-chip-strip" aria-label="${escapeHtml(msg.tv.seriesHeading)}">${seriesTabs}</nav>

  <div class="sr-toolbar-row">
    <input id="sr-ep-filter" class="sr-input" type="search" placeholder="${escapeHtml(msg.tv.filterPlaceholder)}" autocomplete="off" />
    <div class="sr-lang-tabs" id="sr-lang-tabs" role="tablist" aria-label="Filtrer par version audio">
      <button type="button" class="sr-chip" role="tab" data-lang-filter="all" aria-selected="true" aria-pressed="true">TOUS</button>
      <button type="button" class="sr-chip" role="tab" data-lang-filter="vostfr" aria-selected="false" aria-pressed="false">VOSTFR</button>
      <button type="button" class="sr-chip" role="tab" data-lang-filter="vf" aria-selected="false" aria-pressed="false">VF</button>
    </div>
    <button type="button" class="sr-chip" id="sr-ep-sort-btn" data-order="asc" aria-pressed="false">Inverser l’ordre (Récent d’abord)</button>
  </div>

  <ul class="sr-cr-grid-list" id="sr-ep-list">
    ${listRes.items
      .map(
        (ep) =>
          `<li data-ep-num="${ep.numberInSeries ?? ep.id}" data-langs="${escapeHtml(meta.langs.join(","))}" data-ep-search="${escapeHtml(`${ep.numberInSeries ?? ep.id} ${ep.title ?? ""} ${ep.titleJa ?? ""}`.toLowerCase())}">
            ${renderEpisodeCard(ep, ctx, msg)}
          </li>`,
      )
      .join("")}
  </ul>
  <div id="sr-ep-empty" class="sr-empty-state" hidden>
    <p>${escapeHtml(msg.tv.emptyFilter)}</p>
    <button type="button" class="sr-btn sr-btn-secondary" id="sr-ep-reset">${escapeHtml(msg.tv.resetFilter)}</button>
  </div>`;

  return {
    status: 200,
    title: `${meta.label} — Shenron TV`,
    description: meta.description,
    activeNav: "tv",
    needsHls: false,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "TVSeries",
      name: meta.label,
      numberOfEpisodes: listRes.total,
      url: `${ctx.origin}${ctx.tvSeriesUrl(meta.slug)}`,
      inLanguage: ctx.locale,
    },
    body,
  };
}

/** YouTube Watch Cinema Stage for an Episode (`tv.dragonballfr.com/watch/:slug`). */
export async function renderTvWatchPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
  slugOrId: string | undefined,
  url: URL,
): Promise<RenderedPage | null> {
  const seriesParam = url.searchParams.get("series")?.trim() || undefined;
  let activeEpisode: BotEpisodeDetail | null = null;
  if (slugOrId) {
    activeEpisode = await store.getEpisode(slugOrId);
  }
  if (!activeEpisode) {
    const fallbackList = await store.listEpisodes({ series: seriesParam ?? "DBS_BEERUS", limit: 1 });
    const first = fallbackList.items[0];
    if (first) activeEpisode = await store.getEpisode(first.canonicalSlug);
  }
  if (!activeEpisode) return null;

  const [seriesEpisodes, neighbors] = await Promise.all([
    store.listEpisodes({ series: activeEpisode.series, limit: 200 }),
    store.getEpisodeNeighbors(activeEpisode),
  ]);

  const seriesMeta = resolveSeriesMeta(activeEpisode.series);
  const posterUrl = activeEpisode.frames[0]?.url ?? activeEpisode.image ?? "";
  const playableSources = activeEpisode.sources.filter((s) => s.kind !== "official");
  const officialSources = activeEpisode.sources.filter((s) => s.kind === "official");
  const numLabel = activeEpisode.numberInSeries
    ? `${msg.tv.episodePrefix} ${String(activeEpisode.numberInSeries).padStart(3, "0")}`
    : `#${activeEpisode.id}`;
  const nextHref = neighbors.next ? ctx.watchEpisodeUrl(neighbors.next.canonicalSlug) : "";
  const prevHref = neighbors.prev ? ctx.watchEpisodeUrl(neighbors.prev.canonicalSlug) : "";

  const sourcesHtml = playableSources
    .map(
      (src, idx) =>
        `<button type="button" class="sr-chip" data-source-idx="${idx}" aria-pressed="${idx === 0 ? "true" : "false"}">${escapeHtml(src.label)}</button>`,
    )
    .join("");

  const officialHtml = officialSources
    .map(
      (src) =>
        `<a class="sr-btn sr-btn-secondary" href="${escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.label)}</a>`,
    )
    .join("");

  const playlistItems = seriesEpisodes.items
    .map((ep) => {
      const isCurrent = ep.id === activeEpisode.id;
      const epNum = ep.numberInSeries
        ? `${msg.tv.episodePrefix} ${String(ep.numberInSeries).padStart(3, "0")}`
        : `#${ep.id}`;
      return `<li data-ep-search="${escapeHtml(`${ep.numberInSeries ?? ep.id} ${ep.title ?? ""} ${ep.titleJa ?? ""}`.toLowerCase())}">
        <a class="sr-ep-item" href="${escapeHtml(ctx.watchEpisodeUrl(ep.canonicalSlug))}" ${isCurrent ? 'aria-current="page"' : ""}>
          <div class="sr-ep-thumb">
            ${ep.image ? `<img src="${escapeHtml(ep.image)}" alt="" loading="lazy" crossorigin="anonymous" />` : `<div class="sr-thumb-fallback sr-mono">${escapeHtml(epNum)}</div>`}
            <span class="sr-ep-dur sr-mono">${escapeHtml(fmtMin(ep.durationSec))}</span>
          </div>
          <div class="sr-ep-info">
            <div class="sr-frame-sub sr-mono">${escapeHtml(epNum)}</div>
            <div class="sr-ep-title">${escapeHtml(ep.title ?? epNum)}</div>
          </div>
        </a>
      </li>`;
    })
    .join("");

  const scrubberFrames = activeEpisode.frames.length
    ? `<section class="sr-watch-section" aria-labelledby="scrubber-heading">
        <h2 id="scrubber-heading" style="margin-top:24px">${escapeHtml(msg.tv.scrubberLabel)}</h2>
        <div class="sr-reel-grid">
          ${activeEpisode.frames
            .slice(0, 12)
            .map(
              (frame, idx) => `<button type="button" class="sr-frame-tile" data-live-frame="${escapeHtml(frame.url)}" ${frame.timecodeSec !== null ? `data-timecode="${frame.timecodeSec}"` : ""} aria-pressed="${idx === 0 ? "true" : "false"}">
                <div class="sr-frame-media"><img src="${escapeHtml(frame.url)}" alt="${escapeHtml(frame.caption ?? activeEpisode.title ?? "")}" loading="lazy" crossorigin="anonymous" /></div>
                <div class="sr-frame-caption">
                  <span class="sr-frame-sub sr-mono">${frame.timecodeSec !== null ? `${Math.floor(Math.max(0, Math.floor(frame.timecodeSec)) / 60)}:${String(Math.max(0, Math.floor(frame.timecodeSec)) % 60).padStart(2, "0")}` : `#${idx + 1}`}</span>
                </div>
              </button>`,
            )
            .join("")}
        </div>
      </section>`
    : "";

  const seekFramesPayload = activeEpisode.frames.slice(0, 24).map((f) => ({
    url: f.url,
    t: f.timecodeSec,
  }));
  const availableLangs = (seriesMeta?.langs ?? ["vostfr"]) as ("vostfr" | "vf" | "vo")[];
  const watchLangButtons = availableLangs
    .map(
      (lang, idx) =>
        `<button type="button" class="sr-chip sr-watch-lang-btn sr-mono" data-watch-lang="${lang}" aria-pressed="${idx === 0 ? "true" : "false"}">${lang.toUpperCase()}</button>`,
    )
    .join("");

  const playerBlock =
    playableSources.length > 0
      ? `<div class="sr-cinema-player" id="sr-cinema-player"
            data-sources="${escapeHtml(JSON.stringify(activeEpisode.sources))}"
            data-subtitles="${escapeHtml(JSON.stringify(activeEpisode.subtitles))}"
            data-frames="${escapeHtml(JSON.stringify(seekFramesPayload))}"
            data-media-id="ep:${activeEpisode.id}"
            data-media-title="${escapeHtml(activeEpisode.title ?? numLabel)}"
            data-media-series="${escapeHtml(seriesMeta?.label ?? activeEpisode.series)}"
            data-media-image="${escapeHtml(posterUrl)}"
            data-next-href="${escapeHtml(nextHref)}"
            data-playing="false">
          ${posterUrl ? `<img id="sr-stage-frame" src="${escapeHtml(posterUrl)}" alt="" hidden crossorigin="anonymous" />` : ""}
          <canvas id="sr-aura-canvas" class="sr-hero-canvas" width="64" height="36" aria-hidden="true"></canvas>
          <video id="sr-video" playsinline preload="metadata" crossorigin="anonymous" ${posterUrl ? `poster="${escapeHtml(posterUrl)}"` : ""}></video>
          <div id="sr-iframe-host" class="sr-iframe-host" hidden></div>
          <button type="button" class="sr-big-play" id="sr-big-play" aria-label="Lire l’épisode">${PLAY_LG_SVG}</button>
          ${
            neighbors.next
              ? `<div class="sr-upnext-overlay" id="sr-upnext-overlay" hidden>
                  <div class="sr-upnext-card">
                    <span class="sr-frame-sub sr-mono">Épisode suivant dans <strong id="sr-upnext-count">5</strong>s</span>
                    <h3>${escapeHtml(neighbors.next.title ?? `#${neighbors.next.numberInSeries ?? neighbors.next.id}`)}</h3>
                    <div class="sr-actions" style="margin-top:12px">
                      <a class="sr-btn sr-btn-primary" href="${escapeHtml(nextHref)}">${PLAY_SVG}<span>Lancer maintenant</span></a>
                      <button type="button" class="sr-btn sr-btn-secondary" id="sr-upnext-cancel">Annuler</button>
                    </div>
                  </div>
                </div>`
              : ""
          }
          <div class="sr-player-controls" id="sr-player-controls">
            <div class="sr-seek-wrap">
              <div class="sr-seek-preview" id="sr-seek-preview" hidden>
                <img id="sr-seek-preview-img" src="" alt="" />
                <span class="sr-mono" id="sr-seek-preview-time">0:00</span>
              </div>
              <input type="range" id="sr-ctrl-seek" class="sr-seekbar" min="0" max="1000" value="0" aria-label="Position dans la vidéo" />
            </div>
            <div class="sr-ctrl-row">
              <div class="sr-ctrl-group">
                <button type="button" class="sr-ctrl-btn" id="sr-ctrl-play" aria-label="Lire">Lire</button>
                <button type="button" class="sr-ctrl-btn sr-mono" id="sr-ctrl-back10" aria-label="Reculer de 10 secondes">-10s</button>
                <button type="button" class="sr-ctrl-btn sr-mono" id="sr-ctrl-fwd10" aria-label="Avancer de 10 secondes">+10s</button>
                <button type="button" class="sr-ctrl-btn" id="sr-ctrl-mute" aria-label="Couper le son">Son</button>
                <input type="range" id="sr-ctrl-vol" class="sr-vol-slider" min="0" max="1" step="0.05" value="1" aria-label="Volume" />
                <span id="sr-ctrl-time" class="sr-ctrl-time sr-mono">0:00 / ${escapeHtml(fmtMin(activeEpisode.durationSec))}</span>
              </div>
              <div class="sr-ctrl-group">
                <select id="sr-ctrl-cc" class="sr-ctrl-select" aria-label="Sous-titres" hidden></select>
                <select id="sr-ctrl-quality" class="sr-ctrl-select" aria-label="Qualité vidéo" hidden></select>
                <select id="sr-ctrl-speed" class="sr-ctrl-select" aria-label="Vitesse de lecture">
                  <option value="0.5">0.5×</option>
                  <option value="0.75">0.75×</option>
                  <option value="1" selected>1×</option>
                  <option value="1.25">1.25×</option>
                  <option value="1.5">1.5×</option>
                  <option value="2">2×</option>
                </select>
                <button type="button" class="sr-ctrl-btn" id="sr-theater-btn" aria-pressed="false" title="Mode théâtre (T)">Théâtre</button>
                <button type="button" class="sr-ctrl-btn" id="sr-ctrl-pip" title="Image dans l’image">PiP</button>
                <button type="button" class="sr-ctrl-btn" id="sr-ctrl-fs" title="Plein écran (F)">Plein écran</button>
              </div>
            </div>
          </div>
        </div>`
      : `<div class="sr-stage-wrap sr-stage-empty">
          ${posterUrl ? `<img id="sr-stage-frame" src="${escapeHtml(posterUrl)}" alt="${escapeHtml(activeEpisode.title ?? numLabel)}" crossorigin="anonymous" />` : ""}
          <div class="sr-hero-scrim" aria-hidden="true"></div>
          <div class="sr-stage-empty-copy">
            <h2>Flux vidéo en cours d’indexation</h2>
            <p>Cet épisode n’a pas encore de flux direct hébergé sur le CDN. Consultez les plateformes officielles ou la galerie d’images ci-dessous.</p>
            ${officialHtml ? `<div class="sr-actions">${officialHtml}</div>` : ""}
          </div>
        </div>`;

  const hostSelectOptions = playableSources
    .map(
      (src, idx) =>
        `<option value="${idx}"${idx === 0 ? " selected" : ""}>${escapeHtml(src.label)}</option>`,
    )
    .join("");

  const epSelectOptions = seriesEpisodes.items
    .map((ep) => {
      const n = ep.numberInSeries ? `ÉP. ${String(ep.numberInSeries).padStart(3, "0")}` : `#${ep.id}`;
      const lbl = ep.title ? `${n} — ${ep.title}` : n;
      return `<option value="${escapeHtml(ctx.watchEpisodeUrl(ep.canonicalSlug))}"${ep.id === activeEpisode.id ? " selected" : ""}>${escapeHtml(lbl)}</option>`;
    })
    .join("");

  const body = `
  <div class="sr-watch-quickbar" role="region" aria-label="Sélecteur rapide d’épisode et de lecteur">
    <div class="sr-quickbar-left">
      <a class="sr-breadcrumb-chip" href="${escapeHtml(ctx.tvSeriesUrl(activeEpisode.series))}">${escapeHtml(seriesMeta?.shortLabel ?? activeEpisode.series)}</a>
      ${playableSources.length > 0 ? `<select id="sr-host-select" class="sr-quick-select" aria-label="Choisir le lecteur vidéo">${hostSelectOptions}</select>` : ""}
      <select id="sr-ep-select" class="sr-quick-select" aria-label="Choisir l’épisode">${epSelectOptions}</select>
      <div class="sr-watch-langs" role="group" aria-label="Version audio">${watchLangButtons}</div>
    </div>
    <div class="sr-quickbar-right">
      ${prevHref ? `<a class="sr-btn sr-btn-secondary sr-btn-compact" href="${escapeHtml(prevHref)}">‹ Précédent</a>` : ""}
      ${nextHref ? `<a class="sr-btn sr-btn-primary sr-btn-compact" href="${escapeHtml(nextHref)}">Suivant ›</a>` : ""}
    </div>
  </div>

  <div class="sr-tv-layout" id="sr-tv-layout" data-theater="false">
    <div class="sr-tv-primary">
      ${playerBlock}

      <div class="sr-stage-bar" role="group" aria-label="${escapeHtml(msg.tv.sourcesHeading)}">
        <div class="sr-source-pills">
          ${sourcesHtml || `<span class="sr-frame-sub">${escapeHtml(msg.tv.failoverReady)}</span>`}
          <span id="sr-failover-status" class="sr-frame-sub sr-mono" aria-live="polite">${escapeHtml(msg.tv.failoverReady)}</span>
        </div>
        <div class="sr-source-pills">
          <button type="button" class="sr-chip" id="sr-autoplay-btn" role="switch" aria-checked="true">${escapeHtml(msg.tv.autoplayLabel)}</button>
        </div>
      </div>

      <header class="sr-watch-head">
        <div>
          <h1 class="sr-watch-title">${escapeHtml(activeEpisode.title ?? numLabel)}</h1>
          ${activeEpisode.titleJa ? `<p class="sr-jp-sub">${escapeHtml(activeEpisode.titleJa)}</p>` : ""}
        </div>
        <div class="sr-channel-bar">
          <a class="sr-channel-link" href="${escapeHtml(ctx.tvSeriesUrl(activeEpisode.series))}">
            <span class="sr-channel-avatar sr-mono">${escapeHtml((seriesMeta?.shortLabel ?? activeEpisode.series).slice(0, 3).toUpperCase())}</span>
            <div>
              <strong>${escapeHtml(seriesMeta?.label ?? activeEpisode.series)}</strong>
              <span class="sr-frame-sub sr-mono">${escapeHtml(numLabel)}${activeEpisode.airDate ? ` · ${escapeHtml(fmtAirDate(activeEpisode.airDate, ctx.locale))}` : ""}</span>
            </div>
          </a>
          <div class="sr-watch-actions">
            ${prevHref ? `<a class="sr-btn sr-btn-secondary" href="${escapeHtml(prevHref)}">‹ Précédent</a>` : ""}
            ${nextHref ? `<a class="sr-btn sr-btn-primary" href="${escapeHtml(nextHref)}">Suivant ›</a>` : ""}
            <button type="button" class="sr-btn sr-btn-secondary" id="sr-watchlist-btn" data-item-id="ep:${activeEpisode.id}" data-add-label="Ma liste" data-saved-label="Dans ma liste" aria-pressed="false">${BOOKMARK_SVG}<span>Ma liste</span></button>
            <button type="button" class="sr-btn sr-btn-secondary" id="sr-share-btn">${SHARE_SVG}<span>Partager</span></button>
            <a class="sr-btn sr-btn-ghost" href="${escapeHtml(ctx.wikiEpisodeUrl(activeEpisode.canonicalSlug))}">${WIKI_SVG}<span>Fiche Wiki</span></a>
          </div>
        </div>
      </header>

      ${
        activeEpisode.synopsis
          ? `<section class="sr-watch-desc">
              <div class="sr-lore">${renderLoreMarkdown(activeEpisode.synopsis)}</div>
              ${
                officialHtml
                  ? `<div class="sr-official-row">
                      <span class="sr-frame-sub">Regarder légalement :</span>
                      ${officialHtml}
                    </div>`
                  : ""
              }
            </section>`
          : ""
      }

      ${scrubberFrames}
      ${renderSocialPanels("episode", String(activeEpisode.id))}
    </div>

    <aside class="sr-rail-panel" aria-label="${escapeHtml(msg.nav.episodes)}">
      <div class="sr-rail-head">
        <strong>${escapeHtml(seriesMeta?.shortLabel ?? activeEpisode.series)}</strong>
        <span class="sr-frame-sub sr-mono">${seriesEpisodes.total} épisodes</span>
      </div>
      <input id="sr-ep-filter" class="sr-input" type="search" placeholder="${escapeHtml(msg.tv.filterPlaceholder)}" autocomplete="off" />
      <ul class="sr-ep-list" id="sr-ep-list">${playlistItems}</ul>
      <div id="sr-ep-empty" class="sr-empty-state" hidden>
        <p>${escapeHtml(msg.tv.emptyFilter)}</p>
        <button type="button" class="sr-btn sr-btn-secondary" id="sr-ep-reset">${escapeHtml(msg.tv.resetFilter)}</button>
      </div>
    </aside>
  </div>`;

  return {
    status: 200,
    title: `${activeEpisode.title ?? numLabel} — ${seriesMeta?.label ?? activeEpisode.series} — Shenron TV`,
    description: activeEpisode.synopsis ?? msg.tv.description,
    activeNav: "tv",
    needsHls: playableSources.length > 0,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: activeEpisode.title ?? numLabel,
      description: activeEpisode.synopsis ?? msg.tv.description,
      thumbnailUrl: posterUrl || undefined,
      embedUrl: `${ctx.origin}${ctx.watchEpisodeUrl(activeEpisode.canonicalSlug)}`,
      inLanguage: ctx.locale,
    },
    body,
  };
}

/** TV Movies Catalog (`tv.dragonballfr.com/films`). */
export async function renderTvMoviesCatalogPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
): Promise<RenderedPage> {
  const res = await store.listMovies({ limit: 60 });
  const body = `
  <h1>Films &amp; OAV — Shenron TV</h1>
  <p style="margin-top:8px">${escapeHtml(msg.movies.description)}</p>
  <div class="sr-poster-grid" style="margin-top:24px">
    ${res.items.map((m) => renderMoviePosterCard(m, ctx, msg)).join("")}
  </div>`;
  return {
    status: 200,
    title: `Films & OAV — Shenron TV`,
    description: msg.movies.description,
    activeNav: "movies",
    needsHls: false,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Films Dragon Ball — Shenron TV",
      url: `${ctx.origin}${ctx.tvUrl("/films")}`,
      inLanguage: ctx.locale,
    },
    body,
  };
}

/** YouTube Watch Cinema Stage for a Movie (`tv.dragonballfr.com/films/:slug`). */
export async function renderTvMovieWatchPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
  slugOrId: string,
): Promise<RenderedPage | null> {
  const [movie, allMovies]: [MovieDetail | null, Awaited<ReturnType<BackendDataStore["listMovies"]>>] =
    await Promise.all([store.getMovie(slugOrId), store.listMovies({ limit: 40 })]);
  if (!movie) return null;

  const playableSources = movie.sources.filter((s) => s.kind !== "official");
  const officialSources = movie.sources.filter((s) => s.kind === "official");
  const year = movie.releaseDate ? new Date(movie.releaseDate * 1000).getUTCFullYear() : null;

  const sourcesHtml = playableSources
    .map(
      (src, idx) =>
        `<button type="button" class="sr-chip" data-source-idx="${idx}" aria-pressed="${idx === 0 ? "true" : "false"}">${escapeHtml(src.label)}</button>`,
    )
    .join("");
  const officialHtml = officialSources
    .map(
      (src) =>
        `<a class="sr-btn sr-btn-secondary" href="${escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.label)}</a>`,
    )
    .join("");

  const relatedList = allMovies.items
    .map(
      (m) => `<li>
        <a class="sr-ep-item" href="${escapeHtml(ctx.watchMovieUrl(m.slug))}" ${m.id === movie.id ? 'aria-current="page"' : ""}>
          <div class="sr-ep-thumb">${m.poster ? `<img src="${escapeHtml(m.poster)}" alt="" loading="lazy" crossorigin="anonymous" />` : ""}</div>
          <div class="sr-ep-info">
            <div class="sr-ep-title">${escapeHtml(m.title)}</div>
            <div class="sr-frame-sub sr-mono">${escapeHtml(m.durationMin ? `${m.durationMin} min` : m.series ?? "Film")}</div>
          </div>
        </a>
      </li>`,
    )
    .join("");

  const playerBlock =
    playableSources.length > 0
      ? `<div class="sr-cinema-player" id="sr-cinema-player"
            data-sources="${escapeHtml(JSON.stringify(movie.sources))}"
            data-subtitles="${escapeHtml(JSON.stringify(movie.subtitles))}"
            data-media-id="movie:${movie.id}"
            data-media-title="${escapeHtml(movie.title)}"
            data-media-series="Films Dragon Ball"
            data-media-image="${escapeHtml(movie.poster ?? "")}"
            data-playing="false">
          <video id="sr-video" playsinline preload="metadata" crossorigin="anonymous" ${movie.poster ? `poster="${escapeHtml(movie.poster)}"` : ""}></video>
          <div id="sr-iframe-host" class="sr-iframe-host" hidden></div>
          <button type="button" class="sr-big-play" id="sr-big-play" aria-label="Lire le film">${PLAY_LG_SVG}</button>
          <div class="sr-player-controls" id="sr-player-controls">
            <input type="range" id="sr-ctrl-seek" class="sr-seekbar" min="0" max="1000" value="0" aria-label="Position" />
            <div class="sr-ctrl-row">
              <div class="sr-ctrl-group">
                <button type="button" class="sr-ctrl-btn" id="sr-ctrl-play">Lire</button>
                <button type="button" class="sr-ctrl-btn sr-mono" id="sr-ctrl-back10">-10s</button>
                <button type="button" class="sr-ctrl-btn sr-mono" id="sr-ctrl-fwd10">+10s</button>
                <button type="button" class="sr-ctrl-btn" id="sr-ctrl-mute">Son</button>
                <input type="range" id="sr-ctrl-vol" class="sr-vol-slider" min="0" max="1" step="0.05" value="1" aria-label="Volume" />
                <span id="sr-ctrl-time" class="sr-ctrl-time sr-mono">0:00 / ${movie.durationMin ?? 90}:00</span>
              </div>
              <div class="sr-ctrl-group">
                <select id="sr-ctrl-cc" class="sr-ctrl-select" hidden></select>
                <select id="sr-ctrl-quality" class="sr-ctrl-select" hidden></select>
                <button type="button" class="sr-ctrl-btn" id="sr-theater-btn" aria-pressed="false">Théâtre</button>
                <button type="button" class="sr-ctrl-btn" id="sr-ctrl-fs">Plein écran</button>
              </div>
            </div>
          </div>
        </div>`
      : `<div class="sr-stage-wrap sr-stage-empty">
          ${movie.poster ? `<img id="sr-stage-frame" src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" crossorigin="anonymous" />` : ""}
          <div class="sr-hero-scrim" aria-hidden="true"></div>
          <div class="sr-stage-empty-copy">
            <h2>${escapeHtml(movie.title)}</h2>
            <p>${escapeHtml(movie.synopsis ?? "")}</p>
            <div class="sr-actions">
              ${officialHtml}
              <a class="sr-btn sr-btn-secondary" href="${escapeHtml(ctx.wikiMovieUrl(movie.slug))}">${WIKI_SVG}<span>Fiche Wiki du film</span></a>
            </div>
          </div>
        </div>`;

  const hostSelectOptions = playableSources
    .map(
      (src, idx) =>
        `<option value="${idx}"${idx === 0 ? " selected" : ""}>${escapeHtml(src.label)}</option>`,
    )
    .join("");

  const movieSelectOptions = allMovies.items
    .map(
      (m) =>
        `<option value="${escapeHtml(ctx.watchMovieUrl(m.slug))}"${m.id === movie.id ? " selected" : ""}>${escapeHtml(m.title)}</option>`,
    )
    .join("");

  const body = `
  <div class="sr-watch-quickbar" role="region" aria-label="Sélecteur rapide de film et de lecteur">
    <div class="sr-quickbar-left">
      <a class="sr-breadcrumb-chip" href="${escapeHtml(ctx.tvUrl("/films"))}">Films &amp; OAV</a>
      ${playableSources.length > 0 ? `<select id="sr-host-select" class="sr-quick-select" aria-label="Choisir le lecteur vidéo">${hostSelectOptions}</select>` : ""}
      <select id="sr-ep-select" class="sr-quick-select" aria-label="Choisir le film">${movieSelectOptions}</select>
    </div>
    <div class="sr-quickbar-right">
      <a class="sr-btn sr-btn-ghost sr-btn-compact" href="${escapeHtml(ctx.wikiMovieUrl(movie.slug))}">${WIKI_SVG}<span>Fiche Wiki</span></a>
    </div>
  </div>

  <div class="sr-tv-layout" id="sr-tv-layout" data-theater="false">
    <div class="sr-tv-primary">
      ${playerBlock}
      <div class="sr-stage-bar" role="group" aria-label="${escapeHtml(msg.tv.sourcesHeading)}">
        <div class="sr-source-pills">
          ${sourcesHtml || `<span class="sr-frame-sub">${escapeHtml(msg.tv.failoverReady)}</span>`}
          <span id="sr-failover-status" class="sr-frame-sub sr-mono" aria-live="polite">${escapeHtml(msg.tv.failoverReady)}</span>
        </div>
        <div class="sr-source-pills">
          <button type="button" class="sr-btn sr-btn-secondary" id="sr-watchlist-btn" data-item-id="movie:${movie.id}" data-add-label="Ma liste" data-saved-label="Dans ma liste" aria-pressed="false">${BOOKMARK_SVG}<span>Ma liste</span></button>
          <a class="sr-btn sr-btn-ghost" href="${escapeHtml(ctx.wikiMovieUrl(movie.slug))}">${WIKI_SVG}<span>Fiche Wiki</span></a>
        </div>
      </div>
      <header class="sr-watch-head">
        <h1 class="sr-watch-title">${escapeHtml(movie.title)}</h1>
        ${movie.titleJa ? `<p class="sr-jp-sub">${escapeHtml(movie.titleJa)}</p>` : ""}
        <div class="sr-hero-tags sr-mono" style="margin-top:8px">
          ${year ? `<span>${year}</span>` : ""}
          ${movie.durationMin ? `<span>${movie.durationMin} min</span>` : ""}
          ${movie.series ? `<span>${escapeHtml(movie.series)}</span>` : ""}
        </div>
      </header>
      ${movie.synopsis ? `<section class="sr-watch-desc"><div class="sr-lore">${renderLoreMarkdown(movie.synopsis)}</div></section>` : ""}
      ${renderSocialPanels("movie", String(movie.id))}
    </div>
    <aside class="sr-rail-panel" aria-label="Autres films">
      <div class="sr-rail-head">
        <strong>Longs métrages</strong>
        <span class="sr-frame-sub sr-mono">${allMovies.total}</span>
      </div>
      <ul class="sr-ep-list">${relatedList}</ul>
    </aside>
  </div>`;

  return {
    status: 200,
    title: `${movie.title} — Shenron TV`,
    description: movie.synopsis ?? msg.movies.description,
    activeNav: "movies",
    needsHls: playableSources.length > 0,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Movie",
      name: movie.title,
      description: movie.synopsis ?? undefined,
      image: movie.poster ?? undefined,
      url: `${ctx.origin}${ctx.watchMovieUrl(movie.slug)}`,
      inLanguage: ctx.locale,
    },
    body,
  };
}
