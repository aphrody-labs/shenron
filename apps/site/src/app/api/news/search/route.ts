// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { posts as postsTable } from "@/db/schema";
import { publicPostFilter } from "@/lib/posts";
import { dateCourte } from "@/lib/dates";
import { getAllOfficialNewsRecords, toNewsSearchItem } from "@/lib/news-catalog";
import {
  classifyTextCategories,
  NEWS_CATEGORIES,
  type NewsCategory,
  type NewsSearchItem,
  type NewsSourceKind,
} from "@/lib/news-types";

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function buildSnippet(text: string, tokens: string[]): { snippet: string | null; hits: number } {
  if (!text || tokens.length === 0) return { snippet: null, hits: 0 };
  const normText = norm(text);
  let hits = 0;
  let firstIdx = -1;
  for (const t of tokens) {
    let pos = 0;
    while (pos < normText.length) {
      const idx = normText.indexOf(t, pos);
      if (idx === -1) break;
      hits++;
      if (firstIdx === -1 || idx < firstIdx) firstIdx = idx;
      pos = idx + t.length;
    }
  }
  if (hits === 0 || firstIdx === -1) return { snippet: null, hits: 0 };

  const start = Math.max(0, firstIdx - 65);
  const end = Math.min(text.length, firstIdx + 135);
  const raw = text.slice(start, end).replace(/\s+/g, " ").trim();
  return {
    snippet: `${start > 0 ? "…" : ""}${raw}${end < text.length ? "…" : ""}`,
    hits,
  };
}

function isValidCategory(raw: string | null): raw is NewsCategory {
  return Boolean(raw && (NEWS_CATEGORIES as readonly string[]).includes(raw));
}

interface SearchableEntry {
  item: NewsSearchItem;
  searchBody: string;
}

async function loadEditorialNews(): Promise<SearchableEntry[]> {
  try {
    const rows = await db.query.posts.findMany({
      where: publicPostFilter(),
      orderBy: [desc(postsTable.publishedAt), desc(postsTable.id)],
      limit: 300,
      columns: {
        slug: true,
        title: true,
        excerpt: true,
        cover: true,
        publishedAt: true,
        readingMinutes: true,
        tags: true,
        body: true,
      },
    });

    return rows.map((row) => {
      const publishedAt = row.publishedAt ?? new Date(0);
      const publishedIso = publishedAt.toISOString().slice(0, 10);
      const year = row.publishedAt ? row.publishedAt.getUTCFullYear() : null;
      const tags = row.tags ?? [];
      const categories = classifyTextCategories(`${row.title} ${row.excerpt} ${tags.join(" ")}`);
      return {
        item: {
          slug: row.slug,
          title: row.title,
          excerpt: row.excerpt,
          image: row.cover,
          dateLabel: row.publishedAt ? dateCourte(row.publishedAt) : null,
          publishedIso,
          year,
          source: "editorial",
          sourceLabel: "Rédaction DBFR",
          categories,
          primaryCategory: categories[0],
          tags,
          readingMinutes: row.readingMinutes,
        },
        searchBody: `${row.title} ${row.excerpt} ${tags.join(" ")} ${row.body ?? ""}`,
      };
    });
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const q = sp.get("q")?.trim() ?? "";
  const categoryParam = sp.get("category");
  const categoryFilter = isValidCategory(categoryParam) ? categoryParam : null;
  const yearRaw = sp.get("year");
  const yearFilter = yearRaw && /^\d{4}$/.test(yearRaw) ? Number(yearRaw) : null;
  const sourceParam = sp.get("source");
  const sourceFilter: NewsSourceKind | null =
    sourceParam === "editorial" || sourceParam === "official" ? sourceParam : null;
  const sortParam = sp.get("sort") ?? (q.length >= 2 ? "relevance" : "date-desc");
  const limit = Math.min(Math.max(Number(sp.get("limit") ?? "120") || 120, 1), 350);

  const tokens =
    q.length >= 2
      ? Array.from(
          new Set(
            norm(q)
              .split(/\s+/)
              .map((t) => t.trim())
              .filter((t) => t.length >= 2),
          ),
        )
      : [];

  const [editorialEntries, officialRecords] = await Promise.all([
    loadEditorialNews(),
    Promise.resolve(getAllOfficialNewsRecords()),
  ]);

  const allEntries: SearchableEntry[] = [
    ...editorialEntries,
    ...officialRecords.map((r) => ({
      item: toNewsSearchItem(r),
      searchBody: [
        r.titleFr,
        r.titleEn,
        r.cleanSummaryFr,
        r.publication,
        r.topics.join(" "),
        r.textFr ?? "",
        r.textEn ?? "",
      ].join(" "),
    })),
  ];

  // Match query + source + year first to compute accurate category facet counts
  const queryMatched: NewsSearchItem[] = [];
  const categoryCounts: Record<NewsCategory, number> = {
    games: 0,
    figures: 0,
    manga: 0,
    anime: 0,
    cards: 0,
    events: 0,
  };
  const sourceCounts: Record<NewsSourceKind, number> = {
    editorial: 0,
    official: 0,
    external: 0,
  };
  const yearSet = new Set<number>();

  for (const entry of allEntries) {
    const { item, searchBody } = entry;
    let score = 0;
    let snippet: string | null = null;

    if (tokens.length > 0) {
      const normTitle = norm(item.title);
      const normTags = norm(item.tags.join(" "));
      const normBody = norm(searchBody);
      if (!tokens.every((t) => normBody.includes(t))) continue;

      for (const t of tokens) {
        if (normTitle.includes(t)) score += 14;
        if (normTags.includes(t)) score += 8;
        if (norm(item.excerpt).includes(t)) score += 5;
        if (normBody.includes(t)) score += 3;
      }
      const hit = buildSnippet(searchBody, tokens);
      snippet = hit.snippet;
      score += Math.min(hit.hits, 10);
    }

    if (item.year) yearSet.add(item.year);
    if (yearFilter && item.year !== yearFilter) continue;
    sourceCounts[item.source]++;
    if (sourceFilter && item.source !== sourceFilter) continue;

    for (const c of item.categories) {
      categoryCounts[c]++;
    }

    if (categoryFilter && !item.categories.includes(categoryFilter)) continue;

    queryMatched.push({
      ...item,
      ...(snippet ? { snippet } : {}),
      ...(tokens.length > 0 ? { score } : {}),
    });
  }

  if (sortParam === "relevance" && tokens.length > 0) {
    queryMatched.sort(
      (a, b) => (b.score ?? 0) - (a.score ?? 0) || b.publishedIso.localeCompare(a.publishedIso),
    );
  } else if (sortParam === "date-asc") {
    queryMatched.sort(
      (a, b) => a.publishedIso.localeCompare(b.publishedIso) || a.slug.localeCompare(b.slug),
    );
  } else {
    queryMatched.sort(
      (a, b) => b.publishedIso.localeCompare(a.publishedIso) || b.slug.localeCompare(a.slug),
    );
  }

  const availableYears = [...yearSet].sort((a, b) => b - a);

  return NextResponse.json({
    query: q,
    total: queryMatched.length,
    categoryCounts,
    sourceCounts,
    availableYears,
    items: queryMatched.slice(0, limit),
  });
}
