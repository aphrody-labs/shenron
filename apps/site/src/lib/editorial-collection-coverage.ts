// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { projectEditorialCoverage } from "./editorial-collections";

/** Uses the canonical DB owner; counts are references, never a playback or rights claim. */
export async function readEditorialCollectionCoverage(id?: string) {
  // Run sequentially on a single Hyperdrive/pg client (never Promise.all concurrent db.execute).
  const volumeRows = await db.execute(
    sql`SELECT series,count(*)::int AS records FROM bot.db_manga_volumes GROUP BY series`,
  );
  const editionRows =
    await db.execute(sql`SELECT e.language,e.edition,w.series,count(v.id)::int AS volumes,
      coalesce(sum(v.page_count),0)::bigint AS declared_pages
      FROM bot.media_editions e JOIN bot.media_works w ON w.id=e.work_id
      LEFT JOIN bot.media_volumes v ON v.edition_id=e.id
      GROUP BY e.language,e.edition,w.series`);
  const databookRows = await db.execute(sql`SELECT id,title,title_ja,
      coalesce(json_array_length(pages::json),0)::int AS readable_page_references
      FROM bot.db_databooks WHERE title ILIKE '%Sōshūhen%' OR title ILIKE '%Dragon Quest%'`);
  const episodeRows = await db.execute(
    sql`SELECT series,count(*)::int AS records FROM bot.db_episodes GROUP BY series`,
  );
  return projectEditorialCoverage({ volumeRows, editionRows, databookRows, episodeRows }, id);
}
