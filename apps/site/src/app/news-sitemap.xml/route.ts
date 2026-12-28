// SPDX-License-Identifier: Apache-2.0
import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { posts as postsTable } from "@/db/schema";
import { publicPostFilter } from "@/lib/posts";
import { SITE_URL } from "@/lib/config";
import { escapeSitemapXml } from "@/lib/source-sitemaps";

export const revalidate = 600;

/**
 * Google News Sitemap (xmlns:news 0.9) for Top Stories & Google Discover eligibility.
 * Emits the most recent published editorial posts (Google News prioritizes the last 48 hours).
 */
export async function GET() {
  let rows: Array<{
    slug: string;
    title: string;
    publishedAt: Date | null;
    updatedAt: Date | null;
    tags: string[] | null;
  }> = [];

  try {
    rows = await db.query.posts.findMany({
      where: publicPostFilter(),
      orderBy: [desc(postsTable.publishedAt), desc(postsTable.id)],
      limit: 100,
      columns: {
        slug: true,
        title: true,
        publishedAt: true,
        updatedAt: true,
        tags: true,
      },
    });
  } catch (error) {
    console.error("[news-sitemap] query skipped:", error);
  }

  const urls = rows
    .filter((row) => row.slug && row.title && (row.publishedAt || row.updatedAt))
    .map((row) => {
      const pubDate = (row.publishedAt ?? row.updatedAt)!.toISOString();
      const keywords = [...new Set(["Dragon Ball", ...(row.tags ?? [])])].slice(0, 10).join(", ");
      const loc = `${SITE_URL}/news/${encodeURIComponent(row.slug)}`;
      return [
        "  <url>",
        `    <loc>${escapeSitemapXml(loc)}</loc>`,
        "    <news:news>",
        "      <news:publication>",
        "        <news:name>Dragon Ball France (DBFR)</news:name>",
        "        <news:language>fr</news:language>",
        "      </news:publication>",
        `      <news:publication_date>${escapeSitemapXml(pubDate)}</news:publication_date>`,
        `      <news:title>${escapeSitemapXml(row.title)}</news:title>`,
        `      <news:keywords>${escapeSitemapXml(keywords)}</news:keywords>`,
        "    </news:news>",
        "  </url>",
      ].join("\n");
    })
    .join("\n");

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">',
    urls,
    "</urlset>",
  ].join("\n");

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
