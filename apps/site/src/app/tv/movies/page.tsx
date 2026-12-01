// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { dbUniverse } from "@/lib/db-universe";
import { assetUrl } from "@/lib/assets";
import { langBadges, stripSourceTags } from "@/lib/media";
import { ogMeta } from "@/lib/og";
import { TvMoviesView, type TvMovieCard } from "@/components/tv/TvMoviesView";

export const revalidate = 3600;

const SERIES_ORDER = [
  "DB_MOVIE",
  "DBZ_MOVIE",
  "DBS_MOVIE",
  "DB_DAIMA_MOVIE",
  "DBZ_SPECIAL",
  "DBGT_SPECIAL",
  "DBZ_OVA",
];

const SERIES_LABELS: Record<string, string> = {
  DB_MOVIE: "Dragon Ball",
  DBZ_MOVIE: "Dragon Ball Z",
  DBS_MOVIE: "Dragon Ball Super",
  DB_DAIMA_MOVIE: "Dragon Ball Daima",
  DBZ_OVA: "OVA",
  DBZ_SPECIAL: "Téléfilms Z",
  DBGT_SPECIAL: "Téléfilms GT",
};

const KIND_LABELS: Record<string, string> = {
  DBZ_OVA: "OVA",
  DBZ_SPECIAL: "Téléfilm",
  DBGT_SPECIAL: "Téléfilm",
};

export const metadata: Metadata = {
  title: "Films & OAV — Shenron TV",
  description:
    "Tous les films, téléfilms et OAV Dragon Ball, Z, GT, Super et Daima en streaming sur Shenron TV.",
  ...ogMeta({
    title: "Films & OAV Dragon Ball — Shenron TV",
    description: "Tous les longs métrages, téléfilms et OAV Dragon Ball en streaming VF et VOSTFR.",
    type: "website",
    canonical: "https://tv.dragonballfr.com/movies",
  }),
};

export default async function TvMoviesPage() {
  const data = await dbUniverse.movies();
  // Never let a transient DB outage cache an empty movies catalogue for an hour.
  if (data === null) {
    throw new Error("Movies catalogue temporarily unavailable");
  }
  const rawMovies = data.movies;

  const orderIndex = (series: string) => {
    const idx = SERIES_ORDER.indexOf(series);
    return idx === -1 ? SERIES_ORDER.length : idx;
  };

  const movies: TvMovieCard[] = rawMovies
    .map((m) => {
      const badges = langBadges(m.players);
      return {
        id: m.id,
        slug: m.slug,
        title: m.title,
        titleJa: m.title_ja,
        series: m.series ?? "DBZ_MOVIE",
        seriesLabel: SERIES_LABELS[m.series ?? ""] ?? (m.series ?? "Films").replace(/_/g, " "),
        kindLabel: KIND_LABELS[m.series ?? ""] ?? "Film",
        year: m.release_date ? new Date(m.release_date * 1000).getFullYear() : null,
        durationMin: m.duration_min ?? null,
        synopsis: stripSourceTags(m.synopsis),
        poster: m.poster ? assetUrl(m.poster) : null,
        hasVf: badges.hasVf,
        hasVostfr: badges.hasVostfr,
      };
    })
    .toSorted((a, b) => {
      const sDiff = orderIndex(a.series) - orderIndex(b.series);
      if (sDiff !== 0) return sDiff;
      return (a.year ?? 9999) - (b.year ?? 9999);
    });

  const featured =
    [...movies]
      .filter((m) => m.year !== null && m.kindLabel === "Film")
      .toSorted((a, b) => (b.year ?? 0) - (a.year ?? 0))[0] ??
    movies[0] ??
    null;

  return <TvMoviesView movies={movies} featured={featured} />;
}
