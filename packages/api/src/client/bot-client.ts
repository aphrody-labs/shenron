// SPDX-License-Identifier: Apache-2.0
/**
 * `@aphrody/shenron-api/bot-client` — typed HTTP client for `apps/bot` against
 * `apps/server` (`/api/internal/bot/*` and `/api/v1/*`).
 *
 * Runtime class: `pure` (standard Fetch API only; no `node:`, no `bun:`, no `process.`).
 */
import type { ProblemDetails } from "../http";

export interface BotApiClientOptions {
  /** Base origin of `apps/server` (e.g. `http://127.0.0.1:3000`). */
  baseUrl: string | URL;
  /** Shared secret matching `SHENRON_BOT_API_TOKEN` on `apps/server`. */
  token?: string | (() => string | null | undefined);
  /** Injectable fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof fetch;
  /** Per-request timeout in milliseconds (default 10 000 ms). */
  timeoutMs?: number;
  /** Optional custom User-Agent header. */
  userAgent?: string;
}

export type BotApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string; problem?: ProblemDetails };

export interface BotHealthResponse {
  ok: boolean;
  status: "ok" | "degraded";
  service: string;
  version: string;
  database: {
    configured: boolean;
    connected: boolean;
    latencyMs?: number;
  };
  timestamp: string;
}

export interface BotStatsResponse {
  counts: {
    episodes: number;
    movies: number;
    sagas: number;
    games: number;
    characters: number;
    timelineEvents: number;
    mangaVolumes: number;
    botUsers: number;
    activeTickets: number;
    activeGiveaways: number;
  };
  databaseConnected: boolean;
  timestamp: string;
}

export interface BotEpisodeSummary {
  id: number;
  slug: string | null;
  canonicalSlug: string;
  series: string;
  numberInSeries: number | null;
  title: string | null;
  titleJa: string | null;
  airDate: number | null;
  durationSec: number | null;
  image: string | null;
  frameCount: number;
  playable: boolean;
}

export interface BotEpisodesResponse {
  items: BotEpisodeSummary[];
  total: number;
  limit: number;
  offset: number;
  series: string | null;
}

export interface BotEpisodeSource {
  id: string;
  label: string;
  kind: "direct" | "hls" | "embed" | "official";
  url: string;
  lang: string;
  provider: string;
}

export interface BotEpisodeFrame {
  id: string;
  url: string;
  mirrorUrl: string | null;
  timecodeSec: number | null;
  width: number | null;
  height: number | null;
  caption: string | null;
  isNotable: boolean;
}

export interface BotEpisodeDetail extends BotEpisodeSummary {
  titleRomaji: string | null;
  synopsis: string | null;
  officialSourceUrl: string | null;
  sources: BotEpisodeSource[];
  subtitles: { lang: string; label: string; src: string }[];
  frames: BotEpisodeFrame[];
  timelineFrames: string[];
}

export interface BotGuildSettingsResponse {
  guildId: string;
  settings: Record<string, string>;
  updatedAt: number | null;
}

export interface BotSearchItem {
  kind: "episode" | "movie" | "saga" | "game" | "character" | "timeline" | "manga";
  id: number | string;
  title: string;
  subtitle: string | null;
  image: string | null;
  href: string;
}

export interface BotSearchResponse {
  query: string;
  total: number;
  items: BotSearchItem[];
}

export interface LiveCdnFrame {
  id: string;
  kind: "episode" | "movie" | "manga" | "game";
  title: string;
  subtitle: string | null;
  series: string;
  era: string;
  episodeNumber: number | null;
  timecodeSec: number | null;
  url: string;
  mirrorUrl: string | null;
  width: number;
  height: number;
  aspectRatio: string;
  href: string;
  isNotable: boolean;
  source: string;
}

export interface LiveFramesResponse {
  frames: LiveCdnFrame[];
  total: number;
  series: string | null;
  generatedAt: string;
}

export interface BotRpcResponse<T = unknown> {
  ok: boolean;
  action: string;
  result: T;
}

const DEFAULT_BOT_TIMEOUT_MS = 10_000;

