// SPDX-License-Identifier: Apache-2.0
import {
  analyzeDeckSynergy,
  CARD_BY_ID,
  CARD_LIST,
  MAIN_DECK_SIZE,
  MAX_COPIES_PER_CARD,
  MAX_SP_DECK_SIZE,
  type DeckSynergyReport,
} from "./catalog";
import { getCraftCost } from "./economy-extras";
import type { CwCard } from "./types";

export type TeamStyleId =
  | "saiyan"
  | "majin"
  | "namek"
  | "frieza"
  | "android"
  | "earthling"
  | "fusion"
  | "hybrid";

export interface TeamStylePreset {
  id: TeamStyleId;
  color: string;
  accentBg: string;
  matchGroups: readonly string[];
  matchKeywords: readonly string[];
  preferredColors: readonly ("Blue" | "Purple" | "Green" | "Yellow")[];
  curveTarget: { low: number; mid: number; high: number };
}

export const TEAM_STYLE_PRESETS: readonly TeamStylePreset[] = [
  {
    id: "saiyan",
    color: "#facc15",
    accentBg: "rgba(250, 204, 21, 0.18)",
    matchGroups: ["Saiyan", "Goku", "Vegeta", "Gohan", "Goten", "Trunks", "Gotenks", "Vegito"],
    matchKeywords: ["saiyan", "super saiyan", "goku", "vegeta"],
    preferredColors: ["Yellow", "Blue"],
    curveTarget: { low: 8, mid: 11, high: 6 },
  },
  {
    id: "majin",
    color: "#f472b6",
    accentBg: "rgba(244, 114, 182, 0.18)",
    matchGroups: ["Majin Buu", "Dabura", "Babidi", "Spopovich"],
    matchKeywords: ["buu", "majin", "dabura", "babidi"],
    preferredColors: ["Purple", "Yellow"],
    curveTarget: { low: 7, mid: 11, high: 7 },
  },
  {
    id: "namek",
    color: "#4ade80",
    accentBg: "rgba(74, 222, 128, 0.18)",
    matchGroups: ["Namekian", "Piccolo", "Nail", "Dende"],
    matchKeywords: ["namek", "piccolo", "regenerate", "recover"],
    preferredColors: ["Green", "Blue"],
    curveTarget: { low: 7, mid: 12, high: 6 },
  },
  {
    id: "frieza",
    color: "#c084fc",
    accentBg: "rgba(192, 132, 252, 0.18)",
    matchGroups: ["Frieza Force", "Frieza", "Ginyu Force", "Recoome", "Burter", "Jeice", "Guldo"],
    matchKeywords: ["frieza", "ginyu", "cold", "cooler"],
    preferredColors: ["Purple", "Green"],
    curveTarget: { low: 8, mid: 11, high: 6 },
  },
  {
    id: "android",
    color: "#22d3ee",
    accentBg: "rgba(34, 211, 238, 0.18)",
    matchGroups: ["Android", "Android 17", "Android 18", "Android 16", "Cell"],
    matchKeywords: ["android", "cell", "17", "18", "gero"],
    preferredColors: ["Blue", "Purple"],
    curveTarget: { low: 8, mid: 12, high: 5 },
  },
  {
    id: "earthling",
    color: "#38bdf8",
    accentBg: "rgba(56, 189, 248, 0.18)",
    matchGroups: ["Krillin", "Tien", "Yamcha", "Chiaotzu", "Master Roshi"],
    matchKeywords: ["krillin", "tien", "yamcha", "roshi", "earthling"],
    preferredColors: ["Blue", "Green"],
    curveTarget: { low: 10, mid: 11, high: 4 },
  },
  {
    id: "fusion",
    color: "#fb923c",
    accentBg: "rgba(251, 146, 60, 0.18)",
    matchGroups: ["Vegito", "Gotenks", "Goten", "Trunks", "Goku", "Vegeta"],
    matchKeywords: ["fusion", "vegito", "gotenks", "potara", "goten"],
    preferredColors: ["Yellow", "Purple"],
    curveTarget: { low: 7, mid: 11, high: 7 },
  },
  {
    id: "hybrid",
    color: "#eab308",
    accentBg: "rgba(234, 179, 8, 0.18)",
    matchGroups: ["Gohan", "Trunks", "Goten", "Gotenks", "Saiyan"],
    matchKeywords: ["gohan", "trunks", "goten", "hybrid"],
    preferredColors: ["Yellow", "Green"],
    curveTarget: { low: 9, mid: 11, high: 5 },
  },
];

export type TacticalRole =
  | "guard"
  | "pierce"
  | "regen"
  | "draw"
  | "bank"
  | "removal"
  | "buff"
  | "finisher";

