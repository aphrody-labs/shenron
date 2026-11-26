// SPDX-License-Identifier: Apache-2.0
/**
 * Worldwide Dragon Ball Source & Discovery Connectors.
 *
 * Unbounded by country, language, or endpoint: aggregates ALL Shenron crawlers,
 * scrapers, public APIs, RSS/Atom feeds, XML sitemaps, Internet Archive, Steam,
 * Wikipedia (10 languages), Wikidata, AniList, Jikan/MAL, Kitsu, MusicBrainz,
 * SearXNG, PostgreSQL live seeds, and arbitrary custom endpoints in parallel.
 */
import { createSql } from "@aphrody/shenron-db/sql";
import { decompressBytesNative, parseStructuredPayload, prewarmOrigins } from "./bun-web-runtime";
import { canonicalizeUrl, isAllowedWorldwideUrl, type HarvestCategory } from "./ml-classifier";

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) ShenronHarvester/1.4 (+https://dragonballfr.com)";

export const CONNECTOR_NAMES = [
  "db-seeds",
  "wikipedia-world",
  "wikidata",
  "anilist",
  "jikan",
  "kitsu",
  "musicbrainz",
  "steam",
  "internet-archive",
  "rss-atom",
  "sitemaps",
  "searxng",
  "custom",
] as const;

export type ConnectorName = (typeof CONNECTOR_NAMES)[number];

export interface DiscoveredCandidate {
  url: string;
  connector: ConnectorName;
  priority: number;
  depth: number;
  langHint?: string;
  categoryHint?: HarvestCategory;
  titleHint?: string;
  excerptHint?: string;
  mediaUrls?: string[];
  /** When true, the connector already retrieved full structured content suitable for direct indexing. */
  preIndexed?: boolean;
  provenance?: Record<string, unknown>;
}

export interface ConnectorReport {
  connector: ConnectorName;
  ok: boolean;
  discovered: number;
  durationMs: number;
  error?: string;
}

export interface DiscoveryOptions {
  connectors?: readonly ConnectorName[];
  queries?: readonly string[];
  seeds?: readonly string[];
  rssFeeds?: readonly string[];
  sitemaps?: readonly string[];
  databaseUrl?: string;
  env?: Readonly<Record<string, string | undefined>>;
  fetcher?: typeof fetch;
  maxPerConnector?: number;
  wikiLangs?: readonly string[];
}

export const DEFAULT_WORLD_QUERIES = [
  "Dragon Ball",
  "Dragon Ball Super",
  "Dragon Ball DAIMA",
  "ドラゴンボール",
] as const;

export const DEFAULT_WIKI_LANGS = [
  "fr",
  "en",
  "ja",
  "es",
  "pt",
  "it",
  "de",
  "ko",
  "zh",
  "pl",
] as const;

/** Parse RSS 2.0 / Atom / YouTube Atom feeds into normalized Dragon Ball candidates. */
export function parseRssOrAtomXml(
  xml: string,
  feedUrl: string,
  connector: ConnectorName = "rss-atom",
): DiscoveredCandidate[] {
  const out: DiscoveredCandidate[] = [];
  const stripCdata = (v: string) =>
    v
      .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1")
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, " ")
      .trim();

  // RSS <item> blocks
  for (const m of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const block = m[1] ?? "";
    const linkRaw = /<link[^>]*>([\s\S]*?)<\/link>/i.exec(block)?.[1]?.trim() ?? "";
    const url = canonicalizeUrl(stripCdata(linkRaw));
    if (!url) continue;
    const title = stripCdata(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(block)?.[1] ?? "");
    const desc = stripCdata(/<description[^>]*>([\s\S]*?)<\/description>/i.exec(block)?.[1] ?? "");
    const mediaUrls: string[] = [];
    for (const img of block.matchAll(
      /<(?:enclosure|media:content|media:thumbnail)\b[^>]*url=["']([^"']+)["']/gi,
    )) {
      const mUrl = canonicalizeUrl(img[1]!);
      if (mUrl) mediaUrls.push(mUrl);
    }
    out.push({
      url,
      connector,
      priority: 85,
      depth: 0,
      categoryHint: "news",
      titleHint: title,
      excerptHint: desc.slice(0, 1200),
      mediaUrls,
      provenance: { feedUrl, format: "rss" },
    });
  }

  // Atom / YouTube <entry> blocks
  for (const m of xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)) {
    const block = m[1] ?? "";
    const linkRaw =
      /<link\b[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i.exec(block)?.[1] ??
      /<link\b[^>]*href=["']([^"']+)["']/i.exec(block)?.[1] ??
      "";
    const url = canonicalizeUrl(linkRaw);
    if (!url) continue;
    const title = stripCdata(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(block)?.[1] ?? "");
    const summary = stripCdata(
      /(?:<summary[^>]*>([\s\S]*?)<\/summary>|<media:description[^>]*>([\s\S]*?)<\/media:description>|<content[^>]*>([\s\S]*?)<\/content>)/i.exec(
        block,
      )?.[1] ??
        /<media:description[^>]*>([\s\S]*?)<\/media:description>/i.exec(block)?.[1] ??
        "",
    );
    const mediaUrls: string[] = [];
    for (const img of block.matchAll(/<media:thumbnail\b[^>]*url=["']([^"']+)["']/gi)) {
      const mUrl = canonicalizeUrl(img[1]!);
      if (mUrl) mediaUrls.push(mUrl);
    }
    out.push({
      url,
      connector,
      priority: 85,
      depth: 0,
      categoryHint: "news",
      titleHint: title,
      excerptHint: summary.slice(0, 1200),
      mediaUrls,
      provenance: { feedUrl, format: "atom" },
    });
  }

  return out;
}

