// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { computeExponentialRoleMultipliers } from "../src/lib/xp-rebalance";

describe("computeExponentialRoleMultipliers", () => {
  test("scales role multipliers monotonically across an exponential 1..50 curve without stalling at level 18", () => {
    const thresholds = Array.from({ length: 50 }, (_, idx) => ({
      level: idx + 1,
      xp: Math.round(1_000 * 2.15 ** idx),
    }));
    const raceRoles = [
      { race: "saiyan", level: 2, roleId: "1", roleName: "Ozaru" },
      { race: "saiyan", level: 8, roleId: "2", roleName: "Kaioken" },
      { race: "saiyan", level: 15, roleId: "3", roleName: "Super Saiyan" },
      { race: "saiyan", level: 20, roleId: "4", roleName: "Super Saiyan 2" },
      { race: "saiyan", level: 30, roleId: "5", roleName: "Super Saiyan 3" },
      { race: "saiyan", level: 40, roleId: "6", roleName: "Ultra Instinct" },
    ];

    const plan = computeExponentialRoleMultipliers({
      thresholds,
      raceRoles,
      currentRoleBoosts: { "3": 100_000 },
      avgMessageXp: 375,
      currentMaxMultiplier: 100_000,
      targetMessagesPerLevel: 150,
    });

    expect(plan.roles).toHaveLength(6);
    for (let i = 1; i < plan.roles.length; i++) {
      expect(plan.roles[i]!.recommendedMultiplier).toBeGreaterThanOrEqual(
        plan.roles[i - 1]!.recommendedMultiplier,
      );
    }
    expect(plan.recommendedMaxMultiplier).toBeGreaterThanOrEqual(
      plan.roles[plan.roles.length - 1]!.recommendedMultiplier,
    );
  });
});
