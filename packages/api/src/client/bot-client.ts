// SPDX-License-Identifier: Apache-2.0
/**
 * `@aphrody/shenron-api/bot-client` — typed HTTP client and canonical DTO
 * contracts shared across `apps/bot` and `apps/site` against the Rust `shenron-api` backend.
 *
 * Runtime class: `pure` (standard Fetch API only; no `node:`, no `bun:`, no `process.`).
 */
import type {
  BotLeaderboardRow,
  CorpusSearchResult,
  RagChunkDetails,
  WikiCharacterRecord,
  WikiCharacterWithRelations,
  WikiNewsRecord,
  WikiPlanetRecord,
  WikiRaceRecord,
} from "../contract/shared-types";
import type { ProblemDetails } from "../http";

export type {
  BotLeaderboardRow,
  CorpusSearchResult,
  RagChunkDetails,
  WikiCharacterRecord,
  WikiCharacterWithRelations,
  WikiNewsRecord,
  WikiPlanetRecord,
  WikiRaceRecord,
};

export interface BotApiClientOptions {
  /** Base origin of the Rust `shenron-api` backend (e.g. `http://127.0.0.1:3000`). */
  baseUrl: string | URL;
  /** Shared secret matching `SHENRON_BOT_API_TOKEN` on the Rust `shenron-api` backend. */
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

export interface BotStatsCounts {
  episodes: number;
  movies: number;
  sagas: number;
  games: number;
  characters: number;
  timelineEvents: number;
  mangaVolumes: number;
  techniques?: number;
  transformations?: number;
  revisions?: number;
  databooks?: {
    ouvrages: number;
    planches: number;
    transcrites: number;
  };
  botUsers: number;
  activeTickets: number;
  activeGiveaways: number;
}

export interface BotStatsResponse {
  counts: BotStatsCounts;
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

export interface GuildSettingEntry {
  key: string;
  value: string;
  updatedAt?: string | number | null;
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

// ── Shared Bot <-> Server Domain DTOs ───────────────────────────────────────

export type CosmeticType = "card" | "badge" | "color" | "title" | "banner";

export interface BotUserRow {
  id: string;
  xp: number;
  zeni: number;
  zeniFrozen?: boolean | number | null;
  messageCount: number;
  totalVoiceMs?: number | null;
  race?: string | null;
  lastLevelReached?: number | null;
  currentLevelRoleId?: string | null;
  equippedCard?: string | null;
  equippedBadge?: string | null;
  equippedColor?: string | null;
  equippedTitle?: string | null;
  equippedBanner?: string | null;
  lastDailyQuestAt?: Date | string | number | null;
  dailyStreak?: number | null;
  lastMessageAt?: Date | string | number | null;
  lastRegenAt?: Date | string | number | null;
  lastRaceRegenAt?: Date | string | number | null;
  raceBoostUntil?: Date | string | number | null;
  zenkaiUntil?: Date | string | number | null;
  bioRoleActive?: boolean | null;
  createdAt?: Date | string | number | null;
  updatedAt?: Date | string | number | null;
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
}

export interface ShopItemRow {
  key: string;
  type: CosmeticType;
  name: string;
  description?: string | null;
  price: number;
  roleId?: string | null;
  previewUrl?: string | null;
  meta?: string | null;
  enabled: boolean;
  department?: string | null;
  sortOrder?: number | null;
}

export interface InventoryRow {
  id: number;
  userId: string;
  itemType: CosmeticType;
  itemKey: string;
  acquiredAt?: Date | string | number | null;
}

export interface FusionRow {
  id: number;
  userA: string;
  userB: string;
  createdAt?: Date | string | number | null;
}

export interface AchievementRow {
  id: number;
  userId: string;
  code: string;
  unlockedAt?: Date | string | number | null;
}

export interface AchievementTrigger {
  code: string;
  description: string | null;
  pattern: string;
  flags: string | null;
  enabled: boolean;
}

export interface LevelRewardRow {
  level: number;
  roleId: string;
  xpThreshold?: number;
  zeniBonus: number;
}

export interface RaceLevelRoleRow {
  race: string;
  level: number;
  roleId: string;
}

export interface LevelThresholdRow {
  level: number;
  xp: number;
  roleId?: string;
}

export interface GiveawayRecord {
  id: number;
  channelId: string;
  messageId?: string | null;
  prize: string;
  title?: string;
  reward?: string;
  description?: string | null;
  winnersCount: number;
  hostId: string;
  endsAt: number;
  ended: boolean;
  winnerIds?: string[] | null;
  requiredRoleId?: string | null;
  minLevel?: number | null;
  entriesCount?: number;
}

export interface WarnRow {
  id: number;
  userId: string;
  moderatorId: string;
  reason: string | null;
  active: boolean;
  createdAt: Date | string | number;
}

export interface JailRow {
  id: number;
  userId: string;
  moderatorId: string;
  reason: string | null;
  expiresAt: Date | string | number | null;
  releasedAt: Date | string | number | null;
  previousRoles: string | null;
  createdAt: Date | string | number;
}

export interface BanRow {
  id: number;
  userId: string;
  moderatorId: string;
  reason: string | null;
  active: boolean;
  createdAt: Date | string | number;
  updatedAt?: Date | string | number | null;
}

export interface ActionLogRow {
  id: number;
  action: string;
  userId: string | null;
  moderatorId: string | null;
  reason: string | null;
  meta: string | null;
  createdAt: Date | string | number;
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

export type TicketKind = "report" | "achat" | "shop" | "abus";

export interface TicketRow {
  id?: number;
  channelId: string;
  ownerId: string;
  kind: TicketKind | string;
  context: string | null;
  closed: boolean;
  createdAt: Date | string | number;
  closedAt?: Date | string | number | null;
  closedBy?: string | null;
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

export interface CreateReportInput {
  userId: string;
  userTag: string;
  category: "wiki" | "bot" | "site" | "rag" | "manga" | "canon" | "databook" | "other";
  title: string;
  description: string;
  severity?: "minor" | "major" | "critical";
  targetUrl?: string;
}

export interface CreateGoalInput {
  userId: string;
  userTag: string;
  title: string;
  description: string;
  priority?: "p0" | "p1" | "p2" | "p3";
  targetSession?: string;
  assignedTo?: string;
}

export interface AdminReportRow {
  id: number;
  user_id: string;
  user_tag: string;
  category: string;
  title: string;
  description: string;
  severity: string;
  target_url: string | null;
  status: string;
  resolution_notes: string | null;
  created_at: number;
  resolved_at: number | null;
}

export interface AdminGoalRow {
  id: number;
  user_id: string;
  user_tag: string;
  title: string;
  description: string;
  priority: string;
  target_session: string;
  assigned_to?: string | null;
  status: string;
  notes: string | null;
  created_at: number;
  completed_at: number | null;
}

export interface PermissionRule {
  name: string;
  enabled: boolean;
  allowedRoles: string[];
  deniedRoles: string[];
  deniedUsers: string[];
}

export type CommandCheckResult =
  | { allowed: true }
  | {
      allowed: false;
      reason: "disabled" | "not_in_allowed_roles" | "in_denied_role" | "in_denied_users";
      rule: string;
    };

export interface MessageTemplate {
  event: string;
  template: string | null;
  channelKey: string | null;
  enabled: boolean;
  updatedAt?: Date | string | number | null;
}

export type ZeniSource =
  | "game"
  | "daily"
  | "drop"
  | "regen"
  | "level"
  | "shop_refund"
  | "admin"
  | "fusion"
  | "activity"
  | "other";

export type AntiCheatSeverity = "low" | "medium" | "high" | "critical";

export interface AntiCheatDetection {
  code: string;
  severity: AntiCheatSeverity;
  reason: string;
  meta: Record<string, unknown>;
  freeze?: boolean;
}

export interface EconomyFlagRecord {
  id: number;
  userId: string;
  code: string;
  severity: AntiCheatSeverity;
  reason: string;
  meta: Record<string, unknown>;
  resolved: boolean;
  createdAt: number;
}

export interface IndexPoint {
  day: string;
  supply: number;
  index: number;
}

export interface InflationStatus {
  enabled: boolean;
  index: number;
  referenceSupply: number;
  supply: number;
  change7d: number;
  ceiling: number;
  history: IndexPoint[];
}

export type UrsafMode = "off" | "notice" | "collect";

export interface UrsafNotice {
  id: number;
  reference: string;
  userId: string;
  flagIds: number[];
  taxable: number;
  rate: number;
  amount: number;
  collected: number;
  severity: AntiCheatSeverity;
  status: "pending" | "notified" | "collected" | "cancelled";
  createdAt: number;
  note: string | null;
}

export interface GuildMemberMirrorRow {
  user_id: string;
  username: string;
  global_name: string | null;
  nickname: string | null;
  avatar_hash: string | null;
  guild_avatar_hash: string | null;
  bot: number;
  joined_at: number | null;
  premium_since: number | null;
  timeout_until: number | null;
  pending: number;
  role_ids: string;
  top_role_id: string | null;
}

export interface GuildRoleMirrorRow {
  id: string;
  name: string;
  color: number;
  position: number;
  hoist: number;
  managed: number;
  mentionable: number;
  permissions: string;
  icon: string | null;
  unicode_emoji: string | null;
  member_count: number;
}

export interface GuildChannelMirrorRow {
  id: string;
  name: string;
  type: number;
  parent_id: string | null;
  position: number;
  topic: string | null;
  nsfw: number;
  rate_limit: number;
}

export interface GuildMirrorSnapshot {
  members: GuildMemberMirrorRow[];
  roles: GuildRoleMirrorRow[];
  channels: GuildChannelMirrorRow[];
}

export interface GuildMirrorSyncReport {
  members: number;
  membersLeft: number;
  roles: number;
  rolesDeleted: number;
  channels: number;
  channelsDeleted: number;
  membersComplete: boolean;
  durationMs: number;
}

export interface MangaCandidatePair {
  sourceText: string | null;
  translatedText: string | null;
}

export interface MangaCandidateRow {
  id: number;
  pageId: string;
  candidateHash: string;
  status: "unreviewed" | "approved" | "rejected" | "published";
  reviewer?: string | null;
  payload: {
    image?: string | null;
    source: { url?: string | null };
    pipeline: { name: string; version: string };
    pairs?: MangaCandidatePair[];
    blocks?: Array<{ text?: string | null; translation?: string | null }>;
  };
}

export interface DiscordProfileRow {
  user_id: string;
  username: string | null;
  avatar_hash: string | null;
  updated_at: number;
}

export interface AgentHomeSnapshot {
  agentId: string;
  name?: string | null;
  language?: string | null;
  avatarUrl?: string | null;
  persona?: {
    tone?: string;
    brevity?: string;
    vibe?: string;
    [key: string]: unknown;
  } | null;
  userNote?: string | null;
  files?: Record<string, string>;
  updatedAt?: number | string | null;
  [key: string]: unknown;
}

export interface InviteEntry {
  userId: string;
  inviterId: string | null;
  code: string | null;
  joinedAt: string | number;
}

export interface InviteStatsResponse {
  total: number;
  week: number;
  firstTs?: string | number | null;
  recent: InviteEntry[];
}

export interface CardThemeRow {
  id: string;
  enabled: boolean;
  name: string;
  accent: string;
  aura: string;
  bgGrad1: string;
  bgGrad2: string;
  bgGrad3: string;
  bgFile?: string | null;
  textShadow: string;
  overlayOpacity?: number;
  tintStrength?: number;
  gradientAngle?: number;
}

// ── Typed Bot RPC Contract (`POST /api/internal/bot/rpc`) ──────────────────

export interface BotRpcContract {
  ping: { params: Record<string, unknown>; result: { pong: boolean; timestamp: string } };
  stats: { params: Record<string, never>; result: BotStatsResponse };
  "rag.search": {
    params: { query?: string; q?: string; limit?: number; [k: string]: unknown };
    result: CorpusSearchResult;
  };
  "rag.getChunk": { params: { rowid: number }; result: RagChunkDetails | null };
  "wiki.lookup": {
    params: { q: string; category?: string; limit?: number };
    result: BotSearchResponse;
  };
  "guild.settings.get": { params: { guildId: string }; result: BotGuildSettingsResponse };
  "guild.settings.set": {
    params: { guildId: string; settings: Record<string, string | null> };
    result: BotGuildSettingsResponse;
  };

