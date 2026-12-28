// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { BreadcrumbList, CollectionPage, WithContext } from "schema-dts";
import { dbUniverse } from "@/lib/db-universe";
import { assetUrl } from "@/lib/assets";
import { langBadges, stripSourceTags } from "@/lib/media";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_MEDIA_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import {
  MEDIA_ORIGIN,
  sortTvMovies,
  tvCanonicalUrl,
  tvMovieKind,
  type TvMovieCard,
} from "@/lib/tv";
import { JsonLd } from "@/components/JsonLd";
import { TvMoviesView } from "@/components/tv/TvMoviesView";

export const revalidate = 3600;

const MOVIES_TITLE = "Films & OAV — DBFR TV";
const MOVIES_DESCRIPTION =
  "Tous les films, téléfilms et OAV Dragon Ball, Z, GT, Super et Daima en streaming sur DBFR TV.";

export const metadata: Metadata = {
  title: { absolute: MOVIES_TITLE },
  description: MOVIES_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "films Dragon Ball",
      "OAV Dragon Ball",
      "Dragon Ball Z films",
      "Dragon Ball Super Broly",
      "Dragon Ball Super Super Hero",
      "Battle of Gods",
      "téléfilms Dragon Ball",
    ],
    DRAGON_BALL_MEDIA_KEYWORDS,
  ),
  ...ogMeta({
    title: "Films & OAV Dragon Ball — DBFR TV",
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
        kind: tvMovieKind(m.series),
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
      .filter((m) => m.year !== null && m.kind === "film")
      .toSorted((a, b) => (b.year ?? 0) - (a.year ?? 0))[0] ??
    movies[0] ??
    null;

  const canonicalUrl = tvCanonicalUrl("/movies");
  const collectionJsonLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: MOVIES_TITLE,
    description: MOVIES_DESCRIPTION,
    url: canonicalUrl,
    inLanguage: "fr",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: movies.length,
      itemListElement: movies.map((m, idx) => ({
        "@type": "ListItem" as const,
        position: idx + 1,
        name: m.title,
        url: tvCanonicalUrl(`/movies/${m.slug}`),
      })),
    },
  };
  const breadcrumbJsonLd: WithContext<BreadcrumbList> = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "DBFR TV", item: MEDIA_ORIGIN },
      { "@type": "ListItem", position: 2, name: "Films & OAV", item: canonicalUrl },
    ],
  };

  return (
    <>
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <TvMoviesView movies={movies} featured={featured} />
    </>
  );
}
