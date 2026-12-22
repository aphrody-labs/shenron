// SPDX-License-Identifier: Apache-2.0
/**
 * Native full-TypeScript PostgreSQL (`Bun.SQL`) + in-memory fallback store and
 * RPC dispatcher for `apps/bot`.
 *
 * Replaces the Rust `/api/internal/bot/*` HTTP hop with direct, strongly typed
 * `Bun.SQL` queries against PostgreSQL (`bot.*` schema) using `DATABASE_URL`,
 * falling back cleanly to in-memory state when `DATABASE_URL` is absent (tests).
 */
import { SQL } from "bun";
import {
  BOT_REDIS_KEYS,
  BOT_REDIS_TTL,
  closeBotRedis,
  redisDel,
  redisHashGetAll,
  redisHashSet,
} from "./redis";
import type {
  AchievementRow,
  AchievementTrigger,
  AdminGoalRow,
  AdminReportRow,
  AgentHomeSnapshot,
  AntiCheatDetection,
  AntiCheatSeverity,
  BanRow,
  BotEpisodeDetail,
  BotEpisodesResponse,
  BotGuildSettingsResponse,
  BotHealthResponse,
  BotLeaderboardRow,
  BotSearchItem,
  BotSearchResponse,
  BotStatsResponse,
  BotUserProfile,
  BotUserRow,
  CardThemeRow,
  CorpusSearchResult,
  CosmeticType,
  DiscordProfileRow,
  FusionRow,
  GiveawayRecord,
  GuildChannelMirrorRow,
  GuildMemberMirrorRow,
  GuildMirrorSnapshot,
  GuildRoleMirrorRow,
  IndexPoint,
  InventoryRow,
  InviteEntry,
  InviteStatsResponse,
  JailRecord,
  LevelRewardRow,
  LevelThresholdRow,
  MangaCandidateRow,
  MessageTemplate,
  PermissionRule,
  RaceLevelRoleRow,
  RagChunkDetails,
  ShopItemRow,
  TicketRecord,
  UrsafMode,
  UrsafNotice,
  WarnRow,
  WikiCharacterRecord,
  WikiCharacterWithRelations,
  WikiPlanetRecord,
  WikiRaceRecord,
} from "@aphrody/shenron-api/bot-client";
import {
  calculateLevelForXP,
  DEFAULT_LEVEL_THRESHOLDS,
  type LevelThreshold,
} from "@aphrody/shenron-config/xp";
import { XP_MAX } from "./xp";

const GUILD_PREFIX_FALLBACK = "default:";

interface MemoryBotState {
  guildSettings: Map<string, { settings: Record<string, string>; updatedAt: number }>;
  users: Map<string, BotUserRow & { lastVoteAt?: number; zenkaiUntilMs?: number }>;
  shopItems: Map<string, ShopItemRow>;
  inventory: InventoryRow[];
  fusions: FusionRow[];
  achievements: AchievementRow[];
  triggers: Map<string, AchievementTrigger>;
  levelRewards: Map<number, LevelRewardRow>;
  thresholds: LevelThreshold[];
  raceLevelRoles: RaceLevelRoleRow[];
  giveaways: Map<
    number,
    GiveawayRecord & { entries: Set<string>; title?: string; reward?: string }
  >;
  warns: WarnRow[];
  bans: BanRow[];
  jails: JailRecord[];
  tickets: Map<string, TicketRecord & { id: number }>;
  vocalTempo: Map<string, string>;
  vocalTempoBans: Map<string, Set<string>>;
  permissions: Map<string, PermissionRule>;
  templates: Map<string, MessageTemplate>;
  reports: AdminReportRow[];
  goals: AdminGoalRow[];
  flags: Array<{
    id: number;
    userId: string;
    code: string;
    severity: AntiCheatSeverity;
    reason: string;
    meta: Record<string, unknown>;
    status: string;
    createdAt: number;
  }>;
  inflation: IndexPoint[];
  ursafNotices: UrsafNotice[];
  invites: InviteEntry[];
  dmContacts: Map<
    string,
    {
      userId: string;
      username: string | null;
      displayName: string | null;
      allowed: boolean;
      firstSeenAt: number;
      lastSeenAt: number;
    }
  >;
  dmMessages: Array<{
    id: number;
    userId: string;
    direction: string;
    content: string;
    persona: string | null;
    messageId: string | null;
    readAt: number | null;
    createdAt: number;
  }>;
  discordProfiles: Map<string, DiscordProfileRow>;
  agentHomes: Map<string, AgentHomeSnapshot>;
  actionLogs: Array<{
    id: number;
    userId: string | null;
    moderatorId: string | null;
    action: string;
    reason: string | null;
    meta: string | null;
    createdAt: number;
  }>;
  cardThemes: CardThemeRow[];
  news: Array<Record<string, unknown>>;
  evalHistory: Array<Record<string, unknown>>;
  feedback: Array<Record<string, unknown>>;
  goldCases: Array<{ q: string; expectUrl: string[]; tags: string[] }>;
  scanlate: Map<number, MangaCandidateRow>;
  nextId: number;
}

function createMemoryBotState(): MemoryBotState {
  return {
    guildSettings: new Map(),
    users: new Map(),
    shopItems: new Map(),
    inventory: [],
    fusions: [],
    achievements: [],
    triggers: new Map(),
    levelRewards: new Map(),
    thresholds: [...DEFAULT_LEVEL_THRESHOLDS],
    raceLevelRoles: [],
    giveaways: new Map(),
    warns: [],
    bans: [],
    jails: [],
    tickets: new Map(),
    vocalTempo: new Map(),
    vocalTempoBans: new Map(),
    permissions: new Map(),
    templates: new Map(),
    reports: [],
    goals: [],
    flags: [],
    inflation: [],
    ursafNotices: [],
    invites: [],
    dmContacts: new Map(),
    dmMessages: [],
    discordProfiles: new Map(),
    agentHomes: new Map(),
    actionLogs: [],
    cardThemes: [],
    news: [],
    evalHistory: [],
    feedback: [],
    goldCases: [],
    scanlate: new Map(),
    nextId: 1,
  };
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : v == null ? fallback : String(v);
}

