"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import {
  Bulle,
  Couches,
  Flamme,
  PlancheManga,
  Presse,
  Rafraichir,
  Recherche,
  Trophee,
  Tv,
  type ProprietesIcone,
} from "@aphrody/shenron-ui/icones";
import {
  NEWS_CATEGORIES,
  NEWS_CATEGORY_META,
  QUICK_NEWS_QUERIES,
  type NewsCategory,
  type NewsLanguage,
  type NewsSearchItem,
  type NewsSourceKind,
} from "@/lib/news-types";
import { assetUrl } from "@/lib/assets";
import { LOCALES_INFO } from "@/lib/i18n/types";
import { onTablistKeyDown } from "@/lib/tablist-keys";

type SortMode = "date-desc" | "date-asc" | "relevance";
type HubTab = "news" | "discussions";

const PAGE_SIZE = 12;
/** Language filter options, in the order the select lists them. */
const NEWS_LANGUAGES: readonly NewsLanguage[] = ["fr", "en", "ja"];

const CATEGORY_ICONS: Record<NewsCategory, (p: ProprietesIcone) => ReactNode> = {
  games: Flamme,
  figures: Trophee,
  manga: PlancheManga,
  anime: Tv,
  cards: Couches,
  events: Presse,
};

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const pillBase =
  "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer";
const pillActive = "border-dbz-orange bg-dbz-orange/15 text-white";
const pillIdle =
  "border-white/10 bg-white/[0.03] text-white/70 hover:border-dbz-orange/40 hover:text-white";