  // XP & Users
  "xp.getUser": { params: { userId: string }; result: BotUserProfile | null };
  "xp.findUser": { params: { userId: string }; result: BotUserRow | null };
  "xp.add": {
    params: { userId: string; amount: number; source?: string; incrementMessages?: boolean };
    result: { xp: number; granted: number; race?: string | null };
  };
  "xp.set": { params: { userId: string; xp: number }; result: BotUserProfile };
  "xp.leaderboard": {
    params: { sortBy?: string; limit?: number; offset?: number };
    result: { items: BotLeaderboardRow[] };
  };
  "xp.top": { params: { limit?: number; offset?: number }; result: BotUserRow[] };
  "xp.rankOf": { params: { userId: string }; result: number | null };
  "xp.totalUsers": { params: Record<string, never>; result: number };
  "xp.claimWindow": {
    params: {
      userId: string;
      column: "lastDailyQuestAt" | "lastMessageAt" | "lastRaceRegenAt";
      beforeMs: number;
      nowMs: number;
      extra?: Record<string, unknown>;
    };
    result: boolean;
  };
  "xp.incrementMessageCount": { params: { userId: string }; result: boolean };
  "xp.addVoiceTime": { params: { userId: string; ms: number }; result: number };
  "xp.setZenkaiUntil": { params: { userId: string; untilMs: number }; result: boolean };
  "xp.updateLevelRoleState": {
    params: { userId: string; level: number; roleId: string | null };
    result: boolean;
  };
  "xp.getLevelRewards": { params: Record<string, never>; result: LevelRewardRow[] };
  "xp.upsertLevelReward": {
    params: { level: number; roleId: string; xpThreshold?: number; zeniBonus?: number };
    result: LevelRewardRow;
  };
  "xp.removeLevelReward": { params: { level: number }; result: { ok: boolean } };
  "xp.getThresholds": { params: Record<string, never>; result: LevelThresholdRow[] };
  "xp.saveThresholds": { params: { rows: LevelThresholdRow[] }; result: LevelThresholdRow[] };
  "xp.getRaceLevelRoles": { params: Record<string, never>; result: RaceLevelRoleRow[] };
  "users.reset": { params: { userId: string }; result: boolean };
  "users.setRace": {
    params: { userId: string; race: string | null; raceChosenAt?: number };
    result: boolean;
  };

