// SPDX-License-Identifier: Apache-2.0
import { singleton } from "tsyringe";
import type { Collection, Guild, Invite } from "discord.js";

export interface DetectedInvite {
  kind: "invite" | "vanity" | "unknown";
  inviterId: string | null;
  code: string | null;
  channelId: string | null;
  codeUses: number | null;
  /** Sum of `.uses` across all active guild invite links owned by `inviterId`. */
  inviterDiscordUses: number;
}

export interface InviterLiveSummary {
  totalUses: number;
  links: Array<{ code: string; uses: number; channelId: string | null }>;
}

/**
 * Track inviter for each member join — compares guild invite snapshots AND Vanity URL uses.
 */
@singleton()
export class InviteTracker {
  private snapshots = new Map<string, Collection<string, Invite>>();
  private vanityUses = new Map<string, { code: string | null; uses: number }>();

  async sync(guild: Guild): Promise<void> {
    const [invites, vanity] = await Promise.all([
      guild.invites.fetch().catch(() => null),
      guild.vanityURLCode ? guild.fetchVanityData().catch(() => null) : Promise.resolve(null),
    ]);
    if (invites) this.snapshots.set(guild.id, invites);
    if (vanity) {
      this.vanityUses.set(guild.id, {
        code: vanity.code ?? guild.vanityURLCode,
        uses: vanity.uses ?? 0,
      });
    }
  }

  /** Sums live Discord invite uses across all active invite codes owned by `inviterId`. */
  getInviterLiveSummary(guild: Guild, inviterId: string): InviterLiveSummary {
    const snap = this.snapshots.get(guild.id);
    if (!snap) return { totalUses: 0, links: [] };
    const links: Array<{ code: string; uses: number; channelId: string | null }> = [];
    let totalUses = 0;
    for (const inv of snap.values()) {
      if (inv.inviterId !== inviterId) continue;
      const uses = inv.uses ?? 0;
      totalUses += uses;
      links.push({ code: inv.code, uses, channelId: inv.channelId ?? null });
    }
    links.sort((a, b) => b.uses - a.uses);
    return { totalUses, links };
  }

  /** Sums live Discord invite uses per inviter across the guild (for `/invitations mode:top`). */
  getAllInvitersLiveSummary(guild: Guild): Map<string, number> {
    const totals = new Map<string, number>();
    const snap = this.snapshots.get(guild.id);
    if (!snap) return totals;
    for (const inv of snap.values()) {
      if (!inv.inviterId) continue;
      totals.set(inv.inviterId, (totals.get(inv.inviterId) ?? 0) + (inv.uses ?? 0));
    }
    return totals;
  }

  async detectInviter(guild: Guild): Promise<DetectedInvite> {
    const before = this.snapshots.get(guild.id);
    const prevVanity = this.vanityUses.get(guild.id);

    const [after, nextVanity] = await Promise.all([
      guild.invites.fetch().catch(() => null),
      guild.vanityURLCode ? guild.fetchVanityData().catch(() => null) : Promise.resolve(null),
    ]);

    if (after) this.snapshots.set(guild.id, after);
    if (nextVanity) {
      this.vanityUses.set(guild.id, {
        code: nextVanity.code ?? guild.vanityURLCode,
        uses: nextVanity.uses ?? 0,
      });
    }

    if (before && after) {
      const matched = diffInvites(before, after);
      if (matched.code) {
        const inviterDiscordUses = matched.inviterId
          ? this.getInviterLiveSummary(guild, matched.inviterId).totalUses
          : 0;
        return {
          kind: "invite",
          inviterId: matched.inviterId,
          code: matched.code,
          channelId: matched.channelId,
          codeUses: matched.codeUses,
          inviterDiscordUses,
        };
      }
    }

    // Check Vanity URL delta when no regular invite increased.
    if (prevVanity && nextVanity && (nextVanity.uses ?? 0) > prevVanity.uses) {
      return {
        kind: "vanity",
        inviterId: null,
        code: nextVanity.code ?? guild.vanityURLCode ?? null,
        channelId: null,
        codeUses: nextVanity.uses ?? null,
        inviterDiscordUses: 0,
      };
    }

    return {
      kind: "unknown",
      inviterId: null,
      code: null,
      channelId: null,
      codeUses: null,
      inviterDiscordUses: 0,
    };
  }
}

type InviteUse = Pick<Invite, "uses" | "maxUses" | "inviterId"> & {
  channelId?: string | null;
};

/**
 * Invite used between two snapshots:
 *  1. Existing invite whose `uses` incremented;
 *  2. Brand-new invite created & used before `inviteCreate` synced (`uses >= 1`, absent from `before`);
 *  3. Limited invite that vanished on its final use (Discord deletes it at `maxUses`).
 */
export function diffInvites(
  before: ReadonlyMap<string, InviteUse>,
  after: ReadonlyMap<string, InviteUse>,
): {
  inviterId: string | null;
  code: string | null;
  channelId: string | null;
  codeUses: number | null;
} {
  for (const [code, inv] of after) {
    const prev = before.get(code);
    if (!prev) {
      if ((inv.uses ?? 0) >= 1) {
        return {
          inviterId: inv.inviterId ?? null,
          code,
          channelId: inv.channelId ?? null,
          codeUses: inv.uses ?? 1,
        };
      }
      continue;
    }
    if ((inv.uses ?? 0) > (prev.uses ?? 0)) {
      return {
        inviterId: inv.inviterId ?? null,
        code,
        channelId: inv.channelId ?? null,
        codeUses: inv.uses ?? null,
      };
    }
  }
  for (const [code, prev] of before) {
    if (after.has(code)) continue;
    if (prev.maxUses && (prev.uses ?? 0) + 1 >= prev.maxUses) {
      return {
        inviterId: prev.inviterId ?? null,
        code,
        channelId: prev.channelId ?? null,
        codeUses: (prev.uses ?? 0) + 1,
      };
    }
  }
  return { inviterId: null, code: null, channelId: null, codeUses: null };
}
