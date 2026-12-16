// SPDX-License-Identifier: Apache-2.0
/**
 * "Labo Max (Hors Box)", Smart Missing-Slot Filler (Box vs Best-in-Game),
 * and Full In-Game Buff Breakdown (Zenkai Caps, Z-Abilities, Leader Slot, 200% Lead, Links).
 */
import {
  analyzeLegendsTeam,
  computeLegendsUnitStats,
  effectiveLegendsPower,
  recommendBestEquipmentsForUnit,
  type LegendsEquipmentDef,
  type LegendsOwnedEntry,
  type LegendsUnit,
} from "@/lib/legends-data";
import {
  DOKKAN_SUPPORT_MEMORY_MAP,
  analyzeDokkanTeam,
  computeDokkanUnitStats,
  effectiveDokkanPower,
  leaderBoostPct,
  sharedLinksBetween,
  type DokkanOwnedEntry,
  type DokkanUnit,
} from "@/lib/dokkan-data";
import {
  getActiveDokkanMetaSeason,
  getActiveLegendsPvpSeason,
  getDokkanSeasonBonus,
  getLegendsSeasonBoost,
} from "@/lib/game-seasons";

export interface SlotSuggestion {
  unitId: string;
  name: string;
  imageUrl?: string;
  owned: boolean;
  reason: string;
  scoreGain: number;
}

/* =========================================================
 * DRAGON BALL LEGENDS — LABO MAX, SMART FILL & ZENKAI CAPS
 * ========================================================= */

export function getLegendsMaxEntry(
  unit: LegendsUnit,
  equipPool: readonly LegendsEquipmentDef[],
): LegendsOwnedEntry {
  return {
    stars: 14,
    zenkai: unit.zenkaiEligible ? 7 : 0,
    artsBoost: true,
    equipments: recommendBestEquipmentsForUnit(unit, equipPool),
  };
}

export function buildLegendsEffectiveOwned(
  realOwned: Record<string, LegendsOwnedEntry>,
  maxMode: boolean,
  unitIds: (string | null)[],
  unitMap: Record<string, LegendsUnit>,
  equipPool: readonly LegendsEquipmentDef[],
): Record<string, LegendsOwnedEntry> {
  if (!maxMode) return realOwned;
  const out: Record<string, LegendsOwnedEntry> = { ...realOwned };
  for (const id of unitIds) {
    if (!id) continue;
    const u = unitMap[id];
    if (u) out[id] = getLegendsMaxEntry(u, equipPool);
  }
  return out;
}

