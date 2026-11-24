#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * web-engine: recursive all-web crawler, indexer and multi-media R2 publisher for Shenron.
 *
 *   bun scripts/ops/web-engine.ts run [--from-db] [--open-web] [--discover "Dragon Ball Super Beerus"]
 *       [--seed <url>] [--home DIR] [--workers 24] [--per-host 4] [--delay 100] [--max-pages 0]
 *       [--max-depth 8] [--tiers spider,xh,fetch,lightpanda,obscura,webview]
 *       [--allow-host h1,h2] [--publish] [--sitemap]
 *   bun scripts/ops/web-engine.ts publish [--home DIR] [--limit 0] [--kinds image,video,subtitle,model3d]
 *   bun scripts/ops/web-engine.ts stats [--home DIR]
 *
 * Tier ladder: spider -> xh -> fetch -> lightpanda -> obscura -> Bun.WebView (Chrome).
 * Challenge pages are never solved or bypassed: the ladder only retries with real engines and records
 * unresolved URLs as `skipped`.
 *
 * Zero hardcoded Dragon Ball URLs: seeds come dynamically from PostgreSQL (`--from-db`), open-web
 * discovery APIs (SearXNG via `xh`, Wikidata, Wikipedia FR/EN/JA, AniList, Jikan/MAL, MusicBrainz,
 * Steam, XML sitemaps), or explicit `--seed` arguments.
 */
import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { MEDIA_EXT_TO_MIME, resolveMediaExtension } from "./web-engine-cdn";

export const TIER_NAMES = ["spider", "xh", "fetch", "lightpanda", "obscura", "webview"] as const;
export type Tier = (typeof TIER_NAMES)[number];
const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Shenron/1.0 (+https://dragonballfr.com)";

const FORBIDDEN_HOST_RE = /(?:^|\.)fandom\.com$/i;

const DRAGON_BALL_KEYWORDS = [
  "dragon ball",
  "dragonball",
  "son goku",
  "goku",
  "vegeta",
  "beerus",
  "daima",
  "shenron",
  "saiyan",
  "super saiyan",
  "toriyama",
  "akira toriyama",
  "kamehameha",
  "namek",
  "freezer",
  "frieza",
  "broly",
  "gohan",
  "piccolo",
  "trunks",
  "bulma",
  "whis",
  "xenoverse",
  "fighterz",
  "sparking",
  "tenkaichi",
  "daizenshuu",
  "toei",
  "ドラゴンボール",
  "孫悟空",
  "ベジータ",
  "ビルス",
  "鳥山明",
  "サイヤ人",
];

export function parseArgs(argv: string[]) {
  const flags = new Map<string, string[]>();
  const bare = new Set<string>();
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (!arg.startsWith("--")) continue;
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) bare.add(arg.slice(2));
    else {
      flags.set(arg.slice(2), [...(flags.get(arg.slice(2)) ?? []), next]);
      i++;
    }
  }
  const one = (name: string, fallback: string) => flags.get(name)?.at(-1) ?? fallback;
  return {
    flags,
    bare,
    one,
    num: (name: string, fallback: number) => Number(one(name, String(fallback))),
  };
}

