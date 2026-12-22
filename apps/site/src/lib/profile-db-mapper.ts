// SPDX-License-Identifier: Apache-2.0
/**
 * Pure mapper converting PostgreSQL mirror rows (`bot.users`, `bot.discord_members`,
 * `public.users`, achievements, inventory, fusion) into `ShenronUser`.
 */
import {
  DEFAULT_LEVEL_THRESHOLDS,
  calculateLevelForXP,
  calculateNextThresholdFrom,
} from "@aphrody/shenron-config/xp";
import { discordDefaultAvatarUrl } from "@aphrody/shenron-config/public-urls";
import type { ShenronUser } from "@/lib/shenron";

export type BotUserRow = {
  id: string;
  xp: number | string | null;
  zeni: number | string | null;
  last_level_reached: number | string | null;
  equipped_card: string | null;
  equipped_badge: string | null;
  equipped_color: string | null;
  equipped_title: string | null;
  equipped_banner: string | null;
};

export type DiscordMemberRow = {
  user_id: string;
  username: string | null;
  global_name: string | null;
  nickname: string | null;
  avatar_hash: string | null;
  top_role_id: string | null;
};

export type DiscordRoleRow = {
  id: string;
  name: string | null;
  color: number | string | null;
};

export type SiteUserRow = {
  discord_id: string;
  username: string | null;
  avatar: string | null;
};

export type AchievementRow = {
  code: string;
  unlocked_at: number | string | null;
};

export type InventoryRow = {
  item_type: string;
  item_key: string;
};

export interface ProfileDbSnapshot {
  botUser: BotUserRow | null;
  discordMember: DiscordMemberRow | null;
  topRole: DiscordRoleRow | null;
  siteUser: SiteUserRow | null;
  achievements: readonly AchievementRow[];
  inventory: readonly InventoryRow[];
  fusion: { partnerId: string; partnerName: string | null; createdAt: number | string } | null;
  /** Active server XP curve from `bot.guild_settings` (`xp.thresholds`) + `bot.level_rewards`. */
  levelThresholds?: ReadonlyArray<{ level: number; xp: number }>;
}

export function toFiniteNumber(value: number | string | null | undefined, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function formatDiscordHexColor(raw: number | string | null | undefined): string | null {
  const n = toFiniteNumber(raw, 0);
  if (n <= 0) return null;
  return `#${Math.trunc(n).toString(16).padStart(6, "0")}`;
}

function buildDiscordAvatarUrl(
  discordId: string,
  avatarHash: string | null | undefined,
  siteAvatar: string | null | undefined,
): { avatar: string | null; avatarUrl: string | null } {
  const hash = avatarHash?.trim() || null;
  if (hash) {
    const ext = hash.startsWith("a_") ? "gif" : "png";
    return {
      avatar: hash,
      avatarUrl: `https://cdn.discordapp.com/avatars/${discordId}/${hash}.${ext}?size=512`,
    };
  }
  const siteAv = siteAvatar?.trim() || null;
  if (siteAv && /^https?:\/\//i.test(siteAv)) {
    return { avatar: null, avatarUrl: siteAv };
  }
  return { avatar: null, avatarUrl: discordDefaultAvatarUrl(discordId) };
}

export function buildShenronUserFromDbSnapshot(
  discordId: string,
  snapshot: ProfileDbSnapshot,
): ShenronUser | null {
  const { botUser, discordMember, topRole, siteUser } = snapshot;
  if (!botUser && !discordMember && !siteUser) return null;

  const activeThresholds =
    snapshot.levelThresholds && snapshot.levelThresholds.length > 0
      ? [...snapshot.levelThresholds]
          .filter((t) => Number.isFinite(t.level) && Number.isFinite(t.xp) && t.xp >= 0)
          .toSorted((a, b) => a.xp - b.xp || a.level - b.level)
      : DEFAULT_LEVEL_THRESHOLDS;

  const xp = Math.max(0, toFiniteNumber(botUser?.xp, 0));
  const zeni = Math.max(0, toFiniteNumber(botUser?.zeni, 0));
  const computedLevel = calculateLevelForXP(xp, activeThresholds);
  const storedLevel = Math.max(0, toFiniteNumber(botUser?.last_level_reached, 0));
  const level = xp <= 0 ? 0 : Math.max(computedLevel, storedLevel);
  const next = calculateNextThresholdFrom(xp, activeThresholds);

  const floor = activeThresholds.findLast((t) => t.xp <= xp)?.xp ?? 0;
  const span = next ? Math.max(1, next.xp - floor) : 1;
  const ratio = next ? Math.min(1, Math.max(0, (xp - floor) / span)) : 1;

  const username =
    discordMember?.nickname?.trim() ||
    discordMember?.global_name?.trim() ||
    discordMember?.username?.trim() ||
    siteUser?.username?.trim() ||
    null;

  const { avatar, avatarUrl } = buildDiscordAvatarUrl(
    discordId,
    discordMember?.avatar_hash,
    siteUser?.avatar,
  );

  const resolvedTopRole =
    topRole && topRole.name
      ? {
          id: topRole.id,
          name: topRole.name,
          color: formatDiscordHexColor(topRole.color),
        }
      : null;

  return {
    discordId,
    username,
    avatar,
    avatarUrl,
    topRole: resolvedTopRole,
    level,
    xp,
    zeni,
    xpProgress: next
      ? {
          current: xp,
          nextLevel: next.level,
          nextLevelXp: next.xp,
          needed: Math.max(0, next.xp - xp),
          ratio,
        }
      : null,
    banner: null,
    equipped: {
      card: botUser?.equipped_card ?? null,
      badge: botUser?.equipped_badge ?? null,
      color: botUser?.equipped_color ?? null,
      title: botUser?.equipped_title ?? null,
      banner: botUser?.equipped_banner ?? null,
    },
    achievements: snapshot.achievements.map((a) => ({
      code: a.code,
      unlockedAt: toFiniteNumber(a.unlocked_at, Date.now()),
    })),
    inventory: snapshot.inventory.map((i) => ({
      type: i.item_type,
      key: i.item_key,
    })),
    fusion: snapshot.fusion
      ? {
          partnerId: snapshot.fusion.partnerId,
          partnerName: snapshot.fusion.partnerName || snapshot.fusion.partnerId,
          createdAt: snapshot.fusion.createdAt,
        }
      : null,
  };
}
