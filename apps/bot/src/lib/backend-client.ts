// SPDX-License-Identifier: Apache-2.0
import { singleton } from "tsyringe";

/**
 * Pure HTTP client for `apps/server` (`/api/internal/bot/*` and `/api/v1/*`).
 *
 * `apps/bot` is a pure Discord Gateway client (ADR 0010): it never opens a
 * database connection, never embeds an HTTP server, and never imports SQL or
 * Redis drivers. All persistent state and wiki/media queries flow through this
 * client using Bearer authentication (`SHENRON_BOT_API_TOKEN`).
 */

export const DEFAULT_SHENRON_API_URL = "http://127.0.0.1:3000";
const DEFAULT_TIMEOUT_MS = 10_000;

export class BackendApiError extends Error {
  readonly status: number;
  readonly path: string;
  readonly body: unknown;

  constructor(message: string, status: number, path: string, body?: unknown) {
    super(message);
    this.name = "BackendApiError";
    this.status = status;
    this.path = path;
    this.body = body;
  }
}

export interface BackendClientOptions {
  baseUrl?: string;
  token?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface BackendHealth {
  ok: boolean;
  service?: string;
  status?: string;
  uptimeSec?: number;
  database?: string;
}

export interface BackendStats {
  users?: number;
  episodes?: number;
  characters?: number;
  ticketsOpen?: number;
  activeGiveaways?: number;
  [key: string]: unknown;
}

export interface BackendEpisode {
  id: number;
  slug?: string | null;
  series: string;
  number: number;
  titleFr?: string | null;
  titleEn?: string | null;
  titleJa?: string | null;
  synopsis?: string | null;
  airDate?: string | null;
  arc?: string | null;
  thumbnailUrl?: string | null;
  stills?: string[];
  sources?: Array<{
    provider?: string;
    label?: string;
    url: string;
    lang?: string;
    kind?: string;
  }>;
  [key: string]: unknown;
}

export interface BackendSearchHit {
  id?: string | number;
  type?: string;
  table?: string;
  title: string;
  snippet?: string;
  content?: string;
  url?: string;
  score?: number;
  source?: string;
  metadata?: Record<string, unknown>;
}

export interface BackendSearchResponse {
  query: string;
  hits: BackendSearchHit[];
  total?: number;
}

export interface GuildSettingEntry {
  key: string;
  value: string;
  updatedAt?: string | number | null;
}

export interface BotUserProfile {
  id: string;
  xp: number;
  level: number;
  zeni: number;
  race?: string | null;
  messagesCount?: number;
  voiceMinutes?: number;
  streak?: number;
  dailyAt?: number | null;
  equippedCard?: string | null;
  equippedBadge?: string | null;
  equippedColor?: string | null;
  equippedTitle?: string | null;
  equippedBanner?: string | null;
  [key: string]: unknown;
}

export interface GiveawayRecord {
  id: number;
  channelId: string;
  messageId?: string | null;
  prize: string;
  winnersCount: number;
  hostId: string;
  endsAt: number;
  ended: boolean;
  winnerIds?: string[] | null;
  requiredRoleId?: string | null;
  minLevel?: number | null;
  entriesCount?: number;
}

export interface ModerationSanctionRecord {
  id: number;
  userId: string;
  moderatorId: string;
  type: string;
  reason?: string | null;
  durationMs?: number | null;
  expiresAt?: number | null;
  active?: boolean;
  createdAt: number;
}

export interface JailRecord {
  id: number;
  userId: string;
  moderatorId: string;
  reason?: string | null;
  savedRoles: string[];
  expiresAt: number | null;
  releasedAt: number | null;
  createdAt: number;
}

export interface TicketRecord {
  id: number;
  channelId: string;
  userId: string;
  kind?: string | null;
  status: string;
  claimedBy?: string | null;
  subject?: string | null;
  createdAt: number;
  closedAt?: number | null;
}

function normalizeBaseUrl(raw?: string): string {
  const value = (raw ?? process.env.SHENRON_API_URL ?? DEFAULT_SHENRON_API_URL).trim();
  return value.replace(/\/+$/, "") || DEFAULT_SHENRON_API_URL;
}

function resolveToken(explicit?: string): string {
  return (explicit ?? process.env.SHENRON_BOT_API_TOKEN ?? "").trim();
}

@singleton()
export class BackendClient {
  private explicitBaseUrl?: string;
  private explicitToken?: string;
  private timeoutMs = DEFAULT_TIMEOUT_MS;
  private fetchImpl: typeof fetch = globalThis.fetch;

