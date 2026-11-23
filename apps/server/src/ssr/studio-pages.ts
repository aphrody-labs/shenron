// SPDX-License-Identifier: Apache-2.0
/**
 * Shenron Studio (`manga.dragonballfr.com`) — Bird Studio-inspired Manga & Databooks Atelier.
 *
 * Grounded in Akira Toriyama's Bird Studio craft:
 *  - Clean G-pen ink panel framing and uncluttered spatial clarity
 *  - Authentic Kanzenban A5 double-page RTL spread with central spine shadow
 *  - Single-page Tankōbon inspection + side-by-side OCR / FR-JA text drawer
 *  - Keyboard-first studio controls (ArrowLeft/ArrowRight, Z zoom, F fullscreen, O OCR drawer)
 *  - Complete 329-volume library grouped by official edition (Tankōbon, Kanzenban, DBS, Sōshūhen, etc.)
 */
import type { BackendDataStore, MangaVolumeItem } from "../api/data-store";
import type { SsrMessages } from "./i18n";
import { escapeHtml, type RenderedPage } from "./pages";
import type { SurfaceContext } from "./subdomains";
import { renderDragonBallSphereSvg, renderKintoUnSvg } from "./toriyama";

interface EditionMeta {
  code: string;
  label: string;
  badge: string;
  note: string;
}

const STUDIO_EDITIONS: EditionMeta[] = [
  {
    code: "DB",
    label: "Dragon Ball (Tankōbon FR)",
    badge: "42 tomes · 1985–1995",
    note: "Édition originale Jump Comics au format poche, célèbre pour sa frise dorsale continue dessinée par Akira Toriyama.",
  },
  {
    code: "DBKZ",
    label: "Kanzenban (Perfect Edition)",
    badge: "34 tomes · Format A5",
    note: "Édition intégrale grand format A5 restituant les planches couleur du Weekly Shōnen Jump et les couvertures redessinées par Toriyama.",
  },
  {
    code: "DBS",
    label: "Dragon Ball Super",
    badge: "24 tomes · Toyotarō & Toriyama",
    note: "Suite officielle supervisée et corrigée planche par planche par Akira Toriyama depuis le tournoi de l’Univers 6 jusqu’à Super Hero.",
  },
  {
    code: "DBJP",
    label: "Dragon Ball (Édition JP)",
    badge: "42 tomes · Shūeisha",
    note: "Édition japonaise originale Shūeisha (Jump Comics) servant de référence pour les titres originaux et la pagination RTL.",
  },
  {
    code: "SOSH",
    label: "Sōshūhen / Full Color",
    badge: "18 volumes · Format Jump",
    note: "Édition grand format au gabarit magazine Weekly Shōnen Jump mettant en valeur le trait pur à la plume G.",
  },
  {
    code: "DBZ_ANIME_COMICS",
    label: "DBZ Anime Comics",
    badge: "39 tomes",
    note: "Adaptation en bande dessinée couleur issue des celluloïds de l’animé Dragon Ball Z.",
  },
  {
    code: "DB_SD",
    label: "Dragon Ball SD",
    badge: "24 tomes · Naho Ōishi",
    note: "Relecture tout en couleurs au trait super-deformed supervisée par Bird Studio.",
  },
  {
    code: "ARALE",
    label: "Dr. Slump",
    badge: "51 tomes · 1980–1984",
    note: "Le laboratoire graphique d’Akira Toriyama : gag manga, mécaniques rétro-futuristes et encrage dynamique.",
  },
];

const EDITION_MAP = new Map(STUDIO_EDITIONS.map((e) => [e.code, e]));

const STUDIO_SPHERE = renderDragonBallSphereSvg(4, 24, "sr-studio-db");
const STUDIO_KINTO = renderKintoUnSvg("sr-studio-kinto", 96, "sr-kinto-deco");

