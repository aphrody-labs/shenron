// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState, useSyncExternalStore } from "react";
import { eraOf } from "@aphrody/shenron-config/chronology";
import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { Overlay } from "@astryxdesign/core/Overlay";
import { Clock, Film, Flame, History, Play, Search, X } from "lucide-react";
import { resolveTvHref, tvMovieSeriesLabel, type TvMovieCard } from "@/lib/tv";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
} from "@/lib/tv-theme";
import { TvPageFrame } from "./TvPageFrame";
import { useTvHost } from "./TvSubNav";

export type { TvMovieCard };

export interface TvMoviesViewProps {
  movies: TvMovieCard[];
  featured: TvMovieCard | null;
}

const subscribeSearch = () => () => {};
const readSeriesSearchParam = () =>
  typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("series") : null;
const serverNull = () => null;

export function TvMoviesView({ movies, featured }: TvMoviesViewProps) {
  const t = useTranslations("tv.movies");
  const tCommon = useTranslations("common");
  const tMedia = useTranslations("mediaPlayback");
  const tCategories = useTranslations("categories");
  const tTv = useTranslations("tv");
  const seriesLabel = (series: string) => tvMovieSeriesLabel(series, tTv);
  const isTvHost = useTvHost();
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const activeTheme = TV_THEME_CONFIG[themeMode];
  const urlSeriesParam = useSyncExternalStore(subscribeSearch, readSeriesSearchParam, serverNull);
  const [selectedSeriesOverride, setSelectedSeriesOverride] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const selectedSeries =
    selectedSeriesOverride ??
    (urlSeriesParam && movies.some((m) => m.series === urlSeriesParam) ? urlSeriesParam : "all");
  const setSelectedSeries = setSelectedSeriesOverride;

  const categories = useMemo(() => {
    const seen = new Map<string, { code: string; label: string; count: number }>();
    for (const m of movies) {
      const existing = seen.get(m.series);
      if (existing) existing.count += 1;
      else
        seen.set(m.series, { code: m.series, label: tvMovieSeriesLabel(m.series, tTv), count: 1 });
    }
    return [{ code: "all", label: tCommon("filterAll"), count: movies.length }, ...seen.values()];
  }, [movies, tCommon, tTv]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return movies.filter((m) => {
      if (selectedSeries !== "all" && m.series !== selectedSeries) return false;
      if (!needle) return true;
      return (
        m.title.toLowerCase().includes(needle) ||
        (m.titleJa?.toLowerCase().includes(needle) ?? false) ||
        tvMovieSeriesLabel(m.series, tTv).toLowerCase().includes(needle) ||
        (m.year !== null && String(m.year).includes(needle))
      );
    });
  }, [movies, query, selectedSeries, tTv]);

  const timelineHrefForSeries = (series: string) => {
    const era = eraOf(series);
    return resolveTvHref(
      isTvHost,
      era && era !== "Autre" ? `/timeline?era=${encodeURIComponent(era)}` : "/timeline",
    );
  };

  return (
    <TvPageFrame active="movies">
      {/* Featured Movie Spotlight */}
      {featured && (
        <section
          aria-labelledby="tv-movies-hero-title"
          style={{
            backgroundColor: activeTheme.surface,
            borderColor: activeTheme.border,
          }}
          className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-2xl border p-5 shadow-sm md:grid-cols-[minmax(0,1fr)_220px] md:p-8"
        >
          <div className="flex flex-col gap-3">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#E4E4E7]">
              <Flame
                className="h-3.5 w-3.5"
                style={{ color: activeTheme.accent }}
                aria-hidden="true"
              />
              <span>{t("featured")}</span>
            </div>
            <h1
              id="tv-movies-hero-title"
              className="text-2xl font-bold tracking-[-0.02em] text-[#F8F9FC] md:text-4xl"
            >
              {featured.title}
            </h1>
            {featured.titleJa && (
              <p className="text-sm text-[#A1A1AA]" lang="ja">
                {featured.titleJa}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA] tabular-nums">
              <span
                style={{
                  backgroundColor: activeTheme.elevated,
                  borderColor: activeTheme.border,
                }}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium text-[#F8F9FC]"
              >
                <Film className="h-3 w-3" aria-hidden="true" />
                {seriesLabel(featured.series)}
              </span>
              {featured.year && <span>{featured.year}</span>}
              {featured.durationMin && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {tMedia("durationMinutes", { minutes: featured.durationMin })}
                </span>
              )}
              {featured.hasVf && (
                <span
                  style={{ color: activeTheme.accent, borderColor: activeTheme.border }}
                  className="rounded border bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] font-semibold"
                >
                  {tMedia("vf")}
                </span>
              )}
              {featured.hasVostfr && (
                <span className="rounded bg-white/[0.08] px-2 py-0.5 font-mono text-[11px] font-medium text-[#F8F9FC]">
                  {tMedia("vostfr")}
                </span>
              )}
            </div>
            {featured.synopsis && (
              <p className="max-w-[66ch] text-sm leading-relaxed text-[#D4D4D8]">
                {featured.synopsis}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Link
                href={resolveTvHref(isTvHost, `/movies/${featured.slug}`)}
                style={{ backgroundColor: activeTheme.accent, color: "#0F0F0F" }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold shadow-sm transition-transform hover:scale-[1.02] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>{t("watch")}</span>
              </Link>
              <Link
                href={timelineHrefForSeries(featured.series)}
                style={{
                  backgroundColor: activeTheme.elevated,
                  borderColor: activeTheme.border,
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium text-[#F8F9FC] transition-colors hover:brightness-125 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <History className="h-4 w-4" aria-hidden="true" />
                <span>{tCategories("chronologie.label")}</span>
              </Link>
            </div>
          </div>

          {featured.poster && (
            <Link
              href={resolveTvHref(isTvHost, `/movies/${featured.slug}`)}
              style={{ borderColor: activeTheme.border }}
              className="relative aspect-[2/3] w-full max-w-[220px] justify-self-center overflow-hidden rounded-xl border bg-black shadow-md"
            >
              <img
                src={featured.poster}
                alt={featured.title}
                className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
              />
            </Link>
          )}
        </section>
      )}

      {/* Filter & Search Toolbar */}
      <section aria-label={t("filterLabel")} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <fieldset
            className="flex flex-wrap items-center gap-2 border-0 p-0"
            aria-label={t("categoriesLabel")}
          >
            {categories.map((cat) => {
              const active = selectedSeries === cat.code;
              return (
                <button
                  key={cat.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedSeries(cat.code)}
                  style={
                    active
                      ? { backgroundColor: activeTheme.accent, color: "#0F0F0F" }
                      : {
                          backgroundColor: activeTheme.surface,
                          borderColor: activeTheme.border,
                        }
                  }
                  className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-xs transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 ${
                    active
                      ? "font-semibold shadow-sm"
                      : "border font-medium text-[#E4E4E7] hover:brightness-125"
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums leading-none ${
                      active ? "bg-black/15 text-[#0F0F0F]" : "bg-white/[0.08] text-[#A1A1AA]"
                    }`}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </fieldset>

          <div className="relative flex w-full items-center sm:w-72">
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#A1A1AA]"
              aria-hidden="true"
            />
            <input
              id="tv-movies-search"
              name="q"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchLabel")}
              style={{
                backgroundColor: activeTheme.surface,
                borderColor: activeTheme.border,
              }}
              className="min-h-10 w-full rounded-full border pl-10 pr-10 text-sm text-[#F8F9FC] placeholder:text-[#A1A1AA] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("clearSearch")}
                className="absolute right-1 inline-flex h-9 w-9 items-center justify-center rounded-full text-[#A1A1AA] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Poster Grid */}
      {filtered.length === 0 ? (
        <div
          style={{
            backgroundColor: activeTheme.surface,
            borderColor: activeTheme.border,
          }}
          className="rounded-2xl border p-8 text-center"
        >
          <p className="text-sm text-[#A1A1AA]">{t("noResults")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {filtered.map((movie) => {
            const watchHref = resolveTvHref(isTvHost, `/movies/${movie.slug}`);
            const chronoHref = timelineHrefForSeries(movie.series);
            return (
              <article
                key={movie.id}
                style={{
                  backgroundColor: activeTheme.surface,
                  borderColor: activeTheme.border,
                }}
                className="group flex flex-col overflow-hidden rounded-xl border transition-transform duration-150 hover:-translate-y-1 hover:brightness-110 [content-visibility:auto] [contain-intrinsic-size:auto_320px]"
              >
                <Overlay
                  showOn="always"
                  scrim="dark"
                  position="bottom"
                  content={
                    <div className="flex w-full items-center justify-between gap-1 px-2.5 pb-2 pt-4 text-[11px] font-medium text-white tabular-nums">
                      <span>{movie.year ?? tTv(`movieKinds.${movie.kind}`)}</span>
                      <span className="flex items-center gap-1">
                        {movie.hasVf && (
                          <span className="rounded bg-black/75 px-1.5 py-0.5">{tMedia("vf")}</span>
                        )}
                        {movie.hasVostfr && (
                          <span className="rounded bg-black/75 px-1.5 py-0.5">
                            {tMedia("vostfr")}
                          </span>
                        )}
                      </span>
                    </div>
                  }
                >
                  <AspectRatio ratio={2 / 3} fit="cover">
                    <Link
                      href={watchHref}
                      className="block h-full w-full overflow-hidden bg-black focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
                    >
                      {movie.poster ? (
                        <img
                          src={movie.poster}
                          alt={movie.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-[#A1A1AA]">
                          <Film className="h-8 w-8" aria-hidden="true" />
                        </div>
                      )}
                    </Link>
                  </AspectRatio>
                </Overlay>
                <div className="flex flex-1 flex-col gap-2 p-3">
                  <Link
                    href={watchHref}
                    className="line-clamp-2 text-sm font-semibold leading-snug text-[#F8F9FC] hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
                  >
                    {movie.title}
                  </Link>
                  <p className="text-xs text-[#A1A1AA] tabular-nums">
                    {seriesLabel(movie.series)}
                    {movie.durationMin
                      ? ` · ${tMedia("durationMinutes", { minutes: movie.durationMin })}`
                      : ""}
                  </p>
                  <div className="mt-auto flex items-center gap-1.5 pt-1">
                    <Link
                      href={watchHref}
                      style={{ backgroundColor: activeTheme.accent, color: "#0F0F0F" }}
                      className="inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold transition-opacity hover:opacity-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                      <span>{t("watch")}</span>
                    </Link>
                    <Link
                      href={chronoHref}
                      aria-label={t("viewInTimeline", { title: movie.title })}
                      title={tCategories("chronologie.label")}
                      style={{
                        backgroundColor: activeTheme.elevated,
                        borderColor: activeTheme.border,
                      }}
                      className="inline-flex min-h-8 items-center justify-center gap-1 rounded-full border px-2.5 text-[11px] font-medium text-[#D4D4D8] transition-colors hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
                    >
                      <History className="h-3 w-3" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">
                        {tCategories("chronologie.label")}
                      </span>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </TvPageFrame>
  );
}
