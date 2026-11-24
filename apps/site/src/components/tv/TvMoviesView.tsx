// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Clapperboard, Clock, Play, Search, X } from "lucide-react";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
} from "@/lib/tv-theme";

export interface TvMovieCard {
  id: number;
  slug: string;
  title: string;
  titleJa?: string | null;
  series: string;
  seriesLabel: string;
  kindLabel: string;
  year: number | null;
  durationMin: number | null;
  synopsis?: string | null;
  poster?: string | null;
  hasVf: boolean;
  hasVostfr: boolean;
}

export interface TvMoviesViewProps {
  movies: TvMovieCard[];
  featured: TvMovieCard | null;
}

export function TvMoviesView({ movies, featured }: TvMoviesViewProps) {
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const [selectedSeries, setSelectedSeries] = useState<string>("all");
  const [query, setQuery] = useState("");

  const activeTheme = TV_THEME_CONFIG[themeMode];

  const categories = useMemo(() => {
    const seen = new Map<string, { code: string; label: string; count: number }>();
    for (const m of movies) {
      const existing = seen.get(m.series);
      if (existing) existing.count += 1;
      else seen.set(m.series, { code: m.series, label: m.seriesLabel, count: 1 });
    }
    return [{ code: "all", label: "Tous", count: movies.length }, ...seen.values()];
  }, [movies]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return movies.filter((m) => {
      if (selectedSeries !== "all" && m.series !== selectedSeries) return false;
      if (!needle) return true;
      return (
        m.title.toLowerCase().includes(needle) ||
        (m.titleJa?.toLowerCase().includes(needle) ?? false) ||
        m.seriesLabel.toLowerCase().includes(needle) ||
        (m.year !== null && String(m.year).includes(needle))
      );
    });
  }, [movies, query, selectedSeries]);

  return (
    <div
      data-shenron-theme={themeMode}
      style={{ backgroundColor: activeTheme.bg, backgroundImage: activeTheme.aura }}
      className="min-h-screen text-[#F8F9FC] pb-20 transition-colors duration-300"
    >
      <div className="mx-auto flex max-w-[1680px] flex-col gap-8 px-4 pt-6 lg:px-6">
        {/* Featured Movie Spotlight */}
        {featured && (
          <section
            aria-labelledby="tv-movies-hero-title"
            style={{ backgroundColor: activeTheme.surface, borderColor: activeTheme.border }}
            className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-2xl border p-5 md:grid-cols-[minmax(0,1fr)_240px] md:p-8"
          >
            <div className="flex flex-col gap-3">
              <h1
                id="tv-movies-hero-title"
                className="text-2xl font-bold tracking-[-0.02em] text-[#F8F9FC] md:text-4xl"
              >
                {featured.title}
              </h1>
              {featured.titleJa && (
                <p className="text-sm text-[#B2BBC5]" lang="ja">
                  {featured.titleJa}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#B2BBC5] tabular-nums">
                <span className="rounded-full bg-white/[0.08] px-3 py-1 font-medium text-[#F8F9FC]">
                  {featured.seriesLabel}
                </span>
                {featured.year && <span>{featured.year}</span>}
                {featured.durationMin && (
                  <span className="inline-flex items-center gap-1">
                    <Clock size={13} aria-hidden="true" />
                    {featured.durationMin} min
                  </span>
                )}
                {featured.hasVf && (
                  <span className="rounded bg-white/[0.10] px-2 py-0.5 font-mono text-[11px] text-[#F8F9FC]">
                    VF
                  </span>
                )}
                {featured.hasVostfr && (
                  <span className="rounded bg-white/[0.10] px-2 py-0.5 font-mono text-[11px] text-[#F8F9FC]">
                    VOSTFR
                  </span>
                )}
              </div>
              {featured.synopsis && (
                <p className="max-w-[66ch] text-sm leading-relaxed text-[#D4D8E0]">
                  {featured.synopsis}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <Link
                  href={`/tv/movies/${featured.slug}`}
                  style={{ backgroundColor: activeTheme.accent, color: "#121317" }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-semibold transition-transform hover:scale-[1.02] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
                >
                  <Play size={16} fill="currentColor" aria-hidden="true" />
                  <span>Regarder</span>
                </Link>
                <Link
                  href="/tv/timeline"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/[0.08] px-4 text-sm font-medium text-[#F8F9FC] transition-colors hover:bg-white/[0.15] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
                >
                  <span>Voir dans la chronologie</span>
                </Link>
              </div>
            </div>

            {featured.poster && (
              <Link
                href={`/tv/movies/${featured.slug}`}
                className="relative aspect-[2/3] w-full max-w-[240px] justify-self-center overflow-hidden rounded-xl bg-black ring-1 ring-white/10"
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
        <section aria-label="Filtrer les films" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <fieldset
              className="flex flex-wrap items-center gap-2 border-0 p-0"
              aria-label="Catégories de films"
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
                      active ? { backgroundColor: activeTheme.accent, color: "#121317" } : undefined
                    }
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 ${
                      active
                        ? "font-semibold"
                        : "bg-white/[0.06] text-[#E4E4E7] ring-1 ring-white/[0.08] hover:bg-white/[0.12]"
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`tabular-nums ${active ? "text-[#121317]/75" : "text-[#A1A1AA]"}`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </fieldset>

            <div className="relative flex w-full items-center sm:w-72">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 text-[#A1A1AA]"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un film, une année…"
                aria-label="Rechercher un film"
                className="min-h-[44px] w-full rounded-full bg-white/[0.06] pl-10 pr-10 text-sm text-[#F8F9FC] placeholder:text-[#A1A1AA] ring-1 ring-white/[0.10] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Effacer la recherche"
                  className="absolute right-1 inline-flex h-10 w-10 items-center justify-center rounded-full text-[#A1A1AA] hover:text-white"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Poster Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-8 text-center">
            <p className="text-sm text-[#B2BBC5]">Aucun film ne correspond à cette recherche.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filtered.map((movie) => (
              <Link
                key={movie.id}
                href={`/tv/movies/${movie.slug}`}
                style={{ backgroundColor: activeTheme.surface, borderColor: activeTheme.border }}
                className="group flex flex-col overflow-hidden rounded-xl border transition-transform duration-150 hover:-translate-y-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <div className="relative aspect-[2/3] w-full overflow-hidden bg-black">
                  {movie.poster ? (
                    <img
                      src={movie.poster}
                      alt={movie.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-[#A1A1AA]">
                      <Clapperboard size={32} aria-hidden="true" />
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-2.5 pb-2 pt-8 text-[11px] font-medium tabular-nums">
                    <span>{movie.year ?? movie.kindLabel}</span>
                    <span className="flex items-center gap-1">
                      {movie.hasVf && <span className="rounded bg-black/75 px-1.5 py-0.5">VF</span>}
                      {movie.hasVostfr && (
                        <span className="rounded bg-black/75 px-1.5 py-0.5">VOSTFR</span>
                      )}
                    </span>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <h2 className="line-clamp-2 text-sm font-semibold text-[#F8F9FC] leading-snug">
                    {movie.title}
                  </h2>
                  <p className="mt-auto text-xs text-[#A1A1AA] tabular-nums">
                    {movie.seriesLabel}
                    {movie.durationMin ? ` · ${movie.durationMin} min` : ""}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
