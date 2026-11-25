// SPDX-License-Identifier: Apache-2.0
import { notFound, permanentRedirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { botEpisodes } from "@/db/bot-schema";

export const revalidate = 3600;

const SERIES_SLUG_TO_CODE: Readonly<Record<string, string>> = {
  "dragon-ball": "DB",
  db: "DB",
  "dragon-ball-z": "DBZ",
  dbz: "DBZ",
  "dragon-ball-z-kai": "DBK",
  "dragon-ball-kai": "DBK",
  dbk: "DBK",
  "dragon-ball-gt": "DBGT",
  dbgt: "DBGT",
  gt: "DBGT",
  "dragon-ball-super": "DBS",
  dbs: "DBS",
  "super-dragon-ball-heroes": "SDBH",
  sdbh: "SDBH",
  "dragon-ball-daima": "DBD",
  daima: "DBD",
  dbd: "DBD",
  "dragon-ball-super-beerus": "DBS-BEERUS",
  "dbs-beerus": "DBS-BEERUS",
};

export default async function TvSeriesEpisodeNumberPage({
  params,
}: {
  params: Promise<{ slug: string; number: string }>;
}) {
  const { slug, number } = await params;
  const epNum = Number.parseInt(number, 10);
  if (!Number.isFinite(epNum) || epNum <= 0) notFound();

  const code = SERIES_SLUG_TO_CODE[slug.trim().toLowerCase()] ?? slug.trim().toUpperCase();
  const [episode] = await db
    .select({ id: botEpisodes.id })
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
  permanentRedirect(`/tv/episodes/${episode.id}`);
}
