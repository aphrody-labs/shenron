// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  PROFILE_CARD_THEMES,
  renderFusionDuoCardSvg,
  renderOfficialProfileCardSvg,
  resolveProfileCardTheme,
} from "@/lib/profile-card-svg";
import {
  CARD_MEDIA_PRICES,
  CURATED_SHOP_EXTRAS,
  clampCropConfig,
  computeCardImageViewport,
  discordColorIntToHex,
  parseCardMediaKey,
  priceForDatabookCover,
  priceForEpisodeCover,
  priceForEpisodeFrame,
  priceForMangaCover,
  rarityForPrice,
  sanitizeCardStyle,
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

describe("profile-card-svg: official 1000x360 bot-matched canvas", () => {
  test("resolves all 8 themes with bannerPath, card_ prefix, and hex color overrides", () => {
    for (const key of Object.keys(PROFILE_CARD_THEMES)) {
      const resolved = resolveProfileCardTheme(key);
      expect(resolved.id).toBe(key);
      expect(resolved.bannerPath).toMatch(/^\/banners\/banner-\d+\.(?:jpg|png)$/);
      expect(resolveProfileCardTheme(`card_${key}`).id).toBe(key);
    }
    expect(resolveProfileCardTheme("goku", "#00ff88").accent).toBe("#00ff88");
    expect(resolveProfileCardTheme("goku", "javascript:alert(1)").accent).toBe(
      PROFILE_CARD_THEMES.goku!.accent,
    );
  });

  test("renders escaped 1000x360 SVG matching Discord bot layout (rank, stats, XP gauge, avatar)", () => {
    const svg = renderOfficialProfileCardSvg({
      user: SAMPLE_USER,
      theme: "card_ultra",
      rank: 1,
      messageCount: 14500,
      avatarDataUri: "data:image/png;base64,AAAA",
    });

    expect(svg).toContain('width="1000" height="360"');
    expect(svg).toContain("ULTRA INSTINCT");
    expect(svg).toContain("OMAR &lt;DBFR&gt;");
    expect(svg).not.toContain("<DBFR>");
    expect(svg).toContain("#1");
    expect(svg).toContain("NIVEAU");
    expect(svg).toContain("ZÉNI");
    expect(svg).toContain("MESSAGES");
    expect(svg).toContain("NIVEAU DE KI");
    expect(svg).toContain("EXPÉRIENCE");
    expect(svg).toContain("72%");
    expect(svg).toContain("FUSION · L&apos;HORRIBLE");
    expect(svg).toContain("data:image/png;base64,AAAA");
  });

  test("renders cropped custom episode/databook/theme background with clamped 1000x360 geometry", () => {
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
    expect(svg).toContain('width="2000" height="720"');
    expect(svg).toContain('opacity="0.65"');
  });

  test("validates media keys (episode, databook, theme), pricing, crop geometry, and Discord color", () => {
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
    expect(parseCardMediaKey("theme:card_goku")).toEqual({
      kind: "theme_banner",
      themeId: "goku",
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
      flipX: false,
      filter: "none",
    });
    expect(computeCardImageViewport(50, 50, 2, 1000, 360)).toEqual({
      x: -500,
      y: -180,
      width: 2000,
      height: 720,
    });

    expect(discordColorIntToHex(0xff8800)).toBe("#ff8800");
    expect(discordColorIntToHex(0)).toBeNull();
    expect(discordColorIntToHex(null)).toBeNull();

    expect(parseCardMediaKey("manga:42")).toEqual({ kind: "manga_cover", volumeId: 42 });
    expect(priceForMangaCover()).toBe(CARD_MEDIA_PRICES.mangaCover);
    expect(rarityForPrice(1200)).toBe("common");
    expect(rarityForPrice(1800)).toBe("rare");
    expect(rarityForPrice(3500)).toBe("epic");
    expect(rarityForPrice(5000)).toBe("legendary");
    expect(rarityForPrice(6500)).toBe("mythic");

    const keys = CURATED_SHOP_EXTRAS.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(CURATED_SHOP_EXTRAS.filter((e) => e.type === "badge").length).toBeGreaterThanOrEqual(14);
    expect(CURATED_SHOP_EXTRAS.filter((e) => e.type === "title").length).toBeGreaterThanOrEqual(16);
  });

  test("renders Scouter/Manga/Carddass layouts, frames, flipX, filters, stickers, and Duo Fusion card", () => {
    const scouterSvg = renderOfficialProfileCardSvg({
      user: SAMPLE_USER,
      rank: 3,
      customBg: {
        imageDataUri: "data:image/jpeg;base64,CCCC",
        cropX: 80,
        cropY: 30,
        zoom: 1.5,
        opacity: 0.6,
        flipX: true,
        filter: "manga",
      },
      style: sanitizeCardStyle({
        layout: "scouter",
        avatarFrame: "ssj",
        xpGauge: "kamehameha",
        stickers: ["kame", "shenron"],
        stats: ["level", "zeni", "achievements", "rank"],
        quoteId: "over8000",
      }),
    });

    expect(scouterSvg).toContain("SCOUTER MODEL-IV");
    expect(scouterSvg).toContain("scale(-1, 1)");
    expect(scouterSvg).toContain('filter="url(#bgFx)"');
    expect(scouterSvg).toContain("亀");
    expect(scouterSvg).toContain("龍");
    expect(scouterSvg).toContain("Plus de 8 000");

    const fusionSvg = renderFusionDuoCardSvg({
      user: SAMPLE_USER,
      partner: {
        ...SAMPLE_USER,
        discordId: "999999999999999999",
        username: "Pangolino",
        level: 12,
      },
      userAvatarDataUri: "data:image/png;base64,AAAA",
      partnerAvatarDataUri: "data:image/png;base64,BBBB",
    });
    expect(fusionSvg).toContain("CARTE DUO FUSION");
    expect(fusionSvg).toContain("OMAR &lt;DBFR&gt;");
    expect(fusionSvg).toContain("PANGOLINO");
    expect(fusionSvg).toContain("NIV. 18");
    expect(fusionSvg).toContain("NIV. 12");
  });
});
