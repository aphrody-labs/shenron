// SPDX-License-Identifier: Apache-2.0
import { CARD_BY_ID } from "./catalog";

export type WeeklyRuleId =
  | "no_legendaries"
  | "cost_cap_4"
  | "double_energy"
  | "all_saiyans"
  | "events_discount";

export interface WeeklyRuleDef {
  id: WeeklyRuleId;
  accentColor: string;
  maxRarity?: number;
  maxCost?: number;
  requiredGroup?: string;
  hazard?: "time_chamber" | "none";
}

export const WEEKLY_RULES: readonly WeeklyRuleDef[] = [
  { id: "no_legendaries", accentColor: "#38bdf8", maxRarity: 3 },
  { id: "cost_cap_4", accentColor: "#f59e0b", maxCost: 4 },
  { id: "double_energy", accentColor: "#a855f7", hazard: "time_chamber" },
  { id: "all_saiyans", accentColor: "#fde047", requiredGroup: "Saiyan" },
  { id: "events_discount", accentColor: "#4ade80" },
];

const WEEK_MS = 7 * 24 * 3_600_000;
const EPOCH_MS = Date.UTC(2026, 11, 21, 0, 0, 0);

let weeklyRuleOverrideId: WeeklyRuleId | null = null;

export function setWeeklyRuleOverride(raw: string | null | undefined): void {
  if (!raw) {
    weeklyRuleOverrideId = null;
    return;
  }
  const found = WEEKLY_RULES.find((r) => r.id === raw);
  weeklyRuleOverrideId = found ? found.id : null;
}

export function getActiveWeeklyRule(nowMs = Date.now()): {
  rule: WeeklyRuleDef;
  weekIndex: number;
  endsAtIso: string;
} {
  const weekIndex = Math.max(0, Math.floor((nowMs - EPOCH_MS) / WEEK_MS));
  const autoRule = WEEKLY_RULES[weekIndex % WEEKLY_RULES.length]!;
  const overrideRule = weeklyRuleOverrideId
    ? WEEKLY_RULES.find((r) => r.id === weeklyRuleOverrideId)
    : undefined;
  const rule = overrideRule ?? autoRule;
  const endsAtIso = new Date(EPOCH_MS + (weekIndex + 1) * WEEK_MS).toISOString();
  return { rule, weekIndex, endsAtIso };
}

export function validateDeckForWeeklyRule(
  mainCards: number[],
  rule: WeeklyRuleDef,
): { ok: boolean; violations: number } {
  let violations = 0;
  for (const cid of mainCards) {
    const c = CARD_BY_ID.get(cid);
    if (!c) continue;
    if (rule.maxRarity !== undefined && c.rarity > rule.maxRarity) violations++;
    if (rule.maxCost !== undefined && c.cost > rule.maxCost) violations++;
    if (
      rule.requiredGroup &&
      c.type === "Character" &&
      !c.groups.some((g) => g.toLowerCase() === rule.requiredGroup!.toLowerCase())
    ) {
      violations++;
    }
  }
  return { ok: violations === 0, violations };
}
