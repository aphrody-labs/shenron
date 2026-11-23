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
import type { BackendDataStore } from "./data-store";
import { proxyGamesCdnRequest } from "./games-cdn-routes";
import { createS3CdnClient } from "./s3-cdn";

export { verifyBearerToken } from "./bun-http";

export type BackendRouteHandler = (request: Request, url: URL) => Promise<Response | null>;

export interface BackendRoutesOptions {
  store: BackendDataStore;
  env?: Readonly<Record<string, string | undefined>>;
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
          200: { description: "OK", content: { "application/json": { schema: { type: "object" } } } },
        },
      },
    },
    "/api/openapi.json": {
      get: {
        operationId: "openapiSpec",
        tags: ["meta"],
        summary: "Live OpenAPI 3.1 specification for all v1, live frames, and bot-internal endpoints",
        responses: {
          200: { description: "OpenAPI 3.1 document", content: { "application/json": { schema: { type: "object" } } } },
        },
      },
    },
    "/api/v1/csrf": {
      get: {
        operationId: "v1CsrfToken",
        tags: ["security"],
        summary: "Generate a signed CSRF token via native Bun.CSRF",
        responses: {
          200: { description: "CSRF token", content: { "application/json": { schema: { type: "object" } } } },
        },
      },
    },
    "/api/v1/theme": {
      get: {
        operationId: "v1GetTheme",
        tags: ["ui"],
        summary: "Read current shenron_theme cookie (neutral | goku | beerus)",
        responses: {
          200: { description: "Active theme", content: { "application/json": { schema: { type: "object" } } } },
        },
      },
      post: {
        operationId: "v1SetTheme",
        tags: ["ui"],
        summary: "Persist shenron_theme cookie (neutral | goku | beerus) via Bun.CookieMap",
        responses: {
          200: { description: "Theme updated", content: { "application/json": { schema: { type: "object" } } } },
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
          { name: "kind", in: "query", required: false, schema: { type: "string", enum: ["all", "episode", "movie", "manga", "game"] } },
          { name: "limit", in: "query", required: false, schema: { type: "integer", minimum: 1, maximum: 60, default: 24 } },
        ],
        responses: {
          200: { description: "Live verified CDN frames", content: { "application/json": { schema: { type: "object" } } } },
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
          200: { description: "Episode list", content: { "application/json": { schema: { type: "object" } } } },
        },
      },
    },
    "/api/v1/episodes/{slugOrId}": {
      get: {
        operationId: "getEpisode",
        tags: ["episodes"],
        summary: "Episode detail by canonical <id>-<slug>, numeric ID, or slug, with stills, failover sources, and timeline frames",
        parameters: [
          { name: "slugOrId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: { description: "Episode detail", content: { "application/json": { schema: { type: "object" } } } },
          404: { description: "Episode not found", content: problemRef },
        },
      },
    },
    "/api/v1/movies": {
      get: {
        operationId: "listMovies",
        tags: ["catalog"],
        summary: "Dragon Ball movies catalog",
        responses: { 200: { description: "Movies list", content: { "application/json": { schema: { type: "object" } } } } },
      },
    },
    "/api/v1/sagas": {
      get: {
        operationId: "listSagas",
        tags: ["catalog"],
        summary: "Dragon Ball sagas catalog",
        responses: { 200: { description: "Sagas list", content: { "application/json": { schema: { type: "object" } } } } },
      },
    },
    "/api/v1/games": {
      get: {
        operationId: "listGames",
        tags: ["catalog"],
        summary: "Dragon Ball video games catalog",
        responses: { 200: { description: "Games list", content: { "application/json": { schema: { type: "object" } } } } },
      },
    },
    "/api/v1/characters": {
      get: {
        operationId: "listCharacters",
        tags: ["catalog"],
        summary: "Dragon Ball characters catalog",
        responses: { 200: { description: "Characters list", content: { "application/json": { schema: { type: "object" } } } } },
      },
    },
    "/api/v1/timeline": {
      get: {
        operationId: "listTimeline",
        tags: ["catalog"],
        summary: "Dragon Ball diegetic Age chronology",
        responses: { 200: { description: "Timeline events", content: { "application/json": { schema: { type: "object" } } } } },
      },
    },
    "/api/v1/search": {
      get: {
        operationId: "v1Search",
        tags: ["search"],
        summary: "Cross-entity search across episodes, movies, sagas, games, characters, and timeline",
        parameters: [
          { name: "q", in: "query", required: true, schema: { type: "string" } },
          { name: "category", in: "query", required: false, schema: { type: "string" } },
          { name: "limit", in: "query", required: false, schema: { type: "integer", default: 20 } },
        ],
        responses: {
          200: { description: "Search results", content: { "application/json": { schema: { type: "object" } } } },
          400: { description: "Missing query parameter q", content: problemRef },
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
        responses: { 200: { description: "Episodes for bot commands" }, 401: { description: "Unauthorized", content: problemRef } },
      },
    },
    "/api/internal/bot/stats": {
      get: {
        operationId: "botInternalStats",
        tags: ["bot-internal"],
        security: [{ bearer: [] }],
        responses: { 200: { description: "Aggregate catalog and bot statistics" }, 401: { description: "Unauthorized", content: problemRef } },
      },
    },
    "/api/internal/bot/settings/{guildId}": {
      get: {
        operationId: "botInternalGetSettings",
        tags: ["bot-internal"],
        security: [{ bearer: [] }],
        parameters: [{ name: "guildId", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Guild settings" }, 401: { description: "Unauthorized", content: problemRef } },
      },
      put: {
        operationId: "botInternalPutSettings",
        tags: ["bot-internal"],
        security: [{ bearer: [] }],
        parameters: [{ name: "guildId", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Updated guild settings" }, 401: { description: "Unauthorized", content: problemRef } },
      },
    },
    "/api/internal/bot/search": {
      get: {
        operationId: "botInternalSearch",
        tags: ["bot-internal"],
        security: [{ bearer: [] }],
        responses: { 200: { description: "Search results for Discord bot" }, 401: { description: "Unauthorized", content: problemRef } },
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
    const database = await store.checkDb();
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
    const kind = url.searchParams.get("kind")?.trim() || undefined;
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

  const handleEpisodeDetail = async (req: BunRequest<"/api/v1/episodes/:slugOrId">): Promise<Response> => {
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
    return jsonCompressed(req, data, { "Cache-Control": "public, max-age=15, stale-while-revalidate=60" });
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
    req.cookies.set(THEME_COOKIE_NAME, theme, {
      sameSite: "lax",
      path: "/",
      maxAge: THEME_COOKIE_MAX_AGE,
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
    "/api/v1/episodes": {
      GET: handleEpisodesList,
      HEAD: handleEpisodesList,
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
    "/api/v1/sagas": {
      GET: handleSagas,
      HEAD: handleSagas,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/games": {
      GET: handleGames,
      HEAD: handleGames,
      OPTIONS: optionsPreflight,
    },
    "/api/v1/games/cdn/manifest": {
      GET: async (req: Request) =>
        (await proxyGamesCdnRequest(req, new URL(req.url), env)) ??
        problemWithId(404, "Games CDN manifest not found"),
      OPTIONS: optionsPreflight,
    },
    "/api/v1/games/cdn/*": {
      GET: async (req: Request) =>
        (await proxyGamesCdnRequest(req, new URL(req.url), env)) ??
        problemWithId(404, "Game CDN asset not found"),
      HEAD: async (req: Request) =>
        (await proxyGamesCdnRequest(req, new URL(req.url), env)) ??
        problemWithId(404, "Game CDN asset not found"),
      OPTIONS: optionsPreflight,
    },
    "/api/v1/games/steam/:appId": {
      GET: async (req: Request) =>
        (await proxyGamesCdnRequest(req, new URL(req.url), env)) ??
        problemWithId(404, "Steam app not found"),
      OPTIONS: optionsPreflight,
    },
    "/api/v1/characters": {
      GET: handleCharacters,
      HEAD: handleCharacters,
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
        const action =
          body &&
          typeof body === "object" &&
          "action" in body &&
          typeof (body as { action: unknown }).action === "string"
            ? (body as { action: string }).action.trim()
            : "";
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
            { ok: true, action, result },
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
    if (pathname.startsWith("/api/v1/episodes/")) {
      return invokeEntry(table["/api/v1/episodes/:slugOrId"], {
        slugOrId: pathname.slice("/api/v1/episodes/".length),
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
