// SPDX-License-Identifier: Apache-2.0
/**
 * Deterministic daily shop rotation engine for `/shop` and `/api/profile-card/studio`.
 *
 * Uses the UTC calendar date (`YYYY-MM-DD`) to draw a fresh, rarity-weighted store
 * selection every day at 00:00 UTC:
 * - High-rarity (`mythic`, `legendary`) items appear far less frequently, creating
 *   genuine scarcity and anticipation across days.
 * - Both server purchase validation and client display compute the exact same daily
 *   slate from the full merged catalog.
 */

import { rarityForPrice, type CardRarity, type ShopItemType } from "@/lib/profile-card-media";

export interface DailyRotatableShopItem {
  key: string;
  type: ShopItemType;
  price: number;
  effectivePrice?: number;
}

export interface DailyShopSelection<T extends DailyRotatableShopItem> {
  dayKey: string;
  featured: T[];
  dailyItems: T[];
  activeKeys: Set<string>;
  vaultItems: T[];
  totalCatalogCount: number;
}

/** Rarity weight for daily draws (lower = scarcer across days). */
const RARITY_DRAW_WEIGHT: Record<CardRarity, number> = {
  common: 1.0,
  rare: 0.72,
  epic: 0.44,
  legendary: 0.22,
  mythic: 0.1,
};

/** Target daily shelf size per category so every aisle feels alive every day. */
const CATEGORY_DAILY_QUOTAS: Record<ShopItemType, number> = {
  title: 6,
  quote: 6,
  color: 5,
  badge: 4,
  banner: 3,
  card: 3,
};

/** Higher number = rarer / more prestigious (used for descending rarity sorting inside each aisle). */
export const RARITY_SORT_ORDER: Record<CardRarity, number> = {
  mythic: 5,
  legendary: 4,
  epic: 3,
  rare: 2,
  common: 1,
};

/** Sorts shop items strictly by rarity (Divin -> Légendaire -> Épique -> Rare -> Commun), then price desc, then name. */
export function sortShopItemsByRarity<
  T extends { key: string; price: number; effectivePrice?: number; name?: string },
>(items: readonly T[]): T[] {
  return items.toSorted((a, b) => {
    const priceA = a.effectivePrice ?? a.price;
    const priceB = b.effectivePrice ?? b.price;
    const rankDiff =
      RARITY_SORT_ORDER[rarityForPrice(priceB)] - RARITY_SORT_ORDER[rarityForPrice(priceA)];
    if (rankDiff !== 0) return rankDiff;
    if (priceB !== priceA) return priceB - priceA;
    return (a.name ?? a.key).localeCompare(b.name ?? b.key);
  });
}

/** Returns the canonical UTC rotation date key (`YYYY-MM-DD`). */
export function utcDayKey(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Milliseconds remaining until the next daily shop refresh (00:00 UTC). */
export function msUntilNextUtcMidnight(now = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0);
  return Math.max(0, next - now.getTime());
}

