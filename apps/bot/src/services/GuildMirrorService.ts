import type {
  Guild,
  GuildMember,
  NonThreadGuildBasedChannel,
  PartialGuildMember,
  Role,
} from "discord.js";
import { inject, singleton } from "tsyringe";
import { BackendClient } from "~/lib/backend-client";
import { isGatewayRateLimit } from "~/lib/guild-members";
import { logger } from "~/lib/logger";

export type MemberRow = {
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
};

export type RoleRow = {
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
};

export type ChannelRow = {
  id: string;
  name: string;
  type: number;
  parent_id: string | null;
  position: number;
  topic: string | null;
  nsfw: number;
  rate_limit: number;
};

export type SyncReport = {
  members: number;
  membersLeft: number;
  roles: number;
  rolesDeleted: number;
  channels: number;
  channelsDeleted: number;
  membersComplete: boolean;
  durationMs: number;
};

const flag = (v: unknown) => (v ? 1 : 0);

export function memberRow(m: GuildMember, guildId: string): MemberRow {
  const roleIds = [...m.roles.cache.keys()].filter((id) => id !== guildId);
  const top = m.roles.highest;
  return {
    user_id: m.id,
    username: m.user.username,
    global_name: m.user.globalName ?? null,
    nickname: m.nickname ?? null,
    avatar_hash: m.user.avatar ?? null,
    guild_avatar_hash: m.avatar ?? null,
    bot: flag(m.user.bot),
    joined_at: m.joinedTimestamp ?? null,
    premium_since: m.premiumSinceTimestamp ?? null,
    timeout_until: m.communicationDisabledUntilTimestamp ?? null,
    pending: flag(m.pending),
    role_ids: JSON.stringify(roleIds),
    top_role_id: top && top.id !== guildId ? top.id : null,
  };
}

export function roleRow(r: Role): RoleRow {
  return {
    id: r.id,
    name: r.name,
    color: r.color,
    position: r.position,
    hoist: flag(r.hoist),
    managed: flag(r.managed),
    mentionable: flag(r.mentionable),
    permissions: r.permissions.bitfield.toString(),
    icon: r.icon ?? null,
    unicode_emoji: r.unicodeEmoji ?? null,
    member_count: r.members.size,
  };
}

export function channelRow(c: NonThreadGuildBasedChannel): ChannelRow {
  const anyC = c as NonThreadGuildBasedChannel & {
    topic?: string | null;
    nsfw?: boolean;
    rateLimitPerUser?: number;
  };
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    parent_id: c.parentId ?? null,
    position: "rawPosition" in c ? c.rawPosition : 0,
    topic: anyC.topic ?? null,
    nsfw: flag(anyC.nsfw),
    rate_limit: anyC.rateLimitPerUser ?? 0,
  };
}

type StoredMember = MemberRow & { present: number; left_at: number | null; synced_at: number };
type StoredRole = RoleRow & { deleted_at: number | null; synced_at: number };
type StoredChannel = ChannelRow & { deleted_at: number | null; synced_at: number };

/** In-memory guild mirror store (zero SQLite), optionally synced to `apps/server`. */
export class GuildMirrorStore {
  private members = new Map<string, StoredMember>();
  private roles = new Map<string, StoredRole>();
  private channels = new Map<string, StoredChannel>();

  upsertMembers(rows: MemberRow[], now = Date.now()) {
    for (const r of rows) {
      this.members.set(r.user_id, { ...r, present: 1, left_at: null, synced_at: now });
    }
  }

  markMemberLeft(userId: string, now = Date.now()) {
    const existing = this.members.get(userId);
    if (!existing) return;
    existing.present = 0;
    existing.left_at ??= now;
    existing.synced_at = now;
  }

  upsertRoles(rows: RoleRow[], now = Date.now()) {
    for (const r of rows) {
      this.roles.set(r.id, { ...r, deleted_at: null, synced_at: now });
    }
  }

  markRoleDeleted(id: string, now = Date.now()) {
    const existing = this.roles.get(id);
    if (!existing) return;
    existing.deleted_at ??= now;
    existing.synced_at = now;
  }

  upsertChannels(rows: ChannelRow[], now = Date.now()) {
    for (const r of rows) {
      this.channels.set(r.id, { ...r, deleted_at: null, synced_at: now });
    }
  }

  markChannelDeleted(id: string, now = Date.now()) {
    const existing = this.channels.get(id);
    if (!existing) return;
    existing.deleted_at ??= now;
    existing.synced_at = now;
  }

