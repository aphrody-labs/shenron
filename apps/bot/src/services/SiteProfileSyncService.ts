// SPDX-License-Identifier: Apache-2.0
import { inject, singleton } from "tsyringe";
import type { Guild, GuildMember } from "discord.js";
import type { CosmeticType, ShopItemRow } from "@aphrody/shenron-api/bot-client";
import { BackendClient } from "~/lib/backend-client";
import { logger } from "~/lib/logger";

export const SITE_PROFILE_SYNC_INTERVAL_MS = 2_000;
const SHOP_ROLE_CACHE_TTL_MS = 30_000;
const ROLE_SLOTS: readonly CosmeticType[] = ["color", "title", "badge"];

export interface ProfileSyncSnapshot {
  userId: string;
  equippedCard: string | null;
  equippedBadge: string | null;
  equippedColor: string | null;
  equippedTitle: string | null;
  equippedBanner: string | null;
  updatedAt: number;
}

export interface CosmeticRolePlan {
  add: string[];
  remove: string[];
}

/**
 * Pure role-reconciliation planner for a Discord guild member.
 *
 * For each role-bearing cosmetic slot (`color`, `title`, `badge`):
 * - Adds the role linked to the newly equipped shop item (if missing).
 * - Removes any other shop role belonging to that same slot (if held).
 */
export function computeCosmeticRolePlan(opts: {
  memberRoleIds: ReadonlySet<string>;
  equipped: {
    color: string | null;
    title: string | null;
    badge: string | null;
  };
  shopItems: ReadonlyArray<Pick<ShopItemRow, "type" | "key" | "roleId">>;
}): CosmeticRolePlan {
  const add = new Set<string>();
  const remove = new Set<string>();

  for (const slot of ROLE_SLOTS) {
    const slotItems = opts.shopItems.filter((it) => it.type === slot && Boolean(it.roleId));
    const equippedKey =
      slot === "color"
        ? opts.equipped.color
        : slot === "title"
          ? opts.equipped.title
          : opts.equipped.badge;

    const targetRoleId = equippedKey
      ? (slotItems.find((it) => it.key === equippedKey)?.roleId ?? null)
      : null;

    for (const it of slotItems) {
      const roleId = it.roleId;
      if (!roleId || roleId === targetRoleId) continue;
      if (opts.memberRoleIds.has(roleId)) {
        remove.add(roleId);
      }
    }

    if (targetRoleId && !opts.memberRoleIds.has(targetRoleId)) {
      add.add(targetRoleId);
    }
  }

  return { add: [...add], remove: [...remove] };
}

const BOOT_LOOKBACK_MS = 15 * 60_000;
const CLOCK_SKEW_OVERLAP_MS = 10_000;
const MAX_SIG_CACHE = 2_000;

@singleton()
export class SiteProfileSyncService {
  private lastSeenUpdatedAt = Date.now() - BOOT_LOOKBACK_MS;
  private shopCache: ShopItemRow[] = [];
  private shopCacheAt = 0;
  private lastAppliedSig = new Map<string, string>();

  constructor(@inject(BackendClient) private backend: BackendClient) {}

  private async getShopItems(): Promise<ShopItemRow[]> {
    const now = Date.now();
    if (this.shopCache.length > 0 && now - this.shopCacheAt < SHOP_ROLE_CACHE_TTL_MS) {
      return this.shopCache;
    }
    const items = await this.backend.rpcOr<ShopItemRow[]>("economy.listShop", {}, []);
    this.shopCache = items;
    this.shopCacheAt = now;
    return items;
  }

  /** Reconciles a single guild member's Discord cosmetic roles against PostgreSQL state. */
  async reconcileMemberRoles(
    member: GuildMember,
    equipped: { color: string | null; title: string | null; badge: string | null },
  ): Promise<{ added: number; removed: number }> {
    const shopItems = await this.getShopItems();
    const memberRoleIds = new Set(member.roles.cache.keys());
    const plan = computeCosmeticRolePlan({ memberRoleIds, equipped, shopItems });

    let added = 0;
    let removed = 0;

    for (const roleId of plan.remove) {
      const ok = await member.roles
        .remove(roleId, "Sync profil site Shenron (temps réel)")
        .then(() => true)
        .catch((err) => {
          logger.warn({ err, userId: member.id, roleId }, "[site-sync] role removal failed");
          return false;
        });
      if (ok) removed += 1;
    }

    for (const roleId of plan.add) {
      const ok = await member.roles
        .add(roleId, "Sync profil site Shenron (temps réel)")
        .then(() => true)
        .catch((err) => {
          logger.warn({ err, userId: member.id, roleId }, "[site-sync] role grant failed");
          return false;
        });
      if (ok) added += 1;
    }

    return { added, removed };
  }

  /** Polls PostgreSQL for profile changes newer than the watermark and reconciles Discord roles. */
  async pollOnce(guild: Guild): Promise<{ checked: number; updated: number }> {
    const querySinceMs = Math.max(0, this.lastSeenUpdatedAt - CLOCK_SKEW_OVERLAP_MS);
    const rows = await this.backend.rpcOr<ProfileSyncSnapshot[]>(
      "profileSync.listUpdatedUsers",
      { sinceMs: querySinceMs, limit: 50 },
      [],
    );
    if (rows.length === 0) return { checked: 0, updated: 0 };

    let maxSeen = this.lastSeenUpdatedAt;
    let updated = 0;

    for (const row of rows) {
      if (row.updatedAt > maxSeen) maxSeen = row.updatedAt;
      const sig = `${row.equippedColor ?? ""}|${row.equippedTitle ?? ""}|${row.equippedBadge ?? ""}`;
      if (this.lastAppliedSig.get(row.userId) === sig) {
        continue;
      }
      const member =
        guild.members.cache.get(row.userId) ??
        (await guild.members.fetch(row.userId).catch(() => null));
      if (!member) continue;
      const res = await this.reconcileMemberRoles(member, {
        color: row.equippedColor,
        title: row.equippedTitle,
        badge: row.equippedBadge,
      });
      if (this.lastAppliedSig.size >= MAX_SIG_CACHE) {
        this.lastAppliedSig.clear();
      }
      this.lastAppliedSig.set(row.userId, sig);
      if (res.added > 0 || res.removed > 0) {
        updated += 1;
        logger.info(
          { userId: row.userId, added: res.added, removed: res.removed },
          "[site-sync] Discord cosmetic roles synced in real time",
        );
      }
    }

    this.lastSeenUpdatedAt = maxSeen;
    return { checked: rows.length, updated };
  }
}
