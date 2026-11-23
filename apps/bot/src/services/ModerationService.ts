import { singleton, inject } from "tsyringe";
import type { Guild, GuildMember } from "discord.js";
import { BackendClient } from "~/lib/backend-client";
import { env } from "~/lib/env";
import { logger } from "~/lib/logger";

export interface WarnRow {
  id: number;
  userId: string;
  moderatorId: string;
  reason: string | null;
  active: boolean;
  createdAt: Date;
}

export interface JailRow {
  id: number;
  userId: string;
  moderatorId: string;
  reason: string | null;
  expiresAt: Date | null;
  releasedAt: Date | null;
  previousRoles: string | null;
  createdAt: Date;
}

export interface BanRow {
  id: number;
  userId: string;
  moderatorId: string;
  reason: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt?: Date | null;
}

export interface ActionLogRow {
  id: number;
  action: string;
  userId: string | null;
  moderatorId: string | null;
  reason: string | null;
  meta: string | null;
  createdAt: Date;
}

export function parseRoleSnapshot(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((r): r is string => typeof r === "string") : [];
  } catch {
    return [];
  }
}

export function restorableRoles(
  rows: readonly { previousRoles: string | null }[],
  guild: Pick<Guild, "id" | "roles">,
  jailRoleId: string | undefined,
  me: GuildMember | null | undefined,
): string[] {
  const top = me?.roles.highest.position ?? Number.POSITIVE_INFINITY;
  const out = new Set<string>();
  for (const row of rows) {
    for (const id of parseRoleSnapshot(row.previousRoles)) {
      if (id === guild.id || id === jailRoleId) continue;
      const role = guild.roles.cache.get(id);
      if (!role || role.managed || role.position >= top) continue;
      out.add(id);
    }
  }
  return [...out];
}

function toDate(v: unknown): Date {
  if (v instanceof Date) return v;
  if (typeof v === "number" || typeof v === "string") return new Date(v);
  return new Date();
}

function toNullableDate(v: unknown): Date | null {
  if (v === null || v === undefined) return null;
  return toDate(v);
}

function hydrateJail(raw: Record<string, unknown>): JailRow {
  return {
    id: Number(raw.id ?? 0),
    userId: String(raw.userId ?? ""),
    moderatorId: String(raw.moderatorId ?? ""),
    reason: typeof raw.reason === "string" ? raw.reason : null,
    expiresAt: toNullableDate(raw.expiresAt),
    releasedAt: toNullableDate(raw.releasedAt),
    previousRoles:
      typeof raw.previousRoles === "string"
        ? raw.previousRoles
        : Array.isArray(raw.savedRoles)
          ? JSON.stringify(raw.savedRoles)
          : null,
    createdAt: toDate(raw.createdAt),
  };
}

function hydrateWarn(raw: Record<string, unknown>): WarnRow {
  return {
    id: Number(raw.id ?? 0),
    userId: String(raw.userId ?? ""),
    moderatorId: String(raw.moderatorId ?? ""),
    reason: typeof raw.reason === "string" ? raw.reason : null,
    active: Boolean(raw.active ?? true),
    createdAt: toDate(raw.createdAt),
  };
}

function hydrateBan(raw: Record<string, unknown>): BanRow {
  return {
    id: Number(raw.id ?? 0),
    userId: String(raw.userId ?? ""),
    moderatorId: String(raw.moderatorId ?? ""),
    reason: typeof raw.reason === "string" ? raw.reason : null,
    active: Boolean(raw.active ?? true),
    createdAt: toDate(raw.createdAt),
    updatedAt: toNullableDate(raw.updatedAt),
  };
}

@singleton()
export class ModerationService {
  constructor(@inject(BackendClient) private backend: BackendClient) {}

  async log(
    action: string,
    userId: string | null,
    moderatorId: string | null,
    reason?: string,
    meta?: unknown,
  ) {
    await this.backend.moderation
      .logAction({
        type: action,
        userId,
        targetId: moderatorId,
        details: {
          moderatorId,
          reason: reason ?? null,
          meta: meta ?? null,
        },
      })
      .catch(() => null);
  }

  async addWarn(userId: string, moderatorId: string, reason?: string) {
    await this.backend.rpc("moderation.addWarn", { userId, moderatorId, reason: reason ?? null });
    await this.log("WARN", userId, moderatorId, reason);
  }

