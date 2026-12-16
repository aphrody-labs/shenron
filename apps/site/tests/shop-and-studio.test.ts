// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BANNER_OVERLAY_OPTIONS,
  CANON_CARD_QUOTES,
  CARD_STAT_OPTIONS,
  CURATED_SHOP_EXTRAS,
  MIN_PAID_SHOP_PRICE,
  applyProfileCharactersMutation,
  computeCharacterCompatibility,
  computeNextFormMilestone,
  detectFormAuraVariant,
  enforcePaidShopPrice,
  rarityForPrice,
  resolveShopColorVisual,
  sanitizeCardStyle,
  sanitizeProfileCharacters,
  sanitizeProfileLoadout,
} from "@/lib/profile-card-media";
import { buildShenronUserFromDbSnapshot } from "@/lib/profile-db-mapper";
import { renderOfficialProfileCardSvg } from "@/lib/profile-card-svg";
import {
  RARITY_SORT_ORDER,
  buildDailyShopSelection,
  isShopItemAvailableToday,
  msUntilNextUtcMidnight,
  sortShopItemsByRarity,
  utcDayKey,
} from "@/lib/shop-daily-rotation";

function collectLeafKeys(node: unknown, prefix = ""): string[] {
  if (!node || typeof node !== "object") return prefix ? [prefix] : [];
  const out: string[] = [];
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      out.push(...collectLeafKeys(value, next));
    } else {
      out.push(next);
    }
  }
  return out.toSorted();
}

