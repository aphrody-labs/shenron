"use client";
/* oxlint-disable jsx-a11y/prefer-tag-over-role, react/exhaustive-effect-dependencies, react/set-state-in-effect -- reviewed: legacy patterns, behavior preserved */

/**
 * Bibliothèque éditoriale & centre de recherche des databooks Dragon Ball.
 *
 * - Mise en page librairie : les collections de référence et les couvertures apparaissent
 *   dès le premier écran (bandeau compact, filtres avancés repliables).
 * - Recherche unifiée à double mode : catalogue (titres/auteurs) ou plein texte dans les planches.
 * - Cartes « couverture pure » : illustration dégagée avec tranche de livre, métadonnées dessous.
 * - Miniatures edge WebP (`?w=360`) + pagination à 24 ouvrages avec priorité sur la 1re rangée.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Calendar,
  ChevronDown,
  Quote,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { Pagination } from "@/components/kit/Pagination";
import {
  Bibliotheque,
  Livre,
  Micro,
  Palette,
  Tendance,
} from "@aphrody/shenron-ui/icones";
import { ViewTransition } from "@aphrody/shenron-ui/layout/ViewTransition";
import { DragonBall } from "@aphrody/shenron-ui/toriyama";
import { WikiImg } from "@/components/wiki/WikiImg";
import { databookVariantUrl } from "@/lib/databook-media";
import {
  DaizenshuuDragonFresco,
  extractChozenshuVolumeNumber,
  extractDaizenshuuVolumeNumber,
} from "./DaizenshuuDragonFresco";
import {
  DATABOOK_CATEGORIES,
  resolveDatabookCategory,
  type DatabookCategory,
} from "@/lib/databook-categories";
import { extraireSegments } from "@/lib/databooks-format";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
import { toMillis } from "@/lib/epoch";
import { TDate } from "@/components/T";
import {
  readAvailability,
  writeAvailability,
  type AvailabilityFilter,
} from "@/lib/availability-query";

export interface DatabookArchiveStats {
  works: string;
  plates: string;
  transcribedPct: string;
  translatedPct: string;
}

export interface DatabookItem {
  id: number;
  kind: string;
  /** Catégorie unifiée (Databook, Interview, Art Book, V-Jump…). Null → « Autre ». */
  category: string | null;
  title: string;
  titleJa: string | null;
  author: string | null;
  publishedAt: number | null;
  /** Chemin d'asset ou variante edge WebP, résolu via WikiImg / assetUrl. */
  cover: string | null;
  /** Nombre de pages réellement renseignées (image ou transcription). */
  pageCount: number;
  /** Une description éditoriale existe, même sans planche. */
  hasDescription: boolean;
  /** Extrait de description pour le filtrage et l'aperçu. */
  description?: string | null;
}

interface PlateSearchHit {
  databookId: number;
  title: string;
  category: string | null;
  cover: string | null;
  number: number;
  image: string | null;
  text: string;
  textFr?: string | null;
  publishedAt?: number | null;
}

interface PlateSearchState {
  loading: boolean;
  error: boolean;
  items: PlateSearchHit[];
  total: number;
  databookCount: number;
}

type ContentFilter = AvailabilityFilter;
type SortOrder = "featured" | "desc" | "asc" | "pages" | "title";
type SearchMode = "catalog" | "plates";

type FilterTab =
  | { key: "all"; label: string; mode: "all"; icon: null }
  | {
      key: DatabookCategory;
      label: string;
      mode: "category";
      icon: typeof Livre | typeof Micro | typeof Palette | typeof Bibliotheque | null;
    };

const CATEGORY_ICONS: Partial<
  Record<DatabookCategory, typeof Livre | typeof Micro | typeof Palette | typeof Bibliotheque>
> = {
  Databook: Livre,
  "Art Book": Palette,
  "Saikyō Jump": Bibliotheque,
};

const FILTER_TABS: FilterTab[] = [
  { key: "all", label: "Tout", mode: "all", icon: null },
  ...DATABOOK_CATEGORIES.filter((c) => c !== "Interview").map((c): FilterTab => ({
    key: c,
    label: c,
    mode: "category",
    icon: CATEGORY_ICONS[c] ?? null,
  })),
];

const ERA_PRESETS: Array<{ key: string; label?: string; sub: string; from: string; to: string }> = [
  { key: "all", sub: "1985–2026", from: "", to: "" },
  { key: "classic", label: "1985–1995", sub: "Manga & DBZ", from: "1985", to: "1995" },
  { key: "daizenshuu", label: "1996–2007", sub: "Daizenshuu & GT", from: "1996", to: "2007" },
  { key: "revival", label: "2008–2017", sub: "BoG & Super", from: "2008", to: "2017" },
  { key: "modern", label: "2018–2026", sub: "Broly & Daima", from: "2018", to: "2026" },
];

const QUOTE_SUGGESTIONS = ["Super Saiyan", "Ultra Instinct", "Namek", "Kamehameha", "鳥山明"];