  // Economy & Fusions & Achievements
  "economy.ensureUser": { params: { userId: string }; result: BotUserProfile };
  "economy.getUser": { params: { userId: string }; result: BotUserRow | null };
  "economy.getBalance": { params: { userId: string }; result: number };
  "economy.creditZeni": {
    params: {
      userId: string;
      amount: number;
      source?: string;
      kind?: string;
      propagateFusion?: boolean;
    };
    result: { credited: number; balanceAfter: number; fusionBonus?: number };
  };
  "economy.removeZeni": {
    params: { userId: string; amount: number };
    result: { ok: boolean; balance: number };
  };
  "economy.removeZeniUpTo": { params: { userId: string; amount: number }; result: number };
  "economy.setZeni": { params: { userId: string; amount: number }; result: { balance: number } };
  "economy.listShop": { params: { type?: CosmeticType }; result: ShopItemRow[] };
  "economy.getShopItem": { params: { key: string }; result: ShopItemRow | null };
  "economy.setShopItemRole": { params: { key: string; roleId: string | null }; result: boolean };
  "economy.upsertShopItem": {
    params: {
      key: string;
      type: CosmeticType;
      name: string;
      description?: string | null;
      price: number;
      roleId?: string | null;
      previewUrl?: string | null;
      enabled?: boolean;
    };
    result: boolean;
  };
  "economy.grantItem": {
    params: { userId: string; type: CosmeticType; key: string };
    result: boolean;
  };
  "economy.removeItem": {
    params: { userId: string; type: CosmeticType; key: string };
    result: boolean;
  };
  "economy.ownsItem": {
    params: { userId: string; type: CosmeticType; key: string };
    result: boolean;
  };
  "economy.purchase": {
    params: { userId: string; itemKey: string; price: number };
    result: {
      ok: boolean;
      reason?: string;
      price?: number;
      roleId?: string | null;
      name?: string;
      type?: CosmeticType;
    };
  };
  "economy.listInventory": { params: { userId: string }; result: InventoryRow[] };
  "economy.setEquipped": {
    params: { userId: string; type: CosmeticType; key: string | null };
    result: boolean;
  };
  "economy.grantAchievement": { params: { userId: string; code: string }; result: boolean };
  "economy.revokeAchievement": { params: { userId: string; code: string }; result: boolean };
  "economy.listAchievements": { params: { userId: string }; result: AchievementRow[] };
  "economy.topRich": { params: { limit?: number; offset?: number }; result: BotUserRow[] };
  "economy.listRegisteredIds": { params: Record<string, never>; result: string[] };
  "fusions.get": {
    params: { userId: string };
    result: (FusionRow & { fusedName?: string }) | null;
  };
  "fusions.create": { params: { a: string; b: string }; result: boolean };
  "fusions.break": { params: { userId: string }; result: boolean };
  "fusions.listAll": { params: Record<string, never>; result: FusionRow[] };
  "achievements.listEnabled": { params: Record<string, never>; result: AchievementTrigger[] };
  "achievements.list": { params: Record<string, never>; result: AchievementTrigger[] };
  "achievements.get": { params: { code: string }; result: AchievementTrigger | null };
  "achievements.upsert": {
    params: {
      code: string;
      description?: string | null;
      pattern: string;
      flags?: string | null;
      enabled?: boolean;
    };
    result: AchievementTrigger;
  };
  "achievements.remove": { params: { code: string }; result: boolean };
  "achievements.setEnabled": { params: { code: string; enabled: boolean }; result: boolean };
  "cardThemes.list": { params: Record<string, never>; result: CardThemeRow[] };

