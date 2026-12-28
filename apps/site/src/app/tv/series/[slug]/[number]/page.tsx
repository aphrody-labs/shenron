// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { botEpisodes } from "@/db/bot-schema";
import { episodeSlug, resolveEpisodeSeriesCode } from "@/lib/episode-series-links";
import { tvCanonicalUrl } from "@/lib/tv";

export const revalidate = 3600;

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default async function TvSeriesEpisodeNumberPage({
  params,
}: {
  params: Promise<{ slug: string; number: string }>;
}) {
  const { slug, number } = await params;
  const epNum = Number.parseInt(number, 10);
  if (!Number.isFinite(epNum) || epNum <= 0) notFound();

  const code = resolveEpisodeSeriesCode(slug) ?? slug.trim().toUpperCase();
  const [episode] = await db
    .select({ id: botEpisodes.id, title: botEpisodes.title })
    .from(botEpisodes)
    .where(
      and(
        eq(botEpisodes.visible, true),
        sql`upper(${botEpisodes.series}) = ${code}`,
        eq(botEpisodes.numberInSeries, epNum),
      ),
    )
    .limit(1);

  if (!episode) notFound();
  permanentRedirect(tvCanonicalUrl(`/watch/${episodeSlug(episode)}`));
}