export const ALL_TACTICAL_ROLES: readonly TacticalRole[] = [
  "guard",
  "pierce",
  "regen",
  "draw",
  "bank",
  "removal",
  "buff",
  "finisher",
];

export function detectCardRoles(card: CwCard): TacticalRole[] {
  const roles: TacticalRole[] = [];
  if (card.abilities.includes("Guard")) roles.push("guard");
  if (card.abilities.includes("Piercing Strike")) roles.push("pierce");
  if (card.abilities.includes("Natural Recovery")) roles.push("regen");
  const blob = card.effects
    .map((e) => `${e.types.join(" ")} ${e.description}`)
    .join(" ")
    .toLowerCase();
  if (blob.includes("draw")) roles.push("draw");
  if (blob.includes("bank") || blob.includes("energy")) roles.push("bank");
  if (
    blob.includes("destroy") ||
    blob.includes("defeat") ||
    blob.includes("return") ||
    blob.includes("ko")
  ) {
    roles.push("removal");
  }
  if (blob.includes("add attack") || blob.includes("add hit points") || blob.includes("increase")) {
    roles.push("buff");
  }
  if (card.type === "Character" && card.cost >= 5) roles.push("finisher");
  return [...new Set(roles)];
}

export function cardMatchesStyle(card: CwCard, style: TeamStylePreset): number {
  const groupSet = new Set(card.groups.map((g) => g.toLowerCase()));
  let score = 0;
  for (const g of style.matchGroups) {
    if (groupSet.has(g.toLowerCase())) {
      score += g === style.matchGroups[0] ? 40 : 26;
      break;
    }
  }
  const hay =
    `${card.name} ${card.subName} ${card.effects.map((e) => e.description).join(" ")}`.toLowerCase();
  for (const kw of style.matchKeywords) {
    if (hay.includes(kw)) {
      score += 18;
      break;
    }
  }
  if (
    card.icon &&
    style.preferredColors.includes(card.icon as "Blue" | "Purple" | "Green" | "Yellow")
  ) {
    score += 10;
  }
  return score;
}

export interface StrategicBuildResult {
  mainCards: number[];
  spCards: number[];
  report: DeckSynergyReport;
  styleMatchesCount: number;
  ownedComplete: boolean;
  missingShards: number;
}

/**
 * Strategically builds a 25+5 deck around a chosen faction/style vignette (and optional
 * 1-3 anchor cards to complete around). Balances curve, tactical roles, faction triggers,
 * and SP symbol reachability.
 */