  // Real-time site -> bot profile synchronization
  "profileSync.listUpdatedUsers": {
    params: { sinceMs: number; limit?: number };
    result: Array<{
      userId: string;
      equippedCard: string | null;
      equippedBadge: string | null;
      equippedColor: string | null;
      equippedTitle: string | null;
      equippedBanner: string | null;
      updatedAt: number;
    }>;
  };
  "profileSync.getCustomCardBg": {
    params: { userId: string };
    result: {
      mediaKey: string;
      imageUrl: string;
      title: string | null;
      cropX: number;
      cropY: number;
      zoom: number;
      opacity: number;
    } | null;
  };

  // AntiCheat, Inflation & URSAF
  "anticheat.inspect": {
    params: { ctx: Record<string, unknown>; thresholds: Record<string, unknown> };
    result: AntiCheatDetection[];
  };
  "anticheat.flag": {
    params: { userId: string; detection: AntiCheatDetection; autoFreezeHigh?: boolean };
    result: { id: number | null; frozen: boolean };
  };
  "inflation.moneySupply": { params: Record<string, never>; result: number };
  "inflation.history": { params: { limit?: number }; result: IndexPoint[] };
  "inflation.recordSnapshot": {
    params: { day: string; supply: number; index: number; enabled: boolean };
    result: boolean;
  };
  "ursaf.list": {
    params: { status?: string; userId?: string; limit?: number };
    result: UrsafNotice[];
  };
  "ursaf.run": {
    params: { mode: UrsafMode; rates: Record<string, number> };
    result: {
      created: number;
      collected: number;
      notices?: Array<{ notice: UrsafNotice; kind: "notified" | "collected" }>;
    };
  };
  "ursaf.cancel": {
    params: { id: number; by: string; note: string | null };
    result: UrsafNotice | null;
  };

