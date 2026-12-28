import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";
import { db } from "@/lib/db";
import {
  cardCatalogCards,
  cardCatalogSeries,
  cardCatalogSets,
  faqPosts,
  posts,
  tierlists,
  wikiCategories,
  wikiPages,
} from "@/db/schema";
import {
  botGames,
  botCharacters,
  botRaces,
  botTechniques,
  botTransformations,
  botLocations,
  botItems,
} from "@/db/bot-schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { publicPostFilter } from "@/lib/posts";
import { publicFaqFilter } from "@/lib/faq";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { isPathPublic, type AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
import { sitemapDestinations } from "@/lib/site-map";
import { formatCharacterSlug, formatTransformationSlug } from "@/lib/wiki-slugs";
import {
  canonicalCharacterSitemapRows,
  canonicalTransformationSitemapRows,
  slugSitemapPaths,
} from "@/lib/wiki-sitemap";
import { contentDate, isIndexablePath } from "@/lib/sitemap-entries";
import { getPublishedCardCount } from "@/lib/card-catalog";
import { getAllInterviews } from "@/lib/interviews-catalog";
import migratedInterviewSlugs from "@/data/news/migrated-interview-slugs.json";

const MIGRATED_INTERVIEW_SLUGS = new Set<string>(migratedInterviewSlugs);

export const revalidate = 86400; // Cache sitemap for 24 hours

/**
 * Single-host XML sitemap for `dragonballfr.com`, derived from `public."WikiLaunch"`.
 * Media hub URLs built via `tvCanonicalUrl` (`https://dbmedia.fun/...`) are served
 * exclusively by `/media-sitemap.xml` (`https://dbmedia.fun/sitemap.xml`) so each
 * host complies strictly with the Sitemaps protocol.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cfg = await getLaunchConfig().catch(() => null);
  const snapshot: AccessSnapshot = cfg ?? { openKeys: [], access: {} };
  const isPublic = (path: string) => isPathPublic(path, snapshot);

  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();
  const push = (
    path: string,
    priority: number,
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] = "weekly",
    lastModified?: Date,
  ) => {
    // Skip external/media-domain URLs (e.g. `tvCanonicalUrl` targets on dbmedia.fun).
    if (path.startsWith("http://") || path.startsWith("https://")) {
      return;
    }
    if (!isIndexablePath(path) || !isPublic(path)) return;
    const url = `${SITE_URL}${path}`;
    if (seen.has(url)) return;
    seen.add(url);
    entries.push({ url, lastModified, changeFrequency, priority });
  };

  // Fixed public destinations from `lib/site-map.ts` (derived from WikiLaunch registry).
  const hasPublishedCards = (await getPublishedCardCount().catch(() => 0)) > 0;
  for (const dest of sitemapDestinations()) {
    if (dest.href === "/wiki/cards" && !hasPublishedCards) continue;
    push(dest.href === "/" ? "" : dest.href, dest.priority, dest.changeFrequency ?? "weekly");
  }

  // Dynamic entities on `dragonballfr.com` — each block is isolated so one failing table
  // never empties the sitemap.
  await Promise.all([
    block(entries, seen, isPublic, async () => {
      const rows = await db
        .select({ slug: botGames.slug })
        .from(botGames)
        .where(eq(botGames.visible, true));
      return rows.map((r) => [`/wiki/games/${r.slug}`, 0.6, undefined] as const);
    }),
    block(entries, seen, isPublic, async () => {
      const rows = await db
        .select({
          id: botCharacters.id,
          name: botCharacters.name,
          nameJa: botCharacters.nameJa,
          nameRomaji: botCharacters.nameRomaji,
        })
        .from(botCharacters)
        .where(eq(botCharacters.visible, true));
      return canonicalCharacterSitemapRows(rows).map(
        (r) => [`/wiki/characters/${formatCharacterSlug(r)}`, 0.6, undefined] as const,
      );
    }),
    block(entries, seen, isPublic, async () => {
      const rows = await db
        .select({ slug: botRaces.slug })
        .from(botRaces)
        .where(eq(botRaces.visible, true));
      return rows.map((r) => [`/wiki/races/${r.slug}`, 0.5, undefined] as const);
    }),
    block(entries, seen, isPublic, async () => {
      const rows = await db
        .select({ slug: botTechniques.slug })
        .from(botTechniques)
        .where(eq(botTechniques.visible, true));
      return rows.map((r) => [`/wiki/techniques/${r.slug}`, 0.5, undefined] as const);
    }),
    block(entries, seen, isPublic, async () => {
      const rows = await db
        .select({ slug: botLocations.slug })
        .from(botLocations)
        .where(eq(botLocations.visible, true));
      return slugSitemapPaths("/wiki/locations", rows);
    }),
    block(entries, seen, isPublic, async () => {
      const rows = await db
        .select({ slug: botItems.slug })
        .from(botItems)
        .where(eq(botItems.visible, true));
      return slugSitemapPaths("/wiki/items", rows);
    }),
    block(entries, seen, isPublic, async () => {
      // Only transformations with an authored article have a public detail page.
      const rows = await db
        .select({ id: botTransformations.id, name: botTransformations.name })
        .from(botTransformations)
        .where(
          and(
            eq(botTransformations.visible, true),
            sql`length(trim(coalesce(${botTransformations.article}, ''))) > 50`,
          ),
        );
      return canonicalTransformationSitemapRows(rows).map(
        (r) => [`/wiki/transformations/${formatTransformationSlug(r)}`, 0.5, undefined] as const,
      );
    }),
    // Editorial interviews (excluding slugs migrated via 308 to `/news/[slug]`).
    block(entries, seen, isPublic, async () => {
      if (!isPublic("/wiki/interviews")) return [];
      return getAllInterviews()
        .filter((interview) => !MIGRATED_INTERVIEW_SLUGS.has(interview.slug))
        .map((interview) => [`/wiki/interviews/${interview.slug}`, 0.6, undefined] as const);
    }),
    // Published cards in the public card catalog.
    block(entries, seen, isPublic, async () => {
      if (!hasPublishedCards || !isPublic("/wiki/cards")) return [];
      const rows = await db
        .select({
          slug: cardCatalogCards.slug,
          updatedAt: cardCatalogCards.updatedAt,
        })
        .from(cardCatalogCards)
        .innerJoin(cardCatalogSets, eq(cardCatalogCards.setId, cardCatalogSets.id))
        .innerJoin(cardCatalogSeries, eq(cardCatalogSets.seriesId, cardCatalogSeries.id))
        .where(
          and(
            eq(cardCatalogCards.status, "published"),
            eq(cardCatalogSets.status, "published"),
            eq(cardCatalogSeries.status, "published"),
          ),
        )
        .orderBy(desc(cardCatalogCards.updatedAt))
        .limit(5000);
      return rows.map((c) => [`/wiki/cards/${c.slug}`, 0.5, contentDate(c.updatedAt)] as const);
    }),
    // Public FAQ answers (excluding noindex entries).
    block(entries, seen, isPublic, async () => {
      if (!isPublic("/faq")) return [];
      const rows = await db
        .select({ slug: faqPosts.slug, updatedAt: faqPosts.updatedAt })
        .from(faqPosts)
        .where(and(publicFaqFilter(), eq(faqPosts.noindex, false)))
        .orderBy(desc(faqPosts.updatedAt))
        .limit(1000);
      return rows.map((f) => [`/faq/${f.slug}`, 0.7, contentDate(f.updatedAt)] as const);
    }),
    // Public community tierlists.
    block(entries, seen, isPublic, async () => {
      if (!isPublic("/tierlists")) return [];
      const rows = await db
        .select({ slug: tierlists.slug, updatedAt: tierlists.updatedAt })
        .from(tierlists)
        .where(eq(tierlists.published, true))
        .orderBy(desc(tierlists.updatedAt))
        .limit(1000);
      return rows.map((t) => [`/tierlists/${t.slug}`, 0.6, contentDate(t.updatedAt)] as const);
    }),
    // News articles and active theme archives.
    block(entries, seen, isPublic, async () => {
      const rows = await db
        .select({ slug: posts.slug, updatedAt: posts.updatedAt, tags: posts.tags })
        .from(posts)
        .where(publicPostFilter());
      const out: Array<readonly [string, number, Date | undefined]> = rows.map(
        (p) => [`/news/${p.slug}`, 0.8, contentDate(p.updatedAt)] as const,
      );
      const tags = new Set<string>();
      for (const p of rows) for (const t of p.tags ?? []) tags.add(t.toLowerCase());
      for (const tag of tags) {
        out.push([`/news/theme/${encodeURIComponent(tag)}`, 0.5, undefined] as const);
      }
      return out;
    }),
    // Editorial wiki pages (freeform articles, dossiers).
    block(entries, seen, isPublic, async () => {
      const categories = await db
        .select({
          id: wikiCategories.id,
          parentId: wikiCategories.parentId,
          visible: wikiCategories.visible,
        })
        .from(wikiCategories);
      const visibleCategoryIds = new Set(
        categories
          .filter((category) => category.visible)
          .filter(
            (category) =>
              !category.parentId ||
              categories.some((parent) => parent.id === category.parentId && parent.visible),
          )
          .map((category) => category.id),
      );
      const rows = await db
        .select({
          slug: wikiPages.slug,
          categoryId: wikiPages.categoryId,
          updatedAt: wikiPages.updatedAt,
        })
        .from(wikiPages)
        .where(eq(wikiPages.visible, true));
      return rows
        .filter((page) => visibleCategoryIds.has(page.categoryId))
        .map((p) => [`/wiki/${p.slug}`, 0.7, contentDate(p.updatedAt)] as const);
    }),
  ]);

  return entries;
}

/** Run an isolated sitemap block and absorb errors so one unreachable table cannot break the rest. */
async function block(
  entries: MetadataRoute.Sitemap,
  seen: Set<string>,
  isPublic: (path: string) => boolean,
  fn: () => Promise<ReadonlyArray<readonly [string, number, Date | undefined]>>,
): Promise<void> {
  try {
    for (const [path, priority, lastModified] of await fn()) {
      if (path.startsWith("http://") || path.startsWith("https://")) {
        continue;
      }
      if (!isIndexablePath(path) || !isPublic(path)) continue;
      const url = `${SITE_URL}${path}`;
      if (seen.has(url)) continue;
      seen.add(url);
      entries.push({
        url,
        lastModified,
        changeFrequency: "weekly",
        priority,
      });
    }
  } catch (error) {
    console.error("[sitemap] block skipped:", error);
  }
}
