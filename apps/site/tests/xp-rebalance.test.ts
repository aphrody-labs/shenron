// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { computeExponentialRoleMultipliers } from "../src/lib/xp-rebalance";

describe("computeExponentialRoleMultipliers", () => {
  test("calibrates base gains, bonuses, monotonic role multipliers, and Before/After simulation across levels 1..50", () => {
    // Realistic 50-level exponential curve inside BIGINT range: 1,000 XP (L1) -> ~1.1T XP (L50)
    const thresholds = Array.from({ length: 50 }, (_, idx) => ({
      level: idx + 1,
      xp: Math.round(1_000 * 1.53 ** idx),
    }));
    const raceRoles = [
      { race: "saiyan", level: 2, roleId: "1", roleName: "Ozaru" },
      { race: "saiyan", level: 5, roleId: "2", roleName: "Kaioken" },
      { race: "saiyan", level: 8, roleId: "3", roleName: "Super Saiyan" },
      { race: "saiyan", level: 12, roleId: "4", roleName: "Super Saiyan 2" },
      { race: "saiyan", level: 15, roleId: "5", roleName: "Super Saiyan 3" },
      { race: "saiyan", level: 20, roleId: "6", roleName: "Super Saiyan God" },
      { race: "saiyan", level: 25, roleId: "7", roleName: "Super Saiyan Blue" },
      { race: "saiyan", level: 30, roleId: "8", roleName: "Ultra Instinct Signe" },
      { race: "saiyan", level: 35, roleId: "9", roleName: "Ultra Instinct" },
      { race: "saiyan", level: 40, roleId: "10", roleName: "Ultra Instinct Maîtrisé" },
      { race: "saiyan", level: 45, roleId: "11", roleName: "Divinité" },
    ];

    const plan = computeExponentialRoleMultipliers({
      thresholds,
      raceRoles,
      currentRoleBoosts: { "5": 10_000, "6": 100_000 },
      avgMessageXp: 375,
      currentMessageMin: 250,
      currentMessageMax: 500,
      currentVoicePerMinute: 10_000,
      currentMaxMultiplier: 100_000,
      targetMessagesPerLevel: 150,
    });

    // Base gains calibrated to Level 1 (1,000 XP / ~150 msgs => ~6 XP/msg, not 375 XP/msg!)
    expect(plan.recommendedBase.avgMessageXp).toBeLessThan(20);
    expect(plan.recommendedBase.voicePerMinute).toBeLessThan(30);

    // Role multipliers strictly monotonic
    expect(plan.roles).toHaveLength(raceRoles.length);
    for (let i = 1; i < plan.roles.length; i++) {
      expect(plan.roles[i]!.recommendedMultiplier).toBeGreaterThanOrEqual(
        plan.roles[i - 1]!.recommendedMultiplier,
      );
    }

    // Cumulative cap leaves headroom above highest tier role
    expect(plan.recommendedMaxMultiplier).toBeGreaterThanOrEqual(
      plan.roles[plan.roles.length - 1]!.recommendedMultiplier,
    );

    // Full 50-level simulation generated
    expect(plan.simulation).toHaveLength(50);
    const lvl1 = plan.simulation[0]!;
    expect(lvl1.beforeMessages).toBeLessThan(10); // Previously trivial!
    expect(lvl1.afterMessages).toBeGreaterThanOrEqual(80);
    expect(lvl1.afterMessages).toBeLessThanOrEqual(250);

    // Median effort after rebalance is close to targetMessagesPerLevel
    expect(plan.summary.medianMessagesAfter).toBeGreaterThanOrEqual(75);
    expect(plan.summary.medianMessagesAfter).toBeLessThanOrEqual(300);
    expect(plan.summary.balancedCount).toBeGreaterThan(25);
  });
});