describe("Paid shop catalog, quotes/titles expansion, and daily rotation", () => {
  it("enforces strictly paid prices across all curated items and quotes", () => {
    expect(CANON_CARD_QUOTES.length).toBeGreaterThanOrEqual(60);
    const titles = CURATED_SHOP_EXTRAS.filter((item) => item.type === "title");
    const quotes = CURATED_SHOP_EXTRAS.filter((item) => item.type === "quote");
    expect(titles.length).toBeGreaterThanOrEqual(65);
    expect(quotes.length).toBe(CANON_CARD_QUOTES.length);

    // Ensure every curated key is unique.
    const keys = CURATED_SHOP_EXTRAS.map((item) => item.key);
    expect(new Set(keys).size).toBe(keys.length);

    for (const item of CURATED_SHOP_EXTRAS) {
      expect(item.price).toBeGreaterThanOrEqual(MIN_PAID_SHOP_PRICE);
    }
    expect(enforcePaidShopPrice(0, "title")).toBeGreaterThanOrEqual(MIN_PAID_SHOP_PRICE);
    expect(enforcePaidShopPrice(-100, "color")).toBeGreaterThanOrEqual(MIN_PAID_SHOP_PRICE);
    expect(enforcePaidShopPrice(3_200, "banner")).toBe(3_200);
  });

  it("classifies rarities from common up to mythic", () => {
    expect(rarityForPrice(900)).toBe("common");
    expect(rarityForPrice(1_800)).toBe("rare");
    expect(rarityForPrice(3_000)).toBe("epic");
    expect(rarityForPrice(5_000)).toBe("legendary");
    expect(rarityForPrice(7_500)).toBe("mythic");
  });

  it("produces deterministic daily stock per UTC day and rotates across days", () => {
    const day1 = buildDailyShopSelection(CURATED_SHOP_EXTRAS, "2026-12-15");
    const day1Repeat = buildDailyShopSelection(CURATED_SHOP_EXTRAS, "2026-12-15");
    const day2 = buildDailyShopSelection(CURATED_SHOP_EXTRAS, "2026-12-16");

    expect(day1.featured.length).toBe(3);
    expect(day1.dailyItems.length).toBeGreaterThan(10);
    expect(day1.vaultItems.length).toBeGreaterThan(0);
    expect(day1.dailyItems.length + day1.vaultItems.length).toBe(CURATED_SHOP_EXTRAS.length);

    // Identical on same day
    expect(day1.dailyItems.map((i) => i.key)).toEqual(day1Repeat.dailyItems.map((i) => i.key));
    // Rotates on next day
    expect(day1.dailyItems.map((i) => i.key)).not.toEqual(day2.dailyItems.map((i) => i.key));

    const firstDailyKey = day1.dailyItems[0]!.key;
    const firstVaultKey = day1.vaultItems[0]!.key;
    expect(isShopItemAvailableToday(firstDailyKey, CURATED_SHOP_EXTRAS, "2026-12-15")).toBe(true);
    expect(isShopItemAvailableToday(firstVaultKey, CURATED_SHOP_EXTRAS, "2026-12-15")).toBe(false);
  });

  it("computes valid UTC day keys and positive countdown to midnight", () => {
    const sample = new Date("2026-12-15T12:30:00.000Z");
    expect(utcDayKey(sample)).toBe("2026-12-15");
    expect(msUntilNextUtcMidnight(sample)).toBe(11.5 * 3600 * 1000);
  });

  it("resolves visible swatches and gradients for all shop color items even without Discord roleColor", () => {
    expect(resolveShopColorVisual("couleur_bleu", "Couleur Bleu", null).hex).toBe("#2563EB");
    expect(resolveShopColorVisual("couleur_noir", "Couleur Noir", null).isDark).toBe(true);
    expect(resolveShopColorVisual("couleur_galaxie", "Couleur Galaxie", null).gradient).toContain(
      "linear-gradient",
    );
    expect(resolveShopColorVisual("couleur_feu", "Couleur de Feu", null).gradient).toContain(
      "linear-gradient",
    );
    expect(resolveShopColorVisual("custom_key", "Custom", "#12AB34").hex).toBe("#12AB34");
  });

  it("sorts items strictly by descending rarity (Divin -> Commun) inside each aisle", () => {
    const titles = CURATED_SHOP_EXTRAS.filter((item) => item.type === "title");
    const sorted = sortShopItemsByRarity(titles);
    for (let i = 1; i < sorted.length; i++) {
      const prevRank = RARITY_SORT_ORDER[rarityForPrice(sorted[i - 1]!.price)];
      const curRank = RARITY_SORT_ORDER[rarityForPrice(sorted[i]!.price)];
      expect(prevRank).toBeGreaterThanOrEqual(curRank);
      if (prevRank === curRank) {
        expect(sorted[i - 1]!.price).toBeGreaterThanOrEqual(sorted[i]!.price);
      }
    }
  });

  it("keeps shop i18n keys identical across fr, en, and ja", () => {
    const messagesDir = join(import.meta.dir, "..", "messages");
    const fr = JSON.parse(readFileSync(join(messagesDir, "fr.json"), "utf8"));
    const en = JSON.parse(readFileSync(join(messagesDir, "en.json"), "utf8"));
    const ja = JSON.parse(readFileSync(join(messagesDir, "ja.json"), "utf8"));

    expect(collectLeafKeys(en.shop)).toEqual(collectLeafKeys(fr.shop));
    expect(collectLeafKeys(ja.shop)).toEqual(collectLeafKeys(fr.shop));
    expect(collectLeafKeys(en.profile)).toEqual(collectLeafKeys(fr.profile));
    expect(collectLeafKeys(ja.profile)).toEqual(collectLeafKeys(fr.profile));
    expect(collectLeafKeys(en.wiki.characterDetail)).toEqual(
      collectLeafKeys(fr.wiki.characterDetail),
    );
    expect(collectLeafKeys(ja.wiki.characterDetail)).toEqual(
      collectLeafKeys(fr.wiki.characterDetail),
    );
    expect(collectLeafKeys(en.community.profileSocial)).toEqual(
      collectLeafKeys(fr.community.profileSocial),
    );
    expect(collectLeafKeys(ja.community.profileSocial)).toEqual(
      collectLeafKeys(fr.community.profileSocial),
    );
  });
});

