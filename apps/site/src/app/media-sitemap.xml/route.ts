// SPDX-License-Identifier: Apache-2.0
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  botDatabooks,
  botEpisodes,
  botMangaChapters,
  botMangaVolumes,
  botMovies,
} from "@/db/bot-schema";
import { isDatabookIndexable } from "@/lib/databooks-rules";
import { episodeSeriesSlug, episodeSlug } from "@/lib/episode-series-links";
import { contentDateFromSeconds } from "@/lib/sitemap-entries";
import { escapeSitemapXml } from "@/lib/source-sitemaps";
import { MEDIA_ORIGIN, mediaCanonicalUrl } from "@/lib/tv";
import { tvSourcesForEpisode } from "@/lib/tv-sources";

export const dynamic = "force-dynamic";

const SITEMAP_NS = "http://www.sitemaps.org/schemas/sitemap/0.9";

type MediaSitemapEntry = {
  url: string;
  lastModified?: Date;
  changeFrequency: "daily" | "weekly" | "monthly";
  priority: number;
};

const HUB_ROUTES: ReadonlyArray<{
  path: string;
  priority: number;
  changeFrequency: MediaSitemapEntry["changeFrequency"];
}> = [
  { path: "/", priority: 1.0, changeFrequency: "daily" },
  { path: "/movies", priority: 0.85, changeFrequency: "weekly" },
  { path: "/timeline", priority: 0.85, changeFrequency: "weekly" },
  { path: "/manga", priority: 0.85, changeFrequency: "weekly" },
  { path: "/databooks", priority: 0.8, changeFrequency: "weekly" },
  { path: "/gifs", priority: 0.7, changeFrequency: "weekly" },
  { path: "/music", priority: 0.7, changeFrequency: "weekly" },
  { path: "/lens", priority: 0.6, changeFrequency: "monthly" },
];

export async function GET(): Promise<Response> {
  const entries: MediaSitemapEntry[] = [];
  const seen = new Set<string>();

  const push = (
    subpath: string,
    priority: number,
    changeFrequency: MediaSitemapEntry["changeFrequency"] = "weekly",
    lastModified?: Date,
  ) => {
    const url = subpath === "/" ? `${MEDIA_ORIGIN}/` : mediaCanonicalUrl(subpath);
    if (seen.has(url)) return;
    seen.add(url);
    entries.push({ url, lastModified, changeFrequency, priority });
  };

  for (const hub of HUB_ROUTES) {
    push(hub.path, hub.priority, hub.changeFrequency);
  }

  // Run DB blocks sequentially so Hyperdrive single-client pooling stays contention-free.
  try {
    const episodes = await db
      .select({
        id: botEpisodes.id,
        title: botEpisodes.title,
        series: botEpisodes.series,
        airDate: botEpisodes.airDate,
        videoUrl: botEpisodes.videoUrl,
        streamUrl: botEpisodes.streamUrl,
        players: botEpisodes.players,
      })
      .from(botEpisodes)
      .where(eq(botEpisodes.visible, true));

    const playableSeries = new Set<string>();
    for (const ep of episodes) {
      const sources = tvSourcesForEpisode({
        id: ep.id,
        video_url: ep.videoUrl,
        stream_url: ep.streamUrl,
        players: ep.players,
      });
      if (sources.length === 0) continue;
      if (ep.series) playableSeries.add(ep.series);
      push(`/watch/${episodeSlug(ep)}`, 0.6, "weekly", contentDateFromSeconds(ep.airDate));
    }
    for (const seriesCode of playableSeries) {
      push(`/series/${episodeSeriesSlug(seriesCode)}`, 0.7, "weekly");
    }
  } catch (error) {
    console.error("[media-sitemap] episodes block skipped:", error);
  }

  try {
    const movies = await db
      .select({ slug: botMovies.slug, releaseDate: botMovies.releaseDate })
      .from(botMovies)
      .where(eq(botMovies.visible, true));
    for (const m of movies) {
      if (!m.slug) continue;
      push(`/movies/${m.slug}`, 0.7, "weekly", contentDateFromSeconds(m.releaseDate));
    }
  } catch (error) {
    console.error("[media-sitemap] movies block skipped:", error);
  }

  try {
    const volumes = await db
      .select({ id: botMangaVolumes.id, publishedAt: botMangaVolumes.publishedAt })
      .from(botMangaVolumes)
      .where(eq(botMangaVolumes.visible, true));
    for (const v of volumes) {
      push(`/manga/volume/${v.id}`, 0.6, "weekly", contentDateFromSeconds(v.publishedAt));
    }
  } catch (error) {
    console.error("[media-sitemap] manga volumes block skipped:", error);
  }

  try {
    const chapters = await db
      .select({ id: botMangaChapters.id, publishedAt: botMangaChapters.publishedAt })
      .from(botMangaChapters)
      .where(eq(botMangaChapters.visible, true));
    for (const c of chapters) {
      push(`/manga/${c.id}`, 0.6, "weekly", contentDateFromSeconds(c.publishedAt));
    }
  } catch (error) {
    console.error("[media-sitemap] manga chapters block skipped:", error);
  }

  try {
    const databooks = await db
      .select({
        id: botDatabooks.id,
        description: botDatabooks.description,
        pages: botDatabooks.pages,
      })
      .from(botDatabooks)
      .where(eq(botDatabooks.visible, true));
    for (const book of databooks) {
      if (!isDatabookIndexable(book as never)) continue;
      push(`/databooks/${book.id}`, 0.5, "monthly");
    }
  } catch (error) {
    console.error("[media-sitemap] databooks block skipped:", error);
  }

  const body = entries
    .map((entry) => {
      const lastmod = entry.lastModified
        ? `<lastmod>${entry.lastModified.toISOString()}</lastmod>`
        : "";
      return `<url><loc>${escapeSitemapXml(entry.url)}</loc>${lastmod}<changefreq>${entry.changeFrequency}</changefreq><priority>${entry.priority.toFixed(1)}</priority></url>`;
    })
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="${SITEMAP_NS}">${body}</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
