// SPDX-License-Identifier: Apache-2.0
/**
 * Single source of truth for Shenron Media / TV (`dbmedia.fun`, legacy `tv.dragonballfr.com` / `/tv*`):
 * host detection, canonical URLs, movie series metadata, sorting, and shared view types.
 */

export const MEDIA_ORIGIN = "https://dbmedia.fun";
export const TV_ORIGIN = MEDIA_ORIGIN;
export const LEGACY_TV_ORIGIN = "https://tv.dragonballfr.com";

export type TvSection = "episodes" | "movies" | "timeline" | "gallery";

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
  kind: TvMovieKind;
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

export type TvMovieKind = "film" | "ova" | "tvSpecial";

/**
 * Kind of each known movie series. Labels live in the catalogue:
 * `tv.movieKinds.<kind>` and `tv.movieSeries.<series>.{short,full}`.
 */
const MOVIE_SERIES_KIND: Readonly<Record<string, TvMovieKind>> = {
  DB_MOVIE: "film",
  DBZ_MOVIE: "film",
  DBS_MOVIE: "film",
  DB_DAIMA_MOVIE: "film",
  DBZ_OVA: "ova",
  DBZ_SPECIAL: "tvSpecial",
  DBGT_SPECIAL: "tvSpecial",
};

/** Translator of the `tv` namespace (`useTranslations` / `getTranslations`). */
type TvTranslate = (key: string) => string;

export function tvMovieSeriesLabel(
  series: string | null | undefined,
  t: TvTranslate,
  full = false,
): string {
  if (series && Object.hasOwn(MOVIE_SERIES_KIND, series)) {
    return t(`movieSeries.${series}.${full ? "full" : "short"}`);
  }
  if (full) return t("movieSeries.fallbackFull");
  return series ? series.replace(/_/g, " ") : t("movieSeries.fallbackShort");
}

export function tvMovieKind(series: string | null | undefined): TvMovieKind {
  return MOVIE_SERIES_KIND[series ?? ""] ?? "film";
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

/** True when running on the dedicated `dbmedia.fun` media domain (or legacy `tv.*` host). */
export function isMediaHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/:\d+$/, "");
  return (
    normalized === "dbmedia.fun" ||
    normalized.endsWith(".dbmedia.fun") ||
    normalized === "tv.dragonballfr.com" ||
    normalized.startsWith("tv.")
  );
}

/** Alias kept for backwards compatibility across components and contract tests. */
export function isTvHostname(hostname: string): boolean {
  return isMediaHostname(hostname);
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

/** Build a canonical absolute URL on `dbmedia.fun`. */
export function mediaCanonicalUrl(subpath: string): string {
  const clean = subpath.startsWith("/") ? subpath : `/${subpath}`;
  return `${MEDIA_ORIGIN}${clean === "/" ? "" : clean}`;
}

/** Build a canonical absolute URL on `dbmedia.fun` (legacy alias for TV callers). */
export function tvCanonicalUrl(subpath: string): string {
  return mediaCanonicalUrl(subpath);
}
