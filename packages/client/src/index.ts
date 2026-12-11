// SPDX-License-Identifier: Apache-2.0
/**
 * `@aphrody/shenron-client` — complete zero-dependency typed API client for Shenron
 * (`dragonballfr.com` and `api.dragonballfr.com`).
 *
 * Never throws on network/HTTP/JSON errors: every method resolves to `ApiResult<T>`,
 * except `chat.stream()` which yields typed `ChatStreamEvent` frames.
 */
import type {
  ApiResult,
  ChatRequest,
  ChatStreamEvent,
  CrunchyrollResolveQuery,
  ErrorEnvelope,
  HealthResponse,
  HttpMethod,
  McpJsonRpcResponse,
  PaginatedResponse,
  PaginationQuery,
  QueryParams,
  RagContextResponse,
  RagSearchQuery,
  RagSearchResponse,
  ShenronClientOptions,
  SiteConfigSection,
  WikiCategoriesResponse,
  WikiCategory,
} from "./types";

export * from "./types";

export const DEFAULT_BASE_URL = "https://dragonballfr.com";
export const DEFAULT_API_BASE_URL = "https://api.dragonballfr.com";
export const DEFAULT_TIMEOUT_MS = 15_000;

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

export interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  auth?: "public" | "user" | "admin";
  signal?: AbortSignal;
  timeoutMs?: number;
}