export async function renderStudioMangaPage(
  store: BackendDataStore,
  ctx: SurfaceContext,
  msg: SsrMessages,
): Promise<RenderedPage> {
  const res = await store.listMangaVolumes({ limit: 500 });
  const counts = new Map<string, number>();
  for (const v of res.items) {
    counts.set(v.series, (counts.get(v.series) ?? 0) + 1);
  }

  const orderedCodes = [
    ...STUDIO_EDITIONS.map((e) => e.code).filter((c) => counts.has(c)),
    ...[...counts.keys()].filter((c) => !EDITION_MAP.has(c)).sort(),
  ];

  const readerItems = res.items
    .filter((v): v is MangaVolumeItem & { cover: string } => Boolean(v.cover))
    .map((v) => ({
      id: v.id,
      series: v.series,
      edition: EDITION_MAP.get(v.series)?.label ?? v.series,
      volume: v.volumeNumber ?? v.id,
      title: v.title ?? `Tome ${v.volumeNumber ?? v.id}`,
      titleJa: v.titleJa ?? "",
      isbn: v.isbn ?? "",
      url: v.cover,
    }));

  const initialSpread = readerItems.slice(0, 2);

  const editionTabs = [
    `<button type="button" class="sr-chip sr-studio-tab" data-studio-series="ALL" aria-pressed="true">Toutes les éditions <span class="sr-pill-count">${res.items.length}</span></button>`,
    ...orderedCodes.map((code) => {
      const meta = EDITION_MAP.get(code);
      const label = meta?.label ?? code;
      return `<button type="button" class="sr-chip sr-studio-tab" data-studio-series="${escapeHtml(code)}" aria-pressed="false">${escapeHtml(label)} <span class="sr-pill-count">${counts.get(code) ?? 0}</span></button>`;
    }),
  ].join("");

  const volumeShelf = res.items
    .map((vol, idx) => {
      const edition = EDITION_MAP.get(vol.series)?.label ?? vol.series;
      const volNum = vol.volumeNumber ?? vol.id;
      const title = vol.title ?? `${msg.manga.volumePrefix} ${volNum}`;
      return `<button type="button" class="sr-poster-card sr-studio-vol" data-series="${escapeHtml(vol.series)}" data-vol-idx="${idx}" data-vol-id="${vol.id}" data-vol-num="${volNum}" aria-label="${escapeHtml(`${edition} — Tome ${volNum} : ${title}`)}">
        <div class="sr-poster-frame">
          ${vol.cover ? `<img src="${escapeHtml(vol.cover)}" alt="${escapeHtml(title)}" loading="lazy" referrerpolicy="no-referrer" />` : `<div class="sr-thumb-fallback sr-mono">${escapeHtml(`${vol.series} #${volNum}`)}</div>`}
          <span class="sr-cr-badge sr-mono">T.${String(volNum).padStart(2, "0")}</span>
        </div>
        <div class="sr-poster-body">
          <h3 class="sr-clamp-2">${escapeHtml(title)}</h3>
          ${vol.titleJa ? `<span class="sr-frame-sub">${escapeHtml(vol.titleJa)}</span>` : ""}
          <span class="sr-frame-sub sr-mono">${escapeHtml(edition)}</span>
          ${vol.isbn ? `<span class="sr-frame-sub sr-mono">ISBN ${escapeHtml(vol.isbn)}</span>` : ""}
        </div>
      </button>`;
    })
    .join("");

  const editionNotesJson = JSON.stringify(
    Object.fromEntries(STUDIO_EDITIONS.map((e) => [e.code, { label: e.label, badge: e.badge, note: e.note }])),
  ).replace(/</g, "\\u003c");

  const readerDataJson = JSON.stringify(readerItems).replace(/</g, "\\u003c");

  return {
    status: 200,
    title: `Shenron Studio — Manga & Atelier Toriyama (${res.items.length} tomes) — ${msg.siteName}`,
    description:
      "Atelier de lecture manga Dragon Ball inspiré de Bird Studio : double-page Kanzenban RTL, zoom haute précision, couche OCR/traduction Koharu et bibliothèque intégrale des 329 tomes.",
    activeNav: "manga",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Shenron Studio — Manga & Databooks",
      applicationCategory: "EntertainmentApplication",
      url: `${ctx.origin}${ctx.mangaUrl("/")}`,
      inLanguage: ctx.locale,
    },
    body: `<section class="sr-studio-hero sr-wiki-banner" aria-label="Shenron Studio — Bird Studio">
        ${STUDIO_KINTO}
        <div class="sr-studio-hero-head">
          <div class="sr-wiki-title-row">
            ${STUDIO_SPHERE}
            <h1>Shenron Studio · Manga &amp; Atelier</h1>
          </div>
          <div class="sr-hero-tags sr-mono">
            <span>Bird Studio · Plume G</span>
            <span>${res.items.length} tomes HD</span>
            <span>Lecture RTL Kanzenban</span>
            <span>Koharu OCR / FR·JA</span>
          </div>
        </div>
        <p class="sr-studio-lead">Lisez les éditions Tankōbon, Kanzenban A5, Dragon Ball Super et Sōshūhen dans un atelier épuré inspiré de la table à dessin d’Akira Toriyama : cadres encrés nets, lecture japonaise de droite à gauche, zoom sans rognage et inspecteur OCR débrayable.</p>
      </section>

      <section class="sr-studio-desk" id="sr-studio-desk" aria-label="Table de lecture Shenron Studio">
        <div class="sr-studio-toolbar" role="toolbar" aria-label="Contrôles de lecture manga">
          <div class="sr-source-pills">
            <button type="button" class="sr-chip" id="sr-st-prev" title="Tome / page précédente (→)">← Précédent</button>
            <span class="sr-studio-counter sr-mono" id="sr-st-counter">01–02 / ${readerItems.length}</span>
            <button type="button" class="sr-chip" id="sr-st-next" title="Tome / page suivante (←)">Suivant →</button>
          </div>
          <div class="sr-source-pills">
            <button type="button" class="sr-chip" id="sr-st-mode" aria-pressed="true">Double page (A5)</button>
            <button type="button" class="sr-chip" id="sr-st-dir" aria-pressed="true">RTL (JP)</button>
            <button type="button" class="sr-chip" id="sr-st-zoom" aria-pressed="false">Zoom 100 %</button>
            <button type="button" class="sr-chip" id="sr-st-ocr" aria-pressed="false">Inspecteur OCR</button>
            <button type="button" class="sr-chip" id="sr-st-fs" aria-pressed="false">Plein écran</button>
          </div>
        </div>

        <div class="sr-studio-workspace" id="sr-studio-workspace" data-ocr-open="false">
          <div class="sr-studio-stage" id="sr-studio-stage" data-zoom="1">
            <div class="sr-studio-spread" id="sr-studio-spread" dir="rtl" data-mode="spread">
              ${initialSpread
                .map(
                  (p, i) => `<figure class="sr-studio-sheet" data-sheet="${i === 0 ? "right" : "left"}">
                    <img src="${escapeHtml(p.url)}" alt="${escapeHtml(`${p.edition} · Tome ${p.volume} — ${p.title}`)}" referrerpolicy="no-referrer" />
                    <figcaption class="sr-studio-caption sr-mono">${escapeHtml(`T.${String(p.volume).padStart(2, "0")} · ${p.title}`)}</figcaption>
                  </figure>`,
                )
                .join("")}
            </div>
          </div>

          <aside class="sr-studio-inspector" id="sr-studio-inspector" aria-label="Dossier du tome & couche OCR" hidden>
            <h2 id="sr-st-ins-title">${escapeHtml(initialSpread[0]?.title ?? "Dragon Ball")}</h2>
            <p class="sr-jp-sub" id="sr-st-ins-ja">${escapeHtml(initialSpread[0]?.titleJa ?? "")}</p>
            <div class="sr-kv"><span>Édition</span><span class="sr-mono" id="sr-st-ins-ed">${escapeHtml(initialSpread[0]?.edition ?? "Dragon Ball")}</span></div>
            <div class="sr-kv"><span>ISBN</span><span class="sr-mono" id="sr-st-ins-isbn">${escapeHtml(initialSpread[0]?.isbn || "—")}</span></div>
            <div class="sr-studio-ocr-box" id="sr-st-ocr-box">
              <p class="sr-frame-sub">Couche OCR / traduction Koharu prête : sélectionnez un tome pour inspecter ses planches indexées et ses répliques FR/JA.</p>
            </div>
            <div class="sr-actions" style="margin-top:12px">
              <a class="sr-btn sr-btn-secondary" href="${escapeHtml(ctx.wikiUrl("/sources"))}">Databooks &amp; Sources</a>
              <a class="sr-btn sr-btn-ghost" href="/api/v1/manga/volumes?limit=500" target="_blank" rel="noopener noreferrer">JSON 329 tomes</a>
            </div>
          </aside>
        </div>
      </section>

      <section class="sr-studio-library" aria-labelledby="sr-studio-lib-heading">
        <div class="sr-studio-lib-head">
          <h2 id="sr-studio-lib-heading">Bibliothèque intégrale des tomes (${res.items.length})</h2>
          <p class="sr-studio-edition-note" id="sr-studio-edition-note">Sélectionnez une édition officielle ci-dessous ou cliquez sur n’importe quel tome pour l’ouvrir sur la table de lecture.</p>
        </div>
        <div class="sr-stage-bar sr-studio-tabs" role="group" aria-label="Filtrer par édition Dragon Ball">
          ${editionTabs}
        </div>
        <div class="sr-poster-grid" id="sr-studio-grid">
          ${volumeShelf}
        </div>
      </section>

      <script id="sr-studio-items" type="application/json">${readerDataJson}</script>
      <script id="sr-studio-editions" type="application/json">${editionNotesJson}</script>
      <script>
        (function(){
          const items = JSON.parse(document.getElementById("sr-studio-items")?.textContent || "[]");
          const editions = JSON.parse(document.getElementById("sr-studio-editions")?.textContent || "{}");
          const spread = document.getElementById("sr-studio-spread");
          const stage = document.getElementById("sr-studio-stage");
          const workspace = document.getElementById("sr-studio-workspace");
          const inspector = document.getElementById("sr-studio-inspector");
          const counter = document.getElementById("sr-st-counter");
          const noteEl = document.getElementById("sr-studio-edition-note");
          const ocrBox = document.getElementById("sr-st-ocr-box");
          if (!spread || !items.length) return;

          let filtered = items.slice();
          let cursor = 0;
          let single = false;
          let rtl = true;
          let zoomStep = 0;
          const zoomLevels = [1, 1.35, 1.75];

          const esc = (s) => String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");

          function renderSpread() {
            const step = single ? 1 : 2;
            const slice = filtered.slice(cursor, cursor + step);
            spread.setAttribute("data-mode", single ? "single" : "spread");
            spread.setAttribute("dir", rtl ? "rtl" : "ltr");
            spread.innerHTML = slice.map((p, i) =>
              '<figure class="sr-studio-sheet" data-sheet="' + (i === 0 ? "right" : "left") + '">' +
                '<img src="' + esc(p.url) + '" alt="' + esc(p.edition + " · Tome " + p.volume + " — " + p.title) + '" referrerpolicy="no-referrer" />' +
                '<figcaption class="sr-studio-caption sr-mono">T.' + String(p.volume).padStart(2,"0") + ' · ' + esc(p.title) + '</figcaption>' +
              '</figure>'
            ).join("");
            const a = String(cursor + 1).padStart(2, "0");
            const b = String(Math.min(cursor + step, filtered.length)).padStart(2, "0");
            if (counter) counter.textContent = (single ? a : a + "–" + b) + " / " + filtered.length;
            const cur = slice[0];
            if (cur) {
              const t = document.getElementById("sr-st-ins-title");
              const j = document.getElementById("sr-st-ins-ja");
              const e = document.getElementById("sr-st-ins-ed");
              const isbn = document.getElementById("sr-st-ins-isbn");
              if (t) t.textContent = cur.title;
              if (j) j.textContent = cur.titleJa || "";
              if (e) e.textContent = cur.edition + " · T." + cur.volume;
              if (isbn) isbn.textContent = cur.isbn || "—";
              if (ocrBox && !inspector.hidden) {
                ocrBox.innerHTML = '<p class="sr-frame-sub">Chargement des planches OCR pour ' + esc(cur.series) + ' T.' + cur.volume + '…</p>';
                fetch("/api/v1/manga/pages?series=" + encodeURIComponent(cur.series) + "&tome=" + encodeURIComponent(cur.volume) + "&limit=12")
                  .then((r) => r.ok ? r.json() : null)
                  .then((d) => {
                    if (!d || !Array.isArray(d.items) || !d.items.length) {
                      ocrBox.innerHTML = '<p class="sr-frame-sub">Couverture HD active. Aucune planche OCR supplémentaire indexée pour ce tome pour l’instant.</p>';
                      return;
                    }
                    ocrBox.innerHTML = d.items.slice(0, 8).map((pg) =>
                      '<div class="sr-studio-ocr-row"><strong class="sr-mono">P.' + esc(pg.planche ?? pg.page ?? "?") + '</strong><span>' + esc(String(pg.text || "").slice(0, 140)) + '</span></div>'
                    ).join("");
                  })
                  .catch(() => {
                    ocrBox.innerHTML = '<p class="sr-frame-sub">Couverture HD chargée (mode hors ligne OCR).</p>';
                  });
              }
            }
          }

          const move = (delta) => {
            const step = single ? 1 : 2;
            cursor = Math.max(0, Math.min(Math.max(0, filtered.length - 1), cursor + delta * step));
            renderSpread();
          };

          document.getElementById("sr-st-prev")?.addEventListener("click", () => move(-1));
          document.getElementById("sr-st-next")?.addEventListener("click", () => move(1));
          document.getElementById("sr-st-mode")?.addEventListener("click", (ev) => {
            single = !single;
            ev.currentTarget.setAttribute("aria-pressed", String(!single));
            ev.currentTarget.textContent = single ? "Page simple (Tankōbon)" : "Double page (A5)";
            renderSpread();
          });
          document.getElementById("sr-st-dir")?.addEventListener("click", (ev) => {
            rtl = !rtl;
            ev.currentTarget.setAttribute("aria-pressed", String(rtl));
            ev.currentTarget.textContent = rtl ? "RTL (JP)" : "LTR (FR)";
            renderSpread();
          });
          document.getElementById("sr-st-zoom")?.addEventListener("click", (ev) => {
            zoomStep = (zoomStep + 1) % zoomLevels.length;
            const z = zoomLevels[zoomStep];
            stage?.setAttribute("data-zoom", String(z));
            ev.currentTarget.setAttribute("aria-pressed", String(z > 1));
            ev.currentTarget.textContent = "Zoom " + Math.round(z * 100) + " %";
          });
          document.getElementById("sr-st-ocr")?.addEventListener("click", (ev) => {
            const open = inspector.hidden;
            inspector.hidden = !open;
            workspace?.setAttribute("data-ocr-open", String(open));
            ev.currentTarget.setAttribute("aria-pressed", String(open));
            renderSpread();
          });
          document.getElementById("sr-st-fs")?.addEventListener("click", () => {
            const desk = document.getElementById("sr-studio-desk");
            if (!document.fullscreenElement) desk?.requestFullscreen?.().catch(() => {});
            else document.exitFullscreen?.().catch(() => {});
          });

          const tabs = document.querySelectorAll("[data-studio-series]");
          const cards = document.querySelectorAll("#sr-studio-grid [data-series]");
          tabs.forEach((tab) => tab.addEventListener("click", () => {
            const code = tab.getAttribute("data-studio-series");
            tabs.forEach((b) => b.setAttribute("aria-pressed", String(b === tab)));
            cards.forEach((c) => { c.hidden = code !== "ALL" && c.getAttribute("data-series") !== code; });
            filtered = code === "ALL" ? items.slice() : items.filter((x) => x.series === code);
            cursor = 0;
            if (noteEl) {
              const info = editions[code];
              noteEl.textContent = info ? info.label + " (" + info.badge + ") — " + info.note : "Bibliothèque intégrale des " + items.length + " tomes Dragon Ball & Akira Toriyama.";
            }
            renderSpread();
          }));

          cards.forEach((card) => card.addEventListener("click", () => {
            const id = Number(card.getAttribute("data-vol-id"));
            const idx = filtered.findIndex((x) => x.id === id);
            if (idx >= 0) {
              cursor = idx;
              renderSpread();
              document.getElementById("sr-studio-desk")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }));

          document.addEventListener("keydown", (e) => {
            if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
            if (e.key === "ArrowLeft") move(rtl ? 1 : -1);
            else if (e.key === "ArrowRight") move(rtl ? -1 : 1);
            else if (e.key === "z" || e.key === "Z") document.getElementById("sr-st-zoom")?.click();
            else if (e.key === "o" || e.key === "O") document.getElementById("sr-st-ocr")?.click();
          });
        })();
      </script>`,
  };
}
