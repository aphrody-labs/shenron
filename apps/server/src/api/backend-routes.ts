// SPDX-License-Identifier: Apache-2.0
/**
 * Consolidated Backend API mounted natively in `Bun.serve({ routes })` (Bun 1.4.5 radix router):
 *   - `GET /api/v1/health`
 *   - `GET /api/openapi.json`
 *   - `GET /api/v1/frames/live` (normalized `Bun.color` aura + optional `Bun.S3Client` presign)
 *   - `GET /api/v1/episodes` & `GET /api/v1/episodes/:slugOrId` (native `req.params.slugOrId`)
 *   - `GET /api/v1/movies`, `/api/v1/sagas`, `/api/v1/games`, `/api/v1/characters`,
 *     `/api/v1/timeline`, `/api/v1/search`
 *   - `GET /api/v1/csrf` (native `Bun.CSRF.generate`)
 *   - `GET|POST /api/v1/theme` (native `req.cookies` `Bun.CookieMap` persistence)
 *   - `ALL /api/internal/bot/*` (constant-time Bearer via `Bun.CryptoHasher`, native `:guildId`)
 *
 * All responses carry `X-Request-Id: Bun.randomUUIDv7()` and native `Bun.zstdCompressSync` /
 * `Bun.gzipSync` negotiation when payload >= 1024 bytes.
 */
import type { BunRequest } from "bun";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { problemJson } from "@aphrody/shenron-api/http";
import { buildOpenApiDocument } from "@aphrody/shenron-api/server";

import { VERSION } from "../version";
import {
  compressedResponse,
  generateCsrfToken,
  parseThemeValue,
  readThemeCookie,
  requestId,
  seriesAuraColor,
  THEME_COOKIE_MAX_AGE,
  THEME_COOKIE_NAME,
  verifyBearerToken,
} from "./bun-http";
import { type BackendDataStore, resolveSeriesMeta } from "./data-store";
import { proxyGamesCdnRequest } from "./games-cdn-routes";
import { type CrawlEvent, RealtimeEnrichmentEngine } from "./realtime-crawler";
import { createS3CdnClient } from "./s3-cdn";
import {
  isAllowedUpstreamUrl,
  proxyFirstHealthyStream,
  proxyUpstreamMedia,
  type ResolvedMediaStream,
  signProxyToken,
  verifyProxyToken,
} from "./stream-proxy";

export { verifyBearerToken } from "./bun-http";

export type BackendRouteHandler = (request: Request, url: URL) => Promise<Response | null>;

export interface BackendRoutesOptions {
  store: BackendDataStore;
  env?: Readonly<Record<string, string | undefined>>;
  crawler?: RealtimeEnrichmentEngine;
}

const PUBLIC_CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Accept-Language, X-CSRF-Token",
  "Access-Control-Max-Age": "600",
};

const SWR_PUBLIC_CACHE = "public, max-age=30, s-maxage=60, stale-while-revalidate=180";
const SWR_OPENAPI_CACHE = "public, max-age=60, s-maxage=120, stale-while-revalidate=300";

function jsonCompressed(
  request: Request,
  payload: unknown,
  headers: Record<string, string> = {},
  status = 200,
): Response {
  return compressedResponse(request, JSON.stringify(payload), {
    status,
    contentType: "application/json; charset=utf-8",
    headers: {
      ...PUBLIC_CORS,
      ...headers,
    },
  });
}

function problemWithId(
  status: number,
  title: string,
  options: Parameters<typeof problemJson>[2] = {},
): Response {
  const headers = new Headers(options.headers);
  if (!headers.has("X-Request-Id")) headers.set("X-Request-Id", requestId());
  return problemJson(status, title, { ...options, headers });
}