export function suggestLegendsSlotReplacements(
  slots: (string | null)[],
  targetIdx: number,
  owned: Record<string, LegendsOwnedEntry>,
  roster: readonly LegendsUnit[],
  equipPool: readonly LegendsEquipmentDef[],
  maxMode: boolean,
): { bestFromBox: SlotSuggestion[]; bestInGame: SlotSuggestion[] } {
  const unitMap = Object.fromEntries(roster.map((u) => [u.id, u]));
  const equipMap = Object.fromEntries(equipPool.map((e) => [e.id, e]));
  const usedIds = new Set(slots.filter((id, i): id is string => Boolean(id) && i !== targetIdx));
  const isBench = targetIdx >= 3;
  const coreUnits = slots
    .slice(0, 3)
    .map((id, i) => (i === targetIdx || !id ? null : (unitMap[id] ?? null)))
    .filter((u): u is LegendsUnit => Boolean(u));

  const scoreCandidate = (u: LegendsUnit): { score: number; reason: string } => {
    const entry = maxMode ? getLegendsMaxEntry(u, equipPool) : owned[u.id];
    let score = effectiveLegendsPower(u, entry) * (isBench ? 0.45 : 2.1);
    const reasons: string[] = [];

    if (isBench) {
      let zenkaiHits = 0;
      let zHits = 0;
      for (const c of coreUnits) {
        if (u.zAbilityTags.some((t) => c.tags.includes(t))) zHits++;
        if (
          u.zenkaiEligible &&
          u.zenkaiBuffElement === c.element &&
          u.zenkaiBuffTag &&
          c.tags.includes(u.zenkaiBuffTag)
        ) {
          zenkaiHits++;
          score += 240;
        }
      }
      score += zHits * 55;
      if (zenkaiHits > 0) reasons.push(`Cap Zenkai ×${zenkaiHits} sur Core`);
      if (zHits > 0) reasons.push(`Cap. Z sur ${zHits}/${coreUnits.length} Core`);
      if (/pv|hp/i.test(u.subtitle)) {
        score += 75;
        reasons.push("Buff PV Banc");
      }
    } else {
      const sameColor = coreUnits.some((c) => c.element === u.element);
      if (!sameColor) {
        score += 70;
        reasons.push(`Couleur ${u.element} complémentaire`);
      }
      let tagOverlap = 0;
      for (const c of coreUnits) {
        if (u.tags.some((t) => c.tags.includes(t))) tagOverlap++;
      }
      score += tagOverlap * 45;
      if (targetIdx === 0 && u.rarity === "ULTRA") {
        score += 95;
        reasons.push("Leader ULTRA optimal");
      } else {
        reasons.push(`${u.rarity} · ${u.episode}`);
      }
    }

    return {
      score: Math.round(score),
      reason: reasons.slice(0, 2).join(" · ") || `${u.rarity} ${u.element}`,
    };
  };

  const ownedPool = roster.filter((u) => Boolean(owned[u.id]) && !usedIds.has(u.id));
  const gamePool = roster.filter((u) => !usedIds.has(u.id)).slice(0, 220);

  const rank = (pool: LegendsUnit[]): SlotSuggestion[] =>
    pool
      .map((u) => {
        const res = scoreCandidate(u);
        return {
          unitId: u.id,
          name: u.name,
          imageUrl: u.imageUrl,
          owned: Boolean(owned[u.id]),
          reason: res.reason,
          scoreGain: res.score,
        };
      })
      .sort((a, b) => b.scoreGain - a.scoreGain)
      .slice(0, 4);

  return {
    bestFromBox: rank(ownedPool),
    bestInGame: rank(gamePool),
  };
}

export function autoFillLegendsMissingSlots(
  slots: (string | null)[],
  source: "box" | "all",
  owned: Record<string, LegendsOwnedEntry>,
  roster: readonly LegendsUnit[],
  equipPool: readonly LegendsEquipmentDef[],
  maxMode: boolean,
): (string | null)[] {
  const next = [...slots];
  for (let i = 0; i < 6; i++) {
    if (next[i]) continue;
    const { bestFromBox, bestInGame } = suggestLegendsSlotReplacements(
      next,
      i,
      owned,
      roster,
      equipPool,
      maxMode || source === "all",
    );
    const pick = source === "box" ? (bestFromBox[0] ?? bestInGame[0]) : bestInGame[0];
    if (pick) next[i] = pick.unitId;
  }
  return next;
}

export interface LegendsInGameUnitBuffs {
  unit: LegendsUnit;
  slotIdx: number;
  isLeader: boolean;
  zAbilitiesReceived: number;
  zenkaiCaps: string[]; // names of bench/team units giving a Zenkai cap to this unit
  seasonTier: string;
  seasonAtkPct: number;
  totalZBonusPct: number;
  inGameHp: number;
  inGameStrikeAtk: number;
  inGameBlastAtk: number;
  inGameDef: number;
}

