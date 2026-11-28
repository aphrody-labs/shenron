// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  DISCORD_TEAM_CATEGORY_ID,
  DISCORD_TEAM_GUILD_ID,
  WORKSPACE_CHANNELS,
  buildPrivateCategoryOverwrites,
  discordChannelTypeCode,
  resolveWorkspaceConfig,
} from "../src/discord-workspace";

describe("discord startup workspace config (1564390638177353880)", () => {
  test("covers all core startup channels without duplicate slugs or env keys", () => {
    const slugs = WORKSPACE_CHANNELS.map((c) => c.slug);
    const envKeys = WORKSPACE_CHANNELS.map((c) => c.envKey);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(envKeys).size).toBe(envKeys.length);
    for (const required of [
      "a2a",
      "agents",
      "ci-cd",
      "cdn",
      "wiki",
      "bot",
      "site",
      "infra",
      "dev-env",
      "changelog",
    ] as const) {
      expect(slugs).toContain(required);
    }
  });

  test("resolves defaults and allows explicit env overrides", () => {
    const defaults = resolveWorkspaceConfig({});
    expect(defaults.guildId).toBe(DISCORD_TEAM_GUILD_ID);
    expect(defaults.categoryId).toBe(DISCORD_TEAM_CATEGORY_ID);
    expect(defaults.channels.a2a).toBe("1576017094133420042");

    const custom = resolveWorkspaceConfig({
      GUILD_ID: "123456789012345678",
      SHENRON_DISCORD_CATEGORY_ID: "999999999999999999",
      SHENRON_DISCORD_CHANNEL_CI_CD: "111111111111111111",
    });
    expect(custom.guildId).toBe("123456789012345678");
    expect(custom.categoryId).toBe("999999999999999999");
    expect(custom.channels["ci-cd"]).toBe("111111111111111111");
  });

  test("maps Discord channel kinds and private ACL overwrites", () => {
    expect(discordChannelTypeCode("text")).toBe(0);
    expect(discordChannelTypeCode("announcement")).toBe(5);
    expect(discordChannelTypeCode("forum")).toBe(15);

    const overwrites = buildPrivateCategoryOverwrites();
    expect(overwrites[0]).toEqual({
      id: DISCORD_TEAM_GUILD_ID,
      type: 0,
      allow: "0",
      deny: "1049600",
    });
    expect(overwrites.length).toBeGreaterThanOrEqual(5);
  });
});
