// SPDX-License-Identifier: Apache-2.0
import { CARD_LIST } from "./catalog";
import type {
  CardRarity,
  CwCard,
  DynamicPackQuote,
  PackDefinition,
  PackDropRates,
  PackId,
} from "./types";

/**
 * Official Dragon Ball Card Warriors (DBZ: Kakarot) booster pack lineup and authentic drop rates:
 * - Standard Card Pack (8 cards): 70% N / 25% R / 4% SR / 1% L
 * - Rare Card Pack (8 cards): 7 standard + 8th guaranteed Rare+ (85% R / 12% SR / 3% L)
 * - Premium Card Pack (8 cards): 7 boosted (66% N / 25% R / 7% SR / 2% L) + 8th (75% R / 20% SR / 5% L)
 * - Set-focused & SP Legends packs sharing authentic Card Warriors rarity curves.
 */
export const PACK_DEFINITIONS: readonly PackDefinition[] = [
  {
    id: "standard",
    code: "CW-STD",
    setFilter: null,
    cardsPerPack: 8,
    basePrice: 120,
    minPrice: 80,
    maxPrice: 185,
    standardRates: { normal: 70, rare: 25, superRare: 4, legendary: 1 },
    guaranteedLastRates: null,
    accentColor: "#38bdf8",
    badgeKey: "packBadgeStandard",
  },
  {
    id: "rare",
    code: "CW-RARE",
    setFilter: null,
    cardsPerPack: 8,
    basePrice: 280,
    minPrice: 200,
    maxPrice: 410,
    standardRates: { normal: 70, rare: 25, superRare: 4, legendary: 1 },
    guaranteedLastRates: { normal: 0, rare: 85, superRare: 12, legendary: 3 },
    accentColor: "#e5a076",
    badgeKey: "packBadgeRare",
  },
  {
    id: "premium",
    code: "CW-PREM",
    setFilter: null,
    cardsPerPack: 8,
    basePrice: 520,
    minPrice: 380,
    maxPrice: 760,
    standardRates: { normal: 66, rare: 25, superRare: 7, legendary: 2 },
    guaranteedLastRates: { normal: 0, rare: 75, superRare: 20, legendary: 5 },
    accentColor: "#facc15",
    badgeKey: "packBadgePremium",
  },
  {
    id: "set_c1",
    code: "CW-C1",
    setFilter: ["BS", "C1"],
    cardsPerPack: 8,
    basePrice: 240,
    minPrice: 170,
    maxPrice: 350,
    standardRates: { normal: 69, rare: 25, superRare: 4.8, legendary: 1.2 },
    guaranteedLastRates: { normal: 0, rare: 84, superRare: 13, legendary: 3 },
    accentColor: "#fb923c",
    badgeKey: "packBadgeC1",
  },
  {
    id: "set_c2",
    code: "CW-C2",
    setFilter: ["C2"],
    cardsPerPack: 8,
    basePrice: 310,
    minPrice: 220,
    maxPrice: 460,
    standardRates: { normal: 68, rare: 25, superRare: 5.5, legendary: 1.5 },
    guaranteedLastRates: { normal: 0, rare: 82, superRare: 14, legendary: 4 },
    accentColor: "#a855f7",
    badgeKey: "packBadgeC2",
  },
  {
    id: "set_c3",
    code: "CW-C3",
    setFilter: ["C3", "CB3"],
    cardsPerPack: 8,
    basePrice: 360,
    minPrice: 255,
    maxPrice: 520,
    standardRates: { normal: 67, rare: 25, superRare: 6, legendary: 2 },
    guaranteedLastRates: { normal: 0, rare: 79, superRare: 16, legendary: 5 },
    accentColor: "#22c55e",
    badgeKey: "packBadgeC3",
  },
  {
    id: "sp_legends",
    code: "CW-SP",
    setFilter: null,
    spFocus: true,
    cardsPerPack: 5,
    basePrice: 650,
    minPrice: 480,
    maxPrice: 920,
    standardRates: { normal: 40, rare: 42, superRare: 14, legendary: 4 },
    guaranteedLastRates: { normal: 0, rare: 68, superRare: 24, legendary: 8 },
    accentColor: "#f43f5e",
    badgeKey: "packBadgeSp",
  },
];

export const PACK_BY_ID: ReadonlyMap<PackId, PackDefinition> = new Map(
  PACK_DEFINITIONS.map((p) => [p.id, p]),
);

export function getPackDefinition(packId: string): PackDefinition | undefined {
  return PACK_BY_ID.get(packId as PackId);
}

/** Deterministic market wave hash per pack & 1-hour slot so prices vary organically and synchronously across servers. */
function marketWaveForHour(packId: PackId, hourBucket: number): number {
  let seed = hourBucket * 2654435761;
  for (let i = 0; i < packId.length; i++) {
    seed = Math.imul(seed ^ packId.charCodeAt(i), 1597334677);
  }
  const normalized = ((seed >>> 0) % 10000) / 10000; // [0, 1)
  // Smooth sinusoidal + pseudo-random oscillation between -0.22 and +0.26
  const slowWave = Math.sin((hourBucket + packId.length * 3.7) * 0.42) * 0.14;
  const micro = (normalized - 0.5) * 0.24;
  return slowWave + micro;
}

