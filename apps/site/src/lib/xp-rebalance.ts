// SPDX-License-Identifier: Apache-2.0
/**
 * Pure exponential XP full-curve balancer & per-level simulator.
 *
 * Keeps the server's exponential XP thresholds (`xp.thresholds`) 100% untouched.
 * Calibrates ONLY values:
 *   - Base gains (`xp.message.min`, `xp.message.max`, `xp.voice.per_minute`) to Level 1
 *   - Secondary bonuses (races, night, sleepcall, voice group, zenkai, booster)
 *   - Tier role multipliers (`xp.boost.role.<roleId>`) via geometric mean per tier span
 *   - Cumulative multiplier cap (`xp.multiplier.max`) + auto anti-cheat ceilings (`0`)
 *
 * Produces a full Level 1..N Before/After simulation (messages & vocal minutes)
 * so every level demands consistent effort without trivial Levels 1–10 or a wall at 18+.
 */

export const MAX_ROLE_MULTIPLIER_CAP = 1e27;
export const MAX_CUMULATIVE_MULTIPLIER_CAP = 1e28;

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

export interface XpBaseConfig {
  messageMin: number;
  messageMax: number;
  avgMessageXp: number;
  voicePerMinute: number;
  cooldownMs: number;
}

export interface XpRaceBonus {
  message: number;
  voice: number;
}

