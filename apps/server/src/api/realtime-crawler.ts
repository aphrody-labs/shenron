// SPDX-License-Identifier: Apache-2.0
/**
 * Real-Time On-Demand Web Crawler, Cache-Aside Enricher & Live SSE Event Broker (`apps/server`).
 *
 * Strategy (Redis -> PostgreSQL -> Live Web Crawl -> Persist & Broadcast):
 *   1. Read Redis (`ResilientRedis` / `Bun.redis` or bounded `MemoryCache` fallback)
 *   2. Read PostgreSQL (`Bun.SQL`) via `BackendDataStore`
 *   3. When data or complementary media (synopsis, Japanese titles, airDate, frames, GIFs,
 *      Steam player counts, game VFS/CDN metadata) is missing:
 *        - Singleflight-coalesce concurrent requests
 *        - Crawl authoritative public web endpoints (AniList GraphQL, Jikan/MAL REST v4,
 *          Wikipedia FR REST, Steam Store/Players API, Dragon Ball FR CDN GIF catalog)
 *        - Persist non-destructively into PostgreSQL (`bot.db_*`, `public.external_source_records`,
 *          `public.shenron_indexer_checkpoints`)
 *        - Populate Redis TTL cache & emit real-time SSE `CrawlEvent`s
 */
import type { BotEpisodeFrame } from "@aphrody/shenron-api/bot-client";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import type { BackendDataStore } from "./data-store";

export type CrawlDataSource = "redis" | "postgres" | "web-crawl" | "fallback";

export interface EnrichedGifItem {
  id: string;
  key: string;
  episodeId: number;
  gifUrl: string;
  posterUrl: string;
  width: number;
  height: number;
  startSeconds: number;
  durationSeconds: number;
  source: "cdn-catalog" | "episode-timeline";
}

export interface EpisodeEnrichmentResult {
  ok: true;
  episodeId: number;
  canonicalSlug: string;
  series: string;
  numberInSeries: number | null;
  title: string | null;
  titleJa: string | null;
  titleRomaji: string | null;
  synopsis: string | null;
  image: string | null;
  airDate: number | null;
  durationSec: number | null;
  source: CrawlDataSource;
  crawledFrom: string[];
  enrichedFields: string[];
  frames: BotEpisodeFrame[];
  gifs: EnrichedGifItem[];
  timelineGifIndices: number[];
  external: {
    anilistId?: number;
    malId?: number;
    score?: number;
    filler?: boolean;
    recap?: boolean;
    wikipediaUrl?: string;
    wikipediaExtract?: string;
  };
  updatedAt: string;
}

export interface WasmPreloadModule {
  id: string;
  title: string;
  jsUrl: string | null;
  wasmUrl: string;
  sha256: string | null;
  bytes: number | null;
  availableLocally: boolean;
  preloadPriority: "high" | "low";
}

export interface GameCdnPreloadEntry {
  slug: string;
  appId: number | null;
  title: string;
  engineFormat: string | null;
  virtualRoot: string | null;
  installed: boolean;
  files: number;
  totalBytes: number;
  manifestUrl: string;
  onlinePlayers: number | null;
  headerImage: string | null;
  shortDescription: string | null;
  source: CrawlDataSource;
}

export interface GamesPreloadResult {
  ok: true;
  source: CrawlDataSource;
  wasmModules: WasmPreloadModule[];
  cdnGames: GameCdnPreloadEntry[];
  vfs: {
    gamesCatalogCount: number;
    manifestUrl: string;
    cdnOrigin: string;
  };
  updatedAt: string;
}

export interface CrawlEvent {
  type: "enrichment" | "content_updated" | "preload_ready" | "heartbeat";
  kind?: "episode" | "game" | "character" | "movie" | "system";
  id?: string | number;
  source?: CrawlDataSource;
  crawledFrom?: string[];
  enrichedFields?: string[];
  frameCount?: number;
  gifCount?: number;
  table?: string;
  op?: string;
  timestamp: string;
}

export interface RealtimeCrawlerOptions {
  store: BackendDataStore;
  env?: Readonly<Record<string, string | undefined>>;
  fetcher?: typeof fetch;
}

const ANILIST_SERIES_IDS: Readonly<Record<string, { anilistId: number; malId: number; wikiTitle: string }>> = {
  DB: { anilistId: 223, malId: 223, wikiTitle: "Dragon_Ball" },
  DBZ: { anilistId: 813, malId: 813, wikiTitle: "Dragon_Ball_Z" },
  DBGT: { anilistId: 225, malId: 225, wikiTitle: "Dragon_Ball_GT" },
  DBKAI: { anilistId: 6033, malId: 6033, wikiTitle: "Dragon_Ball_Z_Kai" },
  DB_KAI: { anilistId: 6033, malId: 6033, wikiTitle: "Dragon_Ball_Z_Kai" },
  DBS: { anilistId: 21175, malId: 30694, wikiTitle: "Dragon_Ball_Super" },
  DBS_BEERUS: { anilistId: 21175, malId: 30694, wikiTitle: "Dragon_Ball_Super" },
  DAIMA: { anilistId: 170083, malId: 56894, wikiTitle: "Dragon_Ball_Daima" },
  DB_DAIMA: { anilistId: 170083, malId: 56894, wikiTitle: "Dragon_Ball_Daima" },
};