/**
 * Computes live dynamic booster price in Zeni using:
 * 1. Hourly market wave (smooth supply/demand fluctuation)
 * 2. Real recent opening demand pressure (more openings => price surges slightly)
 * 3. Rotating Capsule Corp Flash Discount on one pack per 4-hour window (-20%)
 */
export function computeDynamicPackQuote(
  pack: PackDefinition,
  recentOpenings: number,
  nowMs = Date.now(),
): DynamicPackQuote {
  const hourBucket = Math.floor(nowMs / 3_600_000);
  const flashIndex = Math.floor(nowMs / (4 * 3_600_000)) % PACK_DEFINITIONS.length;
  const flashDiscount = PACK_DEFINITIONS[flashIndex]?.id === pack.id;

  const priceAtHour = (bucket: number, openings: number, isFlash: boolean): number => {
    const wave = marketWaveForHour(pack.id, bucket);
    const demandBoost = Math.min(0.28, Math.max(0, openings) * 0.008);
    const discountFactor = isFlash ? 0.8 : 1;
    const raw = pack.basePrice * (1 + wave + demandBoost) * discountFactor;
    const clamped = Math.max(pack.minPrice, Math.min(pack.maxPrice, raw));
    return Math.max(10, Math.round(clamped / 5) * 5);
  };

  const currentPrice = priceAtHour(hourBucket, recentOpenings, flashDiscount);
  const prevPrice = priceAtHour(hourBucket - 1, Math.max(0, recentOpenings - 2), false);
  const deltaPct = Math.round(((currentPrice - pack.basePrice) / pack.basePrice) * 100);
  const trend: "up" | "down" | "stable" =
    currentPrice > prevPrice + 5 ? "up" : currentPrice < prevPrice - 5 ? "down" : "stable";

  const history: number[] = [];
  for (let offset = 11; offset >= 0; offset--) {
    const b = hourBucket - offset;
    const f = PACK_DEFINITIONS[Math.floor(b / 4) % PACK_DEFINITIONS.length]?.id === pack.id;
    history.push(
      priceAtHour(b, offset === 0 ? recentOpenings : Math.floor(recentOpenings * 0.6), f),
    );
  }

  return {
    id: pack.id,
    currentPrice,
    basePrice: pack.basePrice,
    deltaPct,
    trend,
    flashDiscount,
    recentOpenings,
    history,
    definition: pack,
  };
}

export function computeAllPackQuotes(
  openingsByPack: Partial<Record<PackId, number>>,
  nowMs = Date.now(),
): DynamicPackQuote[] {
  return PACK_DEFINITIONS.map((pack) =>
    computeDynamicPackQuote(pack, openingsByPack[pack.id] ?? 0, nowMs),
  );
}

function cryptoRandomUnit(): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return (arr[0] ?? 0) / 4294967296;
}

function rollRarity(rates: PackDropRates): CardRarity {
  const roll = cryptoRandomUnit() * 100;
  if (roll < rates.legendary) return 4;
  if (roll < rates.legendary + rates.superRare) return 3;
  if (roll < rates.legendary + rates.superRare + rates.rare) return 2;
  return 1;
}

/**
 * Rolls a sealed booster pack using the exact Card Warriors rarity table.
 * Returns `cardsPerPack` official `CwCard`s sorted so the guaranteed/highest-rarity thrill hits last.
 */
export function rollBoosterPack(pack: PackDefinition): CwCard[] {
  const eligible = CARD_LIST.filter((card) => {
    if (card.type === "Support") return false;
    if (pack.spFocus && card.type !== "Special") return false;
    if (pack.setFilter && !pack.setFilter.includes(card.set)) return false;
    return true;
  });

  const byRarity = new Map<CardRarity, CwCard[]>([
    [1, []],
    [2, []],
    [3, []],
    [4, []],
  ]);
  for (const card of eligible) {
    byRarity.get(card.rarity)?.push(card);
  }

  const pickCard = (rarity: CardRarity): CwCard => {
    const pool = byRarity.get(rarity);
    if (pool && pool.length > 0) {
      return pool[Math.floor(cryptoRandomUnit() * pool.length)]!;
    }
    return eligible[Math.floor(cryptoRandomUnit() * eligible.length)] ?? CARD_LIST[0]!;
  };

  const pulled: CwCard[] = [];
  for (let slot = 0; slot < pack.cardsPerPack; slot++) {
    const isLast = slot === pack.cardsPerPack - 1;
    const rates =
      isLast && pack.guaranteedLastRates ? pack.guaranteedLastRates : pack.standardRates;
    const rarity = rollRarity(rates);
    pulled.push(pickCard(rarity));
  }

  return pulled;
}
