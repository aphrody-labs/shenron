// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import type { BreadcrumbList, WithContext } from "schema-dts";
import { excerpt } from "@/lib/episode-text";
import { JsonLd } from "@/components/JsonLd";
import type { SubtitleTrack } from "@/components/tv/TvPlayer";
import { TvWatchView, type TvEpisodeItem, type TvSeriesTab } from "@/components/tv/TvWatchView";
import { assetUrl } from "@/lib/assets";
import { dbUniverse, type Episode } from "@/lib/db-universe";
import { buildEpisodeSchema } from "@/lib/episode-schema";
import {
  EPISODE_SERIES_LABELS,
  episodeSeriesSlug,
  episodeSlug,
  resolveEpisodeSeriesCode,
} from "@/lib/episode-series-links";
import { SERIES_YEARS } from "@/lib/episodes-shared";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_MEDIA_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { seriesJsonLd } from "@/lib/series-jsonld";
import { isTvHostname, MEDIA_ORIGIN, resolveTvHref, tvCanonicalUrl } from "@/lib/tv";
import { tvSourcesForEpisode } from "@/lib/tv-sources";
import { videoLanguages } from "@/lib/video-languages";
import { T } from "@/components/T";

const DEFAULT_TV_TITLE = "Dragon Ball Streaming HD — DBFR TV";
const DEFAULT_TV_DESCRIPTION =
  "Regardez Dragon Ball, Dragon Ball Z, GT, Kai, Super et Daima en streaming direct avec ambient lighting, raccourcis clavier et lecteur TV.";

function resolvePositiveInt(raw?: string): number | null {
  const n = raw ? Number(raw.trim()) : NaN;
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function subtitleTrackUrl(src: string): string {
  return /^https?:\/\//i.test(src)
    ? src
    : `/api/subtitles?src=${encodeURIComponent(src.replace(/^\.?\/*/, ""))}`;
}

function mapEpisodeSubtitles(
  raw: { lang: string; label: string; src: string }[] | null | undefined,
): SubtitleTrack[] {
  if (!raw?.length) return [];
  return raw
    .filter((sub) => Boolean(sub?.src))
    .map((sub, idx) => ({
      label: sub.label || sub.lang.toUpperCase(),
      srcLang: sub.lang,
      src: subtitleTrackUrl(sub.src),
      default: idx === 0 && sub.lang.toLowerCase().startsWith("fr"),
    }));
}

function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isSafeInteger(seconds) || seconds <= 0) return "23:40";
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

async function firstPlayableInSeries(seriesCode: string): Promise<Episode | null> {
  const result = await dbUniverse.episodes(seriesCode, 60, 0);
  const list = result?.episodes ?? [];
  const playable = list.find((item) => tvSourcesForEpisode(item).length > 0);
  return playable ?? list[0] ?? null;
}

export async function resolveTvEpisode(options: {
  ep?: string;
  v?: string;
  series?: string;
  watchSlug?: string;
  seriesSlug?: string;
}): Promise<{ episode: Episode | null; explicitMissing: boolean }> {
  const slugOrId = options.watchSlug?.trim() || options.v?.trim() || options.ep?.trim();
  if (slugOrId) {
    const bySlug = await dbUniverse.episodeBySlugOrId(slugOrId);
    if (bySlug) return { episode: bySlug, explicitMissing: false };
    const id = resolvePositiveInt(slugOrId);
    if (id !== null) {
      const byId = await dbUniverse.episode(id);
      if (byId) return { episode: byId, explicitMissing: false };
    }
    if (options.watchSlug) return { episode: null, explicitMissing: true };
  }

  const rawSeries = options.seriesSlug ?? options.series;
  if (rawSeries) {
    const code = resolveEpisodeSeriesCode(rawSeries);
    if (code) {
      const ep = await firstPlayableInSeries(code);
      if (ep) return { episode: ep, explicitMissing: false };
    }
    if (options.seriesSlug) return { episode: null, explicitMissing: true };
  }

  const defaultEp = (await dbUniverse.episode(875)) ?? (await dbUniverse.episode(1));
  return { episode: defaultEp, explicitMissing: false };
}