function optStr(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

function num(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : Number.NaN;
  return Number.isFinite(n) ? n : fallback;
}

function int(v: unknown, fallback = 0): number {
  return Math.trunc(num(v, fallback));
}

function parseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapUserRow(row: Record<string, unknown>): BotUserRow {
  return {
    id: str(row.id),
    xp: num(row.xp, 0),
    zeni: num(row.zeni, 0),
    zeniFrozen: row.zeni_frozen ? Number(row.zeni_frozen) !== 0 : false,
    messageCount: num(row.message_count, 0),
    totalVoiceMs: num(row.total_voice_ms, 0),
    race: optStr(row.race),
    lastLevelReached: row.last_level_reached != null ? num(row.last_level_reached) : null,
    currentLevelRoleId: optStr(row.current_level_role_id),
    equippedCard: optStr(row.equipped_card),
    equippedBadge: optStr(row.equipped_badge),
    equippedColor: optStr(row.equipped_color),
    equippedTitle: optStr(row.equipped_title),
    equippedBanner: optStr(row.equipped_banner),
    lastDailyQuestAt: row.last_daily_quest_at != null ? num(row.last_daily_quest_at) : null,
    dailyStreak: row.daily_streak != null ? num(row.daily_streak) : 0,
    lastMessageAt: row.last_message_at != null ? num(row.last_message_at) : null,
    lastRaceRegenAt: row.last_race_regen_at != null ? num(row.last_race_regen_at) : null,
    raceBoostUntil: row.race_boost_until != null ? num(row.race_boost_until) : null,
    createdAt: row.created_at != null ? num(row.created_at) : null,
    updatedAt: row.updated_at != null ? num(row.updated_at) : null,
  };
}

function mapUserProfile(row: BotUserRow, thresholds: readonly LevelThreshold[]): BotUserProfile {
  return {
    id: row.id,
    xp: row.xp,
    level: calculateLevelForXP(row.xp, thresholds),
    zeni: row.zeni,
    race: row.race ?? null,
    messagesCount: row.messageCount,
    voiceMinutes: Math.floor((row.totalVoiceMs ?? 0) / 60_000),
    streak: row.dailyStreak ?? 0,
    dailyAt: typeof row.lastDailyQuestAt === "number" ? row.lastDailyQuestAt : null,
    equippedCard: row.equippedCard ?? null,
    equippedBadge: row.equippedBadge ?? null,
    equippedColor: row.equippedColor ?? null,
    equippedTitle: row.equippedTitle ?? null,
    equippedBanner: row.equippedBanner ?? null,
  };
}

function mapGiveawayRow(row: Record<string, unknown>, entriesCount = 0): GiveawayRecord {
  const winnersCount = Math.max(1, int(row.winners ?? row.winnersCount, 1));
  const title = str(row.title ?? row.reward ?? row.prize, "Giveaway");
  return {
    id: int(row.id),
    channelId: str(row.channel_id ?? row.channelId),
    messageId: optStr(row.message_id ?? row.messageId),
    prize: title,
    title,
    reward: optStr(row.reward) ?? title,
    description: optStr(row.description),
    winnersCount,
    hostId: str(row.host_id ?? row.hostId),
    endsAt: num(row.ends_at ?? row.endsAt, Date.now()),
    ended: Boolean(Number(row.ended ?? 0)),
    winnerIds: parseJsonArray<string>(row.winner_ids ?? row.winnerIds),
    entriesCount,
  };
}

function mapTicketRecord(row: Record<string, unknown>): TicketRecord {
  const closed = Boolean(Number(row.closed ?? 0));
  return {
    id: int(row.id),
    channelId: str(row.channel_id ?? row.channelId),
    userId: str(row.owner_id ?? row.userId),
    kind: optStr(row.kind),
    status: closed ? "closed" : "open",
    claimedBy: null,
    subject: optStr(row.context ?? row.subject),
    createdAt: num(row.created_at ?? row.createdAt, Date.now()),
    closedAt: row.closed_at != null ? num(row.closed_at) : null,
  };
}

function mapReportRow(r: Record<string, unknown>): AdminReportRow {
  return {
    id: int(r.id),
    user_id: str(r.user_id),
    user_tag: str(r.user_tag),
    category: str(r.category),
    title: str(r.title),
    description: str(r.description),
    severity: str(r.severity),
    target_url: optStr(r.target_url),
    status: str(r.status),
    resolution_notes: optStr(r.resolution_notes),
    created_at: num(r.created_at),
    resolved_at: r.resolved_at != null ? num(r.resolved_at) : null,
  };
}

function mapGoalRow(r: Record<string, unknown>): AdminGoalRow {
  return {
    id: int(r.id),
    user_id: str(r.user_id),
    user_tag: str(r.user_tag),
    title: str(r.title),
    description: str(r.description),
    priority: str(r.priority),
    target_session: str(r.target_session),
    assigned_to: optStr(r.assigned_to),
    status: str(r.status),
    notes: optStr(r.notes),
    created_at: num(r.created_at),
    completed_at: r.completed_at != null ? num(r.completed_at) : null,
  };
}

async function ensurePgUser(sql: SQL, userId: string): Promise<Record<string, unknown>> {
  const now = Date.now();
  await sql`
    INSERT INTO bot.users (id, xp, zeni, message_count, total_voice_ms, daily_streak, zeni_frozen, created_at, updated_at)
    VALUES (${userId}, 0, 0, 0, 0, 0, 0, ${now}, ${now})
    ON CONFLICT (id) DO NOTHING
  `;
  const [row] = (await sql`SELECT * FROM bot.users WHERE id = ${userId} LIMIT 1`) as Record<
    string,
    unknown
  >[];
  return row ?? { id: userId, xp: 0, zeni: 0, message_count: 0 };
}

function ensureMemUser(mem: MemoryBotState, userId: string): BotUserRow {
  const existing = mem.users.get(userId);
  if (existing) return existing;
  const now = Date.now();
  const created: BotUserRow = {
    id: userId,
    xp: 0,
    zeni: 0,
    zeniFrozen: false,
    messageCount: 0,
    totalVoiceMs: 0,
    dailyStreak: 0,
    lastLevelReached: 0,
    createdAt: now,
    updatedAt: now,
  };
  mem.users.set(userId, created);
  return created;
}

const EQUIPPED_SQL_COLUMN: Record<CosmeticType, string> = {
  card: "equipped_card",
  badge: "equipped_badge",
  color: "equipped_color",
  title: "equipped_title",
  banner: "equipped_banner",
};

const CLAIM_SQL_COLUMN = {
  lastDailyQuestAt: "last_daily_quest_at",
  lastMessageAt: "last_message_at",
  lastRaceRegenAt: "last_race_regen_at",
} as const;

export interface BotPgRpcStoreOptions {
  databaseUrl?: string;
}

export class BotPgRpcStore {
  private readonly explicitDatabaseUrl?: string;
  private sql: SQL | null = null;
  private sqlInitAttempted = false;
  private readonly mem = createMemoryBotState();

  constructor(options: BotPgRpcStoreOptions = {}) {
    this.explicitDatabaseUrl = options.databaseUrl;
  }

  private getDatabaseUrl(): string | null {
    const raw = (this.explicitDatabaseUrl ?? process.env.DATABASE_URL ?? "").trim();
    return raw.length > 0 ? raw : null;
  }

  private getSql(): SQL | null {
    if (this.sql) return this.sql;
    if (this.sqlInitAttempted) return null;
    const url = this.getDatabaseUrl();
    if (!url) return null;
    this.sqlInitAttempted = true;
    try {
      this.sql = new SQL({ url, max: 10, idleTimeout: 30, connectionTimeout: 10 });
      return this.sql;
    } catch {
      return null;
    }
  }

  async close(): Promise<void> {
    const conn = this.sql;
    this.sql = null;
    this.sqlInitAttempted = false;
    closeBotRedis();
    if (conn) {
      await conn.close().catch(() => undefined);
    }
  }

  private async tryQuery<T>(
    fn: (sql: SQL) => Promise<T>,
    onFallback: () => T | Promise<T>,
  ): Promise<T> {
    const sql = this.getSql();
    if (!sql) return onFallback();
    return fn(sql);
  }

  private async loadThresholds(): Promise<LevelThreshold[]> {
    return this.tryQuery(
      async (sql) => {
        const rows = (await sql`
          SELECT value FROM bot.guild_settings
          WHERE key = 'xp.thresholds' OR key LIKE '%:xp.thresholds'
          ORDER BY updated_at DESC NULLS LAST LIMIT 1
        `) as Array<{ value?: string }>;
        const raw = rows[0]?.value;
        if (!raw) return [...DEFAULT_LEVEL_THRESHOLDS];
        const parsed = parseJsonArray<LevelThreshold>(raw);
        return parsed.length > 0 ? parsed : [...DEFAULT_LEVEL_THRESHOLDS];
      },
      () => this.mem.thresholds,
    );
  }

  // ── Health & Stats ──────────────────────────────────────────────────────

  async health(): Promise<BotHealthResponse> {
    const configured = Boolean(this.getDatabaseUrl());
    const sql = this.getSql();
    if (!sql) {
      return {
        ok: !configured,
        status: configured ? "degraded" : "ok",
        service: "shenron-bot-ts",
        version: "1.4.6",
        database: { configured, connected: false },
        timestamp: new Date().toISOString(),
      };
    }
    const started = performance.now();
    try {
      await sql`SELECT 1`;
      return {
        ok: true,
        status: "ok",
        service: "shenron-bot-ts",
        version: "1.4.6",
        database: {
          configured: true,
          connected: true,
          latencyMs: Math.round(performance.now() - started),
        },
        timestamp: new Date().toISOString(),
      };
    } catch {
      return {
        ok: false,
        status: "degraded",
        service: "shenron-bot-ts",
        version: "1.4.6",
        database: {
          configured: true,
          connected: false,
          latencyMs: Math.round(performance.now() - started),
        },
        timestamp: new Date().toISOString(),
      };
    }
  }

  async stats(): Promise<BotStatsResponse> {
    const countOf = async (sql: SQL, query: Promise<unknown>): Promise<number> => {
      try {
        const rows = (await query) as Array<{ c?: unknown }>;
        return num(rows[0]?.c, 0);
      } catch {
        return 0;
      }
    };
    return this.tryQuery<BotStatsResponse>(
      async (sql) => {
        const [
          episodes,
          movies,
          sagas,
          games,
          characters,
          timelineEvents,
          mangaVolumes,
          botUsers,
          activeTickets,
          activeGiveaways,
        ] = await Promise.all([
          countOf(sql, sql`SELECT count(*)::int AS c FROM bot.db_episodes WHERE visible = true`),
          countOf(sql, sql`SELECT count(*)::int AS c FROM bot.db_movies WHERE visible = true`),
          countOf(sql, sql`SELECT count(*)::int AS c FROM bot.db_sagas WHERE visible = true`),
          countOf(sql, sql`SELECT count(*)::int AS c FROM bot.db_games WHERE visible = true`),
          countOf(sql, sql`SELECT count(*)::int AS c FROM bot.db_characters WHERE visible = true`),
          countOf(
            sql,
            sql`SELECT count(*)::int AS c FROM bot.db_timeline_events WHERE visible = true`,
          ),
          countOf(
            sql,
            sql`SELECT count(*)::int AS c FROM bot.db_manga_volumes WHERE visible = true`,
          ),
          countOf(sql, sql`SELECT count(*)::int AS c FROM bot.users`),
          countOf(sql, sql`SELECT count(*)::int AS c FROM bot.tickets WHERE closed = 0`),
          countOf(sql, sql`SELECT count(*)::int AS c FROM bot.giveaways WHERE ended = 0`),
        ]);
        return {
          counts: {
            episodes,
            movies,
            sagas,
            games,
            characters,
            timelineEvents,
            mangaVolumes,
            botUsers,
            activeTickets,
            activeGiveaways,
          },
          databaseConnected: true,
          timestamp: new Date().toISOString(),
        };
      },
      () => ({
        counts: {
          episodes: 0,
          movies: 0,
          sagas: 0,
          games: 0,
          characters: 0,
          timelineEvents: 0,
          mangaVolumes: 0,
          botUsers: this.mem.users.size,
          activeTickets: [...this.mem.tickets.values()].filter((t) => t.status === "open").length,
          activeGiveaways: [...this.mem.giveaways.values()].filter((g) => !g.ended).length,
        },
        databaseConnected: false,
        timestamp: new Date().toISOString(),
      }),
    );
  }

  // ── Guild Settings (unprefixed base + per-guild overlay) ────────────────

  async getGuildSettings(guildId: string): Promise<BotGuildSettingsResponse> {
    const prefix = `${guildId}:`;
    const cacheKey = BOT_REDIS_KEYS.guildSettings(guildId);
    return this.tryQuery(
      async (sql) => {
        const cached = await redisHashGetAll(cacheKey);
        if (cached) {
          return { guildId, settings: cached, updatedAt: Date.now() };
        }
        const rows = (await sql`
          SELECT key, value, updated_at
          FROM bot.guild_settings
          WHERE key NOT LIKE '%:%' OR key LIKE ${`${prefix}%`}
        `) as Array<{ key: string; value: string | null; updated_at: number | null }>;
        const settings: Record<string, string> = {};
        let updatedAt: number | null = null;
        // Pass 1: unprefixed mono-guild base settings (157 production keys)
        for (const row of rows) {
          if (row.key.includes(":")) continue;
          if (row.value !== null) settings[row.key] = row.value;
          if (row.updated_at && (!updatedAt || Number(row.updated_at) > updatedAt)) {
            updatedAt = Number(row.updated_at);
          }
        }
        // Pass 2: explicit guild-prefixed overrides
        for (const row of rows) {
          if (!row.key.startsWith(prefix)) continue;
          const shortKey = row.key.slice(prefix.length);
          if (row.value !== null) settings[shortKey] = row.value;
          if (row.updated_at && (!updatedAt || Number(row.updated_at) > updatedAt)) {
            updatedAt = Number(row.updated_at);
          }
        }
        await redisHashSet(cacheKey, settings, BOT_REDIS_TTL.settingsSec);
        return { guildId, settings, updatedAt };
      },
      () => {
        const entry = this.mem.guildSettings.get(guildId);
        return {
          guildId,
          settings: { ...entry?.settings },
          updatedAt: entry?.updatedAt ?? null,
        };
      },
    );
  }

  async updateGuildSettings(
    guildId: string,
    patch: Record<string, string | null>,
  ): Promise<BotGuildSettingsResponse> {
    const nowMs = Date.now();
    const prefix = `${guildId}:`;
    return this.tryQuery(
      async (sql) => {
        for (const [k, v] of Object.entries(patch)) {
          const prefixedKey = `${prefix}${k}`;
          if (v === null) {
            await sql`DELETE FROM bot.guild_settings WHERE key = ${k} OR key = ${prefixedKey}`;
          } else {
            await sql`
              INSERT INTO bot.guild_settings (key, value, updated_at)
              VALUES (${k}, ${v}, ${nowMs})
              ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
            `;
            await sql`DELETE FROM bot.guild_settings WHERE key = ${prefixedKey}`;
          }
        }
        await redisDel(BOT_REDIS_KEYS.guildSettings(guildId));
        return this.getGuildSettings(guildId);
      },
      () => {
        const current = this.mem.guildSettings.get(guildId)?.settings ?? {};
        const next = { ...current };
        for (const [k, v] of Object.entries(patch)) {
          if (v === null) delete next[k];
          else next[k] = v;
        }
        this.mem.guildSettings.set(guildId, { settings: next, updatedAt: nowMs });
        return { guildId, settings: { ...next }, updatedAt: nowMs };
      },
    );
  }

  async deleteGuildSetting(guildId: string, key: string): Promise<{ ok: boolean }> {
    await this.updateGuildSettings(guildId, { [key]: null });
    return { ok: true };
  }

  // ── Episodes & Search ───────────────────────────────────────────────────

  async listEpisodes(params?: {
    series?: string;
    limit?: number;
    offset?: number;
    q?: string;
  }): Promise<BotEpisodesResponse> {
    const limit = Math.min(100, Math.max(1, int(params?.limit, 25)));
    const offset = Math.max(0, int(params?.offset, 0));
    const series = optStr(params?.series);
    const q = optStr(params?.q);
    return this.tryQuery(
      async (sql) => {
        const pattern = q ? `%${q}%` : null;
        const rows = (await sql`
          SELECT id, slug, series, number_in_series, title, title_ja, air_date, duration_sec, image, frames, video_url, stream_url, streams
          FROM bot.db_episodes
          WHERE visible = true
            AND (${series}::text IS NULL OR upper(series) = upper(${series}))
            AND (${pattern}::text IS NULL OR title ILIKE ${pattern} OR title_ja ILIKE ${pattern} OR slug ILIKE ${pattern})
          ORDER BY series ASC, number_in_series ASC NULLS LAST, id ASC
          LIMIT ${limit} OFFSET ${offset}
        `) as Record<string, unknown>[];
        const [cnt] = (await sql`
          SELECT count(*)::int AS c FROM bot.db_episodes
          WHERE visible = true
            AND (${series}::text IS NULL OR upper(series) = upper(${series}))
            AND (${pattern}::text IS NULL OR title ILIKE ${pattern} OR title_ja ILIKE ${pattern} OR slug ILIKE ${pattern})
        `) as Array<{ c?: number }>;
        return {
          items: rows.map((r) => ({
            id: int(r.id),
            slug: optStr(r.slug),
            canonicalSlug: str(r.slug ?? r.id),
            series: str(r.series),
            numberInSeries: r.number_in_series != null ? int(r.number_in_series) : null,
            title: optStr(r.title),
            titleJa: optStr(r.title_ja),
            airDate: r.air_date != null ? num(r.air_date) : null,
            durationSec: r.duration_sec != null ? int(r.duration_sec) : null,
            image: optStr(r.image),
            frameCount: Array.isArray(r.frames) ? r.frames.length : 0,
            playable: Boolean(r.video_url || r.stream_url || r.streams),
          })),
          total: num(cnt?.c, rows.length),
          limit,
          offset,
          series,
        };
      },
      () => ({ items: [], total: 0, limit, offset, series }),
    );
  }

  async getEpisode(slugOrId: string | number): Promise<BotEpisodeDetail> {
    const token = String(slugOrId).trim();
    const numericId = /^\d+$/.test(token) ? Number(token) : -1;
    return this.tryQuery(
      async (sql) => {
        const [r] = (await sql`
          SELECT id, slug, series, number_in_series, title, title_ja, title_romaji, air_date, duration_sec,
                 synopsis, synopsis_fr, official_source_url, image, frames, subtitles, video_url, stream_url, streams
          FROM bot.db_episodes
          WHERE visible = true AND (slug = ${token} OR id = ${numericId})
          LIMIT 1
        `) as Record<string, unknown>[];
        if (!r) throw new Error(`Episode not found: ${token}`);
        return {
          id: int(r.id),
          slug: optStr(r.slug),
          canonicalSlug: str(r.slug ?? r.id),
          series: str(r.series),
          numberInSeries: r.number_in_series != null ? int(r.number_in_series) : null,
          title: optStr(r.title),
          titleJa: optStr(r.title_ja),
          titleRomaji: optStr(r.title_romaji),
          airDate: r.air_date != null ? num(r.air_date) : null,
          durationSec: r.duration_sec != null ? int(r.duration_sec) : null,
          synopsis: optStr(r.synopsis_fr) ?? optStr(r.synopsis),
          officialSourceUrl: optStr(r.official_source_url),
          image: optStr(r.image),
          frameCount: Array.isArray(r.frames) ? r.frames.length : 0,
          playable: Boolean(r.video_url || r.stream_url || r.streams),
          sources: [],
          subtitles: parseJsonArray<{ lang: string; label: string; src: string }>(r.subtitles),
          frames: [],
          timelineFrames: [],
        };
      },
      () => {
        throw new Error(`Episode not found: ${token}`);
      },
    );
  }

  async searchCatalog(
    q: string,
    opts?: { limit?: number; category?: string },
  ): Promise<BotSearchResponse> {
    const query = q.trim();
    const limit = Math.min(50, Math.max(1, int(opts?.limit, 15)));
    if (!query) return { query, total: 0, items: [] };
    return this.tryQuery(
      async (sql) => {
        const pattern = `%${query}%`;
        const [chars, eps, sagas] = await Promise.all([
          sql`
            SELECT id, slug, name, race, image FROM bot.db_characters
            WHERE visible = true AND (name ILIKE ${pattern} OR name_ja ILIKE ${pattern} OR slug ILIKE ${pattern})
            ORDER BY id ASC LIMIT ${limit}
          ` as Promise<Record<string, unknown>[]>,
          sql`
            SELECT id, slug, series, number_in_series, title, image FROM bot.db_episodes
            WHERE visible = true AND (title ILIKE ${pattern} OR title_ja ILIKE ${pattern} OR slug ILIKE ${pattern})
            ORDER BY id ASC LIMIT ${Math.max(1, Math.floor(limit / 2))}
          ` as Promise<Record<string, unknown>[]>,
          sql`
            SELECT id, slug, name, series, image FROM bot.db_sagas
            WHERE visible = true AND (name ILIKE ${pattern} OR slug ILIKE ${pattern})
            ORDER BY id ASC LIMIT ${Math.max(1, Math.floor(limit / 3))}
          ` as Promise<Record<string, unknown>[]>,
        ]);
        const items: BotSearchItem[] = [
          ...chars.map((r) => ({
            kind: "character" as const,
            id: int(r.id),
            title: str(r.name),
            subtitle: optStr(r.race),
            image: optStr(r.image),
            href: `/wiki/characters/${str(r.slug ?? r.id)}`,
          })),
          ...eps.map((r) => ({
            kind: "episode" as const,
            id: int(r.id),
            title: str(r.title, `Épisode ${r.number_in_series ?? r.id}`),
            subtitle: optStr(r.series),
            image: optStr(r.image),
            href: `/tv/episodes/${str(r.slug ?? r.id)}`,
          })),
          ...sagas.map((r) => ({
            kind: "saga" as const,
            id: int(r.id),
            title: str(r.name),
            subtitle: optStr(r.series),
            image: optStr(r.image),
            href: `/wiki/sagas/${str(r.slug ?? r.id)}`,
          })),
        ].slice(0, limit);
        return { query, total: items.length, items };
      },
      () => ({ query, total: 0, items: [] }),
    );
  }

  async ragSearch(query: string, limit = 8): Promise<CorpusSearchResult> {
    const q = query.trim();
    const max = Math.min(50, Math.max(1, int(limit, 8)));
    if (!q) return { query: q, total: 0, hits: [] };
    return this.tryQuery<CorpusSearchResult>(
      async (sql) => {
        const pattern = `%${q}%`;
        const chars = (await sql`
          SELECT id, slug, name, race, description
          FROM bot.db_characters
          WHERE visible = true AND (name ILIKE ${pattern} OR description ILIKE ${pattern} OR name_ja ILIKE ${pattern})
          ORDER BY id ASC LIMIT ${max}
        `) as Record<string, unknown>[];
        const hits = chars.map((c, idx) => ({
          id: str(c.id),
          kind: "character",
          title: str(c.name),
          url: `/wiki/characters/${str(c.slug ?? c.id)}`,
          source: "character",
          snippet: str(c.description, `${str(c.name)} (${str(c.race, "Dragon Ball")})`).slice(
            0,
            400,
          ),
          score: Math.max(0.1, 1 - idx * 0.05),
        }));
        return { query: q, total: hits.length, hits };
      },
      () => ({ query: q, total: 0, hits: [] }),
    );
  }

  // ── Full RPC Dispatcher ─────────────────────────────────────────────────

  async rpc(action: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const mem = this.mem;

    switch (action) {
      case "ping":
        return { pong: true, runtime: "bun-ts", timestamp: new Date().toISOString() };
      case "stats":
        return this.stats();
      case "rag.search": {
        const q =
          typeof params.query === "string"
            ? params.query
            : typeof params.q === "string"
              ? params.q
              : "";
        const limit = typeof params.limit === "number" ? params.limit : 10;
        return this.ragSearch(q, limit);
      }
      case "rag.getChunk": {
        const rowid = int(params.rowid, 0);
        if (rowid < 1) return null;
        return this.tryQuery<RagChunkDetails | null>(
          async (sql) => {
            const [c] = (await sql`
              SELECT id, name, slug, description, race FROM bot.db_characters
              WHERE id = ${rowid} AND visible = true LIMIT 1
            `) as Array<Record<string, unknown>>;
            if (!c) return null;
            return {
              rowid,
              title: str(c.name),
              url: `/wiki/characters/${str(c.slug ?? c.id)}`,
              kind: "character",
              snippet: str(c.description, `${str(c.name)} (${str(c.race, "Dragon Ball")})`),
              entity: str(c.name),
            };
          },
          () => null,
        );
      }
      case "wiki.lookup": {
        const q = str(params.q);
        const category = typeof params.category === "string" ? params.category : undefined;
        const limit = typeof params.limit === "number" ? params.limit : 10;
        return this.searchCatalog(q, { category, limit });
      }
      case "guild.settings.get": {
        const guildId = str(params.guildId);
        if (!guildId) throw new Error("guildId is required");
        await redisDel(BOT_REDIS_KEYS.guildSettings(guildId));
        return this.getGuildSettings(guildId);
      }
      case "guild.settings.set": {
        const guildId = str(params.guildId);
        const settings =
          params.settings && typeof params.settings === "object"
            ? (params.settings as Record<string, string | null>)
            : null;
        if (!guildId || !settings) throw new Error("guildId and settings are required");
        return this.updateGuildSettings(guildId, settings);
      }

      // ── XP & Users ──────────────────────────────────────────────────────
      case "xp.getUser":
      case "xp.findUser":
      case "economy.getUser": {
        const userId = str(params.userId);
        if (!userId) return null;
        const thresholds = await this.loadThresholds();
        return this.tryQuery(
          async (sql) => {
            const [row] =
              (await sql`SELECT * FROM bot.users WHERE id = ${userId} LIMIT 1`) as Record<
                string,
                unknown
              >[];
            if (!row) return null;
            const mapped = mapUserRow(row);
            const [zenkaiRow] = (await sql`
              SELECT value FROM bot.guild_settings
              WHERE key = ${`${GUILD_PREFIX_FALLBACK}xp.zenkai.${userId}`} OR key = ${`xp.zenkai.${userId}`}
              ORDER BY updated_at DESC NULLS LAST LIMIT 1
            `) as Array<{ value?: string }>;
            if (zenkaiRow?.value) {
              const ms = num(zenkaiRow.value, 0);
              if (ms > 0) mapped.zenkaiUntil = ms;
            }
            return action === "xp.getUser" ? mapUserProfile(mapped, thresholds) : mapped;
          },
          () => {
            const u = mem.users.get(userId);
            if (!u) return null;
            return action === "xp.getUser" ? mapUserProfile(u, thresholds) : u;
          },
        );
      }

      case "economy.ensureUser": {
        const userId = str(params.userId);
        if (!userId) throw new Error("userId is required");
        const thresholds = await this.loadThresholds();
        return this.tryQuery(
          async (sql) => mapUserProfile(mapUserRow(await ensurePgUser(sql, userId)), thresholds),
          () => mapUserProfile(ensureMemUser(mem, userId), thresholds),
        );
      }

      case "profileSync.listUpdatedUsers": {
        const sinceMs = Math.max(0, num(params.sinceMs, 0));
        const limit = Math.min(100, Math.max(1, num(params.limit, 50)));
        return this.tryQuery(
          async (sql) => {
            const rows = (await sql`
              SELECT id, equipped_card, equipped_badge, equipped_color, equipped_title, equipped_banner, updated_at
              FROM bot.users
              WHERE updated_at IS NOT NULL AND updated_at > ${sinceMs}
              ORDER BY updated_at ASC
              LIMIT ${limit}
            `) as Array<Record<string, unknown>>;
            return rows.map((r) => ({
              userId: str(r.id),
              equippedCard: optStr(r.equipped_card),
              equippedBadge: optStr(r.equipped_badge),
              equippedColor: optStr(r.equipped_color),
              equippedTitle: optStr(r.equipped_title),
              equippedBanner: optStr(r.equipped_banner),
              updatedAt: num(r.updated_at, 0),
            }));
          },
          () =>
            [...mem.users.values()]
              .filter((u) => num(u.updatedAt, 0) > sinceMs)
              .sort((a, b) => num(a.updatedAt, 0) - num(b.updatedAt, 0))
              .slice(0, limit)
              .map((u) => ({
                userId: u.id,
                equippedCard: u.equippedCard ?? null,
                equippedBadge: u.equippedBadge ?? null,
                equippedColor: u.equippedColor ?? null,
                equippedTitle: u.equippedTitle ?? null,
                equippedBanner: u.equippedBanner ?? null,
                updatedAt: num(u.updatedAt, 0),
              })),
        );
      }

      case "profileSync.getCustomCardBg": {
        const userId = str(params.userId);
        if (!userId) return null;
        const identity = `d:${userId}`;
        return this.tryQuery(
          async (sql) => {
            const [row] = (await sql`
              SELECT prefs FROM public.user_preferences
              WHERE identity = ${identity}
              LIMIT 1
            `) as Array<{ prefs?: Record<string, unknown> | string | null }>;
            let prefsObj: Record<string, unknown> | null = null;
            if (typeof row?.prefs === "string") {
              try {
                const parsed = JSON.parse(row.prefs);
                if (parsed && typeof parsed === "object")
                  prefsObj = parsed as Record<string, unknown>;
              } catch {}
            } else if (row?.prefs && typeof row.prefs === "object") {
              prefsObj = row.prefs;
            }
            const raw = prefsObj?.profileCardBg;
            if (!raw || typeof raw !== "object") return null;
            const bg = raw as Record<string, unknown>;
            const mediaKey = typeof bg.mediaKey === "string" ? bg.mediaKey.trim() : "";
            const imageUrl = typeof bg.imageUrl === "string" ? bg.imageUrl.trim() : "";
            if (!mediaKey || !imageUrl) return null;
            return {
              mediaKey,
              imageUrl,
              title: typeof bg.title === "string" ? bg.title : null,
              cropX: num(bg.cropX, 50),
              cropY: num(bg.cropY, 50),
              zoom: num(bg.zoom, 1.15),
              opacity: num(bg.opacity, 0.55),
              flipX: Boolean(bg.flipX),
              filter: typeof bg.filter === "string" ? bg.filter : "none",
            };
          },
          () => null,
        );
      }

      case "profileSync.getCardPrefs": {
        const userId = str(params.userId);
        if (!userId) return null;
        const identity = `d:${userId}`;
        const raceLabelFor = (raw: string | null | undefined): string | null => {
          const s = (raw ?? "").trim();
          if (!s) return null;
          const lower = s
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
          if (lower.includes("saiyan")) return "Saiyans";
          if (
            lower.includes("froid") ||
            lower.includes("frost") ||
            lower.includes("freezer") ||
            lower.includes("frieza")
          )
            return "Démons du Froid";
          if (lower.includes("namek")) return "Nameks";
          if (lower.includes("humain") || lower.includes("terrien") || lower.includes("human"))
            return "Terriens";
          if (lower.includes("cyborg") || lower.includes("android")) return "Cyborgs";
          if (lower.includes("majin") || lower.includes("buu") || lower.includes("boo"))
            return "Majins";
          if (
            lower.includes("dieu") ||
            lower.includes("divin") ||
            lower.includes("god") ||
            lower.includes("kaio")
          )
            return "Divinités";
          return s;
        };
        const extractCharNames = (listRaw: unknown, legacySingle: unknown): string[] => {
          const out: string[] = [];
          const push = (item: unknown) => {
            if (!item || typeof item !== "object" || out.length >= 5) return;
            const name =
              typeof (item as { name?: unknown }).name === "string"
                ? (item as { name: string }).name.trim()
                : "";
            if (name && !out.includes(name)) out.push(name);
          };
          if (Array.isArray(listRaw)) {
            for (const item of listRaw) push(item);
          }
          if (out.length === 0 && legacySingle) push(legacySingle);
          return out;
        };
        return this.tryQuery(
          async (sql) => {
            const [prefRows, achRows, invRows, userRaceRows] = await Promise.all([
              sql`
                SELECT prefs FROM public.user_preferences
                WHERE identity = ${identity}
                LIMIT 1
              ` as Promise<Array<{ prefs?: Record<string, unknown> | null }>>,
              sql`
                SELECT COUNT(*)::int AS c FROM bot.achievements
                WHERE user_id = ${userId}
              `.catch(() => [{ c: 0 }]) as Promise<Array<{ c?: number }>>,
              sql`
                SELECT COUNT(*)::int AS c FROM bot.inventory
                WHERE user_id = ${userId}
              `.catch(() => [{ c: 0 }]) as Promise<Array<{ c?: number }>>,
              sql`
                SELECT
                  u.race,
                  CASE
                    WHEN NULLIF(TRIM(COALESCE(u.race, '')), '') IS NOT NULL THEN
                      (SELECT COUNT(*) + 1 FROM bot.users o
                       WHERE LOWER(TRIM(COALESCE(o.race, ''))) = LOWER(TRIM(u.race))
                         AND COALESCE(o.xp, 0) > COALESCE(u.xp, 0))
                    ELSE NULL
                  END AS race_member_rank
                FROM bot.users u
                WHERE u.id = ${userId}
                LIMIT 1
              `.catch(() => []) as Promise<
                Array<{ race?: string | null; race_member_rank?: number | string | null }>
              >,
            ]);
            const rawPrefs = prefRows[0]?.prefs ?? null;
            let prefs: Record<string, unknown> | null = null;
            if (typeof rawPrefs === "string") {
              try {
                const parsed = JSON.parse(rawPrefs);
                if (parsed && typeof parsed === "object") prefs = parsed as Record<string, unknown>;
              } catch {}
            } else if (rawPrefs && typeof rawPrefs === "object") {
              prefs = rawPrefs;
            }
            const rawBg =
              prefs?.profileCardBg && typeof prefs.profileCardBg === "object"
                ? (prefs.profileCardBg as Record<string, unknown>)
                : null;
            const mediaKey = typeof rawBg?.mediaKey === "string" ? rawBg.mediaKey.trim() : "";
            const imageUrl = typeof rawBg?.imageUrl === "string" ? rawBg.imageUrl.trim() : "";
            const customBg =
              mediaKey && imageUrl
                ? {
                    mediaKey,
                    imageUrl,
                    title: typeof rawBg?.title === "string" ? rawBg.title : null,
                    cropX: num(rawBg?.cropX, 50),
                    cropY: num(rawBg?.cropY, 50),
                    zoom: num(rawBg?.zoom, 1.15),
                    opacity: num(rawBg?.opacity, 0.55),
                    flipX: Boolean(rawBg?.flipX),
                    filter: typeof rawBg?.filter === "string" ? rawBg.filter : "none",
                  }
                : null;
            const rawStyle =
              prefs?.profileCardStyle && typeof prefs.profileCardStyle === "object"
                ? (prefs.profileCardStyle as Record<string, unknown>)
                : null;

            const rawChars =
              prefs?.profileCharacters && typeof prefs.profileCharacters === "object"
                ? (prefs.profileCharacters as Record<string, unknown>)
                : null;
            const favorites = rawChars
              ? extractCharNames(rawChars.favorites, rawChars.favorite)
              : [];
            const hatedList = rawChars ? extractCharNames(rawChars.hatedList, rawChars.hated) : [];

            const rawQuiz =
              prefs?.knowledgeQuiz && typeof prefs.knowledgeQuiz === "object"
                ? (prefs.knowledgeQuiz as Record<string, unknown>)
                : null;
            const quizAnswered = num(rawQuiz?.totalAnswered, 0);
            const rawScore10 = num(rawQuiz?.score10, 0);
            const knowledgeScore = quizAnswered > 0 && rawScore10 > 0 ? rawScore10 : null;

            const requestedStats = Array.isArray(rawStyle?.stats)
              ? (rawStyle.stats as unknown[]).filter((s): s is string => typeof s === "string")
              : [];
            let knowledgeRank: number | null = null;
            if (requestedStats.includes("knowledgeRank") && knowledgeScore !== null) {
              const rankRows = (await sql`
                SELECT COUNT(*)::int + 1 AS rk
                FROM public.user_preferences p
                WHERE p.identity LIKE 'd:%'
                  AND p.prefs ? 'knowledgeQuiz'
                  AND COALESCE((p.prefs->'knowledgeQuiz'->>'totalAnswered')::int, 0) > 0
                  AND COALESCE((p.prefs->'knowledgeQuiz'->>'score10')::numeric, 0) > ${knowledgeScore}
              `.catch(() => [])) as Array<{ rk?: number | string | null }>;
              const rk = num(rankRows[0]?.rk, 0);
              if (rk > 0) knowledgeRank = rk;
            }

            const raceRow = userRaceRows[0];
            const raceLabel = raceLabelFor(raceRow?.race);
            const raceRankNum = num(raceRow?.race_member_rank, 0);

            return {
              customBg,
              style: rawStyle,
              achievementsCount: num(achRows[0]?.c, 0),
              inventoryCount: num(invRows[0]?.c, 0),
              extraStats: {
                raceLabel,
                raceRank: raceRankNum > 0 ? raceRankNum : null,
                raceWarRank: null,
                knowledgeScore,
                knowledgeRank,
                favoriteCharacter: favorites[0] ?? null,
                hatedCharacter: hatedList[0] ?? null,
              },
              favorites,
              hatedList,
            };
          },
          () => null,
        );
      }

      case "xp.add": {
        const userId = str(params.userId);
        const amount = int(params.amount, 0);
        const incMsg = Boolean(params.incrementMessages);
        if (!userId) throw new Error("userId is required");
        const now = Date.now();
        const amountStr = String(amount);
        const maxStr = String(XP_MAX);
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            const msgDelta = incMsg ? 1 : 0;
            const [updated] = (await sql`
              UPDATE bot.users
              SET xp = LEAST(GREATEST(0::double precision, COALESCE(xp, 0::double precision) + CAST(${amountStr} AS double precision)), CAST(${maxStr} AS double precision)),
                  message_count = COALESCE(message_count, 0) + ${msgDelta},
                  updated_at = ${now}
              WHERE id = ${userId}
              RETURNING xp, race
            `) as Array<{ xp?: unknown; race?: unknown }>;
            return {
              xp: num(updated?.xp, 0),
              granted: Math.max(0, amount),
              race: optStr(updated?.race),
            };
          },
          () => {
            const u = ensureMemUser(mem, userId);
            u.xp = Math.max(0, Math.min(XP_MAX, u.xp + amount));
            if (incMsg) u.messageCount += 1;
            u.updatedAt = now;
            return { xp: u.xp, granted: Math.max(0, amount), race: u.race ?? null };
          },
        );
      }

      case "xp.set": {
        const userId = str(params.userId);
        const xp = Math.min(XP_MAX, Math.max(0, int(params.xp, 0)));
        if (!userId) throw new Error("userId is required");
        const thresholds = await this.loadThresholds();
        const level = calculateLevelForXP(xp, thresholds);
        const now = Date.now();
        const xpStr = String(xp);
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            const [row] = (await sql`
              UPDATE bot.users
              SET xp = CAST(${xpStr} AS double precision), last_level_reached = ${level}, updated_at = ${now}
              WHERE id = ${userId}
              RETURNING *
            `) as Record<string, unknown>[];
            return mapUserProfile(mapUserRow(row ?? { id: userId, xp }), thresholds);
          },
          () => {
            const u = ensureMemUser(mem, userId);
            u.xp = xp;
            u.lastLevelReached = level;
            u.updatedAt = now;
            return mapUserProfile(u, thresholds);
          },
        );
      }

      case "xp.leaderboard": {
        const limit = Math.min(50, Math.max(1, int(params.limit, 10)));
        const sortBy = params.sortBy === "zeni" ? "zeni" : "xp";
        const thresholds = await this.loadThresholds();
        return this.tryQuery(
          async (sql) => {
            const botDevId = (process.env.BOT_DEV_ID ?? "").trim() || "281114294152724491";
            const rows = (
              sortBy === "zeni"
                ? await sql`
                  SELECT u.id, COALESCE(p.username, m.username) AS username, u.xp, u.zeni
                  FROM bot.users u
                  LEFT JOIN bot.discord_user_profiles p ON p.user_id = u.id
                  LEFT JOIN bot.discord_members m ON m.user_id = u.id
                  WHERE COALESCE(m.bot, 0) = 0 AND u.id <> ${botDevId}
                  ORDER BY u.zeni DESC NULLS LAST
                  LIMIT ${limit}
                `
                : await sql`
                  SELECT u.id, COALESCE(p.username, m.username) AS username, u.xp, u.zeni
                  FROM bot.users u
                  LEFT JOIN bot.discord_user_profiles p ON p.user_id = u.id
                  LEFT JOIN bot.discord_members m ON m.user_id = u.id
                  WHERE COALESCE(m.bot, 0) = 0 AND u.id <> ${botDevId}
                  ORDER BY u.xp DESC NULLS LAST
                  LIMIT ${limit}
                `
            ) as Array<Record<string, unknown>>;
            const items: BotLeaderboardRow[] = rows.map((r) => {
              const xpVal = num(r.xp, 0);
              return {
                id: str(r.id),
                username: optStr(r.username),
                xp: xpVal,
                level: calculateLevelForXP(xpVal, thresholds),
                zeni: num(r.zeni, 0),
              };
            });
            return { items };
          },
          () => {
            const botDevId = (process.env.BOT_DEV_ID ?? "").trim() || "281114294152724491";
            const items: BotLeaderboardRow[] = [...mem.users.values()]
              .filter((u) => u.id !== botDevId)
              .toSorted((a, b) => (sortBy === "zeni" ? b.zeni - a.zeni : b.xp - a.xp))
              .slice(0, limit)
              .map((u) => ({
                id: u.id,
                username: mem.discordProfiles.get(u.id)?.username ?? null,
                xp: u.xp,
                level: calculateLevelForXP(u.xp, thresholds),
                zeni: u.zeni,
              }));
            return { items };
          },
        );
      }

      case "xp.top":
      case "economy.topRich": {
        const limit = Math.min(100, Math.max(1, int(params.limit, 10)));
        const offset = Math.max(0, int(params.offset, 0));
        const byZeni = action === "economy.topRich";
        const botDevId = (process.env.BOT_DEV_ID ?? "").trim() || "281114294152724491";
        return this.tryQuery(
          async (sql) => {
            const rows = (
              byZeni
                ? await sql`SELECT * FROM bot.users WHERE id <> ${botDevId} ORDER BY zeni DESC NULLS LAST LIMIT ${limit} OFFSET ${offset}`
                : await sql`SELECT * FROM bot.users WHERE id <> ${botDevId} ORDER BY xp DESC NULLS LAST LIMIT ${limit} OFFSET ${offset}`
            ) as Record<string, unknown>[];
            return rows.map(mapUserRow);
          },
          () =>
            [...mem.users.values()]
              .filter((u) => u.id !== botDevId)
              .toSorted((a, b) => (byZeni ? b.zeni - a.zeni : b.xp - a.xp))
              .slice(offset, offset + limit),
        );
      }

      case "xp.rankOf": {
        const userId = str(params.userId);
        if (!userId) return null;
        const botDevId = (process.env.BOT_DEV_ID ?? "").trim() || "281114294152724491";
        if (userId === botDevId) return null;
        return this.tryQuery(
          async (sql) => {
            const [row] = (await sql`
              SELECT rk FROM (
                SELECT id, RANK() OVER (ORDER BY xp DESC NULLS LAST)::int AS rk
                FROM bot.users
                WHERE id <> ${botDevId}
              ) ranked WHERE id = ${userId} LIMIT 1
            `) as Array<{ rk?: number }>;
            return row?.rk ?? null;
          },
          () => {
            const sorted = [...mem.users.values()]
              .filter((u) => u.id !== botDevId)
              .toSorted((a, b) => b.xp - a.xp);
            const idx = sorted.findIndex((u) => u.id === userId);
            return idx >= 0 ? idx + 1 : null;
          },
        );
      }

      case "xp.totalUsers":
        return this.tryQuery(
          async (sql) => {
            const [row] = (await sql`SELECT count(*)::int AS c FROM bot.users`) as Array<{
              c?: number;
            }>;
            return num(row?.c, 0);
          },
          () => mem.users.size,
        );

      case "xp.claimWindow": {
        const userId = str(params.userId);
        const col = str(params.column) as keyof typeof CLAIM_SQL_COLUMN;
        const sqlCol = CLAIM_SQL_COLUMN[col];
        if (!userId || !sqlCol) return false;
        const beforeMs = num(params.beforeMs, 0);
        const nowMs = num(params.nowMs, Date.now());
        const extra = (
          params.extra && typeof params.extra === "object" ? params.extra : {}
        ) as Record<string, unknown>;
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            const dailyStreak = extra.dailyStreak != null ? int(extra.dailyStreak) : null;
            const rows =
              sqlCol === "last_daily_quest_at"
                ? ((await sql`
                    UPDATE bot.users
                    SET last_daily_quest_at = ${nowMs},
                        daily_streak = COALESCE(${dailyStreak}, daily_streak),
                        updated_at = ${nowMs}
                    WHERE id = ${userId} AND COALESCE(last_daily_quest_at, 0) <= ${beforeMs}
                    RETURNING id
                  `) as Array<{ id: string }>)
                : sqlCol === "last_race_regen_at"
                  ? ((await sql`
                      UPDATE bot.users
                      SET last_race_regen_at = ${nowMs}, updated_at = ${nowMs}
                      WHERE id = ${userId} AND COALESCE(last_race_regen_at, 0) <= ${beforeMs}
                      RETURNING id
                    `) as Array<{ id: string }>)
                  : ((await sql`
                      UPDATE bot.users
                      SET last_message_at = ${nowMs}, updated_at = ${nowMs}
                      WHERE id = ${userId} AND COALESCE(last_message_at, 0) <= ${beforeMs}
                      RETURNING id
                    `) as Array<{ id: string }>);
            return rows.length > 0;
          },
          () => {
            const u = ensureMemUser(mem, userId);
            const cur =
              col === "lastDailyQuestAt"
                ? num(u.lastDailyQuestAt, 0)
                : col === "lastRaceRegenAt"
                  ? num(u.lastRaceRegenAt, 0)
                  : num(u.lastMessageAt, 0);
            if (cur > beforeMs) return false;
            if (col === "lastDailyQuestAt") {
              u.lastDailyQuestAt = nowMs;
              if (extra.dailyStreak != null) u.dailyStreak = int(extra.dailyStreak);
            } else if (col === "lastRaceRegenAt") {
              u.lastRaceRegenAt = nowMs;
            } else {
              u.lastMessageAt = nowMs;
            }
            return true;
          },
        );
      }

      case "xp.incrementMessageCount": {
        const userId = str(params.userId);
        if (!userId) return false;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            await sql`UPDATE bot.users SET message_count = COALESCE(message_count, 0) + 1, updated_at = ${now} WHERE id = ${userId}`;
            return true;
          },
          () => {
            const u = ensureMemUser(mem, userId);
            u.messageCount += 1;
            return true;
          },
        );
      }

      case "xp.addVoiceTime": {
        const userId = str(params.userId);
        const ms = Math.max(0, int(params.ms, 0));
        if (!userId) return 0;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            const [row] = (await sql`
              UPDATE bot.users
              SET total_voice_ms = COALESCE(total_voice_ms, 0) + ${ms}, updated_at = ${now}
              WHERE id = ${userId}
              RETURNING total_voice_ms
            `) as Array<{ total_voice_ms?: unknown }>;
            return num(row?.total_voice_ms, 0);
          },
          () => {
            const u = ensureMemUser(mem, userId);
            u.totalVoiceMs = (u.totalVoiceMs ?? 0) + ms;
            return u.totalVoiceMs;
          },
        );
      }

      case "xp.setZenkaiUntil": {
        const userId = str(params.userId);
        const untilMs = int(params.untilMs, 0);
        if (!userId) return false;
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.guild_settings (key, value, updated_at)
              VALUES (${`${GUILD_PREFIX_FALLBACK}xp.zenkai.${userId}`}, ${String(untilMs)}, ${Date.now()})
              ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
            `;
            return true;
          },
          () => {
            const u = mem.users.get(userId);
            if (u) u.zenkaiUntil = untilMs;
            return true;
          },
        );
      }

      case "xp.updateLevelRoleState": {
        const userId = str(params.userId);
        const levelVal =
          params.level !== undefined
            ? int(params.level)
            : params.lastLevelReached !== undefined
              ? int(params.lastLevelReached)
              : null;
        const roleId = optStr(params.roleId ?? params.currentLevelRoleId);
        if (!userId) return false;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            if (levelVal !== null) {
              await sql`
                UPDATE bot.users
                SET last_level_reached = ${levelVal}, current_level_role_id = ${roleId}, updated_at = ${now}
                WHERE id = ${userId}
              `;
            } else {
              await sql`
                UPDATE bot.users
                SET current_level_role_id = ${roleId}, updated_at = ${now}
                WHERE id = ${userId}
              `;
            }
            return true;
          },
          () => {
            const u = ensureMemUser(mem, userId);
            if (levelVal !== null) u.lastLevelReached = levelVal;
            u.currentLevelRoleId = roleId;
            return true;
          },
        );
      }

      case "xp.getLevelRewards":
        return this.tryQuery(
          async (sql) => {
            const rows = (await sql`
              SELECT level, role_id, COALESCE(xp_threshold, 0) AS xp_threshold, COALESCE(zeni_bonus, 0) AS zeni_bonus
              FROM bot.level_rewards ORDER BY level ASC
            `) as Array<Record<string, unknown>>;
            return rows.map((r): LevelRewardRow => ({
              level: int(r.level),
              roleId: str(r.role_id),
              xpThreshold: int(r.xp_threshold),
              zeniBonus: int(r.zeni_bonus),
            }));
          },
          () => [...mem.levelRewards.values()].toSorted((a, b) => a.level - b.level),
        );

      case "xp.upsertLevelReward": {
        const level = int(params.level);
        const roleId = str(params.roleId);
        const xpThreshold = int(params.xpThreshold, 0);
        const zeniBonus = int(params.zeniBonus, 0);
        if (!roleId) throw new Error("roleId is required");
        const reward: LevelRewardRow = { level, roleId, xpThreshold, zeniBonus };
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.level_rewards (level, role_id, xp_threshold, zeni_bonus)
              VALUES (${level}, ${roleId}, ${xpThreshold}, ${zeniBonus})
              ON CONFLICT (level) DO UPDATE
              SET role_id = EXCLUDED.role_id,
                  xp_threshold = EXCLUDED.xp_threshold,
                  zeni_bonus = EXCLUDED.zeni_bonus
            `;
            return reward;
          },
          () => {
            mem.levelRewards.set(level, reward);
            return reward;
          },
        );
      }

      case "xp.removeLevelReward": {
        const level = int(params.level);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`DELETE FROM bot.level_rewards WHERE level = ${level} RETURNING level`) as Array<{
                level: number;
              }>;
            return { ok: rows.length > 0 };
          },
          () => ({ ok: mem.levelRewards.delete(level) }),
        );
      }

      case "xp.getThresholds":
        return this.loadThresholds();

      case "xp.saveThresholds": {
        const rows = parseJsonArray<LevelThresholdRow>(params.rows);
        await this.updateGuildSettings("default", { "xp.thresholds": JSON.stringify(rows) });
        mem.thresholds = rows.length ? rows : [...DEFAULT_LEVEL_THRESHOLDS];
        return rows;
      }

      case "xp.getRaceLevelRoles":
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`SELECT race, level, role_id FROM bot.race_level_roles ORDER BY race, level`) as Array<
                Record<string, unknown>
              >;
            return rows.map((r): RaceLevelRoleRow => ({
              race: str(r.race),
              level: int(r.level),
              roleId: str(r.role_id),
            }));
          },
          () => [...mem.raceLevelRoles],
        );

      case "users.reset": {
        const userId = str(params.userId);
        if (!userId) return false;
        return this.tryQuery(
          async (sql) => {
            await sql`DELETE FROM bot.inventory WHERE user_id = ${userId}`;
            await sql`DELETE FROM bot.achievements WHERE user_id = ${userId}`;
            await sql`DELETE FROM bot.fusions WHERE user_a = ${userId} OR user_b = ${userId}`;
            const rows =
              (await sql`DELETE FROM bot.users WHERE id = ${userId} RETURNING id`) as Array<{
                id: string;
              }>;
            return rows.length > 0;
          },
          () => mem.users.delete(userId),
        );
      }

      case "users.setRace": {
        const userId = str(params.userId);
        const race = optStr(params.race);
        const now = num(params.raceChosenAt, Date.now());
        if (!userId) return false;
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            await sql`UPDATE bot.users SET race = ${race}, race_chosen_at = ${now}, updated_at = ${Date.now()} WHERE id = ${userId}`;
            return true;
          },
          () => {
            const u = ensureMemUser(mem, userId);
            u.race = race;
            return true;
          },
        );
      }

      case "users.listFrozen": {
        const limit = Math.min(500, Math.max(1, int(params.limit, 200)));
        return this.tryQuery(
          async (sql) => {
            const rows = (await sql`
              SELECT id, xp, zeni, message_count, total_voice_ms, race, last_level_reached
              FROM bot.users
              WHERE COALESCE(zeni_frozen, 0) <> 0
              ORDER BY xp DESC
              LIMIT ${limit}
            `) as Array<Record<string, unknown>>;
            return rows.map((r) => ({
              id: str(r.id),
              xp: num(r.xp, 0),
              zeni: num(r.zeni, 0),
              messageCount: int(r.message_count, 0),
              totalVoiceMs: num(r.total_voice_ms, 0),
              race: optStr(r.race),
              lastLevelReached: int(r.last_level_reached, 0),
            }));
          },
          () =>
            [...mem.users.values()]
              .filter((u) => u.zeniFrozen)
              .sort((a, b) => b.xp - a.xp)
              .slice(0, limit)
              .map((u) => ({
                id: u.id,
                xp: u.xp,
                zeni: u.zeni,
                messageCount: u.messageCount,
                totalVoiceMs: u.totalVoiceMs,
                race: u.race,
                lastLevelReached: u.lastLevelReached,
              })),
        );
      }

      case "users.setFrozen": {
        const single = str(params.userId);
        const batch = Array.isArray(params.userIds)
          ? params.userIds.map((v) => str(v)).filter(Boolean)
          : [];
        const ids = [...new Set([...(single ? [single] : []), ...batch])];
        const frozen = Boolean(params.frozen);
        const resolveFlags = params.resolveFlags !== false;
        const now = Date.now();
        if (ids.length === 0) return { updated: 0, userIds: [], frozen };
        return this.tryQuery(
          async (sql) => {
            let updated = 0;
            for (const uid of ids) {
              const rows = (await sql`
                UPDATE bot.users
                SET zeni_frozen = ${frozen ? 1 : 0}, updated_at = ${now}
                WHERE id = ${uid}
                RETURNING id
              `) as Array<{ id: string }>;
              if (rows.length > 0) updated++;
              if (!frozen && resolveFlags) {
                await sql`
                  UPDATE bot.economy_flags
                  SET status = 'resolved'
                  WHERE user_id = ${uid} AND status = 'open'
                `.catch(() => null);
              }
            }
            return { updated, userIds: ids, frozen };
          },
          () => {
            let updated = 0;
            for (const uid of ids) {
              const u = mem.users.get(uid);
              if (u) {
                u.zeniFrozen = frozen;
                updated++;
              }
              if (!frozen && resolveFlags) {
                for (const f of mem.flags) {
                  if (f.userId === uid && f.status === "open") f.status = "resolved";
                }
              }
            }
            return { updated, userIds: ids, frozen };
          },
        );
      }

      // ── Economy, Fusions & Achievements ─────────────────────────────────
      case "economy.getBalance": {
        const userId = str(params.userId);
        if (!userId) return 0;
        return this.tryQuery(
          async (sql) => {
            const [row] =
              (await sql`SELECT zeni FROM bot.users WHERE id = ${userId} LIMIT 1`) as Array<{
                zeni?: unknown;
              }>;
            return num(row?.zeni, 0);
          },
          () => mem.users.get(userId)?.zeni ?? 0,
        );
      }

      case "economy.creditZeni": {
        const userId = str(params.userId);
        const amount = int(params.amount, 0);
        const propagateFusion = Boolean(params.propagateFusion);
        if (!userId) throw new Error("userId is required");
        if (amount <= 0) {
          return {
            credited: 0,
            balanceAfter: await this.rpc("economy.getBalance", { userId }),
          };
        }
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            const [updated] = (await sql`
              UPDATE bot.users
              SET zeni = LEAST(GREATEST(0, COALESCE(zeni, 0) + ${amount}), 9007199254740991),
                  updated_at = ${now}
              WHERE id = ${userId}
              RETURNING zeni
            `) as Array<{ zeni?: unknown }>;
            let fusionBonus: number | undefined;
            if (propagateFusion) {
              const [f] = (await sql`
                SELECT user_a, user_b FROM bot.fusions
                WHERE user_a = ${userId} OR user_b = ${userId}
                ORDER BY id DESC LIMIT 1
              `) as Array<{ user_a?: string; user_b?: string }>;
              if (f?.user_a && f?.user_b) {
                const partnerId = f.user_a === userId ? f.user_b : f.user_a;
                const [ratioRow] = (await sql`
                  SELECT value FROM bot.guild_settings WHERE key = 'zeni.fusion.bonus_ratio' LIMIT 1
                `) as Array<{ value?: string }>;
                const ratio = ratioRow?.value ? num(ratioRow.value, 0.1) : 0.1;
                const share = Math.floor(amount * ratio);
                if (share > 0) {
                  await ensurePgUser(sql, partnerId);
                  await sql`
                    UPDATE bot.users
                    SET zeni = LEAST(GREATEST(0, COALESCE(zeni, 0) + ${share}), 9007199254740991),
                        updated_at = ${now}
                    WHERE id = ${partnerId}
                  `;
                  fusionBonus = share;
                }
              }
            }
            return {
              credited: amount,
              balanceAfter: num(updated?.zeni, 0),
              ...(fusionBonus !== undefined ? { fusionBonus } : {}),
            };
          },
          () => {
            const u = ensureMemUser(mem, userId);
            u.zeni = Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, u.zeni + amount));
            return { credited: amount, balanceAfter: u.zeni };
          },
        );
      }

      case "economy.removeZeni": {
        const userId = str(params.userId);
        const amount = Math.max(0, int(params.amount, 0));
        if (!userId) return { ok: false, balance: 0 };
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            const [updated] = (await sql`
              UPDATE bot.users
              SET zeni = zeni - ${amount}, updated_at = ${now}
              WHERE id = ${userId} AND COALESCE(zeni, 0) >= ${amount}
              RETURNING zeni
            `) as Array<{ zeni?: unknown }>;
            if (updated) return { ok: true, balance: num(updated.zeni, 0) };
            const [cur] =
              (await sql`SELECT zeni FROM bot.users WHERE id = ${userId} LIMIT 1`) as Array<{
                zeni?: unknown;
              }>;
            return { ok: false, balance: num(cur?.zeni, 0) };
          },
          () => {
            const u = ensureMemUser(mem, userId);
            if (u.zeni < amount) return { ok: false, balance: u.zeni };
            u.zeni -= amount;
            return { ok: true, balance: u.zeni };
          },
        );
      }

      case "economy.removeZeniUpTo": {
        const userId = str(params.userId);
        const amount = Math.max(0, int(params.amount, 0));
        if (!userId || amount === 0) return 0;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            const [row] =
              (await sql`SELECT COALESCE(zeni, 0) AS zeni FROM bot.users WHERE id = ${userId} LIMIT 1`) as Array<{
                zeni?: unknown;
              }>;
            const taken = Math.min(num(row?.zeni, 0), amount);
            if (taken > 0) {
              await sql`UPDATE bot.users SET zeni = GREATEST(0, zeni - ${taken}), updated_at = ${now} WHERE id = ${userId}`;
            }
            return taken;
          },
          () => {
            const u = ensureMemUser(mem, userId);
            const taken = Math.min(u.zeni, amount);
            u.zeni -= taken;
            return taken;
          },
        );
      }

      case "economy.setZeni": {
        const userId = str(params.userId);
        const amount = Math.max(0, int(params.amount, 0));
        if (!userId) throw new Error("userId is required");
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            await sql`UPDATE bot.users SET zeni = ${amount}, updated_at = ${now} WHERE id = ${userId}`;
            return { balance: amount };
          },
          () => {
            const u = ensureMemUser(mem, userId);
            u.zeni = amount;
            return { balance: amount };
          },
        );
      }

      case "economy.listShop": {
        const typeFilter = optStr(params.type);
        return this.tryQuery(
          async (sql) => {
            const rows = (
              typeFilter
                ? await sql`SELECT * FROM bot.shop_items WHERE COALESCE(enabled, 1) <> 0 AND type = ${typeFilter} ORDER BY price ASC, key ASC`
                : await sql`SELECT * FROM bot.shop_items WHERE COALESCE(enabled, 1) <> 0 ORDER BY price ASC, key ASC`
            ) as Record<string, unknown>[];
            return rows.map((r): ShopItemRow => ({
              key: str(r.key),
              type: str(r.type) as CosmeticType,
              name: str(r.name),
              description: optStr(r.description),
              price: num(r.price, 0),
              roleId: optStr(r.role_id),
              meta: optStr(r.meta),
              enabled: Number(r.enabled ?? 1) !== 0,
            }));
          },
          () =>
            [...mem.shopItems.values()].filter(
              (item) => item.enabled && (!typeFilter || item.type === typeFilter),
            ),
        );
      }

      case "economy.getShopItem": {
        const key = str(params.key);
        if (!key) return null;
        return this.tryQuery<ShopItemRow | null>(
          async (sql) => {
            const [r] =
              (await sql`SELECT * FROM bot.shop_items WHERE key = ${key} LIMIT 1`) as Record<
                string,
                unknown
              >[];
            if (!r) return null;
            return {
              key: str(r.key),
              type: str(r.type) as CosmeticType,
              name: str(r.name),
              description: optStr(r.description),
              price: num(r.price, 0),
              roleId: optStr(r.role_id),
              meta: optStr(r.meta),
              enabled: Number(r.enabled ?? 1) !== 0,
            };
          },
          () => mem.shopItems.get(key) ?? null,
        );
      }

      case "economy.setShopItemRole": {
        const key = str(params.key);
        const roleId = optStr(params.roleId);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`UPDATE bot.shop_items SET role_id = ${roleId} WHERE key = ${key} RETURNING key`) as Array<{
                key: string;
              }>;
            return rows.length > 0;
          },
          () => {
            const item = mem.shopItems.get(key);
            if (!item) return false;
            item.roleId = roleId;
            return true;
          },
        );
      }

      case "economy.upsertShopItem": {
        const item: ShopItemRow = {
          key: str(params.key),
          type: str(params.type, "card") as CosmeticType,
          name: str(params.name),
          description: optStr(params.description),
          price: Math.max(0, int(params.price, 0)),
          roleId: optStr(params.roleId),
          meta: optStr(params.meta),
          enabled: params.enabled !== false,
        };
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.shop_items (key, type, name, description, price, role_id, meta, enabled)
              VALUES (${item.key}, ${item.type}, ${item.name}, ${item.description ?? null}, ${item.price}, ${item.roleId ?? null}, ${item.meta ?? null}, ${item.enabled ? 1 : 0})
              ON CONFLICT (key) DO UPDATE
              SET type = EXCLUDED.type, name = EXCLUDED.name, description = EXCLUDED.description,
                  price = EXCLUDED.price, role_id = EXCLUDED.role_id, enabled = EXCLUDED.enabled
            `;
            return true;
          },
          () => {
            mem.shopItems.set(item.key, item);
            return true;
          },
        );
      }

      case "economy.grantItem": {
        const userId = str(params.userId);
        const itemType = str(params.type) as CosmeticType;
        const itemKey = str(params.key);
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.inventory (id, user_id, item_type, item_key, acquired_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${itemType}, ${itemKey}, ${now}
              FROM bot.inventory
              WHERE NOT EXISTS (
                SELECT 1 FROM bot.inventory WHERE user_id = ${userId} AND item_type = ${itemType} AND item_key = ${itemKey}
              )
            `;
            return true;
          },
          () => {
            if (
              !mem.inventory.some(
                (i) => i.userId === userId && i.itemType === itemType && i.itemKey === itemKey,
              )
            ) {
              mem.inventory.push({
                id: mem.nextId++,
                userId,
                itemType,
                itemKey,
                acquiredAt: now,
              });
            }
            return true;
          },
        );
      }

      case "economy.removeItem": {
        const userId = str(params.userId);
        const itemType = str(params.type) as CosmeticType;
        const itemKey = str(params.key);
        return this.tryQuery(
          async (sql) => {
            await sql`DELETE FROM bot.inventory WHERE user_id = ${userId} AND item_type = ${itemType} AND item_key = ${itemKey}`;
            return true;
          },
          () => {
            mem.inventory = mem.inventory.filter(
              (i) => !(i.userId === userId && i.itemType === itemType && i.itemKey === itemKey),
            );
            return true;
          },
        );
      }

      case "economy.ownsItem": {
        const userId = str(params.userId);
        const itemType = str(params.type) as CosmeticType;
        const itemKey = str(params.key);
        return this.tryQuery(
          async (sql) => {
            const rows = (await sql`
              SELECT 1 FROM bot.inventory WHERE user_id = ${userId} AND item_type = ${itemType} AND item_key = ${itemKey} LIMIT 1
            `) as unknown[];
            return rows.length > 0;
          },
          () =>
            mem.inventory.some(
              (i) => i.userId === userId && i.itemType === itemType && i.itemKey === itemKey,
            ),
        );
      }

      case "economy.purchase": {
        const userId = str(params.userId);
        const itemKey = str(params.itemKey);
        const price = Math.max(0, int(params.price, 0));
        return this.tryQuery(
          async (sql) => {
            const [item] =
              (await sql`SELECT * FROM bot.shop_items WHERE key = ${itemKey} AND enabled = 1 LIMIT 1`) as Record<
                string,
                unknown
              >[];
            if (!item) return { ok: false, reason: "Objet introuvable" };
            const itemType = str(item.type) as CosmeticType;
            const existing = (await sql`
              SELECT 1 FROM bot.inventory WHERE user_id = ${userId} AND item_type = ${itemType} AND item_key = ${itemKey} LIMIT 1
            `) as unknown[];
            if (existing.length > 0) return { ok: false, reason: "Déjà possédé" };
            await ensurePgUser(sql, userId);
            const debited = (await sql`
              UPDATE bot.users SET zeni = zeni - ${price}, updated_at = ${Date.now()}
              WHERE id = ${userId} AND COALESCE(zeni, 0) >= ${price}
              RETURNING zeni
            `) as unknown[];
            if (debited.length === 0) return { ok: false, reason: "Solde insuffisant" };
            await sql`
              INSERT INTO bot.inventory (id, user_id, item_type, item_key, acquired_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${itemType}, ${itemKey}, ${Date.now()} FROM bot.inventory
            `;
            return {
              ok: true,
              price,
              roleId: optStr(item.role_id),
              name: str(item.name),
              type: itemType,
            };
          },
          () => {
            const item = mem.shopItems.get(itemKey);
            if (!item || !item.enabled) return { ok: false, reason: "Objet introuvable" };
            const u = ensureMemUser(mem, userId);
            if (
              mem.inventory.some(
                (i) => i.userId === userId && i.itemType === item.type && i.itemKey === itemKey,
              )
            ) {
              return { ok: false, reason: "Déjà possédé" };
            }
            if (u.zeni < price) return { ok: false, reason: "Solde insuffisant" };
            u.zeni -= price;
            mem.inventory.push({
              id: mem.nextId++,
              userId,
              itemType: item.type,
              itemKey,
              acquiredAt: Date.now(),
            });
            return {
              ok: true,
              price,
              roleId: item.roleId ?? null,
              name: item.name,
              type: item.type,
            };
          },
        );
      }

      case "economy.listInventory": {
        const userId = str(params.userId);
        return this.tryQuery(
          async (sql) => {
            const rows = (await sql`
              SELECT id, user_id, item_type, item_key, acquired_at FROM bot.inventory WHERE user_id = ${userId} ORDER BY id DESC
            `) as Record<string, unknown>[];
            return rows.map((r): InventoryRow => ({
              id: int(r.id),
              userId: str(r.user_id),
              itemType: str(r.item_type) as CosmeticType,
              itemKey: str(r.item_key),
              acquiredAt: r.acquired_at != null ? num(r.acquired_at) : null,
            }));
          },
          () => mem.inventory.filter((i) => i.userId === userId),
        );
      }

      case "economy.setEquipped": {
        const userId = str(params.userId);
        const type = str(params.type) as CosmeticType;
        const key = optStr(params.key);
        const col = EQUIPPED_SQL_COLUMN[type];
        if (!userId || !col) return false;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await ensurePgUser(sql, userId);
            if (col === "equipped_card") {
              await sql`UPDATE bot.users SET equipped_card = ${key}, updated_at = ${now} WHERE id = ${userId}`;
            } else if (col === "equipped_badge") {
              await sql`UPDATE bot.users SET equipped_badge = ${key}, updated_at = ${now} WHERE id = ${userId}`;
            } else if (col === "equipped_color") {
              await sql`UPDATE bot.users SET equipped_color = ${key}, updated_at = ${now} WHERE id = ${userId}`;
            } else if (col === "equipped_title") {
              await sql`UPDATE bot.users SET equipped_title = ${key}, updated_at = ${now} WHERE id = ${userId}`;
            } else {
              await sql`UPDATE bot.users SET equipped_banner = ${key}, updated_at = ${now} WHERE id = ${userId}`;
            }
            return true;
          },
          () => {
            const u = ensureMemUser(mem, userId);
            if (type === "card") u.equippedCard = key;
            else if (type === "badge") u.equippedBadge = key;
            else if (type === "color") u.equippedColor = key;
            else if (type === "title") u.equippedTitle = key;
            else u.equippedBanner = key;
            return true;
          },
        );
      }

      case "economy.grantAchievement": {
        const userId = str(params.userId);
        const code = str(params.code);
        if (!userId || !code) return false;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            const existing =
              (await sql`SELECT 1 FROM bot.achievements WHERE user_id = ${userId} AND code = ${code} LIMIT 1`) as unknown[];
            if (existing.length > 0) return false;
            await sql`
              INSERT INTO bot.achievements (id, user_id, code, unlocked_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${code}, ${now} FROM bot.achievements
            `;
            return true;
          },
          () => {
            if (mem.achievements.some((a) => a.userId === userId && a.code === code)) return false;
            mem.achievements.push({ id: mem.nextId++, userId, code, unlockedAt: now });
            return true;
          },
        );
      }

      case "economy.revokeAchievement": {
        const userId = str(params.userId);
        const code = str(params.code);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`DELETE FROM bot.achievements WHERE user_id = ${userId} AND code = ${code} RETURNING id`) as unknown[];
            return rows.length > 0;
          },
          () => {
            const prevLen = mem.achievements.length;
            mem.achievements = mem.achievements.filter(
              (a) => !(a.userId === userId && a.code === code),
            );
            return mem.achievements.length < prevLen;
          },
        );
      }

      case "economy.listAchievements": {
        const userId = str(params.userId);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`SELECT id, user_id, code, unlocked_at FROM bot.achievements WHERE user_id = ${userId} ORDER BY id DESC`) as Record<
                string,
                unknown
              >[];
            return rows.map((r): AchievementRow => ({
              id: int(r.id),
              userId: str(r.user_id),
              code: str(r.code),
              unlockedAt: r.unlocked_at != null ? num(r.unlocked_at) : null,
            }));
          },
          () => mem.achievements.filter((a) => a.userId === userId),
        );
      }

      case "economy.listRegisteredIds":
        return this.tryQuery(
          async (sql) => {
            const rows = (await sql`SELECT id FROM bot.users`) as Array<{ id: string }>;
            return rows.map((r) => str(r.id));
          },
          () => [...mem.users.keys()],
        );

      case "fusions.get": {
        const userId = str(params.userId);
        return this.tryQuery(
          async (sql) => {
            const [r] = (await sql`
              SELECT id, user_a, user_b, created_at FROM bot.fusions
              WHERE user_a = ${userId} OR user_b = ${userId}
              ORDER BY id DESC LIMIT 1
            `) as Record<string, unknown>[];
            if (!r) return null;
            return {
              id: int(r.id),
              userA: str(r.user_a),
              userB: str(r.user_b),
              createdAt: r.created_at != null ? num(r.created_at) : null,
            };
          },
          () => mem.fusions.find((f) => f.userA === userId || f.userB === userId) ?? null,
        );
      }

      case "fusions.create": {
        const a = str(params.a);
        const b = str(params.b);
        if (!a || !b || a === b) return false;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            const existing = (await sql`
              SELECT 1 FROM bot.fusions WHERE user_a IN (${a}, ${b}) OR user_b IN (${a}, ${b}) LIMIT 1
            `) as unknown[];
            if (existing.length > 0) return false;
            await sql`
              INSERT INTO bot.fusions (id, user_a, user_b, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${a}, ${b}, ${now} FROM bot.fusions
            `;
            return true;
          },
          () => {
            if (
              mem.fusions.some(
                (f) => f.userA === a || f.userB === a || f.userA === b || f.userB === b,
              )
            ) {
              return false;
            }
            mem.fusions.push({ id: mem.nextId++, userA: a, userB: b, createdAt: now });
            return true;
          },
        );
      }

      case "fusions.break": {
        const userId = str(params.userId);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`DELETE FROM bot.fusions WHERE user_a = ${userId} OR user_b = ${userId} RETURNING id`) as unknown[];
            return rows.length > 0;
          },
          () => {
            const prevLen = mem.fusions.length;
            mem.fusions = mem.fusions.filter((f) => f.userA !== userId && f.userB !== userId);
            return mem.fusions.length < prevLen;
          },
        );
      }

      case "fusions.listAll":
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`SELECT id, user_a, user_b, created_at FROM bot.fusions ORDER BY id DESC`) as Record<
                string,
                unknown
              >[];
            return rows.map((r): FusionRow => ({
              id: int(r.id),
              userA: str(r.user_a),
              userB: str(r.user_b),
              createdAt: r.created_at != null ? num(r.created_at) : null,
            }));
          },
          () => [...mem.fusions],
        );

      case "achievements.listEnabled":
      case "achievements.list": {
        const onlyEnabled = action === "achievements.listEnabled";
        return this.tryQuery(
          async (sql) => {
            const rows = (
              onlyEnabled
                ? await sql`SELECT code, description, pattern, flags, enabled FROM bot.achievement_triggers WHERE enabled = 1 ORDER BY code ASC`
                : await sql`SELECT code, description, pattern, flags, enabled FROM bot.achievement_triggers ORDER BY code ASC`
            ) as Record<string, unknown>[];
            return rows.map((r): AchievementTrigger => ({
              code: str(r.code),
              description: optStr(r.description),
              pattern: str(r.pattern),
              flags: optStr(r.flags),
              enabled: Number(r.enabled ?? 1) !== 0,
            }));
          },
          () => [...mem.triggers.values()].filter((t) => !onlyEnabled || t.enabled),
        );
      }

      case "achievements.get": {
        const code = str(params.code);
        return this.tryQuery<AchievementTrigger | null>(
          async (sql) => {
            const [r] =
              (await sql`SELECT code, description, pattern, flags, enabled FROM bot.achievement_triggers WHERE code = ${code} LIMIT 1`) as Record<
                string,
                unknown
              >[];
            if (!r) return null;
            return {
              code: str(r.code),
              description: optStr(r.description),
              pattern: str(r.pattern),
              flags: optStr(r.flags),
              enabled: Number(r.enabled ?? 1) !== 0,
            };
          },
          () => mem.triggers.get(code) ?? null,
        );
      }

      case "achievements.upsert": {
        const trigger: AchievementTrigger = {
          code: str(params.code),
          description: optStr(params.description),
          pattern: str(params.pattern),
          flags: optStr(params.flags) ?? "i",
          enabled: params.enabled !== false,
        };
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.achievement_triggers (code, description, pattern, flags, enabled)
              VALUES (${trigger.code}, ${trigger.description}, ${trigger.pattern}, ${trigger.flags}, ${trigger.enabled ? 1 : 0})
              ON CONFLICT (code) DO UPDATE
              SET description = EXCLUDED.description, pattern = EXCLUDED.pattern,
                  flags = EXCLUDED.flags, enabled = EXCLUDED.enabled
            `;
            return trigger;
          },
          () => {
            mem.triggers.set(trigger.code, trigger);
            return trigger;
          },
        );
      }

      case "achievements.remove": {
        const code = str(params.code);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`DELETE FROM bot.achievement_triggers WHERE code = ${code} RETURNING code`) as unknown[];
            return rows.length > 0;
          },
          () => mem.triggers.delete(code),
        );
      }

      case "achievements.setEnabled": {
        const code = str(params.code);
        const enabled = Boolean(params.enabled);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`UPDATE bot.achievement_triggers SET enabled = ${enabled ? 1 : 0} WHERE code = ${code} RETURNING code`) as unknown[];
            return rows.length > 0;
          },
          () => {
            const t = mem.triggers.get(code);
            if (!t) return false;
            t.enabled = enabled;
            return true;
          },
        );
      }

      case "cardThemes.list":
        return this.tryQuery(
          async (sql) => {
            const rows = (await sql`SELECT * FROM bot.card_themes ORDER BY id ASC`) as Record<
              string,
              unknown
            >[];
            return rows.map((r): CardThemeRow => ({
              id: str(r.id),
              enabled: Number(r.enabled ?? 1) !== 0,
              name: str(r.name),
              accent: str(r.accent),
              aura: str(r.aura),
              bgGrad1: str(r.bg_grad_1),
              bgGrad2: str(r.bg_grad_2),
              bgGrad3: str(r.bg_grad_3),
              bgFile: optStr(r.bg_file),
              textShadow: str(r.text_shadow),
              overlayOpacity: r.overlay_opacity != null ? num(r.overlay_opacity) : undefined,
              tintStrength: r.tint_strength != null ? num(r.tint_strength) : undefined,
              gradientAngle: r.gradient_angle != null ? num(r.gradient_angle) : undefined,
            }));
          },
          () => [...mem.cardThemes],
        );

      // ── AntiCheat, Inflation & URSAF ────────────────────────────────────
      case "anticheat.inspect": {
        const gain = (params.ctx ?? {}) as Record<string, unknown>;
        const t = (params.thresholds ?? {}) as Record<string, unknown>;
        const amount = num(gain.amount, 0);
        const balanceAfter = num(gain.balanceAfter, 0);
        const userId = str(gain.userId);
        const maxSingle = num(t.maxSingle, 25_000);
        const detections: AntiCheatDetection[] = [];
        if (amount > maxSingle) {
          detections.push({
            code: "SPIKE",
            severity: amount >= maxSingle * 4 ? "critical" : "high",
            reason: `Gain unique élevé (${amount} > ${maxSingle})`,
            meta: { amount, threshold: maxSingle },
            freeze: Boolean(t.autoFreezeHigh),
          });
        }
        const levelRatio = num(t.levelRatio, 75_000);
        const uLevel = calculateLevelForXP(0, await this.loadThresholds());
        const maxReasonable = Math.max(levelRatio, (uLevel + 1) * levelRatio);
        if (userId && balanceAfter > maxReasonable * 20) {
          detections.push({
            code: "RATIO",
            severity: "medium",
            reason: "Fortune élevée par rapport au niveau",
            meta: { balance: balanceAfter, maxReasonable: maxReasonable * 20 },
          });
        }
        return detections;
      }

      case "anticheat.flag": {
        const userId = str(params.userId);
        const d = (params.detection ?? {}) as Partial<AntiCheatDetection>;
        const autoFreezeHigh = Boolean(params.autoFreezeHigh);
        const shouldFreeze =
          d.freeze === false
            ? false
            : Boolean(d.freeze) ||
              (autoFreezeHigh && (d.severity === "high" || d.severity === "critical"));
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            const [inserted] = (await sql`
              INSERT INTO bot.economy_flags (id, user_id, severity, code, reason, meta, status, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${d.severity ?? "low"}, ${d.code ?? "UNKNOWN"}, ${d.reason ?? ""}, ${JSON.stringify(d.meta ?? {})}, 'open', ${now}
              FROM bot.economy_flags
              RETURNING id
            `) as Array<{ id?: unknown }>;
            if (shouldFreeze && userId) {
              await sql`UPDATE bot.users SET zeni_frozen = 1, updated_at = ${now} WHERE id = ${userId}`;
            }
            return { id: inserted?.id != null ? int(inserted.id) : null, frozen: shouldFreeze };
          },
          () => {
            const id = mem.nextId++;
            mem.flags.push({
              id,
              userId,
              code: d.code ?? "UNKNOWN",
              severity: (d.severity ?? "low") as AntiCheatSeverity,
              reason: d.reason ?? "",
              meta: d.meta ?? {},
              status: "open",
              createdAt: now,
            });
            if (shouldFreeze && userId) ensureMemUser(mem, userId).zeniFrozen = true;
            return { id, frozen: shouldFreeze };
          },
        );
      }

      case "inflation.moneySupply":
        return this.tryQuery(
          async (sql) => {
            const [row] =
              (await sql`SELECT COALESCE(SUM(zeni), 0)::bigint AS supply FROM bot.users`) as Array<{
                supply?: unknown;
              }>;
            return num(row?.supply, 0);
          },
          () => [...mem.users.values()].reduce((acc, u) => acc + u.zeni, 0),
        );

      case "inflation.history": {
        const limit = Math.min(365, Math.max(1, int(params.limit, 60)));
        return this.tryQuery(
          async (sql) => {
            // Select the latest `limit` days, then return chronologically ascending so `.at(-1)` / `.findLast()` see the newest entries.
            const rows = (await sql`
              SELECT day, supply, index_value FROM (
                SELECT day, supply, index_value FROM bot.economy_index ORDER BY day DESC LIMIT ${limit}
              ) recent ORDER BY day ASC
            `) as Array<Record<string, unknown>>;
            return rows.map((r): IndexPoint => ({
              day: str(r.day),
              supply: num(r.supply, 0),
              index: num(r.index_value, 1),
            }));
          },
          () => mem.inflation.slice(-limit),
        );
      }

      case "inflation.recordSnapshot": {
        const day = str(params.day);
        const supply = num(params.supply, 0);
        const index = num(params.index, 1);
        const enabled = params.enabled !== false;
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.economy_index (day, supply, index_value, enabled, created_at)
              VALUES (${day}, ${supply}, ${index}, ${enabled ? 1 : 0}, ${Date.now()})
              ON CONFLICT (day) DO UPDATE
              SET supply = EXCLUDED.supply, index_value = EXCLUDED.index_value, enabled = EXCLUDED.enabled
            `;
            return true;
          },
          () => {
            const idx = mem.inflation.findIndex((p) => p.day === day);
            const pt: IndexPoint = { day, supply, index };
            if (idx >= 0) mem.inflation[idx] = pt;
            else mem.inflation.push(pt);
            return true;
          },
        );
      }

      case "ursaf.list": {
        const status = optStr(params.status);
        const userId = optStr(params.userId);
        const limit = Math.min(200, Math.max(1, int(params.limit, 50)));
        return this.tryQuery(
          async (sql) => {
            const rows = (await sql`
              SELECT * FROM bot.ursaf_notices
              WHERE (${status}::text IS NULL OR status = ${status})
                AND (${userId}::text IS NULL OR user_id = ${userId})
              ORDER BY created_at DESC LIMIT ${limit}
            `) as Record<string, unknown>[];
            return rows.map((r): UrsafNotice => ({
              id: int(r.id),
              reference: `URSAF-${new Date(num(r.created_at, Date.now())).getUTCFullYear()}-${String(int(r.id)).padStart(6, "0")}`,
              userId: str(r.user_id),
              flagIds: parseJsonArray<number>(r.flag_ids),
              taxable: num(r.taxable, 0),
              rate: num(r.rate, 0),
              amount: num(r.amount, 0),
              collected: num(r.collected, 0),
              severity: str(r.severity, "low") as AntiCheatSeverity,
              status: str(r.status, "pending") as UrsafNotice["status"],
              createdAt: num(r.created_at, Date.now()),
              note: optStr(r.note),
            }));
          },
          () =>
            mem.ursafNotices
              .filter((n) => (!status || n.status === status) && (!userId || n.userId === userId))
              .slice(0, limit),
        );
      }

      case "ursaf.run": {
        const mode = str(params.mode, "off") as UrsafMode;
        return { mode, created: 0, collected: 0, notices: [] };
      }

      case "ursaf.cancel": {
        const id = int(params.id);
        const by = str(params.by);
        const note = optStr(params.note);
        const now = Date.now();
        return this.tryQuery<UrsafNotice | null>(
          async (sql) => {
            const [r] = (await sql`
              UPDATE bot.ursaf_notices
              SET status = 'cancelled', updated_at = ${now}, updated_by = ${by}, note = COALESCE(${note}, note)
              WHERE id = ${id}
              RETURNING *
            `) as Record<string, unknown>[];
            if (!r) return null;
            return {
              id: int(r.id),
              reference: `URSAF-${new Date(num(r.created_at, now)).getUTCFullYear()}-${String(int(r.id)).padStart(6, "0")}`,
              userId: str(r.user_id),
              flagIds: parseJsonArray<number>(r.flag_ids),
              taxable: num(r.taxable, 0),
              rate: num(r.rate, 0),
              amount: num(r.amount, 0),
              collected: num(r.collected, 0),
              severity: str(r.severity, "low") as AntiCheatSeverity,
              status: "cancelled",
              createdAt: num(r.created_at, now),
              note: optStr(r.note),
            };
          },
          () => {
            const found = mem.ursafNotices.find((n) => n.id === id);
            if (!found) return null;
            found.status = "cancelled";
            if (note) found.note = note;
            return found;
          },
        );
      }

      // ── Giveaways ───────────────────────────────────────────────────────
      case "giveaways.create": {
        const channelId = str(params.channelId);
        const messageId = optStr(params.messageId);
        const hostId = str(params.hostId);
        const title = str(params.title ?? params.prize, "Giveaway");
        const reward = str(params.reward ?? params.prize ?? title);
        const description = optStr(params.description);
        const winners = Math.max(1, int(params.winners ?? params.winnersCount, 1));
        const endsAt = num(params.endsAt, Date.now() + 86_400_000);
        return this.tryQuery(
          async (sql) => {
            const [row] = (await sql`
              INSERT INTO bot.giveaways (id, message_id, channel_id, host_id, title, reward, description, winners, ends_at, ended, winner_ids)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${messageId}, ${channelId}, ${hostId}, ${title}, ${reward}, ${description}, ${winners}, ${endsAt}, 0, '[]'
              FROM bot.giveaways
              RETURNING *
            `) as Record<string, unknown>[];
            return mapGiveawayRow(
              row ?? {
                id: 1,
                channel_id: channelId,
                message_id: messageId,
                host_id: hostId,
                title,
                reward,
                description,
                winners,
                ends_at: endsAt,
                ended: 0,
              },
            );
          },
          () => {
            const id = mem.nextId++;
            const rec: GiveawayRecord & { entries: Set<string> } = {
              id,
              channelId,
              messageId,
              prize: title,
              title,
              reward,
              description,
              winnersCount: winners,
              hostId,
              endsAt,
              ended: false,
              winnerIds: [],
              entriesCount: 0,
              entries: new Set(),
            };
            mem.giveaways.set(id, rec);
            return rec;
          },
        );
      }

      case "giveaways.get":
      case "giveaways.getByMessage": {
        const byMessage = action === "giveaways.getByMessage";
        return this.tryQuery<GiveawayRecord | null>(
          async (sql) => {
            const rows = (
              byMessage
                ? await sql`SELECT * FROM bot.giveaways WHERE message_id = ${str(params.messageId)} LIMIT 1`
                : await sql`SELECT * FROM bot.giveaways WHERE id = ${int(params.id)} LIMIT 1`
            ) as Record<string, unknown>[];
            const row = rows[0];
            if (!row) return null;
            const [cnt] =
              (await sql`SELECT count(*)::int AS c FROM bot.giveaway_entries WHERE giveaway_id = ${int(row.id)}`) as Array<{
                c?: number;
              }>;
            return mapGiveawayRow(row, num(cnt?.c, 0));
          },
          () => {
            const found = byMessage
              ? [...mem.giveaways.values()].find((g) => g.messageId === str(params.messageId))
              : mem.giveaways.get(int(params.id));
            return found ? { ...found, entriesCount: found.entries.size } : null;
          },
        );
      }

      case "giveaways.listDue": {
        const nowMs = num(params.nowMs, Date.now());
        return this.tryQuery(
          async (sql) => {
            const rows = (await sql`
              SELECT * FROM bot.giveaways WHERE ended = 0 AND ends_at <= ${nowMs} ORDER BY ends_at ASC
            `) as Record<string, unknown>[];
            return rows.map((r) => mapGiveawayRow(r));
          },
          () => [...mem.giveaways.values()].filter((g) => !g.ended && g.endsAt <= nowMs),
        );
      }

      case "giveaways.toggleEntry": {
        const giveawayId = int(params.giveawayId);
        const userId = str(params.userId);
        return this.tryQuery(
          async (sql) => {
            const existing = (await sql`
              SELECT id FROM bot.giveaway_entries WHERE giveaway_id = ${giveawayId} AND user_id = ${userId} LIMIT 1
            `) as Array<{ id: number }>;
            let entered = false;
            if (existing.length > 0) {
              await sql`DELETE FROM bot.giveaway_entries WHERE giveaway_id = ${giveawayId} AND user_id = ${userId}`;
            } else {
              await sql`
                INSERT INTO bot.giveaway_entries (id, giveaway_id, user_id, entered_at)
                SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${giveawayId}, ${userId}, ${Date.now()} FROM bot.giveaway_entries
              `;
              entered = true;
            }
            const [cnt] =
              (await sql`SELECT count(*)::int AS c FROM bot.giveaway_entries WHERE giveaway_id = ${giveawayId}`) as Array<{
                c?: number;
              }>;
            return { entered, count: num(cnt?.c, 0) };
          },
          () => {
            const g = mem.giveaways.get(giveawayId);
            if (!g) return { entered: false, count: 0 };
            let entered = false;
            if (g.entries.has(userId)) g.entries.delete(userId);
            else {
              g.entries.add(userId);
              entered = true;
            }
            return { entered, count: g.entries.size };
          },
        );
      }

      case "giveaways.listEntries": {
        const giveawayId = int(params.giveawayId);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`SELECT user_id FROM bot.giveaway_entries WHERE giveaway_id = ${giveawayId}`) as Array<{
                user_id: string;
              }>;
            return rows.map((r) => str(r.user_id));
          },
          () => [...(mem.giveaways.get(giveawayId)?.entries ?? [])],
        );
      }

      case "giveaways.finish": {
        const giveawayId = int(params.giveawayId);
        const winnerIds = parseJsonArray<string>(params.winnerIds);
        return this.tryQuery(
          async (sql) => {
            await sql`UPDATE bot.giveaways SET ended = 1, winner_ids = ${JSON.stringify(winnerIds)} WHERE id = ${giveawayId}`;
            return { ok: true };
          },
          () => {
            const g = mem.giveaways.get(giveawayId);
            if (g) {
              g.ended = true;
              g.winnerIds = winnerIds;
            }
            return { ok: true };
          },
        );
      }

      // ── Moderation & Tickets ────────────────────────────────────────────
      case "moderation.createJail": {
        const userId = str(params.userId);
        const moderatorId = str(params.moderatorId);
        const reason = optStr(params.reason);
        const savedRoles = parseJsonArray<string>(params.savedRoles);
        const expiresAt = params.expiresAt != null ? num(params.expiresAt) : null;
        const now = Date.now();
        return this.tryQuery<JailRecord>(
          async (sql) => {
            const [row] = (await sql`
              INSERT INTO bot.jails (id, user_id, moderator_id, reason, expires_at, released_at, previous_roles, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${moderatorId}, ${reason}, ${expiresAt}, NULL, ${JSON.stringify(savedRoles)}, ${now}
              FROM bot.jails
              RETURNING *
            `) as Record<string, unknown>[];
            return {
              id: int(row?.id),
              userId,
              moderatorId,
              reason,
              savedRoles,
              expiresAt,
              releasedAt: null,
              createdAt: now,
            };
          },
          () => {
            const rec: JailRecord = {
              id: mem.nextId++,
              userId,
              moderatorId,
              reason,
              savedRoles,
              expiresAt,
              releasedAt: null,
              createdAt: now,
            };
            mem.jails.push(rec);
            return rec;
          },
        );
      }

      case "moderation.releaseJail": {
        const userId = str(params.userId);
        const now = Date.now();
        return this.tryQuery<JailRecord | null>(
          async (sql) => {
            const [row] = (await sql`
              UPDATE bot.jails SET released_at = ${now}
              WHERE user_id = ${userId} AND released_at IS NULL
              RETURNING *
            `) as Record<string, unknown>[];
            if (!row) return null;
            return {
              id: int(row.id),
              userId: str(row.user_id),
              moderatorId: str(row.moderator_id),
              reason: optStr(row.reason),
              savedRoles: parseJsonArray<string>(row.previous_roles),
              expiresAt: row.expires_at != null ? num(row.expires_at) : null,
              releasedAt: now,
              createdAt: num(row.created_at, now),
            };
          },
          () => {
            const found = mem.jails.find((j) => j.userId === userId && j.releasedAt === null);
            if (!found) return null;
            found.releasedAt = now;
            return found;
          },
        );
      }

      case "moderation.getActiveJail": {
        const userId = str(params.userId);
        return this.tryQuery<JailRecord | null>(
          async (sql) => {
            const [row] = (await sql`
              SELECT * FROM bot.jails WHERE user_id = ${userId} AND released_at IS NULL ORDER BY created_at DESC LIMIT 1
            `) as Record<string, unknown>[];
            if (!row) return null;
            return {
              id: int(row.id),
              userId: str(row.user_id),
              moderatorId: str(row.moderator_id),
              reason: optStr(row.reason),
              savedRoles: parseJsonArray<string>(row.previous_roles),
              expiresAt: row.expires_at != null ? num(row.expires_at) : null,
              releasedAt: null,
              createdAt: num(row.created_at),
            };
          },
          () => mem.jails.find((j) => j.userId === userId && j.releasedAt === null) ?? null,
        );
      }

      case "moderation.listExpiredJails": {
        const nowMs = num(params.nowMs, Date.now());
        return this.tryQuery<JailRecord[]>(
          async (sql) => {
            const rows = (await sql`
              SELECT * FROM bot.jails WHERE released_at IS NULL AND expires_at IS NOT NULL AND expires_at <= ${nowMs}
            `) as Record<string, unknown>[];
            return rows.map((row) => ({
              id: int(row.id),
              userId: str(row.user_id),
              moderatorId: str(row.moderator_id),
              reason: optStr(row.reason),
              savedRoles: parseJsonArray<string>(row.previous_roles),
              expiresAt: row.expires_at != null ? num(row.expires_at) : null,
              releasedAt: null,
              createdAt: num(row.created_at),
            }));
          },
          () =>
            mem.jails.filter(
              (j) => j.releasedAt === null && j.expiresAt !== null && j.expiresAt <= nowMs,
            ),
        );
      }

      case "moderation.logAction": {
        const actionType = str(params.type ?? params.action, "INFO");
        const userId = optStr(params.userId);
        const moderatorId = optStr(params.targetId ?? params.moderatorId);
        const details = params.details;
        const meta =
          typeof details === "string" ? details : details != null ? JSON.stringify(details) : null;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.action_logs (id, user_id, moderator_id, action, reason, meta, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${moderatorId}, ${actionType}, NULL, ${meta}, ${now}
              FROM bot.action_logs
            `;
            return { ok: true };
          },
          () => {
            mem.actionLogs.push({
              id: mem.nextId++,
              userId,
              moderatorId,
              action: actionType,
              reason: null,
              meta,
              createdAt: now,
            });
            return { ok: true };
          },
        );
      }

      case "moderation.addWarn": {
        const userId = str(params.userId);
        const moderatorId = str(params.moderatorId);
        const reason = optStr(params.reason);
        const now = Date.now();
        return this.tryQuery<WarnRow>(
          async (sql) => {
            const [row] = (await sql`
              INSERT INTO bot.warns (id, user_id, moderator_id, reason, active, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${moderatorId}, ${reason}, 1, ${now}
              FROM bot.warns
              RETURNING *
            `) as Record<string, unknown>[];
            return {
              id: int(row?.id),
              userId,
              moderatorId,
              reason,
              active: true,
              createdAt: now,
            };
          },
          () => {
            const warn: WarnRow = {
              id: mem.nextId++,
              userId,
              moderatorId,
              reason,
              active: true,
              createdAt: now,
            };
            mem.warns.push(warn);
            return warn;
          },
        );
      }

      case "moderation.removeLastWarn": {
        const userId = str(params.userId);
        return this.tryQuery(
          async (sql) => {
            const [latest] = (await sql`
              SELECT id FROM bot.warns WHERE user_id = ${userId} AND active = 1 ORDER BY created_at DESC LIMIT 1
            `) as Array<{ id?: number }>;
            if (!latest?.id) return { removed: false };
            await sql`UPDATE bot.warns SET active = 0 WHERE id = ${latest.id}`;
            return { removed: true, id: int(latest.id) };
          },
          () => {
            const found = [...mem.warns].toReversed().find((w) => w.userId === userId && w.active);
            if (!found) return { removed: false };
            found.active = false;
            return { removed: true, id: found.id };
          },
        );
      }

      case "moderation.countWarns": {
        const userId = str(params.userId);
        return this.tryQuery(
          async (sql) => {
            const [row] =
              (await sql`SELECT count(*)::int AS c FROM bot.warns WHERE user_id = ${userId} AND active = 1`) as Array<{
                c?: number;
              }>;
            return num(row?.c, 0);
          },
          () => mem.warns.filter((w) => w.userId === userId && w.active).length,
        );
      }

      case "moderation.listActiveWarns": {
        const userId = str(params.userId);
        return this.tryQuery<WarnRow[]>(
          async (sql) => {
            const rows =
              (await sql`SELECT * FROM bot.warns WHERE user_id = ${userId} AND active = 1 ORDER BY created_at DESC`) as Record<
                string,
                unknown
              >[];
            return rows.map((r) => ({
              id: int(r.id),
              userId: str(r.user_id),
              moderatorId: str(r.moderator_id),
              reason: optStr(r.reason),
              active: true,
              createdAt: num(r.created_at),
            }));
          },
          () => mem.warns.filter((w) => w.userId === userId && w.active),
        );
      }

      case "moderation.clearWarns": {
        const userId = str(params.userId);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`UPDATE bot.warns SET active = 0 WHERE user_id = ${userId} AND active = 1 RETURNING id`) as unknown[];
            return rows.length;
          },
          () => {
            let count = 0;
            for (const w of mem.warns) {
              if (w.userId === userId && w.active) {
                w.active = false;
                count++;
              }
            }
            return count;
          },
        );
      }

      case "moderation.addBan": {
        const userId = str(params.userId);
        const moderatorId = str(params.moderatorId);
        const reason = optStr(params.reason);
        const now = Date.now();
        return this.tryQuery<BanRow>(
          async (sql) => {
            const [row] = (await sql`
              INSERT INTO bot.bans (id, user_id, moderator_id, reason, active, created_at, updated_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${moderatorId}, ${reason}, 1, ${now}, ${now}
              FROM bot.bans
              RETURNING *
            `) as Record<string, unknown>[];
            return {
              id: int(row?.id),
              userId,
              moderatorId,
              reason,
              active: true,
              createdAt: now,
              updatedAt: now,
            };
          },
          () => {
            const ban: BanRow = {
              id: mem.nextId++,
              userId,
              moderatorId,
              reason,
              active: true,
              createdAt: now,
              updatedAt: now,
            };
            mem.bans.push(ban);
            return ban;
          },
        );
      }

      case "moderation.removeBan": {
        const userId = str(params.userId);
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`UPDATE bot.bans SET active = 0, updated_at = ${now} WHERE user_id = ${userId} AND active = 1 RETURNING id`) as unknown[];
            return rows.length > 0;
          },
          () => {
            let removed = false;
            for (const b of mem.bans) {
              if (b.userId === userId && b.active) {
                b.active = false;
                removed = true;
              }
            }
            return removed;
          },
        );
      }

      case "moderation.getActiveBan": {
        const userId = str(params.userId);
        return this.tryQuery<BanRow | null>(
          async (sql) => {
            const [r] =
              (await sql`SELECT * FROM bot.bans WHERE user_id = ${userId} AND active = 1 ORDER BY created_at DESC LIMIT 1`) as Record<
                string,
                unknown
              >[];
            if (!r) return null;
            return {
              id: int(r.id),
              userId: str(r.user_id),
              moderatorId: str(r.moderator_id),
              reason: optStr(r.reason),
              active: true,
              createdAt: num(r.created_at),
              updatedAt: r.updated_at != null ? num(r.updated_at) : null,
            };
          },
          () => mem.bans.find((b) => b.userId === userId && b.active) ?? null,
        );
      }

      case "moderation.statsWindow": {
        const since = num(params.since, Date.now() - 7 * 86_400_000);
        return this.tryQuery<Record<string, number>>(
          async (sql) => {
            const rows = (await sql`
              SELECT action, count(*)::int AS c FROM bot.action_logs WHERE created_at >= ${since} GROUP BY action
            `) as Array<{ action: string; c: number }>;
            const out: Record<string, number> = {};
            for (const r of rows) out[str(r.action)] = num(r.c, 0);
            return out;
          },
          () => {
            const out: Record<string, number> = {};
            for (const l of mem.actionLogs) {
              if (l.createdAt >= since) out[l.action] = (out[l.action] ?? 0) + 1;
            }
            return out;
          },
        );
      }

      case "tickets.create": {
        const channelId = str(params.channelId);
        const ownerId = str(params.userId ?? params.ownerId);
        const kind = optStr(params.kind) ?? "report";
        const context = optStr(params.subject ?? params.context);
        const now = Date.now();
        return this.tryQuery<TicketRecord>(
          async (sql) => {
            const [row] = (await sql`
              INSERT INTO bot.tickets (id, channel_id, owner_id, kind, context, closed, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${channelId}, ${ownerId}, ${kind}, ${context}, 0, ${now}
              FROM bot.tickets
              RETURNING *
            `) as Record<string, unknown>[];
            return mapTicketRecord(
              row ?? {
                id: 1,
                channel_id: channelId,
                owner_id: ownerId,
                kind,
                context,
                closed: 0,
                created_at: now,
              },
            );
          },
          () => {
            const rec: TicketRecord & { id: number } = {
              id: mem.nextId++,
              channelId,
              userId: ownerId,
              kind,
              status: "open",
              subject: context,
              createdAt: now,
              closedAt: null,
            };
            mem.tickets.set(channelId, rec);
            return rec;
          },
        );
      }

      case "tickets.getByChannel": {
        const channelId = str(params.channelId);
        return this.tryQuery<TicketRecord | null>(
          async (sql) => {
            const [row] =
              (await sql`SELECT * FROM bot.tickets WHERE channel_id = ${channelId} LIMIT 1`) as Record<
                string,
                unknown
              >[];
            return row ? mapTicketRecord(row) : null;
          },
          () => mem.tickets.get(channelId) ?? null,
        );
      }

      case "tickets.listOpen": {
        const userId = optStr(params.userId);
        return this.tryQuery<TicketRecord[]>(
          async (sql) => {
            const rows = (
              userId
                ? await sql`SELECT * FROM bot.tickets WHERE closed = 0 AND owner_id = ${userId} ORDER BY created_at DESC`
                : await sql`SELECT * FROM bot.tickets WHERE closed = 0 ORDER BY created_at DESC`
            ) as Record<string, unknown>[];
            return rows.map(mapTicketRecord);
          },
          () =>
            [...mem.tickets.values()].filter(
              (t) => t.status === "open" && (!userId || t.userId === userId),
            ),
        );
      }

      case "tickets.close": {
        const channelId = str(params.channelId);
        const closedBy = optStr(params.closedBy);
        const now = Date.now();
        return this.tryQuery<TicketRecord | null>(
          async (sql) => {
            const [row] = (await sql`
              UPDATE bot.tickets SET closed = 1, closed_at = ${now}, closed_by = ${closedBy}
              WHERE channel_id = ${channelId}
              RETURNING *
            `) as Record<string, unknown>[];
            return row ? mapTicketRecord(row) : null;
          },
          () => {
            const t = mem.tickets.get(channelId);
            if (!t) return null;
            t.status = "closed";
            t.closedAt = now;
            return t;
          },
        );
      }

      case "tickets.claim": {
        const channelId = str(params.channelId);
        return this.rpc("tickets.getByChannel", { channelId });
      }

      // ── Vocal Tempo, Permissions, Templates, Admin Reports/Goals ────────
      case "vocalTempo.create": {
        const channelId = str(params.channelId);
        const ownerId = str(params.ownerId);
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.vocal_tempo (channel_id, owner_id, created_at)
              VALUES (${channelId}, ${ownerId}, ${Date.now()})
              ON CONFLICT (channel_id) DO UPDATE SET owner_id = EXCLUDED.owner_id
            `;
            return true;
          },
          () => {
            mem.vocalTempo.set(channelId, ownerId);
            return true;
          },
        );
      }

      case "vocalTempo.ownerOf": {
        const channelId = str(params.channelId);
        return this.tryQuery<string | null>(
          async (sql) => {
            const [row] =
              (await sql`SELECT owner_id FROM bot.vocal_tempo WHERE channel_id = ${channelId} LIMIT 1`) as Array<{
                owner_id?: string;
              }>;
            return optStr(row?.owner_id);
          },
          () => mem.vocalTempo.get(channelId) ?? null,
        );
      }

      case "vocalTempo.list": {
        return this.tryQuery<Array<{ channelId: string; ownerId: string; createdAt: number }>>(
          async (sql) => {
            const rows =
              (await sql`SELECT channel_id, owner_id, created_at FROM bot.vocal_tempo`) as Array<{
                channel_id?: string;
                owner_id?: string;
                created_at?: number | string | null;
              }>;
            return rows
              .filter((r) => typeof r.channel_id === "string" && r.channel_id.length > 0)
              .map((r) => ({
                channelId: str(r.channel_id),
                ownerId: str(r.owner_id),
                createdAt: num(r.created_at),
              }));
          },
          () =>
            [...mem.vocalTempo.entries()].map(([channelId, ownerId]) => ({
              channelId,
              ownerId,
              createdAt: 0,
            })),
        );
      }

      case "vocalTempo.remove": {
        const channelId = str(params.channelId);
        return this.tryQuery(
          async (sql) => {
            await sql`DELETE FROM bot.vocal_tempo WHERE channel_id = ${channelId}`;
            return true;
          },
          () => mem.vocalTempo.delete(channelId),
        );
      }

      case "vocalTempo.ban": {
        const ownerId = str(params.ownerId);
        const targetId = str(params.targetId);
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.vocal_tempo_bans (id, owner_id, banned_user_id, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${ownerId}, ${targetId}, ${Date.now()}
              FROM bot.vocal_tempo_bans
              WHERE NOT EXISTS (
                SELECT 1 FROM bot.vocal_tempo_bans
                WHERE owner_id = ${ownerId} AND banned_user_id = ${targetId}
              )
            `;
            return true;
          },
          () => {
            if (!mem.vocalTempoBans.has(ownerId)) mem.vocalTempoBans.set(ownerId, new Set());
            mem.vocalTempoBans.get(ownerId)!.add(targetId);
            return true;
          },
        );
      }

      case "vocalTempo.unban": {
        const ownerId = str(params.ownerId);
        const targetId = str(params.targetId);
        return this.tryQuery(
          async (sql) => {
            await sql`DELETE FROM bot.vocal_tempo_bans WHERE owner_id = ${ownerId} AND banned_user_id = ${targetId}`;
            return true;
          },
          () => {
            mem.vocalTempoBans.get(ownerId)?.delete(targetId);
            return true;
          },
        );
      }

      case "vocalTempo.listBans": {
        const ownerId = str(params.ownerId);
        return this.tryQuery<string[]>(
          async (sql) => {
            const rows =
              (await sql`SELECT DISTINCT banned_user_id FROM bot.vocal_tempo_bans WHERE owner_id = ${ownerId}`) as Array<{
                banned_user_id?: string | null;
              }>;
            return rows
              .map((r) => optStr(r.banned_user_id))
              .filter((id): id is string => id !== null);
          },
          () => [...(mem.vocalTempoBans.get(ownerId) ?? [])],
        );
      }

      case "commandPermissions.list":
        return this.tryQuery<PermissionRule[]>(
          async (sql) => {
            const rows =
              (await sql`SELECT * FROM bot.command_permissions ORDER BY name ASC`) as Record<
                string,
                unknown
              >[];
            return rows.map((r) => ({
              name: str(r.name),
              enabled: Number(r.enabled ?? 1) !== 0,
              allowedRoles: parseJsonArray<string>(r.allowed_roles),
              deniedRoles: parseJsonArray<string>(r.denied_roles),
              deniedUsers: parseJsonArray<string>(r.denied_users),
            }));
          },
          () => [...mem.permissions.values()],
        );

      case "commandPermissions.upsert": {
        const rule: PermissionRule = {
          name: str(params.name),
          enabled: params.enabled !== false,
          allowedRoles: parseJsonArray<string>(params.allowedRoles),
          deniedRoles: parseJsonArray<string>(params.deniedRoles),
          deniedUsers: parseJsonArray<string>(params.deniedUsers),
        };
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.command_permissions (name, enabled, allowed_roles, denied_roles, denied_users, updated_at)
              VALUES (${rule.name}, ${rule.enabled ? 1 : 0}, ${JSON.stringify(rule.allowedRoles)}, ${JSON.stringify(rule.deniedRoles)}, ${JSON.stringify(rule.deniedUsers)}, ${Date.now()})
              ON CONFLICT (name) DO UPDATE
              SET enabled = EXCLUDED.enabled, allowed_roles = EXCLUDED.allowed_roles,
                  denied_roles = EXCLUDED.denied_roles, denied_users = EXCLUDED.denied_users, updated_at = EXCLUDED.updated_at
            `;
            return rule;
          },
          () => {
            mem.permissions.set(rule.name, rule);
            return rule;
          },
        );
      }

      case "commandPermissions.remove": {
        const name = str(params.name);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`DELETE FROM bot.command_permissions WHERE name = ${name} RETURNING name`) as unknown[];
            return rows.length > 0;
          },
          () => mem.permissions.delete(name),
        );
      }

      case "messageTemplates.list":
        return this.tryQuery<MessageTemplate[]>(
          async (sql) => {
            const rows =
              (await sql`SELECT * FROM bot.message_templates ORDER BY event ASC`) as Record<
                string,
                unknown
              >[];
            return rows.map((r) => ({
              event: str(r.event),
              template: optStr(r.template),
              channelKey: optStr(r.channel_key),
              enabled: Number(r.enabled ?? 1) !== 0,
              updatedAt: r.updated_at != null ? num(r.updated_at) : null,
            }));
          },
          () => [...mem.templates.values()],
        );

      case "messageTemplates.upsert": {
        const event = str(params.event);
        const template = optStr(params.template);
        const channelKey = optStr(params.channelKey);
        const enabled = params.enabled !== false;
        const now = Date.now();
        const rec: MessageTemplate = { event, template, channelKey, enabled, updatedAt: now };
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.message_templates (event, template, channel_key, enabled, updated_at)
              VALUES (${event}, ${template}, ${channelKey}, ${enabled ? 1 : 0}, ${now})
              ON CONFLICT (event) DO UPDATE
              SET template = EXCLUDED.template, channel_key = EXCLUDED.channel_key,
                  enabled = EXCLUDED.enabled, updated_at = EXCLUDED.updated_at
            `;
            return rec;
          },
          () => {
            mem.templates.set(event, rec);
            return rec;
          },
        );
      }

      case "messageTemplates.reset": {
        const event = str(params.event);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`DELETE FROM bot.message_templates WHERE event = ${event} RETURNING event`) as unknown[];
            return rows.length > 0;
          },
          () => mem.templates.delete(event),
        );
      }

      case "admin.createReport": {
        const userId = str(params.userId);
        const userTag = str(params.userTag);
        const category = str(params.category, "other");
        const title = str(params.title);
        const description = str(params.description);
        const severity = str(params.severity, "minor");
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            const [row] = (await sql`
              INSERT INTO bot.admin_reports (id, user_id, user_tag, category, title, description, severity, status, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${userTag}, ${category}, ${title}, ${description}, ${severity}, 'open', ${now}
              FROM bot.admin_reports
              RETURNING id
            `) as Array<{ id?: unknown }>;
            return { id: int(row?.id, 1) };
          },
          () => {
            const id = mem.nextId++;
            mem.reports.push({
              id,
              user_id: userId,
              user_tag: userTag,
              category,
              title,
              description,
              severity,
              target_url: optStr(params.targetUrl),
              status: "open",
              resolution_notes: null,
              created_at: now,
              resolved_at: null,
            });
            return { id };
          },
        );
      }

      case "admin.resolveReport": {
        const id = int(params.id);
        const notes = optStr(params.notes);
        const now = Date.now();
        return this.tryQuery<AdminReportRow | null>(
          async (sql) => {
            const [r] = (await sql`
              UPDATE bot.admin_reports SET status = 'resolved', resolution_notes = ${notes}, resolved_at = ${now}
              WHERE id = ${id} RETURNING *
            `) as Record<string, unknown>[];
            return r ? mapReportRow(r) : null;
          },
          () => {
            const found = mem.reports.find((r) => r.id === id);
            if (!found) return null;
            found.status = "resolved";
            found.resolution_notes = notes;
            found.resolved_at = now;
            return found;
          },
        );
      }

      case "admin.listReports": {
        const status = optStr(params.status);
        return this.tryQuery<AdminReportRow[]>(
          async (sql) => {
            const rows = (
              status
                ? await sql`SELECT * FROM bot.admin_reports WHERE status = ${status} ORDER BY created_at DESC LIMIT 100`
                : await sql`SELECT * FROM bot.admin_reports ORDER BY created_at DESC LIMIT 100`
            ) as Record<string, unknown>[];
            return rows.map(mapReportRow);
          },
          () => mem.reports.filter((r) => !status || r.status === status),
        );
      }

      case "admin.createGoal": {
        const userId = str(params.userId);
        const userTag = str(params.userTag);
        const title = str(params.title);
        const description = str(params.description);
        const priority = str(params.priority, "p2");
        const targetSession = str(params.targetSession, "next");
        const assignedTo = optStr(params.assignedTo);
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            const [row] = (await sql`
              INSERT INTO bot.admin_goals (id, user_id, user_tag, title, description, priority, status, target_session, assigned_to, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${userTag}, ${title}, ${description}, ${priority}, 'open', ${targetSession}, ${assignedTo}, ${now}
              FROM bot.admin_goals
              RETURNING id
            `) as Array<{ id?: unknown }>;
            return { id: int(row?.id, 1) };
          },
          () => {
            const id = mem.nextId++;
            mem.goals.push({
              id,
              user_id: userId,
              user_tag: userTag,
              title,
              description,
              priority,
              target_session: targetSession,
              assigned_to: assignedTo,
              status: "open",
              notes: null,
              created_at: now,
              completed_at: null,
            });
            return { id };
          },
        );
      }

      case "admin.completeGoal": {
        const id = int(params.id);
        const notes = optStr(params.notes);
        const now = Date.now();
        return this.tryQuery<AdminGoalRow | null>(
          async (sql) => {
            const [r] = (await sql`
              UPDATE bot.admin_goals SET status = 'completed', notes = ${notes}, completed_at = ${now}
              WHERE id = ${id} RETURNING *
            `) as Record<string, unknown>[];
            return r ? mapGoalRow(r) : null;
          },
          () => {
            const found = mem.goals.find((g) => g.id === id);
            if (!found) return null;
            found.status = "completed";
            found.notes = notes;
            found.completed_at = now;
            return found;
          },
        );
      }

      case "admin.listGoals": {
        const status = optStr(params.status);
        return this.tryQuery<AdminGoalRow[]>(
          async (sql) => {
            const rows = (
              status
                ? await sql`SELECT * FROM bot.admin_goals WHERE status = ${status} ORDER BY created_at DESC LIMIT 100`
                : await sql`SELECT * FROM bot.admin_goals ORDER BY created_at DESC LIMIT 100`
            ) as Record<string, unknown>[];
            return rows.map(mapGoalRow);
          },
          () => mem.goals.filter((g) => !status || g.status === status),
        );
      }

      // ── Games, Guild Mirror, Invites, DM, Profiles, News, Scanlate, Training, Wiki ──
      case "games.rewardedWinsLastDay":
      case "games.gameXpLastDay": {
        const userId = str(params.userId);
        const sinceMs = num(params.sinceMs, Date.now() - 86_400_000);
        const isXp = action === "games.gameXpLastDay";
        return this.tryQuery(
          async (sql) => {
            const rows = (await sql`
              SELECT reason, meta FROM bot.action_logs
              WHERE user_id = ${userId} AND created_at >= ${sinceMs}
                AND action = ${isXp ? "XP_GAIN" : "GAME_WIN"}
            `) as Array<{ reason?: string | null; meta?: string | null }>;
            if (!isXp) return rows.length;
            return rows.reduce((sum, r) => {
              if (!r.meta) return sum;
              try {
                const parsed = JSON.parse(r.meta) as { source?: string; amount?: number };
                return parsed.source === "game" ? sum + Math.max(0, num(parsed.amount, 0)) : sum;
              } catch {
                return sum;
              }
            }, 0);
          },
          () => 0,
        );
      }

      case "guildMirror.sync": {
        const snapshot = (params.snapshot ?? {}) as GuildMirrorSnapshot;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            for (const m of snapshot.members ?? []) {
              await sql`
                INSERT INTO bot.discord_members (user_id, username, global_name, nickname, avatar_hash, guild_avatar_hash, bot, joined_at, premium_since, timeout_until, pending, role_ids, top_role_id, present, left_at, synced_at)
                VALUES (${m.user_id}, ${m.username}, ${m.global_name}, ${m.nickname}, ${m.avatar_hash}, ${m.guild_avatar_hash}, ${m.bot}, ${m.joined_at}, ${m.premium_since}, ${m.timeout_until}, ${m.pending}, ${m.role_ids}, ${m.top_role_id}, 1, NULL, ${now})
                ON CONFLICT (user_id) DO UPDATE
                SET username = EXCLUDED.username, global_name = EXCLUDED.global_name, nickname = EXCLUDED.nickname,
                    avatar_hash = EXCLUDED.avatar_hash, guild_avatar_hash = EXCLUDED.guild_avatar_hash,
                    timeout_until = EXCLUDED.timeout_until, pending = EXCLUDED.pending, role_ids = EXCLUDED.role_ids,
                    top_role_id = EXCLUDED.top_role_id, present = 1, left_at = NULL, synced_at = EXCLUDED.synced_at
              `;
            }
            for (const r of snapshot.roles ?? []) {
              await sql`
                INSERT INTO bot.discord_roles (id, name, color, position, hoist, managed, mentionable, permissions, icon, unicode_emoji, member_count, deleted_at, synced_at)
                VALUES (${r.id}, ${r.name}, ${r.color}, ${r.position}, ${r.hoist}, ${r.managed}, ${r.mentionable}, ${r.permissions}, ${r.icon}, ${r.unicode_emoji}, ${r.member_count}, NULL, ${now})
                ON CONFLICT (id) DO UPDATE
                SET name = EXCLUDED.name, color = EXCLUDED.color, position = EXCLUDED.position, hoist = EXCLUDED.hoist,
                    mentionable = EXCLUDED.mentionable, permissions = EXCLUDED.permissions, member_count = EXCLUDED.member_count,
                    deleted_at = NULL, synced_at = EXCLUDED.synced_at
              `;
            }
            for (const c of snapshot.channels ?? []) {
              await sql`
                INSERT INTO bot.discord_channels (id, name, type, parent_id, position, topic, nsfw, rate_limit, deleted_at, synced_at)
                VALUES (${c.id}, ${c.name}, ${c.type}, ${c.parent_id}, ${c.position}, ${c.topic}, ${c.nsfw}, ${c.rate_limit}, NULL, ${now})
                ON CONFLICT (id) DO UPDATE
                SET name = EXCLUDED.name, type = EXCLUDED.type, parent_id = EXCLUDED.parent_id, position = EXCLUDED.position,
                    topic = EXCLUDED.topic, nsfw = EXCLUDED.nsfw, rate_limit = EXCLUDED.rate_limit,
                    deleted_at = NULL, synced_at = EXCLUDED.synced_at
              `;
            }
            return { ok: true };
          },
          () => ({ ok: true }),
        );
      }

      case "guildMirror.upsertMember": {
        const m = params.row as GuildMemberMirrorRow | undefined;
        if (!m?.user_id) return false;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.discord_members (user_id, username, global_name, nickname, avatar_hash, guild_avatar_hash, bot, joined_at, premium_since, timeout_until, pending, role_ids, top_role_id, present, left_at, synced_at)
              VALUES (${m.user_id}, ${m.username}, ${m.global_name}, ${m.nickname}, ${m.avatar_hash}, ${m.guild_avatar_hash}, ${m.bot}, ${m.joined_at}, ${m.premium_since}, ${m.timeout_until}, ${m.pending}, ${m.role_ids}, ${m.top_role_id}, 1, NULL, ${now})
              ON CONFLICT (user_id) DO UPDATE
              SET username = EXCLUDED.username, global_name = EXCLUDED.global_name, nickname = EXCLUDED.nickname,
                  role_ids = EXCLUDED.role_ids, top_role_id = EXCLUDED.top_role_id, present = 1, left_at = NULL, synced_at = EXCLUDED.synced_at
            `;
            return true;
          },
          () => true,
        );
      }

      case "guildMirror.memberLeft": {
        const userId = str(params.userId);
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await sql`UPDATE bot.discord_members SET present = 0, left_at = ${now}, synced_at = ${now} WHERE user_id = ${userId}`;
            return true;
          },
          () => true,
        );
      }

      case "guildMirror.upsertRole": {
        const r = params.row as GuildRoleMirrorRow | undefined;
        if (!r?.id) return false;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.discord_roles (id, name, color, position, hoist, managed, mentionable, permissions, icon, unicode_emoji, member_count, deleted_at, synced_at)
              VALUES (${r.id}, ${r.name}, ${r.color}, ${r.position}, ${r.hoist}, ${r.managed}, ${r.mentionable}, ${r.permissions}, ${r.icon}, ${r.unicode_emoji}, ${r.member_count}, NULL, ${now})
              ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, color = EXCLUDED.color, position = EXCLUDED.position, deleted_at = NULL, synced_at = EXCLUDED.synced_at
            `;
            return true;
          },
          () => true,
        );
      }

      case "guildMirror.upsertChannel": {
        const c = params.row as GuildChannelMirrorRow | undefined;
        if (!c?.id) return false;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.discord_channels (id, name, type, parent_id, position, topic, nsfw, rate_limit, deleted_at, synced_at)
              VALUES (${c.id}, ${c.name}, ${c.type}, ${c.parent_id}, ${c.position}, ${c.topic}, ${c.nsfw}, ${c.rate_limit}, NULL, ${now})
              ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type, position = EXCLUDED.position, deleted_at = NULL, synced_at = EXCLUDED.synced_at
            `;
            return true;
          },
          () => true,
        );
      }

      case "invites.record": {
        const entry: InviteEntry = {
          userId: str(params.userId),
          inviterId: optStr(params.inviterId),
          code: optStr(params.code),
          joinedAt: Date.now(),
        };
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.invites_log (id, user_id, inviter_id, code, joined_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${entry.userId}, ${entry.inviterId}, ${entry.code}, ${num(entry.joinedAt)}
              FROM bot.invites_log
            `;
            return true;
          },
          () => {
            mem.invites.push(entry);
            return true;
          },
        );
      }

      case "invites.inviterOf": {
        const userId = str(params.userId);
        return this.tryQuery<InviteEntry | null>(
          async (sql) => {
            const [r] = (await sql`
              SELECT user_id, inviter_id, code, joined_at FROM bot.invites_log WHERE user_id = ${userId} ORDER BY joined_at DESC LIMIT 1
            `) as Record<string, unknown>[];
            if (!r) return null;
            return {
              userId: str(r.user_id),
              inviterId: optStr(r.inviter_id),
              code: optStr(r.code),
              joinedAt: num(r.joined_at),
            };
          },
          () => mem.invites.findLast((i) => i.userId === userId) ?? null,
        );
      }

      case "invites.stats": {
        const inviterId = str(params.inviterId);
        const weekAgo = Date.now() - 7 * 86_400_000;
        return this.tryQuery<InviteStatsResponse>(
          async (sql) => {
            const rows = (await sql`
              SELECT user_id, inviter_id, code, joined_at FROM bot.invites_log WHERE inviter_id = ${inviterId} ORDER BY joined_at DESC
            `) as Record<string, unknown>[];
            const mapped: InviteEntry[] = rows.map((r) => ({
              userId: str(r.user_id),
              inviterId: optStr(r.inviter_id),
              code: optStr(r.code),
              joinedAt: num(r.joined_at),
            }));
            return {
              total: mapped.length,
              week: mapped.filter((r) => num(r.joinedAt) >= weekAgo).length,
              firstTs: mapped.at(-1)?.joinedAt ?? null,
              recent: mapped.slice(0, 10),
            };
          },
          () => {
            const mine = mem.invites.filter((i) => i.inviterId === inviterId);
            return {
              total: mine.length,
              week: mine.filter((i) => num(i.joinedAt) >= weekAgo).length,
              firstTs: mine[0]?.joinedAt ?? null,
              recent: mine.slice(-10).toReversed(),
            };
          },
        );
      }

      case "invites.leaderboard": {
        const limit = Math.min(50, Math.max(1, int(params.limit, 15)));
        const weekAgo = Date.now() - 7 * 86_400_000;
        return this.tryQuery(
          async (sql) => {
            const rows = (await sql`
              SELECT
                inviter_id,
                COUNT(*)::bigint AS total,
                COUNT(DISTINCT user_id)::bigint AS unique_users,
                COUNT(*) FILTER (WHERE joined_at >= ${weekAgo})::bigint AS week
              FROM bot.invites_log
              WHERE inviter_id IS NOT NULL
              GROUP BY inviter_id
              ORDER BY total DESC
              LIMIT ${limit}
            `) as Array<Record<string, unknown>>;
            return rows.map((r) => ({
              inviterId: str(r.inviter_id),
              total: int(r.total, 0),
              uniqueUsers: int(r.unique_users, 0),
              week: int(r.week, 0),
            }));
          },
          () => {
            const agg = new Map<string, { total: number; users: Set<string>; week: number }>();
            for (const row of mem.invites) {
              if (!row.inviterId) continue;
              const cur = agg.get(row.inviterId) ?? { total: 0, users: new Set(), week: 0 };
              cur.total++;
              cur.users.add(row.userId);
              if (num(row.joinedAt) >= weekAgo) cur.week++;
              agg.set(row.inviterId, cur);
            }
            return [...agg.entries()]
              .map(([inviterId, v]) => ({
                inviterId,
                total: v.total,
                uniqueUsers: v.users.size,
                week: v.week,
              }))
              .sort((a, b) => b.total - a.total)
              .slice(0, limit);
          },
        );
      }

      case "dm.upsertContact": {
        const userId = str(params.userId);
        const username = optStr(params.username);
        const displayName = optStr(params.displayName);
        const allowed = Boolean(params.allowed);
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.dm_contacts (user_id, username, display_name, allowed, note, first_seen_at, last_seen_at)
              VALUES (${userId}, ${username}, ${displayName}, ${allowed ? 1 : 0}, NULL, ${now}, ${now})
              ON CONFLICT (user_id) DO UPDATE
              SET username = COALESCE(EXCLUDED.username, bot.dm_contacts.username),
                  display_name = COALESCE(EXCLUDED.display_name, bot.dm_contacts.display_name),
                  allowed = GREATEST(bot.dm_contacts.allowed, EXCLUDED.allowed),
                  last_seen_at = EXCLUDED.last_seen_at
            `;
            const [row] =
              (await sql`SELECT allowed FROM bot.dm_contacts WHERE user_id = ${userId} LIMIT 1`) as Array<{
                allowed?: unknown;
              }>;
            return { allowed: Number(row?.allowed ?? 0) !== 0 };
          },
          () => {
            const existing = mem.dmContacts.get(userId);
            const next = {
              userId,
              username: username ?? existing?.username ?? null,
              displayName: displayName ?? existing?.displayName ?? null,
              allowed: (existing?.allowed ?? false) || allowed,
              firstSeenAt: existing?.firstSeenAt ?? now,
              lastSeenAt: now,
            };
            mem.dmContacts.set(userId, next);
            return { allowed: next.allowed };
          },
        );
      }

      case "dm.recordMessage": {
        const userId = str(params.userId);
        const direction = str(params.direction, "in");
        const content = str(params.content);
        const persona = optStr(params.persona);
        const messageId = optStr(params.messageId);
        const readAt = params.readAt
          ? num(Date.parse(String(params.readAt)) || params.readAt)
          : null;
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.dm_messages (id, user_id, direction, content, persona, message_id, read_at, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${direction}, ${content}, ${persona}, ${messageId}, ${readAt}, ${now}
              FROM bot.dm_messages
            `;
            return true;
          },
          () => {
            mem.dmMessages.push({
              id: mem.nextId++,
              userId,
              direction,
              content,
              persona,
              messageId,
              readAt,
              createdAt: now,
            });
            return true;
          },
        );
      }

      case "dm.markRead": {
        const userId = str(params.userId);
        const now = Date.now();
        return this.tryQuery(
          async (sql) => {
            await sql`UPDATE bot.dm_messages SET read_at = ${now} WHERE user_id = ${userId} AND read_at IS NULL`;
            return true;
          },
          () => {
            for (const m of mem.dmMessages) {
              if (m.userId === userId && m.readAt === null) m.readAt = now;
            }
            return true;
          },
        );
      }

      case "dm.countOutbound": {
        const userId = str(params.userId);
        return this.tryQuery(
          async (sql) => {
            const [row] =
              (await sql`SELECT count(*)::int AS c FROM bot.dm_messages WHERE user_id = ${userId} AND direction = 'out'`) as Array<{
                c?: number;
              }>;
            return num(row?.c, 0);
          },
          () => mem.dmMessages.filter((m) => m.userId === userId && m.direction === "out").length,
        );
      }

      case "discordProfiles.get": {
        const userId = str(params.userId);
        return this.tryQuery<DiscordProfileRow | null>(
          async (sql) => {
            const [r] =
              (await sql`SELECT user_id, username, avatar_hash, updated_at FROM bot.discord_user_profiles WHERE user_id = ${userId} LIMIT 1`) as Record<
                string,
                unknown
              >[];
            if (!r) return null;
            return {
              user_id: str(r.user_id),
              username: optStr(r.username),
              avatar_hash: optStr(r.avatar_hash),
              updated_at: num(r.updated_at),
            };
          },
          () => mem.discordProfiles.get(userId) ?? null,
        );
      }

      case "discordProfiles.upsert": {
        const profile: DiscordProfileRow = {
          user_id: str(params.userId),
          username: optStr(params.username),
          avatar_hash: optStr(params.avatarHash),
          updated_at: num(params.updatedAt, Date.now()),
        };
        const sourceId =
          optStr(params.sourceId) ?? (process.env.SHENRON_SOURCE_ID?.trim() || "shenron-bot");
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.discord_user_profiles (user_id, username, avatar_hash, updated_at, source_id)
              VALUES (${profile.user_id}, ${profile.username}, ${profile.avatar_hash}, ${profile.updated_at}, ${sourceId})
              ON CONFLICT (user_id) DO UPDATE
              SET username = EXCLUDED.username, avatar_hash = EXCLUDED.avatar_hash, updated_at = EXCLUDED.updated_at, source_id = EXCLUDED.source_id
            `;
            return profile;
          },
          () => {
            mem.discordProfiles.set(profile.user_id, profile);
            return profile;
          },
        );
      }

      case "agentHome.ensure": {
        const agentId = str(params.agentId);
        const name = optStr(params.name);
        const language = optStr(params.language);
        const avatarUrl = optStr(params.avatarUrl);
        return this.tryQuery<AgentHomeSnapshot | null>(
          async (sql) => {
            const rows =
              (await sql`SELECT id, files FROM chat.agent_homes WHERE id = ${agentId} LIMIT 1`.catch(
                () => [],
              )) as Array<{ id?: string; files?: Record<string, string> }>;
            const existing = rows[0];
            if (existing?.id) {
              return {
                agentId: existing.id,
                name,
                language,
                avatarUrl,
                files: existing.files ?? {},
              };
            }
            return { agentId, name, language, avatarUrl };
          },
          () => {
            const snap = mem.agentHomes.get(agentId) ?? {
              agentId,
              name,
              language,
              avatarUrl,
              updatedAt: Date.now(),
            };
            mem.agentHomes.set(agentId, snap);
            return snap;
          },
        );
      }

      case "news.upsert": {
        const sourceId = str(params.sourceId);
        const sourceUrl = str(params.sourceUrl);
        const title = str(params.title);
        const titleJa = optStr(params.titleJa);
        const excerpt = optStr(params.excerpt);
        const category = optStr(params.category);
        const publishedAt = params.publishedAt
          ? num(Date.parse(String(params.publishedAt)) || params.publishedAt)
          : Date.now();
        const fetchedAt = params.fetchedAt
          ? num(Date.parse(String(params.fetchedAt)) || params.fetchedAt)
          : Date.now();
        const image = optStr(params.image);
        return this.tryQuery(
          async (sql) => {
            const existing =
              (await sql`SELECT id FROM bot.db_news WHERE source_url = ${sourceUrl} LIMIT 1`) as Array<{
                id?: number;
              }>;
            if (existing[0]?.id != null) {
              await sql`
                UPDATE bot.db_news SET title = ${title}, title_ja = ${titleJa}, excerpt = ${excerpt}, category = ${category}, fetched_at = ${fetchedAt}, image = ${image}
                WHERE id = ${existing[0].id}
              `;
              return {
                id: existing[0].id,
                sourceId,
                sourceUrl,
                title,
                titleJa,
                excerpt,
                category,
                publishedAt: String(publishedAt),
                fetchedAt: String(fetchedAt),
                image,
              };
            }
            const [inserted] = (await sql`
              INSERT INTO bot.db_news (id, source_id, source_url, title, title_ja, excerpt, category, published_at, fetched_at, image)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${sourceId}, ${sourceUrl}, ${title}, ${titleJa}, ${excerpt}, ${category}, ${publishedAt}, ${fetchedAt}, ${image}
              FROM bot.db_news
              RETURNING id
            `) as Array<{ id?: number }>;
            return {
              id: int(inserted?.id, 1),
              sourceId,
              sourceUrl,
              title,
              titleJa,
              excerpt,
              category,
              publishedAt: String(publishedAt),
              fetchedAt: String(fetchedAt),
              image,
            };
          },
          () => {
            const row = {
              id: mem.nextId++,
              sourceId,
              sourceUrl,
              title,
              titleJa,
              excerpt,
              category,
              publishedAt: String(publishedAt),
              fetchedAt: String(fetchedAt),
              image,
            };
            mem.news.push(row);
            return row;
          },
        );
      }

      case "news.deleteBySourceUrl": {
        const sourceUrl = str(params.url ?? params.sourceUrl);
        return this.tryQuery(
          async (sql) => {
            const rows =
              (await sql`DELETE FROM bot.db_news WHERE source_url = ${sourceUrl} RETURNING id`) as unknown[];
            return rows.length > 0;
          },
          () => {
            const prevLen = mem.news.length;
            mem.news = mem.news.filter((n) => n.sourceUrl !== sourceUrl);
            return mem.news.length < prevLen;
          },
        );
      }

      case "scanlate.list": {
        const status = optStr(params.status);
        const pageId = optStr(params.pageId);
        const limit = Math.min(50, Math.max(1, int(params.limit, 10)));
        const offset = Math.max(0, int(params.offset, 0));
        const filtered = [...mem.scanlate.values()].filter(
          (r) => (!status || r.status === status) && (!pageId || r.pageId === pageId),
        );
        return { rows: filtered.slice(offset, offset + limit), total: filtered.length };
      }

      case "scanlate.get":
        return mem.scanlate.get(int(params.id)) ?? null;

      case "scanlate.approve":
      case "scanlate.reject": {
        const id = int(params.id);
        const row = mem.scanlate.get(id);
        if (!row) return { ok: false, code: "not_found" };
        if (row.status !== "unreviewed") return { ok: false, code: "already_reviewed", row };
        row.reviewer = optStr(params.reviewer);
        row.status = action === "scanlate.approve" ? "approved" : "rejected";
        return {
          ok: true,
          pairsCount: row.payload.pairs?.length ?? row.payload.blocks?.length ?? 0,
          pageId: row.pageId,
          row,
        };
      }

      case "training.recordEval": {
        const m = (params.metrics ?? {}) as Record<string, unknown>;
        const recall = (m.recall ?? {}) as Record<string, unknown>;
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.rag_eval_history (id, recall_1, recall_3, recall_5, recall_10, mrr, ndcg, duration_ms, cases_count, sidecar_online, misses_count, misses_json, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1,
                ${num(recall["1"], 0)}, ${num(recall["3"], 0)}, ${num(recall["5"], 0)}, ${num(recall["10"], 0)},
                ${num(m.mrr, 0)}, ${num(m.ndcg, 0)}, ${int(m.durationMs, 0)}, ${int(m.cases, 0)},
                ${m.sidecarActive ? 1 : 0}, ${Array.isArray(m.misses) ? m.misses.length : 0},
                ${JSON.stringify(m.misses ?? [])}, ${Date.now()}
              FROM bot.rag_eval_history
            `;
            return { ok: true };
          },
          () => {
            mem.evalHistory.push({ ...m, createdAt: Date.now() });
            return { ok: true };
          },
        );
      }

      case "training.recordFeedback": {
        const userId = str(params.userId);
        const userTag = optStr(params.userTag);
        const type = optStr(params.type) ?? "feedback";
        const queryText = str(params.query);
        const rating = params.rating != null ? int(params.rating) : null;
        const status = str(params.status, "pending");
        const expected = optStr(params.expected ?? params.expectedUrl);
        const comment = optStr(params.comment ?? params.note);
        const targetId = optStr(params.targetId);
        return this.tryQuery(
          async (sql) => {
            await sql`
              INSERT INTO bot.rag_training_feedback (id, user_id, user_tag, type, query, rating, status, expected, comment, target_id, created_at)
              SELECT GREATEST(COALESCE(MAX(id), 0), 0) + 1, ${userId}, ${userTag}, ${type}, ${queryText}, ${rating}, ${status}, ${expected}, ${comment}, ${targetId}, ${Date.now()}
              FROM bot.rag_training_feedback
            `;
            return { ok: true };
          },
          () => {
            mem.feedback.push({ userId, query: queryText, rating, status, createdAt: Date.now() });
            return { ok: true };
          },
        );
      }

      case "training.addGoldCase": {
        const q = str(params.q).trim();
        const expectUrl = parseJsonArray<string>(params.expectUrl);
        if (!q || expectUrl.length === 0) return { added: false };
        mem.goldCases.push({ q, expectUrl, tags: parseJsonArray<string>(params.tags) });
        return { added: true };
      }

      case "training.stats":
        return this.tryQuery<Record<string, number>>(
          async (sql) => {
            const [fb, pend, gold, evals] = await Promise.all([
              sql`SELECT count(*)::int AS c FROM bot.rag_training_feedback`,
              sql`SELECT count(*)::int AS c FROM bot.rag_training_feedback WHERE status = 'pending'`,
              sql`SELECT count(*)::int AS c FROM bot.rag_training_feedback WHERE type = 'gold'`,
              sql`SELECT count(*)::int AS c FROM bot.rag_eval_history`,
            ]);
            return {
              totalChunks: 0,
              totalVectors: 0,
              totalFeedbacks: num((fb as Array<{ c?: number }>)[0]?.c, 0),
              pendingFeedbacks: num((pend as Array<{ c?: number }>)[0]?.c, 0),
              goldFeedbacks: num((gold as Array<{ c?: number }>)[0]?.c, 0),
              evalRuns: num((evals as Array<{ c?: number }>)[0]?.c, 0),
            };
          },
          () => ({
            totalChunks: 0,
            totalVectors: 0,
            totalFeedbacks: mem.feedback.length,
            pendingFeedbacks: mem.feedback.length,
            goldFeedbacks: mem.goldCases.length,
          }),
        );

      case "wiki.searchCharacters": {
        const query = str(params.query).trim();
        const limit = Math.min(25, Math.max(1, int(params.limit, 10)));
        return this.tryQuery<WikiCharacterRecord[]>(
          async (sql) => {
            const pattern = `%${query}%`;
            const rows = (await sql`
              SELECT id, slug, name, name_ja, name_romaji, ki, max_ki, race, gender, description, image, portrait_xv2, affiliation, origin_planet_id
              FROM bot.db_characters
              WHERE visible = true AND (name ILIKE ${pattern} OR name_ja ILIKE ${pattern} OR slug ILIKE ${pattern})
              ORDER BY id ASC LIMIT ${limit}
            `) as Record<string, unknown>[];
            return rows.map((r) => ({
              id: int(r.id),
              slug: str(r.slug ?? r.id),
              name: str(r.name),
              nameJa: optStr(r.name_ja),
              nameRomaji: optStr(r.name_romaji),
              ki: optStr(r.ki),
              maxKi: optStr(r.max_ki),
              race: optStr(r.race),
              gender: optStr(r.gender),
              description: optStr(r.description),
              image: optStr(r.image),
              portraitXv2: optStr(r.portrait_xv2),
              affiliation: optStr(r.affiliation),
              originPlanetId: r.origin_planet_id != null ? int(r.origin_planet_id) : null,
            }));
          },
          () => [],
        );
      }

      case "wiki.getCharacter": {
        const id = int(params.id);
        return this.tryQuery<WikiCharacterWithRelations | null>(
          async (sql) => {
            const [r] = (await sql`
              SELECT id, slug, name, name_ja, name_romaji, ki, max_ki, race, gender, description, image, portrait_xv2, affiliation, origin_planet_id
              FROM bot.db_characters WHERE id = ${id} AND visible = true LIMIT 1
            `) as Record<string, unknown>[];
            if (!r) return null;
            const [transforms, planetRows, techRows] = await Promise.all([
              sql`SELECT id, name, image, ki, character_id FROM bot.db_transformations WHERE character_id = ${id} AND visible = true ORDER BY id ASC`,
              r.origin_planet_id != null
                ? sql`SELECT id, name, image, is_destroyed, description, name_ja, name_romaji FROM bot.db_planets WHERE id = ${int(r.origin_planet_id)} AND visible = true LIMIT 1`
                : Promise.resolve([]),
              sql`
                SELECT ct.character_id, ct.technique_id, t.id AS t_id, t.slug AS t_slug, t.name AS t_name, t.name_ja AS t_name_ja, t.type AS t_type, t.description AS t_description, t.creator_id AS t_creator_id, t.image AS t_image
                FROM bot.db_character_techniques ct
                JOIN bot.db_techniques t ON t.id = ct.technique_id
                WHERE ct.character_id = ${id} AND t.visible = true
              `,
            ]);
            const p = (planetRows as Record<string, unknown>[])[0];
            return {
              id: int(r.id),
              slug: str(r.slug ?? r.id),
              name: str(r.name),
              nameJa: optStr(r.name_ja),
              nameRomaji: optStr(r.name_romaji),
              ki: optStr(r.ki),
              maxKi: optStr(r.max_ki),
              race: optStr(r.race),
              gender: optStr(r.gender),
              description: optStr(r.description),
              image: optStr(r.image),
              portraitXv2: optStr(r.portrait_xv2),
              affiliation: optStr(r.affiliation),
              originPlanetId: r.origin_planet_id != null ? int(r.origin_planet_id) : null,
              originPlanet: p
                ? {
                    id: int(p.id),
                    name: str(p.name),
                    nameJa: optStr(p.name_ja),
                    nameRomaji: optStr(p.name_romaji),
                    isDestroyed: Boolean(Number(p.is_destroyed ?? 0)),
                    description: optStr(p.description),
                    image: optStr(p.image),
                  }
                : null,
              transformations: (transforms as Record<string, unknown>[]).map((t) => ({
                id: int(t.id),
                name: str(t.name),
                image: optStr(t.image),
                ki: optStr(t.ki),
                characterId: int(t.character_id),
              })),
              techniques: (techRows as Record<string, unknown>[]).map((t) => ({
                characterId: int(t.character_id),
                techniqueId: int(t.technique_id),
                technique: {
                  id: int(t.t_id),
                  slug: str(t.t_slug),
                  name: str(t.t_name),
                  nameJa: optStr(t.t_name_ja),
                  type: optStr(t.t_type),
                  description: optStr(t.t_description),
                  creatorId: t.t_creator_id != null ? int(t.t_creator_id) : null,
                  image: optStr(t.t_image),
                },
              })),
            };
          },
          () => null,
        );
      }

      case "wiki.listRaces":
        return this.tryQuery<WikiRaceRecord[]>(
          async (sql) => {
            const rows = (await sql`
              SELECT id, slug, name, name_ja, description FROM bot.db_races WHERE visible = true ORDER BY id ASC
            `) as Record<string, unknown>[];
            return rows.map((r) => ({
              id: int(r.id),
              slug: str(r.slug),
              name: str(r.name),
              nameJa: optStr(r.name_ja),
              description: optStr(r.description),
            }));
          },
          () => [],
        );

      case "wiki.listCharactersByRace": {
        const race = str(params.race).trim();
        return this.tryQuery<WikiCharacterRecord[]>(
          async (sql) => {
            const rows = (await sql`
              SELECT id, slug, name, name_ja, name_romaji, ki, max_ki, race, gender, description, image, portrait_xv2, affiliation, origin_planet_id
              FROM bot.db_characters
              WHERE visible = true AND race ILIKE ${race}
              ORDER BY id ASC LIMIT 100
            `) as Record<string, unknown>[];
            return rows.map((r) => ({
              id: int(r.id),
              slug: str(r.slug ?? r.id),
              name: str(r.name),
              nameJa: optStr(r.name_ja),
              nameRomaji: optStr(r.name_romaji),
              ki: optStr(r.ki),
              maxKi: optStr(r.max_ki),
              race: optStr(r.race),
              gender: optStr(r.gender),
              description: optStr(r.description),
              image: optStr(r.image),
              portraitXv2: optStr(r.portrait_xv2),
              affiliation: optStr(r.affiliation),
              originPlanetId: r.origin_planet_id != null ? int(r.origin_planet_id) : null,
            }));
          },
          () => [],
        );
      }

      case "wiki.listPlanets":
        return this.tryQuery<WikiPlanetRecord[]>(
          async (sql) => {
            const rows = (await sql`
              SELECT id, name, image, is_destroyed, description, name_ja, name_romaji FROM bot.db_planets WHERE visible = true ORDER BY id ASC
            `) as Record<string, unknown>[];
            return rows.map((p) => ({
              id: int(p.id),
              name: str(p.name),
              nameJa: optStr(p.name_ja),
              nameRomaji: optStr(p.name_romaji),
              isDestroyed: Boolean(Number(p.is_destroyed ?? 0)),
              description: optStr(p.description),
              image: optStr(p.image),
            }));
          },
          () => [],
        );

      case "wiki.getPlanet": {
        const id = int(params.id);
        return this.tryQuery<(WikiPlanetRecord & { characters: WikiCharacterRecord[] }) | null>(
          async (sql) => {
            const [p] = (await sql`
              SELECT id, name, image, is_destroyed, description, name_ja, name_romaji FROM bot.db_planets WHERE id = ${id} AND visible = true LIMIT 1
            `) as Record<string, unknown>[];
            if (!p) return null;
            const chars = (await sql`
              SELECT id, slug, name, name_ja, name_romaji, ki, max_ki, race, gender, description, image, portrait_xv2, affiliation, origin_planet_id
              FROM bot.db_characters WHERE origin_planet_id = ${id} AND visible = true ORDER BY id ASC
            `) as Record<string, unknown>[];
            return {
              id: int(p.id),
              name: str(p.name),
              nameJa: optStr(p.name_ja),
              nameRomaji: optStr(p.name_romaji),
              isDestroyed: Boolean(Number(p.is_destroyed ?? 0)),
              description: optStr(p.description),
              image: optStr(p.image),
              characters: chars.map((r) => ({
                id: int(r.id),
                slug: str(r.slug ?? r.id),
                name: str(r.name),
                nameJa: optStr(r.name_ja),
                nameRomaji: optStr(r.name_romaji),
                ki: optStr(r.ki),
                maxKi: optStr(r.max_ki),
                race: optStr(r.race),
                gender: optStr(r.gender),
                description: optStr(r.description),
                image: optStr(r.image),
                portraitXv2: optStr(r.portrait_xv2),
                affiliation: optStr(r.affiliation),
                originPlanetId: r.origin_planet_id != null ? int(r.origin_planet_id) : null,
              })),
            };
          },
          () => null,
        );
      }

      default:
        throw new Error(`Unknown RPC action: ${action}`);
    }
  }
}
