// SPDX-License-Identifier: Apache-2.0
import { singleton } from "tsyringe";
import { resolveSiteUrl, resolveTvUrl } from "@aphrody/shenron-config/public-urls";
import { BotPgRpcStore } from "./bot-pg-rpc";
import type {
  BotEpisodeDetail,
  BotEpisodesResponse,
  BotGuildSettingsResponse,
  BotHealthResponse,
  BotLeaderboardRow,
  BotRpcAction,
  BotRpcParams,
  BotRpcResult,
  BotSearchResponse,
  BotStatsResponse,
  BotUserProfile,
  CorpusSearchResult,
  GiveawayRecord,
  GuildSettingEntry,
  JailRecord,
  LevelRewardRow,
  LevelThresholdRow,
  ModerationSanctionRecord,
  RaceLevelRoleRow,
  TicketRecord,
} from "@aphrody/shenron-api/bot-client";

export type {
  BotEpisodeDetail,
  BotEpisodesResponse,
  BotGuildSettingsResponse,
  BotHealthResponse,
  BotLeaderboardRow,
  BotRpcAction,
  BotRpcParams,
  BotRpcResult,
  BotSearchResponse,
  BotStatsResponse,
  BotUserProfile,
  CorpusSearchResult,
  GiveawayRecord,
  GuildSettingEntry,
  JailRecord,
  LevelRewardRow,
  LevelThresholdRow,
  ModerationSanctionRecord,
  RaceLevelRoleRow,
  TicketRecord,
};

export type BackendHealth = BotHealthResponse;
export type BackendStats = BotStatsResponse;
export type BackendEpisode = BotEpisodeDetail;
export type BackendSearchResponse = BotSearchResponse;

export type BotGalleryMediaKind = "image" | "video" | "svg" | "community";
export type BotGallerySort = "relevance" | "newest" | "oldest" | "title_asc" | "title_desc";

export interface BotGalleryItem {
  id: string;
  title: string;
  titleJa?: string | null;
  kind: BotGalleryMediaKind;
  entityType: string;
  entityId: string;
  series: string;
  mimeType: string;
  thumbnailUrl: string;
  url: string;
  downloadUrl: string;
  contextUrl: string;
  composeUrl: string;
  tags: string[];
  author?: string | null;
  createdAt: string;
  score?: number;
}

export interface BotGalleryResponse {
  total: number;
  limit: number;
  offset: number;
  query: string;
  sort: BotGallerySort;
  counts: Record<BotGalleryMediaKind | "all", number>;
  items: BotGalleryItem[];
}

export interface BotAssetContextBundle {
  entity: {
    type: string;
    id: string;
    slug?: string;
    name: string;
    nameJa?: string | null;
    summary?: string | null;
    canonicalUrl: string;
  };
  assets: Array<{
    kind: string;
    url: string;
    mimeType?: string;
    label?: string;
  }>;
  render: {
    cardSvg: string;
    posterSvg: string;
    sheetSvg: string;
    embedCardSvg: string;
  };
}

export interface BotPublicDbCatalog {
  available: boolean;
  totalTables?: number;
  totalRows?: number;
  tables?: Array<{
    key: string;
    count: number;
    wikiPath: string;
    v1Path: string | null;
  }>;
  [key: string]: unknown;
}

export interface BotProtocolsInfo {
  service?: string;
  http?: {
    alpn?: string[];
    altSvc?: string;
    [key: string]: unknown;
  };
  downloaders?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * Full-TypeScript data & RPC client for `apps/bot`.
 *
 * Uses native `Bun.SQL` directly against PostgreSQL (`DATABASE_URL`, `bot.*` schema)
 * via {@link BotPgRpcStore} with an automatic in-memory fallback when `DATABASE_URL`
 * is unset (unit tests, dry runs). An HTTP transport mode is retained when
 * `SHENRON_BOT_TRANSPORT=http` or a custom `fetchImpl` is injected.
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
  siteUrl?: string;
  tvUrl?: string;
  token?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  databaseUrl?: string;
  transport?: "direct" | "http";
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
  private explicitSiteUrl?: string;
  private explicitTvUrl?: string;
  private explicitToken?: string;
  private explicitDatabaseUrl?: string;
  private explicitTransport?: "direct" | "http";
  private timeoutMs = DEFAULT_TIMEOUT_MS;
  private fetchImpl: typeof fetch = globalThis.fetch;
  private hasCustomFetch = false;
  private store?: BotPgRpcStore;

  static withOptions(options: BackendClientOptions = {}): BackendClient {
    const client = new BackendClient();
    client.explicitBaseUrl = options.baseUrl;
    client.explicitSiteUrl = options.siteUrl;
    client.explicitTvUrl = options.tvUrl;
    client.explicitToken = options.token;
    client.explicitDatabaseUrl = options.databaseUrl;
    client.explicitTransport = options.transport;
    client.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    if (options.fetchImpl) {
      client.fetchImpl = options.fetchImpl;
      client.hasCustomFetch = true;
    }
    return client;
  }