export function computeLegendsInGameBuffs(
  slots: (string | null)[],
  effectiveOwned: Record<string, LegendsOwnedEntry>,
  unitMap: Record<string, LegendsUnit>,
  equipMap: Record<string, LegendsEquipmentDef>,
  maxMode: boolean,
): LegendsInGameUnitBuffs[] {
  const units = slots.map((id) => (id ? (unitMap[id] ?? null) : null));
  const out: LegendsInGameUnitBuffs[] = [];

  for (let rIdx = 0; rIdx < 3; rIdx++) {
    const receiver = units[rIdx];
    if (!receiver) continue;

    let zAbilitiesReceived = 0;
    let totalZBonusPct = 0;
    const zenkaiCaps: string[] = [];

    for (let gIdx = 0; gIdx < 6; gIdx++) {
      const giver = units[gIdx];
      if (!giver) continue;
      const gEntry = effectiveOwned[giver.id];
      const gStars = maxMode ? 14 : (gEntry?.stars ?? (giver.rarity === "ULTRA" ? 5 : 6));
      const gZenkai = giver.zenkaiEligible ? (maxMode ? 7 : (gEntry?.zenkai ?? 0)) : 0;

      // Leader Slot rule: Slot #0 gives & receives ALL Z-Abilities!
      const zMatches =
        gIdx === 0 ||
        rIdx === 0 ||
        gIdx === rIdx ||
        giver.zAbilityTags.some((t) => receiver.tags.includes(t));

      if (zMatches) {
        zAbilitiesReceived += 1;
        totalZBonusPct += giver.zAbilityBasePct + (gStars >= 6 ? 6 : 0) + (gStars >= 14 ? 4 : 0);
      }

      // Zenkai Cap buff (stacks! Each Zenkai VII cap adds ~+35-40% to Strike/Blast ATK & DEF)
      if (
        gIdx !== rIdx &&
        gZenkai > 0 &&
        giver.zenkaiBuffElement === receiver.element &&
        giver.zenkaiBuffTag &&
        receiver.tags.includes(giver.zenkaiBuffTag)
      ) {
        zenkaiCaps.push(`${giver.name} (Z${gZenkai})`);
        totalZBonusPct += Math.round((gZenkai / 7) * 38);
      }
    }

    const baseStats = computeLegendsUnitStats(receiver, effectiveOwned[receiver.id], equipMap);
    const pvpSeason = getActiveLegendsPvpSeason();
    const sBoost = getLegendsSeasonBoost(receiver, pvpSeason);
    // Apply Z-Ability + Zenkai Cap + Active PvP Season Boost scaling
    const zScaleAtk = (1 + Math.min(2.4, totalZBonusPct / 160)) * (1 + sBoost.atkPct / 100);
    const zScaleDef = (1 + Math.min(2.4, totalZBonusPct / 160)) * (1 + sBoost.defPct / 100);
    const zScaleHp = 1 + Math.min(0.65, zAbilitiesReceived * 0.06 + zenkaiCaps.length * 0.04);

    out.push({
      unit: receiver,
      slotIdx: rIdx,
      isLeader: rIdx === 0,
      zAbilitiesReceived,
      zenkaiCaps,
      seasonTier: sBoost.tier,
      seasonAtkPct: sBoost.atkPct,
      totalZBonusPct: Math.round(totalZBonusPct),
      inGameHp: Math.round(baseStats.hp * zScaleHp),
      inGameStrikeAtk: Math.round(baseStats.strikeAtk * zScaleAtk),
      inGameBlastAtk: Math.round(baseStats.blastAtk * zScaleAtk),
      inGameDef: Math.round(((baseStats.strikeDef + baseStats.blastDef) / 2) * zScaleDef),
    });
  }

  return out;
}

/* =========================================================
 * DOKKAN BATTLE — LABO MAX, SMART FILL & IN-GAME BUFFS
 * ========================================================= */

export function getDokkanMaxEntry(unit: DokkanUnit): DokkanOwnedEntry {
  return {
    dupePct: 100,
    eza: Boolean(unit.ezaAvailable || unit.sezaAvailable),
    seza: Boolean(unit.sezaAvailable),
    linkLevel: 10,
    skillOrbs: {
      bronze: "orb-b-def700",
      silver: "orb-s-aa5",
      gold: "orb-g-aa6-def",
    },
  };
}

export function buildDokkanEffectiveOwned(
  realOwned: Record<string, DokkanOwnedEntry>,
  maxMode: boolean,
  unitIds: (string | null)[],
  unitMap: Record<string, DokkanUnit>,
): Record<string, DokkanOwnedEntry> {
  if (!maxMode) return realOwned;
  const out: Record<string, DokkanOwnedEntry> = { ...realOwned };
  for (const id of unitIds) {
    if (!id) continue;
    const u = unitMap[id];
    if (u) out[id] = getDokkanMaxEntry(u);
  }
  return out;
}