  async removeLastWarn(userId: string, moderatorId?: string): Promise<boolean> {
    const res = await this.backend.rpcOr<{ removed: boolean; id?: number }>(
      "moderation.removeLastWarn",
      { userId, moderatorId: moderatorId ?? null },
      { removed: false },
    );
    if (!res.removed) return false;
    await this.log("UNWARN", userId, moderatorId ?? null, res.id ? `removed warn #${res.id}` : undefined);
    return true;
  }

  async countWarns(userId: string): Promise<number> {
    return this.backend.rpcOr<number>("moderation.countWarns", { userId }, 0);
  }

  async jail(member: GuildMember, moderatorId: string, reason?: string, durationMs?: number) {
    const roleId = env.JAIL_ROLE_ID;
    if (!roleId) throw new Error("JAIL_ROLE_ID not configured");

    const me = await member.guild.members.fetchMe();
    const jailRole = member.guild.roles.cache.get(roleId);
    if (jailRole && jailRole.position >= me.roles.highest.position) {
      throw new Error(
        `Le rôle jail (${jailRole.name}) est au-dessus du plus haut rôle du bot (${me.roles.highest.name}). Déplace-le dans Paramètres → Rôles.`,
      );
    }

    const prev = member.roles.cache
      .filter((r) => r.id !== member.guild.id && r.id !== roleId)
      .map((r) => r.id);
    const expiresAt = durationMs ? Date.now() + durationMs : null;

    await this.backend.moderation.createJail({
      userId: member.id,
      moderatorId,
      reason: reason ?? null,
      savedRoles: prev,
      expiresAt,
    });

    const botHighestPosition = me.roles.highest.position;
    const rolesToKeep = member.roles.cache
      .filter(
        (r) =>
          r.id === member.guild.id ||
          r.position >= botHighestPosition ||
          r.managed,
      )
      .map((r) => r.id);

    if (!rolesToKeep.includes(roleId)) {
      rolesToKeep.push(roleId);
    }

    try {
      await member.roles.set(rolesToKeep, `jail by ${moderatorId}`);
    } catch (err) {
      logger.warn(
        { err, userId: member.id },
        "member.roles.set failed for jail, falling back to manual add/remove",
      );

      await member.roles.add(roleId, `jail by ${moderatorId}`).catch((addErr) => {
        logger.error({ err: addErr }, "Failed to add jail role");
        throw addErr;
      });

      const rolesToRemove = member.roles.cache.filter(
        (r) =>
          r.id !== member.guild.id &&
          r.id !== roleId &&
          r.position < botHighestPosition &&
          !r.managed,
      );

      for (const r of rolesToRemove.values()) {
        await member.roles.remove(r.id, `jail by ${moderatorId}`).catch((remErr) => {
          logger.error({ err: remErr, roleId: r.id }, "Failed to remove role during jail fallback");
        });
      }
    }

    await this.log("JAIL", member.id, moderatorId, reason, { durationMs, previousRoles: prev });
  }

  async unjail(
    guild: Guild,
    userId: string,
    moderatorId: string,
    reason?: string,
  ): Promise<boolean> {
    const active = await this.getActiveJail(userId);
    const open = active ? [active] : [];
    const member = await guild.members.fetch(userId).catch(() => null);
    const roleId = env.JAIL_ROLE_ID;
    const isJailedOnDiscord = !!roleId && !!member?.roles.cache.has(roleId);
    if (open.length === 0 && !isJailedOnDiscord) return false;

    if (member) {
      const restore = restorableRoles(open, guild, roleId, member.guild.members.me);
      const rolesToSet = member.roles.cache
        .filter((r) => r.id !== guild.id && r.id !== roleId)
        .map((r) => r.id);
      for (const r of restore) {
        if (!rolesToSet.includes(r)) rolesToSet.push(r);
      }

      try {
        await member.roles.set(rolesToSet, `unjail by ${moderatorId}`);
      } catch (err) {
        logger.warn({ err, userId }, "member.roles.set failed in unjail, falling back");
        if (roleId) await member.roles.remove(roleId).catch(() => {});
        for (const r of restore) {
          await member.roles.add(r).catch(() => {});
        }
      }
    }

    if (open.length > 0) {
      await this.backend.moderation.releaseJail(userId).catch(() => null);
    }
    await this.log("UNJAIL", userId, moderatorId, reason);
    return true;
  }

  async getActiveJail(userId: string): Promise<JailRow | undefined> {
    const raw = await this.backend.moderation.getActiveJail(userId).catch(() => null);
    return raw ? hydrateJail(raw as unknown as Record<string, unknown>) : undefined;
  }

