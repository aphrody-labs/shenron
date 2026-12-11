// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { supportsPlaybackVariant } from "@aphrody/shenron-api/contract";
import { dbUniverse, assetUrl } from "@/lib/db-universe";
import { hlsMasterUrl } from "@/lib/assets";
import { readPlaybackCapabilities } from "@/lib/playback-capabilities";
import { stripSourceTags } from "@/lib/media";
import { ogMeta } from "@/lib/og";
import { tvCanonicalUrl, tvMovieSeriesLabel } from "@/lib/tv";
import { tvSourcesForMovie } from "@/lib/tv-sources";
import { JsonLd } from "@/components/JsonLd";
import { TvPlayer, type SubtitleTrack } from "@/components/tv/TvPlayer";
import { TvMovieDetailView } from "@/components/tv/TvMovieDetailView";
import type { Movie as MovieSchema, WithContext } from "schema-dts";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const m = await dbUniverse.movie(slug);
  if (!m) notFound();
  // Metadata stays in the reference language (cached document, indexing).
  const tRef = await getTranslations({ locale: "fr", namespace: "tv" });
  const rawDescription =
    stripSourceTags(m.synopsis) ?? `${tvMovieSeriesLabel(m.series, tRef, true)}.`;
  const description =
    rawDescription.length > 160 ? `${rawDescription.slice(0, 157).trimEnd()}…` : rawDescription;
  return {
    title: `${m.title} — DBFR TV`,
    description,
    ...ogMeta({
      title: `${m.title} — DBFR TV`,
      description,
      image: m.poster ? assetUrl(m.poster) : undefined,
      video: m.video_url || m.stream_url || undefined,
      type: "video.movie",
      canonical: tvCanonicalUrl(`/movies/${slug}`),
    }),
  };
}

export default async function TvMovieDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const m = await dbUniverse.movie(slug);
  if (!m) notFound();

  const [nav, capabilities, allMovies] = await Promise.all([
    dbUniverse.movieNav(m.series, m.id),
    readPlaybackCapabilities(),
    dbUniverse.movies(),
  ]);

  const relatedMovies = (allMovies?.movies ?? [])
    .filter((item) => item.series === m.series && item.id !== m.id)
    .slice(0, 6)
    .map((item) => ({
      id: item.id,
      slug: item.slug,
      title: item.title,
      poster: item.poster ? assetUrl(item.poster) : null,
      year: item.release_date ? new Date(item.release_date * 1000).getFullYear() : null,
      durationMin: item.duration_min ?? null,
    }));

  const synopsis = stripSourceTags(m.synopsis);
  const year = m.release_date ? new Date(m.release_date * 1000).getFullYear() : null;
  const poster = m.poster ? assetUrl(m.poster) : undefined;
  const seriesLabel = tvMovieSeriesLabel(m.series, await getTranslations("tv"), true);

  const sources = tvSourcesForMovie(m);
  if (
    m.stream_url &&
    supportsPlaybackVariant(capabilities, "movie", m.id, m.subtitles?.length ? "vostfr" : undefined)
  ) {
    sources.unshift({
      id: `movie-hls-${m.id}`,
      name: m.subtitles?.length ? "VOSTFR · Shenron HLS" : "Shenron HLS",
      type: "direct",
      url: hlsMasterUrl(`movie-${m.id}`, m.subtitles?.length ? "vostfr" : undefined),
      quality: "HD",
    });
  }
  if (sources.length === 0) notFound();

  const subtitles: SubtitleTrack[] = (m.subtitles ?? []).map((s, idx) => ({
    label: s.label || s.lang.toUpperCase(),
    srcLang: s.lang,
    src: assetUrl(s.src),
    default: idx === 0,
  }));

  const player = (
    <TvPlayer
      title={m.title ?? ""}
      seriesTitle={seriesLabel}
      episodeNumber={year ?? m.id}
      poster={poster}
      sources={sources}
      subtitles={subtitles}
    />
  );

  const jsonLd: WithContext<MovieSchema> = {
    "@context": "https://schema.org",
    "@type": "Movie",
    name: m.title,
    image: poster,
    description: synopsis ?? undefined,
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <TvMovieDetailView
        movieId={m.id}
        slug={slug}
        title={m.title}
        titleJa={m.title_ja}
        seriesLabel={seriesLabel}
        year={year}
        durationMin={m.duration_min}
        poster={poster}
        synopsis={synopsis}
        canonicalUrl={tvCanonicalUrl(`/movies/${slug}`)}
        player={player}
        prev={nav?.prev ? { slug: nav.prev.slug, title: nav.prev.title } : null}
        next={nav?.next ? { slug: nav.next.slug, title: nav.next.title } : null}
        relatedMovies={relatedMovies}
      />
    </>
  );
}