export function suggestDokkanSlotReplacements(
  slots: (string | null)[],
  targetIdx: number,
  owned: Record<string, DokkanOwnedEntry>,
  roster: readonly DokkanUnit[],
  maxMode: boolean,
): { bestFromBox: SlotSuggestion[]; bestInGame: SlotSuggestion[] } {
  const unitMap = Object.fromEntries(roster.map((u) => [u.id, u]));
  const usedIds = new Set(slots.filter((id, i): id is string => Boolean(id) && i !== targetIdx));
  const leader = targetIdx === 0 ? null : slots[0] ? (unitMap[slots[0]] ?? null) : null;
  const allies = slots
    .map((id, i) => (i === targetIdx || !id ? null : (unitMap[id] ?? null)))
    .filter((u): u is DokkanUnit => Boolean(u));

  const scoreCand = (u: DokkanUnit): { score: number; reason: string } => {
    const entry = maxMode ? getDokkanMaxEntry(u) : owned[u.id];
    let score = effectiveDokkanPower(u, entry) * 2.0;
    const reasons: string[] = [];

    if (targetIdx === 0) {
      let c200 = 0;
      let c170 = 0;
      for (const a of allies) {
        const pct = leaderBoostPct(u, a);
        if (pct === 200) c200++;
        else if (pct === 170) c170++;
      }
      score += c200 * 110 + c170 * 65;
      reasons.push(`Couvre ${c200} à 200 %, ${c170} à 170 %`);
    } else if (leader) {
      const pct = leaderBoostPct(leader, u);
      score += pct * 2.4;
      reasons.push(pct > 0 ? `Lead +${pct} %` : "Hors Lead");
    }

    let maxLinks = 0;
    for (const a of allies) {
      maxLinks = Math.max(maxLinks, sharedLinksBetween(u, a).length);
    }
    score += maxLinks * 32;
    if (maxLinks >= 3) reasons.push(`${maxLinks} liens partagés`);

    return { score: Math.round(score), reason: reasons.join(" · ") || u.rarity };
  };

  const ownedPool = roster.filter((u) => Boolean(owned[u.id]) && !usedIds.has(u.id));
  const gamePool = roster.filter((u) => !usedIds.has(u.id)).slice(0, 260);

  const rank = (pool: DokkanUnit[]): SlotSuggestion[] =>
    pool
      .map((u) => {
        const res = scoreCand(u);
        return {
          unitId: u.id,
          name: u.name,
          imageUrl: u.imageUrl,
          owned: Boolean(owned[u.id]),
          reason: res.reason,
          scoreGain: res.score,
        };
      })
      .sort((a, b) => b.scoreGain - a.scoreGain)
      .slice(0, 4);

  return {
    bestFromBox: rank(ownedPool),
    bestInGame: rank(gamePool),
  };
}

export function autoFillDokkanMissingSlots(
  slots: (string | null)[],
  source: "box" | "all",
  owned: Record<string, DokkanOwnedEntry>,
  roster: readonly DokkanUnit[],
  maxMode: boolean,
): (string | null)[] {
  const next = [...slots];
  for (let i = 0; i < 6; i++) {
    if (next[i]) continue;
    const { bestFromBox, bestInGame } = suggestDokkanSlotReplacements(
      next,
      i,
      owned,
      roster,
      maxMode || source === "all",
    );
    const pick = source === "box" ? (bestFromBox[0] ?? bestInGame[0]) : bestInGame[0];
    if (pick) next[i] = pick.unitId;
  }
  return next;
}

export interface DokkanInGameUnitBuffs {
  unit: DokkanUnit;
  slotIdx: number;
  leaderPct: 0 | 170 | 200;
  bestPartnerName: string | null;
  sharedLinks: string[];
  linkLevel: number;
  inGameHp: number;
  inGameAtk: number;
  inGameDef: number;
  crit: number;
  aa: number;
  dodge: number;
}

