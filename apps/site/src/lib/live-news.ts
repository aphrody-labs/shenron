// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { classifyTextCategories, type NewsLanguage, type NewsSearchItem } from "./news-types";

interface LiveFeedSpec {
  id: string;
  label: string;
  language: NewsLanguage;
  url: string;
  requireDragonBallMatch?: boolean;
  maxItems?: number;
}

const LIVE_FEEDS: readonly LiveFeedSpec[] = [
  // French (FR)
  {
    id: "dbs-france",
    label: "Dragon Ball Super France",
    language: "fr",
    url: "https://dragonballsuper-france.fr/feed/",
    maxItems: 12,
  },
  {
    id: "crunchyroll-fr",
    label: "Crunchyroll News FR",
    language: "fr",
    url: "https://cr-news-api-service.prd.crunchyrollsvc.com/v1/fr-FR/rss",
    requireDragonBallMatch: true,
    maxItems: 12,
  },
  // English (EN)
  {
    id: "kanzenshuu",
    label: "Kanzenshuu",
    language: "en",
    url: "https://www.kanzenshuu.com/feed/",
    maxItems: 12,
  },
  {
    id: "ann",
    label: "Anime News Network",
    language: "en",
    url: "https://www.animenewsnetwork.com/all/rss.xml?ann-edition=us",
    requireDragonBallMatch: true,
    maxItems: 12,
  },
  {
    id: "crunchyroll-en",
    label: "Crunchyroll News EN",
    language: "en",
    url: "https://cr-news-api-service.prd.crunchyrollsvc.com/v1/en-US/rss",
    requireDragonBallMatch: true,
    maxItems: 12,
  },
  // Japanese (JA)
  {
    id: "google-news-ja",
    label: "日本ニュース (JP)",
    language: "ja",
    url: "https://news.google.com/rss/search?q=%E3%83%89%E3%83%A9%E3%82%B4%E3%83%B3%E3%83%9C%E3%83%BC%E3%83%AB&hl=ja&gl=JP&ceid=JP:ja",
    requireDragonBallMatch: true,
    maxItems: 12,
  },
  {
    id: "hobby-watch-jp",
    label: "HOBBY Watch",
    language: "ja",
    url: "https://hobby.watch.impress.co.jp/data/rss/1.0/hbw/feed.rdf",
    requireDragonBallMatch: true,
    maxItems: 12,
  },
  {
    id: "animeanime-jp",
    label: "アニメ！アニメ！",
    language: "ja",
    url: "https://animeanime.jp/rss/index.rdf",
    requireDragonBallMatch: true,
    maxItems: 12,
  },
];

const DB_MATCH_RE =
  /(?:\b(?:dragon\s*ball|goku|vegeta|beerus|daima|toriyama|toyotar[oō]|broly|dokkan|sparking|xenoverse|sand\s*land)\b|ドラゴンボール|鳥山明|とよたろう|孫悟空|悟空|ベジータ|ダイマ|ビルス|ブロリー|ドッカンバトル|スパーキング|ゼノバース|スーパーダイバーズ)/iu;

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tag: string): string {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i");
  const match = re.exec(block);
  return match?.[1] ? decodeXmlEntities(match[1]) : "";
}

function extractLink(block: string): string {
  const direct = extractTag(block, "link");
  if (direct.startsWith("http")) return direct;
  const atomHref = /<link\b[^>]+href=["'](https?:\/\/[^"']+)["']/i.exec(block);
  return atomHref?.[1] ?? "";
}

function extractImage(block: string): string | null {
  const mediaMatch =
    /(?:media:content|media:thumbnail|enclosure)[^>]+url=["'](https?:\/\/[^"']+)["']/i.exec(block);
  if (mediaMatch?.[1]) return mediaMatch[1];
  const imgMatch = /<img[^>]+src=["'](https?:\/\/[^"']+)["']/i.exec(block);
  return imgMatch?.[1] ?? null;
}

function stableHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function parseRssFeed(xml: string, spec: LiveFeedSpec): NewsSearchItem[] {
  const items: NewsSearchItem[] = [];
  const limit = spec.maxItems ?? 24;
  const itemRe = /<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRe.exec(xml)) !== null) {
    const block = match[1] ?? "";
    const title = extractTag(block, "title");
    const link = extractLink(block);
    const description =
      extractTag(block, "description") ||
      extractTag(block, "summary") ||
      extractTag(block, "content");
    const pubDateRaw =
      extractTag(block, "pubDate") ||
      extractTag(block, "dc:date") ||
      extractTag(block, "published") ||
      extractTag(block, "updated");
    if (!title || !link) continue;
    if (spec.requireDragonBallMatch && !DB_MATCH_RE.test(`${title} ${description}`)) {
      continue;
    }
    const parsedDate = pubDateRaw ? new Date(pubDateRaw) : null;
    const validDate = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : new Date();
    const publishedIso = validDate.toISOString().slice(0, 10);
    const categories = classifyTextCategories(`${title} ${description}`);
    const sourcePublisher = extractTag(block, "source");
    const sourceLabel = sourcePublisher || spec.label;
    const slugBase = title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 56);
    const slugSuffix = slugBase
      ? `${slugBase}-${stableHash(link)}`
      : stableHash(`${title}|${link}`);
    items.push({
      slug: `ext-${spec.id}-${slugSuffix}`,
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
      sourceLabel,
      language: spec.language,
      externalUrl: link,
      categories,
      primaryCategory: categories[0] ?? "events",
      tags: [sourceLabel, spec.language.toUpperCase()],
    });
    if (items.length >= limit) break;
  }
  return items;
}

async function fetchOneFeed(spec: LiveFeedSpec): Promise<NewsSearchItem[]> {
  try {
    const res = await fetch(spec.url, {
      headers: {
        "User-Agent": "ShenronNewsBot/1.0 (+https://dragonballfr.com/news)",
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9",
      },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(4500),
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
      .normalize("NFKC")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }
  return deduped.toSorted((a, b) => b.publishedIso.localeCompare(a.publishedIso));
}
