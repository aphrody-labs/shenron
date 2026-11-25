// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Clapperboard, Clock, Play, Search, X } from "lucide-react";
import { TvSubNav, resolveTvHref, useTvHost } from "./TvSubNav";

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
  const isTvHost = useTvHost();
  const [selectedSeries, setSelectedSeries] = useState<string>("all");
  const [query, setQuery] = useState("");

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
    <div className="min-h-screen bg-dbz-bg pb-20 text-foreground transition-colors duration-200">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 pt-6 lg:px-8">
        <TvSubNav active="movies" />

        {/* Featured Movie Spotlight */}
        {featured && (
          <section
            aria-labelledby="tv-movies-hero-title"
            className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-2xl border border-dbz-border bg-dbz-card p-5 shadow-xs md:grid-cols-[minmax(0,1fr)_220px] md:p-8"
          >
            <div className="flex flex-col gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                À l’affiche · {featured.kindLabel}
              </p>
              <h1
                id="tv-movies-hero-title"
                className="text-2xl font-bold tracking-[-0.02em] text-foreground md:text-4xl"
              >
                {featured.title}
              </h1>
              {featured.titleJa && (
                <p className="text-sm text-muted-foreground" lang="ja">
                  {featured.titleJa}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                <span className="rounded-full border border-dbz-border bg-muted px-3 py-1 font-medium text-foreground">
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
                  <span className="rounded bg-primary/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                    VF
                  </span>
                )}
                {featured.hasVostfr && (
                  <span className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-foreground">
                    VOSTFR
                  </span>
                )}
              </div>
              {featured.synopsis && (
                <p className="max-w-[66ch] text-sm leading-relaxed text-muted-foreground">
                  {featured.synopsis}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <Link
                  href={resolveTvHref(isTvHost, `/movies/${featured.slug}`)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-transform hover:scale-[1.02] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Play size={16} fill="currentColor" aria-hidden="true" />
                  <span>Regarder</span>
                </Link>
                <Link
                  href={resolveTvHref(isTvHost, "/timeline")}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-dbz-border bg-muted/70 px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>Voir dans la chronologie</span>
                </Link>
              </div>
            </div>

            {featured.poster && (
              <Link
                href={resolveTvHref(isTvHost, `/movies/${featured.slug}`)}
                className="relative aspect-[2/3] w-full max-w-[220px] justify-self-center overflow-hidden rounded-xl border border-dbz-border bg-black shadow-md"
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
                    className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-xs font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "bg-primary font-semibold text-primary-foreground"
                        : "border border-dbz-border bg-dbz-card text-foreground/85 hover:bg-muted"
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`tabular-nums ${
                        active ? "text-primary-foreground/80" : "text-muted-foreground"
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
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 text-muted-foreground"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un film, une année…"
                aria-label="Rechercher un film"
                className="min-h-10 w-full rounded-full border border-dbz-border bg-dbz-card pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Effacer la recherche"
                  className="absolute right-1 inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Poster Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dbz-border bg-dbz-card p-8 text-center">
            <p className="text-sm text-muted-foreground">
              Aucun film ne correspond à cette recherche.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filtered.map((movie) => (
              <Link
                key={movie.id}
                href={resolveTvHref(isTvHost, `/movies/${movie.slug}`)}
                className="group flex flex-col overflow-hidden rounded-xl border border-dbz-border bg-dbz-card transition-all duration-150 hover:-translate-y-1 hover:border-primary/50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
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
                    <div className="grid h-full w-full place-items-center text-muted-foreground">
                      <Clapperboard size={32} aria-hidden="true" />
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-2.5 pb-2 pt-8 text-[11px] font-medium text-white tabular-nums">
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
                  <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                    {movie.title}
                  </h2>
                  <p className="mt-auto text-xs text-muted-foreground tabular-nums">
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