export function buildStrategicFactionDeck(
  ownedQuantities: ReadonlyMap<number, number>,
  styleId: TeamStyleId,
  anchorMain: number[] = [],
  anchorSp: number[] = [],
  allowUnownedPreview = false,
): StrategicBuildResult {
  const style = TEAM_STYLE_PRESETS.find((s) => s.id === styleId) ?? TEAM_STYLE_PRESETS[0]!;
  const mainCards: number[] = [];
  const usedCounts = new Map<number, number>();
  const colorCounts: Record<string, number> = { Blue: 0, Purple: 0, Green: 0, Yellow: 0 };
  const roleCounts: Record<TacticalRole, number> = {
    guard: 0,
    pierce: 0,
    regen: 0,
    draw: 0,
    bank: 0,
    removal: 0,
    buff: 0,
    finisher: 0,
  };
  let lowCnt = 0;
  let midCnt = 0;
  let highCnt = 0;
  let eventCnt = 0;

  const canTake = (card: CwCard): boolean => {
    const owned = allowUnownedPreview ? MAX_COPIES_PER_CARD : (ownedQuantities.get(card.id) ?? 0);
    const maxCap = card.type === "Special" ? 1 : Math.min(MAX_COPIES_PER_CARD, owned);
    return (usedCounts.get(card.id) ?? 0) < maxCap;
  };

  const addMain = (card: CwCard) => {
    mainCards.push(card.id);
    usedCounts.set(card.id, (usedCounts.get(card.id) ?? 0) + 1);
    if (card.icon) colorCounts[card.icon] = (colorCounts[card.icon] ?? 0) + 1;
    for (const r of detectCardRoles(card)) roleCounts[r] += 1;
    if (card.type === "Event") eventCnt += 1;
    if (card.cost <= 2) lowCnt += 1;
    else if (card.cost <= 4) midCnt += 1;
    else highCnt += 1;
  };

  // 1) Preserve caller's anchor cards (Complete My Deck flow)
  for (const cid of anchorMain) {
    if (mainCards.length >= MAIN_DECK_SIZE) break;
    const c = CARD_BY_ID.get(cid);
    if (!c || c.type === "Special" || c.type === "Support") continue;
    if (canTake(c)) addMain(c);
  }

  // 2) Greedily select highest-utility card per slot with dynamic curve + role balancing
  const pool = CARD_LIST.filter((c) => c.type === "Character" || c.type === "Event");
  while (mainCards.length < MAIN_DECK_SIZE) {
    let bestCard: CwCard | null = null;
    let bestScore = -Infinity;

    for (const card of pool) {
      if (!canTake(card)) continue;
      let score = cardMatchesStyle(card, style);
      // Quality / power baseline
      score += card.rarity * 5;
      if (card.type === "Character") {
        const stats = (card.attack ?? 0) + (card.hp ?? 0);
        score += Math.min(18, stats / (Math.max(1, card.cost) * 350));
      }
      // Curve pressure toward strategic target
      if (card.cost <= 2 && lowCnt < style.curveTarget.low) score += 22;
      else if (card.cost <= 2 && lowCnt >= style.curveTarget.low + 2) score -= 18;
      if (card.cost >= 3 && card.cost <= 4 && midCnt < style.curveTarget.mid) score += 20;
      if (card.cost >= 5 && highCnt < style.curveTarget.high) score += 16;
      else if (card.cost >= 5 && highCnt >= style.curveTarget.high + 1) score -= 22;

      // Role quotas for genuine tactical cohesion
      const roles = detectCardRoles(card);
      if (roles.includes("guard") && roleCounts.guard < 4) score += 20;
      if (roles.includes("draw") && roleCounts.draw < 4) score += 18;
      if (roles.includes("bank") && roleCounts.bank < 3) score += 14;
      if (roles.includes("removal") && roleCounts.removal < 4) score += 16;
      if (roles.includes("regen") && roleCounts.regen < 2) score += 10;
      if (roles.includes("pierce") && roleCounts.pierce < 2) score += 10;

      // Keep Event count healthy (3..6)
      if (card.type === "Event") {
        score += eventCnt < 5 ? 10 : eventCnt >= 7 ? -24 : -6;
      }

      // Consistency bonus for 2nd copy of high-synergy card (avoid 3-copy flood of weak cards)
      const curCopies = usedCounts.get(card.id) ?? 0;
      if (curCopies === 1 && cardMatchesStyle(card, style) >= 24) score += 6;
      if (curCopies === 2) score -= 8;

      if (score > bestScore) {
        bestScore = score;
        bestCard = card;
      }
    }
    if (!bestCard) break;
    addMain(bestCard);
  }

  // 3) Select up to 5 SP cards reachable from dominant colored symbols
  const spCards: number[] = [];
  for (const sid of anchorSp) {
    if (spCards.length >= MAX_SP_DECK_SIZE) break;
    const sc = CARD_BY_ID.get(sid);
    if (!sc || sc.type !== "Special" || spCards.includes(sid)) continue;
    const owned = allowUnownedPreview ? 1 : (ownedQuantities.get(sid) ?? 0);
    if (owned > 0) spCards.push(sid);
  }

  const spPool = CARD_LIST.filter((c) => c.type === "Special");
  while (spCards.length < MAX_SP_DECK_SIZE) {
    let bestSp: CwCard | null = null;
    let bestSpScore = -Infinity;
    for (const sc of spPool) {
      if (spCards.includes(sc.id)) continue;
      if (!allowUnownedPreview && (ownedQuantities.get(sc.id) ?? 0) <= 0) continue;
      let s = cardMatchesStyle(sc, style) * 0.7 + sc.rarity * 12;
      if (sc.icon) s += (colorCounts[sc.icon] ?? 0) * 6;
      // Bonus if requirement text mentions a dominant color
      const req = sc.effects
        .map((e) => e.requirements ?? "")
        .join(" ")
        .toLowerCase();
      for (const col of ["blue", "purple", "green", "yellow"] as const) {
        const capCol = col.charAt(0).toUpperCase() + col.slice(1);
        if (req.includes(col)) s += (colorCounts[capCol] ?? 0) * 4;
      }
      if (s > bestSpScore) {
        bestSpScore = s;
        bestSp = sc;
      }
    }
    if (!bestSp) break;
    spCards.push(bestSp.id);
  }

  const styleMatchesCount = mainCards.filter((id) => {
    const c = CARD_BY_ID.get(id);
    return c ? cardMatchesStyle(c, style) >= 24 : false;
  }).length;

  let missingShards = 0;
  const needMap = new Map<number, number>();
  for (const id of [...mainCards, ...spCards]) needMap.set(id, (needMap.get(id) ?? 0) + 1);
  for (const [id, need] of needMap.entries()) {
    const have = ownedQuantities.get(id) ?? 0;
    if (have < need) {
      const card = CARD_BY_ID.get(id);
      if (card) missingShards += (need - have) * getCraftCost(card.rarity);
    }
  }

  return {
    mainCards,
    spCards,
    report: analyzeDeckSynergy(mainCards, spCards),
    styleMatchesCount,
    ownedComplete: missingShards === 0 && mainCards.length === MAIN_DECK_SIZE,
    missingShards,
  };
}

