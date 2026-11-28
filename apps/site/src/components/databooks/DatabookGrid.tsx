"use client";
/* oxlint-disable jsx-a11y/prefer-tag-over-role, react/exhaustive-effect-dependencies, react/set-state-in-effect -- reviewed: legacy patterns, behavior preserved */

/**
 * Grille & centre de recherche des databooks.
 *
 * - Recherche instantanée dans le catalogue (titre, titre japonais, auteur, description)
 * - Recherche plein texte dans les planches (citations / sujets en français et japonais)
 * - Filtrage par date / tranche d'années + époques Dragon Ball
 * - Filtrage par catégorie unifiée, état du contenu et tri
 */
import { useEffect, useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { Calendar, Quote, RotateCcw, Search, Sparkles, X } from "lucide-react";
import { Pagination } from "@/components/kit/Pagination";
import { wikiMediaCatalogueMessages } from "@/lib/wiki-media-catalogue-messages";
import {
  Bibliotheque,
  DragonRadar,
  Livre,
  Micro,
  Palette,
  Tendance,
} from "@aphrody/shenron-ui/icones";
import { ViewTransition } from "@aphrody/shenron-ui/layout/ViewTransition";
import { WikiImg } from "@/components/wiki/WikiImg";
import {
  DATABOOK_CATEGORIES,
  resolveDatabookCategory,
  type DatabookCategory,
} from "@/lib/databook-categories";
import { extraireSegments } from "@/lib/databooks-format";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
import { toMillis } from "@/lib/epoch";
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
  /** Chemin d'asset brut (résolu via WikiImg / assetUrl), pas une URL absolue. */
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
  error: string | null;
  items: PlateSearchHit[];
  total: number;
  databookCount: number;
}

type ContentFilter = AvailabilityFilter;
type SortOrder = "desc" | "asc" | "pages" | "title";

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

const ERA_PRESETS: Array<{ key: string; label: string; sub: string; from: string; to: string }> = [
  { key: "all", label: "Toutes époques", sub: "1985–2026", from: "", to: "" },
  { key: "classic", label: "1985–1995", sub: "Manga & DBZ", from: "1985", to: "1995" },
  { key: "daizenshuu", label: "1996–2007", sub: "Daizenshuu & GT", from: "1996", to: "2007" },
  { key: "revival", label: "2008–2017", sub: "BoG & Super", from: "2008", to: "2017" },
  { key: "modern", label: "2018–2026", sub: "Broly & Daima", from: "2018", to: "2026" },
];

const QUOTE_SUGGESTIONS = ["Super Saiyan", "Ultra Instinct", "Namek", "Kamehameha", "鳥山明"];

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