describe("Profile Card banner overlays, new stats, and favorite/hated characters", () => {
  const sampleUser = {
    id: "123456789012345678",
    username: "SonGoku",
    level: 42,
    xp: 125_000,
    zeni: 95_000,
    achievements: ["a1", "a2"],
    inventory: ["i1", "i2", "i3"],
    equipped: { card: "default", badge: null, color: null, title: null, banner: null },
  } as unknown as Parameters<typeof renderOfficialProfileCardSvg>[0]["user"];

  it("sanitizes bannerOverlay and supports all new stat keys", () => {
    expect(BANNER_OVERLAY_OPTIONS.some((o) => o.id === "noir")).toBe(true);
    expect(BANNER_OVERLAY_OPTIONS.some((o) => o.id === "none")).toBe(true);

    const style = sanitizeCardStyle({
      bannerOverlay: "noir",
      stats: ["knowledgeScore", "knowledgeRank", "raceRank", "favCharacter"],
    });
    expect(style.bannerOverlay).toBe("noir");
    expect(style.stats).toEqual(["knowledgeScore", "knowledgeRank", "raceRank", "favCharacter"]);

    const ids = new Set(CARD_STAT_OPTIONS.map((s) => s.id));
    expect(ids.has("knowledgeScore")).toBe(true);
    expect(ids.has("knowledgeRank")).toBe(true);
    expect(ids.has("race")).toBe(true);
    expect(ids.has("raceRank")).toBe(true);
    expect(ids.has("favCharacter")).toBe(true);
    expect(ids.has("hatedCharacter")).toBe(true);
  });

  it("removes yellow aura and theme bleed in Noir & Blanc and Manga modes", () => {
    const svgNoir = renderOfficialProfileCardSvg({
      user: sampleUser,
      theme: "default",
      rank: 3,
      style: { bannerOverlay: "noir" },
    });
    expect(svgNoir).not.toContain('id="avatarAura"');
    expect(svgNoir).not.toContain("#F3E603");
    expect(svgNoir).not.toContain("#D67711");
    expect(svgNoir).not.toContain("#FDE047");

    const svgMangaAuto = renderOfficialProfileCardSvg({
      user: sampleUser,
      theme: "default",
      rank: 3,
      style: { layout: "manga", bannerOverlay: "auto" },
    });
    expect(svgMangaAuto).not.toContain('id="avatarAura"');
    expect(svgMangaAuto).not.toContain("#D67711");

    const svgNone = renderOfficialProfileCardSvg({
      user: sampleUser,
      theme: "default",
      style: { bannerOverlay: "none" },
    });
    expect(svgNone).not.toContain('id="avatarAura"');
    expect(svgNone).not.toContain("#D67711");
  });

  it("renders knowledge score, knowledge rank, race rank, favorite and hated characters on the SVG card", () => {
    const svg = renderOfficialProfileCardSvg({
      user: sampleUser,
      knowledgeScore: 9.4,
      knowledgeRank: 2,
      raceLabel: "Saiyan",
      raceRank: 1,
      favoriteCharacter: "Son Goku",
      hatedCharacter: "Freezer",
      style: {
        stats: ["knowledgeScore", "knowledgeRank", "raceRank", "favCharacter"],
      },
    });
    expect(svg).toContain("9.4/10");
    expect(svg).toContain("#2");
    expect(svg).toContain("#1 Saiyan");
    expect(svg).toContain("Son Goku");

    const svgHated = renderOfficialProfileCardSvg({
      user: sampleUser,
      raceLabel: "Namek",
      hatedCharacter: "Freezer",
      style: {
        stats: ["race", "hatedCharacter", "level", "zeni"],
      },
    });
    expect(svgHated).toContain("Namek");
    expect(svgHated).toContain("Freezer");
  });

  it("sanitizes and mutates Top 5 favorite and Top 5 hated character lists safely", () => {
    // Legacy single-item payload upgrades seamlessly to Top 5 arrays.
    const parsed = sanitizeProfileCharacters({
      favorite: { slug: "son-goku", name: "Son Goku", image: "/img/goku.png", race: "Saiyan" },
      hated: { slug: "freezer", name: "Freezer", image: null },
    });
    expect(parsed.favorites).toHaveLength(1);
    expect(parsed.hatedList).toHaveLength(1);
    expect(parsed.favorite?.slug).toBe("son-goku");
    expect(parsed.favorite?.race).toBe("Saiyan");
    expect(parsed.hated?.slug).toBe("freezer");
    expect(parsed.hated?.image).toBeNull();

    expect(sanitizeProfileCharacters({ favorite: { slug: "", name: "" } })).toEqual({
      favorites: [],
      hatedList: [],
      favorite: null,
      hated: null,
    });

    // Build a Top 5 favorites list, verify cap at 5, reorder, cross-list removal, and toggle off.
    let state = sanitizeProfileCharacters(null);
    const roster = [
      { slug: "son-goku", name: "Son Goku", image: null },
      { slug: "vegeta", name: "Vegeta", image: null },
      { slug: "son-gohan", name: "Son Gohan", image: null },
      { slug: "piccolo", name: "Piccolo", image: null },
      { slug: "trunks", name: "Trunks", image: null },
      { slug: "broly", name: "Broly", image: null },
    ];
    for (const c of roster.slice(0, 5)) {
      const r = applyProfileCharactersMutation(state, {
        slot: "favorite",
        action: "toggle",
        character: c,
      });
      expect(r.ok).toBe(true);
      expect(r.added).toBe(true);
      state = r.state;
    }
    expect(state.favorites.map((c) => c.slug)).toEqual([
      "son-goku",
      "vegeta",
      "son-gohan",
      "piccolo",
      "trunks",
    ]);

    // 6th character rejected cleanly with `list_full`.
    const overflow = applyProfileCharactersMutation(state, {
      slot: "favorite",
      action: "toggle",
      character: roster[5],
    });
    expect(overflow.ok).toBe(false);
    expect(overflow.error).toBe("list_full");

    // Reorder #2 Vegeta up to #1.
    const moved = applyProfileCharactersMutation(state, {
      slot: "favorite",
      action: "move_up",
      slug: "vegeta",
    });
    expect(moved.state.favorites[0]?.slug).toBe("vegeta");
    expect(moved.state.favorite?.slug).toBe("vegeta");

    // Adding Vegeta to hated automatically removes him from favorites.
    const switched = applyProfileCharactersMutation(moved.state, {
      slot: "hated",
      action: "toggle",
      character: roster[1],
    });
    expect(switched.ok).toBe(true);
    expect(switched.state.favorites.some((c) => c.slug === "vegeta")).toBe(false);
    expect(switched.state.hatedList[0]?.slug).toBe("vegeta");

    // Clicking again toggles off cleanly.
    const toggledOff = applyProfileCharactersMutation(switched.state, {
      slot: "hated",
      action: "toggle",
      character: roster[1],
    });
    expect(toggledOff.removed).toBe(true);
    expect(toggledOff.state.hatedList).toHaveLength(0);
  });

  it("computes warrior Top 5 character compatibility and rivalries", () => {
    const empty = sanitizeProfileCharacters(null);
    const a = sanitizeProfileCharacters({
      favorites: [
        { slug: "son-goku", name: "Son Goku", image: null },
        { slug: "vegeta", name: "Vegeta", image: null },
      ],
      hatedList: [{ slug: "freezer", name: "Freezer", image: null }],
    });
    const b = sanitizeProfileCharacters({
      favorites: [
        { slug: "son-goku", name: "Son Goku", image: null },
        { slug: "freezer", name: "Freezer", image: null },
      ],
      hatedList: [{ slug: "cell", name: "Cell", image: null }],
    });

    expect(computeCharacterCompatibility(empty, a).comparable).toBe(false);
    const report = computeCharacterCompatibility(a, b);
    expect(report.comparable).toBe(true);
    expect(report.commonFavorites).toEqual(["Son Goku"]);
    expect(report.rivalries).toEqual(["Freezer"]);
    expect(report.scorePct).toBeGreaterThanOrEqual(5);
    expect(report.scorePct).toBeLessThanOrEqual(100);
  });

  it("computes exact XP remaining before unlocking the next level-role transformation form", () => {
    const thresholds = [
      { level: 2, xp: 5_000 },
      { level: 5, xp: 50_000 },
      { level: 8, xp: 500_000 },
      { level: 15, xp: 1_500_000 },
    ];
    const forms = [
      { level: 2, roleId: "r2", roleName: "Ozaru", roleColor: "#92400E" },
      { level: 5, roleId: "r5", roleName: "Zenkaï", roleColor: "#EA580C" },
      { level: 15, roleId: "r15", roleName: "Super Saiyan", roleColor: "#FACC15" },
    ];

    const mid = computeNextFormMilestone({ xp: 20_000, level: 3, thresholds, forms });
    expect(mid.currentForm?.roleName).toBe("Ozaru");
    expect(mid.nextForm?.roleName).toBe("Zenkaï");
    expect(mid.targetXp).toBe(50_000);
    expect(mid.xpRemaining).toBe(30_000);
    expect(mid.isMaxForm).toBe(false);

    const max = computeNextFormMilestone({ xp: 2_000_000, level: 20, thresholds, forms });
    expect(max.currentForm?.roleName).toBe("Super Saiyan");
    expect(max.nextForm).toBeNull();
    expect(max.isMaxForm).toBe(true);
    expect(max.xpRemaining).toBe(0);
    expect(max.ladder).toHaveLength(3);
  });

  it("computes accurate XP progress above level 10 using live server thresholds", () => {
    const serverThresholds = [
      { level: 1, xp: 1_000 },
      { level: 10, xp: 100_000 },
      { level: 25, xp: 10_000_000 },
      { level: 26, xp: 12_000_000 },
      { level: 27, xp: 16_000_000 },
    ];
    const user = buildShenronUserFromDbSnapshot("1546923487652872254", {
      botUser: {
        id: "1546923487652872254",
        xp: 14_000_000,
        zeni: 50_000,
        last_level_reached: 26,
        equipped_card: null,
        equipped_badge: null,
        equipped_color: null,
        equipped_title: null,
        equipped_banner: null,
      },
      discordMember: null,
      topRole: null,
      siteUser: null,
      achievements: [],
      inventory: [],
      fusion: null,
      levelThresholds: serverThresholds,
    });
    expect(user?.level).toBe(26);
    expect(user?.xpProgress?.nextLevel).toBe(27);
    expect(user?.xpProgress?.nextLevelXp).toBe(16_000_000);
    expect(user?.xpProgress?.needed).toBe(2_000_000);
    expect(user?.xpProgress?.ratio).toBeCloseTo(0.5, 4);
  });

  it("detects transformation aura variants and sanitizes curated loadout (max 3 pinned achievements)", () => {
    expect(detectFormAuraVariant("Super Saiyan Blue")).toBe("blue");
    expect(detectFormAuraVariant("Mastered Ultra Instinct")).toBe("ui");
    expect(detectFormAuraVariant("Super Saiyan 2")).toBe("ssj");
    expect(detectFormAuraVariant("Kaioken")).toBe("kaioken");
    expect(detectFormAuraVariant("Super Saiyan God")).toBe("god");
    expect(detectFormAuraVariant(null)).toBe("none");

    const loadout = sanitizeProfileLoadout({
      favoriteSaga: { slug: "saga-namek", name: "Saga Namek" },
      signatureTechnique: { slug: "kamehameha", name: "Kamehameha" },
      pinnedAchievements: ["A1", "A2", "A1", "A3", "A4"],
    });
    expect(loadout.favoriteSaga?.slug).toBe("saga-namek");
    expect(loadout.signatureTechnique?.slug).toBe("kamehameha");
    expect(loadout.pinnedAchievements).toEqual(["A1", "A2", "A3"]);
  });
});
