// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { classifyTextCategories, type NewsLanguage, type NewsSearchItem } from "./news-types";

interface LiveFeedSpec {
  id: string;
  label: string;
  language: NewsLanguage;
  url: string;
  requireDragonBallMatch?: boolean;
}

const LIVE_FEEDS: readonly LiveFeedSpec[] = [
  {
    id: "kanzenshuu",
    label: "Kanzenshuu",
    language: "en",
    url: "https://www.kanzenshuu.com/feed/",
  },
  {
    id: "ann",
    label: "Anime News Network",
    language: "en",
    url: "https://www.animenewsnetwork.com/all/rss.xml?ann-edition=us",
    requireDragonBallMatch: true,
  },
  {
    id: "crunchyroll-fr",
    label: "Crunchyroll News FR",
    language: "fr",
    url: "https://cr-news-api-service.prd.crunchyrollsvc.com/v1/fr-FR/rss",
    requireDragonBallMatch: true,
  },
];

const DB_MATCH_RE =
  /\b(dragon\s*ball|goku|vegeta|beerus|daima|toriyama|toyotar[oō]|broly|dokkan|sparking|xenoverse|sand\s*land)\b/i;

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = re.exec(block);
  return match?.[1] ? decodeXmlEntities(match[1]) : "";
}

function extractImage(block: string): string | null {
  const mediaMatch =
    /(?:media:content|media:thumbnail|enclosure)[^>]+url=["'](https?:\/\/[^"']+)["']/i.exec(block);
  if (mediaMatch?.[1]) return mediaMatch[1];
  const imgMatch = /<img[^>]+src=["'](https?:\/\/[^"']+)["']/i.exec(block);
  return imgMatch?.[1] ?? null;
}

function parseRssFeed(xml: string, spec: LiveFeedSpec): NewsSearchItem[] {
  const items: NewsSearchItem[] = [];
  const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRe.exec(xml)) !== null) {
    const block = match[1] ?? "";
    const title = extractTag(block, "title");
    const link = extractTag(block, "link");
    const description = extractTag(block, "description");
    const pubDateRaw = extractTag(block, "pubDate");
    if (!title || !link) continue;
    if (spec.requireDragonBallMatch && !DB_MATCH_RE.test(`${title} ${description}`)) {
      continue;
    }
    const parsedDate = pubDateRaw ? new Date(pubDateRaw) : null;
    const validDate = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : new Date();
    const publishedIso = validDate.toISOString().slice(0, 10);
    const categories = classifyTextCategories(`${title} ${description}`);
    const slugBase = title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 64);
    items.push({
      slug: `ext-${spec.id}-${slugBase || validDate.getTime()}`,
      title,
      excerpt: description.slice(0, 220) || title,
      image: extractImage(block),
      dateLabel: validDate.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      publishedIso,
      year: validDate.getUTCFullYear(),
      source: "external",
      sourceLabel: spec.label,
      language: spec.language,
      externalUrl: link,
      categories,
      primaryCategory: categories[0] ?? "events",
      tags: [spec.label, spec.language.toUpperCase()],
    });
    if (items.length >= 24) break;
  }
  return items;
}

async function fetchOneFeed(spec: LiveFeedSpec): Promise<NewsSearchItem[]> {
  try {
    const res = await fetch(spec.url, {
      headers: {
        "User-Agent": "ShenronNewsBot/1.0 (+https://dragonballfr.com/news)",
        Accept: "application/rss+xml, application/xml, text/xml;q=0.9",
      },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRssFeed(xml, spec);
  } catch {
    return [];
  }
}

/** Fetch and deduplicate live multi-source, multilingual Dragon Ball news. */
export async function fetchLiveExternalNews(): Promise<NewsSearchItem[]> {
  const batches = await Promise.all(LIVE_FEEDS.map(fetchOneFeed));
  const merged = batches.flat();
  const seen = new Set<string>();
  const deduped: NewsSearchItem[] = [];
  for (const item of merged) {
    const key = item.title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }
  return deduped.toSorted((a, b) => b.publishedIso.localeCompare(a.publishedIso));
}
