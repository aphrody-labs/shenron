// SPDX-License-Identifier: Apache-2.0
/**
 * Single source of truth for Shenron TV (`tv.dragonballfr.com` / `/tv*`):
 * host detection, canonical URLs, movie series metadata, sorting, and shared view types.
 */

export const TV_ORIGIN = "https://tv.dragonballfr.com";

export type TvSection = "episodes" | "movies" | "timeline";

export interface TvSubNavCounts {
  episodes?: number;
  movies?: number;
  timeline?: number;
}

/** Map an episode series code (`DB`, `DBZ`, `DBS`, `DBGT`, `DB_DAIMA`) to its matching movie category. */
export function movieSeriesForEpisodeSeries(seriesCode: string | null | undefined): string | null {
  const code = (seriesCode ?? "").trim().toUpperCase();
  if (!code) return null;
  if (code.includes("DAIMA")) return "DB_DAIMA_MOVIE";
  if (code.includes("GT")) return "DBGT_SPECIAL";
  if (code.startsWith("DBS")) return "DBS_MOVIE";
  if (code.startsWith("DBZ")) return "DBZ_MOVIE";
  if (code === "DB") return "DB_MOVIE";
  return null;
}

export interface TvNavLink {
  slug: string;
  title: string;
}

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

export const TV_MOVIE_SERIES_ORDER: readonly string[] = [
  "DB_MOVIE",
  "DBZ_MOVIE",
  "DBS_MOVIE",
  "DB_DAIMA_MOVIE",
  "DBZ_SPECIAL",
  "DBGT_SPECIAL",
  "DBZ_OVA",
];

const MOVIE_SERIES_META: Readonly<
  Record<string, { shortLabel: string; fullLabel: string; kindLabel: string }>
> = {
  DB_MOVIE: { shortLabel: "Dragon Ball", fullLabel: "Film Dragon Ball", kindLabel: "Film" },
  DBZ_MOVIE: { shortLabel: "Dragon Ball Z", fullLabel: "Film Dragon Ball Z", kindLabel: "Film" },
  DBS_MOVIE: {
    shortLabel: "Dragon Ball Super",
    fullLabel: "Film Dragon Ball Super",
    kindLabel: "Film",
  },
  DB_DAIMA_MOVIE: { shortLabel: "Dragon Ball Daima", fullLabel: "Film Daima", kindLabel: "Film" },
  DBZ_OVA: { shortLabel: "OVA", fullLabel: "OVA Dragon Ball Z", kindLabel: "OVA" },
  DBZ_SPECIAL: {
    shortLabel: "Téléfilms Z",
    fullLabel: "Téléfilm Dragon Ball Z",
    kindLabel: "Téléfilm",
  },
  DBGT_SPECIAL: {
    shortLabel: "Téléfilms GT",
    fullLabel: "Téléfilm Dragon Ball GT",
    kindLabel: "Téléfilm",
  },
};

export function tvMovieSeriesLabel(series: string | null | undefined, full = false): string {
  const key = series ?? "";
  const meta = MOVIE_SERIES_META[key];
  if (meta) return full ? meta.fullLabel : meta.shortLabel;
  return full ? "Film Dragon Ball" : (series ?? "Films").replace(/_/g, " ");
}

export function tvMovieKindLabel(series: string | null | undefined): string {
  return MOVIE_SERIES_META[series ?? ""]?.kindLabel ?? "Film";
}

export function tvMovieSeriesRank(series: string): number {
  const idx = TV_MOVIE_SERIES_ORDER.indexOf(series);
  return idx === -1 ? TV_MOVIE_SERIES_ORDER.length : idx;
}

export function sortTvMovies<T extends { series: string; year: number | null }>(
  movies: readonly T[],
): T[] {
  return movies.toSorted((a, b) => {
    const sDiff = tvMovieSeriesRank(a.series) - tvMovieSeriesRank(b.series);
    if (sDiff !== 0) return sDiff;
    return (a.year ?? 9999) - (b.year ?? 9999);
  });
}

/** True when running on the dedicated `tv.dragonballfr.com` (or `tv.*`) host. */
export function isTvHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return normalized === "tv.dragonballfr.com" || normalized.startsWith("tv.");
}

/** Resolve an internal TV subpath (`"/"`, `"/movies"`, `"/timeline"`, `"/watch/879"`) for the active host. */
export function resolveTvHref(isTvHost: boolean, subpath: string): string {
  const clean = subpath.startsWith("/") ? subpath : `/${subpath}`;
  if (isTvHost) return clean === "/" ? "/" : clean;
  return clean === "/" ? "/tv" : `/tv${clean}`;
}

/** Rewrite legacy `/wiki/episodes/*` and `/wiki/movies/*` links into canonical `/tv/*` paths. */
export function rewriteLegacyTvHref(href: string): string {
  if (href.startsWith("/wiki/episodes/")) {
    return `/tv/watch/${href.slice("/wiki/episodes/".length)}`;
  }
  if (href.startsWith("/wiki/movies/")) {
    return `/tv/movies/${href.slice("/wiki/movies/".length)}`;
  }
  return href;
}

/** Build a canonical absolute URL on `tv.dragonballfr.com`. */
export function tvCanonicalUrl(subpath: string): string {
  const clean = subpath.startsWith("/") ? subpath : `/${subpath}`;
  return `${TV_ORIGIN}${clean === "/" ? "" : clean}`;
}
