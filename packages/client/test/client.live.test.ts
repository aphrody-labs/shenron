// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { createShenronClient } from "../src/index";

describe("@aphrody/shenron-client live integration", () => {
  const client = createShenronClient({ baseUrl: "https://dragonballfr.com", locale: "fr" });

  test("health, wiki categories, leaderboard, openapi, and MCP card work live", async () => {
    const [health, cats, lb, spec, mcp] = await Promise.all([
      client.health(),
      client.wiki.categories(),
      client.leaderboard({ limit: 3 }),
      client.openApi(),
      client.mcp.card(),
    ]);

    expect(health.ok).toBe(true);
    expect(cats.ok).toBe(true);
    if (cats.ok) expect(cats.value.categories.length).toBeGreaterThanOrEqual(5);
    expect(lb.ok).toBe(true);
    expect(spec.ok).toBe(true);
    expect(mcp.ok).toBe(true);
  });
});
