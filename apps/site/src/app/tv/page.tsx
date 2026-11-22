// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { dbUniverse } from "@/lib/db-universe";
import { assetUrl } from "@/lib/assets";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { excerpt } from "@/app/wiki/episodes/_text";
import { TvWatchView, type TvEpisodeItem } from "@/components/tv/TvWatchView";
import { JsonLd } from "@/components/JsonLd";
import { buildEpisodeSchema } from "@/lib/episode-schema";
import { EPISODE_SERIES_LABELS } from "@/lib/episode-series-links";
import { tvSourcesForEpisode } from "@/lib/tv-sources";

export const dynamic = "force-dynamic";

const DEFAULT_TV_TITLE = "TV Dragon Ball — Lecteur Streaming Haute Définition";
const DEFAULT_TV_DESCRIPTION =
  "Regardez Dragon Ball, Dragon Ball Z, GT, Kai, Super et Daima en streaming direct avec ambient lighting, raccourcis clavier et lecteur TV.";

function resolveEpisodeId(raw?: string): number {
  const targetId = raw ? Number(raw) : 875;
  return Number.isSafeInteger(targetId) && targetId > 0 ? targetId : 875;
}

function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isSafeInteger(seconds) || seconds <= 0) return "23:40";
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams?: Promise<{ ep?: string }>;
}): Promise<Metadata> {
  const query = await searchParams;
  const validId = resolveEpisodeId(query?.ep);
  const ep = (await dbUniverse.episode(validId)) ?? (await dbUniverse.episode(1));

  if (!ep) {
    return {
      title: DEFAULT_TV_TITLE,
      description: DEFAULT_TV_DESCRIPTION,
      robots: { index: true, follow: true },
      ...ogMeta({
        title: DEFAULT_TV_TITLE,
        description: DEFAULT_TV_DESCRIPTION,
        type: "website",
        canonical: "/tv",
      }),
    };
  }

  const seriesLabel = EPISODE_SERIES_LABELS[ep.series] ?? ep.series;
  const title =
    ep.number_in_series === null
      ? `${ep.title} — ${seriesLabel} · TV Dragon Ball`
      : `Épisode ${ep.number_in_series} : ${ep.title} — ${seriesLabel} · TV Dragon Ball`;
  const description = excerpt(ep.synopsis) || DEFAULT_TV_DESCRIPTION;
  const sources = tvSourcesForEpisode(ep);
  const canonical = query?.ep ? `/tv?ep=${ep.id}` : "/tv";

  return {
    title,
    description,
    robots: { index: true, follow: true },
    ...ogMeta({
      title,
      description,
      image: ep.image ? assetUrl(ep.image) : undefined,
      video: sources[0]?.url,
      type: sources.length > 0 ? "video.episode" : "website",
      canonical,
    }),
  };
}

export default async function TvHubPage({
  searchParams,
}: {
  searchParams?: Promise<{ ep?: string }>;
}) {
  const query = await searchParams;
  const validId = resolveEpisodeId(query?.ep);

  let ep = await dbUniverse.episode(validId);
  if (!ep) {
    ep = await dbUniverse.episode(1);
  }
  if (!ep) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-8">
        <h1 className="text-base font-normal">Le catalogue TV est en cours de synchronisation.</h1>
      </div>
    );
  }

  const nav = await dbUniverse.episodeNav(ep.series, ep.number_in_series);

  const sources = tvSourcesForEpisode(ep);
  if (sources.length === 0) redirect(`/wiki/episodes/${ep.id}`);

  const seriesLabel = EPISODE_SERIES_LABELS[ep.series] ?? ep.series;
  const episodeSchema = buildEpisodeSchema(ep, { seriesLabel });

  const aroundEpisodes = nav?.around ?? [ep];
  const episodesList: TvEpisodeItem[] = aroundEpisodes.map((item) => {
    const isCurrent = item.id === ep.id;
    const hasCdnSource =
      isCurrent ||
      tvSourcesForEpisode({
        id: item.id,
        video_url: item.video_url ?? null,
        stream_url: item.stream_url ?? null,
      }).length > 0;
    const durationSec = item.duration_sec ?? (isCurrent ? ep.duration_sec : null);

    return {
      id: item.id,
      number: item.number_in_series ?? item.id,
      title: item.title,
      thumbnail: item.image ? assetUrl(item.image) : "/images/placeholder-episode.webp",
      duration: formatDuration(durationSec),
      href: hasCdnSource ? `/tv?ep=${item.id}` : `/wiki/episodes/${item.id}`,
      active: isCurrent,
    };
  });

  const airDate = ep.air_date
    ? new Date(ep.air_date * 1000).toLocaleDateString("fr-FR", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : undefined;

  return (
    <>
      <JsonLd data={episodeSchema} />
      <TvWatchView
        seriesTitle={seriesLabel}
        episodeNumber={ep.number_in_series ?? ep.id}
        episodeTitle={ep.title}
        synopsis={ep.synopsis ?? undefined}
        airDate={airDate}
        sources={sources}
        poster={ep.image ? assetUrl(ep.image) : undefined}
        episodesList={episodesList}
        canonicalUrl={`${SITE_URL}/tv?ep=${ep.id}`}
      />
    </>
  );
}