export function openDb(home: string): Database {
  mkdirSync(home, { recursive: true });
  const db = new Database(join(home, "engine.sqlite"));
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=30000; PRAGMA synchronous=NORMAL;
    CREATE TABLE IF NOT EXISTS frontier(url TEXT PRIMARY KEY, host TEXT NOT NULL, depth INTEGER NOT NULL,
      state TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, tier TEXT, status INTEGER, note TEXT,
      claimed_at INTEGER, score REAL NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS frontier_state ON frontier(state, host);
    CREATE TABLE IF NOT EXISTS pages(url TEXT PRIMARY KEY, host TEXT, title TEXT, tier TEXT, status INTEGER,
      bytes INTEGER, text TEXT, fetched_at INTEGER, relevance REAL NOT NULL DEFAULT 0, json_ld TEXT);
    CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(url UNINDEXED, title, body, tokenize='unicode61 remove_diacritics 2');
    CREATE TABLE IF NOT EXISTS assets(url TEXT PRIMARY KEY, page TEXT, kind TEXT, state TEXT NOT NULL DEFAULT 'new',
      sha256 TEXT, bytes INTEGER, cdn_path TEXT, note TEXT);`);
  return db;
}

export function isAllowedCrawlUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    if (FORBIDDEN_HOST_RE.test(url.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function scoreDragonBallRelevance(input: {
  url: string;
  title?: string;
  text?: string;
  jsonLd?: string;
}): number {
  const hay = [
    input.url,
    input.title ?? "",
    (input.text ?? "").slice(0, 8000),
    (input.jsonLd ?? "").slice(0, 4000),
  ]
    .join(" ")
    .toLowerCase();
  let score = 0;
  for (const kw of DRAGON_BALL_KEYWORDS) {
    if (hay.includes(kw)) {
      score += kw.includes("dragon") || kw.includes("ドラゴンボール") ? 3 : 1.5;
    }
  }
  return Math.min(100, Math.round(score * 10) / 10);
}

export function enqueue(db: Database, urls: Iterable<string>, depth: number, score = 0) {
  const insert = db.prepare(
    "INSERT OR IGNORE INTO frontier(url, host, depth, score) VALUES (?1, ?2, ?3, ?4)",
  );
  db.transaction(() => {
    for (const raw of urls) {
      if (!isAllowedCrawlUrl(raw)) continue;
      try {
        const url = new URL(raw);
        url.hash = "";
        insert.run(url.href, url.host, depth, score);
      } catch {
        // ignore invalid URL
      }
    }
  })();
}

/** Claims up to `n` pending rows, one host at a time bounded by `perHost`, and marks them running. */
export function claim(db: Database, n: number, perHost: number) {
  return db.transaction(() => {
    const busy = new Map<string, number>(
      (
        db
          .query("SELECT host, count(*) c FROM frontier WHERE state='running' GROUP BY host")
          .all() as {
          host: string;
          c: number;
        }[]
      ).map((r) => [r.host, r.c]),
    );
    const rows = db
      .query(
        "SELECT url, host, depth FROM frontier WHERE state='pending' ORDER BY depth ASC, score DESC, rowid ASC LIMIT ?1",
      )
      .all(n * 8) as { url: string; host: string; depth: number }[];
    const out: typeof rows = [];
    for (const row of rows) {
      if (out.length >= n) break;
      if ((busy.get(row.host) ?? 0) >= perHost) continue;
      busy.set(row.host, (busy.get(row.host) ?? 0) + 1);
      out.push(row);
    }
    const mark = db.prepare("UPDATE frontier SET state='running', claimed_at=?2 WHERE url=?1");
    for (const row of out) mark.run(row.url, Date.now());
    return out;
  })();
}

const CHALLENGE =
  /just a moment|cf-chl|challenge-platform|attention required|enable javascript and cookies|ddos protection by/i;
export function isChallenge(status: number, html: string): boolean {
  return (
    ((status === 403 || status === 429 || status === 503) && CHALLENGE.test(html)) ||
    (html.length < 6000 && CHALLENGE.test(html))
  );
}

async function spawnText(cmd: string[], timeoutMs: number): Promise<string> {
  const child = Bun.spawn(cmd, { stdout: "pipe", stderr: "ignore", stdin: "ignore" });
  const timer = setTimeout(() => child.kill(), timeoutMs);
  try {
    const out = await new Response(child.stdout).text();
    const code = await child.exited;
    if (code !== 0 && !out.trim()) throw new Error(`${cmd[0]} exited ${code}`);
    return out;
  } finally {
    clearTimeout(timer);
  }
}

const webviewGate = { active: 0 };
async function webviewHtml(url: string, timeoutMs: number): Promise<string> {
  if (webviewGate.active >= 4) throw new Error("webview busy");
  webviewGate.active++;
  try {
    await using view = new (Bun as any).WebView({
      width: 1280,
      height: 800,
      backend: { type: "chrome", url: false, argv: ["--no-sandbox"] },
    });
    await Promise.race([
      view.navigate(url),
      Bun.sleep(timeoutMs).then(() => {
        throw new Error("webview timeout");
      }),
    ]);
    return String(await view.evaluate("document.documentElement.outerHTML"));
  } finally {
    webviewGate.active--;
  }
}

export interface Fetched {
  tier: Tier;
  status: number;
  html: string;
}

export async function fetchTier(tier: Tier, url: string, timeoutMs = 30_000): Promise<Fetched> {
  if (tier === "spider") {
    const html = await spawnText(["spider", "--url", url, "scrape"], timeoutMs);
    return { tier, status: 200, html };
  }
  if (tier === "xh") {
    const html = await spawnText(
      [
        "xh",
        "--body",
        "--follow",
        "--timeout",
        String(Math.ceil(timeoutMs / 1000)),
        "GET",
        url,
        `User-Agent:${UA}`,
      ],
      timeoutMs,
    );
    return { tier, status: 200, html };
  }
  if (tier === "fetch") {
    const response = await fetch(url, {
      headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,application/xml,*/*" },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const type = response.headers.get("content-type") ?? "";
    if (!/html|xml|text|json/i.test(type) && type)
      return { tier, status: response.status, html: "" };
    return { tier, status: response.status, html: await response.text() };
  }
  if (tier === "lightpanda")
    return {
      tier,
      status: 200,
      html: await spawnText(["lightpanda", "fetch", "--dump", "html", url], timeoutMs),
    };
  if (tier === "obscura")
    return {
      tier,
      status: 200,
      html: await spawnText(["obscura", "fetch", url, "--dump", "html"], timeoutMs),
    };
  return { tier, status: 200, html: await webviewHtml(url, timeoutMs) };
}

export type ExtractedAssetKind = "image" | "video" | "subtitle" | "model3d" | "embed";

export function classifyAssetUrl(href: string, tagName?: string): ExtractedAssetKind | "" {
  if (/\.(mp4|webm|m3u8)(\?|$)/i.test(href)) return "video";
  if (/\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(href)) return "image";
  if (/\.(vtt|srt)(\?|$)/i.test(href)) return "subtitle";
  if (/\.(glb|gltf)(\?|$)/i.test(href)) return "model3d";
  if (tagName === "iframe" && /^https?:\/\//i.test(href)) return "embed";
  return "";
}

export function extract(html: string, base: string) {
  const title =
    /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.replace(/\s+/g, " ").trim() ?? "";
  const jsonLdBlocks: string[] = [];
  for (const m of html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    const block = m[1]?.trim();
    if (block) jsonLdBlocks.push(block);
  }
  const text = html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const links = new Set<string>();
  for (const m of html.matchAll(/<a\s[^>]*href=["']([^"']+)["']/gi)) {
    try {
      links.add(new URL(m[1]!, base).href);
    } catch {
      // ignore invalid href
    }
  }
  const assets = new Map<string, ExtractedAssetKind>();
  for (const m of html.matchAll(
    /<(img|source|video|track|iframe|a)\s[^>]*(?:src|data-src|href)=["']([^"']+)["']/gi,
  )) {
    const tag = m[1]!.toLowerCase();
    const raw = m[2]!;
    try {
      const href = new URL(raw, base).href;
      // Only inspect <a> tags for downloadable 3D/subtitle/media files so normal page links stay in `links`.
      if (tag === "a" && !/\.(glb|gltf|vtt|srt|m3u8|mp4|webm)(\?|$)/i.test(href)) continue;
      const kind = classifyAssetUrl(href, tag);
      if (kind) assets.set(href, kind);
    } catch {
      // ignore invalid asset URL
    }
  }
  const jsonLd = jsonLdBlocks.join("\n");
  const relevance = scoreDragonBallRelevance({ url: base, title, text, jsonLd });
  return { title, text, links: [...links], assets: [...assets], jsonLd, relevance };
}

export async function fetchLadder(
  url: string,
  tiers: Tier[],
): Promise<{ result?: Fetched; notes: string[] }> {
  const notes: string[] = [];
  for (const tier of tiers) {
    try {
      const got = await fetchTier(tier, url);
      if (!got.html) {
        notes.push(`${tier}:empty(${got.status})`);
        if (got.status >= 400 && got.status < 500 && got.status !== 403 && got.status !== 429)
          return { result: got, notes };
        continue;
      }
      if (isChallenge(got.status, got.html)) {
        notes.push(`${tier}:challenge`);
        continue;
      }
      if (got.status >= 400 && (tier === "fetch" || tier === "xh" || tier === "spider")) {
        notes.push(`${tier}:${got.status}`);
        if (got.status === 404 || got.status === 410) return { result: got, notes };
        continue;
      }
      return { result: got, notes };
    } catch (error) {
      notes.push(`${tier}:${String((error as Error).message).slice(0, 60)}`);
    }
  }
  return { notes };
}

/** Load crawl seeds dynamically from PostgreSQL (`bot.db_sources`, episodes, movies, games, databooks, external_source_records). */
export async function loadDbSeeds(databaseUrl: string, limitPerTable = 250): Promise<string[]> {
  if (!databaseUrl.trim()) return [];
  const { createBunSql, closeDb } = await import("@aphrody/shenron-db");
  const sql = createBunSql({
    url: databaseUrl,
    applicationName: "shenron-web-engine-seeds",
    max: 2,
  });
  const urls = new Set<string>();
  const add = (rows: unknown, field: string) => {
    for (const row of rows as Record<string, unknown>[]) {
      const v = row[field];
      if (typeof v === "string" && isAllowedCrawlUrl(v.trim())) urls.add(v.trim());
    }
  };
  try {
    const queries = await Promise.allSettled([
      sql`SELECT url FROM bot.db_sources WHERE url IS NOT NULL LIMIT ${limitPerTable}`,
      sql`SELECT DISTINCT official_source_url AS url FROM bot.db_episodes WHERE visible = true AND official_source_url IS NOT NULL LIMIT ${limitPerTable}`,
      sql`SELECT DISTINCT trailer_url AS url FROM bot.db_movies WHERE visible = true AND trailer_url IS NOT NULL LIMIT ${limitPerTable}`,
      sql`SELECT DISTINCT official_url AS url FROM bot.db_games WHERE visible = true AND official_url IS NOT NULL LIMIT ${limitPerTable}`,
      sql`SELECT DISTINCT source_url AS url FROM bot.db_databooks WHERE visible = true AND source_url IS NOT NULL LIMIT ${limitPerTable}`,
      sql`SELECT DISTINCT url FROM public.external_source_records WHERE url IS NOT NULL ORDER BY url LIMIT ${limitPerTable}`,
    ]);
    for (const q of queries) {
      if (q.status === "fulfilled") add(q.value, "url");
    }
  } finally {
    await closeDb(sql);
  }
  return [...urls];
}

/** Discover fresh Dragon Ball URLs dynamically via open web APIs (SearXNG via xh/fetch, Wikipedia FR/EN/JA, Wikidata, AniList, Jikan, MusicBrainz, Steam). */
export async function discoverOpenWebSeeds(
  query: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
  fetcher: typeof fetch = fetch,
): Promise<string[]> {
  const q = query.trim();
  if (!q) return [];
  const found = new Set<string>();
  const push = (raw: unknown) => {
    if (typeof raw === "string" && isAllowedCrawlUrl(raw.trim())) found.add(raw.trim());
  };

  const tasks: Promise<void>[] = [];

  // 1. SearXNG (xh first, fetch fallback)
  const searxngBase = env.SEARXNG_URL?.trim();
  if (searxngBase) {
    tasks.push(
      (async () => {
        const searchUrl = new URL("/search", searxngBase);
        searchUrl.searchParams.set("q", q);
        searchUrl.searchParams.set("format", "json");
        searchUrl.searchParams.set("language", "fr");
        let payload: { results?: Array<{ url?: string }> } | null = null;
        try {
          const text = await spawnText(["xh", "--body", "GET", searchUrl.toString()], 10_000);
          payload = JSON.parse(text) as { results?: Array<{ url?: string }> };
        } catch {
          const res = await fetcher(searchUrl.toString(), { signal: AbortSignal.timeout(10_000) });
          if (res.ok) payload = (await res.json()) as { results?: Array<{ url?: string }> };
        }
        for (const r of payload?.results ?? []) push(r.url);
      })().catch(() => {}),
    );
  }

  // 2. Wikipedia FR / EN / JA OpenSearch API
  for (const lang of ["fr", "en", "ja"] as const) {
    tasks.push(
      (async () => {
        const api = new URL(`https://${lang}.wikipedia.org/w/api.php`);
        api.searchParams.set("action", "opensearch");
        api.searchParams.set("search", q);
        api.searchParams.set("limit", "6");
        api.searchParams.set("format", "json");
        const res = await fetcher(api.toString(), {
          headers: { "user-agent": UA },
          signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) return;
        const json = (await res.json()) as unknown[];
        const urls = Array.isArray(json[3]) ? json[3] : [];
        for (const u of urls) push(u);
      })().catch(() => {}),
    );
  }

  // 3. Wikidata entity search API
  tasks.push(
    (async () => {
      const api = new URL("https://www.wikidata.org/w/api.php");
      api.searchParams.set("action", "wbsearchentities");
      api.searchParams.set("search", q);
      api.searchParams.set("language", "en");
      api.searchParams.set("limit", "5");
      api.searchParams.set("format", "json");
      const res = await fetcher(api.toString(), {
        headers: { "user-agent": UA },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { search?: Array<{ concepturi?: string }> };
      for (const item of json.search ?? []) push(item.concepturi);
    })().catch(() => {}),
  );

  // 4. AniList GraphQL API
  tasks.push(
    (async () => {
      const res = await fetcher("https://graphql.anilist.co", {
        method: "POST",
        headers: { "content-type": "application/json", "user-agent": UA },
        body: JSON.stringify({
          query:
            "query($s:String){Page(perPage:5){media(search:$s,type:ANIME){siteUrl externalLinks{url}}}}",
          variables: { s: q },
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        data?: {
          Page?: { media?: Array<{ siteUrl?: string; externalLinks?: Array<{ url?: string }> }> };
        };
      };
      for (const m of json.data?.Page?.media ?? []) {
        push(m.siteUrl);
        for (const link of m.externalLinks ?? []) push(link.url);
      }
    })().catch(() => {}),
  );

  // 5. Jikan / MyAnimeList API
  tasks.push(
    (async () => {
      const api = new URL("https://api.jikan.moe/v4/anime");
      api.searchParams.set("q", q);
      api.searchParams.set("limit", "5");
      const res = await fetcher(api.toString(), {
        headers: { "user-agent": UA },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: Array<{ url?: string }> };
      for (const item of json.data ?? []) push(item.url);
    })().catch(() => {}),
  );

  // 6. MusicBrainz API
  tasks.push(
    (async () => {
      const api = new URL("https://musicbrainz.org/ws/2/release-group");
      api.searchParams.set("query", q);
      api.searchParams.set("limit", "5");
      api.searchParams.set("fmt", "json");
      const res = await fetcher(api.toString(), {
        headers: { "user-agent": UA },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { "release-groups"?: Array<{ id?: string }> };
      for (const rg of json["release-groups"] ?? []) {
        if (rg.id) push(`https://musicbrainz.org/release-group/${rg.id}`);
      }
    })().catch(() => {}),
  );

  // 7. Steam Store Search API
  tasks.push(
    (async () => {
      const api = new URL("https://store.steampowered.com/api/storesearch/");
      api.searchParams.set("term", q);
      api.searchParams.set("l", "french");
      api.searchParams.set("cc", "FR");
      const res = await fetcher(api.toString(), {
        headers: { "user-agent": UA },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { items?: Array<{ id?: number }> };
      for (const item of (json.items ?? []).slice(0, 5)) {
        if (item.id) push(`https://store.steampowered.com/app/${item.id}/`);
      }
    })().catch(() => {}),
  );

  await Promise.allSettled(tasks);
  return [...found];
}

async function worker(
  db: Database,
  id: number,
  opts: {
    tiers: Tier[];
    perHost: number;
    delay: number;
    maxDepth: number;
    allow: Set<string>;
    openWeb: boolean;
    minRelevance: number;
    stop: () => boolean;
  },
) {
  const done = db.prepare(
    "UPDATE frontier SET state=?2, tier=?3, status=?4, note=?5, attempts=attempts+1 WHERE url=?1",
  );
  const savePage = db.prepare(
    "INSERT OR REPLACE INTO pages(url, host, title, tier, status, bytes, text, fetched_at, relevance, json_ld) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)",
  );
  const saveFts = db.prepare("INSERT INTO chunks_fts(url, title, body) VALUES (?1,?2,?3)");
  const saveAsset = db.prepare("INSERT OR IGNORE INTO assets(url, page, kind) VALUES (?1,?2,?3)");
  while (!opts.stop()) {
    const [job] = claim(db, 1, opts.perHost);
    if (!job) {
      if (!db.query("SELECT 1 FROM frontier WHERE state IN ('pending','running') LIMIT 1").get())
        return;
      await Bun.sleep(250 + id * 7);
      continue;
    }
    try {
      const { result, notes } = await fetchLadder(job.url, opts.tiers);
      if (!result?.html) {
        done.run(job.url, "skipped", null, result?.status ?? null, notes.join(","));
        continue;
      }
      const page = extract(result.html, job.url);
      db.transaction(() => {
        savePage.run(
          job.url,
          job.host,
          page.title,
          result.tier,
          result.status,
          result.html.length,
          page.text.slice(0, 200_000),
          Date.now(),
          page.relevance,
          page.jsonLd.slice(0, 64_000),
        );
        db.prepare("DELETE FROM chunks_fts WHERE url=?1").run(job.url);
        for (let at = 0; at < page.text.length; at += 4000)
          saveFts.run(job.url, page.title, page.text.slice(at, at + 4000));
        for (const [asset, kind] of page.assets) saveAsset.run(asset, job.url, kind);
        done.run(job.url, "done", result.tier, result.status, notes.join(","));
      })();
      if (job.depth < opts.maxDepth) {
        const nextLinks = page.links.filter((link) => {
          if (!isAllowedCrawlUrl(link)) return false;
          try {
            const host = new URL(link).host;
            if (opts.allow.has(host)) return true;
            if (!opts.openWeb) return false;
            const linkScore = scoreDragonBallRelevance({ url: link, title: page.title });
            return linkScore >= opts.minRelevance || page.relevance >= opts.minRelevance * 2;
          } catch {
            return false;
          }
        });
        enqueue(db, nextLinks, job.depth + 1, page.relevance);
      }
    } catch (error) {
      done.run(job.url, "skipped", null, null, String((error as Error).message).slice(0, 120));
    }
    if (opts.delay) await Bun.sleep(opts.delay);
  }
}

export async function seedSitemaps(db: Database, origin: string) {
  const seen = new Set<string>();
  const queue = [`${origin}/sitemap.xml`];
  while (queue.length && seen.size < 50) {
    const url = queue.shift()!;
    if (seen.has(url)) continue;
    seen.add(url);
    try {
      const xml = await (
        await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(60_000) })
      ).text();
      const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!.trim());
      if (/<sitemapindex/i.test(xml)) queue.push(...locs);
      else enqueue(db, locs, 1);
    } catch {
      // ignore unreachable sitemap
    }
  }
}

const PUBLISHABLE_KINDS = new Set(["image", "video", "subtitle", "model3d"]);

export async function publish(db: Database, limit: number, kinds?: string[]) {
  const { mintClient, publishItems, livePrefix } = await import("./web-engine-cdn");
  const s3 = await mintClient();
  const prefix = await livePrefix();
  const allowedKinds = (kinds?.length ? kinds : [...PUBLISHABLE_KINDS]).filter((k) =>
    PUBLISHABLE_KINDS.has(k),
  );
  const placeholders = allowedKinds.map((_, i) => `?${i + 2}`).join(",");
  const rows = db
    .query(
      `SELECT url, page, kind FROM assets WHERE state='new' AND kind IN (${placeholders}) LIMIT ?1`,
    )
    .all(limit || 1_000_000, ...allowedKinds) as { url: string; page: string; kind: string }[];
  const update = db.prepare(
    "UPDATE assets SET state=?2, sha256=?3, bytes=?4, cdn_path=?5, note=?6 WHERE url=?1",
  );
  const seen = new Set<string>();
  let skipped = 0,
    uploaded = 0;
  for (let at = 0; at < rows.length; at += 100) {
    const batch = rows.slice(at, at + 100);
    const items: import("./web-engine-cdn").CdnItem[] = [];
    const byPath = new Map<string, string>();
    let next = 0;
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        while (next < batch.length) {
          const row = batch[next++]!;
          try {
            const response = await fetch(row.url, {
              headers: { "user-agent": UA, referer: row.page },
              signal: AbortSignal.timeout(90_000),
            });
            const bytes = new Uint8Array(await response.arrayBuffer());
            const type = response.headers.get("content-type") ?? "";
            const resolved = resolveMediaExtension(type, row.url);
            const minBytes = row.kind === "subtitle" ? 32 : row.kind === "video" ? 128 : 2048;
            if (!response.ok || !resolved || bytes.length < minBytes) {
              update.run(
                row.url,
                "skipped",
                null,
                bytes.length,
                null,
                `${response.status} ${type}`,
              );
              skipped++;
              continue;
            }
            const sha = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
            const path = `/assets/crawl/${new URL(row.url).host}/${row.kind}/${sha.slice(0, 2)}/${sha}.${resolved.ext}`;
            if (seen.has(path)) {
              update.run(row.url, "duplicate", sha, bytes.length, path, null);
              skipped++;
              continue;
            }
            seen.add(path);
            byPath.set(path, row.url);
            items.push({ path, sha256: sha, bytes, contentType: resolved.mime });
          } catch (error) {
            update.run(
              row.url,
              "skipped",
              null,
              null,
              null,
              String((error as Error).message).slice(0, 120),
            );
            skipped++;
          }
        }
      }),
    );
    const result = await publishItems(s3, items, prefix);
    for (const path of result.live) {
      const item = items.find((i) => i.path === path)!;
      update.run(byPath.get(path)!, "uploaded", item.sha256, item.bytes.length, path, null);
      uploaded++;
    }
    for (const f of result.failed) {
      update.run(byPath.get(f.path)!, "skipped", null, null, null, f.error);
      skipped++;
    }
  }
  return { uploaded, skipped, considered: rows.length };
}

/** Manifest entries of every uploaded asset, for cdn-origin-add.ts. */
export function cdnEntries(db: Database) {
  const out: Record<
    string,
    { path: string; sha256: string; size: number; contentType: string; cacheControl: string }
  > = {};
  for (const row of db
    .query(
      "SELECT cdn_path p, sha256 h, bytes b FROM assets WHERE state='uploaded' AND cdn_path IS NOT NULL",
    )
    .all() as { p: string; h: string; b: number }[]) {
    const ext = row.p.split(".").at(-1)?.toLowerCase() ?? "";
    out[row.p] = {
      path: row.p,
      sha256: row.h,
      size: row.b,
      contentType: MEDIA_EXT_TO_MIME[ext] ?? "application/octet-stream",
      cacheControl: "public, max-age=31536000, immutable",
    };
  }
  return out;
}

export function stats(db: Database) {
  return {
    frontier: db.query("SELECT state, count(*) n FROM frontier GROUP BY state").all(),
    tiers: db.query("SELECT tier, count(*) n FROM pages GROUP BY tier").all(),
    assets: db.query("SELECT kind, state, count(*) n FROM assets GROUP BY kind, state").all(),
    pages: (db.query("SELECT count(*) n FROM pages").get() as { n: number }).n,
  };
}

if (import.meta.main) {
  const [command = "stats", ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  const home = resolve(args.one("home", join(homedir(), "apps/shenron-engine")));
  const db = openDb(home);
  if (command === "stats") console.log(JSON.stringify(stats(db)));
  else if (command === "repair-cdn") {
    const { mintClient, repairObject } = await import("./web-engine-cdn");
    const s3 = await mintClient();
    const entries = Object.values(cdnEntries(db));
    let fixed = 0,
      failed = 0,
      next = 0;
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        while (next < entries.length) {
          const e = entries[next++]!;
          try {
            if (await repairObject(s3, e)) fixed++;
          } catch {
            failed++;
          }
        }
      }),
    );
    console.log(JSON.stringify({ checked: entries.length, fixed, failed }));
  } else if (command === "export-cdn") console.log(JSON.stringify(cdnEntries(db)));
  else if (command === "publish") {
    const kinds = args.one("kinds", "").split(",").filter(Boolean);
    console.log(JSON.stringify(await publish(db, args.num("limit", 0), kinds)));
    if (args.bare.has("deploy")) {
      const entries = join(home, "cdn-entries.json");
      await Bun.write(entries, JSON.stringify(cdnEntries(db)));
      const script = join(import.meta.dir, "cdn-origin-add.ts");
      const run = async (cmd: string[]) => {
        const p = Bun.spawn(cmd, { stdout: "inherit", stderr: "inherit" });
        if (await p.exited) throw new Error(`${cmd[0]} failed`);
      };
      await run(["scp", "-q", entries, script, "dbfr:/tmp/"]);
      await run([
        "ssh",
        "dbfr",
        'sudo -n "$(command -v bun || echo $HOME/.bun/bin/bun)" /tmp/cdn-origin-add.ts /tmp/cdn-entries.json',
      ]);
    }
  } else if (command === "run") {
    const seedSet = new Set<string>(args.flags.get("seed") ?? []);
    if (args.bare.has("from-db")) {
      const dbUrl = args.one("database-url", process.env.DATABASE_URL ?? "");
      for (const u of await loadDbSeeds(dbUrl)) seedSet.add(u);
    }
    for (const q of args.flags.get("discover") ?? []) {
      for (const u of await discoverOpenWebSeeds(q, process.env)) seedSet.add(u);
    }
    if (args.bare.has("open-web") && seedSet.size === 0) {
      for (const u of await discoverOpenWebSeeds("Dragon Ball", process.env)) seedSet.add(u);
    }
    const seeds = [...seedSet];
    const tiers = args
      .one("tiers", TIER_NAMES.join(","))
      .split(",")
      .filter((t): t is Tier => (TIER_NAMES as readonly string[]).includes(t));
    const allow = new Set([
      ...seeds.flatMap((s) => {
        try {
          return [new URL(s).host];
        } catch {
          return [];
        }
      }),
      ...args.one("allow-host", "").split(",").filter(Boolean),
    ]);
    db.exec("UPDATE frontier SET state='pending' WHERE state='running'");
    enqueue(db, seeds, 0, 10);
    if (args.bare.has("sitemap"))
      for (const seed of seeds) await seedSitemaps(db, new URL(seed).origin);
    const maxPages = args.num("max-pages", 0);
    const stop = () =>
      maxPages > 0 &&
      (db.query("SELECT count(*) n FROM pages").get() as { n: number }).n >= maxPages;
    const options = {
      tiers,
      perHost: args.num("per-host", 4),
      delay: args.num("delay", 100),
      maxDepth: args.num("max-depth", 8),
      allow,
      openWeb: args.bare.has("open-web"),
      minRelevance: args.num("min-relevance", 3),
      stop,
    };
    await Promise.all(
      Array.from({ length: args.num("workers", 24) }, (_, id) => worker(db, id, options)),
    );
    console.log(JSON.stringify(stats(db)));
    if (args.bare.has("publish")) console.log(JSON.stringify(await publish(db, 0)));
  } else throw new Error(`unknown command ${command}`);
}
