// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  PROFILE_CARD_THEMES,
  renderOfficialProfileCardSvg,
  resolveProfileCardTheme,
} from "@/lib/profile-card-svg";
import type { ShenronUser } from "@/lib/shenron";

const SAMPLE_USER: ShenronUser = {
  discordId: "1527405876695142620",
  username: "Omar <DBFR>",
  avatar: "a_123",
  avatarUrl: "https://cdn.discordapp.com/avatars/1527405876695142620/a_123.gif?size=512",
  topRole: { id: "1", name: "Admin & Staff", color: "#ff8800" },
  level: 18,
  xp: 28175375132,
  zeni: 37300,
  xpProgress: {
    current: 28175375132,
    nextLevel: 19,
    nextLevelXp: 30000000000,
    needed: 1824624868,
    ratio: 0.72,
  },
  banner: null,
  equipped: {
    card: "card_goku",
    badge: "dragon_4",
    color: null,
    title: "Dragon Sacré",
    banner: null,
  },
  achievements: [{ code: "FIRST_MESSAGE", unlockedAt: 1700000000000 }],
  inventory: [{ type: "card", key: "card_goku" }],
  fusion: {
    partnerId: "999999999999999999",
    partnerName: "L'Horrible Pangolino",
    createdAt: 1700000000000,
  },
};

describe("profile-card-svg: official 1200x630 fallback canvas", () => {
  test("resolves all 8 themes with or without card_ prefix and validates hex color overrides", () => {
    for (const key of Object.keys(PROFILE_CARD_THEMES)) {
      expect(resolveProfileCardTheme(key).id).toBe(key);
      expect(resolveProfileCardTheme(`card_${key}`).id).toBe(key);
    }
    expect(resolveProfileCardTheme("goku", "#00ff88").accent).toBe("#00ff88");
    expect(resolveProfileCardTheme("goku", "javascript:alert(1)").accent).toBe(
      PROFILE_CARD_THEMES.goku!.accent,
    );
  });

  test("renders escaped 1200x630 SVG with stats, level, fusion, and embedded avatar", () => {
    const svg = renderOfficialProfileCardSvg({
      user: SAMPLE_USER,
      theme: "card_ultra",
      avatarDataUri: "data:image/png;base64,AAAA",
    });

    expect(svg).toContain('width="1200" height="630"');
    expect(svg).toContain("ULTRA INSTINCT");
    expect(svg).toContain("Omar &lt;DBFR&gt;");
    expect(svg).not.toContain("<DBFR>");
    expect(svg).toContain("NIV. 18");
    expect(svg).toContain("28 175 375 132");
    expect(svg).toContain("37 300 Ƶ");
    expect(svg).toContain("Fusion avec L&apos;Horrible Pangolino");
    expect(svg).toContain("data:image/png;base64,AAAA");
  });
});