export interface XpBonusesConfig {
  nightMessage: number;
  nightVoice: number;
  sleepcall: number;
  groupBonus: number;
  groupMax: number;
  zenkai: number;
  booster: number;
  races: Record<string, XpRaceBonus>;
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

export type SimPacingStatus = "fast" | "balanced" | "hard" | "wall";

export interface XpLevelSimRow {
  level: number;
  xp: number;
  deltaXp: number;
  activeRoleLevel: number | null;
  activeRoleName: string | null;
  beforeMultiplier: number;
  afterMultiplier: number;
  beforeMessages: number;
  afterMessages: number;
  beforeVocalMin: number;
  afterVocalMin: number;
  status: SimPacingStatus;
}

export interface XpRebalancePlan {
  targetMessagesPerLevel: number;
  /** @deprecated Kept for backwards compatibility; mirrors recommendedBase.avgMessageXp */
  avgMessageXp: number;
  currentBase: XpBaseConfig;
  recommendedBase: XpBaseConfig;
  currentBonuses: XpBonusesConfig;
  recommendedBonuses: XpBonusesConfig;
  currentMaxMultiplier: number;
  recommendedMaxMultiplier: number;
  primaryRace: string;
  roles: RebalanceRoleProposal[];
  simulation: XpLevelSimRow[];
  summary: {
    fastCount: number;
    balancedCount: number;
    hardCount: number;
    wallCount: number;
    medianMessagesBefore: number;
    medianMessagesAfter: number;
  };
}

export const RECOMMENDED_BONUSES: XpBonusesConfig = {
  nightMessage: 1.35,
  nightVoice: 1.35,
  sleepcall: 1.8,
  groupBonus: 0.1,
  groupMax: 1.6,
  zenkai: 1.5,
  booster: 1.5,
  races: {
    saiyan: { message: 1.1, voice: 1.1 },
    humain: { message: 1.15, voice: 1.05 },
    namek: { message: 1.05, voice: 1.15 },
    mutant: { message: 1.1, voice: 1.1 },
    cyborg: { message: 1.05, voice: 1.15 },
    majin: { message: 1.15, voice: 1.1 },
  },
};

/** Rounds a multiplier to 2 significant digits so values stay clean and human-readable. */
export function roundCleanMultiplier(raw: number, cap = MAX_ROLE_MULTIPLIER_CAP): number {
  if (!Number.isFinite(raw) || raw <= 1) return 1;
  if (raw < 10) return Math.round(raw * 2) / 2;
  const rounded = Number(raw.toPrecision(2));
  return Math.min(cap, Math.max(1, rounded));
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

function classifyPacing(messages: number, target: number): SimPacingStatus {
  const ratio = messages / Math.max(1, target);
  if (ratio < 0.4) return "fast";
  if (ratio <= 2.5) return "balanced";
  if (ratio <= 6) return "hard";
  return "wall";
}

export function computeExponentialRoleMultipliers(opts: {
  thresholds: readonly XpThresholdRow[];
  raceRoles: readonly RaceRoleRow[];
  currentRoleBoosts: Readonly<Record<string, number>>;
  avgMessageXp: number;
  currentMessageMin?: number;
  currentMessageMax?: number;
  currentVoicePerMinute?: number;
  currentCooldownMs?: number;
  currentBonuses?: Partial<XpBonusesConfig>;
  currentMaxMultiplier: number;
  targetMessagesPerLevel?: number;
}): XpRebalancePlan {
  const targetMessagesPerLevel = Math.max(
    20,
    Math.min(2_000, Math.round(opts.targetMessagesPerLevel ?? 150)),
  );

  const sortedThresholds = [...opts.thresholds]
    .filter((t) => Number.isFinite(t.level) && Number.isFinite(t.xp) && t.xp >= 0)
    .sort((a, b) => a.level - b.level);

  const xpForLevel = (lvl: number): number => {
    if (lvl <= 0) return 0;
    const exact = sortedThresholds.find((t) => t.level === lvl);
    if (exact) return exact.xp;
    const below = [...sortedThresholds].reverse().find((t) => t.level <= lvl);
    return below?.xp ?? 0;
  };
  const maxThreshold = sortedThresholds[sortedThresholds.length - 1];
  const maxLevel = maxThreshold?.level ?? 50;

  // Current base config
  const curAvgMsg = Math.max(1, opts.avgMessageXp);
  const curMsgMin = Math.max(1, Math.round(opts.currentMessageMin ?? curAvgMsg * 0.8));
  const curMsgMax = Math.max(curMsgMin, Math.round(opts.currentMessageMax ?? curAvgMsg * 1.2));
  const curVoicePerMin = Math.max(1, Math.round(opts.currentVoicePerMinute ?? curAvgMsg * 1.5));
  const curCooldownMs = Math.max(1_000, Math.round(opts.currentCooldownMs ?? 30_000));
  const currentBase: XpBaseConfig = {
    messageMin: curMsgMin,
    messageMax: curMsgMax,
    avgMessageXp: (curMsgMin + curMsgMax) / 2,
    voicePerMinute: curVoicePerMin,
    cooldownMs: curCooldownMs,
  };

  // Calibrate recommended base gains to Level 1 so early levels are never trivially skipped.
  // When Level 1 is tiny (e.g. 2 XP), use the lowest valid integer gains (1–2 XP/msg, 2 XP/min vocal).
  const rawLevel1Xp = xpForLevel(1);
  let recMsgMin: number;
  let recMsgMax: number;
  let recVoicePerMin: number;
  if (rawLevel1Xp > 0 && rawLevel1Xp < 100) {
    recMsgMin = 1;
    recMsgMax = 2;
    recVoicePerMin = 2;
  } else {
    const level1Xp = Math.max(100, rawLevel1Xp || 1_000);
    const recAvgMsgRaw = Math.max(5, Math.round(level1Xp / (targetMessagesPerLevel * 1.1)));
    recMsgMin = Math.max(3, Math.round(recAvgMsgRaw * 0.75));
    recMsgMax = Math.max(recMsgMin + 2, Math.round(recAvgMsgRaw * 1.25));
    recVoicePerMin = Math.max(8, Math.round(((recMsgMin + recMsgMax) / 2) * 1.25));
  }
  const recAvgMsg = (recMsgMin + recMsgMax) / 2;
  const recommendedBase: XpBaseConfig = {
    messageMin: recMsgMin,
    messageMax: recMsgMax,
    avgMessageXp: recAvgMsg,
    voicePerMinute: recVoicePerMin,
    cooldownMs: 30_000,
  };

  const currentBonuses: XpBonusesConfig = {
    nightMessage: opts.currentBonuses?.nightMessage ?? 1.5,
    nightVoice: opts.currentBonuses?.nightVoice ?? 1.5,
    sleepcall: opts.currentBonuses?.sleepcall ?? 2,
    groupBonus: opts.currentBonuses?.groupBonus ?? 0.1,
    groupMax: opts.currentBonuses?.groupMax ?? 2,
    zenkai: opts.currentBonuses?.zenkai ?? 2,
    booster: opts.currentBonuses?.booster ?? 1.5,
    races: {
      ...RECOMMENDED_BONUSES.races,
      ...(opts.currentBonuses?.races ?? {}),
    },
  };

  // Group roles by race so each race ladder scales monotonically with its own tier spacing
  const byRace = new Map<string, RaceRoleRow[]>();
  for (const r of opts.raceRoles) {
    const list = byRace.get(r.race) ?? [];
    list.push(r);
    byRace.set(r.race, list);
  }

  const seenRole = new Map<string, RebalanceRoleProposal>();
  const raceLadderProposals = new Map<string, RebalanceRoleProposal[]>();

  for (const [race, list] of byRace.entries()) {
    const ordered = [...list].sort((a, b) => a.level - b.level);
    const raceMult = RECOMMENDED_BONUSES.races[race.toLowerCase()]?.message ?? 1.1;
    let prevMult = 1;
    const raceList: RebalanceRoleProposal[] = [];

    for (let i = 0; i < ordered.length; i++) {
      const row = ordered[i]!;
      const nextRow = ordered[i + 1];
      const nextTierLevel = nextRow ? nextRow.level : Math.max(row.level + 1, maxLevel);
      const startXp = xpForLevel(row.level);
      let endXp = xpForLevel(nextTierLevel);
      if (endXp <= startXp) {
        const prevXp = xpForLevel(Math.max(1, row.level - 1));
        endXp = startXp + Math.max(1_000, (startXp - prevXp) * 2);
      }
      const xpSpan = Math.max(1, endXp - startXp);

      // Geometric mean of per-level deltaXp inside (row.level .. nextTierLevel]
      const deltas: number[] = [];
      for (let lvl = row.level + 1; lvl <= nextTierLevel; lvl++) {
        const d = xpForLevel(lvl) - xpForLevel(lvl - 1);
        if (d > 0) deltas.push(d);
      }
      const geoMeanDelta =
        deltas.length > 0
          ? Math.exp(deltas.reduce((acc, d) => acc + Math.log(d), 0) / deltas.length)
          : xpSpan / Math.max(1, nextTierLevel - row.level);

      const rawMult = geoMeanDelta / (targetMessagesPerLevel * recAvgMsg * raceMult);
      const recommendedMultiplier = Math.max(prevMult, roundCleanMultiplier(rawMult));
      prevMult = recommendedMultiplier;

      const estMessagesPerLevel = Math.max(
        1,
        Math.round(geoMeanDelta / (recAvgMsg * raceMult * recommendedMultiplier)),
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
      raceList.push(proposal);
    }
    raceLadderProposals.set(race, raceList);
  }

  const deduped = [...seenRole.values()].sort(
    (a, b) => a.level - b.level || a.race.localeCompare(b.race),
  );
  const highestRole = deduped.reduce((m, r) => Math.max(m, r.recommendedMultiplier), 1);
  // Leave 4x headroom above the highest role so Race + Night + Group + Sleepcall + Zenkai never clip
  const recommendedMaxMultiplier = Math.min(
    MAX_CUMULATIVE_MULTIPLIER_CAP,
    Math.max(10, roundCleanMultiplier(highestRole * 4, MAX_CUMULATIVE_MULTIPLIER_CAP)),
  );

  // Pick primary race for per-level simulation (prefer Saiyan, else race with most tiers)
  let primaryRace = "saiyan";
  if (!raceLadderProposals.has(primaryRace)) {
    let bestCount = -1;
    for (const [r, list] of raceLadderProposals.entries()) {
      if (list.length > bestCount) {
        bestCount = list.length;
        primaryRace = r;
      }
    }
  }
  const primaryLadder = [...(raceLadderProposals.get(primaryRace) ?? [])].sort(
    (a, b) => a.level - b.level,
  );
  const curRaceMsg = currentBonuses.races[primaryRace.toLowerCase()]?.message ?? 1;
  const curRaceVoice = currentBonuses.races[primaryRace.toLowerCase()]?.voice ?? 1;
  const recRaceMsg = RECOMMENDED_BONUSES.races[primaryRace.toLowerCase()]?.message ?? 1.1;
  const recRaceVoice = RECOMMENDED_BONUSES.races[primaryRace.toLowerCase()]?.voice ?? 1.1;

  // Build Level 1..maxLevel Before vs After simulation
  const simulation: XpLevelSimRow[] = [];
  for (const row of sortedThresholds) {
    if (row.level <= 0) continue;
    const prevXp = xpForLevel(row.level - 1);
    const deltaXp = Math.max(1, row.xp - prevXp);

    // Active tier role while climbing from (level - 1) → level
    let activeRole: RebalanceRoleProposal | null = null;
    for (const tier of primaryLadder) {
      if (tier.level <= row.level - 1) activeRole = tier;
      else break;
    }

    const beforeRoleMult = activeRole ? (opts.currentRoleBoosts[activeRole.roleId] ?? 1) : 1;
    const afterRoleMult = activeRole ? activeRole.recommendedMultiplier : 1;

    const beforeMsgMult = Math.min(opts.currentMaxMultiplier, beforeRoleMult * curRaceMsg);
    const beforeVoiceMult = Math.min(opts.currentMaxMultiplier, beforeRoleMult * curRaceVoice);
    const afterMsgMult = Math.min(recommendedMaxMultiplier, afterRoleMult * recRaceMsg);
    const afterVoiceMult = Math.min(recommendedMaxMultiplier, afterRoleMult * recRaceVoice);

    const beforeMessages = Math.max(
      1,
      Math.round(deltaXp / (currentBase.avgMessageXp * beforeMsgMult)),
    );
    const afterMessages = Math.max(
      1,
      Math.round(deltaXp / (recommendedBase.avgMessageXp * afterMsgMult)),
    );
    const beforeVocalMin = Math.max(
      1,
      Math.round(deltaXp / (currentBase.voicePerMinute * beforeVoiceMult)),
    );
    const afterVocalMin = Math.max(
      1,
      Math.round(deltaXp / (recommendedBase.voicePerMinute * afterVoiceMult)),
    );

    simulation.push({
      level: row.level,
      xp: row.xp,
      deltaXp,
      activeRoleLevel: activeRole?.level ?? null,
      activeRoleName: activeRole?.roleName ?? null,
      beforeMultiplier: Number(beforeMsgMult.toFixed(2)),
      afterMultiplier: Number(afterMsgMult.toFixed(2)),
      beforeMessages,
      afterMessages,
      beforeVocalMin,
      afterVocalMin,
      status: classifyPacing(afterMessages, targetMessagesPerLevel),
    });
  }

  let fastCount = 0;
  let balancedCount = 0;
  let hardCount = 0;
  let wallCount = 0;
  for (const s of simulation) {
    if (s.status === "fast") fastCount++;
    else if (s.status === "balanced") balancedCount++;
    else if (s.status === "hard") hardCount++;
    else wallCount++;
  }

  return {
    targetMessagesPerLevel,
    avgMessageXp: recommendedBase.avgMessageXp,
    currentBase,
    recommendedBase,
    currentBonuses,
    recommendedBonuses: RECOMMENDED_BONUSES,
    currentMaxMultiplier: opts.currentMaxMultiplier,
    recommendedMaxMultiplier,
    primaryRace,
    roles: deduped,
    simulation,
    summary: {
      fastCount,
      balancedCount,
      hardCount,
      wallCount,
      medianMessagesBefore: median(simulation.map((s) => s.beforeMessages)),
      medianMessagesAfter: median(simulation.map((s) => s.afterMessages)),
    },
  };
}
