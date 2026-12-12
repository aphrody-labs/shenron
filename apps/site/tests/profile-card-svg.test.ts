// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  PROFILE_CARD_THEMES,
  renderOfficialProfileCardSvg,
  resolveProfileCardTheme,
} from "@/lib/profile-card-svg";
import {
  CARD_MEDIA_PRICES,
  clampCropConfig,
  computeCardImageViewport,
  discordColorIntToHex,
  parseCardMediaKey,
  priceForDatabookCover,
  priceForEpisodeCover,
  priceForEpisodeFrame,
} from "@/lib/profile-card-media";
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

  test("renders cropped custom episode/databook background with clamped geometry", () => {
    const svg = renderOfficialProfileCardSvg({
      user: SAMPLE_USER,
      theme: "goku",
      customBg: {
        imageDataUri: "data:image/webp;base64,BBBB",
        cropX: 25,
        cropY: 75,
        zoom: 2,
        opacity: 0.65,
      },
    });

    expect(svg).toContain("data:image/webp;base64,BBBB");
    expect(svg).toContain('clip-path="url(#cardClip)"');
    expect(svg).toContain('width="2400" height="1260"');
    expect(svg).toContain('opacity="0.65"');
  });

  test("validates media keys, economy pricing, crop geometry, and Discord color conversion", () => {
    expect(parseCardMediaKey("ep:875:2")).toEqual({
      kind: "episode_frame",
      episodeId: 875,
      frameIndex: 2,
    });
    expect(parseCardMediaKey("ep-cover:42")).toEqual({
      kind: "episode_cover",
      episodeId: 42,
    });
    expect(parseCardMediaKey("db:107")).toEqual({
      kind: "databook_cover",
      databookId: 107,
    });
    expect(parseCardMediaKey("https://evil.example/x.png")).toBeNull();
    expect(parseCardMediaKey("ep:../1:0")).toBeNull();

    expect(priceForEpisodeFrame(false)).toBe(CARD_MEDIA_PRICES.episodeFrameStandard);
    expect(priceForEpisodeFrame(true)).toBe(CARD_MEDIA_PRICES.episodeFrameNotable);
    expect(priceForEpisodeCover()).toBe(CARD_MEDIA_PRICES.episodeCover);
    expect(priceForDatabookCover("Databook", "Daizenshuu 7")).toBe(
      CARD_MEDIA_PRICES.databookPremium,
    );
    expect(priceForDatabookCover("Interview", "V-Jump Q&A")).toBe(
      CARD_MEDIA_PRICES.databookStandard,
    );

    expect(clampCropConfig({ cropX: -20, cropY: 140, zoom: 9, opacity: 0.05 })).toEqual({
      cropX: 0,
      cropY: 100,
      zoom: 3,
      opacity: 0.2,
    });
    expect(computeCardImageViewport(50, 50, 2, 1200, 630)).toEqual({
      x: -600,
      y: -315,
      width: 2400,
      height: 1260,
    });

    expect(discordColorIntToHex(0xff8800)).toBe("#ff8800");
    expect(discordColorIntToHex(0)).toBeNull();
    expect(discordColorIntToHex(null)).toBeNull();
  });
});