  // Giveaways
  "giveaways.create": { params: Record<string, unknown>; result: GiveawayRecord };
  "giveaways.get": { params: { id: number }; result: GiveawayRecord | null };
  "giveaways.getByMessage": { params: { messageId: string }; result: GiveawayRecord | null };
  "giveaways.listDue": { params: { nowMs: number }; result: GiveawayRecord[] };
  "giveaways.toggleEntry": {
    params: { giveawayId: number; userId: string };
    result: { entered: boolean; count: number };
  };
  "giveaways.listEntries": { params: { giveawayId: number }; result: string[] };
  "giveaways.finish": {
    params: { giveawayId: number; winnerIds: string[] };
    result: { ok: boolean };
  };

  // Moderation & Tickets
  "moderation.createJail": { params: Record<string, unknown>; result: JailRecord };
  "moderation.releaseJail": { params: { userId: string }; result: JailRecord | null };
  "moderation.getActiveJail": { params: { userId: string }; result: JailRecord | null };
  "moderation.listExpiredJails": { params: { nowMs: number }; result: JailRecord[] };
  "moderation.logAction": {
    params: {
      type: string;
      userId?: string | null;
      targetId?: string | null;
      channelId?: string | null;
      details?: Record<string, unknown> | string | null;
    };
    result: { ok: boolean };
  };
  "moderation.addWarn": {
    params: { userId: string; moderatorId: string; reason: string | null };
    result: WarnRow;
  };
  "moderation.removeLastWarn": {
    params: { userId: string; moderatorId?: string | null };
    result: { removed: boolean; id?: number };
  };
  "moderation.countWarns": { params: { userId: string }; result: number };
  "moderation.listActiveWarns": { params: { userId: string }; result: WarnRow[] };
  "moderation.clearWarns": { params: { userId: string; moderatorId: string }; result: number };
  "moderation.addBan": {
    params: { userId: string; moderatorId: string; reason: string | null };
    result: BanRow;
  };
  "moderation.removeBan": {
    params: { userId: string; moderatorId?: string | null; reason?: string | null };
    result: boolean;
  };
  "moderation.getActiveBan": { params: { userId: string }; result: BanRow | null };
  "moderation.statsWindow": {
    params: { windowMs: number; since: number };
    result: Record<string, number>;
  };
  "tickets.create": {
    params: { channelId: string; userId: string; kind?: string | null; subject?: string | null };
    result: TicketRecord;
  };
  "tickets.getByChannel": { params: { channelId: string }; result: TicketRecord | null };
  "tickets.listOpen": { params: { userId?: string }; result: TicketRecord[] };
  "tickets.close": {
    params: { channelId: string; closedBy?: string };
    result: TicketRecord | null;
  };
  "tickets.claim": { params: { channelId: string; staffId: string }; result: TicketRecord | null };