function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedSampleWithoutReplacement<T extends DailyRotatableShopItem>(
  pool: readonly T[],
  count: number,
  rng: () => number,
): T[] {
  if (pool.length <= count) return [...pool];
  // Efraimidis-Spirakis weighted random sampling key: u^(1/w)
  const scored = pool.map((item) => {
    const rarity = rarityForPrice(item.effectivePrice ?? item.price);
    const weight = RARITY_DRAW_WEIGHT[rarity];
    const u = Math.max(1e-9, rng());
    const score = Math.pow(u, 1 / weight);
    return { item, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((entry) => entry.item);
}

/**
 * Computes today's featured spotlight (3 prestigious items) + daily rotating stock
 * across all shop categories, plus the remaining vault items not on sale today.
 */
export function buildDailyShopSelection<T extends DailyRotatableShopItem>(
  allItems: readonly T[],
  dayKey = utcDayKey(),
): DailyShopSelection<T> {
  // Stable input order by key so rotation is identical regardless of DB sort order.
  const stable = allItems.toSorted((a, b) => a.key.localeCompare(b.key));
  const rng = mulberry32(fnv1a32(`shenron-daily-shop:${dayKey}:v1`));

  const picked = new Map<string, T>();

  // 1. Pick 3 high-prestige spotlight ("Featured") items first:
  //    - Slot 1: Mythic or Legendary
  //    - Slot 2: Legendary or Epic (distinct type if possible)
  //    - Slot 3: Epic or Rare (distinct type if possible)
  const featured: T[] = [];
  const featuredTiers: ReadonlyArray<ReadonlySet<CardRarity>> = [
    new Set<CardRarity>(["mythic", "legendary"]),
    new Set<CardRarity>(["legendary", "epic"]),
    new Set<CardRarity>(["epic", "rare"]),
  ];

  for (const allowedRarities of featuredTiers) {
    const usedTypes = new Set(featured.map((f) => f.type));
    const candidates = stable.filter((it) => {
      if (picked.has(it.key)) return false;
      const r = rarityForPrice(it.effectivePrice ?? it.price);
      return allowedRarities.has(r);
    });
    const distinctTypeCandidates = candidates.filter((it) => !usedTypes.has(it.type));
    const source =
      distinctTypeCandidates.length > 0
        ? distinctTypeCandidates
        : candidates.length > 0
          ? candidates
          : stable.filter((it) => !picked.has(it.key));
    const draw = weightedSampleWithoutReplacement(source, 1, rng)[0];
    if (draw) {
      featured.push(draw);
      picked.set(draw.key, draw);
    }
  }

  // 2. Fill each category aisle up to its daily quota using rarity-weighted random draws.
  const types: ShopItemType[] = ["title", "quote", "badge", "color", "banner", "card"];
  for (const type of types) {
    const alreadyForType = [...picked.values()].filter((it) => it.type === type).length;
    const quota = CATEGORY_DAILY_QUOTAS[type];
    const remaining = Math.max(0, quota - alreadyForType);
    if (remaining === 0) continue;
    const pool = stable.filter((it) => it.type === type && !picked.has(it.key));
    for (const item of weightedSampleWithoutReplacement(pool, remaining, rng)) {
      picked.set(item.key, item);
    }
  }

  const dailyItems = sortShopItemsByRarity([...picked.values()]);
  const activeKeys = new Set(dailyItems.map((it) => it.key));
  const vaultItems = sortShopItemsByRarity(stable.filter((it) => !activeKeys.has(it.key)));

  return {
    dayKey,
    featured: sortShopItemsByRarity(featured),
    dailyItems,
    activeKeys,
    vaultItems,
    totalCatalogCount: stable.length,
  };
}

/** Server-side helper: verifies whether a cosmetic item key is in today's rotating stock. */
export function isShopItemAvailableToday<T extends DailyRotatableShopItem>(
  itemKey: string,
  allItems: readonly T[],
  dayKey = utcDayKey(),
): boolean {
  const selection = buildDailyShopSelection(allItems, dayKey);
  return selection.activeKeys.has(itemKey);
}

/** Deterministic daily selection for card media (episode scenes, manga & databook covers). */
export function selectDailyMediaShowcase<T extends { key: string; price: number }>(
  items: readonly T[],
  dayKey = utcDayKey(),
  count = 12,
): T[] {
  if (items.length <= count) return [...items];
  const stable = items.toSorted((a, b) => a.key.localeCompare(b.key));
  const rng = mulberry32(fnv1a32(`shenron-daily-media:${dayKey}:v1`));
  const scored = stable.map((item) => {
    const rarity = rarityForPrice(item.price);
    const weight = RARITY_DRAW_WEIGHT[rarity];
    const u = Math.max(1e-9, rng());
    return { item, score: Math.pow(u, 1 / weight) };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((e) => e.item);
}