const KNOWN_DRAGON_BALL_STEAM_APPS: ReadonlyArray<{ slug: string; appId: number; title: string }> = [
  { slug: "dbxv2", appId: 454650, title: "DRAGON BALL XENOVERSE 2" },
  { slug: "dbfz", appId: 678950, title: "DRAGON BALL FighterZ" },
  { slug: "kakarot", appId: 851850, title: "DRAGON BALL Z: KAKAROT" },
  { slug: "sparking-zero", appId: 1790600, title: "DRAGON BALL: Sparking! ZERO" },
  { slug: "dbxv1", appId: 323470, title: "DRAGON BALL XENOVERSE" },
];

const ALLOWED_IMAGE_HOST_SUFFIXES = [
  "anilist.co",
  "s4.anilist.co",
  "cdn.myanimelist.net",
  "upload.wikimedia.org",
  "shared.fastly.steamstatic.com",
  "cdn.akamai.steamstatic.com",
  "steamcdn-a.akamaihd.net",
  "cdn.dragonballfr.com",
] as const;

export function isTrustedEnrichedImageUrl(raw: string | null | undefined): raw is string {
  if (!raw || !URL.canParse(raw)) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_IMAGE_HOST_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`));
  } catch {
    return false;
  }
}

function sha256Hex(value: string): string {
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(value);
  return hasher.digest("hex");
}

function normalizeGamesCdnOrigin(env: Readonly<Record<string, string | undefined>>): string {
  return (env.SHENRON_GAMES_CDN_URL?.trim() || "http://10.200.77.1:8800").replace(/\/+$/, "");
}

function resolvePublicRootCandidates(): string[] {
  return [
    process.env.SHENRON_SITE_DIR ? resolve(process.env.SHENRON_SITE_DIR, "apps", "site", "public") : "",
    resolve(process.cwd(), "apps", "site", "public"),
    resolve(process.cwd(), "public"),
    "/opt/shenron/current/public",
    resolve(import.meta.dir, "../../../site/public"),
  ].filter(Boolean);
}

function scanWasmModulesFromDiskOrManifest(cdnBase: string): WasmPreloadModule[] {
  const modules: WasmPreloadModule[] = [];
  const publicDir = resolvePublicRootCandidates().find((dir) => existsSync(dir));
  const useCdn = Boolean(cdnBase);
  const wasmSubdirs: Array<{ id: string; title: string; dir: string; priority: "high" | "low" }> = [
    { id: "dragon-pixel", title: "Dragon Pixel (Bevy WebGPU/WASM)", dir: "dragon-pixel", priority: "high" },
    { id: "gecko", title: "Gecko WebGPU Runtime", dir: "gecko", priority: "low" },
    { id: "shenron-re", title: "Shenron RE Archive Parser WASM", dir: "", priority: "high" },
  ];

  for (const spec of wasmSubdirs) {
    const targetDir = publicDir ? join(publicDir, "wasm", spec.dir) : "";
    const files = targetDir && existsSync(targetDir) ? readdirSync(targetDir) : [];
    const wasmFile = files.find((f) => f.endsWith(".wasm") && (spec.id !== "shenron-re" || f.startsWith("shenron_re")));
    const jsFile = files.find((f) => f.endsWith(".js") && (spec.id !== "shenron-re" || f.startsWith("shenron_re")));
    if (wasmFile) {
      const relPrefix = spec.dir ? `${spec.dir}/` : "";
      modules.push({
        id: spec.id,
        title: spec.title,
        jsUrl: jsFile ? `/wasm/${relPrefix}${jsFile}` : null,
        wasmUrl: `/wasm/${relPrefix}${wasmFile}`,
        sha256: null,
        bytes: null,
        availableLocally: true,
        preloadPriority: spec.priority,
      });
    }
  }

  // Also detect dragon-pixel / gecko generated manifests from site source if public/ wasn't beside server
  if (!modules.some((m) => m.id === "dragon-pixel")) {
    const genPath = resolve(import.meta.dir, "../../../site/src/lib/dragon-pixel-wasm.generated.ts");
    if (existsSync(genPath)) {
      const text = readFileSync(genPath, "utf8");
      const jsMatch = /js:\s*"([^"]+)"/.exec(text)?.[1];
      const wasmMatch = /wasm:\s*"([^"]+)"/.exec(text)?.[1];
      const shaMatch = /wasmSha256:\s*"([a-f0-9]+)"/.exec(text)?.[1] ?? null;
      const bytesMatch = Number(/wasmBytes:\s*(\d+)/.exec(text)?.[1] ?? 0) || null;
      if (wasmMatch) {
        const prefix = useCdn ? `${cdnBase}/assets/` : "/wasm/";
        modules.push({
          id: "dragon-pixel",
          title: "Dragon Pixel (Bevy WebGPU/WASM)",
          jsUrl: jsMatch ? `${prefix}${jsMatch}` : null,
          wasmUrl: `${prefix}${wasmMatch}`,
          sha256: shaMatch,
          bytes: bytesMatch,
          availableLocally: false,
          preloadPriority: "high",
        });
      }
    }
  }

  return modules;
}

export class RealtimeEnrichmentEngine {
  readonly #store: BackendDataStore;
  readonly #env: Readonly<Record<string, string | undefined>>;
  readonly #fetch: typeof fetch;
  readonly #inflight = new Map<string, Promise<unknown>>();
  readonly #subscribers = new Set<(event: CrawlEvent) => void>();
  readonly #unsubStoreUpdates: (() => void) | null;

  constructor(options: RealtimeCrawlerOptions) {
    this.#store = options.store;
    this.#env = options.env ?? process.env;
    this.#fetch = options.fetcher ?? fetch;
    this.#unsubStoreUpdates =
      this.#store.subscribeUpdates?.((pgEvent) => {
        this.emit({
          type: "content_updated",
          kind: pgEvent.table.includes("game")
            ? "game"
            : pgEvent.table.includes("episode")
              ? "episode"
              : "system",
          table: pgEvent.table,
          op: pgEvent.op,
          timestamp: new Date().toISOString(),
        });
      }) ?? null;
  }

  close(): void {
    this.#unsubStoreUpdates?.();
    this.#subscribers.clear();
  }

  subscribe(listener: (event: CrawlEvent) => void): () => void {
    this.#subscribers.add(listener);
    return () => {
      this.#subscribers.delete(listener);
    };
  }

  emit(event: CrawlEvent): void {
    for (const listener of this.#subscribers) {
      try {
        listener(event);
      } catch {
        // Keep other SSE subscribers healthy
      }
    }
  }

  #singleflight<T>(key: string, work: () => Promise<T>): Promise<T> {
    const active = this.#inflight.get(key) as Promise<T> | undefined;
    if (active) return active;
    const promise = work().finally(() => {
      this.#inflight.delete(key);
    });
    this.#inflight.set(key, promise);
    return promise;
  }

  #webCrawlDisabled(): boolean {
    return this.#env.SHENRON_DISABLE_WEB_CRAWL === "1";
  }

  async #readGifCatalog(): Promise<EnrichedGifItem[]> {
    const cacheKey = "shenron:crawl:gif-catalog:v1";
    const cached = await this.#store.readCache?.(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached) as EnrichedGifItem[];
      } catch {
        // fall through to refresh
      }
    }
    if (this.#webCrawlDisabled()) return [];

    const cdnBase = (this.#env.SHENRON_CDN_URL?.trim() || "https://cdn.dragonballfr.com").replace(/\/+$/, "");
    try {
      const res = await this.#fetch(`${cdnBase}/catalog/gifs/index.json`, {
        signal: AbortSignal.timeout(4000),
        headers: { "User-Agent": "ShenronServer/1.4.5 (+https://dragonballfr.com)" },
      });
      if (!res.ok) return [];
      const payload = (await res.json()) as {
        items?: Array<{
          id?: string;
          key?: string;
          episodeId?: number;
          gifUrl?: string;
          posterUrl?: string;
          width?: number;
          height?: number;
          startSeconds?: number;
          durationSeconds?: number;
        }>;
      };
      const items: EnrichedGifItem[] = [];
      for (const raw of payload.items ?? []) {
        if (!raw.id || !raw.gifUrl || !raw.posterUrl || !raw.episodeId) continue;
        if (!isTrustedEnrichedImageUrl(raw.gifUrl) || !isTrustedEnrichedImageUrl(raw.posterUrl)) continue;
        items.push({
          id: String(raw.id),
          key: raw.key ? String(raw.key) : `${raw.episodeId}-${raw.id}`,
          episodeId: Number(raw.episodeId),
          gifUrl: raw.gifUrl,
          posterUrl: raw.posterUrl,
          width: Number(raw.width ?? 480),
          height: Number(raw.height ?? 270),
          startSeconds: Number(raw.startSeconds ?? 0),
          durationSeconds: Number(raw.durationSeconds ?? 2),
          source: "cdn-catalog",
        });
      }
      await this.#store.writeCache?.(cacheKey, JSON.stringify(items), 300);
      return items;
    } catch {
      return [];
    }
  }

  async #crawlEpisodeWebMetadata(opts: {
    episodeId: number;
    series: string;
    numberInSeries: number | null;
    title: string | null;
  }): Promise<{
    crawledFrom: string[];
    synopsis?: string;
    titleJa?: string;
    titleRomaji?: string;
    image?: string;
    anilistId?: number;
    malId?: number;
    score?: number;
    filler?: boolean;
    recap?: boolean;
    wikipediaUrl?: string;
    wikipediaExtract?: string;
    extraFrame?: BotEpisodeFrame;
  }> {
    if (this.#webCrawlDisabled()) return { crawledFrom: [] };

    const meta = ANILIST_SERIES_IDS[opts.series.toUpperCase()] ?? ANILIST_SERIES_IDS.DBZ!;
    const crawledFrom: string[] = [];
    const out: {
      crawledFrom: string[];
      synopsis?: string;
      titleJa?: string;
      titleRomaji?: string;
      image?: string;
      anilistId?: number;
      malId?: number;
      score?: number;
      filler?: boolean;
      recap?: boolean;
      wikipediaUrl?: string;
      wikipediaExtract?: string;
      extraFrame?: BotEpisodeFrame;
    } = { crawledFrom };

    const epNum = opts.numberInSeries ?? opts.episodeId;

    const tasks: Promise<void>[] = [];

    // 1. AniList GraphQL for streamingEpisodes thumbnail + media ID
    tasks.push(
      (async () => {
        try {
          const query = `query ($id: Int) { Media(id: $id, type: ANIME) { id idMal coverImage { large } streamingEpisodes { title thumbnail url } } }`;
          const res = await this.#fetch("https://graphql.anilist.co", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              "User-Agent": "ShenronServer/1.4.5",
            },
            body: JSON.stringify({ query, variables: { id: meta.anilistId } }),
            signal: AbortSignal.timeout(4000),
          });
          if (!res.ok) return;
          const json = (await res.json()) as {
            data?: {
              Media?: {
                id?: number;
                idMal?: number;
                coverImage?: { large?: string };
                streamingEpisodes?: Array<{ title?: string; thumbnail?: string }>;
              };
            };
          };
          const media = json.data?.Media;
          if (!media) return;
          crawledFrom.push("anilist");
          out.anilistId = media.id;
          out.malId = media.idMal;
          const epPrefixRe = new RegExp(`(?:episode|épisode)\\s*0*${epNum}\\b`, "i");
          const matchedStream =
            media.streamingEpisodes?.find((se) => se.title && epPrefixRe.test(se.title)) ??
            media.streamingEpisodes?.[Math.max(0, epNum - 1)];
          const candidateImg = matchedStream?.thumbnail || media.coverImage?.large;
          if (isTrustedEnrichedImageUrl(candidateImg)) {
            out.image = candidateImg;
            out.extraFrame = {
              id: `anilist-ep-${epNum}`,
              url: candidateImg,
              mirrorUrl: null,
              timecodeSec: null,
              width: 1280,
              height: 720,
              caption: matchedStream?.title ?? `${opts.series} #${epNum}`,
              isNotable: false,
            };
          }
        } catch {
          // AniList unavailable
        }
      })(),
    );

    // 2. Jikan / MyAnimeList REST v4 episode detail
    if (epNum >= 1 && epNum <= 500) {
      tasks.push(
        (async () => {
          try {
            const res = await this.#fetch(`https://api.jikan.moe/v4/anime/${meta.malId}/episodes/${epNum}`, {
              signal: AbortSignal.timeout(4000),
              headers: { "User-Agent": "ShenronServer/1.4.5" },
            });
            if (!res.ok) return;
            const json = (await res.json()) as {
              data?: {
                mal_id?: number;
                title?: string;
                title_japanese?: string;
                title_romanji?: string;
                synopsis?: string;
                score?: number;
                filler?: boolean;
                recap?: boolean;
              };
            };
            const d = json.data;
            if (!d) return;
            crawledFrom.push("jikan");
            out.malId = out.malId ?? meta.malId;
            if (d.title_japanese?.trim()) out.titleJa = d.title_japanese.trim();
            if (d.title_romanji?.trim()) out.titleRomaji = d.title_romanji.trim();
            if (d.synopsis?.trim()) out.synopsis = d.synopsis.trim();
            if (typeof d.score === "number") out.score = d.score;
            if (typeof d.filler === "boolean") out.filler = d.filler;
            if (typeof d.recap === "boolean") out.recap = d.recap;
          } catch {
            // Jikan unavailable
          }
        })(),
      );
    }

    // 3. Wikipedia FR series summary for canonical French cultural context
    tasks.push(
      (async () => {
        try {
          const res = await this.#fetch(
            `https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(meta.wikiTitle)}`,
            {
              signal: AbortSignal.timeout(3500),
              headers: { "User-Agent": "ShenronServer/1.4.5 (+https://dragonballfr.com)" },
            },
          );
          if (!res.ok) return;
          const json = (await res.json()) as {
            extract?: string;
            content_urls?: { desktop?: { page?: string } };
          };
          if (json.extract?.trim()) {
            crawledFrom.push("wikipedia-fr");
            out.wikipediaExtract = json.extract.trim();
            out.wikipediaUrl = json.content_urls?.desktop?.page;
          }
        } catch {
          // Wikipedia unavailable
        }
      })(),
    );

    await Promise.allSettled(tasks);
    return out;
  }

  async #persistEpisodeEnrichment(
    episodeId: number,
    patch: {
      synopsis?: string;
      titleJa?: string;
      titleRomaji?: string;
      image?: string;
      crawledFrom: string[];
      extraFrame?: BotEpisodeFrame;
      externalPayload: Record<string, unknown>;
    },
  ): Promise<void> {
    await this.#store.runSql?.(async (sql) => {
      if (patch.titleJa || patch.titleRomaji || patch.synopsis || patch.image) {
        await sql`
          UPDATE bot.db_episodes
          SET
            title_ja = CASE WHEN coalesce(btrim(title_ja), '') = '' AND ${patch.titleJa ?? ""} <> '' THEN ${patch.titleJa ?? ""} ELSE title_ja END,
            title_romaji = CASE WHEN coalesce(btrim(title_romaji), '') = '' AND ${patch.titleRomaji ?? ""} <> '' THEN ${patch.titleRomaji ?? ""} ELSE title_romaji END,
            synopsis = CASE WHEN coalesce(btrim(synopsis), '') = '' AND ${patch.synopsis ?? ""} <> '' THEN ${patch.synopsis ?? ""} ELSE synopsis END,
            image = CASE WHEN coalesce(btrim(image), '') = '' AND ${patch.image ?? ""} <> '' THEN ${patch.image ?? ""} ELSE image END
          WHERE id = ${episodeId}
        `.catch(() => {});
      }

      if (patch.extraFrame) {
        const frameJson = JSON.stringify([
          {
            sourceId: patch.extraFrame.id,
            imagePath: patch.extraFrame.url,
            timecodeSec: patch.extraFrame.timecodeSec,
            width: patch.extraFrame.width,
            height: patch.extraFrame.height,
            caption: patch.extraFrame.caption,
            isNotable: false,
          },
        ]);
        await sql`
          UPDATE bot.db_episodes
          SET frames = ${frameJson}::jsonb
          WHERE id = ${episodeId}
            AND (frames IS NULL OR jsonb_typeof(frames) <> 'array' OR jsonb_array_length(frames) = 0)
        `.catch(() => {});
      }

      if (patch.crawledFrom.length > 0) {
        const rawJson = JSON.stringify(patch.externalPayload);
        const hash = sha256Hex(rawJson);
        await sql`
          INSERT INTO public.external_source_records (id, source, entity_type, entity_key, payload, content_sha256, fetched_at)
          VALUES (
            ${`ep-${episodeId}-realtime`},
            ${patch.crawledFrom.join("+")},
            ${"episode"},
            ${String(episodeId)},
            ${rawJson}::jsonb,
            ${hash},
            now()
          )
          ON CONFLICT (id) DO UPDATE SET
            source = EXCLUDED.source,
            payload = EXCLUDED.payload,
            content_sha256 = EXCLUDED.content_sha256,
            fetched_at = now()
        `.catch(() => {});

        await sql`
          INSERT INTO public.shenron_indexer_checkpoints (job, cursor, status, items_indexed, items_published, last_run_at, meta, updated_at)
          VALUES ('realtime-web-crawler', ${`episode:${episodeId}`}, 'ok', 1, 1, now(), ${rawJson}::jsonb, now())
          ON CONFLICT (job) DO UPDATE SET
            cursor = EXCLUDED.cursor,
            status = 'ok',
            items_indexed = public.shenron_indexer_checkpoints.items_indexed + 1,
            items_published = public.shenron_indexer_checkpoints.items_published + 1,
            last_run_at = now(),
            meta = EXCLUDED.meta,
            updated_at = now()
        `.catch(() => {});
      }
    });
  }

  /**
   * Retrieve real-time complementary data for a TV episode (frames, GIFs, external synopsis/titles).
   * Order: Redis -> PostgreSQL -> Live Web Crawl (singleflight-coalesced, persisted & SSE broadcast).
   */
  async enrichEpisode(
    slugOrId: string,
    opts: { force?: boolean } = {},
  ): Promise<EpisodeEnrichmentResult | null> {
    const token = slugOrId.trim();
    if (!token) return null;

    const redisKey = `shenron:enrich:episode:${token.toLowerCase()}`;
    if (!opts.force) {
      const cached = await this.#store.readCache?.(redisKey);
      if (cached) {
        try {
          const parsed = JSON.parse(cached) as EpisodeEnrichmentResult;
          return { ...parsed, source: "redis" };
        } catch {
          // Corrupted cache entry; refresh below
        }
      }
    }

    return this.#singleflight(`episode:${token.toLowerCase()}:${opts.force ? "1" : "0"}`, async () => {
      const [episode, gifCatalog] = await Promise.all([
        this.#store.getEpisode(token),
        this.#readGifCatalog(),
      ]);

      const episodeGifs = episode
        ? gifCatalog.filter((item) => item.episodeId === episode.id)
        : [];

      const timelineIndices: number[] = [];
      if (episode?.playable) {
        const totalSec = Math.max(600, episode.durationSec ?? 1440);
        const approxFps = 24;
        for (const frac of [0.1, 0.35, 0.65, 0.85]) {
          timelineIndices.push(Math.max(0, Math.round(totalSec * frac * approxFps)));
        }
      }

      if (!episode) {
        // Numeric or fallback missing from Postgres: try Jikan/AniList web search before returning 404
        const idNum = /^\d+$/.test(token) ? Number(token) : null;
        if (!idNum) return null;
        const crawled = await this.#crawlEpisodeWebMetadata({
          episodeId: idNum,
          series: "DBZ",
          numberInSeries: idNum,
          title: null,
        });
        if (crawled.crawledFrom.length === 0) return null;
        const fromCrawl: EpisodeEnrichmentResult = {
          ok: true,
          episodeId: idNum,
          canonicalSlug: `episode-${idNum}`,
          series: "DBZ",
          numberInSeries: idNum,
          title: `Épisode ${idNum}`,
          titleJa: crawled.titleJa ?? null,
          titleRomaji: crawled.titleRomaji ?? null,
          synopsis: crawled.synopsis ?? crawled.wikipediaExtract ?? null,
          image: crawled.image ?? null,
          airDate: null,
          durationSec: null,
          source: "web-crawl",
          crawledFrom: crawled.crawledFrom,
          enrichedFields: ["web_record"],
          frames: crawled.extraFrame ? [crawled.extraFrame] : [],
          gifs: [],
          timelineGifIndices: [],
          external: {
            anilistId: crawled.anilistId,
            malId: crawled.malId,
            score: crawled.score,
            filler: crawled.filler,
            recap: crawled.recap,
            wikipediaUrl: crawled.wikipediaUrl,
            wikipediaExtract: crawled.wikipediaExtract,
          },
          updatedAt: new Date().toISOString(),
        };
        await this.#store.writeCache?.(redisKey, JSON.stringify(fromCrawl), 300);
        this.emit({
          type: "enrichment",
          kind: "episode",
          id: idNum,
          source: "web-crawl",
          crawledFrom: crawled.crawledFrom,
          enrichedFields: fromCrawl.enrichedFields,
          frameCount: fromCrawl.frames.length,
          gifCount: 0,
          timestamp: fromCrawl.updatedAt,
        });
        return fromCrawl;
      }

      const needsEnrichment =
        opts.force ||
        !episode.synopsis ||
        !episode.titleJa ||
        !episode.image ||
        episode.frames.length === 0;

      const cooldownKey = `shenron:crawl:cooldown:episode:${episode.id}`;
      const inCooldown = !opts.force && Boolean(await this.#store.readCache?.(cooldownKey));

      let crawledFrom: string[] = [];
      const enrichedFields: string[] = [];
      const external: EpisodeEnrichmentResult["external"] = {};
      let resolvedSynopsis = episode.synopsis;
      let resolvedTitleJa = episode.titleJa;
      let resolvedTitleRomaji = episode.titleRomaji;
      let resolvedImage = episode.image;
      const frames = [...episode.frames];

      if (needsEnrichment && !inCooldown) {
        const crawled = await this.#crawlEpisodeWebMetadata({
          episodeId: episode.id,
          series: episode.series,
          numberInSeries: episode.numberInSeries,
          title: episode.title,
        });
        crawledFrom = crawled.crawledFrom;
        external.anilistId = crawled.anilistId;
        external.malId = crawled.malId;
        external.score = crawled.score;
        external.filler = crawled.filler;
        external.recap = crawled.recap;
        external.wikipediaUrl = crawled.wikipediaUrl;
        external.wikipediaExtract = crawled.wikipediaExtract;

        if (!resolvedSynopsis && crawled.synopsis) {
          resolvedSynopsis = crawled.synopsis;
          enrichedFields.push("synopsis");
        }
        if (!resolvedTitleJa && crawled.titleJa) {
          resolvedTitleJa = crawled.titleJa;
          enrichedFields.push("titleJa");
        }
        if (!resolvedTitleRomaji && crawled.titleRomaji) {
          resolvedTitleRomaji = crawled.titleRomaji;
          enrichedFields.push("titleRomaji");
        }
        if (!resolvedImage && crawled.image) {
          resolvedImage = crawled.image;
          enrichedFields.push("image");
        }
        if (frames.length === 0 && crawled.extraFrame) {
          frames.push(crawled.extraFrame);
          enrichedFields.push("frames");
        }

        if (crawledFrom.length > 0) {
          await this.#persistEpisodeEnrichment(episode.id, {
            synopsis: enrichedFields.includes("synopsis") ? (resolvedSynopsis ?? undefined) : undefined,
            titleJa: enrichedFields.includes("titleJa") ? (resolvedTitleJa ?? undefined) : undefined,
            titleRomaji: enrichedFields.includes("titleRomaji")
              ? (resolvedTitleRomaji ?? undefined)
              : undefined,
            image: enrichedFields.includes("image") ? (resolvedImage ?? undefined) : undefined,
            extraFrame: enrichedFields.includes("frames") ? crawled.extraFrame : undefined,
            crawledFrom,
            externalPayload: { ...crawled, extraFrame: undefined },
          });
        }
        await this.#store.writeCache?.(cooldownKey, "1", 180);
      }

      if (episodeGifs.length > 0) enrichedFields.push("gifs");
      if (timelineIndices.length > 0) enrichedFields.push("timeline");

      const source: CrawlDataSource = crawledFrom.length > 0 ? "web-crawl" : "postgres";
      const result: EpisodeEnrichmentResult = {
        ok: true,
        episodeId: episode.id,
        canonicalSlug: episode.canonicalSlug,
        series: episode.series,
        numberInSeries: episode.numberInSeries,
        title: episode.title,
        titleJa: resolvedTitleJa,
        titleRomaji: resolvedTitleRomaji,
        synopsis: resolvedSynopsis,
        image: resolvedImage,
        airDate: episode.airDate,
        durationSec: episode.durationSec,
        source,
        crawledFrom,
        enrichedFields,
        frames,
        gifs: episodeGifs,
        timelineGifIndices: timelineIndices,
        external,
        updatedAt: new Date().toISOString(),
      };

      await this.#store.writeCache?.(redisKey, JSON.stringify(result), source === "web-crawl" ? 900 : 180);
      this.emit({
        type: "enrichment",
        kind: "episode",
        id: episode.id,
        source,
        crawledFrom,
        enrichedFields,
        frameCount: frames.length,
        gifCount: episodeGifs.length,
        timestamp: result.updatedAt,
      });

      return result;
    });
  }

  /** Crawl Steam Store + Current Players API when fr1 CDN or Redis lacks live metadata. */
  async crawlSteamApp(appId: number): Promise<{
    appId: number;
    onlinePlayers: number | null;
    name: string | null;
    headerImage: string | null;
    shortDescription: string | null;
    source: CrawlDataSource;
  }> {
    const cacheKey = `shenron:games:steam:${appId}`;
    const cached = await this.#store.readCache?.(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as {
          appId: number;
          onlinePlayers: number | null;
          name: string | null;
          headerImage: string | null;
          shortDescription: string | null;
        };
        return { ...parsed, source: "redis" };
      } catch {
        // refresh
      }
    }

    return this.#singleflight(`steam:${appId}`, async () => {
      const origin = normalizeGamesCdnOrigin(this.#env);
      let onlinePlayers: number | null = null;
      let name: string | null = null;
      let headerImage: string | null = null;
      let shortDescription: string | null = null;
      let source: CrawlDataSource = "fallback";

      // 1. Try fr1 CDN proxy first
      try {
        const frRes = await this.#fetch(`${origin}/steam/app/${appId}`, {
          signal: AbortSignal.timeout(3000),
        });
        if (frRes.ok) {
          const data = (await frRes.json()) as {
            onlinePlayers?: number;
            playerCount?: number;
            name?: string;
            headerImage?: string;
            header_image?: string;
            shortDescription?: string;
            short_description?: string;
          };
          onlinePlayers =
            typeof data.onlinePlayers === "number"
              ? data.onlinePlayers
              : typeof data.playerCount === "number"
                ? data.playerCount
                : null;
          name = data.name ?? null;
          headerImage = data.headerImage ?? data.header_image ?? null;
          shortDescription = data.shortDescription ?? data.short_description ?? null;
          source = "postgres";
        }
      } catch {
        // Fall through to live Steam web crawl
      }

      // 2. If missing and web crawl is enabled, query official Steam public APIs directly
      if (!this.#webCrawlDisabled() && (!name || onlinePlayers === null)) {
        const [playersRes, storeRes] = await Promise.allSettled([
          this.#fetch(
            `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appId}`,
            { signal: AbortSignal.timeout(3500) },
          ),
          name
            ? Promise.resolve(null)
            : this.#fetch(
                `https://store.steampowered.com/api/appdetails?appids=${appId}&l=french`,
                { signal: AbortSignal.timeout(4000) },
              ),
        ]);

        if (playersRes.status === "fulfilled" && playersRes.value?.ok) {
          const pj = (await playersRes.value.json().catch(() => null)) as {
            response?: { player_count?: number };
          } | null;
          if (typeof pj?.response?.player_count === "number") {
            onlinePlayers = pj.response.player_count;
            source = "web-crawl";
          }
        }
        if (storeRes.status === "fulfilled" && storeRes.value?.ok) {
          const sj = (await storeRes.value.json().catch(() => null)) as Record<
            string,
            {
              success?: boolean;
              data?: { name?: string; header_image?: string; short_description?: string };
            }
          > | null;
          const entry = sj?.[String(appId)];
          if (entry?.success && entry.data) {
            name = entry.data.name ?? name;
            headerImage = entry.data.header_image ?? headerImage;
            shortDescription = entry.data.short_description ?? shortDescription;
            source = "web-crawl";
          }
        }
      }

      const out = { appId, onlinePlayers, name, headerImage, shortDescription };
      await this.#store.writeCache?.(cacheKey, JSON.stringify(out), source === "web-crawl" ? 300 : 60);

      if (source === "web-crawl" && name) {
        const json = JSON.stringify(out);
        await this.#store.runSql?.((sql) =>
          sql`
            INSERT INTO public.external_source_records (id, source, entity_type, entity_key, payload, content_sha256, fetched_at)
            VALUES (${`steam-${appId}`}, 'steam-api', 'game', ${String(appId)}, ${json}::jsonb, ${sha256Hex(json)}, now())
            ON CONFLICT (id) DO UPDATE SET
              payload = EXCLUDED.payload,
              content_sha256 = EXCLUDED.content_sha256,
              fetched_at = now()
          `.catch(() => {}),
        );
      }

      return { ...out, source };
    });
  }

  /**
   * Real-time Games Hub & Player VFS + CDN + WebAssembly Preload Manifest.
   * Resolves WASM artifacts, `fr1` XFS VFS manifest, Postgres `games_cdn_catalog`, and live Steam counts.
   */
  async getGamesPreload(opts: { slug?: string; includeSteam?: boolean } = {}): Promise<GamesPreloadResult> {
    const filterSlug = opts.slug?.trim().toLowerCase() || "";
    const cacheKey = `shenron:games:preload:${filterSlug || "all"}:${opts.includeSteam ? "1" : "0"}`;
    const cached = await this.#store.readCache?.(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as GamesPreloadResult;
        return { ...parsed, source: "redis" };
      } catch {
        // refresh
      }
    }

    return this.#singleflight(cacheKey, async () => {
      const origin = normalizeGamesCdnOrigin(this.#env);
      const cdnBase = (this.#env.SHENRON_CDN_URL?.trim() || "https://cdn.dragonballfr.com").replace(/\/+$/, "");
      const wasmModules = scanWasmModulesFromDiskOrManifest(
        this.#env.NODE_ENV === "production" ? cdnBase : "",
      );

      let source: CrawlDataSource = "fallback";
      let cdnGames: GameCdnPreloadEntry[] = [];

      // 1. Live fr1 XFS CDN manifest (with Redis cached copy)
      try {
        const res = await this.#fetch(`${origin}/manifest.json`, {
          signal: AbortSignal.timeout(3500),
        });
        if (res.ok) {
          const raw = (await res.json()) as {
            games?: Array<{
              slug: string;
              appId?: number;
              title?: string;
              engineFormat?: string;
              virtualRoot?: string;
              installed?: boolean;
              files?: number;
              totalBytes?: number;
            }>;
          };
          source = "postgres";
          cdnGames = (raw.games ?? []).map((g) => ({
            slug: g.slug,
            appId: g.appId ?? null,
            title: g.title ?? g.slug,
            engineFormat: g.engineFormat ?? null,
            virtualRoot: g.virtualRoot ?? null,
            installed: Boolean(g.installed),
            files: Number(g.files ?? 0),
            totalBytes: Number(g.totalBytes ?? 0),
            manifestUrl: `/api/v1/games/cdn/${encodeURIComponent(g.slug)}/manifest`,
            onlinePlayers: null,
            headerImage: null,
            shortDescription: null,
            source: "postgres",
          }));
        }
      } catch {
        // Fallback to Postgres games_cdn_catalog below
      }

      // 2. Fallback / supplement from Postgres `public.games_cdn_catalog`
      if (cdnGames.length === 0) {
        const rows = await this.#store.runSql?.((sql) =>
          sql`
            SELECT slug, title, steam_app_id, engine_format, file_count, total_bytes
            FROM public.games_cdn_catalog
            ORDER BY id ASC
            LIMIT 40
          `.catch(() => []),
        );
        if (Array.isArray(rows) && rows.length > 0) {
          source = "postgres";
          cdnGames = (rows as Record<string, unknown>[]).map((r) => {
            const slug = String(r.slug);
            return {
              slug,
              appId: r.steam_app_id != null ? Number(r.steam_app_id) : null,
              title: String(r.title ?? slug),
              engineFormat: (r.engine_format as string | null) ?? null,
              virtualRoot: null,
              installed: Number(r.file_count ?? 0) > 0,
              files: Number(r.file_count ?? 0),
              totalBytes: Number(r.total_bytes ?? 0),
              manifestUrl: `/api/v1/games/cdn/${encodeURIComponent(slug)}/manifest`,
              onlinePlayers: null,
              headerImage: null,
              shortDescription: null,
              source: "postgres",
            };
          });
        }
      }

      // 3. Fallback known Dragon Ball Steam titles -> live web crawl when DB & fr1 CDN are unavailable
      if (cdnGames.length === 0) {
        cdnGames = KNOWN_DRAGON_BALL_STEAM_APPS.map((g) => ({
          slug: g.slug,
          appId: g.appId,
          title: g.title,
          engineFormat: null,
          virtualRoot: null,
          installed: false,
          files: 0,
          totalBytes: 0,
          manifestUrl: `/api/v1/games/cdn/${encodeURIComponent(g.slug)}/manifest`,
          onlinePlayers: null,
          headerImage: null,
          shortDescription: null,
          source: "fallback",
        }));
      }

      if (filterSlug) {
        cdnGames = cdnGames.filter((g) => g.slug.toLowerCase() === filterSlug);
      }

      // Enrich Steam live players & Store artwork when requested or when entries lack artwork
      if (opts.includeSteam !== false && !this.#webCrawlDisabled()) {
        const targets = cdnGames.filter((g) => g.appId && g.appId > 0).slice(0, 6);
        await Promise.allSettled(
          targets.map(async (entry) => {
            const steam = await this.crawlSteamApp(entry.appId!);
            entry.onlinePlayers = steam.onlinePlayers;
            entry.headerImage = steam.headerImage;
            entry.shortDescription = steam.shortDescription;
            if (steam.source === "web-crawl") {
              entry.source = "web-crawl";
              source = "web-crawl";
            }
          }),
        );
      }

      const result: GamesPreloadResult = {
        ok: true,
        source,
        wasmModules,
        cdnGames,
        vfs: {
          gamesCatalogCount: cdnGames.length,
          manifestUrl: "/api/v1/games/cdn/manifest",
          cdnOrigin: origin,
        },
        updatedAt: new Date().toISOString(),
      };

      await this.#store.writeCache?.(cacheKey, JSON.stringify(result), 60);
      this.emit({
        type: "preload_ready",
        kind: "game",
        source,
        timestamp: result.updatedAt,
      });

      return result;
    });
  }
}
