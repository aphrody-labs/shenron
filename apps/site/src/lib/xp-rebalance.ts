// SPDX-License-Identifier: Apache-2.0
/**
 * Pure exponential XP role-multiplier balancer.
 *
 * Keeps the server's exponential XP thresholds untouched and computes clean,
 * monotonic role multipliers (`xp.boost.role.<roleId>`) + cumulative cap
 * (`xp.multiplier.max`) so progression never stalls at high levels (18 → 50).
 */

export const MAX_ROLE_MULTIPLIER_CAP = 100_000_000;
export const MAX_CUMULATIVE_MULTIPLIER_CAP = 500_000_000;

export interface XpThresholdRow {
  level: number;
  xp: number;
}

export interface RaceRoleRow {
  race: string;
  level: number;
  roleId: string;
  roleName?: string | null;
}

export interface RebalanceRoleProposal {
  roleId: string;
  roleName: string | null;
  race: string;
  level: number;
  nextTierLevel: number;
  xpSpan: number;
  currentMultiplier: number | null;
  recommendedMultiplier: number;
  estMessagesPerLevel: number;
}

export interface XpRebalancePlan {
  targetMessagesPerLevel: number;
  avgMessageXp: number;
  currentMaxMultiplier: number;
  recommendedMaxMultiplier: number;
  roles: RebalanceRoleProposal[];
}

/** Rounds a multiplier to 2 significant digits so values stay clean and human-readable. */
export function roundCleanMultiplier(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 1) return 1;
  if (raw < 10) return Math.round(raw * 2) / 2;
  const exp = Math.floor(Math.log10(raw));
  const unit = 10 ** Math.max(0, exp - 1);
  return Math.min(MAX_ROLE_MULTIPLIER_CAP, Math.max(1, Math.round(raw / unit) * unit));
}

export function computeExponentialRoleMultipliers(opts: {
  thresholds: readonly XpThresholdRow[];
  raceRoles: readonly RaceRoleRow[];
  currentRoleBoosts: Readonly<Record<string, number>>;
  avgMessageXp: number;
  currentMaxMultiplier: number;
  targetMessagesPerLevel?: number;
}): XpRebalancePlan {
  const targetMessagesPerLevel = Math.max(
    20,
    Math.min(2_000, Math.round(opts.targetMessagesPerLevel ?? 150)),
  );
  const avgMessageXp = Math.max(1, opts.avgMessageXp);
  const sortedThresholds = [...opts.thresholds]
    .filter((t) => Number.isFinite(t.level) && Number.isFinite(t.xp) && t.xp >= 0)
    .sort((a, b) => a.level - b.level);

  const xpForLevel = (lvl: number): number => {
    const exact = sortedThresholds.find((t) => t.level === lvl);
    if (exact) return exact.xp;
    const below = [...sortedThresholds].reverse().find((t) => t.level <= lvl);
    return below?.xp ?? 0;
  };
  const maxThreshold = sortedThresholds[sortedThresholds.length - 1];
  const maxLevel = maxThreshold?.level ?? 50;

  // Group roles by race so each race ladder scales monotonically with its own tier spacing
  const byRace = new Map<string, RaceRoleRow[]>();
  for (const r of opts.raceRoles) {
    const list = byRace.get(r.race) ?? [];
    list.push(r);
    byRace.set(r.race, list);
  }

  const proposals: RebalanceRoleProposal[] = [];
  const seenRole = new Map<string, RebalanceRoleProposal>();

  for (const [race, list] of byRace.entries()) {
    const ordered = [...list].sort((a, b) => a.level - b.level);
    let prevMult = 1;

    for (let i = 0; i < ordered.length; i++) {
      const row = ordered[i]!;
      const nextRow = ordered[i + 1];
      const nextTierLevel = nextRow ? nextRow.level : Math.max(row.level + 1, maxLevel);
      const levelsInGap = Math.max(1, nextTierLevel - row.level);

      const startXp = xpForLevel(row.level);
      let endXp = xpForLevel(nextTierLevel);
      if (endXp <= startXp) {
        // Last tier at or above max threshold: scale smoothly from previous level jump
        const prevXp = xpForLevel(Math.max(1, row.level - 1));
        endXp = startXp + Math.max(1_000, (startXp - prevXp) * 2);
      }
      const xpSpan = Math.max(1, endXp - startXp);

      // Compute the multiplier so crossing this tier's exponential XP span takes ~targetMessagesPerLevel per level
      const rawMult = xpSpan / (levelsInGap * targetMessagesPerLevel * avgMessageXp);
      const recommendedMultiplier = Math.max(prevMult, roundCleanMultiplier(rawMult));
      prevMult = recommendedMultiplier;

      const estMessagesPerLevel = Math.max(
        1,
        Math.round(xpSpan / (levelsInGap * avgMessageXp * recommendedMultiplier)),
      );

      const proposal: RebalanceRoleProposal = {
        roleId: row.roleId,
        roleName: row.roleName ?? null,
        race,
        level: row.level,
        nextTierLevel,
        xpSpan,
        currentMultiplier: opts.currentRoleBoosts[row.roleId] ?? null,
        recommendedMultiplier,
        estMessagesPerLevel,
      };

      const existing = seenRole.get(row.roleId);
      if (!existing || proposal.recommendedMultiplier > existing.recommendedMultiplier) {
        seenRole.set(row.roleId, proposal);
      }
      proposals.push(proposal);
    }
  }

  const deduped = [...seenRole.values()].sort(
    (a, b) => a.level - b.level || a.race.localeCompare(b.race),
  );
  const highestRole = deduped.reduce((m, r) => Math.max(m, r.recommendedMultiplier), 1);
  // Leave 4x headroom above the highest role so Race + Night + Group + Sleepcall + Zenkai still stack cleanly
  const recommendedMaxMultiplier = Math.min(
    MAX_CUMULATIVE_MULTIPLIER_CAP,
    Math.max(10, roundCleanMultiplier(highestRole * 4)),
  );

  return {
    targetMessagesPerLevel,
    avgMessageXp,
    currentMaxMultiplier: opts.currentMaxMultiplier,
    recommendedMaxMultiplier,
    roles: deduped,
  };
}