type CollectionKey =
  | "daizenshuu"
  | "chozenshu"
  | "exciting"
  | "artbooks"
  | "vjump"
  | "pamphlets";

interface EditorialCollectionSpec {
  key: CollectionKey;
  labelKey:
    | "collectionDaizenshuu"
    | "collectionChozenshu"
    | "collectionExciting"
    | "collectionArtbooks"
    | "collectionVJump"
    | "collectionPamphlets";
  accentClass: string;
  match: (d: DatabookItem) => boolean;
}

const EDITORIAL_COLLECTIONS: readonly EditorialCollectionSpec[] = [
  {
    key: "daizenshuu",
    labelKey: "collectionDaizenshuu",
    accentClass: "border-dbz-orange/35 hover:border-dbz-orange/75",
    match: (d) => /\bdaizenshuu\b|大全集/i.test(`${d.title} ${d.titleJa ?? ""}`),
  },
  {
    key: "chozenshu",
    labelKey: "collectionChozenshu",
    accentClass: "border-dbz-yellow/35 hover:border-dbz-yellow/75",
    match: (d) => /\bch[oō]zensh[uū]\b|超全集/i.test(`${d.title} ${d.titleJa ?? ""}`),
  },
  {
    key: "exciting",
    labelKey: "collectionExciting",
    accentClass: "border-dbz-ki/35 hover:border-dbz-ki/75",
    match: (d) => /exciting\s+guide|超エキサイティング/i.test(`${d.title} ${d.titleJa ?? ""}`),
  },
  {
    key: "artbooks",
    labelKey: "collectionArtbooks",
    accentClass: "border-dbz-purple/35 hover:border-dbz-purple/75",
    match: (d) => matchesCategory(d, "Art Book"),
  },
  {
    key: "vjump",
    labelKey: "collectionVJump",
    accentClass: "border-dbz-red/35 hover:border-dbz-red/75",
    match: (d) => matchesCategory(d, "V-Jump"),
  },
  {
    key: "pamphlets",
    labelKey: "collectionPamphlets",
    accentClass: "border-dbz-green/35 hover:border-dbz-green/75",
    match: (d) => matchesCategory(d, "Pamphlet & Fair"),
  },
];

function matchesCategory(d: DatabookItem, cat: DatabookCategory): boolean {
  const resolved = resolveDatabookCategory(d.category);
  if (resolved === cat) return true;
  if (resolved !== "Autre") return false;
  const kind = (d.kind ?? "").toLowerCase();
  if (cat === "Interview" && kind === "interview") return true;
  if (cat === "Art Book" && (kind === "artbook" || kind === "art_book")) return true;
  if (cat === "Saikyō Jump" && (kind === "guidebook" || kind === "guide_book")) return true;
  return false;
}

function yearOfTimestamp(v: number | null | undefined): number | null {
  if (!v) return null;
  const ms = toMillis(v);
  const y = new Date(ms).getUTCFullYear();
  return Number.isFinite(y) ? y : null;
}

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parseYearBound(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d{4}$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n >= 1980 && n <= 2100 ? n : null;
}

function pickBestExcerptText(
  hit: PlateSearchHit,
  query: string,
): { text: string; lang: "fr" | "ja" } {
  const needle = query.trim().toLocaleLowerCase();
  const fr = hit.textFr?.trim() ?? "";
  const ja = hit.text?.trim() ?? "";
  if (fr && (!needle || fr.toLocaleLowerCase().includes(needle))) {
    return { text: fr, lang: "fr" };
  }
  if (ja) return { text: ja, lang: "ja" };
  return { text: fr, lang: "fr" };
}

function featuredScore(d: DatabookItem): number {
  let score = 0;
  if (d.cover) score += 1000;
  if (d.pageCount > 0) score += 500 + Math.min(d.pageCount, 240);
  const full = `${d.title} ${d.titleJa ?? ""}`;
  if (/\bdaizenshuu\b|大全集/i.test(full)) score += 650;
  else if (/\bch[oō]zensh[uū]\b|超全集/i.test(full)) score += 600;
  else if (/exciting\s+guide|超エキサイティング/i.test(full)) score += 580;
  else if (matchesCategory(d, "Art Book")) score += 520;
  else if (/\b(?:landmark|forever)\b/i.test(full)) score += 480;
  else if (matchesCategory(d, "Pamphlet & Fair")) score += 320;
  else if (matchesCategory(d, "Databook")) score += 280;
  else if (matchesCategory(d, "V-Jump")) score += 90;
  return score;
}

function CollectionThumb({ covers, alt }: { covers: readonly string[]; alt: string }) {
  const [idx, setIdx] = useState(0);
  const src = covers[idx] ?? null;
  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center text-white/25">
        <Livre className="h-4 w-4" aria-hidden />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      width={40}
      height={56}
      loading="eager"
      decoding="async"
      onError={() => setIdx((prev) => prev + 1)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
    />
  );
}

