"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type {
  InterviewDecade,
  InterviewIndexEntry,
  InterviewRole,
  InterviewSourceCategory,
} from "@/lib/interview-types";
import { assetUrl } from "@/lib/assets";

type SortMode = "date-desc" | "date-asc" | "title-asc" | "ja-first";

const ROLES = [
  "all",
  "auteur",
  "seiyu",
  "animateur",
  "editeur",
  "musique",
  "autre",
] as const satisfies ReadonlyArray<"all" | InterviewRole>;

const DECADES = [
  "all",
  "1980s",
  "1990s",
  "2000s",
  "2010s",
  "2020s",
  "unknown",
] as const satisfies ReadonlyArray<"all" | InterviewDecade>;

const SOURCE_CATEGORIES = [
  "all",
  "databook",
  "magazine",
  "web",
  "video",
  "manga",
  "other",
] as const satisfies ReadonlyArray<"all" | InterviewSourceCategory>;

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

/** Month name from the platform calendar data (`fr` for the search haystack, the reader's locale for display). */
function monthName(locale: string, month: number): string {
  return new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2000, month - 1, 1)),
  );
}

const tabBtn =
  "inline-flex min-h-10 shrink-0 snap-start items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors";
const tabActive = "border-dbz-orange bg-dbz-orange/15 text-white";
const tabIdle =
  "border-white/10 bg-white/[0.03] text-white/65 hover:border-dbz-orange/40 hover:text-white";

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formattedIsoVariants(item: InterviewIndexEntry): string {
  if (!item.year) return "";
  const y = String(item.year);
  if (!item.month) return y;
  const mm = String(item.month).padStart(2, "0");
  return `${y}-${mm} ${mm}/${y} ${monthName("fr", item.month)} ${y}`;
}