function intParam(url: URL, name: string): number | undefined {
  const raw = url.searchParams.get(name);
  if (raw === null || raw.trim() === "") return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function optionsPreflight(): Response {
  return new Response(null, {
    status: 204,
    headers: { ...PUBLIC_CORS, "X-Request-Id": requestId() },
  });
}

/** Build the live OpenAPI 3.1 document merging `@aphrody/shenron-api` and consolidated backend routes. */
export function buildConsolidatedOpenApiDocument(): Record<string, unknown> {
  const base = buildOpenApiDocument();
  const basePaths = (base.paths ?? {}) as Record<string, unknown>;
  const baseComponents = (base.components ?? {}) as Record<string, unknown>;
  const baseSchemas = (baseComponents.schemas ?? {}) as Record<string, unknown>;

  const problemRef = {
    "application/problem+json": {
      schema: { $ref: "#/components/schemas/ProblemDetails" },
    },
  };

  const v1Paths: Record<string, unknown> = {
    "/api/v1/health": {
      get: {
        operationId: "v1Health",
        tags: ["health"],
        summary: "Service and PostgreSQL health status (zero secrets)",
        responses: {
          200: {
            description: "OK",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/manga/volumes": {
      get: {
        operationId: "v1ListMangaVolumes",
        tags: ["manga"],
        summary:
          "List Dragon Ball manga volumes (all 329 Tankobon, Kanzenban, DBS, Soshuhen, SD, Arale, SDBH)",
        parameters: [
          { name: "series", in: "query", required: false, schema: { type: "string" } },
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", default: 50, maximum: 500 },
          },
          { name: "offset", in: "query", required: false, schema: { type: "integer", default: 0 } },
        ],
        responses: {
          200: {
            description: "Manga volume catalog",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/manga/chapters": {
      get: {
        operationId: "v1ListMangaChapters",
        tags: ["manga"],
        summary: "List Dragon Ball manga chapters with page counts and volume mapping",
        parameters: [
          { name: "series", in: "query", required: false, schema: { type: "string" } },
          { name: "volumeId", in: "query", required: false, schema: { type: "integer" } },
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", default: 100, maximum: 500 },
          },
          { name: "offset", in: "query", required: false, schema: { type: "integer", default: 0 } },
        ],
        responses: {
          200: {
            description: "Manga chapter catalog",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/manga/pages": {
      get: {
        operationId: "v1ListMangaPages",
        tags: ["manga"],
        summary:
          "Fetch page-by-page CDN image URLs (and optional OCR text) for a manga volume, chapter, or series",
        parameters: [
          { name: "volumeId", in: "query", required: false, schema: { type: "integer" } },
          { name: "chapterId", in: "query", required: false, schema: { type: "integer" } },
          { name: "series", in: "query", required: false, schema: { type: "string" } },
          {
            name: "includeOcr",
            in: "query",
            required: false,
            schema: { type: "boolean", default: false },
          },
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", default: 250, maximum: 1000 },
          },
          { name: "offset", in: "query", required: false, schema: { type: "integer", default: 0 } },
        ],
        responses: {
          200: {
            description: "Page-by-page manga spread payload",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/databooks": {
      get: {
        operationId: "v1ListDatabooks",
        tags: ["databooks"],
        summary:
          "List Dragon Ball databooks, guidebooks, artbooks, and interviews with optional page-by-page assets",
        parameters: [
          { name: "id", in: "query", required: false, schema: { type: "integer" } },
          { name: "kind", in: "query", required: false, schema: { type: "string" } },
          { name: "category", in: "query", required: false, schema: { type: "string" } },
          { name: "q", in: "query", required: false, schema: { type: "string" } },
          {
            name: "includePages",
            in: "query",
            required: false,
            schema: { type: "boolean", default: false },
          },
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", default: 50, maximum: 500 },
          },
          { name: "offset", in: "query", required: false, schema: { type: "integer", default: 0 } },
        ],
        responses: {
          200: {
            description: "Databooks catalog",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/media/card": {
      get: {
        operationId: "v1MediaCard",
        tags: ["media"],
        summary:
          "On-the-fly SVG or JSON frame/poster/cover media manifest for any episode, movie, game or manga volume",
        parameters: [
          {
            name: "kind",
            in: "query",
            required: true,
            schema: { type: "string", enum: ["episode", "movie", "game", "manga"] },
          },
          { name: "id", in: "query", required: true, schema: { type: "string" } },
          {
            name: "format",
            in: "query",
            required: false,
            schema: { type: "string", enum: ["svg", "json"], default: "svg" },
          },
        ],
        responses: {
          200: { description: "On-the-fly SVG card or JSON frame manifest" },
          400: { description: "Invalid parameters", content: problemRef },
          404: { description: "Item not found", content: problemRef },
        },
      },
    },
    "/api/v1/admin/status": {
      get: {
        operationId: "v1AdminStatus",
        tags: ["admin"],
        summary: "Authenticated admin telemetry (DB, Redis, indexer counts, runtime version)",
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: "Admin telemetry",
            content: { "application/json": { schema: { type: "object" } } },
          },
          401: { description: "Unauthorized", content: problemRef },
        },
      },
    },
    "/api/openapi.json": {
      get: {
        operationId: "openapiSpec",
        tags: ["meta"],
        summary:
          "Live OpenAPI 3.1 specification for all v1, live frames, and bot-internal endpoints",
        responses: {
          200: {
            description: "OpenAPI 3.1 document",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/csrf": {
      get: {
        operationId: "v1CsrfToken",
        tags: ["security"],
        summary: "Generate a signed CSRF token via native Bun.CSRF",
        responses: {
          200: {
            description: "CSRF token",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/theme": {
      get: {
        operationId: "v1GetTheme",
        tags: ["ui"],
        summary: "Read current shenron_theme cookie (neutral | goku | beerus)",
        responses: {
          200: {
            description: "Active theme",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
      post: {
        operationId: "v1SetTheme",
        tags: ["ui"],
        summary: "Persist shenron_theme cookie (neutral | goku | beerus) via Bun.CookieMap",
        responses: {
          200: {
            description: "Theme updated",
            content: { "application/json": { schema: { type: "object" } } },
          },
          400: { description: "Invalid theme value", content: problemRef },
        },
      },
    },
    "/api/v1/frames/live": {
      get: {
        operationId: "liveFrames",
        tags: ["frames"],
        summary: "Real-time CDN frame reel extractor with normalized Bun.color aura metadata",
        parameters: [
          { name: "series", in: "query", required: false, schema: { type: "string" } },
          {
            name: "kind",
            in: "query",
            required: false,
            schema: { type: "string", enum: ["all", "episode", "movie", "manga", "game"] },
          },
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 60, default: 24 },
          },
        ],
        responses: {
          200: {
            description: "Live verified CDN frames",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/tv/enrichment/{slugOrId}": {
      get: {
        operationId: "v1TvEnrichment",
        tags: ["tv", "crawler"],
        summary:
          "Real-time Redis -> PostgreSQL -> Web-Crawled episode enrichment (frames, GIFs, JA titles, synopsis)",
        parameters: [
          { name: "slugOrId", in: "path", required: true, schema: { type: "string" } },
          { name: "force", in: "query", required: false, schema: { type: "boolean" } },
        ],
        responses: {
          200: { description: "Enriched episode complementary media payload" },
          404: { description: "Episode not found", content: problemRef },
        },
      },
    },
    "/api/v1/games/preload": {
      get: {
        operationId: "v1GamesPreload",
        tags: ["games", "vfs", "crawler"],
        summary: "Real-time VFS, CDN & WebAssembly preload manifest + live Steam player counts",
        parameters: [{ name: "slug", in: "query", required: false, schema: { type: "string" } }],
        responses: {
          200: { description: "Preloadable WASM, VFS and CDN game manifest" },
        },
      },
    },
    "/api/v1/crawl/enrich": {
      post: {
        operationId: "v1CrawlEnrich",
        tags: ["crawler"],
        summary: "Trigger on-demand Redis -> Postgres -> Web crawl enrichment for episode or game",
        responses: {
          200: { description: "Enrichment completed" },
          400: { description: "Invalid crawl target", content: problemRef },
          404: { description: "Target not found", content: problemRef },
        },
      },
    },
    "/api/v1/crawl/stream": {
      get: {
        operationId: "v1CrawlStream",
        tags: ["crawler"],
        summary:
          "Real-time Server-Sent Events stream of live enrichments and PostgreSQL NOTIFY invalidations",
        responses: {
          200: { description: "text/event-stream live updates" },
        },
      },
    },
    "/api/v1/episodes": {
      get: {
        operationId: "listEpisodes",
        tags: ["episodes"],
        summary: "Paginated episodes catalog with series and text filters",
        parameters: [
          { name: "series", in: "query", required: false, schema: { type: "string" } },
          { name: "q", in: "query", required: false, schema: { type: "string" } },
          { name: "limit", in: "query", required: false, schema: { type: "integer", default: 50 } },
          { name: "offset", in: "query", required: false, schema: { type: "integer", default: 0 } },
        ],
        responses: {
          200: {
            description: "Episode list",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/episodes/{slugOrId}": {
      get: {
        operationId: "getEpisode",
        tags: ["episodes"],
        summary:
          "Episode detail by canonical <id>-<slug>, numeric ID, or slug, with stills, failover sources, and timeline frames",
        parameters: [{ name: "slugOrId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: {
            description: "Episode detail",
            content: { "application/json": { schema: { type: "object" } } },
          },
          404: { description: "Episode not found", content: problemRef },
        },
      },
    },
    "/api/v1/series": {
      get: {
        operationId: "listSeries",
        tags: ["series"],
        summary:
          "Canonical Dragon Ball anime series catalog with slugs, episode counts, and playable counts",
        responses: {
          200: {
            description: "Series list",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/series/{slugOrCode}": {
      get: {
        operationId: "getSeries",
        tags: ["series"],
        summary: "Series metadata and paginated episodes by canonical slug or code",
        parameters: [
          { name: "slugOrCode", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: {
            description: "Series detail",
            content: { "application/json": { schema: { type: "object" } } },
          },
          404: { description: "Series not found", content: problemRef },
        },
      },
    },
    "/api/v1/episodes/{slugOrId}/neighbors": {
      get: {
        operationId: "getEpisodeNeighbors",
        tags: ["episodes"],
        summary: "Previous and next episodes in the same series",
        parameters: [{ name: "slugOrId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: {
            description: "Episode neighbors",
            content: { "application/json": { schema: { type: "object" } } },
          },
          404: { description: "Episode not found", content: problemRef },
        },
      },
    },
    "/api/v1/movies": {
      get: {
        operationId: "listMovies",
        tags: ["catalog"],
        summary: "Dragon Ball movies catalog",
        responses: {
          200: {
            description: "Movies list",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/movies/{slugOrId}": {
      get: {
        operationId: "getMovie",
        tags: ["catalog"],
        summary: "Movie detail with playable sources, subtitles, and trailer",
        parameters: [{ name: "slugOrId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: {
            description: "Movie detail",
            content: { "application/json": { schema: { type: "object" } } },
          },
          404: { description: "Movie not found", content: problemRef },
        },
      },
    },
    "/api/v1/sagas": {
      get: {
        operationId: "listSagas",
        tags: ["catalog"],
        summary: "Dragon Ball sagas catalog",
        responses: {
          200: {
            description: "Sagas list",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/sagas/{slugOrId}": {
      get: {
        operationId: "getSaga",
        tags: ["catalog"],
        summary: "Saga detail with episode range and episodes list",
        parameters: [{ name: "slugOrId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: {
            description: "Saga detail",
            content: { "application/json": { schema: { type: "object" } } },
          },
          404: { description: "Saga not found", content: problemRef },
        },
      },
    },
    "/api/v1/games": {
      get: {
        operationId: "listGames",
        tags: ["catalog"],
        summary: "Dragon Ball video games catalog",
        responses: {
          200: {
            description: "Games list",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/games/{slugOrId}": {
      get: {
        operationId: "getGame",
        tags: ["catalog"],
        summary: "Video game detail by slug or ID",
        parameters: [{ name: "slugOrId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: {
            description: "Game detail",
            content: { "application/json": { schema: { type: "object" } } },
          },
          404: { description: "Game not found", content: problemRef },
        },
      },
    },
    "/api/v1/characters": {
      get: {
        operationId: "listCharacters",
        tags: ["catalog"],
        summary: "Dragon Ball characters catalog",
        responses: {
          200: {
            description: "Characters list",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/characters/{slugOrId}": {
      get: {
        operationId: "getCharacter",
        tags: ["catalog"],
        summary: "Character detail by slug or ID",
        parameters: [{ name: "slugOrId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: {
            description: "Character detail",
            content: { "application/json": { schema: { type: "object" } } },
          },
          404: { description: "Character not found", content: problemRef },
        },
      },
    },
    "/api/v1/stream/episode/{slugOrId}": {
      get: {
        operationId: "streamEpisode",
        tags: ["stream"],
        summary: "Signed HLS playlist or direct MP4 stream for an episode",
        parameters: [
          { name: "slugOrId", in: "path", required: true, schema: { type: "string" } },
          { name: "lang", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          200: { description: "HLS playlist or media stream" },
          404: { description: "Stream not found", content: problemRef },
        },
      },
    },
    "/api/v1/stream/movie/{slugOrId}": {
      get: {
        operationId: "streamMovie",
        tags: ["stream"],
        summary: "Signed HLS playlist or direct MP4 stream for a movie",
        parameters: [
          { name: "slugOrId", in: "path", required: true, schema: { type: "string" } },
          { name: "lang", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          200: { description: "HLS playlist or media stream" },
          404: { description: "Stream not found", content: problemRef },
        },
      },
    },
    "/api/v1/timeline": {
      get: {
        operationId: "listTimeline",
        tags: ["catalog"],
        summary: "Dragon Ball diegetic Age chronology",
        responses: {
          200: {
            description: "Timeline events",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/search": {
      get: {
        operationId: "v1Search",
        tags: ["search"],
        summary:
          "Cross-entity search across episodes, movies, sagas, games, characters, and timeline",
        parameters: [
          { name: "q", in: "query", required: true, schema: { type: "string" } },
          { name: "category", in: "query", required: false, schema: { type: "string" } },
          { name: "limit", in: "query", required: false, schema: { type: "integer", default: 20 } },
        ],
        responses: {
          200: {
            description: "Search results",
            content: { "application/json": { schema: { type: "object" } } },
          },
          400: { description: "Missing query parameter q", content: problemRef },
        },
      },
    },
    "/api/v1/sources": {
      get: {
        operationId: "v1Sources",
        tags: ["sources"],
        summary:
          "Canonical Dragon Ball source registry (bot.db_sources) and live CDN/stream/frame coverage",
        responses: {
          200: {
            description: "Sources and coverage",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/v1/corpus/search": {
      get: {
        operationId: "v1CorpusSearch",
        tags: ["search"],
        summary:
          "RAG & canon corpus search across canon_references, external_source_records, databooks, and wiki",
        parameters: [
          { name: "q", in: "query", required: true, schema: { type: "string" } },
          { name: "kind", in: "query", required: false, schema: { type: "string" } },
          { name: "limit", in: "query", required: false, schema: { type: "integer", default: 12 } },
        ],
        responses: {
          200: {
            description: "Corpus search hits",
            content: { "application/json": { schema: { type: "object" } } },
          },
          400: { description: "Missing query parameter q", content: problemRef },
        },
      },
    },
    "/api/v1/ratings/{targetType}/{targetId}": {
      get: {
        operationId: "v1GetRatings",
        tags: ["social"],
        summary: "Community rating summary (site_ratings) for an episode, movie, game, or arc",
        parameters: [
          {
            name: "targetType",
            in: "path",
            required: true,
            schema: { type: "string", enum: ["episode", "movie", "game", "arc"] },
          },
          { name: "targetId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: { 200: { description: "Rating summary" } },
      },
      post: {
        operationId: "v1UpsertRating",
        tags: ["social"],
        summary: "Create or update a 1..5 star rating in site_ratings",
        parameters: [
          {
            name: "targetType",
            in: "path",
            required: true,
            schema: { type: "string", enum: ["episode", "movie", "game", "arc"] },
          },
          { name: "targetId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: { description: "Updated rating summary" },
          400: { description: "Invalid score", content: problemRef },
        },
      },
    },
    "/api/v1/comments/{targetKind}/{targetId}": {
      get: {
        operationId: "v1ListComments",
        tags: ["social"],
        summary: "Community discussion thread (ContentComment + ContentReaction)",
        parameters: [
          {
            name: "targetKind",
            in: "path",
            required: true,
            schema: { type: "string", enum: ["post", "wiki", "databook", "tierlist", "comment"] },
          },
          { name: "targetId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: { 200: { description: "Comments list" } },
      },
      post: {
        operationId: "v1CreateComment",
        tags: ["social"],
        summary: "Post a comment in ContentComment",
        parameters: [
          {
            name: "targetKind",
            in: "path",
            required: true,
            schema: { type: "string", enum: ["post", "wiki", "databook", "tierlist", "comment"] },
          },
          { name: "targetId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          201: { description: "Created comment" },
          400: { description: "Invalid body", content: problemRef },
        },
      },
    },
    "/api/internal/bot/health": {
      get: {
        operationId: "botInternalHealth",
        tags: ["bot-internal"],
        security: [{ bearer: [] }],
        responses: {
          200: { description: "OK" },
          401: { description: "Unauthorized", content: problemRef },
        },
      },
    },
    "/api/internal/bot/episodes": {
      get: {
        operationId: "botInternalEpisodes",
        tags: ["bot-internal"],
        security: [{ bearer: [] }],
        responses: {
          200: { description: "Episodes for bot commands" },
          401: { description: "Unauthorized", content: problemRef },
        },
      },
    },
    "/api/internal/bot/stats": {
      get: {
        operationId: "botInternalStats",
        tags: ["bot-internal"],
        security: [{ bearer: [] }],
        responses: {
          200: { description: "Aggregate catalog and bot statistics" },
          401: { description: "Unauthorized", content: problemRef },
        },
      },
    },
    "/api/internal/bot/settings/{guildId}": {
      get: {
        operationId: "botInternalGetSettings",
        tags: ["bot-internal"],
        security: [{ bearer: [] }],
        parameters: [{ name: "guildId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Guild settings" },
          401: { description: "Unauthorized", content: problemRef },
        },
      },
      put: {
        operationId: "botInternalPutSettings",
        tags: ["bot-internal"],
        security: [{ bearer: [] }],
        parameters: [{ name: "guildId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Updated guild settings" },
          401: { description: "Unauthorized", content: problemRef },
        },
      },
    },
    "/api/internal/bot/search": {
      get: {
        operationId: "botInternalSearch",
        tags: ["bot-internal"],
        security: [{ bearer: [] }],
        responses: {
          200: { description: "Search results for Discord bot" },
          401: { description: "Unauthorized", content: problemRef },
        },
      },
    },
    "/api/internal/bot/rpc": {
      post: {
        operationId: "botInternalRpc",
        tags: ["bot-internal"],
        security: [{ bearer: [] }],
        responses: {
          200: { description: "RPC result" },
          400: { description: "Invalid RPC payload or action", content: problemRef },
          401: { description: "Unauthorized", content: problemRef },
        },
      },
    },
  };

  return {
    ...base,
    openapi: "3.1.0",
    info: {
      title: "Shenron Backend API",
      version: VERSION,
      description:
        "Consolidated Bun 1.4.5 Backend API for dragonballfr.com (web SSR, desktop, mobile, and Discord bot client).",
    },
    paths: {
      ...basePaths,
      ...v1Paths,
    },
    components: {
      ...baseComponents,
      schemas: {
        ...baseSchemas,
        ProblemDetails: {
          type: "object",
          required: ["type", "title", "status"],
          properties: {
            type: { type: "string", format: "uri-reference" },
            title: { type: "string" },
            status: { type: "integer" },
            detail: { type: "string" },
            instance: { type: "string" },
            code: { type: "string" },
          },
        },
      },
    },
  };
}

/** Create the native `Bun.serve({ routes })` radix route table for all backend API endpoints. */
export function createBackendRouteTable(options: BackendRoutesOptions) {
  const { store } = options;
  const env = options.env ?? process.env;
  const s3Cdn = createS3CdnClient(env);
  const crawler = options.crawler ?? new RealtimeEnrichmentEngine({ store, env });
  let cachedOpenApiJson: string | null = null;

  function authorizeBot(request: Request, pathname: string): Response | null {
    const expectedToken = env.SHENRON_BOT_API_TOKEN?.trim() ?? "";
    if (!expectedToken) {
      return problemWithId(503, "Bot API unavailable", {
        code: "bot_api_unconfigured",
        detail: "SHENRON_BOT_API_TOKEN is not configured on this server.",
        instance: pathname,
      });
    }
    if (!verifyBearerToken(request.headers.get("authorization"), expectedToken)) {
      return problemWithId(401, "Unauthorized", {
        code: "invalid_bot_token",
        detail: "A valid Bearer token is required for /api/internal/bot/* endpoints.",
        instance: pathname,
        headers: { "WWW-Authenticate": 'Bearer realm="shenron-bot"' },
      });
    }
    return null;
  }

  const handleHealth = async (req: Request): Promise<Response> => {
    const [database, cache] = await Promise.all([
      store.checkDb(),
      store.checkCache ? store.checkCache() : Promise.resolve(store.cacheStatus()),
    ]);
    const status = database.configured && !database.connected ? "degraded" : "ok";
    return jsonCompressed(
      req,
      {
        ok: true,
        status,
        service: "shenron-server",
        version: VERSION,
        runtime: "bun",
        bunVersion: Bun.version,
        database,
        cache,
        timestamp: new Date().toISOString(),
      },
      { "Cache-Control": "no-store" },
    );
  };

  const handleOpenApi = (req: Request): Response => {
    cachedOpenApiJson ??= JSON.stringify(buildConsolidatedOpenApiDocument());
    return compressedResponse(req, cachedOpenApiJson, {
      status: 200,
      contentType: "application/json; charset=utf-8",
      headers: {
        "Cache-Control": SWR_OPENAPI_CACHE,
        ...PUBLIC_CORS,
      },
    });
  };

  const handleLiveFrames = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const series = url.searchParams.get("series")?.trim() || undefined;
    const rawKind =
      url.searchParams.get("kind")?.trim() || url.searchParams.get("pillar")?.trim() || undefined;
    const kindAliases: Record<string, string> = {
      anime: "episode",
      episodes: "episode",
      tv: "episode",
      films: "movie",
      movies: "movie",
      games: "game",
      jeux: "game",
      manga: "manga",
      wiki: "all",
    };
    const kind = rawKind
      ? (kindAliases[rawKind.toLowerCase()] ?? rawKind.toLowerCase())
      : undefined;
    const limit = intParam(url, "limit");
    const rawFrames = await store.liveFrames({ series, kind, limit });
    const frames = rawFrames.map((frame) => {
      const aura = seriesAuraColor(frame.series);
      let presignedUrl: string | undefined;
      if (s3Cdn) {
        try {
          const key = new URL(frame.url).pathname.replace(/^\/+/, "");
          if (key) presignedUrl = s3Cdn.presign(key, { expiresIn: 300 });
        } catch {
          // Non-URL key skipped cleanly
        }
      }
      return {
        ...frame,
        aura,
        ...(presignedUrl ? { presignedUrl } : {}),
      };
    });
    return jsonCompressed(
      req,
      {
        frames,
        total: frames.length,
        series: series ?? null,
        generatedAt: new Date().toISOString(),
      },
      { "Cache-Control": SWR_PUBLIC_CACHE },
    );
  };

  const handleEpisodesList = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const result = await store.listEpisodes({
      series: url.searchParams.get("series") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      limit: intParam(url, "limit"),
      offset: intParam(url, "offset"),
    });
    return jsonCompressed(req, result, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleEpisodeDetail = async (
    req: BunRequest<"/api/v1/episodes/:slugOrId">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    let slugOrId: string;
    try {
      slugOrId = decodeURIComponent(req.params.slugOrId);
    } catch {
      return problemWithId(400, "Invalid episode identifier", {
        code: "invalid_episode_id",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const episode = await store.getEpisode(slugOrId);
    if (!episode) {
      return problemWithId(404, "Episode not found", {
        code: "episode_not_found",
        detail: `No visible episode matches "${slugOrId}".`,
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    return jsonCompressed(req, episode, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleMovies = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const data = await store.listMovies({
      series: url.searchParams.get("series") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      limit: intParam(url, "limit"),
      offset: intParam(url, "offset"),
    });
    return jsonCompressed(req, data, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleSagas = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const data = await store.listSagas({
      series: url.searchParams.get("series") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      limit: intParam(url, "limit"),
      offset: intParam(url, "offset"),
    });
    return jsonCompressed(req, data, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleGames = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const data = await store.listGames({
      q: url.searchParams.get("q") ?? undefined,
      limit: intParam(url, "limit"),
      offset: intParam(url, "offset"),
    });
    return jsonCompressed(req, data, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleCharacters = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const data = await store.listCharacters({
      q: url.searchParams.get("q") ?? undefined,
      race: url.searchParams.get("race") ?? undefined,
      limit: intParam(url, "limit"),
      offset: intParam(url, "offset"),
    });
    return jsonCompressed(req, data, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleTimeline = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const canonRaw = url.searchParams.get("canon");
    const canon = canonRaw === "true" ? true : canonRaw === "false" ? false : undefined;
    const data = await store.listTimeline({
      era: url.searchParams.get("era") ?? undefined,
      canon,
      limit: intParam(url, "limit"),
      offset: intParam(url, "offset"),
    });
    return jsonCompressed(req, data, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleSearch = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    if (!q) {
      return problemWithId(400, "Missing search query", {
        code: "missing_query",
        detail: "Query parameter 'q' is required.",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const data = await store.search({
      q,
      category: url.searchParams.get("category") ?? undefined,
      limit: intParam(url, "limit"),
    });
    return jsonCompressed(req, data, {
      "Cache-Control": "public, max-age=15, stale-while-revalidate=60",
    });
  };

  const handleCsrf = (req: Request): Response => {
    const token = generateCsrfToken(env);
    return jsonCompressed(
      req,
      {
        token,
        headerName: "x-csrf-token",
      },
      { "Cache-Control": "no-store" },
    );
  };

  const handleGetTheme = (req: BunRequest<"/api/v1/theme">): Response => {
    const theme = parseThemeValue(req.cookies.get(THEME_COOKIE_NAME)) ?? readThemeCookie(req);
    return jsonCompressed(req, { theme }, { "Cache-Control": "private, no-store" });
  };

  const handleSeriesList = async (req: Request): Promise<Response> => {
    const items = await store.listSeries();
    return jsonCompressed(
      req,
      { items, total: items.length },
      { "Cache-Control": SWR_PUBLIC_CACHE },
    );
  };

  const handleSeriesDetail = async (
    req: BunRequest<"/api/v1/series/:slugOrCode">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const raw = decodeURIComponent(req.params.slugOrCode);
    const meta = resolveSeriesMeta(raw);
    if (!meta) {
      return problemWithId(404, "Series not found", {
        code: "series_not_found",
        detail: `Unknown series "${raw}".`,
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const [allSeries, episodes] = await Promise.all([
      store.listSeries(),
      store.listEpisodes({
        series: meta.code,
        q: url.searchParams.get("q") ?? undefined,
        limit: intParam(url, "limit") ?? 200,
        offset: intParam(url, "offset") ?? 0,
      }),
    ]);
    const summary = allSeries.find((s) => s.code === meta.code) ?? {
      ...meta,
      episodeCount: episodes.total,
      playableCount: episodes.items.filter((e) => e.playable).length,
      heroImage: episodes.items[0]?.image ?? null,
      firstEpisodeSlug: episodes.items[0]?.canonicalSlug ?? null,
    };
    return jsonCompressed(
      req,
      { series: summary, episodes },
      { "Cache-Control": SWR_PUBLIC_CACHE },
    );
  };

  const handleEpisodeNeighbors = async (
    req: BunRequest<"/api/v1/episodes/:slugOrId/neighbors">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const slugOrId = decodeURIComponent(req.params.slugOrId);
    const ep = await store.getEpisode(slugOrId);
    if (!ep) {
      return problemWithId(404, "Episode not found", {
        code: "episode_not_found",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const neighbors = await store.getEpisodeNeighbors(ep);
    return jsonCompressed(req, neighbors, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleMovieDetail = async (
    req: BunRequest<"/api/v1/movies/:slugOrId">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const movie = await store.getMovie(decodeURIComponent(req.params.slugOrId));
    if (!movie) {
      return problemWithId(404, "Movie not found", {
        code: "movie_not_found",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    return jsonCompressed(req, movie, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleSagaDetail = async (
    req: BunRequest<"/api/v1/sagas/:slugOrId">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const saga = await store.getSaga(decodeURIComponent(req.params.slugOrId));
    if (!saga) {
      return problemWithId(404, "Saga not found", {
        code: "saga_not_found",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    return jsonCompressed(req, saga, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleGameDetail = async (
    req: BunRequest<"/api/v1/games/:slugOrId">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const game = await store.getGame(decodeURIComponent(req.params.slugOrId));
    if (!game) {
      return problemWithId(404, "Game not found", {
        code: "game_not_found",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    return jsonCompressed(req, game, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleCharacterDetail = async (
    req: BunRequest<"/api/v1/characters/:slugOrId">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const character = await store.getCharacter(decodeURIComponent(req.params.slugOrId));
    if (!character) {
      return problemWithId(404, "Character not found", {
        code: "character_not_found",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    return jsonCompressed(req, character, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleStreamResolve = async (
    req: Request,
    kind: "episode" | "movie",
    rawSlugOrId: string,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const lang = url.searchParams.get("lang") ?? undefined;
    const baseCandidates = await store.resolveStreamCandidates(
      kind,
      decodeURIComponent(rawSlugOrId),
      lang,
    );
    if (baseCandidates.length === 0) {
      return problemWithId(404, "Media stream not found", {
        code: "stream_not_found",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const candidates: ResolvedMediaStream[] = [...baseCandidates];
    if (s3Cdn) {
      for (const c of baseCandidates) {
        try {
          const parsed = new URL(c.url);
          if (parsed.hostname === "cdn.dragonballfr.com") {
            const key = parsed.pathname.replace(/^\/+/, "");
            if (key) {
              candidates.push({
                ...c,
                url: s3Cdn.presign(key, { expiresIn: 300 }),
                provider: `${c.provider}-r2-presigned`,
              });
            }
          }
        } catch {
          // ignore non-URL candidate
        }
      }
    }
    return proxyFirstHealthyStream(req, candidates, "/api/v1/stream/proxy", env);
  };

  const handleSources = async (req: Request): Promise<Response> => {
    const data = await store.listSources();
    return jsonCompressed(req, data, { "Cache-Control": SWR_PUBLIC_CACHE });
  };

  const handleCorpusSearch = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    if (!q) {
      return problemWithId(400, "Missing search query", {
        code: "missing_query",
        detail: "Query parameter 'q' is required.",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const data = await store.corpusSearch({
      q,
      kind: url.searchParams.get("kind") ?? undefined,
      limit: intParam(url, "limit"),
    });
    return jsonCompressed(req, data, {
      "Cache-Control": "public, max-age=15, stale-while-revalidate=60",
    });
  };

  const VALID_RATING_TYPES = new Set(["episode", "movie", "game", "arc"]);
  const VALID_COMMENT_KINDS = new Set(["post", "wiki", "databook", "tierlist", "comment"]);

  const viewerActorId = (req: Request): string => {
    const headerUser = req.headers.get("x-shenron-user-id")?.trim();
    if (headerUser) return headerUser;
    const cookie = req.headers.get("cookie") ?? "";
    const m = /(?:^|;\s*)shenron_anon=([a-zA-Z0-9_-]{6,64})/.exec(cookie);
    return m?.[1] ? `anon:${m[1]}` : "anon:guest";
  };

  const handleGetRatings = async (
    req: BunRequest<"/api/v1/ratings/:targetType/:targetId">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const targetType = decodeURIComponent(req.params.targetType);
    const targetId = decodeURIComponent(req.params.targetId);
    if (!VALID_RATING_TYPES.has(targetType)) {
      return problemWithId(400, "Invalid rating targetType", {
        code: "invalid_target_type",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const summary = await store.getRatings(
      targetType as "episode" | "movie" | "game" | "arc",
      targetId,
      viewerActorId(req),
    );
    return jsonCompressed(req, summary, { "Cache-Control": "no-store" });
  };

  const handlePostRatings = async (
    req: BunRequest<"/api/v1/ratings/:targetType/:targetId">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const targetType = decodeURIComponent(req.params.targetType);
    const targetId = decodeURIComponent(req.params.targetId);
    if (!VALID_RATING_TYPES.has(targetType)) {
      return problemWithId(400, "Invalid rating targetType", {
        code: "invalid_target_type",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return problemWithId(400, "Invalid JSON body", {
        code: "invalid_json",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const rec = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const score = Number(rec.score);
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      return problemWithId(400, "Invalid rating score", {
        code: "invalid_score",
        detail: "Score must be an integer between 1 and 5.",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const userId =
      typeof rec.userId === "string" && rec.userId.trim() ? rec.userId.trim() : viewerActorId(req);
    const comment = typeof rec.comment === "string" ? rec.comment : null;
    const summary = await store.upsertRating({
      targetType: targetType as "episode" | "movie" | "game" | "arc",
      targetId,
      userId,
      score,
      comment,
    });
    return jsonCompressed(req, summary, { "Cache-Control": "no-store" });
  };

  const handleGetComments = async (
    req: BunRequest<"/api/v1/comments/:targetKind/:targetId">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const targetKind = decodeURIComponent(req.params.targetKind);
    const targetId = decodeURIComponent(req.params.targetId);
    if (!VALID_COMMENT_KINDS.has(targetKind)) {
      return problemWithId(400, "Invalid comment targetKind", {
        code: "invalid_target_kind",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const items = await store.listComments(
      targetKind as "post" | "wiki" | "databook" | "tierlist" | "comment",
      targetId,
      viewerActorId(req),
    );
    return jsonCompressed(req, { items, total: items.length }, { "Cache-Control": "no-store" });
  };

  const handlePostComments = async (
    req: BunRequest<"/api/v1/comments/:targetKind/:targetId">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const targetKind = decodeURIComponent(req.params.targetKind);
    const targetId = decodeURIComponent(req.params.targetId);
    if (!VALID_COMMENT_KINDS.has(targetKind)) {
      return problemWithId(400, "Invalid comment targetKind", {
        code: "invalid_target_kind",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return problemWithId(400, "Invalid JSON body", {
        code: "invalid_json",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const rec = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const textBody = typeof rec.body === "string" ? rec.body.trim() : "";
    if (!textBody) {
      return problemWithId(400, "Missing comment body", {
        code: "missing_comment_body",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const authorName =
      typeof rec.authorName === "string" && rec.authorName.trim()
        ? rec.authorName.trim()
        : "Visiteur Dragon Ball FR";
    const created = await store.createComment({
      targetKind: targetKind as "post" | "wiki" | "databook" | "tierlist" | "comment",
      targetId,
      authorId: typeof rec.authorId === "string" ? rec.authorId : null,
      authorName,
      body: textBody,
      parentId: typeof rec.parentId === "string" ? rec.parentId : null,
    });
    return jsonCompressed(req, created, { "Cache-Control": "no-store" }, 201);
  };

  const handleReactComment = async (
    req: BunRequest<"/api/v1/comments/:commentId/react">,
  ): Promise<Response> => {
    const commentId = decodeURIComponent(req.params.commentId);
    const result = await store.toggleCommentReaction({
      commentId,
      userId: viewerActorId(req),
    });
    return jsonCompressed(req, result, { "Cache-Control": "no-store" });
  };

  const handleStreamProxy = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const token = url.searchParams.get("t")?.trim() ?? "";
    const verified = token ? verifyProxyToken(token, env) : null;
    if (!verified) {
      return problemWithId(403, "Invalid or expired stream token", {
        code: "invalid_stream_token",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    return proxyUpstreamMedia(req, verified.u, verified.h, "/api/v1/stream/proxy", env);
  };

  const handleMediaProxy = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const token = url.searchParams.get("t")?.trim() ?? "";
    const verified = token ? verifyProxyToken(token, env) : null;
    if (!verified) {
      return problemWithId(403, "Invalid or expired media proxy token", {
        code: "invalid_media_token",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    return proxyUpstreamMedia(req, verified.u, verified.h, "/api/v1/media/proxy", env, {
      cacheControl: "public, max-age=86400, stale-while-revalidate=604800",
    });
  };

  const handleDirectStreamResolve = async (req: Request): Promise<Response> => {
    const url = new URL(req.url);
    const targetUrl = url.searchParams.get("url")?.trim() ?? "";
    if (!targetUrl || !isAllowedUpstreamUrl(targetUrl)) {
      return problemWithId(400, "Invalid or disallowed target URL", {
        code: "invalid_resolve_url",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const pythonUrl = env.SHENRON_PYTHON_BACKEND_URL?.trim();
    if (!pythonUrl) {
      return jsonCompressed(
        req,
        {
          ok: true,
          url: targetUrl,
          proxyUrl: `/api/v1/stream/proxy?t=${encodeURIComponent(signProxyToken(targetUrl, {}, env))}`,
          stream_type: targetUrl.toLowerCase().includes(".m3u8") ? "hls" : "mp4",
          provider: "direct",
        },
        { "Cache-Control": "no-store" },
      );
    }
    try {
      const pyRes = await fetch(`${pythonUrl.replace(/\/+$/, "")}/api/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: targetUrl, verify: true }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!pyRes.ok) {
        return problemWithId(502, "Python yt-dlp resolver returned error", {
          code: "python_resolver_failed",
          instance: url.pathname,
          headers: PUBLIC_CORS,
        });
      }
      const data = (await pyRes.json()) as {
        ok?: boolean;
        url?: string;
        stream_type?: string;
        headers?: Record<string, string>;
        provider?: string;
        error?: string;
      };
      const proxyUrl =
        data.ok && data.url && data.stream_type !== "embed"
          ? `/api/v1/stream/proxy?t=${encodeURIComponent(signProxyToken(data.url, data.headers ?? {}, env))}`
          : data.url;
      return jsonCompressed(req, { ...data, proxyUrl }, { "Cache-Control": "no-store" });
    } catch (error) {
      return problemWithId(502, "Python resolver unreachable", {
        code: "python_resolver_unreachable",
        detail: error instanceof Error ? error.message : String(error),
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
  };

  const handleIndexerStatus = async (req: Request): Promise<Response> => {
    const status = await store.indexerStatus();
    return jsonCompressed(req, status, { "Cache-Control": "no-store" });
  };

  let cachedHlsJsPath: string | null | undefined;
  const handleVendorHls = async (): Promise<Response> => {
    if (cachedHlsJsPath === undefined) {
      const candidates = [
        resolve(import.meta.dir, "../../../../node_modules/hls.js/dist/hls.min.js"),
        resolve(process.cwd(), "node_modules/hls.js/dist/hls.min.js"),
        resolve(import.meta.dir, "../../../site/public/vendor/hls.min.js"),
        "/opt/shenron/current/public/vendor/hls.min.js",
      ];
      cachedHlsJsPath = candidates.find((p) => existsSync(p)) ?? null;
    }
    if (cachedHlsJsPath) {
      return new Response(Bun.file(cachedHlsJsPath), {
        status: 200,
        headers: {
          ...PUBLIC_CORS,
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }
    // Fallback redirect to CDN-hosted hls.js if running as single standalone binary without node_modules
    return Response.redirect("https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js", 302);
  };

  const handlePostTheme = async (req: BunRequest<"/api/v1/theme">): Promise<Response> => {
    const url = new URL(req.url);
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return problemWithId(400, "Invalid JSON body", {
        code: "invalid_json",
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const candidate =
      body && typeof body === "object" && "theme" in body
        ? (body as { theme: unknown }).theme
        : null;
    const theme = parseThemeValue(candidate);
    if (!theme) {
      return problemWithId(400, "Invalid theme", {
        code: "invalid_theme",
        detail: 'Theme must be one of "neutral", "goku", or "beerus".',
        instance: url.pathname,
        headers: PUBLIC_CORS,
      });
    }
    const hostHeader = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "")
      .split(":")[0]
      ?.toLowerCase();
    const sharedDomain =
      hostHeader === "dragonballfr.com" || hostHeader?.endsWith(".dragonballfr.com")
        ? ".dragonballfr.com"
        : undefined;
    req.cookies.set(THEME_COOKIE_NAME, theme, {
      sameSite: "lax",
      path: "/",
      maxAge: THEME_COOKIE_MAX_AGE,
      ...(sharedDomain ? { domain: sharedDomain } : {}),
    });
    return jsonCompressed(req, { ok: true, theme }, { "Cache-Control": "private, no-store" });
  };

  const handleBotUpdateSettings = async (
    req: BunRequest<"/api/internal/bot/settings/:guildId">,
  ): Promise<Response> => {
    const url = new URL(req.url);
    const denied = authorizeBot(req, url.pathname);
    if (denied) return denied;
    const guildId = decodeURIComponent(req.params.guildId).trim();
    if (!guildId || guildId.includes("/")) {
      return problemWithId(400, "Invalid guildId", {
        code: "invalid_guild_id",
        instance: url.pathname,
      });
    }
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return problemWithId(400, "Invalid JSON body", {
        code: "invalid_json",
        instance: url.pathname,
      });
    }
    const rawSettings =
      body && typeof body === "object" && "settings" in body
        ? (body as { settings: unknown }).settings
        : body;
    if (!rawSettings || typeof rawSettings !== "object" || Array.isArray(rawSettings)) {
      return problemWithId(400, "Invalid settings payload", {
        code: "invalid_settings",
        detail: "Expected an object mapping setting keys to string or null values.",
        instance: url.pathname,
      });
    }
    const patch: Record<string, string | null> = {};
    for (const [k, v] of Object.entries(rawSettings as Record<string, unknown>)) {
      if (v === null) patch[k] = null;
      else if (typeof v === "string") patch[k] = v;
      else if (typeof v === "number" || typeof v === "boolean") patch[k] = String(v);
    }
    const updated = await store.updateGuildSettings(guildId, patch);
    return jsonCompressed(req, updated, { "Cache-Control": "no-store" });
  };

  return {
    "/api/v1/health": {
      GET: handleHealth,
      HEAD: handleHealth,
      OPTIONS: optionsPreflight,
    },
    "/api/openapi.json": {
      GET: handleOpenApi,
      HEAD: handleOpenApi,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/csrf": {
      GET: handleCsrf,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/theme": {
      GET: handleGetTheme,
      POST: handlePostTheme,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/frames/live": {
      GET: handleLiveFrames,
      HEAD: handleLiveFrames,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/tv/enrichment/:slugOrId": {
      OPTIONS: () => optionsPreflight(),
      GET: async (req: BunRequest<"/api/v1/tv/enrichment/:slugOrId">) => {
        const url = new URL(req.url);
        let slugOrId: string;
        try {
          slugOrId = decodeURIComponent(req.params.slugOrId);
        } catch {
          return problemWithId(400, "Invalid episode identifier", {
            code: "invalid_episode_id",
            instance: url.pathname,
          });
        }
        const force =
          url.searchParams.get("force") === "1" || url.searchParams.get("force") === "true";
        const enriched = await crawler.enrichEpisode(slugOrId, { force });
        if (!enriched) {
          return problemWithId(404, "Episode not found", {
            code: "episode_not_found",
            instance: url.pathname,
            headers: PUBLIC_CORS,
          });
        }
        return jsonCompressed(req, enriched, {
          "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=300",
          "X-Shenron-Source": enriched.source,
        });
      },
    },
    "/api/v1/games/preload": {
      OPTIONS: () => optionsPreflight(),
      GET: async (req: Request) => {
        const url = new URL(req.url);
        const slug = url.searchParams.get("slug")?.trim() || undefined;
        const includeSteam = url.searchParams.get("steam") !== "0";
        const manifest = await crawler.getGamesPreload({ slug, includeSteam });
        return jsonCompressed(req, manifest, {
          "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=180",
          "X-Shenron-Source": manifest.source,
        });
      },
    },
    "/api/v1/crawl/enrich": {
      OPTIONS: () => optionsPreflight(),
      POST: async (req: Request) => {
        const url = new URL(req.url);
        let body: unknown;
        try {
          body = await req.json();
        } catch {
          return problemWithId(400, "Invalid JSON body", {
            code: "invalid_json",
            instance: url.pathname,
          });
        }
        const raw = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
        const kind = typeof raw.kind === "string" ? raw.kind.trim().toLowerCase() : "";
        const id = raw.id != null ? String(raw.id).trim() : "";
        const force = raw.force === true;
        if (kind === "episode" && id) {
          const result = await crawler.enrichEpisode(id, { force });
          if (!result) {
            return problemWithId(404, "Episode not found", {
              code: "not_found",
              instance: url.pathname,
            });
          }
          return jsonCompressed(req, result, {
            "Cache-Control": "no-store",
            "X-Shenron-Source": result.source,
          });
        }
        if (kind === "game") {
          const result = await crawler.getGamesPreload({
            slug: id || undefined,
            includeSteam: true,
          });
          return jsonCompressed(req, result, {
            "Cache-Control": "no-store",
            "X-Shenron-Source": result.source,
          });
        }
        return problemWithId(400, "Unsupported crawl target", {
          code: "invalid_crawl_target",
          detail: "Provide kind='episode'|'game' and non-empty id.",
          instance: url.pathname,
        });
      },
    },
    "/api/v1/crawl/stream": {
      OPTIONS: () => optionsPreflight(),
      GET: (req: Request) => {
        const url = new URL(req.url);
        const kind = url.searchParams.get("kind")?.trim().toLowerCase();
        const id = url.searchParams.get("id")?.trim();
        const encoder = new TextEncoder();
        let cleanup: (() => void) | null = null;

        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            const sendEvent = (event: CrawlEvent) => {
              try {
                controller.enqueue(
                  encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`),
                );
              } catch {
                cleanup?.();
              }
            };

            const unsub = crawler.subscribe(sendEvent);
            const pingTimer = setInterval(() => {
              sendEvent({ type: "heartbeat", timestamp: new Date().toISOString() });
            }, 20_000);

            cleanup = () => {
              clearInterval(pingTimer);
              unsub();
              req.signal.removeEventListener("abort", onAbort);
            };
            const onAbort = () => {
              cleanup?.();
              try {
                controller.close();
              } catch {
                // already closed
              }
            };
            req.signal.addEventListener("abort", onAbort, { once: true });

            if (kind === "episode" && id) {
              void crawler.enrichEpisode(id).then((res) => {
                if (res) {
                  sendEvent({
                    type: "enrichment",
                    kind: "episode",
                    id: res.episodeId,
                    source: res.source,
                    crawledFrom: res.crawledFrom,
                    enrichedFields: res.enrichedFields,
                    frameCount: res.frames.length,
                    gifCount: res.gifs.length,
                    timestamp: res.updatedAt,
                  });
                }
              });
            } else if (kind === "game") {
              void crawler.getGamesPreload({ slug: id || undefined }).then((res) => {
                sendEvent({
                  type: "preload_ready",
                  kind: "game",
                  source: res.source,
                  timestamp: res.updatedAt,
                });
              });
            } else {
              sendEvent({ type: "heartbeat", kind: "system", timestamp: new Date().toISOString() });
            }
          },
          cancel() {
            cleanup?.();
          },
        });

        return new Response(stream, {
          status: 200,
          headers: {
            ...PUBLIC_CORS,
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "X-Accel-Buffering": "no",
          },
        });
      },
    },
    "/vendor/hls.min.js": {
      GET: handleVendorHls,
      HEAD: handleVendorHls,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/series": {
      GET: handleSeriesList,
      HEAD: handleSeriesList,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/series/:slugOrCode": {
      GET: handleSeriesDetail,
      HEAD: handleSeriesDetail,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/episodes": {
      GET: handleEpisodesList,
      HEAD: handleEpisodesList,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/episodes/:slugOrId/neighbors": {
      GET: handleEpisodeNeighbors,
      HEAD: handleEpisodeNeighbors,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/episodes/:slugOrId": {
      GET: handleEpisodeDetail,
      HEAD: handleEpisodeDetail,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/movies": {
      GET: handleMovies,
      HEAD: handleMovies,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/movies/:slugOrId": {
      GET: handleMovieDetail,
      HEAD: handleMovieDetail,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/sagas": {
      GET: handleSagas,
      HEAD: handleSagas,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/sagas/:slugOrId": {
      GET: handleSagaDetail,
      HEAD: handleSagaDetail,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/games": {
      GET: handleGames,
      HEAD: handleGames,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/games/cdn/manifest": {
      GET: async (req: Request) =>
        (await proxyGamesCdnRequest(req, new URL(req.url), env, { store, crawler })) ??
        problemWithId(404, "Games CDN manifest not found"),
      OPTIONS: optionsPreflight,
    },
    "/api/v1/games/cdn/*": {
      GET: async (req: Request) =>
        (await proxyGamesCdnRequest(req, new URL(req.url), env, { store, crawler })) ??
        problemWithId(404, "Game CDN asset not found"),
      HEAD: async (req: Request) =>
        (await proxyGamesCdnRequest(req, new URL(req.url), env, { store, crawler })) ??
        problemWithId(404, "Game CDN asset not found"),
      OPTIONS: optionsPreflight,
    },
    "/api/v1/games/steam/:appId": {
      GET: async (req: Request) =>
        (await proxyGamesCdnRequest(req, new URL(req.url), env, { store, crawler })) ??
        problemWithId(404, "Steam app not found"),
      OPTIONS: optionsPreflight,
    },
    "/api/v1/games/:slugOrId": {
      GET: handleGameDetail,
      HEAD: handleGameDetail,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/characters": {
      GET: handleCharacters,
      HEAD: handleCharacters,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/characters/:slugOrId": {
      GET: handleCharacterDetail,
      HEAD: handleCharacterDetail,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/stream/episode/:slugOrId": {
      GET: (req: BunRequest<"/api/v1/stream/episode/:slugOrId">) =>
        handleStreamResolve(req, "episode", req.params.slugOrId),
      HEAD: (req: BunRequest<"/api/v1/stream/episode/:slugOrId">) =>
        handleStreamResolve(req, "episode", req.params.slugOrId),
      OPTIONS: optionsPreflight,
    },
    "/api/v1/stream/movie/:slugOrId": {
      GET: (req: BunRequest<"/api/v1/stream/movie/:slugOrId">) =>
        handleStreamResolve(req, "movie", req.params.slugOrId),
      HEAD: (req: BunRequest<"/api/v1/stream/movie/:slugOrId">) =>
        handleStreamResolve(req, "movie", req.params.slugOrId),
      OPTIONS: optionsPreflight,
    },
    "/api/v1/stream/proxy": {
      GET: handleStreamProxy,
      HEAD: handleStreamProxy,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/stream/resolve": {
      GET: handleDirectStreamResolve,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/media/proxy": {
      GET: handleMediaProxy,
      HEAD: handleMediaProxy,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/indexer/status": {
      GET: handleIndexerStatus,
      HEAD: handleIndexerStatus,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/timeline": {
      GET: handleTimeline,
      HEAD: handleTimeline,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/search": {
      GET: handleSearch,
      HEAD: handleSearch,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/sources": {
      GET: handleSources,
      HEAD: handleSources,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/corpus/search": {
      GET: handleCorpusSearch,
      HEAD: handleCorpusSearch,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/ratings/:targetType/:targetId": {
      GET: handleGetRatings,
      POST: handlePostRatings,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/comments/:targetKind/:targetId": {
      GET: handleGetComments,
      POST: handlePostComments,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/comments/:commentId/react": {
      POST: handleReactComment,
      OPTIONS: optionsPreflight,
    },
    "/api/internal/bot/health": {
      GET: async (req: Request) => {
        const denied = authorizeBot(req, "/api/internal/bot/health");
        if (denied) return denied;
        const database = await store.checkDb();
        return jsonCompressed(
          req,
          {
            ok: true,
            status: database.configured && !database.connected ? "degraded" : "ok",
            service: "shenron-server",
            version: VERSION,
            database,
            timestamp: new Date().toISOString(),
          },
          { "Cache-Control": "no-store" },
        );
      },
    },
    "/api/internal/bot/episodes": {
      GET: async (req: Request) => {
        const url = new URL(req.url);
        const denied = authorizeBot(req, url.pathname);
        if (denied) return denied;
        const data = await store.listEpisodes({
          series: url.searchParams.get("series") ?? undefined,
          q: url.searchParams.get("q") ?? undefined,
          limit: intParam(url, "limit"),
          offset: intParam(url, "offset"),
        });
        return jsonCompressed(req, data, { "Cache-Control": "no-store" });
      },
    },
    "/api/internal/bot/stats": {
      GET: async (req: Request) => {
        const denied = authorizeBot(req, "/api/internal/bot/stats");
        if (denied) return denied;
        const stats = await store.botStats();
        return jsonCompressed(req, stats, { "Cache-Control": "no-store" });
      },
    },
    "/api/internal/bot/search": {
      GET: async (req: Request) => {
        const url = new URL(req.url);
        const denied = authorizeBot(req, url.pathname);
        if (denied) return denied;
        const q = url.searchParams.get("q")?.trim() ?? "";
        const data = await store.search({
          q,
          category: url.searchParams.get("category") ?? undefined,
          limit: intParam(url, "limit"),
        });
        return jsonCompressed(req, data, { "Cache-Control": "no-store" });
      },
    },
    "/api/internal/bot/settings/:guildId": {
      GET: async (req: BunRequest<"/api/internal/bot/settings/:guildId">) => {
        const url = new URL(req.url);
        const denied = authorizeBot(req, url.pathname);
        if (denied) return denied;
        const guildId = decodeURIComponent(req.params.guildId).trim();
        if (!guildId || guildId.includes("/")) {
          return problemWithId(400, "Invalid guildId", {
            code: "invalid_guild_id",
            instance: url.pathname,
          });
        }
        const settings = await store.getGuildSettings(guildId);
        return jsonCompressed(req, settings, { "Cache-Control": "no-store" });
      },
      PUT: handleBotUpdateSettings,
      PATCH: handleBotUpdateSettings,
      POST: handleBotUpdateSettings,
    },
    "/api/internal/bot/rpc": {
      POST: async (req: Request) => {
        const url = new URL(req.url);
        const denied = authorizeBot(req, url.pathname);
        if (denied) return denied;
        let body: unknown;
        try {
          body = await req.json();
        } catch {
          return problemWithId(400, "Invalid JSON body", {
            code: "invalid_json",
            instance: url.pathname,
          });
        }
        const rawAction =
          body && typeof body === "object"
            ? ((body as { action?: unknown; method?: unknown }).action ??
              (body as { action?: unknown; method?: unknown }).method)
            : "";
        const action = typeof rawAction === "string" ? rawAction.trim() : "";
        const params =
          body &&
          typeof body === "object" &&
          "params" in body &&
          (body as { params: unknown }).params &&
          typeof (body as { params: unknown }).params === "object"
            ? (body as { params: Record<string, unknown> }).params
            : {};
        if (!action) {
          return problemWithId(400, "Missing RPC action", {
            code: "missing_rpc_action",
            instance: url.pathname,
          });
        }
        try {
          const result = await store.botRpc(action, params);
          return jsonCompressed(
            req,
            { ok: true, action, method: action, result },
            { "Cache-Control": "no-store" },
          );
        } catch (error) {
          return problemWithId(400, "RPC execution failed", {
            code: "rpc_failed",
            detail: error instanceof Error ? error.message : String(error),
            instance: url.pathname,
          });
        }
      },
    },
    "/api/v1/manga/volumes": {
      OPTIONS: () => optionsPreflight(),
      GET: async (req: Request) => {
        const url = new URL(req.url);
        const series = url.searchParams.get("series")?.trim() || undefined;
        const limit = intParam(url, "limit");
        const offset = intParam(url, "offset");
        const data = await store.listMangaVolumes({ series, limit, offset });
        return jsonCompressed(req, data, { "Cache-Control": SWR_PUBLIC_CACHE });
      },
    },
    "/api/v1/manga/chapters": {
      OPTIONS: () => optionsPreflight(),
      GET: async (req: Request) => {
        const url = new URL(req.url);
        const series = url.searchParams.get("series")?.trim() || undefined;
        const volumeId = intParam(url, "volumeId");
        const limit = intParam(url, "limit");
        const offset = intParam(url, "offset");
        const data = await store.listMangaChapters({ series, volumeId, limit, offset });
        return jsonCompressed(req, data, { "Cache-Control": SWR_PUBLIC_CACHE });
      },
    },
    "/api/v1/manga/pages": {
      OPTIONS: () => optionsPreflight(),
      GET: async (req: Request) => {
        const url = new URL(req.url);
        const series = url.searchParams.get("series")?.trim() || undefined;
        const volumeId = intParam(url, "volumeId");
        const chapterId = intParam(url, "chapterId");
        const includeOcr =
          url.searchParams.get("includeOcr") === "true" ||
          url.searchParams.get("includeOcr") === "1";
        const limit = intParam(url, "limit");
        const offset = intParam(url, "offset");
        const data = await store.listMangaPages({
          series,
          volumeId,
          chapterId,
          includeOcr,
          limit,
          offset,
        });
        return jsonCompressed(req, data, { "Cache-Control": SWR_PUBLIC_CACHE });
      },
    },
    "/api/v1/databooks": {
      OPTIONS: () => optionsPreflight(),
      GET: async (req: Request) => {
        const url = new URL(req.url);
        const id = intParam(url, "id");
        const kind = url.searchParams.get("kind")?.trim() || undefined;
        const category = url.searchParams.get("category")?.trim() || undefined;
        const q = url.searchParams.get("q")?.trim() || undefined;
        const includePages =
          url.searchParams.get("includePages") === "true" ||
          url.searchParams.get("includePages") === "1";
        const limit = intParam(url, "limit");
        const offset = intParam(url, "offset");
        const data = await store.listDatabooks({
          id,
          kind,
          category,
          q,
          includePages,
          limit,
          offset,
        });
        return jsonCompressed(req, data, { "Cache-Control": SWR_PUBLIC_CACHE });
      },
    },
    "/api/v1/media/card": {
      OPTIONS: () => optionsPreflight(),
      GET: async (req: Request) => {
        const url = new URL(req.url);
        const kind = (url.searchParams.get("kind") ?? "").trim().toLowerCase();
        const id = (url.searchParams.get("id") ?? "").trim();
        const format = (url.searchParams.get("format") ?? "svg").trim().toLowerCase();
        if (!id || !["episode", "movie", "game", "manga"].includes(kind)) {
          return problemWithId(400, "Invalid media card parameters", {
            code: "invalid_media_card_params",
            detail: "Required query params: kind=episode|movie|game|manga & id=<slugOrId>",
            instance: url.pathname,
          });
        }
        let title = "";
        let subtitle = "";
        let imageUrl = "";
        let frames: Array<{ url: string; caption?: string | null }> = [];
        if (kind === "episode") {
          const ep = await store.getEpisode(id);
          if (!ep)
            return problemWithId(404, "Episode not found", {
              code: "not_found",
              instance: url.pathname,
            });
          title = ep.title ?? `${ep.series} #${ep.numberInSeries ?? ep.id}`;
          subtitle = `${ep.series} · EP ${String(ep.numberInSeries ?? ep.id).padStart(2, "0")}`;
          imageUrl = ep.image ?? ep.frames[0]?.url ?? "";
          frames = ep.frames.map((f) => ({ url: f.url, caption: f.caption ?? null }));
        } else if (kind === "movie") {
          const mv = await store.getMovie(id);
          if (!mv)
            return problemWithId(404, "Movie not found", {
              code: "not_found",
              instance: url.pathname,
            });
          title = mv.title;
          const mvYear = mv.releaseDate
            ? new Date(mv.releaseDate * 1000).getUTCFullYear()
            : "Dragon Ball";
          subtitle = `FILM · ${mvYear}`;
          imageUrl = mv.poster ?? "";
          if (mv.poster) frames = [{ url: mv.poster }];
        } else if (kind === "game") {
          const gm = await store.getGame(id);
          if (!gm)
            return problemWithId(404, "Game not found", {
              code: "not_found",
              instance: url.pathname,
            });
          title = gm.title;
          subtitle = [gm.developer, gm.platforms].filter(Boolean).join(" · ") || "Dragon Ball Game";
          imageUrl = gm.cover ?? "";
          if (gm.cover) frames = [{ url: gm.cover }];
        } else {
          const vols = await store.listMangaVolumes({ limit: 500 });
          const mv = vols.items.find(
            (v) => String(v.id) === id || `${v.series}-${v.volumeNumber}` === id,
          );
          if (!mv)
            return problemWithId(404, "Manga volume not found", {
              code: "not_found",
              instance: url.pathname,
            });
          title = mv.title ?? `${mv.series} #${mv.volumeNumber ?? mv.id}`;
          subtitle = `${mv.series} · Tome ${mv.volumeNumber ?? mv.id}`;
          imageUrl = mv.cover ?? "";
          if (mv.cover) frames = [{ url: mv.cover }];
        }
        if (format === "json") {
          return jsonCompressed(
            req,
            {
              ok: true,
              kind,
              id,
              title,
              subtitle,
              imageUrl: imageUrl || null,
              frameCount: frames.length,
              frames,
              svgUrl: `/api/v1/media/card?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}&format=svg`,
            },
            { "Cache-Control": SWR_PUBLIC_CACHE },
          );
        }
        const esc = (s: string) =>
          s
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
        const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="${esc(title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0c0d11"/>
      <stop offset="100%" stop-color="#1b1f2a"/>
    </linearGradient>
    <linearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0c0d11" stop-opacity="0.15"/>
      <stop offset="100%" stop-color="#0c0d11" stop-opacity="0.92"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  ${imageUrl ? `<image href="${esc(imageUrl)}" x="0" y="0" width="1200" height="630" preserveAspectRatio="xMidYMid slice"/>` : ""}
  <rect width="1200" height="630" fill="url(#scrim)"/>
  <rect x="44" y="42" width="210" height="36" rx="18" fill="#f85b1a"/>
  <text x="149" y="66" text-anchor="middle" font-family="system-ui, sans-serif" font-size="16" font-weight="800" fill="#ffffff">DRAGON BALL FR</text>
  <text x="48" y="510" font-family="ui-monospace, monospace" font-size="22" font-weight="700" fill="#fef48f">${esc(subtitle)}</text>
  <text x="48" y="566" font-family="system-ui, sans-serif" font-size="44" font-weight="900" fill="#ffffff">${esc(title.slice(0, 56))}</text>
</svg>`;
        return new Response(svg, {
          status: 200,
          headers: {
            ...PUBLIC_CORS,
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": SWR_PUBLIC_CACHE,
            "X-Request-Id": requestId(),
          },
        });
      },
    },
    "/api/v1/admin/status": {
      OPTIONS: () => optionsPreflight(),
      GET: async (req: Request) => {
        const url = new URL(req.url);
        const expectedAdmin =
          env.SHENRON_ADMIN_TOKEN?.trim() ||
          env.API_ADMIN_TOKEN?.trim() ||
          env.SHENRON_API_ADMIN_TOKEN?.trim() ||
          "";
        if (!expectedAdmin || !verifyBearerToken(req.headers.get("authorization"), expectedAdmin)) {
          return problemWithId(401, "Unauthorized", {
            code: "admin_unauthorized",
            detail: "Valid Bearer SHENRON_ADMIN_TOKEN required",
            instance: url.pathname,
          });
        }
        const [dbHealth, indexer, cacheHealth] = await Promise.all([
          store.checkDb(),
          store.indexerStatus(),
          store.checkCache ? store.checkCache() : Promise.resolve(store.cacheStatus()),
        ]);
        return jsonCompressed(
          req,
          {
            ok: true,
            service: "shenron-server",
            version: VERSION,
            runtime: `bun-${Bun.version}`,
            db: dbHealth,
            cache: cacheHealth,
            indexer,
          },
          { "Cache-Control": "no-store" },
        );
      },
    },
    "/api/internal/bot/*": (req: Request) => {
      const url = new URL(req.url);
      const denied = authorizeBot(req, url.pathname);
      if (denied) return denied;
      return problemWithId(404, "Bot endpoint not found", {
        code: "bot_route_not_found",
        instance: url.pathname,
      });
    },
  } as const;
}

export type BackendRouteTable = ReturnType<typeof createBackendRouteTable>;

/**
 * Legacy fetch-style adapter for callers that invoke backend routes imperatively outside
 * `Bun.serve({ routes })`. Prefer passing `routes: createBackendRouteTable(...)` to `serveFront`.
 */
export function createBackendRoutes(options: BackendRoutesOptions): BackendRouteHandler {
  const table = createBackendRouteTable(options);
  return async (request: Request, url: URL): Promise<Response | null> => {
    const pathname = url.pathname;
    const method = request.method.toUpperCase();

    const invokeEntry = async (
      entry: unknown,
      params: Record<string, string> = {},
    ): Promise<Response> => {
      const cookies = new Bun.CookieMap(request.headers.get("cookie") ?? "");
      const enriched = Object.assign(request, { params, cookies });
      if (typeof entry === "function") {
        return await (entry as (r: Request) => Response | Promise<Response>)(enriched);
      }
      const handlers = entry as Record<string, (r: Request) => Response | Promise<Response>>;
      const handler = handlers[method];
      if (!handler) {
        return problemWithId(405, "Method Not Allowed", {
          code: "method_not_allowed",
          instance: pathname,
          headers: { Allow: Object.keys(handlers).join(", "), ...PUBLIC_CORS },
        });
      }
      const response = await handler(enriched);
      const setCookies = cookies.toSetCookieHeaders();
      if (setCookies.length === 0) return response;
      const headers = new Headers(response.headers);
      for (const line of setCookies) headers.append("Set-Cookie", line);
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    };

    if (pathname in table) {
      return invokeEntry(table[pathname as keyof BackendRouteTable]);
    }
    if (pathname.startsWith("/api/v1/tv/enrichment/")) {
      return invokeEntry(table["/api/v1/tv/enrichment/:slugOrId"], {
        slugOrId: pathname.slice("/api/v1/tv/enrichment/".length),
      });
    }
    if (pathname.startsWith("/api/v1/episodes/")) {
      const rest = pathname.slice("/api/v1/episodes/".length);
      if (rest.endsWith("/neighbors")) {
        return invokeEntry(table["/api/v1/episodes/:slugOrId/neighbors"], {
          slugOrId: rest.slice(0, -"/neighbors".length),
        });
      }
      return invokeEntry(table["/api/v1/episodes/:slugOrId"], {
        slugOrId: rest,
      });
    }
    if (pathname.startsWith("/api/v1/ratings/")) {
      const [targetType = "", targetId = ""] = pathname.slice("/api/v1/ratings/".length).split("/");
      return invokeEntry(table["/api/v1/ratings/:targetType/:targetId"], { targetType, targetId });
    }
    if (pathname.startsWith("/api/v1/comments/")) {
      const parts = pathname.slice("/api/v1/comments/".length).split("/");
      if (parts.length === 2 && parts[1] === "react") {
        return invokeEntry(table["/api/v1/comments/:commentId/react"], {
          commentId: parts[0] ?? "",
        });
      }
      return invokeEntry(table["/api/v1/comments/:targetKind/:targetId"], {
        targetKind: parts[0] ?? "",
        targetId: parts.slice(1).join("/"),
      });
    }
    if (pathname.startsWith("/api/internal/bot/settings/")) {
      return invokeEntry(table["/api/internal/bot/settings/:guildId"], {
        guildId: pathname.slice("/api/internal/bot/settings/".length),
      });
    }
    if (pathname === "/api/internal/bot" || pathname.startsWith("/api/internal/bot/")) {
      return invokeEntry(table["/api/internal/bot/*"]);
    }
    return null;
  };
}
