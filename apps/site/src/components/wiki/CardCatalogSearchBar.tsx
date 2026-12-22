// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  getRarityTheme,
  isLandscapeDimensions,
  OFFICIAL_DRAGON_BALL_CARD_LINES,
} from "./card-catalog-theme";
import { CardCatalogAdminCreateButton } from "./CardCatalogAdminCreateButton";

type QuickSearchItem = {
  id: string;
  slug: string;
  cardNumber: string;
  displayName: string;
  seriesName: string;
  setName: string;
  rarity: string | null;
  releaseYear: string | null;
  editionShort: string;
  frontImageUrl: string | null;
  frontImageWidth: number | null;
  frontImageHeight: number | null;
  priceLabel: string | null;
};

export type CardSearchBarProps = {
  locale: string;
  catalogTotal: number;
  filteredTotal: number;
  illustratedTotal: number;
  series: Array<{ id: string; name: string; count: number }>;
  sets: Array<{ id: string; name: string; seriesId: string }>;
  rarities: string[];
  languages: string[];
  regions: string[];
  years: string[];
  current: {
    search?: string;
    series?: string;
    set?: string;
    rarity?: string;
    rarityGroup?: string;
    language?: string;
    region?: string;
    year?: string;
    era?: string;
    images?: string;
    backs?: string;
    priced?: string;
    sort?: string;
  };
  labels: {
    allSeries: string;
    searchPlaceholder: string;
    searchAction: string;
    allSets: string;
    allRarities: string;
    allYears: string;
    allLanguages: string;
    allRegions: string;
    sortDefault: string;
    sortSetOrder: string;
    sortNewest: string;
    sortNumber: string;
    sortName: string;
    onlyWithImages: string;
    onlyWithBack: string;
    onlyWithPrice: string;
    filtersToggle: string;
    reset: string;
    quickSearchLoading: string;
    quickSearchEmpty: string;
    quickSearchHint: string;
    results: string;
    statIllustrated: string;
    officialLinesToggle: string;
    officialLinesPublished: string;
    officialLinesPlanned: string;
    eraVintage: string;
    era2000s: string;
    eraArcade: string;
    eraModern: string;
    rarityPrism: string;
    rarityUltra: string;
    raritySuper: string;
    rarityRare: string;
    rarityPromo: string;
  };
};

function buildUrl(
  base: CardSearchBarProps["current"],
  overrides: Partial<CardSearchBarProps["current"]>,
): string {
  const merged = { ...base, ...overrides };
  const query = new URLSearchParams();
  for (const key of [
    "search",
    "series",
    "set",
    "rarity",
    "rarityGroup",
    "language",
    "region",
    "year",
    "era",
    "images",
    "backs",
    "priced",
    "sort",
  ] as const) {
    const value = merged[key]?.trim();
    if (value && !(key === "sort" && value === "default")) {
      query.set(key, value);
    }
  }
  const text = query.toString();
  return text ? `/wiki/cards?${text}` : "/wiki/cards";
}