export function InterviewsAtlas({ interviews }: { interviews: InterviewIndexEntry[] }) {
  const t = useTranslations("wiki.interviews.atlas");
  const locale = useLocale();
  const [titleQuery, setTitleQuery] = useState("");
  const [contentQuery, setContentQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | InterviewRole>("all");
  const [decadeFilter, setDecadeFilter] = useState<"all" | InterviewDecade>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [staffFilter, setStaffFilter] = useState<string>("all");
  const [sourceCatFilter, setSourceCatFilter] = useState<"all" | InterviewSourceCategory>("all");
  const [onlyJa, setOnlyJa] = useState(false);
  const [onlyVideo, setOnlyVideo] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("date-desc");
  const [fullTextHits, setFullTextHits] = useState<
    Record<string, { score: number; hitCount: number; snippet: string | null }>
  >({});
  const [isSearchingText, setIsSearchingText] = useState(false);

  useEffect(() => {
    const trimmed = contentQuery.trim();
    if (trimmed.length < 2) {
      setFullTextHits({});
      setIsSearchingText(false);
      return;
    }

    const ctrl = new AbortController();
    setIsSearchingText(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/interviews/search?q=${encodeURIComponent(trimmed)}`, {
          signal: ctrl.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          matches?: Array<{
            slug: string;
            score: number;
            hitCount: number;
            snippet: string | null;
          }>;
        };
        if (ctrl.signal.aborted) return;
        const map: Record<string, { score: number; hitCount: number; snippet: string | null }> = {};
        for (const m of data.matches ?? []) {
          map[m.slug] = { score: m.score, hitCount: m.hitCount, snippet: m.snippet };
        }
        setFullTextHits(map);
      } catch {
        // Ignore abort / network errors
      } finally {
        if (!ctrl.signal.aborted) setIsSearchingText(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [contentQuery]);

  const stats = useMemo(() => {
    let ja = 0;
    let en = 0;
    let fr = 0;
    let yt = 0;
    for (const item of interviews) {
      if (item.hasJa) ja++;
      if (item.hasEn) en++;
      if (item.hasFr) fr++;
      if (item.youtubeUrl || item.localVideoUrl) yt++;
    }
    return { total: interviews.length, ja, en, fr, yt };
  }, [interviews]);

  const availableYears = useMemo(() => {
    const counts = new Map<number, number>();
    for (const item of interviews) {
      if (item.year) counts.set(item.year, (counts.get(item.year) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[0] - a[0]);
  }, [interviews]);

  const availableStaff = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of interviews) {
      for (const p of item.participants) {
        const name = p.name.trim();
        if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"),
    );
  }, [interviews]);

  const hasActiveFilters =
    titleQuery.trim().length > 0 ||
    contentQuery.trim().length > 0 ||
    roleFilter !== "all" ||
    decadeFilter !== "all" ||
    yearFilter !== "all" ||
    monthFilter !== "all" ||
    staffFilter !== "all" ||
    sourceCatFilter !== "all" ||
    onlyJa ||
    onlyVideo;

  const resetAllFilters = () => {
    setTitleQuery("");
    setContentQuery("");
    setRoleFilter("all");
    setDecadeFilter("all");
    setYearFilter("all");
    setMonthFilter("all");
    setStaffFilter("all");
    setSourceCatFilter("all");
    setOnlyJa(false);
    setOnlyVideo(false);
  };

  const filtered = useMemo(() => {
    const titleTokens = norm(titleQuery).split(/\s+/).filter(Boolean);
    const hasContentQuery = contentQuery.trim().length >= 2;

    const matches = interviews
      .map((item) => {
        if (roleFilter !== "all" && item.primaryRole !== roleFilter) return null;
        if (decadeFilter !== "all" && item.decade !== decadeFilter) return null;
        if (yearFilter === "unknown" && item.year !== null) return null;
        if (
          yearFilter !== "all" &&
          yearFilter !== "unknown" &&
          String(item.year ?? "") !== yearFilter
        )
          return null;
        if (monthFilter !== "all" && String(item.month ?? "") !== monthFilter) return null;
        if (
          staffFilter !== "all" &&
          !item.participants.some((p) => p.name.trim().toLowerCase() === staffFilter.toLowerCase())
        ) {
          return null;
        }
        if (sourceCatFilter !== "all" && (item.sourceCategory ?? "other") !== sourceCatFilter)
          return null;
        if (onlyJa && !item.hasJa) return null;
        if (onlyVideo && !item.youtubeUrl && !item.localVideoUrl) return null;

        let score = 0;

        if (titleTokens.length > 0) {
          const titleHay = norm(`${item.titleFr} ${item.titleEn} ${item.titleJa ?? ""}`);
          const dateHay = norm(`${item.date ?? ""} ${formattedIsoVariants(item)}`);
          const metaHay = norm(
            `${item.publication} ${item.participants.map((p) => p.name).join(" ")} ${item.topics.join(" ")}`,
          );
          const combined = `${titleHay} ${dateHay} ${metaHay}`;
          if (!titleTokens.every((token) => combined.includes(token))) return null;
          for (const token of titleTokens) {
            if (titleHay.includes(token)) score += 12;
            if (dateHay.includes(token)) score += 8;
            if (metaHay.includes(token)) score += 4;
          }
        }

        const textHit = fullTextHits[item.slug];
        if (hasContentQuery) {
          if (!isSearchingText && !textHit) return null;
          if (textHit) score += textHit.score;
        }

        return {
          item,
          score,
          snippet: textHit?.snippet ?? null,
          hitCount: textHit?.hitCount ?? 0,
        };
      })
      .filter(
        (
          x,
        ): x is {
          item: InterviewIndexEntry;
          score: number;
          snippet: string | null;
          hitCount: number;
        } => x !== null,
      );

    matches.sort((a, b) => {
      if ((titleTokens.length > 0 || hasContentQuery) && b.score !== a.score) {
        return b.score - a.score;
      }
      if (sortMode === "date-asc") return (a.item.year ?? 9999) - (b.item.year ?? 9999);
      if (sortMode === "title-asc")
        return (a.item.titleFr || a.item.titleEn).localeCompare(
          b.item.titleFr || b.item.titleEn,
          "fr",
        );
      if (sortMode === "ja-first") {
        const d = (b.item.hasJa ? 1 : 0) - (a.item.hasJa ? 1 : 0);
        if (d !== 0) return d;
      }
      const dy = (b.item.year ?? 0) - (a.item.year ?? 0);
      if (dy !== 0) return dy;
      return (b.item.month ?? 0) - (a.item.month ?? 0);
    });

    return matches;
  }, [
    interviews,
    titleQuery,
    contentQuery,
    roleFilter,
    decadeFilter,
    yearFilter,
    monthFilter,
    staffFilter,
    sourceCatFilter,
    onlyJa,
    onlyVideo,
    sortMode,
    fullTextHits,
    isSearchingText,
  ]);

  return (
    <div className="space-y-6">
      {/* Statistiques compactes */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <div className="text-[10px] uppercase tracking-wider text-white/50">
            {t("statRecords")}
          </div>
          <div className="mt-0.5 text-xl font-black text-white">{stats.total}</div>
        </div>
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-wider text-amber-300/80">
            {t("statJa")}
          </div>
          <div className="mt-0.5 text-xl font-black text-amber-300">{stats.ja}</div>
        </div>
        <div className="rounded-xl border border-sky-500/25 bg-sky-500/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-wider text-sky-300/80">{t("statEn")}</div>
          <div className="mt-0.5 text-xl font-black text-sky-300">{stats.en}</div>
        </div>
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-wider text-emerald-300/80">
            {t("statFr")}
          </div>
          <div className="mt-0.5 text-xl font-black text-emerald-300">{stats.fr}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-xl border border-rose-500/25 bg-rose-500/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-wider text-rose-300/80">
            {t("statVideo")}
          </div>
          <div className="mt-0.5 text-xl font-black text-rose-300">{stats.yt}</div>
        </div>
      </div>

      {/* Double champ de recherche + menus déroulants précis + boutons rapides */}
      <div className="space-y-3 rounded-2xl border border-white/10 bg-black/40 p-4 backdrop-blur-md">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="relative min-w-0">
            <label htmlFor="interview-title-search" className="sr-only">
              {t("titleSearch")}
            </label>
            <input
              id="interview-title-search"
              type="search"
              enterKeyHint="search"
              aria-label={t("titleSearch")}
              value={titleQuery}
              onChange={(e) => setTitleQuery(e.target.value)}
              placeholder={t("titlePlaceholder")}
              className="min-h-11 w-full rounded-lg border border-dbz-border bg-dbz-bg px-3.5 py-2 pr-14 text-sm text-white placeholder-white/45 focus:border-dbz-orange focus:outline-none"
            />
            {titleQuery && (
              <button
                type="button"
                onClick={() => setTitleQuery("")}
                className="absolute right-3 top-3 text-xs text-white/50 hover:text-white"
              >
                {t("clear")}
              </button>
            )}
          </div>

          <div className="relative min-w-0">
            <label htmlFor="interview-content-search" className="sr-only">
              {t("contentSearch")}
            </label>
            <input
              id="interview-content-search"
              type="search"
              enterKeyHint="search"
              aria-label={t("contentSearch")}
              value={contentQuery}
              onChange={(e) => setContentQuery(e.target.value)}
              placeholder={t("contentPlaceholder")}
              className="min-h-11 w-full rounded-lg border border-dbz-border bg-dbz-bg px-3.5 py-2 pr-14 text-sm text-white placeholder-white/45 focus:border-dbz-orange focus:outline-none"
            />
            {contentQuery && (
              <button
                type="button"
                onClick={() => setContentQuery("")}
                className="absolute right-3 top-3 text-xs text-white/50 hover:text-white"
              >
                {t("clear")}
              </button>
            )}
          </div>
        </div>

        {/* Sélecteurs précis : Année, Mois, Staff, Type de source, Tri */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label={t("yearFilter")}
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="min-h-10 rounded-lg border border-dbz-border bg-dbz-bg px-3 py-2 text-xs text-white focus:border-dbz-orange focus:outline-none"
          >
            <option value="all">{t("allYears")}</option>
            {availableYears.map(([y, c]) => (
              <option key={y} value={String(y)}>
                {y} ({c})
              </option>
            ))}
            <option value="unknown">{t("unknownDate")}</option>
          </select>

          <select
            aria-label={t("monthFilter")}
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="min-h-10 rounded-lg border border-dbz-border bg-dbz-bg px-3 py-2 text-xs text-white focus:border-dbz-orange focus:outline-none"
          >
            <option value="all">{t("allMonths")}</option>
            {MONTHS.map((month) => {
              const name = monthName(locale, month);
              return (
                <option key={month} value={String(month)}>
                  {name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)}
                </option>
              );
            })}
          </select>

          <select
            aria-label={t("staffFilter")}
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="min-h-10 rounded-lg border border-dbz-border bg-dbz-bg px-3 py-2 text-xs text-white focus:border-dbz-orange focus:outline-none"
          >
            <option value="all">{t("allStaff")}</option>
            {availableStaff.map(([name, c]) => (
              <option key={name} value={name}>
                {name} ({c})
              </option>
            ))}
          </select>

          <select
            aria-label={t("sourceFilter")}
            value={sourceCatFilter}
            onChange={(e) => setSourceCatFilter(e.target.value as "all" | InterviewSourceCategory)}
            className="min-h-10 rounded-lg border border-dbz-border bg-dbz-bg px-3 py-2 text-xs text-white focus:border-dbz-orange focus:outline-none"
          >
            {SOURCE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {t(`sources.${cat}`)}
              </option>
            ))}
          </select>

          <select
            aria-label={t("sort")}
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="min-h-10 rounded-lg border border-dbz-border bg-dbz-bg px-3 py-2 text-xs text-white focus:border-dbz-orange focus:outline-none"
          >
            <option value="date-desc">{t("sortDateDesc")}</option>
            <option value="date-asc">{t("sortDateAsc")}</option>
            <option value="ja-first">{t("sortJaFirst")}</option>
            <option value="title-asc">{t("sortTitle")}</option>
          </select>
        </div>

        {/* Boutons rapides par rôle */}
        <div
          className="-mx-1 flex snap-x snap-mandatory gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]"
          role="group"
          aria-label={t("roleFilter")}
        >
          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`${tabBtn} ${roleFilter === r ? tabActive : tabIdle}`}
            >
              {t(`roles.${r}`)}
            </button>
          ))}
        </div>

        {/* Boutons rapides par décennie + options VO/Vidéo */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {DECADES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDecadeFilter(d)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  decadeFilter === d
                    ? "border-dbz-orange/60 bg-dbz-orange/15 text-dbz-orange"
                    : "border-white/10 bg-white/[0.02] text-white/60 hover:text-white"
                }`}
              >
                {t(`decades.${d}`)}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setOnlyJa((v) => !v)}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                onlyJa
                  ? "border-amber-400/60 bg-amber-400/15 text-amber-300"
                  : "border-white/10 bg-white/[0.02] text-white/60 hover:text-white"
              }`}
            >
              {t("onlyJa")}
            </button>

            <button
              type="button"
              onClick={() => setOnlyVideo((v) => !v)}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                onlyVideo
                  ? "border-rose-400/60 bg-rose-400/15 text-rose-300"
                  : "border-white/10 bg-white/[0.02] text-white/60 hover:text-white"
              }`}
            >
              {t("onlyVideo")}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-white/75 hover:border-dbz-orange/50 hover:text-white"
              >
                {t("reset")}
              </button>
            )}
          </div>

          <p
            aria-live="polite"
            className="text-[11px] tabular-nums uppercase tracking-wider text-dbz-orange/85"
          >
            {isSearchingText
              ? t("resultsSearching", { shown: filtered.length, total: interviews.length })
              : t("results", { shown: filtered.length, total: interviews.length })}
          </p>
        </div>
      </div>

      {/* Grille inspirée des couvertures Databooks */}
      {filtered.length === 0 ? (
        <p className="py-12 text-center text-sm italic text-white/50">
          {titleQuery.trim() || contentQuery.trim() ? t("emptyQuery") : t("emptyFilters")}
        </p>
      ) : (
        <div className="reveal-grid grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map(({ item, snippet, hitCount }) => (
            <Link
              key={item.slug}
              href={`/wiki/interviews/${item.slug}`}
              className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-dbz-bg"
            >
              <div className="ki-card relative aspect-[3/4] overflow-hidden rounded-lg bg-dbz-card shadow-lg ring-1 ring-white/[0.08] transition-all duration-300 group-hover:ring-dbz-orange/60 group-hover:shadow-dbz-orange/20">
                {item.image ? (
                  <img
                    src={item.image.startsWith("http") ? item.image : assetUrl(item.image)}
                    alt={item.titleFr || item.titleEn}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-orange-950/40 via-dbz-card to-black p-3 text-center">
                    <span className="text-xs font-bold uppercase tracking-wider text-dbz-orange/80">
                      {item.publication}
                    </span>
                    {item.year && (
                      <span className="text-lg font-black text-white/30">{item.year}</span>
                    )}
                  </div>
                )}

                <span className="absolute left-1.5 top-1.5 z-20 max-w-[85%] truncate rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-dbz-orange backdrop-blur">
                  {t(`roles.${item.primaryRole}`)}
                </span>

                <div className="absolute bottom-1.5 left-1.5 z-20 flex flex-wrap gap-1 text-[9px] font-bold uppercase">
                  {item.hasJa && (
                    <span className="rounded bg-amber-400/90 px-1.5 py-0.5 text-black">
                      {t("badgeJa")}
                    </span>
                  )}
                  {item.hasEn && (
                    <span className="rounded bg-sky-400/90 px-1.5 py-0.5 text-black">
                      {t("badgeEn")}
                    </span>
                  )}
                  {item.hasFr && (
                    <span className="rounded bg-emerald-400/90 px-1.5 py-0.5 text-black">
                      {t("badgeFr")}
                    </span>
                  )}
                  {(item.youtubeUrl || item.localVideoUrl) && (
                    <span className="rounded bg-rose-500/95 px-1.5 py-0.5 text-white">
                      {t("badgeVideo")}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-2 px-0.5">
                <p className="line-clamp-2 font-display text-[13px] font-semibold leading-snug text-white/95 transition-colors group-hover:text-dbz-orange">
                  {item.titleFr || item.titleEn}
                </p>
                {item.titleJa && (
                  <p lang="ja" className="mt-0.5 truncate font-jp text-[11px] text-dbz-yellow/75">
                    {item.titleJa}
                  </p>
                )}
                <p className="mt-0.5 truncate text-[11px] text-white/55">
                  {item.date ?? (item.year ? String(item.year) : t("unknownDate"))} ·{" "}
                  {item.publication}
                </p>
                {snippet && (
                  <p className="mt-1 line-clamp-2 rounded border border-dbz-orange/25 bg-dbz-orange/[0.06] px-2 py-1 text-[11px] leading-snug text-white/80">
                    {hitCount > 0 && (
                      <span className="mr-1 font-bold text-dbz-orange">{hitCount}×</span>
                    )}
                    {snippet}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
