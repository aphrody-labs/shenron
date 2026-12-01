// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { dbUniverse } from "@/lib/db-universe";
import { assetUrl } from "@/lib/assets";
import { langBadges, stripSourceTags } from "@/lib/media";
import { ogMeta } from "@/lib/og";
import {
  sortTvMovies,
  tvCanonicalUrl,
  tvMovieKindLabel,
  tvMovieSeriesLabel,
  type TvMovieCard,
} from "@/lib/tv";
import { TvMoviesView } from "@/components/tv/TvMoviesView";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Films & OAV — Shenron TV",
  description:
    "Tous les films, téléfilms et OAV Dragon Ball, Z, GT, Super et Daima en streaming sur Shenron TV.",
  ...ogMeta({
    title: "Films & OAV Dragon Ball — Shenron TV",
    description: "Tous les longs métrages, téléfilms et OAV Dragon Ball en streaming VF et VOSTFR.",
    type: "website",
    canonical: tvCanonicalUrl("/movies"),
  }),
};

export default async function TvMoviesPage() {
  const data = await dbUniverse.movies();
  // Never let a transient DB outage cache an empty movies catalogue for an hour.
  if (data === null) {
    throw new Error("Movies catalogue temporarily unavailable");
  }

  const movies: TvMovieCard[] = sortTvMovies(
    data.movies.map((m) => {
      const badges = langBadges(m.players);
      return {
        id: m.id,
        slug: m.slug,
        title: m.title,
        titleJa: m.title_ja,
        series: m.series ?? "DBZ_MOVIE",
        seriesLabel: tvMovieSeriesLabel(m.series),
        kindLabel: tvMovieKindLabel(m.series),
        year: m.release_date ? new Date(m.release_date * 1000).getFullYear() : null,
        durationMin: m.duration_min ?? null,
        synopsis: stripSourceTags(m.synopsis),
        poster: m.poster ? assetUrl(m.poster) : null,
        hasVf: badges.hasVf,
        hasVostfr: badges.hasVostfr,
      };
    }),
  );

  const featured =
    movies
      .filter((m) => m.year !== null && m.kindLabel === "Film")
      .toSorted((a, b) => (b.year ?? 0) - (a.year ?? 0))[0] ??
    movies[0] ??
    null;

  return <TvMoviesView movies={movies} featured={featured} />;
}