  static withOptions(options: BackendClientOptions = {}): BackendClient {
    const client = new BackendClient();
    client.explicitBaseUrl = options.baseUrl;
    client.explicitToken = options.token;
    client.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    client.fetchImpl = options.fetchImpl ?? globalThis.fetch;
    return client;
  }

  get baseUrl(): string {
    return normalizeBaseUrl(this.explicitBaseUrl);
  }

  private headers(extra?: Record<string, string>): Record<string, string> {
    const out: Record<string, string> = {
      Accept: "application/json",
      ...extra,
    };
    const token = resolveToken(this.explicitToken);
    if (token) {
      out.Authorization = `Bearer ${token}`;
    }
    return out;
  }

  async request<T>(
    path: string,
    init: {
      method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
      query?: Record<string, string | number | boolean | undefined | null>;
      body?: unknown;
      timeoutMs?: number;
    } = {},
  ): Promise<T> {
    const method = init.method ?? "GET";
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${normalizedPath}`);
    if (init.query) {
      for (const [k, v] of Object.entries(init.query)) {
        if (v !== undefined && v !== null) {
          url.searchParams.set(k, String(v));
        }
      }
    }

    const headers = this.headers(
      init.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    );
    const res = await this.fetchImpl(url.toString(), {
      method,
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(init.timeoutMs ?? this.timeoutMs),
    });

    const contentType = res.headers.get("content-type") ?? "";
    const isJson = contentType.includes("application/json") || contentType.includes("+json");
    const parsed = isJson
      ? await res.json().catch(() => null)
      : await res.text().catch(() => "");

    if (!res.ok) {
      const detail =
        typeof parsed === "object" && parsed !== null
          ? String(
              (parsed as Record<string, unknown>).detail ??
                (parsed as Record<string, unknown>).error ??
                (parsed as Record<string, unknown>).message ??
                res.statusText,
            )
          : String(parsed || res.statusText);
      throw new BackendApiError(
        `Backend API ${method} ${normalizedPath} failed (${res.status}): ${detail}`,
        res.status,
        normalizedPath,
        parsed,
      );
    }

    return parsed as T;
  }

  /** Generic typed RPC against `POST /api/internal/bot/rpc`. */
  async rpc<TResult = unknown>(
    method: string,
    params: Record<string, unknown> = {},
  ): Promise<TResult> {
    const res = await this.request<{ ok?: boolean; result?: TResult; data?: TResult } | TResult>(
      "/api/internal/bot/rpc",
      {
        method: "POST",
        body: { method, params },
      },
    );
    if (res && typeof res === "object") {
      const rec = res as Record<string, unknown>;
      if ("result" in rec) return rec.result as TResult;
      if ("data" in rec) return rec.data as TResult;
    }
    return res as TResult;
  }

  /** Safe RPC helper returning a fallback value when the backend is unreachable. */
  async rpcOr<TResult>(
    method: string,
    params: Record<string, unknown>,
    fallback: TResult,
  ): Promise<TResult> {
    try {
      const value = await this.rpc<TResult | null | undefined>(method, params);
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }

  // ── Health & Stats ──────────────────────────────────────────────────────

  health(): Promise<BackendHealth> {
    return this.request<BackendHealth>("/api/internal/bot/health");
  }

  publicHealth(): Promise<BackendHealth> {
    return this.request<BackendHealth>("/api/v1/health");
  }

  stats(): Promise<BackendStats> {
    return this.request<BackendStats>("/api/internal/bot/stats");
  }

  // ── Episodes & Public V1 Content ────────────────────────────────────────

  readonly episodes = {
    list: (params?: { series?: string; limit?: number; offset?: number; q?: string }) =>
      this.request<{ episodes?: BackendEpisode[]; items?: BackendEpisode[]; total?: number }>(
        "/api/internal/bot/episodes",
        { query: params },
      ),
    get: (slugOrId: string | number) =>
      this.request<BackendEpisode>(`/api/v1/episodes/${encodeURIComponent(String(slugOrId))}`),
    listPublic: (params?: { series?: string; limit?: number; offset?: number }) =>
      this.request<{ episodes?: BackendEpisode[]; items?: BackendEpisode[]; total?: number }>(
        "/api/v1/episodes",
        { query: params },
      ),
  };

  readonly wiki = {
    search: (q: string, params?: { limit?: number; type?: string; lang?: string }) =>
      this.request<BackendSearchResponse>("/api/v1/search", { query: { q, ...params } }),
    botSearch: (q: string, params?: { limit?: number; type?: string; lang?: string }) =>
      this.request<BackendSearchResponse>("/api/internal/bot/search", {
        query: { q, ...params },
      }),
    movies: (params?: { limit?: number }) =>
      this.request<Record<string, unknown>>("/api/v1/movies", { query: params }),
    sagas: (params?: { limit?: number }) =>
      this.request<Record<string, unknown>>("/api/v1/sagas", { query: params }),
    games: (params?: { limit?: number }) =>
      this.request<Record<string, unknown>>("/api/v1/games", { query: params }),
    characters: (params?: { limit?: number; q?: string }) =>
      this.request<Record<string, unknown>>("/api/v1/characters", { query: params }),
    timeline: () => this.request<Record<string, unknown>>("/api/v1/timeline"),
    ragSearch: (query: string, opts?: Record<string, unknown>) =>
      this.rpc<BackendSearchResponse>("rag.search", { query, ...opts }),
  };

  // ── Guild Settings ──────────────────────────────────────────────────────

  readonly settings = {
    list: (guildId: string) =>
      this.request<{ settings?: Record<string, string>; entries?: GuildSettingEntry[] }>(
        `/api/internal/bot/settings/${encodeURIComponent(guildId)}`,
      ),
    set: (guildId: string, key: string, value: string) =>
      this.request<{ ok: boolean }>(
        `/api/internal/bot/settings/${encodeURIComponent(guildId)}`,
        {
          method: "PUT",
          body: { key, value },
        },
      ),
    remove: (guildId: string, key: string) =>
      this.request<{ ok: boolean }>(
        `/api/internal/bot/settings/${encodeURIComponent(guildId)}`,
        {
          method: "DELETE",
          query: { key },
        },
      ),
  };

  // ── XP & Levels ─────────────────────────────────────────────────────────

  readonly xp = {
    getUser: (userId: string) => this.rpc<BotUserProfile | null>("xp.getUser", { userId }),
    addXp: (userId: string, amount: number, meta?: Record<string, unknown>) =>
      this.rpc<BotUserProfile>("xp.add", { userId, amount, ...meta }),
    setXp: (userId: string, xp: number) => this.rpc<BotUserProfile>("xp.set", { userId, xp }),
    leaderboard: (params?: { sortBy?: string; limit?: number; offset?: number }) =>
      this.rpc<BotUserProfile[]>("xp.leaderboard", params ?? {}),
    getThresholds: () =>
      this.rpc<Array<{ level: number; xp: number; roleId?: string }>>("xp.getThresholds"),
    saveThresholds: (rows: Array<{ level: number; xp: number; roleId?: string }>) =>
      this.rpc<Array<{ level: number; xp: number; roleId?: string }>>("xp.saveThresholds", {
        rows,
      }),
    getRaceLevelRoles: () =>
      this.rpc<Array<{ race: string; level: number; roleId: string }>>("xp.getRaceLevelRoles"),
    getLevelRewards: () =>
      this.rpc<Array<{ level: number; roleId: string }>>("xp.getLevelRewards"),
    setLevelReward: (level: number, roleId: string) =>
      this.rpc<{ ok: boolean }>("xp.setLevelReward", { level, roleId }),
    removeLevelReward: (level: number) =>
      this.rpc<{ ok: boolean }>("xp.removeLevelReward", { level }),
  };

  // ── Economy ─────────────────────────────────────────────────────────────

  readonly economy = {
    ensureUser: (userId: string) => this.rpc<BotUserProfile>("economy.ensureUser", { userId }),
    getBalance: (userId: string) => this.rpc<number>("economy.getBalance", { userId }),
    addZeni: (userId: string, amount: number, meta?: Record<string, unknown>) =>
      this.rpc<{ balance: number; capped?: boolean }>("economy.addZeni", {
        userId,
        amount,
        ...meta,
      }),
    removeZeni: (userId: string, amount: number, meta?: Record<string, unknown>) =>
      this.rpc<{ ok: boolean; balance: number }>("economy.removeZeni", {
        userId,
        amount,
        ...meta,
      }),
    setZeni: (userId: string, amount: number) =>
      this.rpc<{ balance: number }>("economy.setZeni", { userId, amount }),
    transfer: (fromUserId: string, toUserId: string, amount: number) =>
      this.rpc<{ ok: boolean; error?: string }>("economy.transfer", {
        fromUserId,
        toUserId,
        amount,
      }),
    listShop: (params?: Record<string, unknown>) =>
      this.rpc<Array<Record<string, unknown>>>("economy.listShop", params ?? {}),
    getInventory: (userId: string) =>
      this.rpc<Array<Record<string, unknown>>>("economy.getInventory", { userId }),
  };

  // ── Giveaways ───────────────────────────────────────────────────────────

  readonly giveaways = {
    create: (input: Omit<GiveawayRecord, "id" | "ended" | "winnerIds">) =>
      this.rpc<GiveawayRecord>("giveaways.create", input as Record<string, unknown>),
    get: (id: number) => this.rpc<GiveawayRecord | null>("giveaways.get", { id }),
    getByMessage: (messageId: string) =>
      this.rpc<GiveawayRecord | null>("giveaways.getByMessage", { messageId }),
    listDue: (nowMs: number) => this.rpc<GiveawayRecord[]>("giveaways.listDue", { nowMs }),
    toggleEntry: (giveawayId: number, userId: string) =>
      this.rpc<{ entered: boolean; count: number }>("giveaways.toggleEntry", {
        giveawayId,
        userId,
      }),
    listEntries: (giveawayId: number) =>
      this.rpc<string[]>("giveaways.listEntries", { giveawayId }),
    finish: (giveawayId: number, winnerIds: string[]) =>
      this.rpc<{ ok: boolean }>("giveaways.finish", { giveawayId, winnerIds }),
  };

  // ── Moderation & Jails ──────────────────────────────────────────────────

  readonly moderation = {
    recordSanction: (input: Omit<ModerationSanctionRecord, "id" | "createdAt">) =>
      this.rpc<ModerationSanctionRecord>(
        "moderation.recordSanction",
        input as Record<string, unknown>,
      ),
    listSanctions: (userId: string, limit = 25) =>
      this.rpc<ModerationSanctionRecord[]>("moderation.listSanctions", { userId, limit }),
    createJail: (input: Omit<JailRecord, "id" | "releasedAt" | "createdAt">) =>
      this.rpc<JailRecord>("moderation.createJail", input as Record<string, unknown>),
    releaseJail: (userId: string) =>
      this.rpc<JailRecord | null>("moderation.releaseJail", { userId }),
    getActiveJail: (userId: string) =>
      this.rpc<JailRecord | null>("moderation.getActiveJail", { userId }),
    listExpiredJails: (nowMs: number) =>
      this.rpc<JailRecord[]>("moderation.listExpiredJails", { nowMs }),
    logAction: (action: {
      type: string;
      userId?: string | null;
      targetId?: string | null;
      channelId?: string | null;
      details?: Record<string, unknown> | string | null;
    }) => this.rpc<{ ok: boolean }>("moderation.logAction", action as Record<string, unknown>),
  };

  // ── Tickets ─────────────────────────────────────────────────────────────

  readonly tickets = {
    create: (input: {
      channelId: string;
      userId: string;
      kind?: string | null;
      subject?: string | null;
    }) => this.rpc<TicketRecord>("tickets.create", input as Record<string, unknown>),
    getByChannel: (channelId: string) =>
      this.rpc<TicketRecord | null>("tickets.getByChannel", { channelId }),
    listOpen: (userId?: string) =>
      this.rpc<TicketRecord[]>("tickets.listOpen", userId ? { userId } : {}),
    close: (channelId: string, closedBy?: string) =>
      this.rpc<TicketRecord | null>("tickets.close", { channelId, closedBy }),
    claim: (channelId: string, staffId: string) =>
      this.rpc<TicketRecord | null>("tickets.claim", { channelId, staffId }),
  };
}

export function createBackendClient(options?: BackendClientOptions): BackendClient {
  return BackendClient.withOptions(options);
}

export const backendClient = new BackendClient();