export function computeDokkanInGameBuffs(
  slots: (string | null)[],
  effectiveOwned: Record<string, DokkanOwnedEntry>,
  unitMap: Record<string, DokkanUnit>,
  supportMemoryId?: string | null,
): DokkanInGameUnitBuffs[] {
  const units = slots.map((id) => (id ? (unitMap[id] ?? null) : null));
  const leader = units[0];
  const mem = supportMemoryId ? (DOKKAN_SUPPORT_MEMORY_MAP[supportMemoryId] ?? null) : null;
  const out: DokkanInGameUnitBuffs[] = [];

  for (let i = 0; i < 6; i++) {
    const u = units[i];
    if (!u) continue;
    const pct = leader ? leaderBoostPct(leader, u) : 0;
    const entry = effectiveOwned[u.id];
    const st = computeDokkanUnitStats(u, entry, pct, mem);

    let bestPartnerName: string | null = null;
    let bestLinks: string[] = [];
    for (let j = 0; j < 6; j++) {
      if (i === j || !units[j]) continue;
      const shared = sharedLinksBetween(u, units[j]!);
      if (shared.length > bestLinks.length) {
        bestLinks = shared;
        bestPartnerName = units[j]!.name;
      }
    }

    out.push({
      unit: u,
      slotIdx: i,
      leaderPct: pct,
      bestPartnerName,
      sharedLinks: bestLinks,
      linkLevel: entry?.linkLevel ?? 5,
      inGameHp: st.hp,
      inGameAtk: st.atk,
      inGameDef: st.def,
      crit: st.crit,
      aa: st.aa,
      dodge: st.dodge,
    });
  }

  return out;
}

/**
 * Computes the single BEST team in Dragon Ball Legends from the entire roster:
 * - Slots 1-3 (Core): #1 ULTRA/LL Leader + 2 synergistic fighters (3 distinct elements).
 * - Slots 4-6 (Bench): 3 dedicated Bench boosters prioritizing Zenkai VII Caps (same color + tag)
 *   and Z-Ability / HP buffs for the 3 Core fighters across ALL 721 units.
 */
export function runBestInGameLegendsAi(
  roster: readonly LegendsUnit[],
  equipPool: readonly LegendsEquipmentDef[],
) {
  const unitMap = Object.fromEntries(roster.map((u) => [u.id, u]));
  const equipMap = Object.fromEntries(equipPool.map((e) => [e.id, e]));

  const pvpSeason = getActiveLegendsPvpSeason();
  // Top fighters pool for Core weighted automatically by the Active PvP Season Meta!
  const coreCandidates = [...roster]
    .filter((u) => u.rarity === "ULTRA" || u.rarity === "LL" || u.rarity === "SP")
    .sort(
      (a, b) =>
        b.basePower +
        getLegendsSeasonBoost(b, pvpSeason).aiScoreBonus * 0.35 -
        (a.basePower + getLegendsSeasonBoost(a, pvpSeason).aiScoreBonus * 0.35),
    )
    .slice(0, 45);

  const zenkaiBenchPool = roster.filter((u) => u.zenkaiEligible);

  let bestSlots: (string | null)[] = [null, null, null, null, null, null];
  let bestScore = -1e9;
  let bestAnalysis = analyzeLegendsTeam(bestSlots, {}, unitMap, equipMap);

  const leaderPool = coreCandidates
    .filter((u) => u.rarity === "ULTRA" || u.rarity === "LL")
    .slice(0, 8);

  for (const leader of leaderPool) {
    // Pick 2 strongest Core partners with distinct colors & shared tags
    const partners = coreCandidates
      .filter((u) => u.id !== leader.id)
      .map((u) => {
        const sharedTags = u.tags.filter((t) => leader.tags.includes(t)).length;
        const colorBonus = u.element !== leader.element ? 40 : -30;
        return { u, score: u.basePower * 3 + sharedTags * 25 + colorBonus };
      })
      .sort((a, b) => b.score - a.score);

    const core: LegendsUnit[] = [leader];
    for (const p of partners) {
      if (core.length >= 3) break;
      if (core.some((c) => c.element === p.u.element)) continue;
      core.push(p.u);
    }
    for (const p of partners) {
      if (core.length >= 3) break;
      if (!core.includes(p.u)) core.push(p.u);
    }

    // Pick 3 dedicated Bench boosters (1 Zenkai Cap per Core fighter if available, else top Z-Ability/HP bench)
    const bench: LegendsUnit[] = [];
    const usedIds = new Set(core.map((c) => c.id));

    for (const targetCore of core) {
      if (bench.length >= 3) break;
      const zBuffer = zenkaiBenchPool
        .filter(
          (z) =>
            !usedIds.has(z.id) &&
            z.zenkaiBuffElement === targetCore.element &&
            z.zenkaiBuffTag &&
            targetCore.tags.includes(z.zenkaiBuffTag),
        )
        .sort((a, b) => {
          const aAll = core.filter((c) => a.zAbilityTags.some((t) => c.tags.includes(t))).length;
          const bAll = core.filter((c) => b.zAbilityTags.some((t) => c.tags.includes(t))).length;
          return bAll - aAll || b.zAbilityBasePct - a.zAbilityBasePct || b.basePower - a.basePower;
        })[0];

      if (zBuffer) {
        bench.push(zBuffer);
        usedIds.add(zBuffer.id);
      }
    }

    // Fill any remaining bench slot with best Z-Ability / HP buffer for the Core
    if (bench.length < 3) {
      const fillers = roster
        .filter((u) => !usedIds.has(u.id))
        .map((u) => {
          const zHits = core.filter((c) => u.zAbilityTags.some((t) => c.tags.includes(t))).length;
          const hpBonus = /pv|hp/i.test(u.subtitle) ? 60 : 0;
          return { u, score: zHits * 80 + u.zAbilityBasePct + hpBonus };
        })
        .sort((a, b) => b.score - a.score);
      for (const f of fillers) {
        if (bench.length >= 3) break;
        bench.push(f.u);
        usedIds.add(f.u.id);
      }
    }

    const slots = [...core, ...bench].slice(0, 6).map((u) => u.id);
    if (slots.length < 6) continue;
    const maxOwned: Record<string, LegendsOwnedEntry> = {};
    for (const id of slots) {
      const u = unitMap[id];
      if (u) maxOwned[id] = getLegendsMaxEntry(u, equipPool);
    }
    const analysis = analyzeLegendsTeam(slots, maxOwned, unitMap, equipMap);
    const seasonBonus = core.reduce(
      (acc, c) => acc + getLegendsSeasonBoost(c, pvpSeason).aiScoreBonus,
      0,
    );
    const total = analysis.totalScore + analysis.zenkaiBuffCount * 220 + seasonBonus;
    if (total > bestScore) {
      bestScore = total;
      bestSlots = slots;
      bestAnalysis = analysis;
    }
  }

  return {
    slotIds: bestSlots.filter((id): id is string => Boolean(id)),
    analysis: bestAnalysis,
  };
}