export interface SpReachItem {
  cardId: number;
  level: "easy" | "medium" | "hard";
  colorHave: number;
  colorNeed: number;
}

export function analyzeDeckSpDiagnostics(
  mainCards: number[],
  spCards: number[],
): { spItems: SpReachItem[]; warnings: string[] } {
  const colors = { Blue: 0, Purple: 0, Green: 0, Yellow: 0 };
  let saiyans = 0;
  let bankHelpers = 0;
  let guards = 0;
  let costSum = 0;
  let hasSurge = false;
  let hasSaiyanCond = false;

  for (const id of mainCards) {
    const c = CARD_BY_ID.get(id);
    if (!c) continue;
    costSum += c.cost;
    if (c.icon && c.icon in colors) colors[c.icon as keyof typeof colors] += 1;
    if (c.groups.some((g) => g.toLowerCase().includes("saiyan"))) saiyans += 1;
    const roles = detectCardRoles(c);
    if (roles.includes("bank")) bankHelpers += 1;
    if (roles.includes("guard")) guards += 1;
    const blob = c.effects
      .map((e) => `${e.requirements ?? ""} ${e.description}`)
      .join(" ")
      .toLowerCase();
    if (blob.includes("surge")) hasSurge = true;
    if (blob.includes("saiyan")) hasSaiyanCond = true;
  }

  const spItems: SpReachItem[] = [];
  for (const sid of spCards) {
    const sc = CARD_BY_ID.get(sid);
    if (!sc) continue;
    const reqBlob = sc.effects.map((e) => e.requirements ?? "").join(" ");
    const matches = [...reqBlob.matchAll(/\b(Blue|Purple|Green|Yellow)\s*(\d+)/gi)];
    let colorHave = colors[sc.icon as keyof typeof colors] ?? 0;
    let colorNeed = 2;
    if (matches.length > 0) {
      colorNeed = 0;
      colorHave = 0;
      for (const m of matches) {
        const key = (m[1]!.charAt(0).toUpperCase() +
          m[1]!.slice(1).toLowerCase()) as keyof typeof colors;
        const need = Math.max(1, Number(m[2]));
        colorNeed += need;
        colorHave += Math.min(need, colors[key] ?? 0);
      }
      // Show total matching count if single requirement
      if (matches.length === 1) {
        const key = (matches[0]![1]!.charAt(0).toUpperCase() +
          matches[0]![1]!.slice(1).toLowerCase()) as keyof typeof colors;
        colorHave = colors[key] ?? 0;
      }
    }
    const level: SpReachItem["level"] =
      colorHave >= Math.max(4, colorNeed + 2)
        ? "easy"
        : colorHave >= Math.max(2, colorNeed)
          ? "medium"
          : "hard";
    spItems.push({ cardId: sid, level, colorHave, colorNeed });
  }

  const warnings: string[] = [];
  if (mainCards.length >= 15) {
    const avg = costSum / mainCards.length;
    if (avg > 4.6) warnings.push("curve_heavy");
    if (guards < 2) warnings.push("low_guards");
    if (hasSurge && bankHelpers < 2) warnings.push("surge_no_bank");
    if (hasSaiyanCond && saiyans < 6) warnings.push("saiyan_low");
  }
  return { spItems, warnings };
}

export function scoreCardSynergyWithDeck(
  card: CwCard,
  mainCards: number[],
  spCards: number[],
): number {
  if (mainCards.length === 0 && spCards.length === 0) return 0;
  const colorSet = new Set<string>();
  const groupCounts = new Map<string, number>();
  for (const id of [...mainCards, ...spCards]) {
    const c = CARD_BY_ID.get(id);
    if (!c) continue;
    if (c.icon) colorSet.add(c.icon);
    for (const g of c.groups)
      groupCounts.set(g.toLowerCase(), (groupCounts.get(g.toLowerCase()) ?? 0) + 1);
  }
  let score = 0;
  if (card.icon && colorSet.has(card.icon)) score += 2;
  for (const g of card.groups) {
    const cnt = groupCounts.get(g.toLowerCase()) ?? 0;
    if (cnt >= 2) score += 3;
    else if (cnt === 1) score += 1;
  }
  return score;
}

export const ARCHETYPE_BLUEPRINTS: readonly { id: string; styleId: TeamStyleId }[] = [
  { id: "aggro_saiyan", styleId: "saiyan" },
  { id: "control_namek", styleId: "namek" },
  { id: "midrange_android", styleId: "android" },
  { id: "ramp_majin", styleId: "majin" },
];
