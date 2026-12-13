// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getRarityTheme, isLandscapeDimensions } from "./card-catalog-theme";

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
    language?: string;
    region?: string;
    year?: string;
    images?: string;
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
    sortNewest: string;
    sortNumber: string;
    sortName: string;
    onlyWithImages: string;
    onlyWithPrice: string;
    reset: string;
    quickSearchLoading: string;
    quickSearchEmpty: string;
    quickSearchHint: string;
    results: string;
    statIllustrated: string;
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
    "language",
    "region",
    "year",
    "images",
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
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [queryText, setQueryText] = useState(current.search ?? "");
  const [open, setOpen] = useState(false);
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
  if (current.year) activeChips.push({ label: current.year, clear: { year: "" } });
  if (current.language)
    activeChips.push({ label: current.language.toUpperCase(), clear: { language: "" } });
  if (current.region) activeChips.push({ label: current.region, clear: { region: "" } });
  if (current.images === "1")
    activeChips.push({ label: labels.onlyWithImages, clear: { images: "" } });
  if (current.priced === "1")
    activeChips.push({ label: labels.onlyWithPrice, clear: { priced: "" } });

  const hasAnyFilter = Boolean(
    current.series || activeChips.length > 0 || (current.sort && current.sort !== "default"),
  );

  return (
    <div className="mb-5 space-y-3">
      {/* Series Visual Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={buildUrl(current, { series: "", set: "" })}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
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
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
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
        <div className="ml-auto hidden items-center gap-2 text-xs font-semibold text-muted-foreground xl:flex">
          <span className="inline-block h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(250,204,21,0.8)]" />
          <span>{labels.results}</span>
          <span className="text-border">·</span>
          <span className="text-amber-300/90">{labels.statIllustrated}</span>
        </div>
      </div>

      {/* Sticky Condensed Search + 1-Line Filters */}
      <div className="sticky top-14 z-30 rounded-2xl border border-amber-500/30 bg-card/92 p-3 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.6)] backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          {/* Smart Instant Search Input */}
          <div ref={boxRef} className="relative min-w-[220px] flex-1">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                navigateWith({ search: queryText });
              }}
              className="flex items-center gap-1.5"
            >
              <div className="relative flex-1">
                <input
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
                className="h-10 rounded-xl bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-400 px-3.5 text-xs font-extrabold text-slate-950 shadow-xs transition-[filter,transform] hover:brightness-110 active:scale-[0.98]"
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
                      const rotated = isLandscapeDimensions(
                        item.frontImageWidth,
                        item.frontImageHeight,
                      );
                      return (
                        <li key={item.id}>
                          <Link
                            href={`/wiki/cards/${encodeURIComponent(item.slug)}`}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-3 px-3 py-2 transition-colors hover:bg-amber-500/15"
                          >
                            <div className="relative h-12 w-8 shrink-0 overflow-hidden rounded border border-white/15 bg-slate-900">
                              {item.frontImageUrl ? (
                                <img
                                  src={item.frontImageUrl}
                                  alt={item.displayName}
                                  className={
                                    rotated ? "dbfr-card-img-rotated" : "h-full w-full object-cover"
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

          {/* Compact Filter Selects */}
          <select
            aria-label={labels.allSets}
            value={current.set ?? ""}
            onChange={(event) => navigateWith({ set: event.target.value })}
            className="h-10 max-w-[175px] rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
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
              className="h-10 max-w-[130px] rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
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
              className="h-10 rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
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
              className="h-10 rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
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
              className="h-10 rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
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
            className="h-10 rounded-xl border border-border bg-background/90 px-2.5 text-xs font-semibold text-foreground"
          >
            <option value="default">{labels.sortDefault}</option>
            <option value="newest">{labels.sortNewest}</option>
            <option value="number">{labels.sortNumber}</option>
            <option value="name">{labels.sortName}</option>
          </select>

          {/* One-click toggle pills */}
          <button
            type="button"
            aria-pressed={current.images === "1"}
            onClick={() => navigateWith({ images: current.images === "1" ? "" : "1" })}
            className={`h-10 rounded-xl border px-3 text-xs font-bold transition-colors ${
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
            className={`h-10 rounded-xl border px-3 text-xs font-bold transition-colors ${
              current.priced === "1"
                ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                : "border-border bg-background/80 text-muted-foreground hover:border-emerald-400/50 hover:text-foreground"
            }`}
          >
            {labels.onlyWithPrice}
          </button>
        </div>

        {/* Active filter removable chips */}
        {hasAnyFilter && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
            <span className="text-[11px] font-semibold text-muted-foreground">
              {filteredTotal.toLocaleString(locale)} · {illustratedTotal.toLocaleString(locale)} img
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
