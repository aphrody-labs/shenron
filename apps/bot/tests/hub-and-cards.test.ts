// SPDX-License-Identifier: Apache-2.0
import "./setup"; // must be first
import { describe, expect, test } from "bun:test";
import { buildHubNavRow } from "~/commands/level/Hub";
import { card, replyPayload } from "~/ui";

describe("Warrior Hub (/hub) navigation bar", () => {
  test("produces a valid Components V2 card with 5 distinct tab buttons", () => {
    const row = buildHubNavRow("123456789012345678", "profile");
    expect(() =>
      replyPayload({
        components: [
          card({
            accent: "level",
            title: "Hub Guerrier",
            lines: ["Tableau de bord"],
            blocks: [row],
          }),
        ],
      }),
    ).not.toThrow();

    const json = row.toJSON();
    expect(json.components).toHaveLength(5);
    const ids = json.components.map((c) => ("custom_id" in c ? c.custom_id : ""));
    expect(ids).toEqual([
      "hub:tab:123456789012345678:profile",
      "hub:tab:123456789012345678:balance",
      "hub:tab:123456789012345678:boosts",
      "hub:tab:123456789012345678:trophies",
      "hub:tab:123456789012345678:race",
    ]);
    expect(json.components[0]?.disabled).toBe(true);
    expect(json.components[1]?.disabled).not.toBe(true);
  });
});
