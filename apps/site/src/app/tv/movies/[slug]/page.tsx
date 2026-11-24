// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supportsPlaybackVariant } from "@aphrody/shenron-api/contract";
import { dbUniverse, assetUrl } from "@/lib/db-universe";
import { hlsMasterUrl } from "@/lib/assets";
import { readPlaybackCapabilities } from "@/lib/playback-capabilities";
import { stripSourceTags } from "@/lib/media";
import { ogMeta } from "@/lib/og";
import { JsonLd } from "@/components/JsonLd";
import { VideoLecteurs } from "@/components/episodes/VideoLecteurs";
import { VideoPlayer } from "@/components/episodes/VideoPlayer";
import { VideoUnavailableCard } from "@/components/episodes/VideoUnavailableCard";
import { TvMovieDetailView } from "@/components/tv/TvMovieDetailView";
import type { Movie as MovieSchema, WithContext } from "schema-dts";

export const dynamic = "force-dynamic";

const SERIES_LABELS: Record<string, string> = {
  DB_MOVIE: "Film Dragon Ball",
  DBZ_MOVIE: "Film Dragon Ball Z",
  DBS_MOVIE: "Film Dragon Ball Super",
  DB_DAIMA_MOVIE: "Film Daima",
  DBZ_OVA: "OVA Dragon Ball Z",
  DBZ_SPECIAL: "Téléfilm Dragon Ball Z",
  DBGT_SPECIAL: "Téléfilm Dragon Ball GT",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const m = await dbUniverse.movie(slug);
  if (!m) notFound();
  const description =
    stripSourceTags(m.synopsis) ?? `${SERIES_LABELS[m.series] ?? "Film"} Dragon Ball.`;
  return {
    title: `${m.title} — Shenron TV`,
    description,
    ...ogMeta({
      title: `${m.title} — Shenron TV`,
      description,
      image: m.poster ? assetUrl(m.poster) : undefined,
      video: m.video_url || m.stream_url || undefined,
      type: "video.movie",
      canonical: `https://tv.dragonballfr.com/movies/${slug}`,
    }),
  };
}

export default async function TvMovieDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const m = await dbUniverse.movie(slug);
  if (!m) notFound();

  const [nav, capabilities] = await Promise.all([
    dbUniverse.movieNav(m.series, m.id),
    readPlaybackCapabilities(),
  ]);

  const synopsis = stripSourceTags(m.synopsis);
  const year = m.release_date ? new Date(m.release_date * 1000).getFullYear() : null;
  const poster = m.poster ? assetUrl(m.poster) : undefined;
  const seriesLabel = SERIES_LABELS[m.series] ?? "Film Dragon Ball";

  const player =
    m.players && m.players.length > 0 ? (
      <VideoLecteurs
        players={m.players}
        entityType="movie"
        entityId={m.id}
        title={m.title ?? ""}
        poster={poster}
        subtitles={m.subtitles ?? undefined}
        vo={
          m.stream_url &&
          m.subtitles?.length &&
          supportsPlaybackVariant(capabilities, "movie", m.id, "vostfr")
            ? {
                src: hlsMasterUrl(`movie-${m.id}`, "vostfr"),
                title: m.title ?? "",
                poster,
                subtitles: m.subtitles,
              }
            : undefined
        }
      />
    ) : m.video_url ? (
      <VideoPlayer
        src={m.video_url}
        title={m.title ?? ""}
        poster={poster}
        subtitles={m.subtitles ?? undefined}
      />
    ) : m.stream_url && supportsPlaybackVariant(capabilities, "movie", m.id) ? (
      <VideoPlayer
        src={hlsMasterUrl(`movie-${m.id}`)}
        title={m.title ?? ""}
        poster={poster}
        subtitles={m.subtitles ?? undefined}
      />
    ) : (
      <VideoUnavailableCard kind="film" title={m.title ?? ""} poster={poster} />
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
        title={m.title}
        titleJa={m.title_ja}
        seriesLabel={seriesLabel}
        year={year}
        durationMin={m.duration_min}
        synopsis={synopsis}
        player={player}
        prev={nav?.prev ? { slug: nav.prev.slug, title: nav.prev.title } : null}
        next={nav?.next ? { slug: nav.next.slug, title: nav.next.title } : null}
      />
    </>
  );
}