export function createShenronClient(options: ShenronClientOptions = {}) {
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  const defaultTimeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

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
    const url = buildUrl(baseUrl, path, reqOpts.query);
    const headers = buildHeaders(reqOpts);
    let body: string | undefined;
    if (reqOpts.body !== undefined && method !== "GET" && method !== "HEAD") {
      if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      body = typeof reqOpts.body === "string" ? reqOpts.body : JSON.stringify(reqOpts.body);
    }

    let response: Response;
    try {
      response = await fetchFn(url, {
        method,
        headers,
        body,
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

    const text = method === "HEAD" ? "" : await response.text();
    let parsed: unknown = undefined;
    if (text.length > 0) {
      try {
        parsed = JSON.parse(text);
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
    const url = buildUrl(baseUrl, path, reqOpts.query);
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
    path: string,
    body: unknown,
    reqOpts: RequestOptions = {},
  ): AsyncGenerator<ChatStreamEvent, void, void> {
    const fetchFn = options.fetch ?? globalThis.fetch;
    const url = buildUrl(baseUrl, path, reqOpts.query);
    const headers = buildHeaders(reqOpts, "text/event-stream, application/json");
    headers.set("Content-Type", "application/json");
    const response = await fetchFn(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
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

  let mcpId = 1;

  return {
    request,
    binary,

    health: () => request<HealthResponse>("GET", "/api/v1/health"),
    siteHealth: () => request<HealthResponse>("GET", "/api/health"),
    siteReady: () => request<HealthResponse>("GET", "/api/health/ready"),
    localHealth: () => request<HealthResponse>("GET", "/api/local/health"),
    openApi: () => request<Record<string, unknown>>("GET", "/api/openapi.json"),
    publicStats: () => request<Record<string, unknown>>("GET", "/api/public/stats"),
    leaderboard: (query?: PaginationQuery) =>
      request<Record<string, unknown>>("GET", "/api/public/leaderboard", { query }),

    wiki: {
      categories: () => request<WikiCategoriesResponse>("GET", "/api/public/wiki/categories"),
      list: (category: WikiCategory | string, query?: PaginationQuery) =>
        request<PaginatedResponse>("GET", `/api/public/wiki/${encodeURIComponent(category)}`, {
          query,
        }),
      get: (category: WikiCategory | string, idOrSlug: string | number) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/public/wiki/${encodeURIComponent(category)}/${encodeURIComponent(String(idOrSlug))}`,
        ),
    },

    series: {
      list: () => request<Record<string, unknown>>("GET", "/api/v1/series"),
      get: (slugOrCode: string) =>
        request<Record<string, unknown>>("GET", `/api/v1/series/${encodeURIComponent(slugOrCode)}`),
    },

    episodes: {
      list: (query?: PaginationQuery & { series?: string }) =>
        request<PaginatedResponse>("GET", "/api/episodes", { query }),
      get: (idOrSlug: string | number) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/episodes/${encodeURIComponent(String(idOrSlug))}`,
        ),
      neighbors: (idOrSlug: string | number) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/v1/episodes/${encodeURIComponent(String(idOrSlug))}/neighbors`,
        ),
      timeline: (id: number | string, query?: { kind?: "frame" | "gif"; index?: number }) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/episodes/${encodeURIComponent(String(id))}/timeline`,
          { query },
        ),
    },

    movies: {
      list: (query?: PaginationQuery) =>
        request<PaginatedResponse>("GET", "/api/movies", { query }),
      get: (idOrSlug: string | number) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/movies/${encodeURIComponent(String(idOrSlug))}`,
        ),
    },

    manga: {
      list: (query?: PaginationQuery) =>
        request<Record<string, unknown>>("GET", "/api/manga", { query }),
      volumes: (query?: PaginationQuery) =>
        request<PaginatedResponse>("GET", "/api/v1/manga/volumes", { query }),
      chapters: (query?: PaginationQuery & { volumeId?: number }) =>
        request<PaginatedResponse>("GET", "/api/v1/manga/chapters", { query }),
      pages: (query?: PaginationQuery & { chapterId?: number }) =>
        request<PaginatedResponse>("GET", "/api/v1/manga/pages", { query }),
      search: (q: string, query?: PaginationQuery) =>
        request<Record<string, unknown>>("GET", "/api/manga/search", { query: { ...query, q } }),
    },

    databooks: {
      list: (query?: PaginationQuery) =>
        request<Record<string, unknown>>("GET", "/api/databooks", { query }),
    },

    canon: {
      check: (q?: string) =>
        request<Record<string, unknown>>("GET", "/api/canon", { query: q ? { q } : undefined }),
    },

    timeline: {
      list: (query?: PaginationQuery) =>
        request<Record<string, unknown>>("GET", "/api/timeline", { query }),
      events: (query?: PaginationQuery & { era?: string }) =>
        request<PaginatedResponse>("GET", "/api/v1/wiki/timeline/events", { query }),
      atlas: () => request<Record<string, unknown>>("GET", "/api/v1/wiki/timeline/atlas"),
    },

    crunchyroll: {
      series: () => request<Record<string, unknown>>("GET", "/api/crunchyroll/series"),
      seriesDetail: (series: string) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/crunchyroll/series/${encodeURIComponent(series)}`,
        ),
      resolve: (query: CrunchyrollResolveQuery) =>
        request<Record<string, unknown>>("GET", "/api/crunchyroll/resolve", { query }),
    },

    lexicon: {
      list: (query?: PaginationQuery & { kind?: string; lang?: string }) =>
        request<PaginatedResponse>("GET", "/api/public/lexicon", { query }),
      get: (idOrForm: string) =>
        request<Record<string, unknown>>(
          "GET",
          `/api/public/lexicon/${encodeURIComponent(idOrForm)}`,
        ),
    },

    rag: {
      search: (query: RagSearchQuery) =>
        request<RagSearchResponse>("GET", "/api/public/rag/search", { query }),
      context: (query: RagSearchQuery) =>
        request<RagContextResponse>("GET", "/api/public/rag/context", { query }),
    },

    search: (q: string, query?: PaginationQuery) =>
      request<Record<string, unknown>>("GET", "/api/search", { query: { ...query, q } }),

    chat: {
      models: () => request<Record<string, unknown>>("GET", "/api/v1/models"),
      send: (body: ChatRequest, reqOpts?: Omit<RequestOptions, "body">) =>
        request<Record<string, unknown>>("POST", "/api/v1/chat", {
          auth: "user",
          ...reqOpts,
          body,
        }),
      stream: (body: ChatRequest, reqOpts?: Omit<RequestOptions, "body">) =>
        streamSse("/api/v1/chat", { ...body, stream: true }, { auth: "user", ...reqOpts }),
      cancel: (streamId: string) =>
        request<Record<string, unknown>>(
          "POST",
          `/api/v1/chat/streams/${encodeURIComponent(streamId)}/cancel`,
          { auth: "user" },
        ),
    },

    memory: {
      list: (query?: PaginationQuery) =>
        request<Record<string, unknown>>("GET", "/api/v1/memory", { auth: "user", query }),
      delete: (id: string) =>
        request<Record<string, unknown>>(
          "POST",
          `/api/v1/memory/${encodeURIComponent(id)}/delete`,
          { auth: "user" },
        ),
      clear: () =>
        request<Record<string, unknown>>("POST", "/api/v1/memory/clear", { auth: "user" }),
    },

    account: {
      session: () =>
        request<Record<string, unknown>>("GET", "/api/v1/account/session", { auth: "user" }),
      favorites: () =>
        request<Record<string, unknown>>("GET", "/api/v1/account/favorites", { auth: "user" }),
      saveFavorites: (body: Record<string, unknown>) =>
        request<Record<string, unknown>>("POST", "/api/v1/account/favorites", {
          auth: "user",
          body,
        }),
      watchProgress: () =>
        request<Record<string, unknown>>("GET", "/api/v1/account/watch-progress", {
          auth: "user",
        }),
      saveWatchProgress: (body: Record<string, unknown>) =>
        request<Record<string, unknown>>("POST", "/api/v1/account/watch-progress", {
          auth: "user",
          body,
        }),
      removeWatchProgress: (body: Record<string, unknown>) =>
        request<Record<string, unknown>>("POST", "/api/v1/account/watch-progress/remove", {
          auth: "user",
          body,
        }),
    },

    site: {
      config: (section: SiteConfigSection) =>
        request<Record<string, unknown>>("GET", `/api/v1/site/${encodeURIComponent(section)}`),
      saveConfig: (section: SiteConfigSection, config: Record<string, unknown>) =>
        request<Record<string, unknown>>("POST", `/api/v1/site/${encodeURIComponent(section)}`, {
          auth: "admin",
          body: { config },
        }),
    },

    vfs: {
      info: () => request<Record<string, unknown>>("GET", "/api/public/vfs/info"),
      stat: (path: string) =>
        request<Record<string, unknown>>("GET", "/api/v1/vfs/stat", { query: { path } }),
      list: (path?: string) =>
        request<Record<string, unknown>>("GET", "/api/v1/vfs/list", {
          query: path ? { path } : undefined,
        }),
      file: (path: string) => binary("/api/v1/vfs/file", { query: { path } }),
      query: (q: string) =>
        request<Record<string, unknown>>("GET", "/api/v1/vfs/query", { query: { q } }),
    },

    mcp: {
      card: () => request<Record<string, unknown>>("GET", "/.well-known/mcp.json"),
      call: <T = unknown>(method: string, params: Record<string, unknown> = {}) =>
        request<McpJsonRpcResponse<T>>("POST", "/mcp", {
          headers: { Accept: "application/json, text/event-stream" },
          body: { jsonrpc: "2.0", id: mcpId++, method, params },
        }),
    },

    admin: {
      stats: () => request<Record<string, unknown>>("GET", "/api/stats/totals", { auth: "admin" }),
      economyStats: () =>
        request<Record<string, unknown>>("GET", "/api/economy/stats", { auth: "admin" }),
      bots: () => request<Record<string, unknown>>("GET", "/api/bots", { auth: "admin" }),
      monitoring: () =>
        request<Record<string, unknown>>("GET", "/api/health/monitoring", { auth: "admin" }),
      pipeline: () =>
        request<Record<string, unknown>>("GET", "/api/admin/pipeline", { auth: "admin" }),
      moderation: () =>
        request<Record<string, unknown>>("GET", "/api/moderation/stats", { auth: "admin" }),
    },
  };
}

export type ShenronClient = ReturnType<typeof createShenronClient>;