  // Vocal, Permissions, Templates, Admin, Games, GuildMirror, Invites, DM, Profiles, News, Scanlate, Training, Wiki
  "vocalTempo.create": { params: { channelId: string; ownerId: string }; result: boolean };
  "vocalTempo.ownerOf": { params: { channelId: string }; result: string | null };
  "vocalTempo.list": {
    params: Record<string, never>;
    result: Array<{ channelId: string; ownerId: string; createdAt: number }>;
  };
  "vocalTempo.remove": { params: { channelId: string }; result: boolean };
  "vocalTempo.ban": { params: { ownerId: string; targetId: string }; result: boolean };
  "vocalTempo.unban": { params: { ownerId: string; targetId: string }; result: boolean };
  "vocalTempo.listBans": { params: { ownerId: string }; result: string[] };
  "commandPermissions.list": { params: Record<string, never>; result: PermissionRule[] };
  "commandPermissions.upsert": { params: PermissionRule; result: PermissionRule };
  "commandPermissions.remove": { params: { name: string }; result: boolean };
  "messageTemplates.list": { params: Record<string, never>; result: MessageTemplate[] };
  "messageTemplates.upsert": {
    params: Omit<MessageTemplate, "updatedAt">;
    result: MessageTemplate;
  };
  "messageTemplates.reset": { params: { event: string }; result: boolean };
  "admin.createReport": { params: CreateReportInput; result: { id: number } };
  "admin.resolveReport": { params: { id: number; notes?: string }; result: AdminReportRow | null };
  "admin.listReports": { params: { status?: string }; result: AdminReportRow[] };
  "admin.createGoal": { params: CreateGoalInput; result: { id: number } };
  "admin.completeGoal": { params: { id: number; notes?: string }; result: AdminGoalRow | null };
  "admin.listGoals": { params: { status?: string }; result: AdminGoalRow[] };
  "games.rewardedWinsLastDay": { params: { userId: string; sinceMs: number }; result: number };
  "games.gameXpLastDay": { params: { userId: string; sinceMs: number }; result: number };
  "guildMirror.sync": {
    params: { guildId: string; snapshot: GuildMirrorSnapshot; membersComplete: boolean };
    result: { ok: boolean };
  };
  "guildMirror.upsertMember": {
    params: { guildId: string; row: GuildMemberMirrorRow };
    result: boolean;
  };
  "guildMirror.memberLeft": { params: { guildId: string; userId: string }; result: boolean };
  "guildMirror.upsertRole": {
    params: { guildId: string; row: GuildRoleMirrorRow };
    result: boolean;
  };
  "guildMirror.upsertChannel": {
    params: { guildId: string; row: GuildChannelMirrorRow };
    result: boolean;
  };
  "invites.record": {
    params: { userId: string; inviterId: string | null; code: string | null };
    result: boolean;
  };
  "invites.inviterOf": { params: { userId: string }; result: InviteEntry | null };
  "invites.stats": { params: { inviterId: string }; result: InviteStatsResponse };
  "dm.upsertContact": { params: Record<string, unknown>; result: { allowed?: boolean } | null };
  "dm.recordMessage": { params: Record<string, unknown>; result: boolean };
  "dm.markRead": { params: { userId: string }; result: boolean };
  "dm.countOutbound": { params: { userId: string }; result: number };
  "discordProfiles.get": { params: { userId: string }; result: DiscordProfileRow | null };
  "discordProfiles.upsert": {
    params: {
      userId: string;
      username: string | null;
      avatarHash: string | null;
      updatedAt: number;
    };
    result: DiscordProfileRow | null;
  };
  "agentHome.ensure": {
    params: {
      agentId: string;
      name?: string | null;
      language?: string | null;
      avatarUrl?: string | null;
    };
    result: AgentHomeSnapshot | null;
  };
  "news.upsert": { params: Record<string, unknown>; result: WikiNewsRecord | null };
  "news.deleteBySourceUrl": { params: { sourceUrl: string }; result: boolean };
  "scanlate.list": {
    params: { status?: string; pageId?: string; limit?: number; offset?: number };
    result: { rows: MangaCandidateRow[]; total: number };
  };
  "scanlate.get": { params: { id: number }; result: MangaCandidateRow | null };
  "scanlate.approve": {
    params: { id: number; reviewer: string };
    result: {
      ok: boolean;
      code?: string;
      pairsCount?: number;
      pageId?: string;
      row?: MangaCandidateRow | null;
    };
  };
  "scanlate.reject": {
    params: { id: number; reviewer: string };
    result: {
      ok: boolean;
      code?: string;
      pairsCount?: number;
      pageId?: string;
      row?: MangaCandidateRow | null;
    };
  };
  "training.recordEval": { params: { metrics: Record<string, unknown> }; result: { ok: boolean } };
  "training.recordFeedback": { params: Record<string, unknown>; result: { ok: boolean } };
  "training.addGoldCase": {
    params: { q: string; expectUrl: string[]; tags?: string[]; userId?: string; username?: string };
    result: { added?: boolean } | boolean;
  };
  "training.stats": { params: Record<string, never>; result: Record<string, number> };
  "wiki.searchCharacters": {
    params: { query: string; limit?: number };
    result: WikiCharacterRecord[];
  };
  "wiki.getCharacter": { params: { id: number }; result: WikiCharacterWithRelations | null };
  "wiki.listRaces": { params: Record<string, never>; result: WikiRaceRecord[] };
  "wiki.listCharactersByRace": { params: { race: string }; result: WikiCharacterRecord[] };
  "wiki.listPlanets": { params: Record<string, never>; result: WikiPlanetRecord[] };
  "wiki.getPlanet": { params: { id: number }; result: WikiPlanetRecord | null };
}

export type BotRpcAction = keyof BotRpcContract;
export type BotRpcParams<M extends BotRpcAction> = BotRpcContract[M]["params"];
export type BotRpcResult<M extends BotRpcAction> = BotRpcContract[M]["result"];

const DEFAULT_BOT_TIMEOUT_MS = 10_000;

function joinUrl(baseUrl: string | URL, path: string): URL {
  const base = new URL(String(baseUrl));
  const prefix = base.pathname.replace(/\/+$/, "");
  return new URL(`${prefix}${path}`, base.origin);
}

function appendQuery(
  url: URL,
  query?: Record<string, string | number | boolean | undefined | null>,
): void {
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
          parsed &&
          typeof parsed === "object" &&
          "error" in parsed &&
          typeof (parsed as { error: unknown }).error === "string"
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
      request<BotEpisodeDetail>("GET", `/api/v1/episodes/${encodeURIComponent(String(slugOrId))}`, {
        auth: false,
      }),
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
    callRpc: <M extends BotRpcAction>(action: M, params: BotRpcParams<M>) =>
      request<BotRpcResponse<BotRpcResult<M>>>("POST", "/api/internal/bot/rpc", {
        body: { action, params },
      }),
  };
}

export type BotApiClient = ReturnType<typeof createBotApiClient>;