  async manuallyJail(userId: string, moderatorId: string, previousRoles: string[]) {
    const active = await this.getActiveJail(userId);
    if (!active) {
      await this.backend.moderation.createJail({
        userId,
        moderatorId,
        reason: "Manual role assignment",
        savedRoles: previousRoles,
        expiresAt: null,
      });
      await this.log("JAIL", userId, moderatorId, "Manual role assignment");
    }
  }

  async addBan(userId: string, moderatorId: string, reason?: string) {
    await this.backend.rpc("moderation.addBan", { userId, moderatorId, reason: reason ?? null });
    await this.log("BAN", userId, moderatorId, reason);
  }

  async removeBan(userId: string, moderatorId?: string, reason?: string): Promise<boolean> {
    const ok = await this.backend.rpcOr<boolean>(
      "moderation.removeBan",
      { userId, moderatorId: moderatorId ?? null, reason: reason ?? null },
      false,
    );
    if (ok) await this.log("UNBAN", userId, moderatorId ?? null, reason);
    return ok;
  }

  async getActiveBan(userId: string): Promise<BanRow | undefined> {
    const raw = await this.backend.rpcOr<Record<string, unknown> | null>(
      "moderation.getActiveBan",
      { userId },
      null,
    );
    return raw ? hydrateBan(raw) : undefined;
  }

  async listActiveWarns(userId: string): Promise<WarnRow[]> {
    const rows = await this.backend.rpcOr<Record<string, unknown>[]>(
      "moderation.listActiveWarns",
      { userId },
      [],
    );
    return rows.map(hydrateWarn);
  }

  async listAllActiveWarns(limit = 100, offset = 0) {
    const res = await this.backend.rpcOr<{
      rows: Record<string, unknown>[];
      total: number;
    }>("moderation.listAllActiveWarns", { limit, offset }, { rows: [], total: 0 });
    return { rows: res.rows.map(hydrateWarn), total: res.total, limit, offset };
  }

  async unwarnById(warnId: number, moderatorId?: string): Promise<boolean> {
    return this.backend.rpcOr<boolean>(
      "moderation.unwarnById",
      { warnId, moderatorId: moderatorId ?? null },
      false,
    );
  }

  async clearWarns(userId: string, moderatorId: string): Promise<number> {
    const count = await this.backend.rpcOr<number>(
      "moderation.clearWarns",
      { userId, moderatorId },
      0,
    );
    if (count > 0) await this.log("CLEARWARNS", userId, moderatorId, undefined, { count });
    return count;
  }

  async listActiveJails(limit = 100, offset = 0) {
    const res = await this.backend.rpcOr<{
      rows: Record<string, unknown>[];
      total: number;
    }>("moderation.listActiveJails", { limit, offset }, { rows: [], total: 0 });
    return { rows: res.rows.map(hydrateJail), total: res.total, limit, offset };
  }

  async listActiveBans(limit = 100, offset = 0) {
    const res = await this.backend.rpcOr<{
      rows: Record<string, unknown>[];
      total: number;
    }>("moderation.listActiveBans", { limit, offset }, { rows: [], total: 0 });
    return { rows: res.rows.map(hydrateBan), total: res.total, limit, offset };
  }

  async note(userId: string, moderatorId: string, content: string) {
    await this.log("NOTE", userId, moderatorId, content);
  }

  async statsWindow(windowMs = 7 * 86_400_000) {
    const since = Date.now() - windowMs;
    const byAction = await this.backend.rpcOr<Record<string, number>>(
      "moderation.statsWindow",
      { windowMs, since },
      {},
    );
    return { windowMs, since, byAction };
  }

  async recentActions(limit = 50, actionsFilter?: string[]): Promise<ActionLogRow[]> {
    const rows = await this.backend.rpcOr<Array<Record<string, unknown>>>(
      "moderation.recentActions",
      { limit, actionsFilter },
      [],
    );
    return rows.map((r) => ({
      id: Number(r.id ?? 0),
      action: String(r.action ?? ""),
      userId: typeof r.userId === "string" ? r.userId : null,
      moderatorId: typeof r.moderatorId === "string" ? r.moderatorId : null,
      reason: typeof r.reason === "string" ? r.reason : null,
      meta: typeof r.meta === "string" ? r.meta : null,
      createdAt: toDate(r.createdAt),
    }));
  }
}
