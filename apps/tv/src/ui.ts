// SPDX-License-Identifier: Apache-2.0
import {
  SERIES_LABELS,
  formatAirDate,
  formatDuration,
  resolveMediaUrl,
  type EpisodeRow,
  type MovieRow,
  type SeriesSummary,
} from "./db";

function esc(value: string | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const STYLES = `
:root {
  --bg: #09090d;
  --surface: #121218;
  --surface-2: #1a1a22;
  --border: rgba(255,255,255,0.09);
  --text: #f8fafc;
  --muted: #a1a1aa;
  --accent: #ff0033;
  --accent-hover: #ff2791;
  --radius: 12px;
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; line-height: 1.5; }
a { color: inherit; text-decoration: none; }
a:focus-visible, button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
header.topbar { position: sticky; top: 0; z-index: 40; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 20px; background: rgba(7,7,9,0.92); backdrop-filter: blur(12px); border-bottom: 1px solid var(--border); }
.brand { display: flex; align-items: center; gap: 10px; font-weight: 900; letter-spacing: -0.02em; font-size: 1.15rem; }
.brand-mark { color: var(--accent); }
.badge { background: var(--surface-2); border: 1px solid var(--border); color: #e4e4e7; font-size: 0.72rem; font-weight: 700; padding: 3px 8px; border-radius: 6px; letter-spacing: 0.04em; }
nav.nav { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
nav.nav a { min-height: 40px; display: inline-flex; align-items: center; padding: 0 12px; border-radius: 8px; font-size: 0.9rem; font-weight: 600; color: var(--muted); transition: background 150ms, color 150ms; }
nav.nav a:hover, nav.nav a[aria-current="page"] { background: var(--surface-2); color: var(--text); }
.container { max-width: 1680px; margin: 0 auto; padding: 20px; }
.watch-grid { display: grid; grid-template-columns: minmax(0, 1fr) 390px; gap: 24px; align-items: start; }
@media (max-width: 1120px) { .watch-grid { grid-template-columns: 1fr; } }
.stage { position: relative; aspect-ratio: 16/9; width: 100%; background: #000; border-radius: var(--radius); overflow: hidden; border: 1px solid var(--border); box-shadow: 0 24px 60px rgba(0,0,0,0.65); }
.stage video { width: 100%; height: 100%; display: block; background: #000; }
.stage-poster { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 24px; text-align: center; }
.stage-poster img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.4; }
.stage-poster::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(7,7,9,0.5) 0%, rgba(7,7,9,0.88) 100%); }
.stage-poster > * { position: relative; z-index: 2; }
.btn-primary { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 22px; border-radius: 999px; background: var(--accent); color: #09090b; font-weight: 800; font-size: 0.92rem; border: 0; cursor: pointer; }
.btn-primary:hover { background: var(--accent-hover); }
.meta-card { margin-top: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 20px; }
.kicker { font-size: 0.8rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--accent); margin: 0 0 6px; }
h1.ep-title { margin: 0; font-size: clamp(1.35rem, 2.2vw, 1.9rem); line-height: 1.25; }
.ep-ja { margin: 4px 0 12px; color: var(--muted); font-size: 0.95rem; }
.synopsis { margin: 12px 0 0; color: #e4e4e7; font-size: 0.98rem; max-width: 75ch; }
.stills-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 10px; margin-top: 16px; }
.stills-grid img { width: 100%; aspect-ratio: 16/9; object-fit: cover; border-radius: 8px; border: 1px solid var(--border); }
.rail { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; }
.rail-head { padding: 14px 16px; border-bottom: 1px solid var(--border); display: flex; flex-direction: column; gap: 10px; }
.series-tabs { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; }
.series-tab { flex: 0 0 auto; min-height: 34px; display: inline-flex; align-items: center; padding: 0 10px; border-radius: 8px; font-size: 0.78rem; font-weight: 700; background: var(--surface-2); color: var(--muted); border: 1px solid transparent; }
.series-tab.active { color: var(--text); border-color: var(--accent); background: rgba(249,115,22,0.14); }
.rail-list { max-height: 72vh; overflow-y: auto; display: flex; flex-direction: column; }
.ep-item { display: grid; grid-template-columns: 128px minmax(0, 1fr); gap: 12px; padding: 10px 14px; border-bottom: 1px solid rgba(255,255,255,0.05); transition: background 120ms; }
.ep-item:hover { background: var(--surface-2); }
.ep-item.active { background: rgba(249,115,22,0.14); border-left: 3px solid var(--accent); }
.ep-thumb { position: relative; aspect-ratio: 16/9; border-radius: 6px; overflow: hidden; background: #000; }
.ep-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ep-dur { position: absolute; right: 4px; bottom: 4px; background: rgba(0,0,0,0.82); color: #fff; font-size: 0.7rem; font-weight: 700; padding: 1px 5px; border-radius: 4px; }
.ep-info { min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 3px; }
.ep-num { font-size: 0.75rem; font-weight: 700; color: var(--accent); }
.ep-name { font-size: 0.88rem; font-weight: 600; color: var(--text); overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.cards-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 18px; }
.card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; display: flex; flex-direction: column; }
.card img { width: 100%; aspect-ratio: 16/9; object-fit: cover; display: block; }
.card-body { padding: 14px; display: flex; flex-direction: column; gap: 6px; }
`;

function layout(title: string, activePath: string, body: string): string {
  const nav = [
    { href: "/tv", label: "TV & Watch" },
    { href: "/movies", label: "Films" },
    { href: "/chronologie", label: "Chronologie" },
    { href: "/jeux", label: "Jeux" },
  ];
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)} — TV Dragon Ball FR</title>
  <style>${STYLES}</style>
