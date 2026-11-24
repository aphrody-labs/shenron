// SPDX-License-Identifier: Apache-2.0
/**
 * Unified Dragon Ball Harvester, Crawler, Scraper & Indexer Pipeline.
 *
 * Assembles all Shenron crawlers, scrapers, public feeds, FluxDown and KGet media acquisition,
 * R2 CDN publishing, PostgreSQL indexing, Redis checkpoints, and ML/RAG enrichment
 * into a single crash-proof, auto-resuming, async parallel pipeline unbounded by
 * country, language, or domain — as long as the content is Dragon Ball related.
 */
import { Database } from "bun:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { createResilientRedis } from "@aphrody/shenron-db/redis";
import { createSql } from "@aphrody/shenron-db/sql";
import { executeCommand, type CommandRunner } from "../execution";
import { createSystem1DecisionEngine } from "../ai/system1-decisions";
import {
  BunWebSessionPool,
  compressSnapshotZstd,
  detectBunWebCapabilities,
  extractHtmlWithRewriter,
  fetchWithBunWebView,
  parseStructuredPayload,
  prewarmOrigins,
  type BunWebCapabilities,
} from "./bun-web-runtime";
import {
  canonicalizeUrl,
  classifyDragonBallDocument,
  createOptionalMlEmbedder,
  hammingDistance64,
  isAllowedWorldwideUrl,
  type ClassificationResult,
  type DenseEmbedder,
  type HarvestCategory,
} from "./ml-classifier";
import {
  CONNECTOR_NAMES,
  parseRssOrAtomXml,
  runWorldwideDiscovery,
  type ConnectorName,
  type ConnectorReport,
  type DiscoveredCandidate,
} from "./world-connectors";
import { runDragonBallGamesAssets, runDragonBallStreamsSync } from "./streams-sync";

