// SPDX-License-Identifier: Apache-2.0
/**
 * `@aphrody/shenron-client` — complete zero-dependency typed API client for Shenron
 * (`dragonballfr.com` and `api.dragonballfr.com`).
 *
 * Features:
 * - Zero runtime dependencies (Bun, Cloudflare Workers, Deno, Node 20+, Browsers)
 * - Dual-host routing (`dragonballfr.com` + `api.dragonballfr.com`) out of the box
 * - Discriminated `ApiResult<T>` (never throws on HTTP/network errors) + `unwrap()` helper
 * - Automatic exponential-backoff retries on transient GET/HEAD failures (`429`, `502`, `503`, `504`)
 * - Bounded in-memory ETag (`If-None-Match` / `304 Not Modified`) cache
 * - Full Streamable HTTP MCP helper (JSON + SSE framing) & SSE chat streaming
 */
import {
  ShenronApiError,
  type ApiResult,
  type AssetComposeQuery,
  type AssetContextBundleResponse,
  type AssetContextQuery,
  type AssetCropQuery,
  type AssetProbeResponse,
  type ByteRangeOptions,
  type CanonVerdict,
  type CdnObjectMetadata,
  type ChatRequest,
  type ChatStreamEvent,
  type CrunchyrollResolveQuery,
  type DbCatalogResponse,
  type EpisodeClipQuery,
  type ErrorEnvelope,
  type GalleryQuery,
  type GallerySearchResult,
  type HealthResponse,
  type HttpMethod,
  type InterviewSearchResponse,
  type LexiconEntry,
  type McpJsonRpcResponse,
  type McpToolCallResult,
  type McpToolListResult,
  type PaginatedResponse,
  type PaginationQuery,
  type PluginExportFormat,
  type ProtocolsResponse,
  type QueryParams,
  type RagContextResponse,
  type RagSearchQuery,
  type RagSearchResponse,
  type SeriesSummary,
  type ShenronClientOptions,
  type SiteConfigSection,
  type ToriyamaIconQuery,
  type ToriyamaSvgCatalogResponse,
  type VfsInfoResponse,
  type WikiCategoriesResponse,
  type WikiCategory,
} from "./types";

export * from "./types";

export const DEFAULT_BASE_URL = "https://dragonballfr.com";
export const DEFAULT_API_BASE_URL = "https://api.dragonballfr.com";
export const DEFAULT_MEDIA_BASE_URL = "https://dbmedia.fun";
export const DEFAULT_CDN_BASE_URL = "https://cdn.dbmedia.fun";
export const DEFAULT_TIMEOUT_MS = 15_000;
export const DEFAULT_RETRIES = 2;
export const DEFAULT_RETRY_DELAY_MS = 250;
export const DEFAULT_MAX_CACHE_ENTRIES = 200;

const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

/** Unwraps an `ApiResult<T>` or throws a typed `ShenronApiError`. */
export function unwrap<T>(result: ApiResult<T>): T {
  if (result.ok) return result.value;
  throw new ShenronApiError(result);
}

function resolveToken(value?: string | (() => string | null | undefined)): string | null {
  if (!value) return null;
  return typeof value === "function" ? (value() ?? null) : value;
}