/** Extract <loc> entries from XML sitemaps and sitemapindex documents via native `Bun.XML.parse` (with regex fallback). */
export function parseSitemapXml(xml: string): { isIndex: boolean; locs: string[] } {
  const isIndex = /<sitemapindex\b/i.test(xml);
  const parsed = parseStructuredPayload(xml, "application/xml");
  if (parsed.format === "xml" && parsed.data && typeof parsed.data === "object") {
    const root = parsed.data as Record<string, unknown>;
    const container = (root.sitemapindex ?? root.urlset) as Record<string, unknown> | undefined;
    const rawItems = container?.sitemap ?? container?.url;
    const list = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
    const locs = list
      .map((entry) => {
        if (!entry || typeof entry !== "object") return "";
        const loc = (entry as Record<string, unknown>).loc;
        return typeof loc === "string" ? loc.trim() : "";
      })
      .filter((u) => Boolean(u && isAllowedWorldwideUrl(u)));
    if (locs.length > 0) return { isIndex, locs };
  }
  const locs = [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)]
    .map((m) => m[1]!.trim().replaceAll("&amp;", "&"))
    .filter((u) => isAllowedWorldwideUrl(u));
  return { isIndex, locs };
}

async function discoverDbSeeds(databaseUrl: string, limit: number): Promise<DiscoveredCandidate[]> {
  if (!databaseUrl.trim()) return [];
  const sql = createSql({
    url: databaseUrl.trim(),
    applicationName: "shenron-harvester-db-seeds",
    max: 2,
    prepare: false,
  });
  const out = new Map<string, DiscoveredCandidate>();
  const push = (
    raw: unknown,
    categoryHint: HarvestCategory,
    priority: number,
    titleHint?: unknown,
    sourceId?: unknown,
  ) => {
    if (typeof raw !== "string") return;
    const url = canonicalizeUrl(raw);
    if (!url || out.has(url)) return;
    out.set(url, {
      url,
      connector: "db-seeds",
      priority,
      depth: 0,
      categoryHint,
      titleHint: typeof titleHint === "string" ? titleHint : undefined,
      provenance: { dbSeed: true, sourceId: typeof sourceId === "string" ? sourceId : undefined },
    });
  };
  try {
    const cap = Math.min(500, Math.max(20, limit));
    const settled = await Promise.allSettled([
      sql`SELECT id, name, url FROM bot.db_sources WHERE url IS NOT NULL LIMIT ${cap}`,
      sql`SELECT DISTINCT official_source_url AS url, title FROM bot.db_episodes WHERE visible = true AND official_source_url IS NOT NULL LIMIT ${cap}`,
      sql`SELECT DISTINCT trailer_url AS url, title FROM bot.db_movies WHERE visible = true AND trailer_url IS NOT NULL LIMIT ${cap}`,
      sql`SELECT DISTINCT official_url AS url, title FROM bot.db_games WHERE visible = true AND official_url IS NOT NULL LIMIT ${cap}`,
      sql`SELECT DISTINCT source_url AS url, title FROM bot.db_databooks WHERE visible = true AND source_url IS NOT NULL LIMIT ${cap}`,
      sql`SELECT url, title, kind FROM public.external_source_records WHERE url IS NOT NULL ORDER BY fetched_at DESC LIMIT ${Math.min(100, cap)}`,
    ]);
    const categories: Array<{ cat: HarvestCategory; prio: number }> = [
      { cat: "lore", prio: 95 },
      { cat: "anime", prio: 80 },
      { cat: "anime", prio: 75 },
      { cat: "games", prio: 80 },
      { cat: "databook", prio: 85 },
      { cat: "lore", prio: 60 },
    ];
    for (let i = 0; i < settled.length; i++) {
      const res = settled[i]!;
      if (res.status !== "fulfilled") continue;
      for (const row of res.value as Array<Record<string, unknown>>) {
        push(row.url, categories[i]!.cat, categories[i]!.prio, row.title ?? row.name, row.id);
      }
    }
  } finally {
    await sql.close({ timeout: 3 }).catch(() => {});
  }
  return [...out.values()];
}