function resolveTvCanonicalUrl(
  options: {
    ep?: string;
    v?: string;
    series?: string;
    watchSlug?: string;
    seriesSlug?: string;
  },
  ep: Pick<Episode, "id" | "title" | "series"> | null,
): string {
  if (ep && (options.watchSlug || options.ep || options.v)) {
    return tvCanonicalUrl(`/watch/${episodeSlug(ep)}`);
  }
  const rawSeries = options.seriesSlug ?? options.series;
  if (rawSeries) {
    const code = resolveEpisodeSeriesCode(rawSeries) ?? ep?.series;
    if (code) return tvCanonicalUrl(`/series/${episodeSeriesSlug(code)}`);
  }
  return tvCanonicalUrl("/");
}

export async function buildTvMetadata(options: {
  ep?: string;
  v?: string;
  series?: string;
  watchSlug?: string;
  seriesSlug?: string;
  canonicalPath?: string;
}): Promise<Metadata> {
  const { episode: ep } = await resolveTvEpisode(options);
  if (!ep) {
    return {
      title: { absolute: DEFAULT_TV_TITLE },
      description: DEFAULT_TV_DESCRIPTION,
      keywords: mergeKeywords(["DBFR TV", "streaming Dragon Ball"], DRAGON_BALL_MEDIA_KEYWORDS),
      robots: { index: false, follow: true },
      ...ogMeta({
        title: DEFAULT_TV_TITLE,
        description: DEFAULT_TV_DESCRIPTION,
        type: "website",
        canonical: resolveTvCanonicalUrl(options, null),
      }),
    };
  }

  const seriesLabel = EPISODE_SERIES_LABELS[ep.series] ?? ep.series;
  const title =
    ep.number_in_series === null
      ? `${ep.title} — ${seriesLabel} · DBFR TV`
      : `Épisode ${ep.number_in_series} : ${ep.title} — ${seriesLabel} · DBFR TV`;
  const description = excerpt(ep.synopsis) || DEFAULT_TV_DESCRIPTION;
  const sources = tvSourcesForEpisode(ep, { includeApiFailover: true });
  // Zero hollow episodes: never render a watch page without at least one playable source.
  if (sources.length === 0) notFound();
  const canonical = resolveTvCanonicalUrl(options, ep);
  const keywords = mergeKeywords(
    [
      seriesLabel,
      ep.title,
      ep.title_ja,
      ep.number_in_series !== null ? `${seriesLabel} épisode ${ep.number_in_series}` : null,
      `${seriesLabel} VF`,
      `${seriesLabel} VOSTFR`,
      `regarder ${seriesLabel}`,
      "streaming Dragon Ball",
    ],
    DRAGON_BALL_MEDIA_KEYWORDS,
  );

  return {
    title: { absolute: title },
    description,
    keywords,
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

export async function renderTvPage(options: {
  ep?: string;
  v?: string;
  series?: string;
  watchSlug?: string;
  seriesSlug?: string;
  canonicalPath?: string;
}) {
  const [{ episode: ep, explicitMissing }, availableSeries] = await Promise.all([
    resolveTvEpisode(options),
    dbUniverse.episodeSeries(),
  ]);

  if (explicitMissing) notFound();
  if (!ep) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-8">
        <h1 className="text-base font-normal">
          <T k="episodePage.tvCatalogSyncing" />
        </h1>
      </div>
    );
  }

  const sources = tvSourcesForEpisode(ep, { includeApiFailover: true });
  // Zero hollow episodes: never render a watch page without at least one playable source.
  if (sources.length === 0) notFound();
  const [nav, seriesCatalog] = await Promise.all([
    dbUniverse.episodeNav(ep.series, ep.number_in_series),
    dbUniverse.episodes(ep.series, 300, 0).catch(() => null),
  ]);
  const seriesLabel = EPISODE_SERIES_LABELS[ep.series] ?? ep.series;
  const episodeSchema = buildEpisodeSchema(ep, { seriesLabel });
  const subtitles = mapEpisodeSubtitles(ep.subtitles);

  const hdrs = await headers().catch(() => null);
  const reqHost = (hdrs?.get("x-forwarded-host") || hdrs?.get("host") || "").split(",")[0]!.trim();
  const onTvHost = isTvHostname(reqHost);

  const seriesOrder = Object.keys(EPISODE_SERIES_LABELS);
  const seriesCountMap = new Map((availableSeries ?? []).map((item) => [item.series, item.count]));
  const seriesTabs: TvSeriesTab[] = seriesOrder
    .filter((code) => seriesCountMap.has(code) || code === ep.series)
    .map((code) => ({
      code,
      label: EPISODE_SERIES_LABELS[code] ?? code,
      href: resolveTvHref(onTvHost, `/series/${episodeSeriesSlug(code)}`),
      active: code === ep.series,
      count: seriesCountMap.get(code),
    }));

  const fullSeriesEpisodes = seriesCatalog?.episodes?.length
    ? seriesCatalog.episodes
    : (nav?.around ?? [ep]);
  // Zero 404s in the playlist: omit episodes that have no playable source yet (renderTvPage
  // returns notFound() for them).
  const playableSeriesEpisodes = fullSeriesEpisodes.filter(
    (item) =>
      item.id === ep.id ||
      tvSourcesForEpisode(
        {
          id: item.id,
          video_url: item.video_url ?? null,
          stream_url: ("stream_url" in item ? item.stream_url : null) ?? null,
          players: "players" in item ? item.players : null,
        },
        { includeApiFailover: true },
      ).length > 0,
  );
  const episodesList: TvEpisodeItem[] = playableSeriesEpisodes.map((item) => {
    const isCurrent = item.id === ep.id;
    const itemPlayers = "players" in item ? item.players : null;
    const durationSec = item.duration_sec ?? (isCurrent ? ep.duration_sec : null);
    const langs = videoLanguages(itemPlayers ?? (isCurrent ? ep.players : null)).map((l) =>
      l === "vf" ? "vf" : "vostfr",
    );

    return {
      id: item.id,
      number: item.number_in_series ?? item.id,
      title: item.title,
      thumbnail: item.image
        ? assetUrl(item.image)
        : `/api/v1/media/card?kind=episode&id=${encodeURIComponent(String(item.id))}&format=svg`,
      duration: formatDuration(durationSec),
      href: resolveTvHref(onTvHost, `/watch/${episodeSlug(item)}`),
      active: isCurrent,
      languages: [...new Set(langs)],
    };
  });

  const initialFrames = (ep.frames ?? []).slice(0, 12).map((f, idx) => ({
    id: f.sourceId ?? `ep-${ep.id}-frame-${idx}`,
    url: assetUrl(f.imagePath),
    caption: f.caption ?? null,
    timecodeSec: typeof f.timecodeSec === "number" ? f.timecodeSec : null,
  }));

  const airDate = ep.air_date ? ep.air_date * 1000 : undefined;

  const canonicalUrl = resolveTvCanonicalUrl(options, ep);
  const seriesCanonical = tvCanonicalUrl(`/series/${episodeSeriesSlug(ep.series)}`);
  const episodeCanonical = tvCanonicalUrl(`/watch/${episodeSlug(ep)}`);
  const episodeCrumbName =
    ep.number_in_series !== null ? `Épisode ${ep.number_in_series} : ${ep.title}` : ep.title;
  const breadcrumbSchema: WithContext<BreadcrumbList> = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "DBFR TV", item: MEDIA_ORIGIN },
      { "@type": "ListItem", position: 2, name: seriesLabel, item: seriesCanonical },
      { "@type": "ListItem", position: 3, name: episodeCrumbName, item: episodeCanonical },
    ],
  };
  const firstSeriesEpisode = playableSeriesEpisodes[0] ?? ep;
  const seriesSchema = options.seriesSlug
    ? seriesJsonLd({
        code: ep.series,
        label: seriesLabel,
        total: seriesCountMap.get(ep.series) ?? playableSeriesEpisodes.length,
        years: SERIES_YEARS[ep.series],
        firstEpisodeId: firstSeriesEpisode.id,
        firstEpisodeNumber: firstSeriesEpisode.number_in_series,
        firstEpisodeTitle: firstSeriesEpisode.title,
        image: ep.image ? assetUrl(ep.image) : undefined,
      })
    : null;

  return (
    <>
      <JsonLd data={episodeSchema} />
      {seriesSchema ? <JsonLd data={seriesSchema} /> : null}
      <JsonLd data={breadcrumbSchema} />
      <TvWatchView
        seriesTitle={seriesLabel}
        episodeId={ep.id}
        episodeNumber={ep.number_in_series ?? ep.id}
        episodeTitle={ep.title}
        synopsis={ep.synopsis ?? undefined}
        airDate={airDate}
        sources={sources}
        subtitles={subtitles}
        poster={ep.image ? assetUrl(ep.image) : undefined}
        initialFrames={initialFrames}
        episodesList={episodesList}
        seriesTabs={seriesTabs}
        canonicalUrl={canonicalUrl}
      />
    </>
  );
}