function joinUrl(baseUrl: string | URL, path: string): URL {
  const base = new URL(String(baseUrl));
  const prefix = base.pathname.replace(/\/+$/, "");
  return new URL(`${prefix}${path}`, base.origin);
}

function appendQuery(url: URL, query?: Record<string, string | number | boolean | undefined | null>): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
}

function isProblemDetails(value: unknown): value is ProblemDetails {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as ProblemDetails).title === "string" &&
    typeof (value as ProblemDetails).status === "number" &&
    typeof (value as ProblemDetails).type === "string"
  );
}

export function createBotApiClient(options: BotApiClientOptions) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_BOT_TIMEOUT_MS;

  const resolveToken = (): string | null => {
    if (!options.token) return null;
    const raw = typeof options.token === "function" ? options.token() : options.token;
    const trimmed = raw?.trim();
    return trimmed ? trimmed : null;
  };

  async function request<T>(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    opts: {
      query?: Record<string, string | number | boolean | undefined | null>;
      body?: unknown;
      auth?: boolean;
    } = {},
  ): Promise<BotApiResult<T>> {
    const url = joinUrl(options.baseUrl, path);
    appendQuery(url, opts.query);
    const headers = new Headers({ Accept: "application/json, application/problem+json" });
    if (options.userAgent) headers.set("User-Agent", options.userAgent);
    if (opts.auth !== false) {
      const token = resolveToken();
      if (token) headers.set("Authorization", `Bearer ${token}`);
    }
    let body: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(opts.body);
    }

    const fetchFn = options.fetch ?? globalThis.fetch;
    try {
      const response = await fetchFn(url, {
        method,
        headers,
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await response.text();
      let parsed: unknown = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          if (response.ok) {
            return { ok: false, status: response.status, error: "Invalid JSON response" };
          }
        }
      }
      if (!response.ok) {
        if (isProblemDetails(parsed)) {
          return {
            ok: false,
            status: response.status,
            error: parsed.detail ?? parsed.title,
            problem: parsed,
          };
        }
        const message =
          parsed && typeof parsed === "object" && "error" in parsed && typeof (parsed as { error: unknown }).error === "string"
            ? (parsed as { error: string }).error
            : `HTTP ${response.status}`;
        return { ok: false, status: response.status, error: message };
      }
      return { ok: true, status: response.status, data: parsed as T };
    } catch (error) {
      const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      return { ok: false, status: 0, error: detail };
    }
  }

  return {
    request,
    health: () => request<BotHealthResponse>("GET", "/api/internal/bot/health"),
    stats: () => request<BotStatsResponse>("GET", "/api/internal/bot/stats"),
    episodes: (query?: { series?: string; q?: string; limit?: number; offset?: number }) =>
      request<BotEpisodesResponse>("GET", "/api/internal/bot/episodes", { query }),
    episode: (slugOrId: string | number) =>
      request<BotEpisodeDetail>(
        "GET",
        `/api/v1/episodes/${encodeURIComponent(String(slugOrId))}`,
        { auth: false },
      ),
    search: (query: { q: string; category?: string; limit?: number }) =>
      request<BotSearchResponse>("GET", "/api/internal/bot/search", { query }),
    getSettings: (guildId: string) =>
      request<BotGuildSettingsResponse>(
        "GET",
        `/api/internal/bot/settings/${encodeURIComponent(guildId)}`,
      ),
    updateSettings: (guildId: string, patch: Record<string, string | null>) =>
      request<BotGuildSettingsResponse>(
        "PUT",
        `/api/internal/bot/settings/${encodeURIComponent(guildId)}`,
        { body: { settings: patch } },
      ),
    framesLive: (query?: { series?: string; limit?: number; kind?: string }) =>
      request<LiveFramesResponse>("GET", "/api/v1/frames/live", { query, auth: false }),
    rpc: <T = unknown>(action: string, params: Record<string, unknown> = {}) =>
      request<BotRpcResponse<T>>("POST", "/api/internal/bot/rpc", {
        body: { action, params },
      }),
  };
}

export type BotApiClient = ReturnType<typeof createBotApiClient>;
