// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import type { ShenronUserResult } from "@/lib/shenron";
import {
  buildShenronUserFromDbSnapshot,
  toFiniteNumber,
  type AchievementRow,
  type BotUserRow,
  type DiscordMemberRow,
  type DiscordRoleRow,
  type InventoryRow,
  type SiteUserRow,
} from "@/lib/profile-db-mapper";

type FusionRow = {
  user_a: string;
  user_b: string;
  created_at: number | string | null;
};

function toRows<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (
    raw &&
    typeof raw === "object" &&
    "rows" in raw &&
    Array.isArray((raw as { rows: unknown }).rows)
  ) {
    return (raw as { rows: T[] }).rows;
  }
  return [];
}

/**
 * Direct PostgreSQL fallback for `getShenronUserResult` when the external bot
 * API (`SHENRON_API_URL`) is unreachable (HTTP 502/503/timeout).
 */
export async function readShenronUserFromDb(discordId: string): Promise<ShenronUserResult> {
  let dbReachable = false;

  const [botUserRes, memberRes, siteUserRes, achRes, invRes, fusionRes] = await Promise.all([
    db
      .execute(sql`
        SELECT id, xp, zeni, last_level_reached, equipped_card, equipped_badge,
               equipped_color, equipped_title, equipped_banner
        FROM bot.users
        WHERE id = ${discordId}
        LIMIT 1
      `)
      .then((res) => {
        dbReachable = true;
        return toRows<BotUserRow>(res);
      })
      .catch(() => [] as BotUserRow[]),
    db
      .execute(sql`
        SELECT user_id, username, global_name, nickname, avatar_hash, top_role_id
        FROM bot.discord_members
        WHERE user_id = ${discordId}
        LIMIT 1
      `)
      .then((res) => {
        dbReachable = true;
        return toRows<DiscordMemberRow>(res);
      })
      .catch(() => [] as DiscordMemberRow[]),
    db
      .execute(sql`
        SELECT discord_id, username, avatar
        FROM public.users
        WHERE discord_id = ${discordId}
        LIMIT 1
      `)
      .then((res) => {
        dbReachable = true;
        return toRows<SiteUserRow>(res);
      })
      .catch(() => [] as SiteUserRow[]),
    db
      .execute(sql`
        SELECT code, unlocked_at
        FROM bot.achievements
        WHERE user_id = ${discordId}
        ORDER BY unlocked_at DESC
        LIMIT 100
      `)
      .then((res) => toRows<AchievementRow>(res))
      .catch(() => [] as AchievementRow[]),
    db
      .execute(sql`
        SELECT item_type, item_key
        FROM bot.inventory
        WHERE user_id = ${discordId}
        LIMIT 100
      `)
      .then((res) => toRows<InventoryRow>(res))
      .catch(() => [] as InventoryRow[]),
    db
      .execute(sql`
        SELECT user_a, user_b, created_at
        FROM bot.fusions
        WHERE user_a = ${discordId} OR user_b = ${discordId}
        LIMIT 1
      `)
      .then((res) => toRows<FusionRow>(res))
      .catch(() => [] as FusionRow[]),
  ]);

  if (!dbReachable) return { status: "unavailable" };

  const botUser = botUserRes[0] ?? null;
  const discordMember = memberRes[0] ?? null;
  const siteUser = siteUserRes[0] ?? null;

  if (!botUser && !discordMember && !siteUser) {
    return { status: "absent" };
  }

  const fusionRow = fusionRes[0] ?? null;
  const partnerId = fusionRow
    ? fusionRow.user_a === discordId
      ? fusionRow.user_b
      : fusionRow.user_a
    : null;

  const [roleRows, partnerMemberRows] = await Promise.all([
    discordMember?.top_role_id
      ? db
          .execute(sql`
            SELECT id, name, color
            FROM bot.discord_roles
            WHERE id = ${discordMember.top_role_id}
            LIMIT 1
          `)
          .then((res) => toRows<DiscordRoleRow>(res))
          .catch(() => [] as DiscordRoleRow[])
      : Promise.resolve([] as DiscordRoleRow[]),
    partnerId
      ? db
          .execute(sql`
            SELECT user_id, username, global_name, nickname, avatar_hash, top_role_id
            FROM bot.discord_members
            WHERE user_id = ${partnerId}
            LIMIT 1
          `)
          .then((res) => toRows<DiscordMemberRow>(res))
          .catch(() => [] as DiscordMemberRow[])
      : Promise.resolve([] as DiscordMemberRow[]),
  ]);

  const partnerMember = partnerMemberRows[0] ?? null;
  const partnerName =
    partnerMember?.nickname?.trim() ||
    partnerMember?.global_name?.trim() ||
    partnerMember?.username?.trim() ||
    partnerId;

  const user = buildShenronUserFromDbSnapshot(discordId, {
    botUser,
    discordMember,
    topRole: roleRows[0] ?? null,
    siteUser,
    achievements: achRes,
    inventory: invRes,
    fusion:
      fusionRow && partnerId
        ? {
            partnerId,
            partnerName,
            createdAt: toFiniteNumber(fusionRow.created_at, Date.now()),
          }
        : null,
  });

  return user ? { status: "ok", user } : { status: "absent" };
}
