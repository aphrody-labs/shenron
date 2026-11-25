"use client";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { mangaLibraryImageUrl } from "@/lib/manga-library-image";
import {
  readAvailability,
  writeAvailability,
  type AvailabilityFilter,
} from "@/lib/availability-query";
import {
  EDITION_PAR_SERIE,
  estChapitreCouleur,
  hasMixedColorization,
  libelleSerie,
} from "@/lib/manga-editions";
import { useT } from "@/components/T";
import { useMangaUIText } from "@/lib/manga-ui-text";
import { VignetteTome } from "@/components/manga/VignetteTome";
import { MangaPreviewBadge } from "@/components/manga/MangaPreviewNotice";
import { SERIES_RELEASE_DATES } from "@/lib/manga-release-dates";
import { Etoile } from "@aphrody/shenron-ui/toriyama/MotifsCouverture";
import {
  canonicalMangaCollection,
  mangaLibraryPage,
  matchesLibrarySearch,
  uniqueLibraryVolumes,
  type LibraryChapter,
  type LibraryVolume,
} from "@/lib/manga-library";

const LIBRARY_HISTORY_CHANGE = "dbfr:manga-library-history";
function subscribeLibraryHistory(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(LIBRARY_HISTORY_CHANGE, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(LIBRARY_HISTORY_CHANGE, onChange);
  };
}
function subscribeReadProgress(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("focus", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("focus", onChange);
  };
}
function readProgressSnapshot() {
  try {
    return localStorage.getItem("dbfr_read_chapters") ?? "[]";
  } catch {
    return "[]";
  }
}
const librarySearchSnapshot = () => window.location.search;
const serverProgressSnapshot = () => "[]";

export type Volume = LibraryVolume;
interface MangaVolumeGridProps {
  initialSearch?: string;
  dbVolumes: Volume[];
  dbsVolumes: Volume[];
  kanzenbanVolumes?: Volume[];
  soshuhenVolumes?: Volume[];
  animeZVolumes?: Volume[];
  animeMovieVolumes?: Volume[];
  dbgtAnimeVolumes?: Volume[];
  dbsAnimeVolumes?: Volume[];
  lightNovelVolumes?: Volume[];
  dbjpVolumes?: Volume[];
  araleVolumes?: Volume[];
  otherVolumes?: Volume[];
  readableChapters: LibraryChapter[];
  colorVolumeIds?: number[];
  colorChapterCount?: number;
}
const EMPTY_VOLUMES: Volume[] = [];
const EMPTY_IDS: number[] = [];
const COLOR_COLLECTION = "color";
const ACHIEVEMENTS = [
  { id: "initiate", required: 1 },
  { id: "warrior", required: 10 },
  { id: "super_saiyan", required: 30 },
  { id: "divine", required: 60 },
  { id: "god", required: 80 },
  { id: "instinct", required: 100 },
] as const;
const CONTROL =
  "min-h-10 rounded-xl border border-border bg-card px-3.5 py-2 text-xs sm:text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function MangaChapterCard({ chapter }: { chapter: LibraryChapter }) {
  const t = useMangaUIText();
  const title = chapter.title ?? t("chapter", { number: chapter.chapter_number });
  const image = chapter.cover ?? chapter.pages?.[0];
  const editionMeta = EDITION_PAR_SERIE[chapter.series];
  const lang = editionMeta?.langue === "ja" ? "JP" : "FR";
  const isColor = estChapitreCouleur(chapter);
  const isMixte = hasMixedColorization(chapter);

  const warm = () =>
    chapter.pages?.slice(0, 3).forEach((page) => {
      const preview = new window.Image();
      preview.src = mangaLibraryImageUrl(page);
    });
  return (
    <Link
      href={`/wiki/manga/${chapter.id}`}
      onMouseEnter={warm}
      onTouchStart={warm}
      className="group min-w-0 rounded-xl border border-border bg-card p-2 transition duration-200 hover:-translate-y-1 hover:border-dbz-orange/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-background">
        {image ? (
          <Image
            src={mangaLibraryImageUrl(image)}
            alt={title}
            fill
            sizes="(max-width: 640px) 45vw, 14vw"
            className="object-cover"
          />
        ) : (
          <span className="grid h-full place-items-center text-2xl text-[var(--muted-foreground)]">
            {chapter.chapter_number}
          </span>
        )}
        <span
          className={`absolute top-1.5 left-1.5 rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
            isColor
              ? "bg-fuchsia-500/95 text-white"
              : isMixte
                ? "bg-amber-400/95 text-black"
                : "border border-white/20 bg-zinc-900/90 text-white/90"
          }`}
        >
          {isColor ? t("color") : isMixte ? "Mixte" : "N&B"}
        </span>
        <span
          className={`absolute top-1.5 right-1.5 rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
            lang === "JP" ? "bg-red-600/95 text-white" : "bg-sky-500/95 text-white"
          }`}
        >
          {lang}
        </span>
      </div>
      <p className="mt-2 text-[11px] font-semibold text-[var(--muted-foreground)]">
        {t("chapter", { number: chapter.chapter_number })}
      </p>
      <p className="line-clamp-2 text-xs font-semibold text-foreground group-hover:text-dbz-orange">
        {title}
      </p>
      {chapter.reader_extent?.kind === "preview" && (
        <MangaPreviewBadge count={chapter.pageCount ?? chapter.pages?.length ?? 0} />
      )}
    </Link>
  );
}