const REPO_ROOT = resolve(import.meta.dir, "../../../..");
const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) ShenronHarvester/1.4 (+https://dragonballfr.com)";

export const FETCH_TIERS = [
  "fetch-session",
  "fetch",
  "xh",
  "lightpanda",
  "obscura",
  "webview",
] as const;
export type FetchTier = (typeof FETCH_TIERS)[number];

export interface HarvesterOptions {
  home?: string;
  connectors?: readonly ConnectorName[];
  queries?: readonly string[];
  seeds?: readonly string[];
  rssFeeds?: readonly string[];
  sitemaps?: readonly string[];
  wikiLangs?: readonly string[];
  tiers?: readonly FetchTier[];
  workers?: number;
  perHost?: number;
  hostDelayMs?: number;
  maxPages?: number;
  maxDepth?: number;
  maxPerConnector?: number;
  maxAttempts?: number;
  leaseMs?: number;
  minRelevance?: number;
  resume?: boolean;
  apply?: boolean;
  dryRun?: boolean;
  syncPostgres?: boolean;
  publishMedia?: boolean;
  mediaLimit?: number;
  runFluxDownBackfill?: boolean;
  runStreamsSync?: boolean;
  runGamesAssets?: boolean;
  exportRagCorpus?: boolean;
  enableSystem1?: boolean;
  databaseUrl?: string;
  redisUrl?: string;
  env?: Readonly<Record<string, string | undefined>>;
  fetcher?: typeof fetch;
  embedder?: DenseEmbedder | null;
  runner?: CommandRunner;
  signal?: AbortSignal;
  log?: (line: string) => void;
}

export interface HarvesterReport {
  schema: "shenron-unified-harvester/v1";
  runId: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  home: string;
  resume: boolean;
  apply: boolean;
  dryRun: boolean;
  mlMode: "hybrid-onnx" | "lexical-bm25";
  bunWeb: BunWebCapabilities;
  recoveredLeases: number;
  connectors: ConnectorReport[];
  crawl: {
    discoveredTotal: number;
    enqueued: number;
    preIndexed: number;
    fetchedOk: number;
    relevantKept: number;
    nearDuplicatesSkipped: number;
    retriedLater: number;
    skipped: number;
    outlinksEnqueued: number;
    mediaQueued: number;
  };
  sinks: {
    postgresUpserted: number;
    postgresProtected: number;
    mediaPublished: number;
    mediaSkipped: number;
    ragExported: number;
    ragCorpusPath: string | null;
    fluxdownBackfill: unknown;
    streamsSync: unknown;
    gamesAssets: unknown;
    notified: boolean;
  };
  stats: HarvesterStats;
  errors: string[];
}

export interface HarvesterStats {
  frontier: Array<{ state: string; n: number }>;
  documents: {
    total: number;
    relevant: number;
    pgSynced: number;
    ragSynced: number;
    byLang: Array<{ lang: string; n: number }>;
    byCategory: Array<{ category: string; n: number }>;
    byCountry: Array<{ country: string; n: number }>;
  };
  media: Array<{ kind: string; state: string; n: number }>;
}

const CHALLENGE_RE =
  /just a moment|cf-chl|challenge-platform|attention required|enable javascript and cookies|ddos protection by/i;

export function isChallengePage(status: number, html: string): boolean {
  return (
    ((status === 403 || status === 429 || status === 503) && CHALLENGE_RE.test(html)) ||
    (html.length < 6000 && CHALLENGE_RE.test(html))
  );
}

/** Open or migrate the persistent SQLite WAL harvester store (crash-safe auto-resume). */
export function openHarvesterDb(home: string): Database {
  mkdirSync(home, { recursive: true });
  const db = new Database(join(home, "harvester.sqlite"));
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=30000;
    PRAGMA synchronous=NORMAL;
    PRAGMA foreign_keys=ON;

    CREATE TABLE IF NOT EXISTS runs (
      run_id TEXT PRIMARY KEY,
      started_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      status TEXT NOT NULL,
      report_json TEXT
    );

    CREATE TABLE IF NOT EXISTS stage_checkpoints (
      stage_id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      cursor TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      items_in INTEGER NOT NULL DEFAULT 0,
      items_out INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS frontier (
      url TEXT PRIMARY KEY,
      host TEXT NOT NULL,
      connector TEXT NOT NULL,
      depth INTEGER NOT NULL DEFAULT 0,
      priority REAL NOT NULL DEFAULT 50,
      state TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      next_retry_at INTEGER NOT NULL DEFAULT 0,
      claimed_at INTEGER,
      tier TEXT,
      http_status INTEGER,
      category_hint TEXT,
      lang_hint TEXT,
      title_hint TEXT,
      excerpt_hint TEXT,
      provenance_json TEXT,
      note TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_frontier_claim ON frontier(state, next_retry_at, priority DESC, depth ASC);
    CREATE INDEX IF NOT EXISTS idx_frontier_host ON frontier(host, state);

    CREATE TABLE IF NOT EXISTS documents (
      url TEXT PRIMARY KEY,
      host TEXT NOT NULL,
      connector TEXT NOT NULL,
      lang TEXT NOT NULL,
      country TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      body_text TEXT NOT NULL,
      json_ld TEXT,
      entities_json TEXT NOT NULL,
      relevance_score REAL NOT NULL,
      lexical_score REAL NOT NULL,
      semantic_score REAL,
      ml_mode TEXT NOT NULL,
      simhash TEXT NOT NULL,
      content_hash TEXT NOT NULL,
      http_status INTEGER NOT NULL,
      fetched_at INTEGER NOT NULL,
      pg_synced INTEGER NOT NULL DEFAULT 0,
      rag_synced INTEGER NOT NULL DEFAULT 0,
      provenance_json TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_docs_sync ON documents(pg_synced, relevance_score DESC);
    CREATE INDEX IF NOT EXISTS idx_docs_rag ON documents(rag_synced, relevance_score DESC);
    CREATE INDEX IF NOT EXISTS idx_docs_simhash ON documents(lang, simhash);

    CREATE VIRTUAL TABLE IF NOT EXISTS documents_fts USING fts5(
      url UNINDEXED,
      title,
      body,
      entities,
      tokenize='unicode61 remove_diacritics 2'
    );

    CREATE TABLE IF NOT EXISTS media_queue (
      url TEXT PRIMARY KEY,
      page_url TEXT NOT NULL,
      kind TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'pending',
      sha256 TEXT,
      bytes INTEGER,
      cdn_path TEXT,
      note TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_media_state ON media_queue(state, kind);
  `);
  // Non-destructive column migration for Zstandard-compressed raw HTML snapshots
  try {
    db.exec("ALTER TABLE documents ADD COLUMN html_zstd BLOB");
  } catch {
    // column already exists
  }
  return db;
}

function txImmediate<T>(db: Database, fn: () => T): T {
  return db.transaction(fn).immediate();
}

/** Reset crashed `running` leases and due `retry` entries back to `pending`. */
export function recoverStaleLeases(db: Database, leaseMs = 5 * 60_000, now = Date.now()): number {
  const staleCutoff = now - leaseMs;
  const r1 = db
    .prepare(
      "UPDATE frontier SET state='pending', claimed_at=NULL WHERE state='running' AND (claimed_at IS NULL OR claimed_at < ?1)",
    )
    .run(staleCutoff);
  const r2 = db
    .prepare(
      "UPDATE frontier SET state='pending', claimed_at=NULL WHERE state='retry' AND next_retry_at <= ?1",
    )
    .run(now);
  return Number(r1.changes) + Number(r2.changes);
}

export function enqueueCandidates(
  db: Database,
  candidates: readonly DiscoveredCandidate[],
  maxAttempts = 3,
): { enqueued: number; mediaQueued: number } {
  const insFrontier = db.prepare(`
    INSERT INTO frontier (
      url, host, connector, depth, priority, state, attempts, max_attempts,
      next_retry_at, category_hint, lang_hint, title_hint, excerpt_hint, provenance_json
    ) VALUES (?1, ?2, ?3, ?4, ?5, 'pending', 0, ?6, 0, ?7, ?8, ?9, ?10, ?11)
    ON CONFLICT(url) DO UPDATE SET
      priority = MAX(frontier.priority, excluded.priority),
      title_hint = COALESCE(frontier.title_hint, excluded.title_hint),
      excerpt_hint = COALESCE(frontier.excerpt_hint, excluded.excerpt_hint)
  `);
  const insMedia = db.prepare(
    "INSERT OR IGNORE INTO media_queue(url, page_url, kind, state) VALUES (?1, ?2, ?3, 'pending')",
  );

  let enqueued = 0;
  let mediaQueued = 0;
  txImmediate(db, () => {
    for (const c of candidates) {
      const url = canonicalizeUrl(c.url);
      if (!url) continue;
      let host: string;
      try {
        host = new URL(url).host;
      } catch {
        continue;
      }
      const res = insFrontier.run(
        url,
        host,
        c.connector,
        c.depth,
        c.priority,
        maxAttempts,
        c.categoryHint ?? null,
        c.langHint ?? null,
        c.titleHint ?? null,
        c.excerptHint ?? null,
        c.provenance ? JSON.stringify(c.provenance) : null,
      );
      if (Number(res.changes) > 0) enqueued++;
      for (const mUrl of c.mediaUrls ?? []) {
        const cleanMedia = canonicalizeUrl(mUrl);
        if (!cleanMedia) continue;
        const kind = classifyMediaKind(cleanMedia);
        if (!kind) continue;
        const mRes = insMedia.run(cleanMedia, url, kind);
        if (Number(mRes.changes) > 0) mediaQueued++;
      }
    }
  });

  return { enqueued, mediaQueued };
}

export interface FrontierJob {
  url: string;
  host: string;
  connector: string;
  depth: number;
  priority: number;
  attempts: number;
  max_attempts: number;
  category_hint: string | null;
  lang_hint: string | null;
  title_hint: string | null;
  excerpt_hint: string | null;
  provenance_json: string | null;
}

/** Atomically claim pending frontier URLs respecting per-host concurrency caps. */
export function claimFrontierBatch(
  db: Database,
  limit: number,
  perHost: number,
  now = Date.now(),
): FrontierJob[] {
  return txImmediate(db, () => {
    const busyRows = db
      .query("SELECT host, count(*) AS c FROM frontier WHERE state='running' GROUP BY host")
      .all() as Array<{ host: string; c: number }>;
    const busy = new Map(busyRows.map((r) => [r.host, r.c]));
    const rows = db
      .query(
        `SELECT url, host, connector, depth, priority, attempts, max_attempts,
                category_hint, lang_hint, title_hint, excerpt_hint, provenance_json
         FROM frontier
         WHERE state='pending' AND next_retry_at <= ?1
         ORDER BY priority DESC, depth ASC, rowid ASC
         LIMIT ?2`,
      )
      .all(now, Math.max(limit * 10, 32)) as FrontierJob[];

    const claimed: FrontierJob[] = [];
    for (const row of rows) {
      if (claimed.length >= limit) break;
      if ((busy.get(row.host) ?? 0) >= perHost) continue;
      busy.set(row.host, (busy.get(row.host) ?? 0) + 1);
      claimed.push(row);
    }
    const mark = db.prepare("UPDATE frontier SET state='running', claimed_at=?2 WHERE url=?1");
    for (const row of claimed) mark.run(row.url, now);
    return claimed;
  });
}

export function classifyMediaKind(href: string): "image" | "video" | "subtitle" | "model3d" | null {
  if (/\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(href)) return "image";
  if (/\.(mp4|webm|m3u8)(\?|$)/i.test(href)) return "video";
  if (/\.(vtt|srt)(\?|$)/i.test(href)) return "subtitle";
  if (/\.(glb|gltf)(\?|$)/i.test(href)) return "model3d";
  return null;
}

export function extractHtmlSignals(html: string, baseUrl: string) {
  const title =
    /<meta\b[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i.exec(html)?.[1]?.trim() ??
    /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.replace(/\s+/g, " ").trim() ??
    "";
  const metaDesc =
    /<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i.exec(html)?.[1]?.trim() ??
    /<meta\b[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i
      .exec(html)?.[1]
      ?.trim() ??
    "";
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
    .replace(/&amp;/g, "&")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  const links = new Set<string>();
  const rssFeeds = new Set<string>();
  const media = new Map<string, "image" | "video" | "subtitle" | "model3d">();

  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0]!;
    if (/application\/(?:rss|atom)\+xml/i.test(tag)) {
      const href = /href=["']([^"']+)["']/i.exec(tag)?.[1];
      if (href) {
        try {
          const u = canonicalizeUrl(new URL(href, baseUrl).href);
          if (u) rssFeeds.add(u);
        } catch {
          // ignore
        }
      }
    }
  }

  const ogImg = /<meta\b[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i.exec(
    html,
  )?.[1];
  if (ogImg) {
    try {
      const u = canonicalizeUrl(new URL(ogImg, baseUrl).href);
      if (u) media.set(u, "image");
    } catch {
      // ignore
    }
  }

  for (const m of html.matchAll(/<a\s[^>]*href=["']([^"']+)["']/gi)) {
    try {
      const resolved = canonicalizeUrl(new URL(m[1]!, baseUrl).href);
      if (!resolved) continue;
      const mKind = classifyMediaKind(resolved);
      if (mKind && mKind !== "image") media.set(resolved, mKind);
      else if (!/\.(jpe?g|png|gif|webp|svg|ico|css|js|woff2?|pdf|zip)(\?|$)/i.test(resolved)) {
        links.add(resolved);
      }
    } catch {
      // ignore
    }
  }

  for (const m of html.matchAll(
    /<(img|source|video|track)\s[^>]*(?:src|data-src)=["']([^"']+)["']/gi,
  )) {
    try {
      const resolved = canonicalizeUrl(new URL(m[2]!, baseUrl).href);
      if (!resolved) continue;
      const kind = classifyMediaKind(resolved);
      if (kind) media.set(resolved, kind);
    } catch {
      // ignore
    }
  }

  return {
    title,
    metaDesc,
    text,
    jsonLd: jsonLdBlocks.join("\n"),
    links: [...links],
    rssFeeds: [...rssFeeds],
    media: [...media.entries()],
  };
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

async function fetchWithLadder(
  url: string,
  tiers: readonly FetchTier[],
  fetcher: typeof fetch,
  sessionPool: BunWebSessionPool | null,
  signal?: AbortSignal,
  timeoutMs = 20_000,
): Promise<{
  tier?: FetchTier;
  status: number;
  body: string;
  contentType: string;
  notes: string[];
  retryable: boolean;
}> {
  const notes: string[] = [];
  let lastStatus = 0;
  let retryable = false;

  for (const tier of tiers) {
    try {
      if (tier === "fetch-session" && sessionPool) {
        const got = await sessionPool.fetchText(url, { timeoutMs, signal, useSession: true });
        lastStatus = got.status;
        if (got.status === 429 || got.status >= 500) {
          retryable = true;
          notes.push(`fetch-session:${got.status}`);
          continue;
        }
        if (got.status === 404 || got.status === 410) {
          return {
            tier,
            status: got.status,
            body: "",
            contentType: got.contentType,
            notes: [...notes, `fetch-session:${got.status}`],
            retryable: false,
          };
        }
        if (got.body && isChallengePage(got.status, got.body)) {
          notes.push("fetch-session:challenge");
          continue;
        }
        if (got.status >= 200 && got.status < 400 && got.body.length > 0) {
          return {
            tier,
            status: got.status,
            body: got.body,
            contentType: got.contentType,
            notes,
            retryable: false,
          };
        }
        notes.push(`fetch-session:${got.status}`);
      } else if (tier === "fetch") {
        const timeoutSig = AbortSignal.timeout(timeoutMs);
        const combinedSignal =
          signal && typeof AbortSignal.any === "function"
            ? AbortSignal.any([signal, timeoutSig])
            : timeoutSig;
        const res = await fetcher(url, {
          headers: {
            "user-agent": UA,
            accept:
              "text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8",
          },
          redirect: "follow",
          signal: combinedSignal,
        });
        lastStatus = res.status;
        const ct = res.headers.get("content-type") ?? "";
        if (res.status === 429 || res.status >= 500) {
          retryable = true;
          notes.push(`fetch:${res.status}`);
          continue;
        }
        if (res.status === 404 || res.status === 410) {
          return {
            tier,
            status: res.status,
            body: "",
            contentType: ct,
            notes: [...notes, `fetch:${res.status}`],
            retryable: false,
          };
        }
        if (ct && !/html|xml|json|yaml|toml|text/i.test(ct)) {
          return {
            tier,
            status: res.status,
            body: "",
            contentType: ct,
            notes: [...notes, `fetch:non-text(${ct})`],
            retryable: false,
          };
        }
        const body = await res.text();
        if (isChallengePage(res.status, body)) {
          notes.push("fetch:challenge");
          continue;
        }
        if (res.ok && body.length > 0) {
          return { tier, status: res.status, body, contentType: ct, notes, retryable: false };
        }
        notes.push(`fetch:${res.status}`);
      } else if (tier === "xh" && Bun.which("xh")) {
        const body = await spawnText(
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
        if (body && !isChallengePage(200, body)) {
          return { tier, status: 200, body, contentType: "text/html", notes, retryable: false };
        }
        notes.push("xh:challenge-or-empty");
      } else if (tier === "lightpanda" && Bun.which("lightpanda")) {
        const body = await spawnText(["lightpanda", "fetch", "--dump", "html", url], timeoutMs);
        if (body && !isChallengePage(200, body)) {
          return { tier, status: 200, body, contentType: "text/html", notes, retryable: false };
        }
        notes.push("lightpanda:challenge-or-empty");
      } else if (tier === "obscura" && Bun.which("obscura")) {
        const body = await spawnText(["obscura", "fetch", url, "--dump", "html"], timeoutMs);
        if (body && !isChallengePage(200, body)) {
          return { tier, status: 200, body, contentType: "text/html", notes, retryable: false };
        }
        notes.push("obscura:challenge-or-empty");
      } else if (tier === "webview") {
        const body = await fetchWithBunWebView(url, timeoutMs);
        if (body && !isChallengePage(200, body)) {
          return { tier, status: 200, body, contentType: "text/html", notes, retryable: false };
        }
        notes.push("webview:challenge-or-empty");
      }
    } catch (err) {
      retryable = true;
      notes.push(`${tier}:${(err instanceof Error ? err.message : String(err)).slice(0, 60)}`);
    }
  }

  return { status: lastStatus, body: "", contentType: "", notes, retryable };
}

function isNearDuplicate(
  db: Database,
  lang: string,
  simhash: string,
  url: string,
  maxDist = 3,
): boolean {
  if (simhash === "0000000000000000") return false;
  const rows = db
    .query(
      "SELECT url, simhash FROM documents WHERE lang=?1 AND url <> ?2 ORDER BY fetched_at DESC LIMIT 400",
    )
    .all(lang, url) as Array<{ url: string; simhash: string }>;
  for (const row of rows) {
    if (hammingDistance64(simhash, row.simhash) <= maxDist) return true;
  }
  return false;
}

function mapCategoryToRecordKind(cat: HarvestCategory): string {
  switch (cat) {
    case "archive":
      return "archive";
    case "news":
      return "publisher";
    case "community":
      return "community";
    case "databook":
      return "bibliography";
    case "media":
      return "media";
    default:
      return "reference";
  }
}

async function persistStageCheckpoint(
  db: Database,
  stageId: string,
  status: string,
  itemsIn: number,
  itemsOut: number,
  lastError: string | null,
  opts: { databaseUrl?: string; redisUrl?: string; dryRun?: boolean },
): Promise<void> {
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO stage_checkpoints(stage_id, status, cursor, attempts, items_in, items_out, last_error, updated_at)
    VALUES (?1, ?2, ?3, 1, ?4, ?5, ?6, ?7)
    ON CONFLICT(stage_id) DO UPDATE SET
      status = excluded.status,
      attempts = stage_checkpoints.attempts + 1,
      items_in = excluded.items_in,
      items_out = excluded.items_out,
      last_error = excluded.last_error,
      updated_at = excluded.updated_at
  `).run(stageId, status, nowIso, itemsIn, itemsOut, lastError, nowIso);

  if (opts.dryRun) return;

  if (opts.redisUrl?.trim()) {
    const redis = createResilientRedis({
      url: opts.redisUrl.trim(),
      name: "shenron-harvester-ckpt",
      fallbackToMemory: false,
    });
    try {
      await redis.set(
        `shenron:harvester:ckpt:${stageId}`,
        JSON.stringify({ stageId, status, itemsIn, itemsOut, lastError, updatedAt: nowIso }),
        86_400,
      );
    } catch {
      // ignore redis failures cleanly
    } finally {
      redis.close();
    }
  }

  if (opts.databaseUrl?.trim()) {
    const sql = createSql({
      url: opts.databaseUrl.trim(),
      applicationName: "shenron-harvester-ckpt",
      max: 1,
      prepare: false,
    });
    try {
      await sql`
        INSERT INTO public.shenron_indexer_checkpoints
          (job, cursor, status, items_indexed, items_published, last_run_at, last_error, meta, updated_at)
        VALUES (
          ${`harvester-${stageId}`},
          ${nowIso},
          ${status},
          ${itemsIn},
          ${itemsOut},
          now(),
          ${lastError},
          '{}'::jsonb,
          now()
        )
        ON CONFLICT (job) DO UPDATE SET
          cursor = EXCLUDED.cursor,
          status = EXCLUDED.status,
          items_indexed = EXCLUDED.items_indexed,
          items_published = EXCLUDED.items_published,
          last_run_at = now(),
          last_error = EXCLUDED.last_error,
          updated_at = now()
      `.catch(() => {});
    } finally {
      await sql.close({ timeout: 2 }).catch(() => {});
    }
  }
}

/** Sync unsynced high-relevance documents into PostgreSQL `public.external_source_records` + provenance. */
export async function syncDocumentsToPostgres(
  db: Database,
  databaseUrl: string,
  minRelevance: number,
  limit = 500,
): Promise<{ upserted: number; protectedCount: number; notified: boolean }> {
  if (!databaseUrl.trim()) return { upserted: 0, protectedCount: 0, notified: false };
  const rows = db
    .query(
      `SELECT url, host, connector, lang, country, category, title, excerpt, entities_json,
              relevance_score, lexical_score, semantic_score, ml_mode, simhash, content_hash,
              http_status, fetched_at, provenance_json
       FROM documents
       WHERE pg_synced = 0 AND relevance_score >= ?1
       ORDER BY relevance_score DESC, fetched_at DESC
       LIMIT ?2`,
    )
    .all(minRelevance, limit) as Array<{
    url: string;
    host: string;
    connector: string;
    lang: string;
    country: string;
    category: string;
    title: string;
    excerpt: string;
    entities_json: string;
    relevance_score: number;
    lexical_score: number;
    semantic_score: number | null;
    ml_mode: string;
    simhash: string;
    content_hash: string;
    http_status: number;
    fetched_at: number;
    provenance_json: string | null;
  }>;

  if (rows.length === 0) return { upserted: 0, protectedCount: 0, notified: false };

  const sql = createSql({
    url: databaseUrl.trim(),
    applicationName: "shenron-harvester-pg-sink",
    max: 3,
    prepare: false,
  });

  const markSynced = db.prepare("UPDATE documents SET pg_synced = 1 WHERE url = ?1");
  let upserted = 0;
  let protectedCount = 0;
  let notified = false;

  try {
    for (const row of rows) {
      const kind = mapCategoryToRecordKind(row.category as HarvestCategory);
      const provenance = {
        harvester: "shenron-unified-harvester/v1",
        connector: row.connector,
        lang: row.lang,
        country: row.country,
        category: row.category,
        relevanceScore: row.relevance_score,
        lexicalScore: row.lexical_score,
        semanticScore: row.semantic_score,
        mlMode: row.ml_mode,
        simhash: row.simhash,
        entities: JSON.parse(row.entities_json || "[]"),
        upstream: row.provenance_json ? JSON.parse(row.provenance_json) : null,
      };

      const existing = (await sql`
        SELECT canonical_eligible FROM public.external_source_records WHERE url = ${row.url} LIMIT 1
      `) as Array<{ canonical_eligible: boolean }>;

      if (existing[0]?.canonical_eligible) {
        protectedCount++;
        markSynced.run(row.url);
        continue;
      }

      await sql`
        INSERT INTO public.external_source_records
          (url, kind, title, excerpt, http_status, content_hash, fetched_at, canonical_eligible)
        VALUES (
          ${row.url},
          ${kind},
          ${row.title.slice(0, 500) || row.url},
          ${row.excerpt.slice(0, 4000)},
          ${row.http_status},
          ${row.content_hash},
          ${new Date(row.fetched_at)},
          false
        )
        ON CONFLICT (url) DO UPDATE SET
          kind = EXCLUDED.kind,
          title = EXCLUDED.title,
          excerpt = EXCLUDED.excerpt,
          http_status = EXCLUDED.http_status,
          content_hash = EXCLUDED.content_hash,
          fetched_at = EXCLUDED.fetched_at
        WHERE public.external_source_records.canonical_eligible = false
          AND public.external_source_records.content_hash IS DISTINCT FROM EXCLUDED.content_hash
      `;

      await sql`
        INSERT INTO public.external_source_provenance (url, provenance, updated_at)
        VALUES (${row.url}, ${JSON.stringify(provenance)}::jsonb, now())
        ON CONFLICT (url) DO UPDATE SET
          provenance = EXCLUDED.provenance,
          updated_at = now()
      `;

      markSynced.run(row.url);
      upserted++;
    }

    if (upserted > 0) {
      await sql`SELECT pg_notify('shenron_content_updated', ${JSON.stringify({ source: "unified-harvester", upserted, at: Date.now() })})`.catch(
        () => {},
      );
      notified = true;
    }
  } finally {
    await sql.close({ timeout: 5 }).catch(() => {});
  }

  return { upserted, protectedCount, notified };
}

/** Export newly harvested relevant documents to a Shenron RAG JSONL corpus ready for Rust `shenron rag ingest`. */
export async function exportRagCorpusJsonl(
  db: Database,
  outPath: string,
  minRelevance: number,
  limit = 1000,
): Promise<number> {
  const rows = db
    .query(
      `SELECT url, title, body_text, excerpt, lang, country, category, connector, entities_json, relevance_score
       FROM documents
       WHERE rag_synced = 0 AND relevance_score >= ?1
       ORDER BY relevance_score DESC
       LIMIT ?2`,
    )
    .all(minRelevance, limit) as Array<{
    url: string;
    title: string;
    body_text: string;
    excerpt: string;
    lang: string;
    country: string;
    category: string;
    connector: string;
    entities_json: string;
    relevance_score: number;
  }>;

  if (rows.length === 0) return 0;

  const lines = rows.map((r) =>
    JSON.stringify({
      id: new Bun.CryptoHasher("sha256").update(r.url).digest("hex").slice(0, 24),
      url: r.url,
      title: r.title,
      content: (r.body_text || r.excerpt).slice(0, 24_000),
      lang: r.lang,
      country: r.country,
      kind: r.category,
      source_id: `harvester_${r.connector.replace(/[^a-z0-9]/gi, "_")}`,
      entities: JSON.parse(r.entities_json || "[]"),
      relevance: r.relevance_score,
    }),
  );

  const existing = existsSync(outPath) ? await Bun.file(outPath).text() : "";
  await Bun.write(outPath, `${existing}${lines.join("\n")}\n`);

  const markRag = db.prepare("UPDATE documents SET rag_synced = 1 WHERE url = ?1");
  txImmediate(db, () => {
    for (const r of rows) markRag.run(r.url);
  });
  return rows.length;
}

/** Compute live statistics from the harvester SQLite WAL database. */
export function getHarvesterStats(db: Database): HarvesterStats {
  const frontier = db
    .query("SELECT state, count(*) AS n FROM frontier GROUP BY state ORDER BY n DESC")
    .all() as Array<{ state: string; n: number }>;
  const docTotals = db
    .query(
      `SELECT
        count(*) AS total,
        sum(CASE WHEN relevance_score >= 18 THEN 1 ELSE 0 END) AS relevant,
        sum(CASE WHEN pg_synced = 1 THEN 1 ELSE 0 END) AS pg_synced,
        sum(CASE WHEN rag_synced = 1 THEN 1 ELSE 0 END) AS rag_synced
       FROM documents`,
    )
    .get() as {
    total: number;
    relevant: number | null;
    pg_synced: number | null;
    rag_synced: number | null;
  };

  return {
    frontier,
    documents: {
      total: Number(docTotals?.total ?? 0),
      relevant: Number(docTotals?.relevant ?? 0),
      pgSynced: Number(docTotals?.pg_synced ?? 0),
      ragSynced: Number(docTotals?.rag_synced ?? 0),
      byLang: db
        .query("SELECT lang, count(*) AS n FROM documents GROUP BY lang ORDER BY n DESC LIMIT 15")
        .all() as Array<{ lang: string; n: number }>,
      byCategory: db
        .query("SELECT category, count(*) AS n FROM documents GROUP BY category ORDER BY n DESC")
        .all() as Array<{ category: string; n: number }>,
      byCountry: db
        .query(
          "SELECT country, count(*) AS n FROM documents GROUP BY country ORDER BY n DESC LIMIT 15",
        )
        .all() as Array<{ country: string; n: number }>,
    },
    media: db
      .query(
        "SELECT kind, state, count(*) AS n FROM media_queue GROUP BY kind, state ORDER BY n DESC",
      )
      .all() as Array<{ kind: string; state: string; n: number }>,
  };
}

/**
 * Execute the complete unified Dragon Ball harvest pipeline:
 *  - Wave 0: Crash-proof lease recovery & auto-resume
 *  - Wave 1: Parallel worldwide discovery across all connectors
 *  - Wave 2: Async parallel multi-tier crawling + ML classification + SimHash dedup + dynamic outlink expansion
 *  - Wave 3: Parallel sinks (PostgreSQL, R2/FluxDown media, RAG JSONL export, streams-sync, games-assets, Redis)
 */
export async function runUnifiedDragonBallHarvester(
  options: HarvesterOptions = {},
): Promise<HarvesterReport> {
  const startMs = Date.now();
  const runId = typeof Bun.randomUUIDv7 === "function" ? Bun.randomUUIDv7() : crypto.randomUUID();
  const env = options.env ?? process.env;
  const home = resolve(
    options.home ?? env.SHENRON_HARVESTER_HOME ?? join(homedir(), ".shenron-harvester"),
  );
  const resume = options.resume !== false;
  const dryRun = options.dryRun === true;
  const apply = options.apply === true && !dryRun;
  const workers = Math.max(1, Math.min(32, options.workers ?? 12));
  const perHost = Math.max(1, Math.min(8, options.perHost ?? 3));
  const hostDelayMs = Math.max(0, options.hostDelayMs ?? 120);
  const maxPages = Math.max(0, options.maxPages ?? 120);
  const maxDepth = Math.max(0, Math.min(6, options.maxDepth ?? 2));
  const maxAttempts = Math.max(1, Math.min(5, options.maxAttempts ?? 3));
  const minRelevance = options.minRelevance ?? 18;
  const databaseUrl = (options.databaseUrl ?? env.DATABASE_URL ?? "").trim();
  const redisUrl = (options.redisUrl ?? env.REDIS_URL ?? "").trim();
  const fetcher = options.fetcher ?? fetch;
  const sessionPool = options.fetcher ? null : new BunWebSessionPool(fetcher);
  const tiers: readonly FetchTier[] = options.tiers?.length
    ? options.tiers
    : options.fetcher
      ? ["fetch"]
      : ["fetch-session", "fetch", "xh", "lightpanda", "obscura"];
  const bunWeb = detectBunWebCapabilities();
  const log = options.log ?? (() => {});
  const embedder =
    options.embedder !== undefined ? options.embedder : createOptionalMlEmbedder(env, fetcher);
  const system1 = options.enableSystem1 ? createSystem1DecisionEngine({ env, fetcher }) : null;
  const errors: string[] = [];

  const db = openHarvesterDb(home);
  const ckptOpts = { databaseUrl, redisUrl, dryRun };

  db.prepare(
    "INSERT INTO runs(run_id, started_at, updated_at, status) VALUES (?1, ?2, ?2, 'running')",
  ).run(runId, new Date(startMs).toISOString());

  try {
    // ── Wave 0: Auto-Resume & Stale Lease Recovery ───────────────────────────
    const recoveredLeases = resume ? recoverStaleLeases(db, options.leaseMs ?? 5 * 60_000) : 0;
    log(
      `[harvester] run=${runId.slice(0, 8)} home=${home} resume=${resume} recoveredLeases=${recoveredLeases}`,
    );

    // ── Wave 1: Parallel Worldwide Discovery ─────────────────────────────────
    await persistStageCheckpoint(db, "discover", "running", 0, 0, null, ckptOpts);
    const activeConnectors = options.connectors?.length ? options.connectors : CONNECTOR_NAMES;
    const discovery: { candidates: DiscoveredCandidate[]; reports: ConnectorReport[] } = dryRun
      ? {
          candidates: (options.seeds ?? [])
            .map((raw) => canonicalizeUrl(raw))
            .filter((u): u is string => Boolean(u))
            .map((url): DiscoveredCandidate => ({
              url,
              connector: "custom",
              priority: 100,
              depth: 0,
              provenance: { planned: true },
            })),
          reports: activeConnectors.map((connector) => ({
            connector,
            ok: true,
            discovered: 0,
            durationMs: 0,
          })),
        }
      : await runWorldwideDiscovery({
          connectors: activeConnectors,
          queries: options.queries,
          seeds: options.seeds,
          rssFeeds: options.rssFeeds,
          sitemaps: options.sitemaps,
          wikiLangs: options.wikiLangs,
          databaseUrl,
          env,
          fetcher,
          maxPerConnector: options.maxPerConnector ?? 40,
        });

    const { enqueued, mediaQueued: initialMedia } = enqueueCandidates(
      db,
      discovery.candidates,
      maxAttempts,
    );

    // Pre-index candidates that already carry rich structured text from APIs (AniList, Jikan, Kitsu, Archive, MusicBrainz)
    let preIndexed = 0;
    const upsertDoc = db.prepare(`
      INSERT INTO documents (
        url, host, connector, lang, country, category, title, excerpt, body_text, json_ld,
        entities_json, relevance_score, lexical_score, semantic_score, ml_mode, simhash,
        content_hash, http_status, fetched_at, pg_synced, rag_synced, provenance_json
      ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,0,0,?20)
      ON CONFLICT(url) DO UPDATE SET
        title = excluded.title,
        excerpt = excluded.excerpt,
        body_text = excluded.body_text,
        entities_json = excluded.entities_json,
        relevance_score = MAX(documents.relevance_score, excluded.relevance_score),
        simhash = excluded.simhash,
        content_hash = excluded.content_hash,
        fetched_at = excluded.fetched_at,
        pg_synced = CASE WHEN documents.content_hash <> excluded.content_hash THEN 0 ELSE documents.pg_synced END,
        rag_synced = CASE WHEN documents.content_hash <> excluded.content_hash THEN 0 ELSE documents.rag_synced END
    `);
    const delFts = db.prepare("DELETE FROM documents_fts WHERE url = ?1");
    const insFts = db.prepare(
      "INSERT INTO documents_fts(url, title, body, entities) VALUES (?1, ?2, ?3, ?4)",
    );

    for (const cand of discovery.candidates) {
      if (!cand.preIndexed || !cand.titleHint || !cand.excerptHint) continue;
      const cls = await classifyDragonBallDocument(
        {
          url: cand.url,
          title: cand.titleHint,
          text: cand.excerptHint,
          connector: cand.connector,
          categoryHint: cand.categoryHint,
          langHint: cand.langHint,
        },
        { embedder, minRelevance },
      );
      if (!cls.isDragonBall) continue;
      const host = new URL(cand.url).host;
      txImmediate(db, () => {
        upsertDoc.run(
          cand.url,
          host,
          cand.connector,
          cls.lang,
          cls.country,
          cls.category,
          cand.titleHint!.slice(0, 500),
          cand.excerptHint!.slice(0, 2000),
          cand.excerptHint!.slice(0, 200_000),
          null,
          JSON.stringify(cls.entities),
          cls.relevanceScore,
          cls.lexicalScore,
          cls.semanticScore,
          cls.mlMode,
          cls.simhash,
          cls.contentHash,
          200,
          Date.now(),
          cand.provenance ? JSON.stringify(cand.provenance) : null,
        );
        delFts.run(cand.url);
        insFts.run(cand.url, cand.titleHint!, cand.excerptHint!, cls.entities.join(" "));
        db.prepare(
          "UPDATE frontier SET state='done', tier='api', http_status=200 WHERE url=?1",
        ).run(cand.url);
      });
      preIndexed++;
    }

    await persistStageCheckpoint(
      db,
      "discover",
      "ok",
      discovery.candidates.length,
      enqueued,
      null,
      ckptOpts,
    );

    // ── Wave 2: Async Parallel Multi-Tier Crawl + ML Scoring + Dynamic Outlinks ─
    let fetchedOk = 0;
    let relevantKept = preIndexed;
    let nearDuplicatesSkipped = 0;
    let retriedLater = 0;
    let skipped = 0;
    let outlinksEnqueued = 0;
    let mediaQueued = initialMedia;
    let processedInRun = 0;
    let observedMlMode: "hybrid-onnx" | "lexical-bm25" = embedder ? "hybrid-onnx" : "lexical-bm25";

    await persistStageCheckpoint(db, "crawl", "running", enqueued, 0, null, ckptOpts);

    if (!dryRun && maxPages > 0) {
      prewarmOrigins(
        discovery.candidates.map((c) => c.url),
        24,
      );
      const markDone = db.prepare(
        "UPDATE frontier SET state=?2, tier=?3, http_status=?4, note=?5, attempts=attempts+1, next_retry_at=?6, claimed_at=NULL WHERE url=?1",
      );
      const saveZstd = db.prepare("UPDATE documents SET html_zstd = ?2 WHERE url = ?1");
      const insMedia = db.prepare(
        "INSERT OR IGNORE INTO media_queue(url, page_url, kind, state) VALUES (?1, ?2, ?3, 'pending')",
      );

      const shouldStop = () =>
        Boolean(options.signal?.aborted) || (maxPages > 0 && processedInRun >= maxPages);

      const runWorker = async (workerId: number) => {
        while (!shouldStop()) {
          const [job] = claimFrontierBatch(db, 1, perHost);
          if (!job) {
            const hasMore = db
              .query("SELECT 1 FROM frontier WHERE state IN ('pending','running') LIMIT 1")
              .get();
            if (!hasMore) return;
            await Bun.sleep(150 + workerId * 15);
            continue;
          }
          processedInRun++;
          try {
            const fetched = await fetchWithLadder(
              job.url,
              tiers,
              fetcher,
              sessionPool,
              options.signal,
            );
            if (!fetched.body) {
              const nextAttempts = job.attempts + 1;
              if (fetched.retryable && nextAttempts < job.max_attempts) {
                const backoffMs = Math.min(300_000, 15_000 * 2 ** nextAttempts);
                markDone.run(
                  job.url,
                  "retry",
                  fetched.tier ?? null,
                  fetched.status || null,
                  fetched.notes.join(","),
                  Date.now() + backoffMs,
                );
                retriedLater++;
              } else {
                markDone.run(
                  job.url,
                  "skipped",
                  fetched.tier ?? null,
                  fetched.status || null,
                  fetched.notes.join(","),
                  0,
                );
                skipped++;
              }
              continue;
            }

            fetchedOk++;
            // If fetched body is an RSS/Atom XML feed, parse and enqueue all entries directly!
            if (/<(?:rss|feed)\b/i.test(fetched.body.slice(0, 600))) {
              const entries = parseRssOrAtomXml(fetched.body, job.url, "rss-atom");
              const added = enqueueCandidates(db, entries, maxAttempts);
              outlinksEnqueued += added.enqueued;
              mediaQueued += added.mediaQueued;
              markDone.run(
                job.url,
                "done",
                fetched.tier ?? "fetch",
                fetched.status,
                `feed:${entries.length}`,
                0,
              );
              continue;
            }

            // Parse structured non-HTML API endpoints (JSON, JSONL, YAML, TOML, JSON5) natively
            const isHtml =
              /html/i.test(fetched.contentType) ||
              /<!doctype\s+html|<html\b|<head\b|<body\b/i.test(fetched.body.slice(0, 800));
            const sig = isHtml
              ? await extractHtmlWithRewriter(fetched.body, job.url, canonicalizeUrl)
              : (() => {
                  const structured = parseStructuredPayload(
                    fetched.body,
                    fetched.contentType,
                    job.url,
                  );
                  const text =
                    structured.format === "text"
                      ? fetched.body.slice(0, 200_000)
                      : JSON.stringify(structured.data).slice(0, 200_000);
                  return {
                    title: job.title_hint || job.url,
                    canonicalUrl: null,
                    metaDesc: job.excerpt_hint || text.slice(0, 600),
                    langAttr: null,
                    text,
                    jsonLd: structured.format === "json" ? text.slice(0, 64_000) : "",
                    links: [] as string[],
                    rssFeeds: [] as string[],
                    media: [] as Array<[string, "image" | "video" | "subtitle" | "model3d"]>,
                  };
                })();
            const title = sig.title || job.title_hint || job.url;
            const excerpt = (sig.metaDesc || job.excerpt_hint || sig.text.slice(0, 600)).trim();
            const cls: ClassificationResult = await classifyDragonBallDocument(
              {
                url: job.url,
                title,
                text: `${excerpt} ${sig.text}`,
                jsonLd: sig.jsonLd,
                connector: job.connector,
                categoryHint: (job.category_hint as HarvestCategory | null) ?? undefined,
                langHint: sig.langAttr ?? job.lang_hint ?? undefined,
              },
              { embedder, minRelevance },
            );
            if (cls.mlMode === "hybrid-onnx") observedMlMode = "hybrid-onnx";

            if (!cls.isDragonBall) {
              markDone.run(
                job.url,
                "done",
                fetched.tier ?? "fetch",
                fetched.status,
                `off-topic:${cls.relevanceScore}`,
                0,
              );
              continue;
            }

            if (isNearDuplicate(db, cls.lang, cls.simhash, job.url, 3)) {
              nearDuplicatesSkipped++;
              markDone.run(
                job.url,
                "done",
                fetched.tier ?? "fetch",
                fetched.status,
                `near-dup:${cls.simhash}`,
                0,
              );
              continue;
            }

            let mergedProvenance = job.provenance_json;
            if (system1) {
              const s1 = await system1.decideCrawl(
                {
                  url: job.url,
                  title,
                  excerpt,
                  lang: cls.lang,
                  country: cls.country,
                  connector: job.connector,
                },
                options.signal,
              );
              if (s1.status === "decided") {
                const prev = job.provenance_json ? JSON.parse(job.provenance_json) : {};
                mergedProvenance = JSON.stringify({
                  ...prev,
                  system1: {
                    rubric: s1.rubric,
                    transport: s1.transport,
                    selections: s1.selections,
                    confidences: s1.confidences,
                  },
                });
                if (s1.selections.action === "skip" || s1.selections.relevance === "off_topic") {
                  markDone.run(
                    job.url,
                    "done",
                    fetched.tier ?? "fetch",
                    fetched.status,
                    `system1-skip:${s1.selections.relevance}`,
                    0,
                  );
                  continue;
                }
              }
            }

            txImmediate(db, () => {
              upsertDoc.run(
                job.url,
                job.host,
                job.connector,
                cls.lang,
                cls.country,
                cls.category,
                title.slice(0, 500),
                excerpt.slice(0, 2000),
                sig.text.slice(0, 200_000),
                sig.jsonLd.slice(0, 64_000) || null,
                JSON.stringify(cls.entities),
                cls.relevanceScore,
                cls.lexicalScore,
                cls.semanticScore,
                cls.mlMode,
                cls.simhash,
                cls.contentHash,
                fetched.status,
                Date.now(),
                mergedProvenance,
              );
              delFts.run(job.url);
              insFts.run(job.url, title, sig.text.slice(0, 32_000), cls.entities.join(" "));
              if (bunWeb.zstd && fetched.body.length > 0 && fetched.body.length <= 512_000) {
                saveZstd.run(job.url, compressSnapshotZstd(fetched.body));
              }
              for (const [mUrl, mKind] of sig.media.slice(0, 20)) {
                const mRes = insMedia.run(mUrl, job.url, mKind);
                if (Number(mRes.changes) > 0) mediaQueued++;
              }
              markDone.run(
                job.url,
                "done",
                fetched.tier ?? "fetch",
                fetched.status,
                `rel:${cls.relevanceScore}:${cls.category}:${cls.lang}`,
                0,
              );
            });
            relevantKept++;

            // Dynamic worldwide outlink + auto-discovered RSS/Atom feed expansion
            if (job.depth < maxDepth) {
              const nextCandidates: DiscoveredCandidate[] = [];
              for (const feedUrl of sig.rssFeeds.slice(0, 4)) {
                nextCandidates.push({
                  url: feedUrl,
                  connector: "rss-atom",
                  priority: Math.min(95, cls.relevanceScore + 10),
                  depth: job.depth + 1,
                  provenance: { discoveredFrom: job.url },
                });
              }
              for (const link of sig.links.slice(0, 80)) {
                if (!isAllowedWorldwideUrl(link)) continue;
                const linkCls = await classifyDragonBallDocument(
                  { url: link, title: "", text: "" },
                  { minRelevance: 14 },
                );
                // Follow ANY domain worldwide if the URL itself signals Dragon Ball OR the parent page is strongly DB-focused
                const sameHost = new URL(link).host === job.host;
                if (linkCls.relevanceScore >= 14 || (sameHost && cls.relevanceScore >= 45)) {
                  nextCandidates.push({
                    url: link,
                    connector: job.connector as ConnectorName,
                    priority: Math.max(linkCls.relevanceScore, cls.relevanceScore * 0.65),
                    depth: job.depth + 1,
                    categoryHint: cls.category,
                    provenance: { discoveredFrom: job.url },
                  });
                }
              }
              if (nextCandidates.length > 0) {
                const added = enqueueCandidates(db, nextCandidates.slice(0, 30), maxAttempts);
                outlinksEnqueued += added.enqueued;
              }
            }
          } catch (err) {
            const msg =
              err instanceof Error ? err.message.slice(0, 120) : String(err).slice(0, 120);
            markDone.run(job.url, "skipped", null, null, msg, 0);
            skipped++;
          }
          if (hostDelayMs > 0) await Bun.sleep(hostDelayMs);
        }
      };

      await Promise.all(Array.from({ length: workers }, (_, id) => runWorker(id)));
    }

    await persistStageCheckpoint(db, "crawl", "ok", processedInRun, relevantKept, null, ckptOpts);

    // ── Wave 3: Parallel Sinks & Specialized Engine Bridges ──────────────────
    const sinks: HarvesterReport["sinks"] = {
      postgresUpserted: 0,
      postgresProtected: 0,
      mediaPublished: 0,
      mediaSkipped: 0,
      ragExported: 0,
      ragCorpusPath: null,
      fluxdownBackfill: null,
      streamsSync: null,
      gamesAssets: null,
      notified: false,
    };

    const sinkTasks: Promise<void>[] = [];

    // 3A. PostgreSQL Live Sink
    if (apply && options.syncPostgres !== false && databaseUrl) {
      sinkTasks.push(
        (async () => {
          await persistStageCheckpoint(db, "pg-sink", "running", relevantKept, 0, null, ckptOpts);
          const pgRes = await syncDocumentsToPostgres(db, databaseUrl, minRelevance, 500);
          sinks.postgresUpserted = pgRes.upserted;
          sinks.postgresProtected = pgRes.protectedCount;
          sinks.notified = pgRes.notified;
          await persistStageCheckpoint(
            db,
            "pg-sink",
            "ok",
            relevantKept,
            pgRes.upserted,
            null,
            ckptOpts,
          );
        })().catch((err) => {
          errors.push(`pg-sink: ${err instanceof Error ? err.message : String(err)}`);
        }),
      );
    }

    // 3B. RAG Corpus JSONL Export (feeds Rust `shenron rag ingest --local-embed`)
    if (options.exportRagCorpus !== false && !dryRun) {
      sinkTasks.push(
        (async () => {
          const corpusPath = join(home, "rag-corpus.jsonl");
          const count = await exportRagCorpusJsonl(db, corpusPath, minRelevance, 1000);
          sinks.ragExported = count;
          sinks.ragCorpusPath = count > 0 ? corpusPath : null;
        })().catch((err) => {
          errors.push(`rag-export: ${err instanceof Error ? err.message : String(err)}`);
        }),
      );
    }

    // 3C. FluxDown Media Backfill Bridge (closes DB image gaps + publishes R2 CDN)
    if (apply && options.runFluxDownBackfill) {
      sinkTasks.push(
        (async () => {
          const scriptPath = join(REPO_ROOT, "scripts/ops/fluxdown-backfill.ts");
          if (!existsSync(scriptPath)) return;
          sinks.fluxdownBackfill = await executeCommand(
            ["bun", scriptPath, "--apply", "--limit", String(options.mediaLimit ?? 80)],
            { cwd: REPO_ROOT, dryRun, runner: options.runner },
          );
        })().catch((err) => {
          errors.push(`fluxdown-backfill: ${err instanceof Error ? err.message : String(err)}`);
        }),
      );
    }

    // 3D. Anime & Movie Streams Sync Bridge
    if (options.runStreamsSync && databaseUrl) {
      sinkTasks.push(
        (async () => {
          sinks.streamsSync = await runDragonBallStreamsSync({
            apply,
            limit: 500,
            databaseUrl,
            redisUrl,
            env,
            fetcher,
          });
        })().catch((err) => {
          errors.push(`streams-sync: ${err instanceof Error ? err.message : String(err)}`);
        }),
      );
    }

    // 3E. Steam Game Assets Bridge (only when Steam root exists)
    if (options.runGamesAssets) {
      const steamRoot = env.SHENRON_STEAM_ROOT ?? "/srv/xbuild/steam";
      if (existsSync(steamRoot)) {
        sinkTasks.push(
          (async () => {
            sinks.gamesAssets = await runDragonBallGamesAssets({
              steamRoot,
              publish: apply,
              dryRun,
              env,
              runner: options.runner,
            });
          })().catch((err) => {
            errors.push(`games-assets: ${err instanceof Error ? err.message : String(err)}`);
          }),
        );
      }
    }

    await Promise.all(sinkTasks);

    const finishedMs = Date.now();
    const report: HarvesterReport = {
      schema: "shenron-unified-harvester/v1",
      runId,
      startedAt: new Date(startMs).toISOString(),
      finishedAt: new Date(finishedMs).toISOString(),
      durationMs: finishedMs - startMs,
      home,
      resume,
      apply,
      dryRun,
      mlMode: observedMlMode,
      bunWeb,
      recoveredLeases,
      connectors: discovery.reports,
      crawl: {
        discoveredTotal: discovery.candidates.length,
        enqueued,
        preIndexed,
        fetchedOk,
        relevantKept,
        nearDuplicatesSkipped,
        retriedLater,
        skipped,
        outlinksEnqueued,
        mediaQueued,
      },
      sinks,
      stats: getHarvesterStats(db),
      errors,
    };

    db.prepare("UPDATE runs SET updated_at=?2, status=?3, report_json=?4 WHERE run_id=?1").run(
      runId,
      report.finishedAt,
      errors.length === 0 ? "ok" : "partial",
      JSON.stringify(report),
    );

    return report;
  } finally {
    sessionPool?.close();
    db.close();
  }
}