  replaceAll(
    snapshot: { members: MemberRow[]; roles: RoleRow[]; channels: ChannelRow[] },
    { membersComplete = true }: { membersComplete?: boolean } = {},
  ) {
    const now = Date.now();
    this.upsertRoles(snapshot.roles, now);
    this.upsertChannels(snapshot.channels, now);
    this.upsertMembers(snapshot.members, now);
    let membersLeft = 0;
    if (membersComplete) {
      for (const m of this.members.values()) {
        if (m.present === 1 && m.synced_at < now) {
          m.present = 0;
          m.left_at = now;
          m.synced_at = now;
          membersLeft++;
        }
      }
    }
    let rolesDeleted = 0;
    for (const r of this.roles.values()) {
      if (r.deleted_at === null && r.synced_at < now) {
        r.deleted_at = now;
        r.synced_at = now;
        rolesDeleted++;
      }
    }
    let channelsDeleted = 0;
    for (const c of this.channels.values()) {
      if (c.deleted_at === null && c.synced_at < now) {
        c.deleted_at = now;
        c.synced_at = now;
        channelsDeleted++;
      }
    }
    return { membersLeft, rolesDeleted, channelsDeleted };
  }

  stats() {
    let membersPresent = 0;
    let membersLeft = 0;
    let bots = 0;
    let boosters = 0;
    let lastSyncAt: number | null = null;
    for (const m of this.members.values()) {
      if (m.present === 1) {
        membersPresent++;
        if (m.bot === 1) bots++;
        if (m.premium_since !== null) boosters++;
      } else {
        membersLeft++;
      }
      if (lastSyncAt === null || m.synced_at > lastSyncAt) lastSyncAt = m.synced_at;
    }
    let roles = 0;
    for (const r of this.roles.values()) if (r.deleted_at === null) roles++;
    let channels = 0;
    for (const c of this.channels.values()) if (c.deleted_at === null) channels++;
    return { membersPresent, membersLeft, bots, boosters, roles, channels, lastSyncAt };
  }

  findMembers(query: string, limit = 25) {
    const q = query.toLowerCase();
    return [...this.members.values()]
      .filter(
        (m) =>
          m.user_id === query ||
          m.username.toLowerCase().includes(q) ||
          (m.global_name?.toLowerCase().includes(q) ?? false) ||
          (m.nickname?.toLowerCase().includes(q) ?? false),
      )
      .slice(0, Math.min(Math.max(limit, 1), 100));
  }
}

@singleton()
export class GuildMirrorService {
  readonly store = new GuildMirrorStore();
  private running: Promise<SyncReport> | null = null;

  constructor(@inject(BackendClient) private readonly backend: BackendClient) {}

  syncGuild(guild: Guild): Promise<SyncReport> {
    this.running ??= this.runSync(guild).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async loadMembers(guild: Guild): Promise<{ members: GuildMember[]; complete: boolean }> {
    try {
      return { members: [...(await guild.members.fetch()).values()], complete: true };
    } catch (err) {
      if (!isGatewayRateLimit(err)) throw err;
      const cache = guild.members.cache;
      const complete = guild.memberCount > 0 && cache.size >= guild.memberCount;
      logger.warn(
        { err, cached: cache.size, memberCount: guild.memberCount, complete },
        "[GUILD MIRROR] member fetch rate limited, syncing from the member cache",
      );
      return { members: [...cache.values()], complete };
    }
  }

  private async runSync(guild: Guild): Promise<SyncReport> {
    const started = Date.now();
    const [{ members, complete }, roles, channels] = await Promise.all([
      this.loadMembers(guild),
      guild.roles.fetch(),
      guild.channels.fetch(),
    ]);
    const snapshot = {
      members: members.map((m) => memberRow(m, guild.id)),
      roles: [...roles.values()].filter((r) => r.id !== guild.id).map(roleRow),
      channels: [...channels.values()]
        .filter((c): c is NonThreadGuildBasedChannel => c !== null)
        .map(channelRow),
    };
    const gone = this.store.replaceAll(snapshot, { membersComplete: complete });
    void this.backend
      .rpc("guildMirror.sync", { guildId: guild.id, snapshot, membersComplete: complete })
      .catch(() => null);
    const report: SyncReport = {
      members: snapshot.members.length,
      roles: snapshot.roles.length,
      channels: snapshot.channels.length,
      ...gone,
      membersComplete: complete,
      durationMs: Date.now() - started,
    };
    logger.info(report, "[GUILD MIRROR] full sync done");
    return report;
  }

  recordMember(m: GuildMember) {
    const row = memberRow(m, m.guild.id);
    this.store.upsertMembers([row]);
    void this.backend.rpc("guildMirror.upsertMember", { guildId: m.guild.id, row }).catch(() => null);
  }

  recordMemberLeft(m: GuildMember | PartialGuildMember) {
    this.store.markMemberLeft(m.id);
    void this.backend.rpc("guildMirror.memberLeft", { guildId: m.guild.id, userId: m.id }).catch(() => null);
  }

  recordRole(r: Role) {
    if (r.id === r.guild.id) return;
    const row = roleRow(r);
    this.store.upsertRoles([row]);
    void this.backend.rpc("guildMirror.upsertRole", { guildId: r.guild.id, row }).catch(() => null);
  }

  recordChannel(c: NonThreadGuildBasedChannel) {
    const row = channelRow(c);
    this.store.upsertChannels([row]);
    void this.backend.rpc("guildMirror.upsertChannel", { guildId: c.guild.id, row }).catch(() => null);
  }
}