/** One catalogue projection serves every collection, reading filter and 70-item page (rows of 7). */
export function MangaVolumeGrid({
  initialSearch = "",
  dbVolumes,
  dbsVolumes,
  kanzenbanVolumes = EMPTY_VOLUMES,
  soshuhenVolumes = EMPTY_VOLUMES,
  animeZVolumes = EMPTY_VOLUMES,
  animeMovieVolumes = EMPTY_VOLUMES,
  dbgtAnimeVolumes = EMPTY_VOLUMES,
  dbsAnimeVolumes = EMPTY_VOLUMES,
  lightNovelVolumes = EMPTY_VOLUMES,
  dbjpVolumes = EMPTY_VOLUMES,
  araleVolumes = EMPTY_VOLUMES,
  otherVolumes = EMPTY_VOLUMES,
  readableChapters,
  colorVolumeIds = EMPTY_IDS,
  colorChapterCount = 0,
}: MangaVolumeGridProps) {
  const ui = useMangaUIText();
  const t = useT();
  const search = useSyncExternalStore(
    subscribeLibraryHistory,
    librarySearchSnapshot,
    () => initialSearch,
  );
  const params = new URLSearchParams(search);
  const collection = canonicalMangaCollection(params.get("collection") ?? "all");
  const view = params.get("view") === "chapters" ? "chapters" : "volumes";
  const query = params.get("q") ?? "";
  const availability = readAvailability(search);
  const page = Number(params.get("page")) || 1;
  const [colorFilter, setColorFilter] = useState<"all" | "color" | "nb">("all");
  const [langFilter, setLangFilter] = useState<"all" | "fr" | "ja">("all");

  const savedProgress = useSyncExternalStore(
    subscribeReadProgress,
    readProgressSnapshot,
    serverProgressSnapshot,
  );
  const readIds = useMemo(() => {
    try {
      const previewIds = new Set(
        readableChapters
          .filter((chapter) => chapter.reader_extent?.kind === "preview")
          .map((chapter) => chapter.id),
      );
      const saved: unknown = JSON.parse(savedProgress);
      return Array.isArray(saved)
        ? [
            ...new Set(
              saved
                .map(Number)
                .filter((id) => Number.isSafeInteger(id) && id > 0 && !previewIds.has(id)),
            ),
          ]
        : EMPTY_IDS;
    } catch {
      return EMPTY_IDS;
    }
  }, [savedProgress, readableChapters]);
  const results = useRef<HTMLDivElement>(null);
  const volumes = useMemo(
    () =>
      uniqueLibraryVolumes([
        dbVolumes,
        dbsVolumes,
        kanzenbanVolumes,
        soshuhenVolumes,
        animeZVolumes,
        animeMovieVolumes,
        dbgtAnimeVolumes,
        dbsAnimeVolumes,
        lightNovelVolumes,
        dbjpVolumes,
        araleVolumes,
        otherVolumes,
      ]),
    [
      dbVolumes,
      dbsVolumes,
      kanzenbanVolumes,
      soshuhenVolumes,
      animeZVolumes,
      animeMovieVolumes,
      dbgtAnimeVolumes,
      dbsAnimeVolumes,
      lightNovelVolumes,
      dbjpVolumes,
      araleVolumes,
      otherVolumes,
    ],
  );
  const collections = [
    ...new Set([
      ...volumes.map((volume) => canonicalMangaCollection(volume.series)),
      ...readableChapters.map((chapter) => canonicalMangaCollection(chapter.series)),
    ]),
  ];
  const colorIds = useMemo(() => new Set(colorVolumeIds), [colorVolumeIds]);
  const readableIds = useMemo(
    () => new Set(readableChapters.map((chapter) => chapter.volume_id)),
    [readableChapters],
  );
  const isReadable = (volume: Volume) =>
    readableIds.has(volume.id) || (volume.series === "DB" && colorIds.has(volume.id));
  const previewPagesByVolume = useMemo(() => {
    const counts = new Map<number, number>();
    const otherReaders = new Set<number>();
    for (const chapter of readableChapters) {
      if (chapter.volume_id == null) continue;
      if (chapter.reader_extent?.kind === "preview") {
        counts.set(
          chapter.volume_id,
          Math.max(
            counts.get(chapter.volume_id) ?? 0,
            chapter.pageCount ?? chapter.pages?.length ?? 0,
          ),
        );
      } else otherReaders.add(chapter.volume_id);
    }
    for (const id of otherReaders) counts.delete(id);
    return counts;
  }, [readableChapters]);
  const previewPagesFor = (volume: Volume) => previewPagesByVolume.get(volume.id);
  const colorVolumes = volumes.filter(
    (volume) => volume.series === "DBFC" || (volume.series === "DB" && colorIds.has(volume.id)),
  );

  const selected =
    collection === "DBFC"
      ? COLOR_COLLECTION
      : collection === "all" || collection === COLOR_COLLECTION || collections.includes(collection)
        ? collection
        : "all";
  const collectionLabel = (series: string) => {
    const key = `collections.${series}` as "collections.DB";
    return ui.has(key) ? ui(key) : libelleSerie(series);
  };
  const collectionChoices = [
    { id: "all", label: ui("allCollections"), count: volumes.length },
    ...collections
      .filter((series) => series !== "DBFC")
      .map((series) => ({
        id: series,
        label: collectionLabel(series),
        count: volumes.filter((volume) => canonicalMangaCollection(volume.series) === series)
          .length,
      })),
    { id: COLOR_COLLECTION, label: ui("colorCollection"), count: colorVolumes.length },
  ];

  const volumeHasColor = (volume: Volume) =>
    selected === COLOR_COLLECTION ||
    EDITION_PAR_SERIE[volume.series]?.colorisation === "couleur" ||
    (volume.series === "DB" && colorIds.has(volume.id));

  const volumeLang = (volume: Volume): "fr" | "ja" =>
    EDITION_PAR_SERIE[volume.series]?.langue === "ja" ? "ja" : "fr";

  const filteredVolumes = volumes.filter((volume) => {
    if (selected === COLOR_COLLECTION && !colorVolumes.some((entry) => entry.id === volume.id))
      return false;
    if (
      selected !== "all" &&
      selected !== COLOR_COLLECTION &&
      canonicalMangaCollection(volume.series) !== selected
    )
      return false;
    if (availability === "available" && !isReadable(volume)) return false;
    if (availability === "incomplete" && isReadable(volume)) return false;
    if (colorFilter === "color" && !volumeHasColor(volume)) return false;
    if (colorFilter === "nb" && EDITION_PAR_SERIE[volume.series]?.colorisation === "couleur")
      return false;
    if (langFilter !== "all" && volumeLang(volume) !== langFilter) return false;
    return matchesLibrarySearch(volume.title, volume.volumeNumber, query);
  });

  const filteredChapters = readableChapters.filter((chapter) => {
    if (availability === "incomplete") return false;
    if (selected === COLOR_COLLECTION && chapter.series !== "DBFC") return false;
    if (
      selected !== "all" &&
      selected !== COLOR_COLLECTION &&
      canonicalMangaCollection(chapter.series) !== selected
    )
      return false;
    if (colorFilter === "color" && !estChapitreCouleur(chapter)) return false;
    if (colorFilter === "nb" && estChapitreCouleur(chapter)) return false;
    const chLang = EDITION_PAR_SERIE[chapter.series]?.langue === "ja" ? "ja" : "fr";
    if (langFilter !== "all" && chLang !== langFilter) return false;
    return matchesLibrarySearch(chapter.title, chapter.chapter_number, query);
  });

  const quickChapters = useMemo(() => {
    if (!query.trim() || view !== "volumes") return [];
    return filteredChapters.slice(0, 8);
  }, [query, view, filteredChapters]);

  const releaseInfo =
    selected !== "all" ? (SERIES_RELEASE_DATES[selected] ?? null) : SERIES_RELEASE_DATES.DB;

  const volumePage = mangaLibraryPage(filteredVolumes, page);
  const chapterPage = mangaLibraryPage(filteredChapters, page);
  const current = view === "volumes" ? volumePage : chapterPage;

  const update = (next: {
    collection?: string;
    view?: "volumes" | "chapters";
    query?: string;
    availability?: AvailabilityFilter;
    page?: number;
  }) => {
    const chosen = { collection: selected, view, query, availability, page: 1, ...next };
    const url = new URL(window.location.href);
    for (const [key, value, fallback] of [
      ["collection", chosen.collection, "all"],
      ["view", chosen.view, "volumes"],
      ["q", chosen.query, ""],
      ["page", String(chosen.page), "1"],
    ]) {
      if (value === fallback) url.searchParams.delete(key!);
      else url.searchParams.set(key!, value!);
    }
    writeAvailability(url, chosen.availability);
    const destination = `${url.pathname}${url.search}${url.hash}`;
    const currentAddress = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (destination === currentAddress) return;
    if ("query" in next) window.history.replaceState(null, "", destination);
    else window.history.pushState(null, "", destination);
    window.dispatchEvent(new Event(LIBRARY_HISTORY_CHANGE));
  };

  const pagination = (
    <nav aria-label={ui("pagination")} className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={`${CONTROL} disabled:opacity-40`}
        disabled={current.page <= 1}
        onClick={() => {
          update({ page: current.page - 1 });
          requestAnimationFrame(() => results.current?.querySelector("a")?.focus());
        }}
      >
        {ui("previous")}
      </button>
      <span className="text-xs sm:text-sm tabular-nums text-[var(--muted-foreground)]">
        {ui("page", { page: current.page, pages: current.pages })}
      </span>
      <button
        type="button"
        className={`${CONTROL} disabled:opacity-40`}
        disabled={current.page >= current.pages}
        onClick={() => {
          update({ page: current.page + 1 });
          requestAnimationFrame(() => results.current?.querySelector("a")?.focus());
        }}
      >
        {ui("next")}
      </button>
    </nav>
  );

  const rank =
    ACHIEVEMENTS.toReversed().find((achievement) => readIds.length >= achievement.required)?.id ??
    "earthling";

  return (
    <section
      className="shenron-manga-library @container min-w-0 space-y-4"
      aria-label={ui("title")}
    >
      {/* Collections */}
      <fieldset className="min-w-0 rounded-2xl border border-white/10 bg-card/70 p-3.5 backdrop-blur-md">
        <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-dbz-orange">
          {ui("collection")}
        </legend>
        <div
          data-collection-navigation
          className="flex gap-1.5 overflow-x-auto pb-1.5 lg:flex-wrap lg:overflow-visible"
        >
          {collectionChoices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              data-collection={choice.id}
              aria-pressed={selected === choice.id}
              onClick={() => update({ collection: choice.id })}
              className={`inline-flex min-h-11 max-w-64 shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-normal text-start ${
                selected === choice.id
                  ? "border-dbz-orange bg-dbz-orange/15 text-white"
                  : "border-white/10 bg-white/[0.03] text-white/70 hover:border-dbz-orange/40 hover:text-white"
              }`}
            >
              <span className="line-clamp-1">{choice.label}</span>
              <span className="tabular-nums">{choice.count}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {/* Barre de recherche & filtres (Couleur, Langue, Disponibilité) */}
      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-white/10 bg-black/40 p-3.5 backdrop-blur-md md:grid-cols-12">
        <label className="min-w-0 md:col-span-6">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-white/60">
            Rechercher un tome ou un chapitre
          </span>
          <input
            type="search"
            aria-label={ui("search")}
            value={query}
            placeholder="Ex : Tome 12, Chapitre 317, Freezer, Super Saiyan..."
            onChange={(event) => update({ query: event.target.value })}
            className={`${CONTROL} w-full`}
          />
        </label>

        <label className="min-w-0 md:col-span-2">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-white/60">
            Colorisation
          </span>
          <select
            aria-label="Filtrer par colorisation"
            value={colorFilter}
            onChange={(e) => setColorFilter(e.target.value as "all" | "color" | "nb")}
            className={`${CONTROL} w-full`}
          >
            <option value="all">Couleur &amp; N&amp;B</option>
            <option value="color">Couleur uniquement</option>
            <option value="nb">Sans couleur (N&amp;B)</option>
          </select>
        </label>

        <label className="min-w-0 md:col-span-2">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-white/60">
            Langue
          </span>
          <select
            aria-label="Filtrer par langue"
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value as "all" | "fr" | "ja")}
            className={`${CONTROL} w-full`}
          >
            <option value="all">Toutes langues</option>
            <option value="fr">Français (FR)</option>
            <option value="ja">Japonais (JP)</option>
          </select>
        </label>

        <label className="min-w-0 md:col-span-2">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-white/60">
            {ui("availability")}
          </span>
          <select
            value={availability}
            onChange={(event) => update({ availability: event.target.value as AvailabilityFilter })}
            className={`${CONTROL} w-full`}
          >
            <option value="all">{ui("all")}</option>
            <option value="available">{ui("available")}</option>
            <option value="incomplete">{ui("incomplete")}</option>
          </select>
        </label>
      </div>

      {/* Dates officielles des scans & éditions (repliable pour ne rien encombrer) */}
      {releaseInfo && (
        <details className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2.5 text-xs text-white/75">
          <summary className="cursor-pointer select-none font-semibold text-dbz-orange hover:text-white">
            Dates officielles de sortie (scans &amp; éditions) — {releaseInfo.label}
          </summary>
          <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-white/10 pt-2.5 sm:grid-cols-3">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">
                Prépublication / Scans officiels
              </span>
              <span className="mt-0.5 block text-white/90">{releaseInfo.magazineScanDates}</span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">
                Sortie des volumes ({releaseInfo.publisher})
              </span>
              <span className="mt-0.5 block text-white/90">{releaseInfo.volumeEditionDates}</span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">
                Format &amp; Colorisation
              </span>
              <span className="mt-0.5 block text-white/90">{releaseInfo.colorSummary}</span>
            </div>
          </div>
        </details>
      )}

      {/* Accès rapide aux chapitres lors d'une recherche en vue Tomes */}
      {quickChapters.length > 0 && (
        <div className="rounded-xl border border-dbz-orange/30 bg-dbz-orange/[0.05] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-dbz-orange">
              Chapitres correspondants ({filteredChapters.length})
            </span>
            {filteredChapters.length > quickChapters.length && (
              <button
                type="button"
                onClick={() => update({ view: "chapters" })}
                className="text-xs font-semibold text-dbz-orange hover:underline"
              >
                Voir tous les chapitres →
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quickChapters.map((ch) => (
              <Link
                key={ch.id}
                href={`/wiki/manga/${ch.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white hover:border-dbz-orange hover:text-dbz-orange"
              >
                <span className="font-bold text-dbz-orange">Ch.{ch.chapter_number}</span>
                <span className="max-w-44 truncate">{ch.title ?? libelleSerie(ch.series)}</span>
                {estChapitreCouleur(ch) && (
                  <span className="rounded bg-fuchsia-500/90 px-1 text-[9px] font-black text-white">
                    C
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Barre Tomes / Chapitres + compteur + pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <fieldset aria-label={ui("title")} className="flex flex-wrap gap-2">
          {(["volumes", "chapters"] as const).map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={view === value}
              onClick={() => update({ view: value })}
              className={`${CONTROL} font-semibold ${
                view === value
                  ? "border-dbz-orange bg-dbz-orange/20 text-white"
                  : "hover:border-white/30"
              }`}
            >
              {ui(value)}
            </button>
          ))}
          <span
            className="self-center text-xs sm:text-sm tabular-nums text-[var(--muted-foreground)]"
            aria-live="polite"
          >
            {ui("results", { start: current.start, end: current.end, total: current.total })}
          </span>
        </fieldset>
        {pagination}
      </div>

      {selected === COLOR_COLLECTION && (
        <p className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/[0.06] p-3 text-sm text-white/80">
          {t("mangaCatalog.colorPanelDescription")}{" "}
          {colorChapterCount > 0 ? ui("chapters") + ` · ${colorChapterCount}` : ""}
        </p>
      )}

      {/* Grille : 7 volumes par rangée sur desktop, 70 par page */}
      {current.total === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-6 text-center">
          <p>{ui("empty")}</p>
          <button
            type="button"
            className={`${CONTROL} mt-3`}
            onClick={() => {
              setColorFilter("all");
              setLangFilter("all");
              update({ collection: "all", query: "", availability: "all" });
            }}
          >
            {ui("reset")}
          </button>
        </div>
      ) : (
        <div
          ref={results}
          className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7"
        >
          {view === "volumes"
            ? volumePage.items.map((volume, index) => (
                <VignetteTome
                  key={volume.id}
                  volume={volume}
                  href={`/wiki/manga/volume/${volume.id}${selected === COLOR_COLLECTION ? "?edition=couleur" : ""}`}
                  idx={index}
                  compact
                  couleur={selected === COLOR_COLLECTION}
                  hasColorVariant={volume.series === "DB" && colorIds.has(volume.id)}
                  status={
                    previewPagesFor(volume) !== undefined
                      ? "preview"
                      : isReadable(volume)
                        ? "available"
                        : "to-complete"
                  }
                  previewPages={previewPagesFor(volume)}
                  priority={index < 7}
                />
              ))
            : chapterPage.items.map((chapter) => (
                <MangaChapterCard key={chapter.id} chapter={chapter} />
              ))}
        </div>
      )}

      {current.pages > 1 && <div className="flex justify-end pt-2">{pagination}</div>}

      <details className="rounded-xl border border-border bg-card p-3">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold text-foreground">
          <Etoile decorative taille={16} className="mr-2 text-primary" />
          {ui("progress")}
        </summary>
        <p className="text-sm text-[var(--muted-foreground)]">
          {ui("readCount", { count: readIds.length })} ·{" "}
          {ui("rank", { title: ui(`ranks.${rank}`) })}
        </p>
        <ul className="mt-3 grid grid-cols-2 gap-2 @xl:grid-cols-3">
          {ACHIEVEMENTS.map((achievement) => (
            <li key={achievement.id} className="rounded-lg border border-border p-3">
              <p className="text-sm font-semibold">{ui(`ranks.${achievement.id}`)}</p>
              <p className="text-xs text-[var(--muted-foreground)]">
                {ui("achievementRequirement", { count: achievement.required })} ·{" "}
                {readIds.length >= achievement.required
                  ? ui("unlocked")
                  : `${readIds.length}/${achievement.required}`}
              </p>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
