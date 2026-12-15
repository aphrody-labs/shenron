// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CANON_CARD_QUOTES,
  CURATED_SHOP_EXTRAS,
  MIN_PAID_SHOP_PRICE,
  enforcePaidShopPrice,
  rarityForPrice,
  resolveShopColorVisual,
} from "@/lib/profile-card-media";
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
  });
});