export function CardCatalogSearchBar({
  locale,
  catalogTotal,
  filteredTotal,
  illustratedTotal,
  series,
  sets,
  rarities,
  languages,
  regions,
  years,
  current,
  labels,
}: CardSearchBarProps) {
  const tCard = useTranslations("cardCatalog");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [queryText, setQueryText] = useState(current.search ?? "");
  const [open, setOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showOfficialLines, setShowOfficialLines] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<QuickSearchItem[]>([]);

  useEffect(() => {
    setQueryText(current.search ?? "");
  }, [current.search]);

  // Press "/" anywhere outside an input to focus the smart search bar.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close autocomplete dropdown on outside click.
  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  // Debounced live autocomplete against /api/cards/search.
  useEffect(() => {
    const trimmed = queryText.trim();
    if (!open || trimmed.length < 1) {
      setSuggestions([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: trimmed, locale, limit: "8" });
        if (current.series) params.set("series", current.series);
        const res = await fetch(`/api/cards/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          setSuggestions([]);
          return;
        }
        const data = (await res.json()) as { items?: QuickSearchItem[] };
        setSuggestions(data.items ?? []);
      } catch {
        if (!controller.signal.aborted) setSuggestions([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [queryText, open, current.series, locale]);

  const navigateWith = (overrides: Partial<CardSearchBarProps["current"]>) => {
    setOpen(false);
    router.push(buildUrl(current, overrides));
  };

  const activeChips: Array<{ label: string; clear: Partial<CardSearchBarProps["current"]> }> = [];
  if (current.search) activeChips.push({ label: `"${current.search}"`, clear: { search: "" } });
  if (current.set) {
    const match = sets.find((s) => s.id === current.set);
    activeChips.push({ label: match?.name ?? current.set, clear: { set: "" } });
  }
  if (current.rarity) activeChips.push({ label: current.rarity, clear: { rarity: "" } });
  if (current.rarityGroup)
    activeChips.push({ label: current.rarityGroup.toUpperCase(), clear: { rarityGroup: "" } });
  if (current.year) activeChips.push({ label: current.year, clear: { year: "" } });
  if (current.era) activeChips.push({ label: current.era, clear: { era: "" } });
  if (current.language)
    activeChips.push({ label: current.language.toUpperCase(), clear: { language: "" } });
  if (current.region) activeChips.push({ label: current.region, clear: { region: "" } });
  if (current.images === "1")
    activeChips.push({ label: labels.onlyWithImages, clear: { images: "" } });
  if (current.backs === "1") activeChips.push({ label: labels.onlyWithBack, clear: { backs: "" } });
  if (current.priced === "1")
    activeChips.push({ label: labels.onlyWithPrice, clear: { priced: "" } });

  const secondaryFilterCount = [
    current.set,
    current.rarity,
    current.rarityGroup,
    current.year,
    current.era,
    current.language,
    current.region,
    current.images === "1" ? "1" : "",
    current.priced === "1" ? "1" : "",
    current.sort && current.sort !== "default" ? current.sort : "",
  ].filter(Boolean).length;

  const hasAnyFilter = Boolean(
    current.series || activeChips.length > 0 || (current.sort && current.sort !== "default"),
  );

  return (
    <div className="mb-4 space-y-2.5">
      {/* Series Visual Tabs — Single Horizontally-Scrollable Strip */}
      <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1">
        <Link
          href={buildUrl(current, { series: "", set: "" })}
          prefetch={false}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
            !current.series
              ? "border-amber-400 bg-gradient-to-r from-orange-500 to-amber-400 text-slate-950 shadow-[0_6px_18px_-6px_rgba(249,115,22,0.7)]"
              : "border-border/80 bg-card/80 text-foreground/85 hover:border-amber-400/50 hover:text-amber-300"
          }`}
        >
          <span>{labels.allSeries}</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
              !current.series ? "bg-black/20 text-slate-950" : "bg-muted text-muted-foreground"
            }`}
          >
            {catalogTotal.toLocaleString(locale)}
          </span>
        </Link>
        {series.map((item) => {
          const active = current.series === item.id;
          return (
            <Link
              key={item.id}
              href={buildUrl(current, { series: item.id, set: "" })}
              prefetch={false}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                active
                  ? "border-amber-400 bg-gradient-to-r from-orange-500 to-amber-400 text-slate-950 shadow-[0_6px_18px_-6px_rgba(249,115,22,0.7)]"
                  : "border-border/80 bg-card/80 text-foreground/85 hover:border-amber-400/50 hover:text-amber-300"
              }`}
            >
              <span>{item.name}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                  active ? "bg-black/20 text-slate-950" : "bg-muted text-muted-foreground"
                }`}
              >
                {item.count.toLocaleString(locale)}
              </span>
            </Link>
          );
        })}
        <button
          type="button"
          aria-expanded={showOfficialLines}
          onClick={() => setShowOfficialLines((v) => !v)}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
            showOfficialLines
              ? "border-sky-400 bg-sky-500/20 text-sky-200"
              : "border-sky-400/35 bg-sky-500/10 text-sky-200/90 hover:border-sky-400 hover:bg-sky-500/20"
          }`}
        >
          <span>{labels.officialLinesToggle}</span>
          <span className="rounded-full bg-black/30 px-1.5 py-0.5 text-[10px]">
            {OFFICIAL_DRAGON_BALL_CARD_LINES.length}
          </span>
        </button>
      </div>

      {/* Complete Directory of Official Dragon Ball Card Lines */}
      {showOfficialLines && (
        <section className="grid gap-2 rounded-2xl border border-sky-400/30 bg-slate-950/90 p-3.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {OFFICIAL_DRAGON_BALL_CARD_LINES.map((line) => {
            const matchedSeries = series.find((s) =>
              line.matchKeywords.some((kw) => s.name.toLowerCase().includes(kw)),
            );
            const content = (
              <>
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[10px] font-bold text-amber-300/90">
                    {line.years}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                      matchedSeries
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-white/10 text-white/60"
                    }`}
                  >
                    {matchedSeries
                      ? `${matchedSeries.count.toLocaleString(locale)}`
                      : labels.officialLinesPlanned}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs font-bold text-white">{line.name}</p>
                <p className="mt-0.5 text-[10px] text-white/60">
                  {line.publisher} · {line.regions}
                </p>
              </>
            );
            return matchedSeries ? (
              <Link
                key={line.id}
                href={buildUrl(current, { series: matchedSeries.id, set: "" })}
                prefetch={false}
                onClick={() => setShowOfficialLines(false)}
                className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-2.5 transition-colors hover:border-amber-300 hover:bg-amber-500/20"
              >
                {content}
              </Link>
            ) : (
              <div
                key={line.id}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 opacity-80"
              >
                {content}
              </div>
            );
          })}
        </section>
      )}

      {/* Sticky Condensed Search + 1-Line Filters */}
      <div className="sticky top-14 z-30 rounded-2xl border border-amber-500/30 bg-card/92 p-3 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.6)] backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          {/* Smart Instant Search Input */}
          <div ref={boxRef} className="relative min-w-[280px] flex-[1_1_360px]">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                navigateWith({ search: queryText });
              }}
              className="flex items-center gap-2"
            >
              <div className="relative min-w-0 flex-1">
                <input
                  aria-label={labels.searchPlaceholder}
                  ref={inputRef}
                  type="search"
                  value={queryText}
                  onFocus={() => setOpen(true)}
                  onChange={(event) => {
                    setQueryText(event.target.value);
                    setOpen(true);
                  }}
                  placeholder={labels.searchPlaceholder}
                  autoComplete="off"
                  className="h-10 w-full rounded-xl border border-border bg-background/90 pr-9 pl-3.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/40"
                />
                <kbd
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-border bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-muted-foreground sm:inline-block"
                >
                  /
                </kbd>
              </div>
              <button
                type="submit"
                className="h-10 shrink-0 whitespace-nowrap rounded-xl bg-amber-400 bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-400 px-4 text-xs font-extrabold text-black shadow-xs transition-[filter,transform] hover:brightness-110 active:scale-[0.98]"
              >
                {labels.searchAction}
              </button>
            </form>

            {/* Instant Autocomplete Dropdown */}
            {open && queryText.trim().length > 0 && (
              <div className="absolute inset-x-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-amber-400/40 bg-slate-950/98 shadow-2xl backdrop-blur-md">
                {loading ? (
                  <p className="p-3 text-xs text-muted-foreground">{labels.quickSearchLoading}</p>
                ) : suggestions.length === 0 ? (
                  <p className="p-3 text-xs text-muted-foreground">{labels.quickSearchEmpty}</p>
                ) : (
                  <ul className="divide-y divide-white/10">
                    {suggestions.map((item) => {
                      const theme = getRarityTheme(item.rarity);
                      return (
                        <li key={item.id}>
                          <Link
                            href={`/wiki/cards/${encodeURIComponent(item.slug)}`}
                            prefetch={false}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-3 px-3 py-2 transition-colors hover:bg-amber-500/15"
                          >
                            <div className="relative h-12 w-8 shrink-0 overflow-hidden rounded border border-white/15 bg-slate-900">
                              {item.frontImageUrl ? (
                                <img
                                  src={item.frontImageUrl}
                                  alt={item.displayName}
                                  className={
                                    isLandscapeDimensions(
                                      item.frontImageWidth,
                                      item.frontImageHeight,
                                    )
                                      ? "dbfr-card-img-rotated"
                                      : "h-full w-full object-cover object-center"
                                  }
                                />
                              ) : (
                                <span className="grid h-full w-full place-items-center font-mono text-[9px] font-bold text-amber-300">
                                  {item.cardNumber}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[11px] font-bold text-amber-300">
                                  #{item.cardNumber}
                                </span>
                                <span className="truncate text-xs font-bold text-white">
                                  {item.displayName}
                                </span>
                              </div>
                              <p className="truncate text-[11px] text-white/65">
                                {item.seriesName} · {item.setName}
                                {item.releaseYear ? ` · ${item.releaseYear}` : ""}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {item.rarity && (
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${theme.badge}`}
                                >
                                  {item.rarity}
                                </span>
                              )}
                              {item.priceLabel && (
                                <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                  {item.priceLabel}
                                </span>
                              )}
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className="border-t border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] text-white/55">
                  {labels.quickSearchHint}
                </div>
              </div>
            )}
          </div>

          {/* Compact 1-Line Quick Controls: Back-Scan Filter + Collapsible Filter Drawer + Live Result Counter */}
          <button
            type="button"
            aria-pressed={current.backs === "1"}
            onClick={() => navigateWith({ backs: current.backs === "1" ? "" : "1" })}
            className={`h-10 shrink-0 whitespace-nowrap rounded-xl border px-3 text-xs font-bold transition-colors ${
              current.backs === "1"
                ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                : "border-border bg-background/80 text-muted-foreground hover:border-emerald-400/50 hover:text-foreground"
            }`}
          >
            ↻ {labels.onlyWithBack}
          </button>

          <button
            type="button"
            aria-expanded={showFilters}
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex h-10 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
              showFilters || secondaryFilterCount > 0
                ? "border-amber-400 bg-amber-400/15 text-amber-200"
                : "border-border bg-background/80 text-muted-foreground hover:border-amber-400/50 hover:text-foreground"
            }`}
          >
            <span>{labels.filtersToggle}</span>
            {secondaryFilterCount > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                {secondaryFilterCount}
              </span>
            )}
          </button>

          <CardCatalogAdminCreateButton sets={sets} series={series} defaultSetId={current.set} />

          <div className="ml-auto hidden items-center gap-2 text-xs font-semibold text-muted-foreground lg:flex">
            <span className="inline-block h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(250,204,21,0.8)]" />
            <span>{labels.results}</span>
            <span className="text-border">·</span>
            <span className="text-amber-300/90">{labels.statIllustrated}</span>
          </div>
        </div>

        {/* Collapsible Advanced Filters Drawer */}
        {showFilters && (
          <div className="mt-2.5 space-y-2.5 border-t border-border/60 pt-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={labels.allSets}
                value={current.set ?? ""}
                onChange={(event) => navigateWith({ set: event.target.value })}
                className="h-9 max-w-[190px] rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
              >
                <option value="">{labels.allSets}</option>
                {sets.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>

              {rarities.length > 0 && (
                <select
                  aria-label={labels.allRarities}
                  value={current.rarity ?? ""}
                  onChange={(event) => navigateWith({ rarity: event.target.value })}
                  className="h-9 max-w-[140px] rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
                >
                  <option value="">{labels.allRarities}</option>
                  {rarities.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              )}

              {years.length > 0 && (
                <select
                  aria-label={labels.allYears}
                  value={current.year ?? ""}
                  onChange={(event) => navigateWith({ year: event.target.value })}
                  className="h-9 rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
                >
                  <option value="">{labels.allYears}</option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              )}

              {languages.length > 1 && (
                <select
                  aria-label={labels.allLanguages}
                  value={current.language ?? ""}
                  onChange={(event) => navigateWith({ language: event.target.value })}
                  className="h-9 rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
                >
                  <option value="">{labels.allLanguages}</option>
                  {languages.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang.toUpperCase()}
                    </option>
                  ))}
                </select>
              )}

              {regions.length > 1 && (
                <select
                  aria-label={labels.allRegions}
                  value={current.region ?? ""}
                  onChange={(event) => navigateWith({ region: event.target.value })}
                  className="h-9 rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
                >
                  <option value="">{labels.allRegions}</option>
                  {regions.map((region) => (
                    <option key={region} value={region}>
                      {region}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label={labels.sortDefault}
                value={current.sort ?? "default"}
                onChange={(event) => navigateWith({ sort: event.target.value })}
                className="h-9 rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
              >
                <option value="default">{labels.sortDefault}</option>
                <option value="setOrder">{labels.sortSetOrder}</option>
                <option value="newest">{labels.sortNewest}</option>
                <option value="number">{labels.sortNumber}</option>
                <option value="name">{labels.sortName}</option>
              </select>

              <button
                type="button"
                aria-pressed={current.images === "1"}
                onClick={() => navigateWith({ images: current.images === "1" ? "" : "1" })}
                className={`h-9 rounded-xl border px-3 text-xs font-bold transition-colors ${
                  current.images === "1"
                    ? "border-amber-400 bg-amber-400/20 text-amber-200"
                    : "border-border bg-background/80 text-muted-foreground hover:border-amber-400/50 hover:text-foreground"
                }`}
              >
                {labels.onlyWithImages}
              </button>
              <button
                type="button"
                aria-pressed={current.priced === "1"}
                onClick={() => navigateWith({ priced: current.priced === "1" ? "" : "1" })}
                className={`h-9 rounded-xl border px-3 text-xs font-bold transition-colors ${
                  current.priced === "1"
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                    : "border-border bg-background/80 text-muted-foreground hover:border-emerald-400/50 hover:text-foreground"
                }`}
              >
                {labels.onlyWithPrice}
              </button>
            </div>

            {/* One-Click Quick Filter Buttons: Rarity Tiers, Regions & Eras */}
            <div className="flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-2">
              {(
                [
                  {
                    key: "prism",
                    label: labels.rarityPrism,
                    activeCls: "border-amber-300 bg-amber-400/25 text-amber-200",
                  },
                  {
                    key: "ultra",
                    label: labels.rarityUltra,
                    activeCls: "border-fuchsia-400 bg-fuchsia-500/25 text-fuchsia-200",
                  },
                  {
                    key: "super",
                    label: labels.raritySuper,
                    activeCls: "border-sky-400 bg-sky-500/25 text-sky-200",
                  },
                  {
                    key: "rare",
                    label: labels.rarityRare,
                    activeCls: "border-orange-400 bg-orange-500/25 text-orange-200",
                  },
                  {
                    key: "promo",
                    label: labels.rarityPromo,
                    activeCls: "border-emerald-400 bg-emerald-500/25 text-emerald-200",
                  },
                ] as const
              ).map((btn) => {
                const active = current.rarityGroup === btn.key;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => navigateWith({ rarityGroup: active ? "" : btn.key, rarity: "" })}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? btn.activeCls
                        : "border-border/70 bg-background/60 text-muted-foreground hover:border-amber-400/50 hover:text-foreground"
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}

              <span aria-hidden="true" className="mx-1 h-4 w-px bg-border/80" />

              {(
                [
                  { key: "JP", label: "JP" },
                  { key: "FR", label: "FR" },
                ] as const
              ).map((reg) => {
                const active = current.region === reg.key;
                return (
                  <button
                    key={reg.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => navigateWith({ region: active ? "" : reg.key })}
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-extrabold transition-colors ${
                      active
                        ? "border-amber-400 bg-amber-400/25 text-amber-200"
                        : "border-border/70 bg-background/60 text-muted-foreground hover:border-amber-400/50 hover:text-foreground"
                    }`}
                  >
                    {reg.label}
                  </button>
                );
              })}

              <span aria-hidden="true" className="mx-1 h-4 w-px bg-border/80" />

              {(
                [
                  { key: "vintage", label: labels.eraVintage },
                  { key: "2000s", label: labels.era2000s },
                  { key: "arcade", label: labels.eraArcade },
                  { key: "modern", label: labels.eraModern },
                ] as const
              ).map((eraBtn) => {
                const active = current.era === eraBtn.key;
                return (
                  <button
                    key={eraBtn.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => navigateWith({ era: active ? "" : eraBtn.key, year: "" })}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? "border-sky-400 bg-sky-500/25 text-sky-200"
                        : "border-border/70 bg-background/60 text-muted-foreground hover:border-sky-400/50 hover:text-foreground"
                    }`}
                  >
                    {eraBtn.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active filter removable chips */}
        {hasAnyFilter && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
            <span className="text-[11px] font-semibold text-muted-foreground">
              {filteredTotal.toLocaleString(locale)} · {illustratedTotal.toLocaleString(locale)}{" "}
              {tCard("illustratedShort")}
            </span>
            {activeChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => navigateWith(chip.clear)}
                className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 transition-colors hover:bg-amber-500/25"
              >
                <span>{chip.label}</span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
            <Link
              href="/wiki/cards"
              prefetch={false}
              className="ml-auto text-[11px] font-semibold text-muted-foreground hover:text-amber-300"
            >
              {labels.reset}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
