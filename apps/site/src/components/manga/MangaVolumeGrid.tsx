// SPDX-License-Identifier: Apache-2.0
"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { BookOpen, CheckCircle2, Layers, MessageSquareQuote, Palette, X } from "lucide-react";
import { mangaLibraryImageUrl } from "@/lib/manga-library-image";
import { isLandscapeJacketCover, mangaCoverVariantUrl } from "@/lib/manga-cover-variant";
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
import { MangaDialogueSearch } from "@/components/manga/MangaDialogueSearch";
import {
  MANGA_SHELF_GROUPS,
  SERIES_RELEASE_DATES,
  formatVolumeReleaseDate,
} from "@/lib/manga-release-dates";
import { sagaAccentForVolume, sagasForMangaCollection } from "@/lib/manga-sagas";
import { DragonBall } from "@aphrody/shenron-ui/toriyama";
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
  "min-h-9 rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange";

function MangaChapterCard({
  chapter,
  isRead = false,
}: {
  chapter: LibraryChapter;
  isRead?: boolean;
}) {
  const t = useTranslations("mangaUi");
  const tLib = useTranslations("mangaCatalog.library");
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
      className={`group relative block min-w-0 overflow-hidden rounded-xl border bg-dbz-bg transition duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
        isRead
          ? "border-emerald-400/50"
          : isColor
            ? "border-fuchsia-400/35 hover:border-fuchsia-400/80"
            : "border-white/15 hover:border-dbz-orange/75"
      }`}
    >
      <div className="relative aspect-[2/3] overflow-hidden bg-background">
        {image ? (
          <Image
            unoptimized
            src={mangaLibraryImageUrl(image)}
            alt={title}
            fill
            sizes="(max-width: 640px) 45vw, 14vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <span className="grid h-full place-items-center font-display text-2xl text-[var(--muted-foreground)]">
            {chapter.chapter_number}
          </span>
        )}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/95 via-black/70 to-transparent"
        />
        <span
          className={`absolute top-1.5 left-1.5 rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
            isColor
              ? "bg-fuchsia-500/95 text-white"
              : isMixte
                ? "bg-amber-400/95 text-black"
                : "border border-white/20 bg-zinc-900/90 text-white/95"
          }`}
        >
          {isColor ? t("color") : isMixte ? tBadge("mixed") : tBadge("blackWhite")}
        </span>
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
          {isRead && (
            <span className="rounded bg-emerald-500/95 px-1 py-0.5 text-[9px] font-black uppercase text-black">
              {tLib("readBadge")}
            </span>
          )}
          <span
            className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
              lang === "JP" ? "bg-red-600/95 text-white" : "bg-sky-500/95 text-white"
            }`}
          >
            {lang}
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 p-2">
          <p className="text-[10px] font-bold text-dbz-orange">
            {t("chapter", { number: chapter.chapter_number })}
          </p>
          <p className="line-clamp-2 text-[11px] font-semibold leading-tight text-white group-hover:text-dbz-yellow">
            {title}
          </p>
          {chapter.reader_extent?.kind === "preview" && (
            <div className="mt-1">
              <MangaPreviewBadge count={chapter.pageCount ?? chapter.pages?.length ?? 0} />
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

/**
 * Dragon Ball FR Manga Library:
 * - Unified DBFR command bar (Volumes | Chapters | Quotes tabs, search, color/language/readable filters, rank pill)
 * - Full-width inline collection panel with canonical Saga filter pills, volume frieze, and reading progress
 * - 7-per-row condensed overlay shelves with edge-resized covers and Kanzenban front-cover framing
 */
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
  const [quotesOpen, setQuotesOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [activeSaga, setActiveSaga] = useState<string>("all");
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

  const readChapterSet = useMemo(() => new Set(readIds), [readIds]);
  const readVolumeIds = useMemo(() => {
    const out = new Set<number>();
    for (const ch of readableChapters) {
      if (ch.volume_id != null && readChapterSet.has(ch.id)) {
        out.add(ch.volume_id);
      }
    }
    return out;
  }, [readableChapters, readChapterSet]);

  const results = useRef<HTMLDivElement>(null);
  const collectionPanelRef = useRef<HTMLDivElement>(null);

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
      cards: Array<{
        series: string;
        label: string;
        firstVolume: Volume;
        count: number;
        readCount: number;
      }>;
    }> = [];

    for (const group of MANGA_SHELF_GROUPS) {
      const cards: Array<{
        series: string;
        label: string;
        firstVolume: Volume;
        count: number;
        readCount: number;
      }> = [];
      for (const seriesId of group.series) {
        assigned.add(seriesId);
        const list = getSeriesVolumes(seriesId);
        if (list.length === 0) continue;
        const firstVolume = list.find((v) => v.volumeNumber === 1) ?? list[0]!;
        const readCount = list.filter((v) => readVolumeIds.has(v.id)).length;
        cards.push({
          series: seriesId,
          label: collectionLabel(seriesId),
          firstVolume,
          count: list.length,
          readCount,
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

    const extraCards: Array<{
      series: string;
      label: string;
      firstVolume: Volume;
      count: number;
      readCount: number;
    }> = [];
    for (const seriesId of collections) {
      if (seriesId === "DBFC" || assigned.has(seriesId)) continue;
      const list = getSeriesVolumes(seriesId);
      if (list.length === 0) continue;
      const firstVolume = list.find((v) => v.volumeNumber === 1) ?? list[0]!;
      const readCount = list.filter((v) => readVolumeIds.has(v.id)).length;
      extraCards.push({
        series: seriesId,
        label: collectionLabel(seriesId),
        firstVolume,
        count: list.length,
        readCount,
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
  }, [volumes, colorVolumes, collections, readVolumeIds, tLib]);

  const isShelfMode =
    !quotesOpen &&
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

  const collectionSagas = useMemo(
    () => (selected === "all" ? [] : sagasForMangaCollection(selected)),
    [selected],
  );
  const effectiveSaga = collectionSagas.some((s) => s.id === activeSaga) ? activeSaga : "all";
  const sagaFilteredModalVolumes = useMemo(() => {
    if (effectiveSaga === "all") return modalVolumes;
    const saga = collectionSagas.find((s) => s.id === effectiveSaga);
    if (!saga) return modalVolumes;
    return modalVolumes.filter((v) => v.volumeNumber >= saga.start && v.volumeNumber <= saga.end);
  }, [modalVolumes, collectionSagas, effectiveSaga]);

  const modalPage = mangaLibraryPage(sagaFilteredModalVolumes, page);
  const modalReleaseInfo = selected !== "all" ? (SERIES_RELEASE_DATES[selected] ?? null) : null;
  const modalReadCount = useMemo(
    () => modalVolumes.filter((v) => readVolumeIds.has(v.id)).length,
    [modalVolumes, readVolumeIds],
  );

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
    if ("collection" in next && next.collection !== selected) {
      setActiveSaga("all");
    }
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

  const selectShelfCollection = (series: string) => {
    setQuotesOpen(false);
    setActiveSaga("all");
    const nextSeries = selected === series ? "all" : series;
    update({ collection: nextSeries });
    if (nextSeries !== "all") {
      requestAnimationFrame(() => {
        collectionPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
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
      className="shenron-manga-library @container min-w-0 space-y-5"
      aria-label={ui("title")}
    >
      {/* Unified DBFR Command Bar: Tomes | Chapitres | Répliques + Search + Filters + Rank */}
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-dbz-card/85 p-3 shadow-lg shadow-black/30 backdrop-blur-md">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-dbz-orange/80 via-dbz-yellow/50 to-transparent"
        />

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Tabs: Tomes | Chapitres | Répliques */}
          <div className="inline-flex rounded-xl border border-white/10 bg-black/50 p-0.5">
            <button
              type="button"
              aria-pressed={!quotesOpen && view === "volumes"}
              onClick={() => {
                setQuotesOpen(false);
                update({ view: "volumes" });
              }}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                !quotesOpen && view === "volumes"
                  ? "bg-dbz-orange text-black"
                  : "text-white/75 hover:text-white"
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden />
              <span>{ui("volumes")}</span>
            </button>
            <button
              type="button"
              aria-pressed={!quotesOpen && view === "chapters"}
              onClick={() => {
                setQuotesOpen(false);
                update({ view: "chapters" });
              }}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                !quotesOpen && view === "chapters"
                  ? "bg-dbz-orange text-black"
                  : "text-white/75 hover:text-white"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden />
              <span>{ui("chapters")}</span>
            </button>
            <button
              type="button"
              aria-pressed={quotesOpen}
              onClick={() => setQuotesOpen((v) => !v)}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                quotesOpen ? "bg-dbz-orange text-black" : "text-white/75 hover:text-white"
              }`}
            >
              <MessageSquareQuote className="h-3.5 w-3.5" aria-hidden />
              <span>{tLib("quotesTab")}</span>
            </button>
          </div>

          {!quotesOpen && (
            <>
              <input
                id="manga-search"
                name="q"
                type="search"
                aria-label={ui("search")}
                value={query}
                placeholder={tLib("searchPlaceholder")}
                onChange={(event) => update({ query: event.target.value })}
                className={`${CONTROL} min-w-[180px] flex-1`}
              />

              <select
                id="manga-color-filter"
                name="color"
                aria-label={tLib("colorFilterLabel")}
                value={colorFilter}
                onChange={(e) => setColorFilter(e.target.value as "all" | "color" | "nb")}
                className={CONTROL}
              >
                <option value="all">{tLib("colorAll")}</option>
                <option value="color">{tLib("colorOnly")}</option>
                <option value="nb">{tLib("colorNone")}</option>
              </select>

              <select
                id="manga-lang-filter"
                name="lang"
                aria-label={tLib("languageFilterLabel")}
                value={langFilter}
                onChange={(e) => setLangFilter(e.target.value as "all" | "fr" | "ja")}
                className={CONTROL}
              >
                <option value="all">{tLib("languageAll")}</option>
                <option value="fr">{tLib("languageFr")}</option>
                <option value="ja">{tLib("languageJa")}</option>
              </select>

              <button
                type="button"
                aria-pressed={availability === "available"}
                onClick={() =>
                  update({
                    availability: availability === "available" ? "all" : "available",
                  })
                }
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                  availability === "available"
                    ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200"
                    : "border-white/15 bg-black/45 text-white/75 hover:border-white/30 hover:text-white"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                <span>{tLib("readableOnly")}</span>
              </button>
            </>
          )}

          {/* Compact Warrior Rank / Reading Progress toggle pill */}
          <button
            type="button"
            aria-expanded={progressOpen}
            onClick={() => setProgressOpen((v) => !v)}
            className={`ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
              progressOpen
                ? "border-dbz-yellow/70 bg-dbz-yellow/15 text-dbz-yellow"
                : "border-white/15 bg-black/40 text-white/80 hover:border-dbz-orange/60"
            }`}
          >
            <Etoile decorative taille={14} className="text-dbz-yellow" />
            <span className="tabular-nums">{readIds.length}</span>
            <span className="hidden sm:inline text-white/55">·</span>
            <span className="hidden sm:inline">{ui(`ranks.${rank}`)}</span>
          </button>
        </div>

        {/* Collapsible Warrior Rank & Achievements drawer */}
        {progressOpen && (
          <div className="mt-3 border-t border-white/10 pt-3">
            <p className="text-xs text-white/70">
              {ui("readCount", { count: readIds.length })} ·{" "}
              {ui("rank", { title: ui(`ranks.${rank}`) })}
            </p>
            <ul className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {ACHIEVEMENTS.map((achievement) => {
                const unlocked = readIds.length >= achievement.required;
                return (
                  <li
                    key={achievement.id}
                    className={`rounded-lg border p-2.5 text-xs ${
                      unlocked
                        ? "border-dbz-orange/50 bg-dbz-orange/10"
                        : "border-white/10 bg-black/35"
                    }`}
                  >
                    <p className="font-semibold text-white">{ui(`ranks.${achievement.id}`)}</p>
                    <p className="mt-0.5 text-[11px] tabular-nums text-white/60">
                      {unlocked
                        ? ui("unlocked")
                        : `${readIds.length}/${achievement.required}`}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Quotes Search Mode (inline right below the command bar) */}
      {quotesOpen ? (
        <div className="rounded-2xl border border-white/10 bg-dbz-card/70 px-4 py-1">
          <MangaDialogueSearch />
        </div>
      ) : isShelfMode ? (
        <div className="space-y-6" data-manga-shelf>
          {/* Full-width Inline Collection Showcase (replaces cramped modal; preserves data-collection-modal contract) */}
          {selected !== "all" && modalVolumes.length > 0 && (
            <div
              ref={collectionPanelRef}
              data-collection-modal={selected}
              className="relative overflow-hidden rounded-2xl border border-dbz-orange/40 bg-gradient-to-br from-[#1f1307]/95 via-dbz-card/95 to-[#100d17]/95 p-4 shadow-xl shadow-black/40 sm:p-5 space-y-4"
            >
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-dbz-orange via-dbz-yellow to-transparent"
              />

              {/* Collection Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <DragonBall etoiles={4} taille={24} decorative className="mt-0.5 shrink-0" />
                  <div>
                    <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                      {collectionLabel(selected)}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/65">
                      <span>{tLib("availableVolumes", { count: modalVolumes.length })}</span>
                      {modalReadCount > 0 && (
                        <>
                          <span aria-hidden>·</span>
                          <span className="font-semibold text-emerald-300 tabular-nums">
                            {tLib("editionProgress", {
                              read: modalReadCount,
                              total: modalVolumes.length,
                            })}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* 1-click B&W <-> Full Color switcher for Dragon Ball */}
                  {selected === "DB" && colorVolumes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => update({ collection: COLOR_COLLECTION })}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-fuchsia-400/50 bg-fuchsia-500/15 px-3 text-xs font-bold text-fuchsia-200 transition-colors hover:bg-fuchsia-500 hover:text-white"
                    >
                      <Palette className="h-3.5 w-3.5" aria-hidden />
                      <span>{tLib("switchToColor")}</span>
                    </button>
                  )}
                  {selected === COLOR_COLLECTION && (
                    <button
                      type="button"
                      onClick={() => update({ collection: "DB" })}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white transition-colors hover:border-dbz-orange hover:text-dbz-orange"
                    >
                      <Palette className="h-3.5 w-3.5" aria-hidden />
                      <span>{tLib("switchToNb")}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={tLib("closeDialog")}
                    onClick={() => update({ collection: "all" })}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-orange hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                    <span>{tLib("backToEditions")}</span>
                  </button>
                </div>
              </div>

              {/* Collection reading progress bar */}
              {modalReadCount > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-dbz-orange to-emerald-400 transition-all duration-300"
                    style={{
                      width: `${Math.round((modalReadCount / modalVolumes.length) * 100)}%`,
                    }}
                  />
                </div>
              )}

              {/* Compact Editorial Release Info */}
              {modalReleaseInfo && (
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-black/35 p-3 text-xs sm:grid-cols-3">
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

              {/* Canonical Saga / Arc Filter Pills */}
              {collectionSagas.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={effectiveSaga === "all"}
                    onClick={() => setActiveSaga("all")}
                    className={`min-h-8 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                      effectiveSaga === "all"
                        ? "border-dbz-orange bg-dbz-orange text-black"
                        : "border-white/15 bg-black/40 text-white/75 hover:border-white/35 hover:text-white"
                    }`}
                  >
                    {tLib("allSagas")}
                  </button>
                  {collectionSagas.map((saga) => {
                    const isActive = effectiveSaga === saga.id;
                    return (
                      <button
                        key={saga.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setActiveSaga(isActive ? "all" : saga.id)}
                        className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                          isActive
                            ? "border-dbz-orange bg-dbz-orange/20 text-dbz-yellow"
                            : "border-white/10 bg-black/35 text-white/75 hover:border-white/30 hover:text-white"
                        }`}
                      >
                        <span
                          aria-hidden
                          className={`h-2 w-2 rounded-full ${saga.accentClass}`}
                        />
                        <span>{tLib(`sagas.${saga.id}` as "sagas.pilaf")}</span>
                        <span className="text-[10px] tabular-nums text-white/50">
                          {saga.start}–{saga.end}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Interactive Collector Frieze of all volumes color-coded by saga */}
              {modalPage.pages === 1 && modalVolumes.length >= 8 && effectiveSaga === "all" && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-dbz-yellow">{tLib("sagaStripTitle")}</span>
                    <span className="text-white/50">{tLib("sagaStripHint")}</span>
                  </div>
                  <div className="flex gap-1 overflow-x-auto rounded-xl border border-white/10 bg-black/45 p-1.5 [scrollbar-width:thin]">
                    {modalVolumes.map((vol) => {
                      const coverSrc = vol.cover ? mangaCoverVariantUrl(vol.cover, 160) : null;
                      const accent = sagaAccentForVolume(selected, vol.volumeNumber);
                      const isLandscape = isLandscapeJacketCover(vol.series, vol.cover);
                      return (
                        <Link
                          key={`frieze-${vol.id}`}
                          href={`/wiki/manga/volume/${vol.id}${selected === COLOR_COLLECTION ? "?edition=couleur" : ""}`}
                          title={vol.title ?? tLib("volumeShort", { number: vol.volumeNumber })}
                          className="group relative w-10 shrink-0 overflow-hidden rounded border border-white/10 bg-zinc-900 transition-transform duration-150 hover:z-10 hover:-translate-y-1 hover:scale-110 hover:border-dbz-orange sm:w-11"
                        >
                          <div className="relative aspect-[2/3] w-full">
                            {coverSrc ? (
                              <img
                                src={coverSrc}
                                alt={tLib("volumeShort", { number: vol.volumeNumber })}
                                loading="lazy"
                                decoding="async"
                                className={`h-full w-full object-cover ${
                                  isLandscape ? "object-left" : "object-center"
                                }`}
                              />
                            ) : (
                              <span className="grid h-full place-items-center text-[10px] font-bold text-white/60">
                                {vol.volumeNumber}
                              </span>
                            )}
                            <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/80 text-center text-[9px] font-bold tabular-nums text-white">
                              {vol.volumeNumber}
                            </span>
                          </div>
                          {accent && <span aria-hidden className={`block h-1 w-full ${accent}`} />}
                        </Link>
                      );
                    })}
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

              <div className="grid grid-cols-2 gap-x-2.5 gap-y-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
                {modalPage.items.map((volume, index) => (
                  <VignetteTome
                    key={volume.id}
                    volume={volume}
                    href={`/wiki/manga/volume/${volume.id}${selected === COLOR_COLLECTION ? "?edition=couleur" : ""}`}
                    idx={index}
                    compact
                    couleur={selected === COLOR_COLLECTION}
                    hasColorVariant={volume.series === "DB" && colorIds.has(volume.id)}
                    isRead={readVolumeIds.has(volume.id)}
                    sagaAccentClass={sagaAccentForVolume(selected, volume.volumeNumber)}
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
          )}

          {/* Shelves: 7-per-row condensed overlay edition cards */}
          {shelfSections.map((section) => (
            <section key={section.id} className="space-y-2.5">
              <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-1.5">
                <div className="flex items-baseline gap-2.5">
                  <span className="inline-block h-4 w-1 rounded-full bg-dbz-orange" aria-hidden />
                  <h2 className="font-display text-base font-bold text-white sm:text-lg">
                    {section.title}
                  </h2>
                  <p className="hidden text-xs text-white/55 sm:inline">{section.subtitle}</p>
                </div>
              </header>

              <div className="grid grid-cols-2 gap-x-2.5 gap-y-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
                {section.cards.map(({ series, label, firstVolume, count, readCount }, idx) => {
                  const edition = EDITION_PAR_SERIE[firstVolume.series];
                  const isColorSeries =
                    series === COLOR_COLLECTION || edition?.colorisation === "couleur";
                  const isMixed = edition?.colorisation === "mixte";
                  const hasExtraColor = series === "DB" && colorIds.has(firstVolume.id);
                  const lang = edition?.langue === "ja" ? "JP" : "FR";
                  const releaseDate = formatVolumeReleaseDate(firstVolume.publishedAt, locale);
                  const coverSrc = firstVolume.cover?.trim()
                    ? mangaCoverVariantUrl(firstVolume.cover, 360)
                    : null;
                  const isLandscape = isLandscapeJacketCover(
                    firstVolume.series,
                    firstVolume.cover,
                  );
                  const isActive = selected === series;

                  return (
                    <button
                      key={series}
                      type="button"
                      data-collection={series}
                      aria-pressed={isActive}
                      onClick={() => selectShelfCollection(series)}
                      className="group flex min-w-0 flex-col rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      <div
                        className={`relative aspect-[2/3] w-full overflow-hidden rounded-xl border bg-card transition duration-200 group-hover:-translate-y-1 ${
                          isActive
                            ? "border-dbz-orange ring-2 ring-dbz-orange/60 shadow-[0_12px_30px_-8px_rgba(255,107,0,0.45)]"
                            : isColorSeries
                              ? "border-fuchsia-400/45 group-hover:border-fuchsia-400 group-hover:shadow-[0_12px_28px_-8px_rgba(217,70,239,0.4)]"
                              : "border-white/15 group-hover:border-dbz-orange/80 group-hover:shadow-[0_12px_28px_-8px_rgba(255,107,0,0.35)]"
                        }`}
                      >
                        {coverSrc && !brokenCovers[series] ? (
                          <Image
                            unoptimized
                            onError={() => setBrokenCovers((prev) => ({ ...prev, [series]: true }))}
                            src={coverSrc}
                            alt={tLib("firstVolumeAlt", { label })}
                            fill
                            sizes="(max-width: 640px) 45vw, 14vw"
                            priority={idx < 7}
                            className={`object-cover transition-transform duration-300 group-hover:scale-[1.04] ${
                              isLandscape ? "object-left" : "object-center"
                            } ${series === COLOR_COLLECTION ? "saturate-125 contrast-105" : ""}`}
                          />
                        ) : (
                          <div className="grid h-full place-items-center px-3 pt-8 pb-9 text-center text-xs font-bold leading-snug text-white/65">
                            {label}
                          </div>
                        )}

                        <div
                          aria-hidden
                          className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/65 via-black/20 to-transparent"
                        />
                        <div
                          aria-hidden
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/95 via-black/75 to-transparent"
                        />

                        <div className="absolute top-1.5 left-1.5 flex flex-wrap gap-1">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase shadow ${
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
                            <span className="rounded bg-fuchsia-500/90 px-1.5 py-0.5 text-[9px] font-black uppercase text-white shadow">
                              + {ui("color")}
                            </span>
                          )}
                        </div>

                        <span
                          className={`absolute top-1.5 right-1.5 rounded px-1.5 py-0.5 text-[9px] font-black uppercase shadow ${
                            lang === "JP" ? "bg-red-600/95 text-white" : "bg-sky-500/95 text-white"
                          }`}
                        >
                          {lang}
                        </span>

                        {/* Overlay metadata directly on the cover for ultra-condensed 7-per-row aesthetic */}
                        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-2">
                          <div className="flex items-center justify-between gap-1">
                            <span className="rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold text-dbz-orange backdrop-blur-sm">
                              {tLib("firstVolume")}
                            </span>
                            <span className="rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold tabular-nums text-dbz-yellow backdrop-blur-sm">
                              {tLib("volumeCount", { count })}
                            </span>
                          </div>
                          <p className="line-clamp-2 text-[11px] font-bold leading-tight text-white group-hover:text-dbz-yellow">
                            {label}
                          </p>
                          {releaseDate && (
                            <p className="truncate text-[9px] font-medium text-white/65">
                              {releaseDate}
                            </p>
                          )}
                          {readCount > 0 && (
                            <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/20">
                              <div
                                className="h-full rounded-full bg-emerald-400"
                                style={{ width: `${Math.round((readCount / count) * 100)}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <>
          {/* Quick matching chapters strip when searching in Volumes view */}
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

          {/* Results bar + pagination + Back to editions */}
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
              className="grid grid-cols-2 gap-x-2.5 gap-y-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7"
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
                      isRead={readVolumeIds.has(volume.id)}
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
                    <MangaChapterCard
                      key={chapter.id}
                      chapter={chapter}
                      isRead={readChapterSet.has(chapter.id)}
                    />
                  ))}
            </div>
          )}

          {current.pages > 1 && <div className="flex justify-end pt-2">{pagination}</div>}
        </>
      )}
    </section>
  );
}
