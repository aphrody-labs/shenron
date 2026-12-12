// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { computeCosmeticRolePlan } from "~/services/SiteProfileSyncService";

const SHOP_ITEMS = [
  { type: "color" as const, key: "color_gold", roleId: "1001" },
  { type: "color" as const, key: "color_blue", roleId: "1002" },
  { type: "color" as const, key: "color_red", roleId: "1003" },
  { type: "title" as const, key: "title_saiyan", roleId: "2001" },
  { type: "title" as const, key: "title_god", roleId: "2002" },
  { type: "badge" as const, key: "badge_4star", roleId: "3001" },
  { type: "card" as const, key: "card_goku", roleId: null },
];

describe("SiteProfileSyncService: real-time cosmetic role reconciliation", () => {
  test("swaps old color role for newly equipped site color role without touching unrelated roles", () => {
    const plan = computeCosmeticRolePlan({
      memberRoleIds: new Set(["1001", "9999"]),
      equipped: { color: "color_blue", title: "title_god", badge: null },
      shopItems: SHOP_ITEMS,
    });

    expect(plan.remove).toEqual(["1001"]);
    expect(plan.add.sort()).toEqual(["1002", "2002"]);
  });

  test("removes color role when unequipped on site", () => {
    const plan = computeCosmeticRolePlan({
      memberRoleIds: new Set(["1002", "2001", "3001"]),
      equipped: { color: null, title: "title_saiyan", badge: null },
      shopItems: SHOP_ITEMS,
    });

    expect(plan.remove.sort()).toEqual(["1002", "3001"]);
    expect(plan.add).toEqual([]);
  });

  test("produces no-op plan when member roles already match PostgreSQL state", () => {
    const plan = computeCosmeticRolePlan({
      memberRoleIds: new Set(["1003", "2002", "3001", "8888"]),
      equipped: { color: "color_red", title: "title_god", badge: "badge_4star" },
      shopItems: SHOP_ITEMS,
    });

    expect(plan.add).toEqual([]);
    expect(plan.remove).toEqual([]);
  });
});