function buildUrl(baseUrl: string | URL, path: string, query?: QueryParams): URL {
  const base = new URL(String(baseUrl));
  const prefix = base.pathname.replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${prefix}${normalizedPath}`, base.origin);
  if (query) {
    for (const [key, val] of Object.entries(query)) {
      if (val === undefined || val === null) continue;
      if (Array.isArray(val)) {
        for (const item of val) {
          if (item !== undefined && item !== null) url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(val));
      }
    }
  }
  return url;
}

function isTimeoutError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    ((err as { name: unknown }).name === "TimeoutError" ||
      (err as { name: unknown }).name === "AbortError")
  );
}

function formatError(err: unknown): string {
  return err instanceof Error ? `${err.name}: ${err.message}` : String(err);
}

function parseRetryAfterMs(header: string | null): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 30_000);
  const dateMs = Date.parse(header);
  if (Number.isFinite(dateMs)) return Math.min(Math.max(0, dateMs - Date.now()), 30_000);
  return null;
}

function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseMcpSseJson(raw: string): unknown {
  const dataLines: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }
  if (dataLines.length === 0) return undefined;
  return JSON.parse(dataLines.join("\n"));
}

export interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  auth?: "public" | "user" | "admin" | "bot";
  /** Route against `apiBaseUrl` or `cdnBaseUrl` instead of `baseUrl`. */
  target?: "site" | "api" | "cdn";
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Override retry count for this call. */
  retries?: number;
  /** Bypass ETag conditional cache for this call. */
  noCache?: boolean;
}

export function createShenronClient(options: ShenronClientOptions = {}) {
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  const apiBaseUrl =
    options.apiBaseUrl ?? (options.baseUrl ? options.baseUrl : DEFAULT_API_BASE_URL);
  const cdnBaseUrl = options.cdnBaseUrl ?? DEFAULT_CDN_BASE_URL;
  const defaultTimeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const defaultRetries = Math.max(0, options.retries ?? DEFAULT_RETRIES);
  const retryDelayMs = Math.max(0, options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS);
  const etagCacheEnabled = options.etagCache !== false;
  const maxCacheEntries = Math.max(1, options.maxCacheEntries ?? DEFAULT_MAX_CACHE_ENTRIES);

  const etagStore = new Map<string, { etag: string; value: unknown }>();

  function cacheGet(key: string) {
    const hit = etagStore.get(key);
    if (!hit) return undefined;
    // Refresh LRU order
    etagStore.delete(key);
    etagStore.set(key, hit);
    return hit;
  }

  function cacheSet(key: string, etag: string, value: unknown) {
    if (etagStore.has(key)) etagStore.delete(key);
    etagStore.set(key, { etag, value });
    if (etagStore.size > maxCacheEntries) {
      const oldest = etagStore.keys().next().value;
      if (oldest !== undefined) etagStore.delete(oldest);
    }
  }

  function resolveBase(target?: "site" | "api" | "cdn"): string | URL {
    if (target === "api") return apiBaseUrl;
    if (target === "cdn") return cdnBaseUrl;
    return baseUrl;
  }

  function formatRangeHeader(range?: ByteRangeOptions | string): string | undefined {
    if (!range) return undefined;
    if (typeof range === "string") return range;
    return `bytes=${range.start}-${range.end !== undefined ? range.end : ""}`;
  }

  async function headMetadata(
    path: string,
    reqOpts: RequestOptions = {},
  ): Promise<ApiResult<CdnObjectMetadata>> {
    const fetchFn = options.fetch ?? globalThis.fetch;
    const url = buildUrl(resolveBase(reqOpts.target), path, reqOpts.query);
    const headers = buildHeaders(reqOpts, "*/*");
    let response: Response;
    try {
      response = await fetchFn(url, {
        method: "HEAD",
        headers,
        signal: makeSignal(reqOpts),
      });
    } catch (err) {
      return {
        ok: false,
        kind: isTimeoutError(err) ? "timeout" : "unreachable",
        path: url.pathname,
        detail: formatError(err),
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        kind: "http",
        path: url.pathname,
        status: response.status,
        detail: `HTTP ${response.status}`,
      };
    }
    const lenRaw = response.headers.get("content-length");
    const contentLength = lenRaw && /^\d+$/.test(lenRaw) ? Number(lenRaw) : null;
    const etag = response.headers.get("etag") ?? undefined;
    return {
      ok: true,
      status: response.status,
      ...(etag ? { etag } : {}),
      headers: response.headers,
      value: {
        url: url.toString(),
        contentType: response.headers.get("content-type") ?? "application/octet-stream",
        contentLength,
        ...(etag ? { etag } : {}),
        ...(response.headers.get("x-content-sha256")
          ? { sha256: response.headers.get("x-content-sha256")! }
          : {}),
        ...(response.headers.get("cache-control")
          ? { cacheControl: response.headers.get("cache-control")! }
          : {}),
        ...(response.headers.get("accept-ranges")
          ? { acceptRanges: response.headers.get("accept-ranges")! }
          : {}),
        ...(response.headers.get("content-range")
          ? { contentRange: response.headers.get("content-range")! }
          : {}),
      },
    };
  }

  function buildHeaders(reqOpts: RequestOptions = {}, accept = "application/json"): Headers {
    const headers = new Headers({ Accept: accept, ...options.headers, ...reqOpts.headers });
    if (options.locale && !headers.has("Accept-Language")) {
      headers.set("Accept-Language", options.locale);
    }
    if (options.userAgent && !headers.has("User-Agent")) {
      headers.set("User-Agent", options.userAgent);
    }
    if (!headers.has("Authorization")) {
      if (reqOpts.auth === "admin") {
        const tok = resolveToken(options.adminToken) ?? resolveToken(options.token);
        if (tok) headers.set("Authorization", `Bearer ${tok}`);
      } else if (reqOpts.auth === "user") {
        const tok = resolveToken(options.token);
        if (tok) headers.set("Authorization", `Bearer ${tok}`);
      }
    }
    if (reqOpts.auth === "bot" && !headers.has("X-Shenron-Bot-Secret")) {
      const secret = resolveToken(options.botSecret);
      if (secret) headers.set("X-Shenron-Bot-Secret", secret);
    }
    return headers;
  }

  function makeSignal(reqOpts: RequestOptions): AbortSignal {
    const timeout = AbortSignal.timeout(reqOpts.timeoutMs ?? defaultTimeoutMs);
    return reqOpts.signal ? AbortSignal.any([reqOpts.signal, timeout]) : timeout;
  }

  async function request<T = unknown>(
    method: HttpMethod,
    path: string,
    reqOpts: RequestOptions = {},
  ): Promise<ApiResult<T>> {
    const fetchFn = options.fetch ?? globalThis.fetch;
    const url = buildUrl(resolveBase(reqOpts.target), path, reqOpts.query);
    const cacheKey = `${method}:${url.toString()}:${options.locale ?? ""}`;
    const canUseCache = etagCacheEnabled && method === "GET" && !reqOpts.noCache;
    const cachedEntry = canUseCache ? cacheGet(cacheKey) : undefined;

    const headers = buildHeaders(reqOpts);
    if (cachedEntry && !headers.has("If-None-Match")) {
      headers.set("If-None-Match", cachedEntry.etag);
    }

    let body: string | undefined;
    if (reqOpts.body !== undefined && method !== "GET" && method !== "HEAD") {
      if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      body = typeof reqOpts.body === "string" ? reqOpts.body : JSON.stringify(reqOpts.body);
    }

    const maxAttempts =
      (reqOpts.retries ?? (method === "GET" || method === "HEAD" ? defaultRetries : 0)) + 1;

    let response: Response | undefined;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const startedAt = Date.now();
      options.onRequest?.({ method, url, attempt });
      try {
        response = await fetchFn(url, {
          method,
          headers,
          body,
          signal: makeSignal(reqOpts),
        });
        options.onResponse?.({
          method,
          url,
          status: response.status,
          durationMs: Date.now() - startedAt,
        });
      } catch (err) {
        const timedOut = isTimeoutError(err);
        if (attempt < maxAttempts && !reqOpts.signal?.aborted) {
          await sleepWithSignal(retryDelayMs * 2 ** (attempt - 1), reqOpts.signal).catch(() => {});
          continue;
        }
        return {
          ok: false,
          kind: timedOut ? "timeout" : "unreachable",
          path: url.pathname,
          detail: formatError(err),
        };
      }

      if (RETRYABLE_STATUSES.has(response.status) && attempt < maxAttempts) {
        const retryAfter = parseRetryAfterMs(response.headers.get("retry-after"));
        const delay = retryAfter ?? retryDelayMs * 2 ** (attempt - 1);
        try {
          await response.body?.cancel();
        } catch {
          // Ignore body cancel errors before retry
        }
        await sleepWithSignal(delay, reqOpts.signal).catch(() => {});
        continue;
      }
      break;
    }

    if (!response) {
      return {
        ok: false,
        kind: "unreachable",
        path: url.pathname,
        detail: "No response received",
      };
    }

    if (response.status === 304 && cachedEntry) {
      return {
        ok: true,
        value: cachedEntry.value as T,
        status: 304,
        etag: response.headers.get("etag") ?? cachedEntry.etag,
        cached: true,
        headers: response.headers,
      };
    }

    const text = method === "HEAD" ? "" : await response.text();
    const contentType = response.headers.get("content-type") ?? "";
    let parsed: unknown = undefined;
    if (text.length > 0) {
      try {
        if (contentType.includes("text/event-stream")) {
          parsed = parseMcpSseJson(text);
        } else {
          parsed = JSON.parse(text);
        }
      } catch (err) {
        if (!response.ok) {
          return {
            ok: false,
            kind: "http",
            path: url.pathname,
            status: response.status,
            detail: `HTTP ${response.status}`,
          };
        }
        return {
          ok: false,
          kind: "invalid_json",
          path: url.pathname,
          detail: formatError(err),
        };
      }
    }

    if (!response.ok) {
      const env = parsed && typeof parsed === "object" ? (parsed as ErrorEnvelope) : undefined;
      return {
        ok: false,
        kind: "http",
        path: url.pathname,
        status: response.status,
        detail: env?.error ?? env?.message ?? env?.title ?? `HTTP ${response.status}`,
        ...(env ? { error: env } : {}),
      };
    }

    const etag = response.headers.get("etag") ?? undefined;
    if (canUseCache && etag && parsed !== undefined) {
      cacheSet(cacheKey, etag, parsed);
    }

    return {
      ok: true,
      value: parsed as T,
      status: response.status,
      ...(etag ? { etag } : {}),
      headers: response.headers,
    };
  }

  async function binary(
    path: string,
    reqOpts: RequestOptions = {},
  ): Promise<ApiResult<ArrayBuffer>> {
    const fetchFn = options.fetch ?? globalThis.fetch;
    const url = buildUrl(resolveBase(reqOpts.target), path, reqOpts.query);
    const headers = buildHeaders(reqOpts, "*/*");
    let response: Response;
    try {
      response = await fetchFn(url, {
        method: "GET",
        headers,
        signal: makeSignal(reqOpts),
      });
    } catch (err) {
      return {
        ok: false,
        kind: isTimeoutError(err) ? "timeout" : "unreachable",
        path: url.pathname,
        detail: formatError(err),
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        kind: "http",
        path: url.pathname,
        status: response.status,
        detail: `HTTP ${response.status}`,
      };
    }
    const buf = await response.arrayBuffer();
    const etag = response.headers.get("etag") ?? undefined;
    return {
      ok: true,
      value: buf,
      status: response.status,
      ...(etag ? { etag } : {}),
      headers: response.headers,
    };
  }

  async function* streamSse(
    method: "GET" | "POST",
    path: string,
    body?: unknown,
    reqOpts: RequestOptions = {},
  ): AsyncGenerator<ChatStreamEvent, void, void> {
    const fetchFn = options.fetch ?? globalThis.fetch;
    const url = buildUrl(resolveBase(reqOpts.target), path, reqOpts.query);
    const headers = buildHeaders(reqOpts, "text/event-stream, application/json");
    if (body !== undefined && method === "POST") {
      headers.set("Content-Type", "application/json");
    }
    const response = await fetchFn(url, {
      method,
      headers,
      body: body !== undefined && method === "POST" ? JSON.stringify(body) : undefined,
      signal: reqOpts.signal,
    });
    if (!response.ok || !response.body) {
      throw new Error(`SSE stream failed with HTTP ${response.status}`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let eventName = "message";
    let eventId: string | undefined;
    let dataLines: string[] = [];

    const flush = (): ChatStreamEvent | null => {
      if (dataLines.length === 0) return null;
      const raw = dataLines.join("\n");
      dataLines = [];
      let data: unknown = raw;
      try {
        data = JSON.parse(raw);
      } catch {
        // Keep raw text payload when non-JSON
      }
      const ev: ChatStreamEvent = { event: eventName, data, ...(eventId ? { id: eventId } : {}) };
      eventName = "message";
      eventId = undefined;
      return ev;
    };

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (line === "") {
            const ev = flush();
            if (ev) yield ev;
          } else if (line.startsWith(":")) {
            continue;
          } else if (line.startsWith("event:")) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith("id:")) {
            eventId = line.slice(3).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trimStart());
          }
        }
      }
      const tail = flush();
      if (tail) yield tail;
    } finally {
      reader.releaseLock();
    }
  }

  /** Iterates over any offset-paginated Shenron endpoint seamlessly. */
  async function* paginate<T>(
    fetchPage: (q: PaginationQuery) => Promise<ApiResult<PaginatedResponse<T>>>,
    initialQuery: PaginationQuery = {},
  ): AsyncGenerator<T, void, void> {
    const limit = initialQuery.limit ?? 50;
    let offset = initialQuery.offset ?? 0;
    while (true) {
      const page = await fetchPage({ ...initialQuery, limit, offset });
      if (!page.ok) throw new ShenronApiError(page);
      const items = page.value.items ?? [];
      for (const item of items) yield item;
      offset += items.length;
      if (
        items.length < limit ||
        (typeof page.value.total === "number" && offset >= page.value.total)
      ) {
        break;
      }
    }
  }

  let mcpId = 1;

  function mcpCall<T = unknown>(
    method: string,
    params: Record<string, unknown> = {},
    reqOpts?: Omit<RequestOptions, "body">,
  ) {
    return request<McpJsonRpcResponse<T>>("POST", "/mcp", {
      ...reqOpts,
      headers: { Accept: "application/json, text/event-stream", ...reqOpts?.headers },
      body: { jsonrpc: "2.0", id: mcpId++, method, params },
    });
  }

  return {
    request,
    binary,
    paginate,
    clearCache: () => etagStore.clear(),

    health: (reqOpts?: RequestOptions) =>
      request<HealthResponse>("GET", "/api/v1/health", { target: "api", ...reqOpts }),
    siteHealth: (reqOpts?: RequestOptions) =>
      request<HealthResponse>("GET", "/api/health", reqOpts),
    siteReady: (reqOpts?: RequestOptions) =>
      request<HealthResponse>("GET", "/api/health/ready", reqOpts),
    localHealth: (reqOpts?: RequestOptions) =>
      request<HealthResponse>("GET", "/api/local/health", { target: "api", ...reqOpts }),
    openApi: (reqOpts?: RequestOptions) =>
      request<Record<string, unknown>>("GET", "/api/openapi.json", reqOpts),
    publicStats: (reqOpts?: RequestOptions) =>
      request<Record<string, unknown>>("GET", "/api/public/stats", reqOpts),
    leaderboard: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
      request<Record<string, unknown>>("GET", "/api/public/leaderboard", { ...reqOpts, query }),
    search: (q: string, query?: PaginationQuery, reqOpts?: RequestOptions) =>
      request<Record<string, unknown>>("GET", "/api/search", {
        ...reqOpts,
        query: { ...query, q },
      }),

    wiki: {
      categories: (reqOpts?: RequestOptions) =>
        request<WikiCategoriesResponse>("GET", "/api/public/wiki/categories", reqOpts),
      list: (category: WikiCategory | string, query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<PaginatedResponse>("GET", `/api/public/wiki/${encodeURIComponent(category)}`, {
          ...reqOpts,
          query,
        }),
      get: (category: WikiCategory | string, idOrSlug: string | number, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/public/wiki/${encodeURIComponent(category)}/${encodeURIComponent(String(idOrSlug))}`,
          reqOpts,
        ),
      variants: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/wiki/variants", { ...reqOpts, query }),
      contributors: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/wiki/contributors", { ...reqOpts, query }),
      events: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/wiki/events", { ...reqOpts, query }),
      media: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/wiki/media", { ...reqOpts, query }),
      timelines: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/wiki/timelines", reqOpts),
    },

    interviews: {
      search: (q: string, query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<InterviewSearchResponse>("GET", "/api/interviews/search", {
          ...reqOpts,
          query: { ...query, q },
        }),
    },

    series: {
      list: (reqOpts?: RequestOptions) =>
        request<{ series?: SeriesSummary[]; items?: SeriesSummary[]; [key: string]: unknown }>(
          "GET",
          "/api/v1/series",
          { target: "api", ...reqOpts },
        ),
      get: (slugOrCode: string, reqOpts?: RequestOptions) =>
        request<SeriesSummary>("GET", `/api/v1/series/${encodeURIComponent(slugOrCode)}`, {
          target: "api",
          ...reqOpts,
        }),
    },

    episodes: {
      list: (query?: PaginationQuery & { series?: string }, reqOpts?: RequestOptions) =>
        request<PaginatedResponse>("GET", "/api/episodes", { ...reqOpts, query }),
      get: (idOrSlug: string | number, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/episodes/${encodeURIComponent(String(idOrSlug))}`,
          reqOpts,
        ),
      neighbors: (idOrSlug: string | number, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/v1/episodes/${encodeURIComponent(String(idOrSlug))}/neighbors`,
          { target: "api", ...reqOpts },
        ),
      timeline: (
        id: number | string,
        query?: { kind?: "frame" | "gif"; index?: number },
        reqOpts?: RequestOptions,
      ) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/episodes/${encodeURIComponent(String(id))}/timeline`,
          { ...reqOpts, query },
        ),
    },

    movies: {
      list: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<PaginatedResponse>("GET", "/api/movies", { ...reqOpts, query }),
      get: (idOrSlug: string | number, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/movies/${encodeURIComponent(String(idOrSlug))}`,
          reqOpts,
        ),
    },

    manga: {
      list: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/manga", { ...reqOpts, query }),
      volumes: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<PaginatedResponse>("GET", "/api/v1/manga/volumes", {
          target: "api",
          ...reqOpts,
          query,
        }),
      chapters: (query?: PaginationQuery & { volumeId?: number }, reqOpts?: RequestOptions) =>
        request<PaginatedResponse>("GET", "/api/v1/manga/chapters", {
          target: "api",
          ...reqOpts,
          query,
        }),
      pages: (query?: PaginationQuery & { chapterId?: number }, reqOpts?: RequestOptions) =>
        request<PaginatedResponse>("GET", "/api/v1/manga/pages", {
          target: "api",
          ...reqOpts,
          query,
        }),
      search: (q: string, query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/manga/search", {
          ...reqOpts,
          query: { ...query, q },
        }),
    },

    databooks: {
      list: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/databooks", { ...reqOpts, query }),
      search: (q: string, query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/databooks/search", {
          ...reqOpts,
          query: { ...query, q },
        }),
    },

    canon: {
      check: (q?: string, reqOpts?: RequestOptions) =>
        request<CanonVerdict>("GET", "/api/canon", {
          ...reqOpts,
          query: q ? { q } : undefined,
        }),
      references: (q?: string, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/canon/references", {
          ...reqOpts,
          query: q ? { q } : undefined,
        }),
    },

    timeline: {
      list: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/timeline", { ...reqOpts, query }),
      events: (query?: PaginationQuery & { era?: string }, reqOpts?: RequestOptions) =>
        request<PaginatedResponse>("GET", "/api/v1/wiki/timeline/events", {
          target: "api",
          ...reqOpts,
          query,
        }),
      atlas: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/v1/wiki/timeline/atlas", {
          target: "api",
          ...reqOpts,
        }),
    },

    crunchyroll: {
      series: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/crunchyroll/series", reqOpts),
      seriesDetail: (series: string, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/crunchyroll/series/${encodeURIComponent(series)}`,
          reqOpts,
        ),
      resolve: (query: CrunchyrollResolveQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/crunchyroll/resolve", { ...reqOpts, query }),
    },

    lexicon: {
      list: (
        query?: PaginationQuery & { kind?: string; lang?: string },
        reqOpts?: RequestOptions,
      ) =>
        request<PaginatedResponse<LexiconEntry>>("GET", "/api/public/lexicon", {
          ...reqOpts,
          query,
        }),
      get: (idOrForm: string, reqOpts?: RequestOptions) =>
        request<LexiconEntry>(
          "GET",
          `/api/public/lexicon/${encodeURIComponent(idOrForm)}`,
          reqOpts,
        ),
    },

    sources: {
      list: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/v1/sources", { target: "api", ...reqOpts }),
    },

    rag: {
      search: (query: RagSearchQuery, reqOpts?: RequestOptions) =>
        request<RagSearchResponse>("GET", "/api/public/rag/search", {
          target: "api",
          ...reqOpts,
          query,
        }),
      context: (query: RagSearchQuery, reqOpts?: RequestOptions) =>
        request<RagContextResponse>("GET", "/api/public/rag/context", {
          target: "api",
          ...reqOpts,
          query,
        }),
    },

    chat: {
      models: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/v1/models", { target: "api", ...reqOpts }),
      send: (body: ChatRequest, reqOpts?: Omit<RequestOptions, "body">) =>
        request<Record<string, unknown>>("POST", "/api/v1/chat", {
          target: "api",
          auth: "user",
          ...reqOpts,
          body,
        }),
      stream: (body: ChatRequest, reqOpts?: Omit<RequestOptions, "body">) =>
        streamSse(
          "POST",
          "/api/v1/chat",
          { ...body, stream: true },
          {
            target: "api",
            auth: "user",
            ...reqOpts,
          },
        ),
      resume: (streamId: string, reqOpts?: Omit<RequestOptions, "body">) =>
        streamSse("GET", `/api/v1/chat/streams/${encodeURIComponent(streamId)}`, undefined, {
          target: "api",
          auth: "user",
          ...reqOpts,
        }),
      cancel: (streamId: string, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>(
          "POST",
          `/api/v1/chat/streams/${encodeURIComponent(streamId)}/cancel`,
          { target: "api", auth: "user", ...reqOpts },
        ),
      socketUrl: () => {
        const u = buildUrl(apiBaseUrl, "/api/v1/chat/ws");
        u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
        return u.toString();
      },
    },

    conversations: {
      list: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<PaginatedResponse>("GET", "/api/v1/conversations", {
          target: "api",
          auth: "user",
          ...reqOpts,
          query,
        }),
      get: (id: string, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", `/api/v1/conversations/${encodeURIComponent(id)}`, {
          target: "api",
          auth: "user",
          ...reqOpts,
        }),
      syncPush: (body: Record<string, unknown>, reqOpts?: Omit<RequestOptions, "body">) =>
        request<Record<string, unknown>>("POST", "/api/v1/sync/conversations", {
          target: "api",
          auth: "user",
          ...reqOpts,
          body,
        }),
      syncPull: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/v1/sync/conversations", {
          target: "api",
          auth: "user",
          ...reqOpts,
          query,
        }),
    },

    ocr: {
      transcribe: (body: Record<string, unknown>, reqOpts?: Omit<RequestOptions, "body">) =>
        request<Record<string, unknown>>("POST", "/api/v1/ocr", {
          target: "api",
          auth: "user",
          ...reqOpts,
          body,
        }),
    },

    memory: {
      list: (query?: PaginationQuery, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/v1/memory", {
          target: "api",
          auth: "user",
          ...reqOpts,
          query,
        }),
      delete: (id: string, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>(
          "POST",
          `/api/v1/memory/${encodeURIComponent(id)}/delete`,
          { target: "api", auth: "user", ...reqOpts },
        ),
      clear: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("POST", "/api/v1/memory/clear", {
          target: "api",
          auth: "user",
          ...reqOpts,
        }),
    },

    account: {
      session: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/v1/account/session", {
          target: "api",
          auth: "user",
          ...reqOpts,
        }),
      favorites: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/v1/account/favorites", {
          target: "api",
          auth: "user",
          ...reqOpts,
        }),
      saveFavorites: (body: Record<string, unknown>, reqOpts?: Omit<RequestOptions, "body">) =>
        request<Record<string, unknown>>("POST", "/api/v1/account/favorites", {
          target: "api",
          auth: "user",
          ...reqOpts,
          body,
        }),
      watchProgress: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/v1/account/watch-progress", {
          target: "api",
          auth: "user",
          ...reqOpts,
        }),
      saveWatchProgress: (body: Record<string, unknown>, reqOpts?: Omit<RequestOptions, "body">) =>
        request<Record<string, unknown>>("POST", "/api/v1/account/watch-progress", {
          target: "api",
          auth: "user",
          ...reqOpts,
          body,
        }),
      removeWatchProgress: (
        body: Record<string, unknown>,
        reqOpts?: Omit<RequestOptions, "body">,
      ) =>
        request<Record<string, unknown>>("POST", "/api/v1/account/watch-progress/remove", {
          target: "api",
          auth: "user",
          ...reqOpts,
          body,
        }),
    },

    site: {
      config: (section: SiteConfigSection, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", `/api/v1/site/${encodeURIComponent(section)}`, {
          target: "api",
          ...reqOpts,
        }),
      saveConfig: (
        section: SiteConfigSection,
        config: Record<string, unknown>,
        reqOpts?: Omit<RequestOptions, "body">,
      ) =>
        request<Record<string, unknown>>("POST", `/api/v1/site/${encodeURIComponent(section)}`, {
          target: "api",
          auth: "admin",
          ...reqOpts,
          body: { config },
        }),
    },

    plugin: {
      index: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/public/plugin", {
          target: "api",
          ...reqOpts,
        }),
      export: (format: PluginExportFormat, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/public/plugin/export/${encodeURIComponent(format)}`,
          { target: "api", ...reqOpts },
        ),
      archive: (reqOpts?: RequestOptions) =>
        binary("/api/public/plugin/archive.tar.gz", { target: "api", ...reqOpts }),
      file: (path: string, reqOpts?: RequestOptions) =>
        binary("/api/public/plugin/file", { target: "api", ...reqOpts, query: { path } }),
    },

    vfs: {
      info: (reqOpts?: RequestOptions) =>
        request<VfsInfoResponse>("GET", "/api/public/vfs/info", { target: "api", ...reqOpts }),
      stat: (path: string, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/v1/vfs/stat", {
          target: "api",
          ...reqOpts,
          query: { path },
        }),
      list: (path?: string, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/v1/vfs/list", {
          target: "api",
          ...reqOpts,
          query: path ? { path } : undefined,
        }),
      file: (path: string, reqOpts?: RequestOptions) =>
        binary("/api/v1/vfs/file", { target: "api", ...reqOpts, query: { path } }),
      query: (q: string, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/v1/vfs/query", {
          target: "api",
          ...reqOpts,
          query: { q },
        }),
    },

    cdn: {
      url: (path: string) => buildUrl(cdnBaseUrl, path).toString(),
      health: (reqOpts?: RequestOptions) => headMetadata("/health", { target: "cdn", ...reqOpts }),
      healthJson: (reqOpts?: RequestOptions) =>
        request<HealthResponse>("GET", "/health.json", { target: "cdn", ...reqOpts }),
      head: (path: string, reqOpts?: RequestOptions) =>
        headMetadata(path, { target: "cdn", ...reqOpts }),
      fetch: (path: string, opts?: RequestOptions & { range?: ByteRangeOptions | string }) => {
        const rangeHeader = formatRangeHeader(opts?.range);
        return binary(path, {
          target: "cdn",
          ...opts,
          headers: {
            ...opts?.headers,
            ...(rangeHeader ? { Range: rangeHeader } : {}),
          },
        });
      },
      wikiAssetUrl: (path: string) =>
        buildUrl(baseUrl, `/api/wiki-assets/${path.replace(/^\/+/, "")}`).toString(),
      extImageUrl: (path: string) =>
        buildUrl(baseUrl, `/api/ext-image/${path.replace(/^\/+/, "")}`).toString(),
    },

    media: {
      episodeVideoUrl: (id: number | string) =>
        buildUrl(baseUrl, `/api/episodes/${encodeURIComponent(String(id))}/video`).toString(),
      episodeVideoHead: (id: number | string, reqOpts?: RequestOptions) =>
        headMetadata(`/api/episodes/${encodeURIComponent(String(id))}/video`, reqOpts),
      episodeVideoRange: (
        id: number | string,
        range: ByteRangeOptions | string,
        reqOpts?: RequestOptions,
      ) => {
        const rangeHeader = formatRangeHeader(range);
        return binary(`/api/episodes/${encodeURIComponent(String(id))}/video`, {
          ...reqOpts,
          headers: {
            ...reqOpts?.headers,
            ...(rangeHeader ? { Range: rangeHeader } : {}),
          },
        });
      },
      videoProxyUrl: (sourceUrl: string) =>
        buildUrl(baseUrl, "/api/media/video", { source: sourceUrl }).toString(),
      interviewVideoUrl: (slug: string) =>
        buildUrl(baseUrl, `/api/interviews/video/${encodeURIComponent(slug)}`).toString(),
      episodeTimeline: (
        id: number | string,
        query?: { kind?: "frame" | "gif"; index?: number },
        reqOpts?: RequestOptions,
      ) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/episodes/${encodeURIComponent(String(id))}/timeline`,
          { ...reqOpts, query },
        ),
    },

    assets: {
      toriyamaSvgCatalog: (reqOpts?: RequestOptions) =>
        request<ToriyamaSvgCatalogResponse>("GET", "/api/assets/toriyama-svg", reqOpts),
      toriyamaSvgUrl: (
        asset: string,
        query?: {
          stars?: number;
          size?: number;
          variant?: string;
          name?: string;
          stroke?: number;
          color?: string;
          accent?: string;
        },
      ) =>
        buildUrl(
          baseUrl,
          `/api/assets/toriyama-svg/${encodeURIComponent(asset)}`,
          query,
        ).toString(),
      toriyamaSvg: (
        asset: string,
        query?: {
          stars?: number;
          size?: number;
          variant?: string;
          name?: string;
          stroke?: number;
          color?: string;
          accent?: string;
        },
        reqOpts?: RequestOptions,
      ) => binary(`/api/assets/toriyama-svg/${encodeURIComponent(asset)}`, { ...reqOpts, query }),
      cropUrl: (query: AssetCropQuery) => buildUrl(baseUrl, "/api/assets/crop", query).toString(),
      cropJson: (query: Omit<AssetCropQuery, "format">, reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/assets/crop", {
          ...reqOpts,
          query: { ...query, format: "json" },
        }),
      episodeClipUrl: (query: EpisodeClipQuery) =>
        buildUrl(baseUrl, "/api/assets/episode-clip", query).toString(),
      context: (query: AssetContextQuery, reqOpts?: RequestOptions) =>
        request<AssetContextBundleResponse>("GET", "/api/assets/context", { ...reqOpts, query }),
      composeUrl: (query: AssetComposeQuery) =>
        buildUrl(baseUrl, "/api/assets/compose", query).toString(),
      compose: (query: Omit<AssetComposeQuery, "format">, reqOpts?: RequestOptions) =>
        binary("/api/assets/compose", { ...reqOpts, query: { ...query, format: "svg" } }),
      composeJson: (query: Omit<AssetComposeQuery, "format">, reqOpts?: RequestOptions) =>
        request<AssetContextBundleResponse>("GET", "/api/assets/compose", {
          ...reqOpts,
          query: { ...query, format: "json" },
        }),
    },

    toriyamaIcons: (reqOpts?: RequestOptions) =>
      request<ToriyamaSvgCatalogResponse>("GET", "/api/assets/toriyama-svg", reqOpts),

    toriyamaIconSvg: (id: string, opts?: ToriyamaIconQuery, reqOpts?: RequestOptions) =>
      binary(`/api/assets/toriyama-svg/${encodeURIComponent(id)}`, { ...reqOpts, query: opts }),

    gallery: {
      search: (query?: GalleryQuery, reqOpts?: RequestOptions) =>
        request<GallerySearchResult>("GET", "/api/gallery", { ...reqOpts, query }),
    },

    protocols: (reqOpts?: RequestOptions) =>
      request<ProtocolsResponse>("GET", "/api/v1/protocols", { target: "api", ...reqOpts }),

    probeAsset: (url: string, opts?: { method?: "HEAD" | "GET" }, reqOpts?: RequestOptions) =>
      request<AssetProbeResponse>("POST", "/api/v1/assets/probe", {
        target: "api",
        ...reqOpts,
        body: { url, ...opts },
      }),

    dbCatalog: (reqOpts?: RequestOptions) =>
      request<DbCatalogResponse>("GET", "/api/catalog/db", reqOpts),

    publicDb: (reqOpts?: RequestOptions) =>
      request<DbCatalogResponse>("GET", "/api/catalog/db", reqOpts),

    mcp: {
      card: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/.well-known/mcp.json", reqOpts),
      call: mcpCall,
      initialize: (
        clientInfo: { name: string; version: string } = {
          name: "@aphrody/shenron-client",
          version: "1.4.7",
        },
        reqOpts?: Omit<RequestOptions, "body">,
      ) =>
        mcpCall(
          "initialize",
          {
            protocolVersion: "2025-03-26",
            capabilities: {},
            clientInfo,
          },
          reqOpts,
        ),
      listTools: (reqOpts?: Omit<RequestOptions, "body">) =>
        mcpCall<McpToolListResult>("tools/list", {}, reqOpts),
      callTool: (
        name: string,
        args: Record<string, unknown> = {},
        reqOpts?: Omit<RequestOptions, "body">,
      ) => mcpCall<McpToolCallResult>("tools/call", { name, arguments: args }, reqOpts),
      listResources: (reqOpts?: Omit<RequestOptions, "body">) =>
        mcpCall("resources/list", {}, reqOpts),
      readResource: (uri: string, reqOpts?: Omit<RequestOptions, "body">) =>
        mcpCall("resources/read", { uri }, reqOpts),
    },

    admin: {
      stats: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/stats/totals", { auth: "admin", ...reqOpts }),
      economyStats: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/economy/stats", {
          auth: "admin",
          ...reqOpts,
        }),
      bots: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/bots", { auth: "admin", ...reqOpts }),
      monitoring: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/health/monitoring", {
          auth: "admin",
          ...reqOpts,
        }),
      pipeline: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/admin/pipeline", {
          auth: "admin",
          ...reqOpts,
        }),
      moderation: (reqOpts?: RequestOptions) =>
        request<Record<string, unknown>>("GET", "/api/moderation/stats", {
          auth: "admin",
          ...reqOpts,
        }),
    },
  };
}

export type ShenronClient = ReturnType<typeof createShenronClient>;