</head>
<body>
  <header class="topbar">
    <a class="brand" href="/tv">
      <span class="brand-mark">TV.DRAGONBALLFR</span>
      <span class="badge">BUN NATIF · HD</span>
    </a>
    <nav class="nav" aria-label="Navigation principale">
      ${nav
        .map(
          (item) =>
            `<a href="${item.href}"${activePath === item.href ? ' aria-current="page"' : ""}>${item.label}</a>`,
        )
        .join("")}
      <a href="https://dragonballfr.com/wiki/episodes">Wiki DBFR</a>
    </nav>
  </header>
  <main class="container">${body}</main>
</body>
</html>`;
}

export function renderWatchPage(
  episode: EpisodeRow,
  playlist: EpisodeRow[],
  seriesList: SeriesSummary[],
): string {
  const seriesLabel = SERIES_LABELS[episode.series] ?? episode.series;
  const videoSrc = episode.video_url || episode.stream_url;
  const poster = resolveMediaUrl(episode.image);
  const crunchyroll =
    episode.availability?.find((a) => a.available && a.url)?.url ??
    episode.players?.find((p) => p.embedUrl)?.embedUrl ??
    null;
  const synopsis = episode.synopsis_fr || episode.synopsis || "";
  const stills = episode.official_metadata?.stills ?? [];
  const subs = (episode.subtitles ?? [])
    .map(
      (s, i) =>
        `<track kind="subtitles" src="${esc(s.src)}" srclang="${esc(s.lang)}" label="${esc(s.label)}"${i === 0 ? " default" : ""} />`,
    )
    .join("");

  const stageHtml = videoSrc
    ? `<video id="shenron-player" controls playsinline preload="metadata" poster="${esc(poster)}" src="${esc(videoSrc)}">${subs}</video>`
    : `<div class="stage-poster">
         <img src="${esc(poster)}" alt="" aria-hidden="true" />
         <p style="max-width:44ch;font-weight:600;">Cet épisode est disponible sur la plateforme officielle.</p>
         ${
           crunchyroll
             ? `<a class="btn-primary" href="${esc(crunchyroll)}" target="_blank" rel="noopener noreferrer">Regarder sur Crunchyroll</a>`
             : `<span class="badge">En attente de diffusion officielle</span>`
         }
       </div>`;

  const body = `
  <div class="watch-grid">
    <section>
      <div class="stage">${stageHtml}</div>
      <article class="meta-card">
        <p class="kicker">${esc(seriesLabel)} · Épisode ${episode.number_in_series ?? episode.id}</p>
        <h1 class="ep-title">${esc(episode.title)}</h1>
        ${episode.title_ja ? `<p class="ep-ja">${esc(episode.title_ja)}${episode.title_romaji ? ` — ${esc(episode.title_romaji)}` : ""}</p>` : ""}
        ${episode.air_date ? `<span class="badge">Diffusion : ${esc(formatAirDate(episode.air_date))}</span>` : ""}
        ${synopsis ? `<p class="synopsis">${esc(synopsis)}</p>` : ""}
        ${
          stills.length > 0
            ? `<div class="stills-grid">${stills.map((s, idx) => `<img src="${esc(resolveMediaUrl(s))}" alt="Scène ${idx + 1} de l’épisode ${episode.number_in_series ?? episode.id}" loading="lazy" />`).join("")}</div>`
            : ""
        }
      </article>
    </section>
    <aside class="rail" aria-label="Liste des épisodes">
      <div class="rail-head">
        <strong style="font-size:0.95rem;">${esc(seriesLabel)} (${playlist.length} épisodes)</strong>
        <div class="series-tabs">
          ${seriesList
            .map(
              (s) =>
                `<a class="series-tab${s.series === episode.series ? " active" : ""}" href="/tv?series=${encodeURIComponent(s.series)}">${esc(s.label)}</a>`,
            )
            .join("")}
        </div>
      </div>
      <div class="rail-list">
        ${playlist
          .map(
            (ep) => `
          <a class="ep-item${ep.id === episode.id ? " active" : ""}" href="/watch/${ep.id}">
            <div class="ep-thumb">
              <img src="${esc(resolveMediaUrl(ep.image))}" alt="" loading="lazy" />
              <span class="ep-dur">${formatDuration(ep.duration_sec)}</span>
            </div>
            <div class="ep-info">
              <span class="ep-num">Épisode ${ep.number_in_series ?? ep.id}${ep.video_url || ep.stream_url ? " · HD" : " · Officiel"}</span>
              <span class="ep-name">${esc(ep.title)}</span>
            </div>
          </a>`,
          )
          .join("")}
      </div>
    </aside>
  </div>
  <script>
    const v = document.getElementById("shenron-player");
    if (v) {
      document.addEventListener("keydown", (e) => {
        if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
        if (e.key === "k" || e.key === " ") { e.preventDefault(); v.paused ? v.play() : v.pause(); }
        else if (e.key === "j") v.currentTime = Math.max(0, v.currentTime - 10);
        else if (e.key === "l") v.currentTime = Math.min(v.duration || 0, v.currentTime + 10);
        else if (e.key === "m") v.muted = !v.muted;
        else if (e.key === "f") document.fullscreenElement ? document.exitFullscreen() : v.requestFullscreen?.();
      });
    }
  </script>`;

  return layout(`${seriesLabel} — Épisode ${episode.number_in_series ?? episode.id}`, "/tv", body);
}

export function renderMoviesPage(movies: MovieRow[]): string {
  const body = `
  <h1 class="ep-title" style="margin-bottom:16px;">Films Dragon Ball</h1>
  <div class="cards-grid">
    ${movies
      .map(
        (m) => `<article class="card">
          <img src="${esc(resolveMediaUrl(m.image))}" alt="${esc(m.title)}" loading="lazy" />
          <div class="card-body">
            <span class="ep-num">${m.release_year ?? "Film"}${m.duration_min ? ` · ${m.duration_min} min` : ""}</span>
            <strong>${esc(m.title)}</strong>
          </div>
        </article>`,
      )
      .join("")}
  </div>`;
  return layout("Films Dragon Ball", "/movies", body);
}

export function renderChronologiePage(): string {
  const eras = [
    { year: "An 737", title: "Destruction de la planète Vegeta & arrivée de Son Goku sur Terre", series: "Dragon Ball Super: Broly / DB" },
    { year: "An 749", title: "Début de la quête des Dragon Balls avec Bulma", series: "Dragon Ball" },
    { year: "An 761", title: "Arrivée de Raditz, arc Saiyans puis Namek", series: "Dragon Ball Z" },
    { year: "An 767", title: "Cell Game — éveil de Son Gohan Super Saiyan 2", series: "Dragon Ball Z" },
    { year: "An 774", title: "Réveil et défaite de Majin Boo", series: "Dragon Ball Z" },
    { year: "An 775", title: "Expédition dans le Royaume des Démons", series: "Dragon Ball Daima" },
    { year: "An 778", title: "Éveil du dieu de la Destruction Beerus & Résurrection de « F »", series: "Dragon Ball Super: Beerus" },
    { year: "An 780", title: "Tournoi du Pouvoir", series: "Dragon Ball Super" },
  ];
  const body = `
  <h1 class="ep-title" style="margin-bottom:16px;">Chronologie canon Dragon Ball</h1>
  <div class="cards-grid">
    ${eras
      .map(
        (e) => `<article class="card"><div class="card-body">
          <span class="ep-num">${esc(e.year)}</span>
          <strong>${esc(e.title)}</strong>
          <span style="color:var(--muted);font-size:0.85rem;">${esc(e.series)}</span>
        </div></article>`,
      )
      .join("")}
  </div>`;
  return layout("Chronologie", "/chronologie", body);
}

export function renderGamesPage(): string {
  const games = [
    { name: "Dragon Pixel", desc: "Combats 2D temps réel en WebAssembly (arc Beerus inclus).", href: "https://dragonballfr.com/games/dragon-pixel" },
    { name: "Budokai Tenkaichi 3", desc: "Portail lecteur & ressources Wii / GameCube.", href: "https://dragonballfr.com/games" },
    { name: "Mini-jeux & Quiz", desc: "Défis communautaires synchronisés avec le bot Discord.", href: "https://dragonballfr.com/games" },
  ];
  const body = `
  <h1 class="ep-title" style="margin-bottom:16px;">Jeux & Mini-jeux</h1>
  <div class="cards-grid">
    ${games
      .map(
        (g) => `<a class="card" href="${g.href}"><div class="card-body">
          <strong>${esc(g.name)}</strong>
          <p style="margin:0;color:var(--muted);font-size:0.9rem;">${esc(g.desc)}</p>
        </div></a>`,
      )
      .join("")}
  </div>`;
  return layout("Jeux & Mini-jeux", "/jeux", body);
}