function formatDate(v: number | null): string {
  if (!v) return "—";
  const ms = toMillis(v);
  try {
    return new Date(ms).toLocaleDateString("fr-FR", { year: "numeric", month: "long" });
  } catch {
    return "—";
  }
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

const pillBase =
  "inline-flex min-h-10 shrink-0 snap-start items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-200";
const pillActive =
  "border-dbz-orange/80 bg-dbz-orange/15 text-white shadow-[0_0_16px_-4px_rgba(255,140,0,0.45)]";
const pillIdle =
  "border-white/10 bg-white/[0.03] text-white/65 hover:border-dbz-orange/40 hover:bg-white/[0.06] hover:text-white";

export function DatabookGrid({
  items,
  access,
  stats,
}: {
  items: DatabookItem[];
  /** Instantané de la configuration de lancement, résolu côté serveur. */
  access?: AccessSnapshot | null;
  /** Compteurs compacts du corpus fusionnés dans l'en-tête de recherche. */
  stats?: DatabookArchiveStats | null;
}) {
  const locale = useLocale();
  const text = useMemo(() => wikiMediaCatalogueMessages(locale), [locale]);
  const [filter, setFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [plateQuery, setPlateQuery] = useState("");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [order, setOrder] = useState<SortOrder>("desc");
  const [contentFilter, setContentFilter] = useState<ContentFilter>("all");
  const [plateState, setPlateState] = useState<PlateSearchState>({
    loading: false,
    error: null,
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
      setPlateState({ loading: false, error: null, items: [], total: 0, databookCount: 0 });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setPlateState((prev) => ({ ...prev, loading: true, error: null }));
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
          error: null,
          items: data.items ?? [],
          total: data.total ?? 0,
          databookCount: data.databookCount ?? 0,
        });
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setPlateState({
          loading: false,
          error: "Impossible d'interroger les planches pour le moment.",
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

  const activeTab = FILTER_TABS.find((t) => t.key === filter) ?? FILTER_TABS[0]!;

  // Compteurs par catégorie (sur l'ensemble du catalogue)
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: items.length };
    for (const tab of FILTER_TABS) {
      if (tab.mode === "category") {
        counts[tab.key] = items.filter((d) => matchesCategory(d, tab.key)).length;
      }
    }
    return counts;
  }, [items]);

  const filtered = useMemo(() => {
    const needle = norm(q);
    return items
      .filter((d) => {
        const hasContent = d.pageCount > 0 || d.hasDescription;
        if (contentFilter === "available" && !hasContent) return false;
        if (contentFilter === "incomplete" && hasContent) return false;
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
  }, [items, activeTab, contentFilter, q, order, fromBound, toBound]);

  const PAR_PAGE = 40;
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [filter, contentFilter, q, order, yearFrom, yearTo]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAR_PAGE));
  const pageSure = Math.min(page, pages);
  const visibles = useMemo(
    () => filtered.slice((pageSure - 1) * PAR_PAGE, pageSure * PAR_PAGE),
    [filtered, pageSure],
  );

  const hasActiveFilters =
    filter !== "all" ||
    contentFilter !== "all" ||
    q.trim().length > 0 ||
    plateQuery.trim().length > 0 ||
    yearFrom.trim().length > 0 ||
    yearTo.trim().length > 0;

  const resetAll = () => {
    setFilter("all");
    setQ("");
    setPlateQuery("");
    setYearFrom("");
    setYearTo("");
    setOrder("desc");
    changeContentFilter("all");
  };

  const activeEraKey =
    ERA_PRESETS.find((e) => e.from === yearFrom.trim() && e.to === yearTo.trim())?.key ?? "custom";

  const showPlateResults = plateQuery.trim().length >= 2;

  return (
    <div className="space-y-8">
      {/* Centre de recherche des archives */}
      <section
        aria-label="Recherche et filtres des archives"
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-dbz-card/85 to-zinc-950/95 p-4 shadow-2xl shadow-black/50 backdrop-blur-md sm:p-6"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-dbz-orange/60 to-transparent"
        />

        <div className="space-y-4">
          {/* En-tête compact fusionné dans le centre de recherche */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="font-saiyan text-2xl uppercase tracking-wide text-white sm:text-3xl">
                Archives Databooks
              </h1>
              <span className="text-xs font-medium text-white/55">
                {stats ? `${stats.works} ouvrages` : `${items.length} ouvrages`} · 1985–2026
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {stats && (
                <div className="flex flex-wrap items-center gap-1.5 text-white/60">
                  <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 tabular-nums">
                    {stats.plates} planches
                  </span>
                  <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 tabular-nums">
                    {stats.transcribedPct} transcrites
                  </span>
                  <span className="rounded-md border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 tabular-nums text-emerald-300">
                    {stats.translatedPct} VF
                  </span>
                </div>
              )}
              <ClientGatedWrap
                access={access}
                href="/wiki/interviews"
                className="inline-flex items-center gap-1 rounded-md border border-dbz-orange/35 bg-dbz-orange/10 px-2.5 py-0.5 font-semibold text-dbz-orange transition-colors hover:bg-dbz-orange/20"
              >
                Interviews Toriyama →
              </ClientGatedWrap>
            </div>
          </div>

          {/* Double barre de recherche : Catalogue vs Citation dans les planches */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Champ 1 : Catalogue / métadonnées */}
            <div className="space-y-1.5">
              <label
                htmlFor="databook-catalog-search"
                className="flex items-center gap-2 font-scouter text-[11px] uppercase tracking-wider text-white/70"
              >
                <DragonRadar className="h-3.5 w-3.5 text-dbz-orange" />
                Rechercher un ouvrage, auteur ou sujet
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                <input
                  id="databook-catalog-search"
                  type="search"
                  enterKeyHint="search"
                  className="min-h-11 w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pl-10 pr-9 text-sm text-white placeholder:text-white/35 transition-colors focus:border-dbz-orange focus:bg-black/70 focus:outline-none"
                  placeholder={text("searchBooks")}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                {q && (
                  <button
                    type="button"
                    onClick={() => setQ("")}
                    aria-label="Effacer la recherche d'ouvrage"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/40 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Champ 2 : Citation précise ou passage dans les planches */}
            <div className="space-y-1.5">
              <label
                htmlFor="databook-plate-search"
                className="flex items-center gap-2 font-scouter text-[11px] uppercase tracking-wider text-dbz-yellow/90"
              >
                <Quote className="h-3.5 w-3.5 text-dbz-yellow" />
                Citation précise ou passage dans les planches
              </label>
              <div className="relative">
                <Sparkles className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dbz-yellow/60" />
                <input
                  id="databook-plate-search"
                  type="search"
                  enterKeyHint="search"
                  className="min-h-11 w-full rounded-xl border border-dbz-yellow/25 bg-black/50 py-2.5 pl-10 pr-9 text-sm text-white placeholder:text-white/35 transition-colors focus:border-dbz-yellow focus:bg-black/70 focus:outline-none"
                  placeholder="Mot exact, citation FR/JP, technique, personnage…"
                  value={plateQuery}
                  onChange={(e) => setPlateQuery(e.target.value)}
                />
                {plateQuery && (
                  <button
                    type="button"
                    onClick={() => setPlateQuery("")}
                    aria-label="Effacer la recherche de citation"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/40 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[10px] uppercase tracking-wider text-white/40">
                  Exemples :
                </span>
                {QUOTE_SUGGESTIONS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setPlateQuery(term)}
                    className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[11px] text-white/65 transition-colors hover:border-dbz-yellow/50 hover:bg-dbz-yellow/10 hover:text-dbz-yellow"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Barre Date & Tranche de dates */}
          <div className="flex flex-col gap-3 rounded-xl border border-white/[0.07] bg-black/30 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1.5 font-scouter text-[10px] uppercase tracking-wider text-white/50">
                <Calendar className="h-3.5 w-3.5 text-dbz-orange" />
                Époque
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
                    className={`rounded-lg border px-2.5 py-1.5 text-left transition-all ${
                      active
                        ? "border-dbz-orange/75 bg-dbz-orange/15 text-white"
                        : "border-white/10 bg-white/[0.02] text-white/60 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    <span className="block text-xs font-semibold leading-tight">{era.label}</span>
                    <span className="block text-[10px] text-white/45">{era.sub}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-2.5 sm:border-t-0 sm:pt-0">
              <span className="font-scouter text-[10px] uppercase tracking-wider text-white/50">
                Tranche
              </span>
              <label className="sr-only" htmlFor="databook-year-from">
                Année de début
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
                className="min-h-9 w-24 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1 text-center text-xs tabular-nums text-white placeholder:text-white/30 focus:border-dbz-orange focus:outline-none"
              />
              <span className="text-xs text-white/40">→</span>
              <label className="sr-only" htmlFor="databook-year-to">
                Année de fin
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
                className="min-h-9 w-24 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1 text-center text-xs tabular-nums text-white placeholder:text-white/30 focus:border-dbz-orange focus:outline-none"
              />
            </div>
          </div>

          {/* Catégories avec compteurs */}
          <div
            className="-mx-1 flex snap-x snap-mandatory gap-2 overflow-x-auto px-1 pb-1 scrollbar-thin sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
            role="group"
            aria-label="Filtrer par catégorie"
          >
            {FILTER_TABS.map((t) => {
              const Icon = t.icon;
              const active = filter === t.key;
              const count = categoryCounts[t.key] ?? 0;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilter(t.key)}
                  aria-pressed={active}
                  className={`${pillBase} ${active ? pillActive : pillIdle}`}
                >
                  {Icon && <Icon className="h-3.5 w-3.5 text-dbz-orange" aria-hidden />}
                  <span>
                    {t.key === "all"
                      ? text("allBooks")
                      : t.key === "Autre"
                        ? text("otherCategory")
                        : t.label}
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${
                      active ? "bg-dbz-orange/25 text-dbz-yellow" : "bg-white/[0.06] text-white/45"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* État du contenu, tri, compteur & réinitialisation */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filtrer par état du contenu"
            >
              <span className="mr-1 font-scouter text-[10px] uppercase tracking-wider text-white/45">
                Contenu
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
                  className={`min-h-9 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    contentFilter === value ? pillActive : pillIdle
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1">
                <Tendance size={14} className="shrink-0 text-dbz-orange" />
                <label className="sr-only" htmlFor="databook-sort">
                  Trier les ouvrages
                </label>
                <select
                  id="databook-sort"
                  value={order}
                  onChange={(e) => setOrder(e.target.value as SortOrder)}
                  className="bg-transparent text-xs font-semibold text-white focus:outline-none"
                >
                  <option value="desc" className="bg-zinc-900">
                    Plus récents
                  </option>
                  <option value="asc" className="bg-zinc-900">
                    Plus anciens
                  </option>
                  <option value="pages" className="bg-zinc-900">
                    Plus de planches
                  </option>
                  <option value="title" className="bg-zinc-900">
                    Titre A → Z
                  </option>
                </select>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/75 transition-colors hover:border-dbz-orange/50 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Réinitialiser
                </button>
              )}

              <p
                aria-live="polite"
                className="rounded-lg border border-dbz-orange/25 bg-dbz-orange/10 px-2.5 py-1 text-[11px] font-bold tabular-nums uppercase tracking-wider text-dbz-orange"
              >
                {filtered.length} / {items.length}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Résultats de recherche plein texte dans les planches */}
      {showPlateResults && (
        <section
          aria-live="polite"
          aria-label="Passages trouvés dans les planches"
          className="rounded-2xl border border-dbz-yellow/25 bg-gradient-to-b from-dbz-yellow/[0.06] to-zinc-950/90 p-4 sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Quote className="h-4 w-4 text-dbz-yellow" />
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-white sm:text-base">
                Passages dans les planches pour « {plateQuery.trim()} »
              </h2>
            </div>
            {!plateState.loading && !plateState.error && (
              <span className="rounded-full border border-dbz-yellow/30 bg-dbz-yellow/10 px-3 py-0.5 text-xs font-semibold tabular-nums text-dbz-yellow">
                {plateState.total} planche{plateState.total > 1 ? "s" : ""} dans{" "}
                {plateState.databookCount} ouvrage{plateState.databookCount > 1 ? "s" : ""}
              </span>
            )}
          </div>

          {plateState.loading ? (
            <div className="grid gap-3 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-xl border border-white/10 bg-white/[0.04]"
                />
              ))}
            </div>
          ) : plateState.error ? (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
              {plateState.error}
            </p>
          ) : plateState.items.length === 0 ? (
            <p className="py-6 text-center text-sm text-white/55">
              Aucun passage trouvé dans les planches transcrites ou traduites pour cette recherche
              {fromBound !== null || toBound !== null ? " sur cette tranche de dates" : ""}.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {plateState.items.map((hit) => {
                const { text, lang } = pickBestExcerptText(hit, plateQuery);
                const segments = extraireSegments(text, plateQuery, { contexte: 85, max: 2 });
                const year = yearOfTimestamp(hit.publishedAt);
                return (
                  <ClientGatedWrap
                    access={access}
                    key={`${hit.databookId}-${hit.number}`}
                    href={`/wiki/databooks/${hit.databookId}?page=${hit.number}`}
                    className="group flex gap-3.5 rounded-xl border border-white/10 bg-black/45 p-3.5 transition-all hover:border-dbz-yellow/60 hover:bg-black/65"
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
                        <span className="rounded bg-dbz-orange/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-dbz-orange">
                          Planche {hit.number}
                        </span>
                        {hit.category && (
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold text-white/65">
                            {resolveDatabookCategory(hit.category)}
                          </span>
                        )}
                        {year && (
                          <span className="font-scouter text-[10px] text-white/50">{year}</span>
                        )}
                        <span className="ml-auto text-[10px] uppercase tracking-wider text-white/40">
                          {lang === "fr" ? "VF" : "JP"}
                        </span>
                      </div>
                      <p className="truncate font-display text-sm font-semibold text-white group-hover:text-dbz-yellow">
                        {hit.title}
                      </p>
                      <p className="line-clamp-2 text-xs leading-relaxed text-white/70">
                        {segments.map((seg, idx) =>
                          seg.correspond ? (
                            <mark
                              key={idx}
                              className="rounded bg-dbz-yellow/25 px-0.5 font-semibold text-dbz-yellow"
                            >
                              {seg.texte}
                            </mark>
                          ) : (
                            <span key={idx}>{seg.texte}</span>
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

      {/* Grille des ouvrages */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-14 text-center">
          <p className="text-sm text-white/60">{text("emptyBooks")}</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAll}
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-dbz-orange/50 bg-dbz-orange/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-dbz-orange transition-colors hover:bg-dbz-orange/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Réinitialiser les filtres
            </button>
          )}
        </div>
      ) : (
        <div className="reveal-grid grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4 xl:grid-cols-5">
          {visibles.map((d) => {
            const cat = resolveDatabookCategory(d.category);
            const Icon = CATEGORY_ICONS[cat] ?? Livre;
            const year = yearOfTimestamp(d.publishedAt);
            return (
              <ClientGatedWrap
                access={access}
                key={d.id}
                href={`/wiki/databooks/${d.id}`}
                transitionTypes={["nav-forward"]}
                aria-label={`${cat} : ${d.title}`}
                className="group block min-w-0 cursor-pointer rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-dbz-bg"
              >
                <div className="ki-card relative aspect-[2/3] overflow-hidden rounded-xl bg-dbz-card shadow-lg ring-1 ring-white/10 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:ring-dbz-orange/70 group-hover:shadow-[0_14px_30px_-10px_rgba(255,140,0,0.35)]">
                  {d.cover ? (
                    <ViewTransition name={`databook-img-${d.id}`} share="morph">
                      <WikiImg
                        src={d.cover}
                        alt={d.title}
                        sizes="(min-width: 1024px) 240px, (min-width: 640px) 30vw, 45vw"
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    </ViewTransition>
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-dbz-card to-black text-white/35">
                      <div aria-hidden className="absolute inset-0 halftone opacity-[0.08]" />
                      <Icon className="relative h-9 w-9" />
                      <span className="relative px-2 text-center text-[10px] font-bold uppercase tracking-widest">
                        {text("missingBookCover")}
                      </span>
                    </div>
                  )}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/65 to-transparent"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 to-transparent"
                  />
                  <span aria-hidden className="ki-card__glow" />

                  <span className="absolute left-2 top-2 z-30 max-w-[68%] truncate rounded-md border border-white/10 bg-black/75 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-dbz-orange backdrop-blur-sm">
                    {cat === "Autre" ? text("otherCategory") : cat}
                  </span>
                  {year && (
                    <span className="absolute right-2 top-2 z-30 rounded-md border border-white/10 bg-black/75 px-1.5 py-0.5 font-scouter text-[10px] font-bold tabular-nums text-white/85 backdrop-blur-sm">
                      {year}
                    </span>
                  )}

                  <span
                    className={`absolute bottom-2 left-2 z-30 rounded-md px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider backdrop-blur-sm ${
                      d.pageCount > 0
                        ? "bg-emerald-400/90 text-black"
                        : d.hasDescription
                          ? "bg-dbz-orange/90 text-black"
                          : "border border-white/15 bg-black/80 text-white/75"
                    }`}
                  >
                    {d.pageCount > 0
                      ? text("bookPages", { count: d.pageCount })
                      : d.hasDescription
                        ? text("bookProfile")
                        : text("contentMissing")}
                  </span>
                </div>

                <div className="mt-2.5 px-0.5">
                  <p className="line-clamp-2 font-display text-[13px] font-semibold leading-snug text-white/95 transition-colors group-hover:text-dbz-orange">
                    {d.title}
                  </p>
                  {d.titleJa && (
                    <p
                      lang="ja"
                      className="mt-0.5 truncate font-jp text-[11px] tracking-wider text-dbz-yellow/75"
                    >
                      {d.titleJa}
                    </p>
                  )}
                  <p className="mt-0.5 truncate text-[11px] text-white/55">
                    {formatDate(d.publishedAt)}
                    {d.author ? ` · ${d.author}` : ""}
                  </p>
                </div>
              </ClientGatedWrap>
            );
          })}
        </div>
      )}

      <Pagination
        page={pageSure}
        parPage={PAR_PAGE}
        total={filtered.length}
        onPageChange={setPage}
        unite={text("booksUnit")}
        className="pt-4"
      />
    </div>
  );
}