const pillBase =
  "inline-flex min-h-8 shrink-0 snap-start whitespace-nowrap items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors";
const pillActive = "border-dbz-orange bg-dbz-orange/15 text-white";
const pillIdle =
  "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25 hover:bg-white/[0.06] hover:text-white";

export function DatabookGrid({
  items,
  access,
  stats,
}: {
  items: DatabookItem[];
  /** Instantané de la configuration de lancement, résolu côté serveur. */
  access?: AccessSnapshot | null;
  /** Compteurs compacts du corpus fusionnés dans l'en-tête. */
  stats?: DatabookArchiveStats | null;
}) {
  const text = useTranslations("wikiMediaCatalogue");
  const t = useTranslations("wiki.databooks.grid");
  const [filter, setFilter] = useState<string>("all");
  const [collection, setCollection] = useState<CollectionKey | null>(null);
  const [searchMode, setSearchMode] = useState<SearchMode>("catalog");
  const [q, setQ] = useState("");
  const [plateQuery, setPlateQuery] = useState("");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [order, setOrder] = useState<SortOrder>("featured");
  const [contentFilter, setContentFilter] = useState<ContentFilter>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [plateState, setPlateState] = useState<PlateSearchState>({
    loading: false,
    error: false,
    items: [],
    total: 0,
    databookCount: 0,
  });

  useEffect(() => {
    try {
      setContentFilter(readAvailability(window.location.search));
    } catch {
      // URL indisponible : l'état par défaut reste « Tout ».
    }
  }, []);

  const changeContentFilter = (value: ContentFilter) => {
    setContentFilter(value);
    try {
      const url = new URL(window.location.href);
      writeAvailability(url, value);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // L'état local reste utilisable dans un environnement sans historique.
    }
  };

  const fromBound = parseYearBound(yearFrom);
  const toBound = parseYearBound(yearTo);

  // Recherche plein texte dans les planches (transcriptions + traductions FR)
  useEffect(() => {
    const trimmed = plateQuery.trim();
    if (trimmed.length < 2) {
      setPlateState({ loading: false, error: false, items: [], total: 0, databookCount: 0 });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setPlateState((prev) => ({ ...prev, loading: true, error: false }));
      try {
        const params = new URLSearchParams({ q: trimmed, limit: "40" });
        if (fromBound !== null) params.set("from", String(fromBound));
        if (toBound !== null) params.set("to", String(toBound));
        if (filter !== "all") params.set("category", filter);

        const res = await fetch(`/api/databooks/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          items?: PlateSearchHit[];
          total?: number;
          databookCount?: number;
        };
        setPlateState({
          loading: false,
          error: false,
          items: data.items ?? [],
          total: data.total ?? 0,
          databookCount: data.databookCount ?? 0,
        });
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setPlateState({
          loading: false,
          error: true,
          items: [],
          total: 0,
          databookCount: 0,
        });
      }
    }, 320);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [plateQuery, fromBound, toBound, filter]);

  const activeTab = FILTER_TABS.find((tab) => tab.key === filter) ?? FILTER_TABS[0]!;
  const activeCollectionSpec = collection
    ? EDITORIAL_COLLECTIONS.find((c) => c.key === collection) ?? null
    : null;

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: items.length };
    for (const tab of FILTER_TABS) {
      if (tab.mode === "category") {
        counts[tab.key] = items.filter((d) => matchesCategory(d, tab.key)).length;
      }
    }
    return counts;
  }, [items]);

  const collectionShelves = useMemo(() => {
    return EDITORIAL_COLLECTIONS.map((spec) => {
      const matched = items.filter(spec.match);
      const previews = matched
        .filter((d): d is DatabookItem & { cover: string } => Boolean(d.cover))
        .toSorted((a, b) => b.pageCount - a.pageCount || (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
        .slice(0, 6)
        .map((d) => d.cover);
      return { spec, count: matched.length, previews };
    }).filter((entry) => entry.count > 0);
  }, [items]);

  const filtered = useMemo(() => {
    const needle = norm(q);
    return items
      .filter((d) => {
        const hasContent = d.pageCount > 0 || d.hasDescription;
        if (contentFilter === "available" && !hasContent) return false;
        if (contentFilter === "incomplete" && hasContent) return false;
        if (activeCollectionSpec && !activeCollectionSpec.match(d)) return false;
        if (activeTab.mode !== "all" && !matchesCategory(d, activeTab.key as DatabookCategory)) {
          return false;
        }
        if (fromBound !== null || toBound !== null) {
          const y = yearOfTimestamp(d.publishedAt);
          if (y === null) return false;
          if (fromBound !== null && y < fromBound) return false;
          if (toBound !== null && y > toBound) return false;
        }
        return true;
      })
      .filter((d) => {
        if (!needle) return true;
        const hay = norm(
          `${d.title} ${d.titleJa ?? ""} ${d.author ?? ""} ${d.description ?? ""} ${resolveDatabookCategory(d.category)}`,
        );
        return hay.includes(needle);
      })
      .slice()
      .toSorted((a, b) => {
        if (order === "featured") {
          if (collection === "chozenshu") {
            const na = extractChozenshuVolumeNumber(a) ?? 99;
            const nb = extractChozenshuVolumeNumber(b) ?? 99;
            if (na !== nb) return na - nb;
          }
          if (collection === "daizenshuu") {
            const na = extractDaizenshuuVolumeNumber(a) ?? 99;
            const nb = extractDaizenshuuVolumeNumber(b) ?? 99;
            if (na !== nb) return na - nb;
          }
          const diff = featuredScore(b) - featuredScore(a);
          if (diff !== 0) return diff;
          return (b.publishedAt ?? 0) - (a.publishedAt ?? 0);
        }
        if (order === "pages") {
          return b.pageCount - a.pageCount || (b.publishedAt ?? 0) - (a.publishedAt ?? 0);
        }
        if (order === "title") {
          return a.title.localeCompare(b.title, "fr");
        }
        const av = a.publishedAt ?? 0;
        const bv = b.publishedAt ?? 0;
        return order === "desc" ? bv - av : av - bv;
      });
  }, [items, activeTab, activeCollectionSpec, collection, contentFilter, q, order, fromBound, toBound]);

  const PAR_PAGE = 35;
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [filter, contentFilter, q, order, yearFrom, yearTo]);
  useEffect(() => setPage(1), [collection]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAR_PAGE));
  const pageSure = Math.min(page, pages);
  const visibles = useMemo(
    () => filtered.slice((pageSure - 1) * PAR_PAGE, pageSure * PAR_PAGE),
    [filtered, pageSure],
  );

  const advancedFilterCount =
    (contentFilter !== "all" ? 1 : 0) +
    (yearFrom.trim() || yearTo.trim() ? 1 : 0);

  const hasActiveFilters =
    filter !== "all" ||
    collection !== null ||
    contentFilter !== "all" ||
    q.trim().length > 0 ||
    plateQuery.trim().length > 0 ||
    yearFrom.trim().length > 0 ||
    yearTo.trim().length > 0;

  const resetAll = () => {
    setFilter("all");
    setCollection(null);
    setQ("");
    setPlateQuery("");
    setYearFrom("");
    setYearTo("");
    setOrder("featured");
    changeContentFilter("all");
  };

  const activeEraKey =
    ERA_PRESETS.find((e) => e.from === yearFrom.trim() && e.to === yearTo.trim())?.key ?? "custom";

  const showPlateResults = plateQuery.trim().length >= 2;
  const activeQuery = searchMode === "catalog" ? q : plateQuery;

  return (
    <div className="space-y-3">
      {/* En-tête éditorial Dragon Ball FR condensé (garde 2 rangées de couvertures dès le 1er écran) */}
      <section
        aria-label={t("searchSectionLabel")}
        className="relative overflow-hidden rounded-2xl border border-dbz-orange/30 bg-gradient-to-br from-[#251506]/90 via-dbz-card/95 to-[#160f1a]/95 p-2.5 shadow-lg shadow-black/30 sm:p-3.5"
      >
        <div aria-hidden className="halftone pointer-events-none absolute inset-0 opacity-[0.07]" />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-12 h-36 w-36 rounded-full bg-dbz-orange/15 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-dbz-orange via-dbz-yellow/70 to-transparent"
        />

        <div className="relative z-10 space-y-2">
          {/* Ligne 1 : Emblème Dragon Ball + Titre + statistiques compactes + lien Interviews */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <DragonBall etoiles={4} taille={18} decorative />
              <h1 className="font-title text-lg tracking-tight text-white sm:text-xl">
                {t("title")}
              </h1>
              <span className="text-[11px] font-medium text-white/60 tabular-nums">
                {t("worksCount", { count: stats ? stats.works : items.length })}
                {stats ? ` · ${t("platesCount", { count: stats.plates })}` : ""}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {stats && (
                <span className="hidden rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 font-semibold tabular-nums text-emerald-300 sm:inline-flex">
                  {t("translatedPct", { percent: stats.translatedPct })}
                </span>
              )}
              <ClientGatedWrap
                access={access}
                href="/wiki/interviews"
                className="inline-flex min-h-7 items-center rounded-full border border-dbz-orange/40 bg-dbz-orange/10 px-2.5 py-0.5 font-semibold text-dbz-orange transition-colors hover:bg-dbz-orange/20"
              >
                {t("interviewsLink")}
              </ClientGatedWrap>
            </div>
          </div>

          {/* Ligne 2 : Barre de recherche unique (toggle Ouvrages / Citations) + Tri + Filtres */}
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <div
                className="inline-flex shrink-0 rounded-xl border border-white/10 bg-black/45 p-0.5"
                role="group"
                aria-label={t("searchSectionLabel")}
              >
                <button
                  type="button"
                  onClick={() => setSearchMode("catalog")}
                  aria-pressed={searchMode === "catalog"}
                  className={`inline-flex min-h-9 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    searchMode === "catalog"
                      ? "bg-dbz-orange text-black"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  <Search className="h-3.5 w-3.5" aria-hidden />
                  {t("modeCatalog")}
                </button>
                <button
                  type="button"
                  onClick={() => setSearchMode("plates")}
                  aria-pressed={searchMode === "plates"}
                  className={`inline-flex min-h-9 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    searchMode === "plates"
                      ? "bg-dbz-yellow text-black"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  <Quote className="h-3.5 w-3.5" aria-hidden />
                  {t("modePlates")}
                </button>
              </div>

              <div className="relative flex-1">
                {searchMode === "catalog" ? (
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                ) : (
                  <Sparkles className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dbz-yellow/80" />
                )}
                <label className="sr-only" htmlFor="databook-unified-search">
                  {searchMode === "catalog" ? t("catalogSearchLabel") : t("plateSearchLabel")}
                </label>
                <input
                  id="databook-unified-search"
                  type="search"
                  enterKeyHint="search"
                  className={`min-h-10 w-full rounded-xl border bg-black/50 py-2 pl-10 pr-9 text-sm text-white placeholder:text-white/40 transition-colors focus:bg-black/70 focus:outline-none ${
                    searchMode === "plates"
                      ? "border-dbz-yellow/35 focus:border-dbz-yellow"
                      : "border-white/15 focus:border-dbz-orange"
                  }`}
                  placeholder={
                    searchMode === "catalog" ? text("searchBooks") : t("plateSearchPlaceholder")
                  }
                  value={activeQuery}
                  onChange={(e) => {
                    if (searchMode === "catalog") setQ(e.target.value);
                    else setPlateQuery(e.target.value);
                  }}
                />
                {activeQuery && (
                  <button
                    type="button"
                    onClick={() => (searchMode === "catalog" ? setQ("") : setPlateQuery(""))}
                    aria-label={
                      searchMode === "catalog" ? t("clearBookSearch") : t("clearPlateSearch")
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/45 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  changeContentFilter(contentFilter === "available" ? "all" : "available")
                }
                aria-pressed={contentFilter === "available"}
                className={`inline-flex min-h-10 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                  contentFilter === "available"
                    ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-200"
                    : "border-white/12 bg-black/45 text-white/75 hover:border-white/25 hover:text-white"
                }`}
              >
                <Livre className="h-3.5 w-3.5 text-emerald-400" aria-hidden />
                <span>{t("readableOnly")}</span>
              </button>

              <div className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-black/45 px-3">
                <Tendance size={14} className="shrink-0 text-dbz-orange" />
                <label className="sr-only" htmlFor="databook-sort">
                  {t("sortLabel")}
                </label>
                <select
                  id="databook-sort"
                  value={order}
                  onChange={(e) => setOrder(e.target.value as SortOrder)}
                  className="bg-transparent text-xs font-semibold text-white focus:outline-none"
                >
                  <option value="featured" className="bg-zinc-900">
                    {t("sortFeatured")}
                  </option>
                  <option value="desc" className="bg-zinc-900">
                    {t("sortNewest")}
                  </option>
                  <option value="pages" className="bg-zinc-900">
                    {t("sortPlates")}
                  </option>
                  <option value="asc" className="bg-zinc-900">
                    {t("sortOldest")}
                  </option>
                  <option value="title" className="bg-zinc-900">
                    {t("sortTitle")}
                  </option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                aria-expanded={filtersOpen}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                  filtersOpen || advancedFilterCount > 0
                    ? "border-dbz-orange/70 bg-dbz-orange/15 text-white"
                    : "border-white/12 bg-black/45 text-white/75 hover:border-white/25 hover:text-white"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-dbz-orange" aria-hidden />
                <span>{t("filtersToggle")}</span>
                {advancedFilterCount > 0 && (
                  <span className="rounded-full bg-dbz-orange px-1.5 py-0.5 text-[10px] font-bold text-black tabular-nums">
                    {advancedFilterCount}
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${filtersOpen ? "rotate-180" : ""}`}
                  aria-hidden
                />
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-white/12 bg-white/[0.04] px-2.5 text-xs font-semibold text-white/75 transition-colors hover:border-dbz-orange/50 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t("reset")}</span>
                </button>
              )}

              <p
                aria-live="polite"
                className="ml-auto rounded-xl border border-dbz-orange/25 bg-dbz-orange/10 px-2.5 py-2 text-[11px] font-bold tabular-nums text-dbz-orange lg:ml-0"
              >
                {filtered.length} / {items.length}
              </p>
            </div>
          </div>

          {/* Suggestions rapides uniquement en mode Citations */}
          {searchMode === "plates" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-white/50">{t("examples")}</span>
              {QUOTE_SUGGESTIONS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setPlateQuery(term)}
                  className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[11px] text-white/75 transition-colors hover:border-dbz-yellow/55 hover:bg-dbz-yellow/10 hover:text-dbz-yellow"
                >
                  {term}
                </button>
              ))}
            </div>
          )}

          {/* Tiroir de filtres avancés (replié par défaut) */}
          {filtersOpen && (
            <div className="space-y-3 rounded-xl border border-white/10 bg-black/35 p-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/55">
                    <Calendar className="h-3.5 w-3.5 text-dbz-orange" />
                    {t("era")}
                  </span>
                  {ERA_PRESETS.map((era) => {
                    const active = activeEraKey === era.key;
                    return (
                      <button
                        key={era.key}
                        type="button"
                        onClick={() => {
                          setYearFrom(era.from);
                          setYearTo(era.to);
                        }}
                        aria-pressed={active}
                        className={`rounded-lg border px-2.5 py-1 text-left transition-colors ${
                          active
                            ? "border-dbz-orange bg-dbz-orange/15 text-white"
                            : "border-white/10 bg-white/[0.02] text-white/65 hover:border-white/25 hover:text-white"
                        }`}
                      >
                        <span className="block text-xs font-semibold leading-tight">
                          {era.label ?? t("allEras")}
                        </span>
                        <span className="block text-[10px] text-white/45">{era.sub}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-white/55">{t("range")}</span>
                  <label className="sr-only" htmlFor="databook-year-from">
                    {t("yearFrom")}
                  </label>
                  <input
                    id="databook-year-from"
                    type="number"
                    inputMode="numeric"
                    min={1985}
                    max={2026}
                    placeholder="1985"
                    value={yearFrom}
                    onChange={(e) => setYearFrom(e.target.value)}
                    className="min-h-9 w-20 rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-center text-xs tabular-nums text-white placeholder:text-white/30 focus:border-dbz-orange focus:outline-none"
                  />
                  <span className="text-xs text-white/40">→</span>
                  <label className="sr-only" htmlFor="databook-year-to">
                    {t("yearTo")}
                  </label>
                  <input
                    id="databook-year-to"
                    type="number"
                    inputMode="numeric"
                    min={1985}
                    max={2026}
                    placeholder="2026"
                    value={yearTo}
                    onChange={(e) => setYearTo(e.target.value)}
                    className="min-h-9 w-20 rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-center text-xs tabular-nums text-white placeholder:text-white/30 focus:border-dbz-orange focus:outline-none"
                  />
                </div>
              </div>

              <div
                className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-2.5"
                role="group"
                aria-label={t("filterByContent")}
              >
                <span className="mr-1 text-[11px] font-semibold text-white/55">
                  {t("content")}
                </span>
                {(
                  [
                    ["all", text("allBooks")],
                    ["available", text("contentAvailable")],
                    ["incomplete", text("contentMissing")],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => changeContentFilter(value)}
                    aria-pressed={contentFilter === value}
                    className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      contentFilter === value ? pillActive : pillIdle
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Catégories sur une seule ligne défilable */}
          <div
            className="mobile-scroll-x -mx-1 flex snap-x snap-mandatory gap-1.5 overflow-x-auto px-1 pb-0.5"
            role="group"
            aria-label={t("filterByCategory")}
          >
            {FILTER_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = filter === tab.key && collection === null;
              const count = categoryCounts[tab.key] ?? 0;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setCollection(null);
                    setFilter(tab.key);
                  }}
                  aria-pressed={active}
                  className={`${pillBase} ${active ? pillActive : pillIdle}`}
                >
                  {Icon && <Icon className="h-3.5 w-3.5 text-dbz-orange" aria-hidden />}
                  <span>
                    {tab.key === "all"
                      ? text("allBooks")
                      : tab.key === "Autre"
                        ? text("otherCategory")
                        : tab.label}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                      active ? "bg-dbz-orange/25 text-dbz-yellow" : "bg-white/[0.06] text-white/50"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Rail compact « Collections de référence » (1 ligne fine pour maximiser les couvertures) */}
      {!showPlateResults && !q.trim() && collectionShelves.length > 0 && (
        <section aria-label={t("collectionsTitle")}>
          <div className="mobile-scroll-x -mx-1 flex snap-x snap-mandatory items-center gap-2 overflow-x-auto px-1 pb-0.5 lg:grid lg:grid-cols-6 lg:overflow-visible">
            {collectionShelves.map(({ spec, count, previews }) => {
              const isSelected = collection === spec.key;
              return (
                <button
                  key={spec.key}
                  type="button"
                  onClick={() => {
                    setFilter("all");
                    setCollection((prev) => (prev === spec.key ? null : spec.key));
                  }}
                  aria-pressed={isSelected}
                  className={`group flex min-w-[152px] shrink-0 snap-start items-center gap-2 rounded-xl border bg-dbz-card/80 px-2 py-1.5 text-left transition-all lg:min-w-0 ${
                    isSelected
                      ? "border-dbz-orange bg-dbz-orange/15 ring-1 ring-dbz-orange/60"
                      : spec.accentClass
                  }`}
                >
                  <div className="relative h-9 w-7 shrink-0 overflow-hidden rounded bg-black/50 ring-1 ring-white/15">
                    <CollectionThumb covers={previews} alt={t(spec.labelKey)} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-bold leading-tight text-white group-hover:text-dbz-orange">
                      {t(spec.labelKey)}
                    </p>
                    <p className="text-[10px] text-white/55 tabular-nums">
                      {t("collectionWorksCount", { count })}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Résultats de recherche plein texte dans les planches */}
      {showPlateResults && (
        <section
          aria-live="polite"
          aria-label={t("plateResultsLabel")}
          className="rounded-2xl border border-dbz-yellow/25 bg-dbz-card/85 p-4 sm:p-5"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Quote className="h-4 w-4 text-dbz-yellow" />
              <h2 className="font-title text-sm font-bold text-white sm:text-base">
                {t("plateResultsTitle", { query: plateQuery.trim() })}
              </h2>
            </div>
            {!plateState.loading && !plateState.error && (
              <span className="rounded-full border border-dbz-yellow/30 bg-dbz-yellow/10 px-3 py-0.5 text-xs font-semibold tabular-nums text-dbz-yellow">
                {t("plateResultsCount", {
                  plates: plateState.total,
                  works: plateState.databookCount,
                })}
              </span>
            )}
          </div>

          {plateState.loading ? (
            <div className="grid gap-3 md:grid-cols-2">
              {["sk-1", "sk-2", "sk-3", "sk-4"].map((sk) => (
                <div
                  key={sk}
                  className="h-28 animate-pulse rounded-xl border border-white/10 bg-white/[0.04]"
                />
              ))}
            </div>
          ) : plateState.error ? (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
              {t("plateSearchError")}
            </p>
          ) : plateState.items.length === 0 ? (
            <p className="py-6 text-center text-sm text-white/55">
              {fromBound !== null || toBound !== null ? t("noPassageInRange") : t("noPassage")}
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {plateState.items.map((hit) => {
                const { text: excerptText, lang } = pickBestExcerptText(hit, plateQuery);
                let cursor = 0;
                const segments = extraireSegments(excerptText, plateQuery, {
                  contexte: 85,
                  max: 2,
                }).map((seg) => {
                  const key = `${hit.databookId}-${hit.number}-${cursor}-${seg.correspond ? "m" : "t"}`;
                  cursor += seg.texte.length + 1;
                  return { texte: seg.texte, correspond: seg.correspond, key };
                });
                const year = yearOfTimestamp(hit.publishedAt);
                return (
                  <ClientGatedWrap
                    access={access}
                    key={`${hit.databookId}-${hit.number}`}
                    href={`/wiki/databooks/${hit.databookId}?page=${hit.number}`}
                    className="group flex gap-3.5 rounded-xl border border-white/10 bg-black/45 p-3.5 transition-colors hover:border-dbz-yellow/60 hover:bg-black/65"
                  >
                    <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-dbz-card ring-1 ring-white/10">
                      {hit.cover ? (
                        <WikiImg
                          src={hit.cover}
                          alt={hit.title}
                          sizes="64px"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-white/25">
                          <Livre className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-dbz-orange/15 px-1.5 py-0.5 text-[10px] font-bold text-dbz-orange">
                          {t("plateNumber", { number: hit.number })}
                        </span>
                        {hit.category && (
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-white/65">
                            {resolveDatabookCategory(hit.category)}
                          </span>
                        )}
                        {year && (
                          <span className="font-scouter text-[10px] text-white/50">{year}</span>
                        )}
                        <span className="ml-auto text-[10px] text-white/45">
                          {lang === "fr" ? t("langFr") : t("langJa")}
                        </span>
                      </div>
                      <p className="truncate font-display text-sm font-semibold text-white group-hover:text-dbz-yellow">
                        {hit.title}
                      </p>
                      <p className="line-clamp-2 text-xs leading-relaxed text-white/70">
                        {segments.map((seg) =>
                          seg.correspond ? (
                            <mark
                              key={seg.key}
                              className="rounded bg-dbz-yellow/25 px-0.5 font-semibold text-dbz-yellow"
                            >
                              {seg.texte}
                            </mark>
                          ) : (
                            <span key={seg.key}>{seg.texte}</span>
                          ),
                        )}
                      </p>
                    </div>
                  </ClientGatedWrap>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Mode Fresque Shenron dédié lorsque la collection Daizenshuu est sélectionnée */}
      {collection === "daizenshuu" && !showPlateResults && !q.trim() && filtered.length > 0 ? (
        <DaizenshuuDragonFresco items={filtered} access={access} />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-14 text-center">
          <p className="text-sm text-white/60">{text("emptyBooks")}</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAll}
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-dbz-orange/50 bg-dbz-orange/10 px-4 py-2 text-xs font-bold text-dbz-orange transition-colors hover:bg-dbz-orange/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t("resetFilters")}
            </button>
          )}
        </div>
      ) : (
        <div className="reveal-grid grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
          {visibles.map((d, index) => {
            const cat = resolveDatabookCategory(d.category);
            const Icon = CATEGORY_ICONS[cat] ?? Livre;
            const year = yearOfTimestamp(d.publishedAt);
            const isAboveFold = pageSure === 1 && index < 7;
            const warmCover = () => {
              if (!d.cover) return;
              const hi = databookVariantUrl(d.cover, 720);
              if (!hi) return;
              const preload = new window.Image();
              preload.src = hi;
            };
            return (
              <ClientGatedWrap
                access={access}
                key={d.id}
                href={`/wiki/databooks/${d.id}`}
                transitionTypes={["nav-forward"]}
                onMouseEnter={warmCover}
                onTouchStart={warmCover}
                aria-label={t("cardLabel", { category: cat, title: d.title })}
                className="group block min-w-0 cursor-pointer rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-dbz-bg"
              >
                {/* Carte condensée 7/ligne : toutes les infos & pages superposées sur la miniature */}
                <div className="profile-card-holo relative aspect-[2/3] overflow-hidden rounded-r-xl rounded-l-[4px] border border-white/15 border-l-2 border-l-white/30 bg-dbz-card shadow-md shadow-black/45 transition-all duration-300 group-hover:-translate-y-1 group-hover:border-dbz-orange/85 group-hover:shadow-xl group-hover:shadow-dbz-orange/20">
                  <div
                    aria-hidden
                    className="halftone pointer-events-none absolute inset-0 z-10 opacity-[0.07]"
                  />
                  {d.cover ? (
                    <ViewTransition name={`databook-img-${d.id}`} share="morph">
                      <WikiImg
                        src={d.cover}
                        alt={d.title}
                        sizes="(min-width: 1280px) 165px, (min-width: 1024px) 190px, (min-width: 640px) 30vw, 45vw"
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        loading={isAboveFold ? "eager" : "lazy"}
                        fetchPriority={isAboveFold ? "high" : "auto"}
                      />
                    </ViewTransition>
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-zinc-900 via-dbz-card to-black px-3 pb-10">
                      <Icon className="h-7 w-7 text-white/30" aria-hidden />
                      <span className="text-center text-[10px] font-medium text-white/40">
                        {text("missingBookCover")}
                      </span>
                    </div>
                  )}

                  {/* Reflet de reliure sur la tranche gauche */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 left-0 z-20 w-2 bg-gradient-to-r from-black/45 via-white/10 to-transparent"
                  />

                  {/* Bandeau supérieur superposé : catégorie + nombre de pages */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-1 bg-gradient-to-b from-black/75 via-black/30 to-transparent p-1.5 pb-4">
                    <span className="max-w-[66%] truncate rounded border border-white/15 bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-dbz-orange backdrop-blur-[2px]">
                      {cat === "Autre" ? text("otherCategory") : cat}
                    </span>
                    {d.pageCount > 0 && (
                      <span className="shrink-0 rounded border border-dbz-yellow/40 bg-black/80 px-1.5 py-0.5 text-[9px] font-bold tabular-nums text-dbz-yellow backdrop-blur-[2px]">
                        {text("bookPages", { count: d.pageCount })}
                      </span>
                    )}
                  </div>

                  {/* Bandeau inférieur superposé : dégradé opaque garanti même sur couvertures blanches (Daizenshuu) */}
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-2 pt-8 pb-2"
                    style={{
                      background:
                        "linear-gradient(to top, rgba(4, 5, 10, 0.96) 0%, rgba(4, 5, 10, 0.86) 62%, rgba(4, 5, 10, 0) 100%)",
                    }}
                  >
                    <p className="line-clamp-2 font-display text-[11px] font-bold leading-tight text-white transition-colors group-hover:text-dbz-yellow">
                      {d.title}
                    </p>
                    <div className="mt-0.5 flex items-center justify-between gap-1.5 text-[10px] text-white/75">
                      {d.titleJa ? (
                        <span lang="ja" className="min-w-0 truncate font-jp">
                          {d.titleJa}
                        </span>
                      ) : !year && d.publishedAt ? (
                        <span className="truncate">
                          <TDate value={toMillis(d.publishedAt)} format="monthYear" />
                        </span>
                      ) : (
                        <span />
                      )}
                      {year && (
                        <span className="shrink-0 font-semibold tabular-nums text-white/85">
                          {year}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </ClientGatedWrap>
            );
          })}
        </div>
      )}

      {!(collection === "daizenshuu" && !showPlateResults && !q.trim() && filtered.length > 0) && (
        <Pagination
          page={pageSure}
          parPage={PAR_PAGE}
          total={filtered.length}
          onPageChange={setPage}
          unite={text("booksUnit")}
          className="pt-4"
        />
      )}
    </div>
  );
}