export function NewsSearchExplorer({
  initialItems,
  discussionsCount = 0,
  discussionsSlot,
}: {
  initialItems: NewsSearchItem[];
  discussionsCount?: number;
  discussionsSlot?: ReactNode;
}) {
  const t = useTranslations("news.explorer");
  const tc = useTranslations("common");
  const tn = useTranslations("news");
  const format = useFormatter();
  const [hubTab, setHubTab] = useState<HubTab>("news");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | NewsCategory>("all");
  const [source, setSource] = useState<"all" | NewsSourceKind>("all");
  const [language, setLanguage] = useState<"all" | NewsLanguage>("all");
  const [year, setYear] = useState<string>("all");
  const [sort, setSort] = useState<SortMode>("date-desc");
  const [page, setPage] = useState(1);

  const [liveExtra, setLiveExtra] = useState<NewsSearchItem[]>([]);
  const [refreshingLive, setRefreshingLive] = useState(false);
  const [remoteItems, setRemoteItems] = useState<NewsSearchItem[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const trimmedQuery = query.trim();

  const refreshLiveSources = async () => {
    setRefreshingLive(true);
    try {
      const res = await fetch("/api/news/live");
      if (!res.ok) return;
      const data = (await res.json()) as { items?: NewsSearchItem[] };
      if (Array.isArray(data.items)) {
        setLiveExtra(data.items);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setRefreshingLive(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [trimmedQuery, category, source, language, year, sort]);

  useEffect(() => {
    if (trimmedQuery.length < 2) {
      setRemoteItems(null);
      setIsSearching(false);
      return;
    }

    const ctrl = new AbortController();
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          q: trimmedQuery,
          limit: "250",
          sort: sort === "date-asc" ? "date-asc" : "relevance",
        });
        const res = await fetch(`/api/news/search?${params.toString()}`, {
          signal: ctrl.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: NewsSearchItem[] };
        if (!ctrl.signal.aborted && Array.isArray(data.items)) {
          setRemoteItems(data.items);
        }
      } catch {
        // Ignore aborted or transient fetch errors
      } finally {
        if (!ctrl.signal.aborted) setIsSearching(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [trimmedQuery, sort]);

  const mergedInitial = useMemo(() => {
    if (liveExtra.length === 0) return initialItems;
    const seen = new Set(initialItems.map((item) => item.slug));
    return [...liveExtra.filter((item) => !seen.has(item.slug)), ...initialItems];
  }, [initialItems, liveExtra]);

  const basePool = useMemo(() => {
    if (trimmedQuery.length >= 2 && remoteItems !== null) {
      return remoteItems;
    }
    if (trimmedQuery.length >= 2) {
      const tokens = norm(trimmedQuery)
        .split(/\s+/)
        .filter((tok) => tok.length >= 2);
      if (tokens.length > 0) {
        return mergedInitial.filter((item) => {
          const hay = norm(`${item.title} ${item.excerpt} ${item.tags.join(" ")}`);
          return tokens.every((tok) => hay.includes(tok));
        });
      }
    }
    return mergedInitial;
  }, [mergedInitial, remoteItems, trimmedQuery]);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const item of basePool) {
      if (item.year) years.add(item.year);
    }
    return [...years].sort((a, b) => b - a);
  }, [basePool]);

  const categoryCounts = useMemo(() => {
    const counts: Record<NewsCategory, number> = {
      games: 0,
      figures: 0,
      manga: 0,
      anime: 0,
      cards: 0,
      events: 0,
    };
    for (const item of basePool) {
      if (source !== "all" && item.source !== source) continue;
      if (language !== "all" && (item.language ?? "fr") !== language) continue;
      if (year !== "all" && String(item.year ?? "") !== year) continue;
      for (const c of item.categories) {
        counts[c]++;
      }
    }
    return counts;
  }, [basePool, source, language, year]);

  const filtered = useMemo(() => {
    const list = basePool.filter((item) => {
      if (source !== "all" && item.source !== source) return false;
      if (language !== "all" && (item.language ?? "fr") !== language) return false;
      if (year !== "all" && String(item.year ?? "") !== year) return false;
      if (category !== "all" && !item.categories.includes(category)) return false;
      return true;
    });

    if (sort === "relevance" && trimmedQuery.length >= 2) {
      return [...list].sort(
        (a, b) => (b.score ?? 0) - (a.score ?? 0) || b.publishedIso.localeCompare(a.publishedIso),
      );
    }
    if (sort === "date-asc") {
      return [...list].sort(
        (a, b) => a.publishedIso.localeCompare(b.publishedIso) || a.slug.localeCompare(b.slug),
      );
    }
    return [...list].sort(
      (a, b) => b.publishedIso.localeCompare(a.publishedIso) || b.slug.localeCompare(a.slug),
    );
  }, [basePool, source, language, year, category, sort, trimmedQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const hasActiveFilters =
    trimmedQuery.length > 0 ||
    category !== "all" ||
    source !== "all" ||
    language !== "all" ||
    year !== "all";

  return (
    <section
      aria-labelledby="news-explorer-heading"
      className="mt-8 rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-6"
    >
      {discussionsSlot && (
        <div
          role="tablist"
          aria-label={t("hubSections")}
          onKeyDown={onTablistKeyDown}
          className="mb-5 flex flex-wrap items-center gap-2 border-b border-white/10 pb-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={hubTab === "news"}
            onClick={() => setHubTab("news")}
            className={`${pillBase} ${hubTab === "news" ? pillActive : pillIdle}`}
          >
            <Presse size={15} aria-hidden="true" />
            <span>{t("tabNews")}</span>
            <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] tabular-nums">
              {mergedInitial.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={hubTab === "discussions"}
            onClick={() => setHubTab("discussions")}
            className={`${pillBase} ${hubTab === "discussions" ? pillActive : pillIdle}`}
          >
            <Bulle size={15} aria-hidden="true" />
            <span>{t("tabDiscussions")}</span>
            {discussionsCount > 0 && (
              <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] tabular-nums">
                {discussionsCount}
              </span>
            )}
          </button>
        </div>
      )}

      {hubTab === "discussions" && discussionsSlot ? (
        <div>{discussionsSlot}</div>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="news-explorer-heading"
                className="flex items-center gap-2 text-lg font-bold text-white sm:text-xl"
              >
                <Presse size={20} className="text-dbz-orange" aria-hidden="true" />
                <span>{t("heading")}</span>
              </h2>
              <p className="text-sm text-white/65">{t("intro")}</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void refreshLiveSources()}
                disabled={refreshingLive}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-orange/50 hover:text-white disabled:opacity-50"
              >
                <Rafraichir
                  size={14}
                  className={refreshingLive ? "animate-spin" : ""}
                  aria-hidden="true"
                />
                {refreshingLive ? t("refreshing") : t("refresh")}
              </button>
              <span className="text-xs font-medium tabular-nums text-white/60">
                {isSearching ? t("searching") : t("count", { count: filtered.length })}
              </span>
            </div>
          </div>

          {/* Search input + Source / Language / Year / Sort controls */}
          <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]">
            <div className="relative">
              <label htmlFor="news-search-input" className="sr-only">
                {t("searchLabel")}
              </label>
              <Recherche
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-white/45"
              />
              <input
                id="news-search-input"
                type="search"
                value={query}
                onChange={(e) => {
                  const v = e.target.value;
                  setQuery(v);
                  if (v.trim().length >= 2 && sort === "date-desc") {
                    setSort("relevance");
                  } else if (v.trim().length < 2 && sort === "relevance") {
                    setSort("date-desc");
                  }
                }}
                placeholder={t("searchPlaceholder")}
                className="min-h-11 w-full rounded-xl border border-white/15 bg-black/40 py-2.5 pr-4 pl-10 text-sm text-white placeholder:text-white/40 focus:border-dbz-orange focus:outline-none"
              />
            </div>

            <select
              aria-label={t("filterSource")}
              value={source}
              onChange={(e) => setSource(e.target.value as "all" | NewsSourceKind)}
              className="min-h-11 rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-medium text-white focus:border-dbz-orange focus:outline-none"
            >
              <option value="all">{t("sourceAll")}</option>
              <option value="editorial">{t("sourceEditorial")}</option>
              <option value="external">{t("sourceExternal")}</option>
              <option value="official">{t("sourceOfficial")}</option>
            </select>

            <select
              aria-label={t("filterLanguage")}
              value={language}
              onChange={(e) => setLanguage(e.target.value as "all" | NewsLanguage)}
              className="min-h-11 rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-medium text-white focus:border-dbz-orange focus:outline-none"
            >
              <option value="all">{t("languageAll")}</option>
              {NEWS_LANGUAGES.map((code) => (
                <option key={code} value={code}>
                  {`${LOCALES_INFO[code].nativeName} (${code.toUpperCase()})`}
                </option>
              ))}
            </select>

            <select
              aria-label={t("filterYear")}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="min-h-11 rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-medium text-white focus:border-dbz-orange focus:outline-none"
            >
              <option value="all">{t("yearAll")}</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>

            <select
              aria-label={t("sortLabel")}
              value={sort}
              onChange={(e) => setSort(e.target.value as SortMode)}
              className="min-h-11 rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-medium text-white focus:border-dbz-orange focus:outline-none"
            >
              <option value="date-desc">{t("sortNewest")}</option>
              <option value="date-asc">{t("sortOldest")}</option>
              {trimmedQuery.length >= 2 && <option value="relevance">{t("sortRelevance")}</option>}
            </select>
          </div>

          {/* Category tabs */}
          <div
            role="tablist"
            aria-label={t("categoriesLabel")}
            onKeyDown={onTablistKeyDown}
            className="mt-4 flex flex-wrap gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={category === "all"}
              onClick={() => setCategory("all")}
              className={`${pillBase} ${category === "all" ? pillActive : pillIdle}`}
            >
              <Presse size={14} aria-hidden="true" />
              <span>{t("categoryAll")}</span>
              <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] tabular-nums">
                {basePool.length}
              </span>
            </button>

            {NEWS_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat];
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat)}
                  title={tn(`categories.${cat}.description`)}
                  className={`${pillBase} ${active ? pillActive : pillIdle}`}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{tn(`categories.${cat}.label`)}</span>
                  <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] tabular-nums">
                    {categoryCounts[cat]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Quick topic shortcuts */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-white/45">
              {t("shortcuts")}
            </span>
            {QUICK_NEWS_QUERIES.map((qItem) => (
              <button
                key={qItem.id}
                type="button"
                onClick={() => {
                  setQuery(qItem.query);
                  if (qItem.category) setCategory(qItem.category);
                  setSort("relevance");
                }}
                className="cursor-pointer rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-white/75 transition-colors hover:border-dbz-orange/50 hover:text-white"
              >
                {tn(`quickSearch.${qItem.id}`)}
              </button>
            ))}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCategory("all");
                  setSource("all");
                  setLanguage("all");
                  setYear("all");
                  setSort("date-desc");
                }}
                className="ml-auto cursor-pointer rounded-md border border-rose-400/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
              >
                {t("reset")}
              </button>
            )}
          </div>

          {/* Results grid */}
          {visible.length === 0 ? (
            <div className="mt-6 rounded-xl border border-white/10 bg-black/30 p-8 text-center">
              <p className="text-sm font-medium text-white/80">{t("emptyTitle")}</p>
              <p className="mt-1 text-xs text-white/50">{t("emptyHint")}</p>
            </div>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((item) => {
                const primaryMeta = NEWS_CATEGORY_META[item.primaryCategory];
                const imgSrc = item.image
                  ? item.image.startsWith("http")
                    ? item.image
                    : assetUrl(item.image)
                  : null;
                const cardBody = (
                  <>
                    {imgSrc ? (
                      <div className="aspect-video w-full overflow-hidden border-b border-white/10 bg-black/50">
                        <img
                          src={imgSrc}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-video w-full items-center justify-center border-b border-white/10 bg-gradient-to-br from-dbz-orange/15 via-black/40 to-black/60 px-4 text-center">
                        <span className="text-xs font-bold uppercase tracking-widest text-white/40">
                          {tn(`categories.${item.primaryCategory}.label`)}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${primaryMeta.badgeClass}`}
                        >
                          {tn(`categories.${item.primaryCategory}.short`)}
                        </span>
                        <span className="rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white/80">
                          {(item.language ?? "fr").toUpperCase()}
                        </span>
                        {item.categories.slice(1, 3).map((extra) => (
                          <span
                            key={extra}
                            className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-white/65"
                          >
                            {tn(`categories.${extra}.short`)}
                          </span>
                        ))}
                        <span className="ml-auto text-[11px] text-white/45">
                          {item.year !== null
                            ? format.dateTime(new Date(item.publishedIso), "short")
                            : null}
                        </span>
                      </div>

                      <h3 className="mt-2.5 line-clamp-2 text-sm font-bold leading-snug text-white group-hover:text-dbz-orange">
                        {item.title}
                      </h3>

                      <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-white/65">
                        {item.snippet ?? item.excerpt}
                      </p>

                      <div className="mt-auto flex items-center justify-between pt-3 text-[11px] text-white/45">
                        <span className="truncate">{item.sourceLabel}</span>
                        {item.hasVideo && (
                          <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-white/80">
                            {t("video")}
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                );
                const cardClass =
                  "group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-black/35 transition-colors hover:border-dbz-orange/50 hover:bg-white/[0.04]";
                return item.externalUrl ? (
                  <a
                    key={`${item.source}-${item.slug}`}
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cardClass}
                  >
                    {cardBody}
                  </a>
                ) : (
                  <Link
                    key={`${item.source}-${item.slug}`}
                    href={`/news/${item.slug}`}
                    className={cardClass}
                  >
                    {cardBody}
                  </Link>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-white/70">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-10 cursor-pointer rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 font-semibold disabled:cursor-not-allowed disabled:opacity-40 hover:border-dbz-orange/50"
              >
                {tc("previous")}
              </button>
              <span className="tabular-nums">
                {t("pageOf", { page: safePage, total: totalPages })}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-10 cursor-pointer rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 font-semibold disabled:cursor-not-allowed disabled:opacity-40 hover:border-dbz-orange/50"
              >
                {tc("next")}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
