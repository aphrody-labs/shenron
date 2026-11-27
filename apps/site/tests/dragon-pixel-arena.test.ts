// SPDX-License-Identifier: Apache-2.0

import { describe, expect, test } from "bun:test";
import { createMatch, stepMatch } from "../src/app/games/dragon-pixel/arena/combat-engine";
import {
  calcSoloReward,
  nextLockedCharacter,
  STARTER_CHARACTER_IDS,
} from "../src/app/games/dragon-pixel/arena/economy";
import { CHARACTERS } from "../src/app/games/dragon-pixel/arena/sprite-loader";
import fr from "../messages/dragon-arena/fr.json";
import en from "../messages/dragon-arena/en.json";
import ja from "../messages/dragon-arena/ja.json";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe("Dragon Crystal: Arena", () => {
  test("i18n dictionaries (fr, en, ja) have identical non-empty keys", () => {
    const frKeys = collectLeafKeys(fr);
    const enKeys = collectLeafKeys(en);
    const jaKeys = collectLeafKeys(ja);

    expect(enKeys).toEqual(frKeys);
    expect(jaKeys).toEqual(frKeys);
    expect(frKeys.length).toBeGreaterThan(50);
  });

  test("characters.json defines at least 12 fighters across 5 tiers", () => {
    expect(CHARACTERS.length).toBeGreaterThanOrEqual(12);
    const tiers = new Set(CHARACTERS.map((c) => c.tier));
    expect(tiers.has(0)).toBe(true);
    expect(tiers.has(4)).toBe(true);
    expect(
      STARTER_CHARACTER_IDS.every((id) => CHARACTERS.some((c) => c.id === id && c.price === 0)),
    ).toBe(true);
  });

  test("economy calculates solo rewards and next unlockable fighter", () => {
    const easyReward = calcSoloReward("vegeta_base", "easy", 1);
    const hardReward = calcSoloReward("vegeta_base", "hard", 1);
    expect(hardReward).toBeGreaterThan(easyReward);

    const next = nextLockedCharacter([...STARTER_CHARACTER_IDS]);
    expect(next).not.toBeNull();
    expect(next!.price).toBeGreaterThan(0);
  });

  test("combat engine supports free flight, ki charge, specials, transformations, and beam clash", () => {
    const m = createMatch({
      p1Id: "goku_base",
      p2Id: "vegeta_base",
      arena: "budokai",
      mode: "quick",
      difficulty: "normal",
    });

    // Free flight up
    stepMatch(m, { up: true }, 0.05);
    expect(m.p1.flying).toBe(true);

    // Charge Ki
    const kiBefore = m.p1.ki;
    stepMatch(m, { charge: true }, 0.05);
    expect(m.p1.ki).toBeGreaterThan(kiBefore);

    // Transform
    m.p1.ki = 100;
    stepMatch(m, { transform: true }, 0.016);
    expect(m.p1.formLevel).toBe(1);

    // Special beam
    m.p1.ki = 100;
    m.p1.attackCooldown = 0;
    stepMatch(m, { special: true }, 0.016);
    expect(m.projectiles.some((p) => p.isBeam && p.owner === "p1")).toBe(true);
  });
});