async function discoverWikipediaWorld(
  queries: readonly string[],
  langs: readonly string[],
  maxPerConnector: number,
  fetcher: typeof fetch,
): Promise<DiscoveredCandidate[]> {
  const out = new Map<string, DiscoveredCandidate>();
  const primaryQuery = queries[0] ?? "Dragon Ball";
  const perLangLimit = Math.max(
    4,
    Math.min(20, Math.ceil(maxPerConnector / Math.max(1, langs.length))),
  );

  await Promise.allSettled(
    langs.map(async (lang) => {
      const q =
        lang === "ja"
          ? "ドラゴンボール"
          : lang === "zh"
            ? "七龙珠"
            : lang === "ko"
              ? "드래곤볼"
              : primaryQuery;
      const api = new URL(`https://${lang}.wikipedia.org/w/api.php`);
      api.searchParams.set("action", "query");
      api.searchParams.set("list", "search");
      api.searchParams.set("srsearch", q);
      api.searchParams.set("srlimit", String(perLangLimit));
      api.searchParams.set("format", "json");
      const res = await fetcher(api.toString(), {
        headers: { "user-agent": UA },
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        query?: { search?: Array<{ title?: string; snippet?: string; pageid?: number }> };
      };
      for (const hit of json.query?.search ?? []) {
        if (!hit.title) continue;
        const pageUrl = canonicalizeUrl(
          `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, "_"))}`,
        );
        if (!pageUrl || out.has(pageUrl)) continue;
        out.set(pageUrl, {
          url: pageUrl,
          connector: "wikipedia-world",
          priority: 82,
          depth: 0,
          langHint: lang,
          categoryHint: "lore",
          titleHint: hit.title,
          excerptHint: (hit.snippet ?? "")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim(),
          provenance: { wikipediaLang: lang, pageId: hit.pageid },
        });
      }
    }),
  );

  return [...out.values()].slice(0, maxPerConnector);
}

async function discoverWikidata(
  queries: readonly string[],
  maxPerConnector: number,
  fetcher: typeof fetch,
): Promise<DiscoveredCandidate[]> {
  const out = new Map<string, DiscoveredCandidate>();
  for (const q of queries.slice(0, 3)) {
    const api = new URL("https://www.wikidata.org/w/api.php");
    api.searchParams.set("action", "wbsearchentities");
    api.searchParams.set("search", q);
    api.searchParams.set("language", "en");
    api.searchParams.set("limit", "10");
    api.searchParams.set("format", "json");
    const res = await fetcher(api.toString(), {
      headers: { "user-agent": UA },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) continue;
    const json = (await res.json()) as {
      search?: Array<{ id?: string; concepturi?: string; label?: string; description?: string }>;
    };
    for (const item of json.search ?? []) {
      const url = canonicalizeUrl(
        item.concepturi ?? (item.id ? `https://www.wikidata.org/wiki/${item.id}` : ""),
      );
      if (!url || out.has(url)) continue;
      out.set(url, {
        url,
        connector: "wikidata",
        priority: 76,
        depth: 0,
        categoryHint: "lore",
        titleHint: item.label ?? item.id,
        excerptHint: item.description ?? "",
        provenance: { wikidataId: item.id, query: q },
      });
    }
  }
  return [...out.values()].slice(0, maxPerConnector);
}

async function discoverAniList(
  queries: readonly string[],
  maxPerConnector: number,
  fetcher: typeof fetch,
): Promise<DiscoveredCandidate[]> {
  const out = new Map<string, DiscoveredCandidate>();
  for (const mediaType of ["ANIME", "MANGA"] as const) {
    const res = await fetcher("https://graphql.anilist.co", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", "user-agent": UA },
      body: JSON.stringify({
        query:
          "query($s:String,$t:MediaType){Page(perPage:15){media(search:$s,type:$t){id siteUrl title{romaji english native} description(asHtml:false) coverImage{extraLarge large} bannerImage externalLinks{url site language}}}}",
        variables: { s: queries[0] ?? "Dragon Ball", t: mediaType },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) continue;
    const json = (await res.json()) as {
      data?: {
        Page?: {
          media?: Array<{
            id?: number;
            siteUrl?: string;
            title?: { romaji?: string; english?: string; native?: string };
            description?: string;
            coverImage?: { extraLarge?: string; large?: string };
            bannerImage?: string;
            externalLinks?: Array<{ url?: string; site?: string; language?: string }>;
          }>;
        };
      };
    };
    for (const m of json.data?.Page?.media ?? []) {
      const title = m.title?.english || m.title?.romaji || m.title?.native || "Dragon Ball";
      const mediaUrls = [m.coverImage?.extraLarge, m.coverImage?.large, m.bannerImage]
        .map((u) => (u ? canonicalizeUrl(u) : null))
        .filter((u): u is string => Boolean(u));
      const siteUrl = m.siteUrl ? canonicalizeUrl(m.siteUrl) : null;
      if (siteUrl && !out.has(siteUrl)) {
        out.set(siteUrl, {
          url: siteUrl,
          connector: "anilist",
          priority: 88,
          depth: 0,
          categoryHint: mediaType === "MANGA" ? "manga" : "anime",
          titleHint: title,
          excerptHint: (m.description ?? "").slice(0, 1200),
          mediaUrls,
          preIndexed: Boolean(m.description && m.description.length > 40),
          provenance: { anilistId: m.id, mediaType, nativeTitle: m.title?.native },
        });
      }
      // Also enqueue every worldwide official external link (Crunchyroll, JP official sites, Shueisha, etc.)
      for (const ext of m.externalLinks ?? []) {
        const extUrl = ext.url ? canonicalizeUrl(ext.url) : null;
        if (!extUrl || out.has(extUrl)) continue;
        out.set(extUrl, {
          url: extUrl,
          connector: "anilist",
          priority: 84,
          depth: 0,
          langHint: ext.language?.toLowerCase().slice(0, 2),
          categoryHint: mediaType === "MANGA" ? "manga" : "anime",
          titleHint: `${title} — ${ext.site ?? "Official"}`,
          provenance: { anilistId: m.id, externalSite: ext.site },
        });
      }
    }
  }
  return [...out.values()].slice(0, maxPerConnector);
}

async function discoverJikan(
  queries: readonly string[],
  maxPerConnector: number,
  fetcher: typeof fetch,
): Promise<DiscoveredCandidate[]> {
  const out = new Map<string, DiscoveredCandidate>();
  const q = queries[0] ?? "Dragon Ball";
  for (const kind of ["anime", "manga"] as const) {
    const api = new URL(`https://api.jikan.moe/v4/${kind}`);
    api.searchParams.set("q", q);
    api.searchParams.set("limit", "15");
    const res = await fetcher(api.toString(), {
      headers: { "user-agent": UA },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) continue;
    const json = (await res.json()) as {
      data?: Array<{
        mal_id?: number;
        url?: string;
        title?: string;
        title_japanese?: string;
        synopsis?: string;
        images?: { jpg?: { large_image_url?: string }; webp?: { large_image_url?: string } };
      }>;
    };
    for (const item of json.data ?? []) {
      const url = item.url ? canonicalizeUrl(item.url) : null;
      if (!url || out.has(url)) continue;
      const mediaUrls = [item.images?.webp?.large_image_url, item.images?.jpg?.large_image_url]
        .map((u) => (u ? canonicalizeUrl(u) : null))
        .filter((u): u is string => Boolean(u));
      out.set(url, {
        url,
        connector: "jikan",
        priority: 84,
        depth: 0,
        categoryHint: kind,
        titleHint: item.title ?? "Dragon Ball",
        excerptHint: (item.synopsis ?? "").slice(0, 1200),
        mediaUrls,
        preIndexed: Boolean(item.synopsis && item.synopsis.length > 40),
        provenance: { malId: item.mal_id, titleJa: item.title_japanese },
      });
    }
  }
  return [...out.values()].slice(0, maxPerConnector);
}

async function discoverKitsu(
  queries: readonly string[],
  maxPerConnector: number,
  fetcher: typeof fetch,
): Promise<DiscoveredCandidate[]> {
  const out = new Map<string, DiscoveredCandidate>();
  const q = queries[0] ?? "Dragon Ball";
  for (const kind of ["anime", "manga"] as const) {
    const api = new URL(`https://kitsu.io/api/edge/${kind}`);
    api.searchParams.set("filter[text]", q);
    api.searchParams.set("page[limit]", "10");
    const res = await fetcher(api.toString(), {
      headers: { accept: "application/vnd.api+json", "user-agent": UA },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) continue;
    const json = (await res.json()) as {
      data?: Array<{
        id?: string;
        attributes?: {
          slug?: string;
          canonicalTitle?: string;
          synopsis?: string;
          posterImage?: { large?: string; original?: string };
        };
      }>;
    };
    for (const item of json.data ?? []) {
      const slug = item.attributes?.slug ?? item.id;
      if (!slug) continue;
      const url = canonicalizeUrl(`https://kitsu.io/${kind}/${slug}`);
      if (!url || out.has(url)) continue;
      const mediaUrls = [
        item.attributes?.posterImage?.original,
        item.attributes?.posterImage?.large,
      ]
        .map((u) => (u ? canonicalizeUrl(u) : null))
        .filter((u): u is string => Boolean(u));
      out.set(url, {
        url,
        connector: "kitsu",
        priority: 78,
        depth: 0,
        categoryHint: kind,
        titleHint: item.attributes?.canonicalTitle ?? slug,
        excerptHint: (item.attributes?.synopsis ?? "").slice(0, 1200),
        mediaUrls,
        preIndexed: Boolean(item.attributes?.synopsis && item.attributes.synopsis.length > 40),
        provenance: { kitsuId: item.id, kind },
      });
    }
  }
  return [...out.values()].slice(0, maxPerConnector);
}

async function discoverMusicBrainz(
  queries: readonly string[],
  maxPerConnector: number,
  fetcher: typeof fetch,
): Promise<DiscoveredCandidate[]> {
  const out = new Map<string, DiscoveredCandidate>();
  const api = new URL("https://musicbrainz.org/ws/2/release-group");
  api.searchParams.set("query", queries[0] ?? "Dragon Ball");
  api.searchParams.set("limit", String(Math.min(25, maxPerConnector)));
  api.searchParams.set("fmt", "json");
  const res = await fetcher(api.toString(), {
    headers: { "user-agent": UA },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    "release-groups"?: Array<{
      id?: string;
      title?: string;
      "primary-type"?: string;
      "first-release-date"?: string;
    }>;
  };
  for (const rg of json["release-groups"] ?? []) {
    if (!rg.id) continue;
    const url = canonicalizeUrl(`https://musicbrainz.org/release-group/${rg.id}`);
    if (!url || out.has(url)) continue;
    out.set(url, {
      url,
      connector: "musicbrainz",
      priority: 74,
      depth: 0,
      categoryHint: "music",
      titleHint: rg.title ?? rg.id,
      excerptHint: `Dragon Ball OST / Soundtrack — ${rg.title ?? ""} (${rg["primary-type"] ?? "Album"}, ${rg["first-release-date"] ?? "unknown date"}).`,
      preIndexed: true,
      provenance: { musicbrainzId: rg.id, releaseDate: rg["first-release-date"] },
    });
  }
  return [...out.values()];
}

async function discoverSteam(
  queries: readonly string[],
  maxPerConnector: number,
  fetcher: typeof fetch,
): Promise<DiscoveredCandidate[]> {
  const out = new Map<string, DiscoveredCandidate>();
  const api = new URL("https://store.steampowered.com/api/storesearch/");
  api.searchParams.set("term", queries[0] ?? "Dragon Ball");
  api.searchParams.set("l", "english");
  api.searchParams.set("cc", "US");
  const res = await fetcher(api.toString(), {
    headers: { "user-agent": UA },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    items?: Array<{ id?: number; name?: string; tiny_image?: string }>;
  };
  for (const item of (json.items ?? []).slice(0, maxPerConnector)) {
    if (!item.id) continue;
    const url = canonicalizeUrl(`https://store.steampowered.com/app/${item.id}/`);
    if (!url || out.has(url)) continue;
    const headerImg = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${item.id}/header.jpg`;
    out.set(url, {
      url,
      connector: "steam",
      priority: 82,
      depth: 0,
      categoryHint: "games",
      titleHint: item.name ?? `Steam App ${item.id}`,
      excerptHint: `Dragon Ball PC video game on Steam: ${item.name ?? item.id}.`,
      mediaUrls: [headerImg],
      provenance: { steamAppId: item.id },
    });
  }
  return [...out.values()];
}

async function discoverInternetArchive(
  queries: readonly string[],
  maxPerConnector: number,
  fetcher: typeof fetch,
): Promise<DiscoveredCandidate[]> {
  const out = new Map<string, DiscoveredCandidate>();
  const q = queries[0] ?? "dragon ball";
  for (const mediaType of ["movies", "image", "texts", "audio"] as const) {
    const api = new URL("https://archive.org/advancedsearch.php");
    api.searchParams.set("q", `(${q}) AND mediatype:${mediaType}`);
    for (const fl of ["identifier", "title", "creator", "date", "language", "mediatype"]) {
      api.searchParams.append("fl[]", fl);
    }
    api.searchParams.set("rows", String(Math.max(5, Math.ceil(maxPerConnector / 4))));
    api.searchParams.set("page", "1");
    api.searchParams.set("output", "json");
    const res = await fetcher(api.toString(), {
      headers: { "user-agent": UA },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) continue;
    const json = (await res.json()) as {
      response?: {
        docs?: Array<{
          identifier?: string;
          title?: string;
          creator?: string | string[];
          date?: string;
          language?: string | string[];
          mediatype?: string;
        }>;
      };
    };
    for (const doc of json.response?.docs ?? []) {
      if (!doc.identifier) continue;
      const url = canonicalizeUrl(
        `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
      );
      if (!url || out.has(url)) continue;
      const title = Array.isArray(doc.title) ? doc.title[0] : (doc.title ?? doc.identifier);
      const creator = Array.isArray(doc.creator) ? doc.creator.join(", ") : (doc.creator ?? "");
      out.set(url, {
        url,
        connector: "internet-archive",
        priority: 72,
        depth: 0,
        categoryHint: "archive",
        titleHint: String(title),
        excerptHint: `Internet Archive (${mediaType}): ${title}${creator ? ` — ${creator}` : ""}${doc.date ? ` (${doc.date})` : ""}.`,
        preIndexed: true,
        provenance: { archiveIdentifier: doc.identifier, mediaType, date: doc.date },
      });
    }
  }
  return [...out.values()].slice(0, maxPerConnector);
}

async function discoverRssAtomFeeds(
  feeds: readonly string[],
  maxPerConnector: number,
  fetcher: typeof fetch,
): Promise<DiscoveredCandidate[]> {
  const defaultFeeds = [
    "https://www.kanzenshuu.com/feed/",
    "https://www.animenewsnetwork.com/all/rss.xml?ann-edition=us",
  ];
  const targets = [...new Set([...feeds, ...defaultFeeds])];
  const out = new Map<string, DiscoveredCandidate>();

  await Promise.allSettled(
    targets.map(async (feedUrl) => {
      if (!isAllowedWorldwideUrl(feedUrl)) return;
      const res = await fetcher(feedUrl, {
        headers: {
          "user-agent": UA,
          accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
        },
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) return;
      const xml = await res.text();
      for (const cand of parseRssOrAtomXml(xml, feedUrl, "rss-atom")) {
        if (!out.has(cand.url)) out.set(cand.url, cand);
      }
    }),
  );

  return [...out.values()].slice(0, maxPerConnector);
}

async function discoverSitemaps(
  sitemapOriginsOrUrls: readonly string[],
  maxPerConnector: number,
  fetcher: typeof fetch,
): Promise<DiscoveredCandidate[]> {
  const queue = sitemapOriginsOrUrls
    .map((raw) => {
      try {
        const u = new URL(raw);
        return /\.xml(\?|$)/i.test(u.pathname) ? u.href : `${u.origin}/sitemap.xml`;
      } catch {
        return "";
      }
    })
    .filter((u) => Boolean(u && isAllowedWorldwideUrl(u)));
  const seenSitemaps = new Set<string>();
  const out = new Map<string, DiscoveredCandidate>();

  while (queue.length > 0 && seenSitemaps.size < 25 && out.size < maxPerConnector) {
    const smUrl = queue.shift()!;
    if (seenSitemaps.has(smUrl)) continue;
    seenSitemaps.add(smUrl);
    try {
      const res = await fetcher(smUrl, {
        headers: { "user-agent": UA, accept: "application/xml, text/xml, application/gzip" },
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) continue;
      let xml: string;
      if (/\.gz(\?|$)/i.test(smUrl) || (res.headers.get("content-type") ?? "").includes("gzip")) {
        const gzBytes = new Uint8Array(await res.arrayBuffer());
        xml = new TextDecoder().decode(decompressBytesNative(gzBytes, "gzip"));
      } else {
        xml = await res.text();
      }
      const { isIndex, locs } = parseSitemapXml(xml);
      if (isIndex) {
        for (const loc of locs.slice(0, 10)) {
          if (!seenSitemaps.has(loc)) queue.push(loc);
        }
      } else {
        for (const loc of locs) {
          if (out.size >= maxPerConnector) break;
          if (/\.(jpe?g|png|gif|webp|svg|css|js|woff2?|mp4|pdf|zip)(\?|$)/i.test(loc)) continue;
          const canon = canonicalizeUrl(loc);
          if (!canon || out.has(canon)) continue;
          out.set(canon, {
            url: canon,
            connector: "sitemaps",
            priority: 75,
            depth: 0,
            provenance: { sitemap: smUrl },
          });
        }
      }
    } catch {
      // ignore unreachable sitemap
    }
  }
  return [...out.values()];
}

async function discoverSearxng(
  queries: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  maxPerConnector: number,
  fetcher: typeof fetch,
): Promise<DiscoveredCandidate[]> {
  const base = env.SEARXNG_URL?.trim();
  if (!base) return [];
  const out = new Map<string, DiscoveredCandidate>();
  for (const q of queries.slice(0, 4)) {
    const u = new URL("/search", base);
    u.searchParams.set("q", q);
    u.searchParams.set("format", "json");
    const res = await fetcher(u.toString(), {
      headers: { "user-agent": UA },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) continue;
    const json = (await res.json()) as {
      results?: Array<{ url?: string; title?: string; content?: string }>;
    };
    for (const r of json.results ?? []) {
      const url = r.url ? canonicalizeUrl(r.url) : null;
      if (!url || out.has(url)) continue;
      out.set(url, {
        url,
        connector: "searxng",
        priority: 86,
        depth: 0,
        titleHint: r.title,
        excerptHint: r.content,
        provenance: { searxngQuery: q },
      });
    }
  }
  return [...out.values()].slice(0, maxPerConnector);
}

export type WorldwideDiscovery = { candidates: DiscoveredCandidate[]; reports: ConnectorReport[] };

/**
 * Run all enabled worldwide Dragon Ball connectors asynchronously in parallel.
 * Failures in one connector are isolated and reported without blocking any other connector.
 */
export async function runWorldwideDiscovery(
  options: DiscoveryOptions = {},
): Promise<WorldwideDiscovery> {
  const enabled = new Set<ConnectorName>(
    options.connectors?.length ? options.connectors : CONNECTOR_NAMES,
  );
  const queries = options.queries?.length ? options.queries : [...DEFAULT_WORLD_QUERIES];
  const wikiLangs = options.wikiLangs?.length ? options.wikiLangs : [...DEFAULT_WIKI_LANGS];
  const fetcher = options.fetcher ?? fetch;
  const env = options.env ?? process.env;
  const databaseUrl = options.databaseUrl ?? env.DATABASE_URL ?? "";
  const maxPer = Math.max(10, options.maxPerConnector ?? 60);

  // Pre-warm DNS + TCP/TLS connections to global API origins via Bun.dns.prefetch & fetch.preconnect
  prewarmOrigins([
    "https://fr.wikipedia.org",
    "https://en.wikipedia.org",
    "https://ja.wikipedia.org",
    "https://www.wikidata.org",
    "https://graphql.anilist.co",
    "https://api.jikan.moe",
    "https://kitsu.io",
    "https://musicbrainz.org",
    "https://store.steampowered.com",
    "https://archive.org",
    "https://www.kanzenshuu.com",
    ...(options.seeds ?? []),
    ...(options.rssFeeds ?? []),
  ]);

  const runners: Array<{ name: ConnectorName; run: () => Promise<DiscoveredCandidate[]> }> = [
    { name: "db-seeds", run: () => discoverDbSeeds(databaseUrl, maxPer * 3) },
    {
      name: "wikipedia-world",
      run: () => discoverWikipediaWorld(queries, wikiLangs, maxPer, fetcher),
    },
    { name: "wikidata", run: () => discoverWikidata(queries, maxPer, fetcher) },
    { name: "anilist", run: () => discoverAniList(queries, maxPer, fetcher) },
    { name: "jikan", run: () => discoverJikan(queries, maxPer, fetcher) },
    { name: "kitsu", run: () => discoverKitsu(queries, maxPer, fetcher) },
    { name: "musicbrainz", run: () => discoverMusicBrainz(queries, maxPer, fetcher) },
    { name: "steam", run: () => discoverSteam(queries, maxPer, fetcher) },
    { name: "internet-archive", run: () => discoverInternetArchive(queries, maxPer, fetcher) },
    { name: "rss-atom", run: () => discoverRssAtomFeeds(options.rssFeeds ?? [], maxPer, fetcher) },
    {
      name: "sitemaps",
      run: () =>
        discoverSitemaps([...(options.sitemaps ?? []), ...(options.seeds ?? [])], maxPer, fetcher),
    },
    { name: "searxng", run: () => discoverSearxng(queries, env, maxPer, fetcher) },
    {
      name: "custom",
      run: async () =>
        (options.seeds ?? [])
          .map((raw) => canonicalizeUrl(raw))
          .filter((u): u is string => Boolean(u))
          .map((url) => ({
            url,
            connector: "custom" as const,
            priority: 100,
            depth: 0,
            provenance: { customSeed: true },
          })),
    },
  ];

  const deduped = new Map<string, DiscoveredCandidate>();
  const reports: ConnectorReport[] = [];

  await Promise.all(
    runners
      .filter((r) => enabled.has(r.name))
      .map(async (r) => {
        const t0 = Date.now();
        try {
          const items = await r.run();
          for (const item of items) {
            const existing = deduped.get(item.url);
            if (!existing || item.priority > existing.priority) {
              deduped.set(item.url, item);
            }
          }
          reports.push({
            connector: r.name,
            ok: true,
            discovered: items.length,
            durationMs: Date.now() - t0,
          });
        } catch (err) {
          reports.push({
            connector: r.name,
            ok: false,
            discovered: 0,
            durationMs: Date.now() - t0,
            error: err instanceof Error ? err.message.slice(0, 160) : String(err).slice(0, 160),
          });
        }
      }),
  );

  reports.sort((a, b) => a.connector.localeCompare(b.connector));
  return { candidates: [...deduped.values()], reports };
}