  private get useHttpTransport(): boolean {
    if (this.explicitTransport === "http") return true;
    if (this.explicitTransport === "direct") return false;
    if (this.hasCustomFetch) return true;
    return process.env.SHENRON_BOT_TRANSPORT === "http";
  }

  private getStore(): BotPgRpcStore {
    this.store ??= new BotPgRpcStore({ databaseUrl: this.explicitDatabaseUrl });
    return this.store;
  }

  get transportMode(): "postgres" | "memory" | "http" {
    if (this.useHttpTransport) return "http";
    return (this.explicitDatabaseUrl ?? process.env.DATABASE_URL ?? "").trim()
      ? "postgres"
      : "memory";
  }

  get baseUrl(): string {
    return normalizeBaseUrl(this.explicitBaseUrl);
  }

  get siteUrl(): string {
    return (this.explicitSiteUrl ?? resolveSiteUrl(process.env)).trim().replace(/\/+$/, "");
  }

  get tvUrl(): string {
    return (this.explicitTvUrl ?? resolveTvUrl(process.env)).trim().replace(/\/+$/, "");
  }

  async close(): Promise<void> {
    if (this.store) {
      await this.store.close();
      this.store = undefined;
    }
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
    const parsed = isJson ? await res.json().catch(() => null) : await res.text().catch(() => "");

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

  /** Public GET/HEAD request against `dragonballfr.com` (never forwards internal bot tokens). */
  async requestSite<T>(
    path: string,
    init: {
      query?: Record<string, string | number | boolean | undefined | null>;
      timeoutMs?: number;
    } = {},
  ): Promise<T> {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.siteUrl}${normalizedPath}`);
    if (init.query) {
      for (const [k, v] of Object.entries(init.query)) {
        if (v !== undefined && v !== null && String(v).length > 0) {
          url.searchParams.set(k, String(v));
        }
      }
    }

    const res = await this.fetchImpl(url.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(init.timeoutMs ?? this.timeoutMs),
    });

    const contentType = res.headers.get("content-type") ?? "";
    const isJson = contentType.includes("application/json") || contentType.includes("+json");
    const parsed = isJson ? await res.json().catch(() => null) : await res.text().catch(() => "");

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
        `Public Site API GET ${normalizedPath} failed (${res.status}): ${detail}`,
        res.status,
        normalizedPath,
        parsed,
      );
    }

    return parsed as T;
  }

  /** Generic typed RPC (direct `BotPgRpcStore` by default, or HTTP `/api/internal/bot/rpc`). */
  rpc<M extends BotRpcAction>(method: M, params?: BotRpcParams<M>): Promise<BotRpcResult<M>>;
  rpc<TResult = unknown>(method: string, params?: Record<string, unknown>): Promise<TResult>;
  async rpc<TResult = unknown>(
    method: string,
    params: Record<string, unknown> = {},
  ): Promise<TResult> {
    if (!this.useHttpTransport) {
      return (await this.getStore().rpc(method, params)) as TResult;
    }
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

  /** Safe RPC helper returning a fallback value on error or shape mismatch. */
  async rpcOr<TResult>(
    method: string,
    params: Record<string, unknown>,
    fallback: TResult,
  ): Promise<TResult> {
    try {
      const value = await this.rpc<TResult | null | undefined>(method, params);
      if (value === null || value === undefined) return fallback;
      if (Array.isArray(fallback) && !Array.isArray(value)) return fallback;
      return value;
    } catch {
      return fallback;
    }
  }

  // ── Health & Stats ──────────────────────────────────────────────────────

  health(): Promise<BotHealthResponse> {
    if (!this.useHttpTransport) return this.getStore().health();
    return this.request<BotHealthResponse>("/api/internal/bot/health");
  }

  stats(): Promise<BotStatsResponse> {
    if (!this.useHttpTransport) return this.getStore().stats();
    return this.request<BotStatsResponse>("/api/internal/bot/stats");
  }

  /** Rust Axum HTTP/3, FluxDown, and MangaDownloader capability discovery (`GET /api/v1/protocols`). */
  protocols(): Promise<BotProtocolsInfo> {
    return this.request<BotProtocolsInfo>("/api/v1/protocols");
  }

  // ── Public TV Gallery, Assets & Catalog ─────────────────────────────────

  readonly gallery = {
    search: (params?: {
      q?: string;
      kind?: BotGalleryMediaKind;
      series?: string;
      entity?: string;
      sort?: BotGallerySort;
      limit?: number;
      offset?: number;
    }) => this.requestSite<BotGalleryResponse>("/api/gallery", { query: params }),
    pageUrl: (q?: string) => {
      const url = new URL("/gallery", this.tvUrl);
      if (q?.trim()) url.searchParams.set("q", q.trim());
      return url.toString();
    },
  };

  readonly assets = {
    context: (params: {
      type?: string;
      id?: string | number;
      slug?: string;
      q?: string;
      src?: string;
      chapter?: string | number;
      page?: string | number;
    }) => this.requestSite<BotAssetContextBundle>("/api/assets/context", { query: params }),
    composeUrl: (params: {
      type?: string;
      id?: string | number;
      slug?: string;
      q?: string;
      layout?: "card" | "poster" | "sheet";
      theme?: string;
      embed?: boolean;
    }) => {
      const url = new URL("/api/assets/compose", this.siteUrl);
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && String(v).length > 0) {
          url.searchParams.set(k, k === "embed" ? (v ? "1" : "0") : String(v));
        }
      }
      return url.toString();
    },
    toriyamaSvgUrl: (
      asset: string,
      params?: Record<string, string | number | boolean | undefined>,
    ) => {
      const url = new URL(
        `/api/assets/toriyama-svg/${encodeURIComponent(asset.trim())}`,
        this.siteUrl,
      );
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          if (v !== undefined) url.searchParams.set(k, String(v));
        }
      }
      return url.toString();
    },
  };

  readonly catalog = {
    db: () => this.requestSite<BotPublicDbCatalog>("/api/catalog/db"),
  };

  // ── Episodes & Search ───────────────────────────────────────────────────

  readonly episodes = {
    list: (params?: { series?: string; limit?: number; offset?: number; q?: string }) =>
      !this.useHttpTransport
        ? this.getStore().listEpisodes(params)
        : this.request<BotEpisodesResponse>("/api/internal/bot/episodes", { query: params }),
    get: async (slugOrId: string | number) => {
      if (!this.useHttpTransport) {
        const ep = await this.getStore().getEpisode(slugOrId);
        if (!ep) {
          throw new BackendApiError(
            `Episode not found: ${slugOrId}`,
            404,
            `/api/v1/episodes/${slugOrId}`,
          );
        }
        return ep;
      }
      return this.request<BotEpisodeDetail>(
        `/api/v1/episodes/${encodeURIComponent(String(slugOrId))}`,
      );
    },
  };

  readonly wiki = {
    botSearch: (q: string, params?: { limit?: number; type?: string; lang?: string }) =>
      !this.useHttpTransport
        ? this.getStore().searchCatalog(q, params)
        : this.request<BotSearchResponse>("/api/internal/bot/search", {
            query: { q, ...params },
          }),
    ragSearch: (query: string, opts?: Record<string, unknown>) =>
      this.rpc<CorpusSearchResult>("rag.search", { query, ...opts }),
  };

  // ── Guild Settings ──────────────────────────────────────────────────────

  readonly settings = {
    list: async (
      guildId: string,
    ): Promise<{ settings?: Record<string, string>; entries?: GuildSettingEntry[] }> =>
      !this.useHttpTransport
        ? this.getStore().getGuildSettings(guildId)
        : this.request<{ settings?: Record<string, string>; entries?: GuildSettingEntry[] }>(
            `/api/internal/bot/settings/${encodeURIComponent(guildId)}`,
          ),
    set: (guildId: string, key: string, value: string) =>
      !this.useHttpTransport
        ? this.getStore().updateGuildSettings(guildId, { [key]: value })
        : this.request<{ ok: boolean }>(
            `/api/internal/bot/settings/${encodeURIComponent(guildId)}`,
            {
              method: "PUT",
              body: { key, value },
            },
          ),
    remove: (guildId: string, key: string) =>
      !this.useHttpTransport
        ? this.getStore().deleteGuildSetting(guildId, key)
        : this.request<{ ok: boolean }>(
            `/api/internal/bot/settings/${encodeURIComponent(guildId)}`,
            {
              method: "DELETE",
              query: { key },
            },
          ),
  };

  // ── XP & Levels ─────────────────────────────────────────────────────────

  readonly xp = {
    setXp: (userId: string, xp: number) => this.rpc<BotUserProfile>("xp.set", { userId, xp }),
    getThresholds: () => this.rpc<LevelThresholdRow[]>("xp.getThresholds"),
    saveThresholds: (rows: LevelThresholdRow[]) =>
      this.rpc<LevelThresholdRow[]>("xp.saveThresholds", { rows }),
    getRaceLevelRoles: () => this.rpc<RaceLevelRoleRow[]>("xp.getRaceLevelRoles"),
    getLevelRewards: () => this.rpc<LevelRewardRow[]>("xp.getLevelRewards"),
    removeLevelReward: (level: number) =>
      this.rpc<{ ok: boolean }>("xp.removeLevelReward", { level }),
  };

  // ── Economy ─────────────────────────────────────────────────────────────

  readonly economy = {
    ensureUser: (userId: string) => this.rpc<BotUserProfile>("economy.ensureUser", { userId }),
    removeZeni: (userId: string, amount: number, meta?: Record<string, unknown>) =>
      this.rpc<{ ok: boolean; balance: number }>("economy.removeZeni", {
        userId,
        amount,
        ...meta,
      }),
    setZeni: (userId: string, amount: number) =>
      this.rpc<{ balance: number }>("economy.setZeni", { userId, amount }),
  };

  // ── Giveaways ───────────────────────────────────────────────────────────

  readonly giveaways = {
    create: (input: Omit<GiveawayRecord, "id" | "ended" | "winnerIds">) =>
      this.rpc<GiveawayRecord>("giveaways.create", input as Record<string, unknown>),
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
  };
}

export function createBackendClient(options?: BackendClientOptions): BackendClient {
  return BackendClient.withOptions(options);
}