/**
 * Computes the single BEST team in Dokkan Battle from the entire 1,385-card roster
 * at 100% ★ LL10 SEZA with maximum 200% Leader Skill coverage & shared Link Skills.
 */
export function runBestInGameDokkanAi(roster: readonly DokkanUnit[]) {
  const unitMap = Object.fromEntries(roster.map((u) => [u.id, u]));
  const dkSeason = getActiveDokkanMetaSeason();
  const topPool = [...roster]
    .sort(
      (a, b) =>
        b.basePower +
        getDokkanSeasonBonus(b, dkSeason) * 0.3 -
        (a.basePower + getDokkanSeasonBonus(a, dkSeason) * 0.3),
    )
    .slice(0, 90);
  const maxOwned: Record<string, DokkanOwnedEntry> = {};
  for (const u of topPool) maxOwned[u.id] = getDokkanMaxEntry(u);

  const leaderPool = topPool.filter((u) => u.rarity === "LR").slice(0, 20);
  let bestSlots: string[] = topPool.slice(0, 6).map((u) => u.id);
  let bestScore = -1e9;
  let bestAnalysis = analyzeDokkanTeam(bestSlots, maxOwned, unitMap);

  for (const leader of leaderPool) {
    const allies = topPool
      .filter((u) => u.id !== leader.id)
      .map((u) => {
        const boost = leaderBoostPct(leader, u);
        const links = sharedLinksBetween(leader, u).length;
        return { u, score: boost * 3 + u.basePower * 2.4 + links * 35 };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((x) => x.u);

    const team = [leader, ...allies];
    if (team.length < 6) continue;
    const slots = team.map((u) => u.id);
    const analysis = analyzeDokkanTeam(slots, maxOwned, unitMap);
    if (analysis.totalScore > bestScore) {
      bestScore = analysis.totalScore;
      bestSlots = slots;
      bestAnalysis = analysis;
    }
  }

  return {
    slotIds: bestSlots,
    analysis: bestAnalysis,
  };
}
