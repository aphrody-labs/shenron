"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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
import { useLocale, useTranslations } from "next-intl";
import { VignetteTome } from "@/components/manga/VignetteTome";
import { MangaPreviewBadge } from "@/components/manga/MangaPreviewNotice";
import {
  MANGA_SHELF_GROUPS,
  SERIES_RELEASE_DATES,
  formatVolumeReleaseDate,
} from "@/lib/manga-release-dates";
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
  const t = useTranslations("mangaUi");
  const tBadge = useTranslations("mangaCatalog.badge");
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
            unoptimized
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
          {isColor ? t("color") : isMixte ? tBadge("mixed") : tBadge("blackWhite")}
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

/** Tome 1 shelf grouped by ordered editions + modal listing all volumes of the selected edition. */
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
  const ui = useTranslations("mangaUi");
  const t = useT();
  const tLib = useTranslations("mangaCatalog.library");
  const tBadge = useTranslations("mangaCatalog.badge");
  const locale = useLocale();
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
  const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});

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
  const collections = useMemo(
    () => [
      ...new Set([
        ...volumes.map((volume) => canonicalMangaCollection(volume.series)),
        ...readableChapters.map((chapter) => canonicalMangaCollection(chapter.series)),
      ]),
    ],
    [volumes, readableChapters],
  );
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
  const colorVolumes = useMemo(
    () =>
      volumes.filter(
        (volume) => volume.series === "DBFC" || (volume.series === "DB" && colorIds.has(volume.id)),
      ),
    [volumes, colorIds],
  );

  const selected =
    collection === "DBFC"
      ? COLOR_COLLECTION
      : collection === "all" || collection === COLOR_COLLECTION || collections.includes(collection)
        ? collection
        : "all";

  const collectionLabel = (series: string) => {
    if (series === COLOR_COLLECTION) return ui("colorCollection");
    const key = `collections.${series}` as "collections.DB";
    return ui.has(key) ? ui(key) : (SERIES_RELEASE_DATES[series]?.label ?? libelleSerie(series));
  };

  const volumeHasColor = (volume: Volume, forceColor = false) =>
    forceColor ||
    selected === COLOR_COLLECTION ||
    EDITION_PAR_SERIE[volume.series]?.colorisation === "couleur" ||
    (volume.series === "DB" && colorIds.has(volume.id));

  const volumeLang = (volume: Volume): "fr" | "ja" =>
    EDITION_PAR_SERIE[volume.series]?.langue === "ja" ? "ja" : "fr";

  const getSeriesVolumes = (seriesId: string): Volume[] => {
    if (seriesId === COLOR_COLLECTION) return colorVolumes;
    return volumes.filter((v) => canonicalMangaCollection(v.series) === seriesId);
  };

  const shelfSections = useMemo(() => {
    const assigned = new Set<string>();
    const sections: Array<{
      id: string;
      title: string;
      subtitle: string;
      cards: Array<{ series: string; label: string; firstVolume: Volume; count: number }>;
    }> = [];

    for (const group of MANGA_SHELF_GROUPS) {
      const cards: Array<{ series: string; label: string; firstVolume: Volume; count: number }> =
        [];
      for (const seriesId of group.series) {
        assigned.add(seriesId);
        const list = getSeriesVolumes(seriesId);
        if (list.length === 0) continue;
        const firstVolume = list.find((v) => v.volumeNumber === 1) ?? list[0]!;
        cards.push({
          series: seriesId,
          label: collectionLabel(seriesId),
          firstVolume,
          count: list.length,
        });
      }
      if (cards.length > 0) {
        sections.push({
          id: group.id,
          title: tLib(`shelves.${group.id}.title`),
          subtitle: tLib(`shelves.${group.id}.subtitle`),
          cards,
        });
      }
    }

    const extraCards: Array<{ series: string; label: string; firstVolume: Volume; count: number }> =
      [];
    for (const seriesId of collections) {
      if (seriesId === "DBFC" || assigned.has(seriesId)) continue;
      const list = getSeriesVolumes(seriesId);
      if (list.length === 0) continue;
      const firstVolume = list.find((v) => v.volumeNumber === 1) ?? list[0]!;
      extraCards.push({
        series: seriesId,
        label: collectionLabel(seriesId),
        firstVolume,
        count: list.length,
      });
    }
    if (extraCards.length > 0) {
      sections.push({
        id: "others",
        title: tLib("otherEditions"),
        subtitle: tLib("otherEditionsSubtitle"),
        cards: extraCards,
      });
    }
    return sections;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volumes, colorVolumes, collections, tLib]);

  const isShelfMode =
    view === "volumes" &&
    !query.trim() &&
    colorFilter === "all" &&
    langFilter === "all" &&
    availability === "all";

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

  const modalVolumes = useMemo(() => {
    if (selected === "all") return [];
    return getSeriesVolumes(selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, volumes, colorVolumes]);

  const modalPage = mangaLibraryPage(modalVolumes, page);
  const modalReleaseInfo = selected !== "all" ? (SERIES_RELEASE_DATES[selected] ?? null) : null;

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

  useEffect(() => {
    if (selected === "all" || !isShelfMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") update({ collection: "all" });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, isShelfMode]);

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
      className="shenron-manga-library @container min-w-0 space-y-6"
      aria-label={ui("title")}
    >
      {/* Barre simple : recherche + colorisation + langue + bascule Tomes/Chapitres */}
      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-white/10 bg-black/40 p-3.5 backdrop-blur-md md:grid-cols-12">
        <label htmlFor="manga-search" className="min-w-0 md:col-span-6">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-white/60">
            {tLib("searchLabel")}
          </span>
          <input
            id="manga-search"
            name="q"
            type="search"
            aria-label={ui("search")}
            value={query}
            placeholder={tLib("searchPlaceholder")}
            onChange={(event) => update({ query: event.target.value })}
            className={`${CONTROL} w-full min-w-0 overflow-hidden text-ellipsis`}
          />
        </label>

        <label htmlFor="manga-color-filter" className="min-w-0 md:col-span-2">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-white/60">
            {tLib("colorization")}
          </span>
          <select
            id="manga-color-filter"
            name="color"
            aria-label={tLib("colorFilterLabel")}
            value={colorFilter}
            onChange={(e) => setColorFilter(e.target.value as "all" | "color" | "nb")}
            className={`${CONTROL} w-full min-w-0 overflow-hidden text-ellipsis`}
          >
            <option value="all">{tLib("colorAll")}</option>
            <option value="color">{tLib("colorOnly")}</option>
            <option value="nb">{tLib("colorNone")}</option>
          </select>
        </label>

        <label htmlFor="manga-lang-filter" className="min-w-0 md:col-span-2">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-white/60">
            {tLib("language")}
          </span>
          <select
            id="manga-lang-filter"
            name="lang"
            aria-label={tLib("languageFilterLabel")}
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value as "all" | "fr" | "ja")}
            className={`${CONTROL} w-full min-w-0 overflow-hidden text-ellipsis`}
          >
            <option value="all">{tLib("languageAll")}</option>
            <option value="fr">{tLib("languageFr")}</option>
            <option value="ja">{tLib("languageJa")}</option>
          </select>
        </label>

        <div className="min-w-0 md:col-span-2">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-white/60">
            {tLib("display")}
          </span>
          <div className="grid grid-cols-2 gap-1">
            {(["volumes", "chapters"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => update({ view: value })}
                className={`flex min-h-10 items-center justify-center rounded-xl border px-2 text-xs font-semibold transition-colors ${
                  view === value
                    ? "border-dbz-orange bg-dbz-orange/20 text-white"
                    : "border-border bg-card text-white/75 hover:border-white/30"
                }`}
              >
                {ui(value)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Vue étagère : Tome 1 de chaque série/édition classée par famille */}
      {isShelfMode ? (
        <div className="space-y-8" data-manga-shelf>
          {shelfSections.map((section) => (
            <section key={section.id} className="space-y-3">
              <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                    {section.title}
                  </h2>
                  <p className="text-xs text-white/60">{section.subtitle}</p>
                </div>
              </header>

              <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
                {section.cards.map(({ series, label, firstVolume, count }, idx) => {
                  const edition = EDITION_PAR_SERIE[firstVolume.series];
                  const isColorSeries =
                    series === COLOR_COLLECTION || edition?.colorisation === "couleur";
                  const isMixed = edition?.colorisation === "mixte";
                  const hasExtraColor = series === "DB" && colorIds.has(firstVolume.id);
                  const lang = edition?.langue === "ja" ? "JP" : "FR";
                  const releaseDate = formatVolumeReleaseDate(firstVolume.publishedAt, locale);
                  const coverSrc = firstVolume.cover?.trim()
                    ? mangaLibraryImageUrl(firstVolume.cover)
                    : null;

                  return (
                    <button
                      key={series}
                      type="button"
                      data-collection={series}
                      aria-pressed={selected === series}
                      onClick={() => update({ collection: series })}
                      className="group flex min-w-0 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
                    >
                      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-white/15 bg-card transition duration-200 group-hover:-translate-y-1 group-hover:border-dbz-orange/80 group-hover:shadow-[0_12px_30px_-8px_rgba(255,107,0,0.35)]">
                        {coverSrc && !brokenCovers[series] ? (
                          <Image
                            unoptimized
                            onError={() => setBrokenCovers((prev) => ({ ...prev, [series]: true }))}
                            src={coverSrc}
                            alt={tLib("firstVolumeAlt", { label })}
                            fill
                            sizes="(max-width: 640px) 45vw, 14vw"
                            priority={idx < 7}
                            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="grid h-full place-items-center px-3 pt-8 pb-9 text-center text-xs font-bold leading-snug text-white/65">
                            {label}
                          </div>
                        )}

                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

                        <div className="absolute top-1.5 left-1.5 flex flex-wrap gap-1">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                              isColorSeries
                                ? "bg-fuchsia-500/95 text-white"
                                : isMixed
                                  ? "bg-amber-400/95 text-black"
                                  : "border border-white/20 bg-zinc-900/90 text-white/95"
                            }`}
                          >
                            {isColorSeries
                              ? ui("color")
                              : isMixed
                                ? tBadge("mixed")
                                : tBadge("blackWhite")}
                          </span>
                          {hasExtraColor && (
                            <span className="rounded bg-fuchsia-500/90 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                              + {ui("color")}
                            </span>
                          )}
                        </div>

                        <span
                          className={`absolute top-1.5 right-1.5 rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                            lang === "JP" ? "bg-red-600/95 text-white" : "bg-sky-500/95 text-white"
                          }`}
                        >
                          {lang}
                        </span>

                        <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1">
                          <span className="rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-dbz-orange backdrop-blur-sm">
                            {tLib("firstVolume")}
                          </span>
                          <span className="rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white/90 backdrop-blur-sm">
                            {tLib("volumeCount", { count })}
                          </span>
                        </div>
                      </div>

                      <p className="mt-2 line-clamp-2 text-xs font-bold leading-snug text-foreground group-hover:text-dbz-orange">
                        {label}
                      </p>
                      {releaseDate && (
                        <p className="mt-0.5 text-[11px] text-white/55">{releaseDate}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <>
          {/* Accès rapide aux chapitres lors d'une recherche en vue Tomes */}
          {quickChapters.length > 0 && (
            <div className="rounded-xl border border-dbz-orange/30 bg-dbz-orange/[0.05] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-dbz-orange">
                  {tLib("matchingChapters", { count: filteredChapters.length })}
                </span>
                {filteredChapters.length > quickChapters.length && (
                  <button
                    type="button"
                    onClick={() => update({ view: "chapters" })}
                    className="text-xs font-semibold text-dbz-orange hover:underline"
                  >
                    {tLib("allChapters")}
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
                    <span className="font-bold text-dbz-orange">
                      {tLib("chapterShort", { number: ch.chapter_number })}
                    </span>
                    <span className="max-w-44 truncate">{ch.title ?? libelleSerie(ch.series)}</span>
                    {estChapitreCouleur(ch) && (
                      <span className="rounded bg-fuchsia-500/90 px-1 text-[9px] font-black text-white">
                        {tLib("colorBadge")}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Barre résultats + pagination + bouton retour aux éditions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="text-xs sm:text-sm tabular-nums text-[var(--muted-foreground)]"
                aria-live="polite"
              >
                {ui("results", { start: current.start, end: current.end, total: current.total })}
              </span>
              <button
                type="button"
                onClick={() => {
                  setColorFilter("all");
                  setLangFilter("all");
                  update({ collection: "all", query: "", availability: "all", view: "volumes" });
                }}
                className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white/80 hover:border-dbz-orange hover:text-white"
              >
                {tLib("backToEditions")}
              </button>
            </div>
            {pagination}
          </div>

          {selected === COLOR_COLLECTION && (
            <p className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/[0.06] p-3 text-sm text-white/80">
              {t("mangaCatalog.colorPanelDescription")}{" "}
              {colorChapterCount > 0 ? ui("chapters") + ` · ${colorChapterCount}` : ""}
            </p>
          )}

          {current.total === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center">
              <p>{ui("empty")}</p>
              <button
                type="button"
                className={`${CONTROL} mt-3`}
                onClick={() => {
                  setColorFilter("all");
                  setLangFilter("all");
                  update({ collection: "all", query: "", availability: "all", view: "volumes" });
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
        </>
      )}

      {/* Fenêtre modale des tomes d'une édition (lorsqu'on clique sur un Tome 1) */}
      {isShelfMode && selected !== "all" && modalVolumes.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={collectionLabel(selected)}
          data-collection-modal={selected}
          className="fixed inset-0 z-[75] flex items-end justify-center bg-black/80 p-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center sm:p-6"
          onClick={(event) => {
            if (event.target === event.currentTarget) update({ collection: "all" });
          }}
        >
          <div className="relative flex max-h-[90dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 bg-zinc-900/80 px-5 py-4">
              <div>
                <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                  {collectionLabel(selected)}
                </h2>
                <p className="mt-0.5 text-xs text-white/65">
                  {tLib("availableVolumes", { count: modalVolumes.length })}
                </p>
              </div>
              <button
                type="button"
                aria-label={tLib("closeDialog")}
                onClick={() => update({ collection: "all" })}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-lg font-bold text-white/80 hover:border-dbz-orange hover:text-white"
              >
                ×
              </button>
            </div>

            <div className="overflow-y-auto p-5 space-y-5">
              {modalReleaseInfo && (
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-xs sm:grid-cols-3">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">
                      {tLib("prepublication")}
                    </span>
                    <span className="mt-0.5 block text-white/90">
                      {modalReleaseInfo.magazineScanDates}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">
                      {tLib("volumeRelease", { publisher: modalReleaseInfo.publisher })}
                    </span>
                    <span className="mt-0.5 block text-white/90">
                      {modalReleaseInfo.volumeEditionDates}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">
                      {tLib("formatColorization")}
                    </span>
                    <span className="mt-0.5 block text-white/90">
                      {modalReleaseInfo.colorSummary}
                    </span>
                  </div>
                </div>
              )}

              {modalPage.pages > 1 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs tabular-nums text-white/65">
                    {ui("page", { page: modalPage.page, pages: modalPage.pages })}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={`${CONTROL} disabled:opacity-40`}
                      disabled={modalPage.page <= 1}
                      onClick={() => update({ page: modalPage.page - 1 })}
                    >
                      {ui("previous")}
                    </button>
                    <button
                      type="button"
                      className={`${CONTROL} disabled:opacity-40`}
                      disabled={modalPage.page >= modalPage.pages}
                      onClick={() => update({ page: modalPage.page + 1 })}
                    >
                      {ui("next")}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
                {modalPage.items.map((volume, index) => (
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
                    priority={index < 14}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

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
