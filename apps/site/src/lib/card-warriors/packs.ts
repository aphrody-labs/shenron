// SPDX-License-Identifier: Apache-2.0
import { CARD_LIST } from "./catalog";
import type {
  CardRarity,
  CwCard,
  DynamicPackQuote,
  MarketCandle,
  PackDefinition,
  PackDropRates,
  PackId,
  PackSize,
  SeasonInfo,
  ZeniMarketIndex,
} from "./types";

const WEEK_MS = 7 * 24 * 3_600_000;
// Monday 2026-12-21 00:00:00 UTC launch epoch anchor so Season 1 starts at launch week
const SEASON_ANCHOR_MS = Date.UTC(2026, 11, 21, 0, 0, 0);

const SEASON_THEMES: readonly SeasonInfo["themeKey"][] = ["saiyan", "namek", "cell", "buu"];

/**
 * Official Dragon Ball Card Warriors booster pack lineup:
 * - All prices scaled x100 for the server Zeni economy (12,000 Z - 65,000 Z).
 * - Authentic DBZ: Kakarot Card Warriors rarity drop rates.
 * - Three official featured card IDs per pack for illustrated 3D foil pack thumbnails.
 * - Weekly seasonal rotation (`seasonSlots`) creating rotating booster scarcity & vaulted cards.
 */
export const PACK_DEFINITIONS: readonly PackDefinition[] = [
  {
    id: "standard",
    code: "CW-STD",
    setFilter: null,
    cardsPerPack: 5,
    basePrice: 12_000,
    minPrice: 8_000,
    maxPrice: 18_500,
    standardRates: { normal: 70, rare: 25, superRare: 4, legendary: 1 },
    guaranteedLastRates: null,
    accentColor: "#38bdf8",
    badgeKey: "packBadgeStandard",
    coverCardIds: [1003, 1017, 1033],
    seasonSlots: null,
  },
  {
    id: "rare",
    code: "CW-RARE",
    setFilter: null,
    cardsPerPack: 5,
    basePrice: 28_000,
    minPrice: 20_000,
    maxPrice: 41_000,
    standardRates: { normal: 70, rare: 25, superRare: 4, legendary: 1 },
    guaranteedLastRates: { normal: 0, rare: 85, superRare: 12, legendary: 3 },
    accentColor: "#e5a076",
    badgeKey: "packBadgeRare",
    coverCardIds: [1010, 1057, 1074],
    seasonSlots: null,
  },
  {
    id: "premium",
    code: "CW-PREM",
    setFilter: null,
    cardsPerPack: 5,
    basePrice: 52_000,
    minPrice: 38_000,
    maxPrice: 76_000,
    standardRates: { normal: 66, rare: 25, superRare: 7, legendary: 2 },
    guaranteedLastRates: { normal: 0, rare: 75, superRare: 20, legendary: 5 },
    accentColor: "#facc15",
    badgeKey: "packBadgePremium",
    coverCardIds: [1127, 1132, 3046],
    seasonSlots: null,
  },
  {
    id: "set_c1",
    code: "CW-C1",
    setFilter: ["BS", "C1"],
    cardsPerPack: 5,
    basePrice: 24_000,
    minPrice: 17_000,
    maxPrice: 35_000,
    standardRates: { normal: 69, rare: 25, superRare: 4.8, legendary: 1.2 },
    guaranteedLastRates: { normal: 0, rare: 84, superRare: 13, legendary: 3 },
    accentColor: "#fb923c",
    badgeKey: "packBadgeC1",
    coverCardIds: [1003, 1057, 1017],
    seasonSlots: [0, 1],
  },
  {
    id: "set_c2",
    code: "CW-C2",
    setFilter: ["C2"],
    cardsPerPack: 5,
    basePrice: 31_000,
    minPrice: 22_000,
    maxPrice: 46_000,
    standardRates: { normal: 68, rare: 25, superRare: 5.5, legendary: 1.5 },
    guaranteedLastRates: { normal: 0, rare: 82, superRare: 14, legendary: 4 },
    accentColor: "#a855f7",
    badgeKey: "packBadgeC2",
    coverCardIds: [2034, 2030, 2027],
    seasonSlots: [1, 2],
  },
  {
    id: "set_c3",
    code: "CW-C3",
    setFilter: ["C3", "CB3"],
    cardsPerPack: 5,
    basePrice: 36_000,
    minPrice: 25_500,
    maxPrice: 52_000,
    standardRates: { normal: 67, rare: 25, superRare: 6, legendary: 2 },
    guaranteedLastRates: { normal: 0, rare: 79, superRare: 16, legendary: 5 },
    accentColor: "#22c55e",
    badgeKey: "packBadgeC3",
    coverCardIds: [3046, 3041, 3037],
    seasonSlots: [2, 3],
  },
  {
    id: "sp_legends",
    code: "CW-SP",
    setFilter: null,
    spFocus: true,
    cardsPerPack: 5,
    basePrice: 65_000,
    minPrice: 48_000,
    maxPrice: 92_000,
    standardRates: { normal: 40, rare: 42, superRare: 14, legendary: 4 },
    guaranteedLastRates: { normal: 0, rare: 68, superRare: 24, legendary: 8 },
    accentColor: "#f43f5e",
    badgeKey: "packBadgeSp",
    coverCardIds: [1162, 1157, 1203],
    seasonSlots: [0, 3],
  },
  {
    id: "saiyan_blood",
    code: "CW-SYN",
    setFilter: null,
    themeFilter: "saiyan",
    cardsPerPack: 5,
    basePrice: 44_000,
    minPrice: 31_000,
    maxPrice: 64_000,
    standardRates: { normal: 54, rare: 32, superRare: 11, legendary: 3 },
    guaranteedLastRates: { normal: 0, rare: 68, superRare: 24, legendary: 8 },
    accentColor: "#f59e0b",
    badgeKey: "packBadgeSaiyan",
    coverCardIds: [1003, 1017, 1132],
    seasonSlots: null,
  },
  {
    id: "villains_chaos",
    code: "CW-EVL",
    setFilter: null,
    themeFilter: "villains",
    cardsPerPack: 5,
    basePrice: 44_000,
    minPrice: 31_000,
    maxPrice: 64_000,
    standardRates: { normal: 54, rare: 32, superRare: 11, legendary: 3 },
    guaranteedLastRates: { normal: 0, rare: 68, superRare: 24, legendary: 8 },
    accentColor: "#c026d3",
    badgeKey: "packBadgeVillains",
    coverCardIds: [1057, 2034, 1074],
    seasonSlots: null,
  },
  {
    id: "event_tactics",
    code: "CW-EVT",
    setFilter: null,
    themeFilter: "events",
    cardsPerPack: 5,
    basePrice: 26_000,
    minPrice: 18_000,
    maxPrice: 38_000,
    standardRates: { normal: 60, rare: 29, superRare: 8.5, legendary: 2.5 },
    guaranteedLastRates: { normal: 0, rare: 76, superRare: 19, legendary: 5 },
    accentColor: "#06b6d4",
    badgeKey: "packBadgeEvents",
    coverCardIds: [1106, 1111, 2090],
    seasonSlots: null,
  },
  {
    id: "god_pack",
    code: "CW-GOD",
    setFilter: null,
    themeFilter: "god_pack",
    cardsPerPack: 5,
    basePrice: 165_000,
    minPrice: 125_000,
    maxPrice: 230_000,
    standardRates: { normal: 0, rare: 0, superRare: 75, legendary: 25 },
    guaranteedLastRates: { normal: 0, rare: 0, superRare: 55, legendary: 45 },
    accentColor: "#38bdf8",
    badgeKey: "packBadgeGod",
    coverCardIds: [3046, 1127, 2034],
    seasonSlots: [0, 2],
  },
  {
    id: "namek_fury",
    code: "CW-NMK",
    setFilter: null,
    themeFilter: "namek",
    cardsPerPack: 5,
    basePrice: 39_000,
    minPrice: 28_000,
    maxPrice: 56_000,
    standardRates: { normal: 56, rare: 31, superRare: 10, legendary: 3 },
    guaranteedLastRates: { normal: 0, rare: 70, superRare: 23, legendary: 7 },
    accentColor: "#10b981",
    badgeKey: "packBadgeNamek",
    coverCardIds: [1057, 2027, 1035],
    seasonSlots: [1],
  },
  {
    id: "fusion_potara",
    code: "CW-FUS",
    setFilter: null,
    themeFilter: "fusion",
    cardsPerPack: 5,
    basePrice: 58_000,
    minPrice: 42_000,
    maxPrice: 82_000,
    standardRates: { normal: 46, rare: 36, superRare: 14, legendary: 4 },
    guaranteedLastRates: { normal: 0, rare: 62, superRare: 28, legendary: 10 },
    accentColor: "#eab308",
    badgeKey: "packBadgeFusion",
    coverCardIds: [1127, 3046, 1074],
    seasonSlots: [3],
  },
  {
    id: "android_cell",
    code: "CW-CEL",
    setFilter: null,
    themeFilter: "androids",
    cardsPerPack: 5,
    basePrice: 41_000,
    minPrice: 29_000,
    maxPrice: 59_000,
    standardRates: { normal: 55, rare: 31, superRare: 11, legendary: 3 },
    guaranteedLastRates: { normal: 0, rare: 68, superRare: 24, legendary: 8 },
    accentColor: "#84cc16",
    badgeKey: "packBadgeCell",
    coverCardIds: [2034, 2030, 1010],
    seasonSlots: [2],
  },
];

export const MAX_ACTIVE_PACKS_PER_SEASON = 6;

export const PACK_BY_ID: ReadonlyMap<PackId, PackDefinition> = new Map(
  PACK_DEFINITIONS.map((p) => [p.id, p]),
);

export function getPackDefinition(packId: string): PackDefinition | undefined {
  return PACK_BY_ID.get(packId as PackId);
}

const PACK_ORIGINALS = new Map(
  PACK_DEFINITIONS.map((p) => [
    p.id,
    {
      basePrice: p.basePrice,
      minPrice: p.minPrice,
      maxPrice: p.maxPrice,
      standardRates: { ...p.standardRates },
      guaranteedLastRates: p.guaranteedLastRates ? { ...p.guaranteedLastRates } : null,
    },
  ]),
);

/**
 * Applies admin-tunable booster prices (global % and per-pack %) and drop rates in place.
 * Always recomputed from the original lineup so removing an override restores the defaults.
 */
let seasonPackOverride: PackId[] | null = null;

export function setSeasonPackIdsOverride(ids: string[] | null | undefined): void {
  if (!Array.isArray(ids) || ids.length === 0) {
    seasonPackOverride = null;
    return;
  }
  const valid = ids
    .filter((x): x is PackId => PACK_BY_ID.has(x as PackId))
    .slice(0, MAX_ACTIVE_PACKS_PER_SEASON);
  seasonPackOverride = valid.length > 0 ? valid : null;
}

export function applyPackSettings(
  globalPricePercent: number,
  overrides: Partial<
    Record<
      PackId,
      {
        pricePercent?: number;
        standardRates?: PackDropRates;
        guaranteedLastRates?: PackDropRates | null;
      }
    >
  >,
): void {
  const round100 = (n: number) => Math.max(500, Math.round(n / 100) * 100);
  for (const pack of PACK_DEFINITIONS) {
    const orig = PACK_ORIGINALS.get(pack.id);
    if (!orig) continue;
    const ov = overrides[pack.id];
    const factor = (globalPricePercent / 100) * ((ov?.pricePercent ?? 100) / 100);
    pack.basePrice = round100(orig.basePrice * factor);
    pack.minPrice = round100(orig.minPrice * factor);
    pack.maxPrice = round100(orig.maxPrice * factor);
    pack.standardRates = ov?.standardRates ? { ...ov.standardRates } : { ...orig.standardRates };
    pack.guaranteedLastRates =
      ov && "guaranteedLastRates" in ov
        ? ov.guaranteedLastRates
          ? { ...ov.guaranteedLastRates }
          : null
        : orig.guaranteedLastRates
          ? { ...orig.guaranteedLastRates }
          : null;
  }
}

/**
 * Strictly 6 rotating booster packs available per weekly season (out of 14 total types):
 * guarantees meaningful seasonal scarcity and drives marketplace + auction trading!
 */
const SEASON_PACK_SLATES: Record<0 | 1 | 2 | 3, readonly PackId[]> = {
  0: ["standard", "premium", "set_c1", "sp_legends", "saiyan_blood", "god_pack"],
  1: ["standard", "rare", "set_c2", "villains_chaos", "namek_fury", "event_tactics"],
  2: ["standard", "premium", "set_c3", "android_cell", "saiyan_blood", "god_pack"],
  3: ["standard", "rare", "sp_legends", "fusion_potara", "villains_chaos", "event_tactics"],
};

/**
 * Weekly seasonal rotation: every Monday UTC switches to the next season,
 * exposing strictly at most 6 active boosters and vaulting 25% of high-rarity cards.
 */
export function getCurrentSeasonInfo(nowMs = Date.now()): SeasonInfo {
  const weeksElapsed = Math.max(0, Math.floor((nowMs - SEASON_ANCHOR_MS) / WEEK_MS));
  const seasonNumber = weeksElapsed + 1;
  const cycleIndex = (weeksElapsed % 4) as 0 | 1 | 2 | 3;
  const startsMs = SEASON_ANCHOR_MS + weeksElapsed * WEEK_MS;
  const endsMs = startsMs + WEEK_MS;

  const availablePackIds = seasonPackOverride
    ? [...seasonPackOverride]
    : [...SEASON_PACK_SLATES[cycleIndex]].slice(0, MAX_ACTIVE_PACKS_PER_SEASON);

  // Vault 1 in 4 high-rarity (SR/L) cards each week deterministically so cards become seasonally rare
  const vaultedCardIds: number[] = [];
  const featuredCardIds: number[] = [];
  for (const card of CARD_LIST) {
    if (card.rarity >= 3) {
      const slot = card.id % 4;
      if (slot === (cycleIndex + 2) % 4) {
        vaultedCardIds.push(card.id);
      } else if (slot === cycleIndex && featuredCardIds.length < 16) {
        featuredCardIds.push(card.id);
      }
    }
  }

  return {
    seasonNumber,
    cycleIndex,
    themeKey: SEASON_THEMES[cycleIndex]!,
    startsAt: new Date(startsMs).toISOString(),
    endsAt: new Date(endsMs).toISOString(),
    availablePackIds,
    vaultedCardIds,
    featuredCardIds,
  };
}

const SAIYAN_RE =
  /\b(goku|vegeta|gohan|goten|trunks|gotenks|vegito|bardock|raditz|nappa|saiyan|broly)\b/i;
const VILLAIN_RE =
  /\b(frieza|cell|buu|android|ginyu|recoome|burter|jeice|guldo|dodoria|zarbon|raditz|nappa|babidi|dabura|spopovich|yakon|pui|saibaman|villain|evil)\b/i;
const NAMEK_RE =
  /\b(frieza|ginyu|recoome|burter|jeice|guldo|dodoria|zarbon|piccolo|nail|dende|krillin|gohan|vegeta|namek)\b/i;
const FUSION_RE =
  /\b(vegito|gotenks|gogeta|potara|fusion|buu|goku|vegeta|goten|trunks|supreme kai|kibito)\b/i;
const ANDROID_RE = /\b(cell|android|16|17|18|19|20|gero|gohan|trunks|vegeta|piccolo|krillin)\b/i;

/** Exact pool of cards obtainable from a booster in the current weekly season. */
export function getPackEligiblePool(pack: PackDefinition, season: SeasonInfo): CwCard[] {
  const vaultedSet = new Set(season.vaultedCardIds);
  const filtered = CARD_LIST.filter((card) => {
    if (card.type === "Support") return false;
    if (pack.spFocus && card.type !== "Special") return false;
    if (pack.setFilter && !pack.setFilter.includes(card.set)) return false;
    if (pack.themeFilter === "events" && card.type !== "Event") return false;
    if (pack.themeFilter === "god_pack" && card.rarity < 3) return false;
    const hay = `${card.name} ${card.subName} ${card.groups.join(" ")}`;
    if (pack.themeFilter === "saiyan" && !SAIYAN_RE.test(hay)) return false;
    if (pack.themeFilter === "villains" && !VILLAIN_RE.test(hay)) return false;
    if (pack.themeFilter === "namek" && !NAMEK_RE.test(hay)) return false;
    if (pack.themeFilter === "fusion" && !FUSION_RE.test(hay)) return false;
    if (pack.themeFilter === "androids" && !ANDROID_RE.test(hay)) return false;
    if (vaultedSet.has(card.id) && pack.themeFilter !== "god_pack") return false;
    return true;
  });
  return filtered.length > 0 ? filtered : CARD_LIST.filter((c) => c.type !== "Support");
}

/** Deterministic Bitcoin-like volatility wave per pack and 1-hour bucket. */
function marketWaveForHour(packId: PackId, hourBucket: number): number {
  let seed = hourBucket * 2654435761;
  for (let i = 0; i < packId.length; i++) {
    seed = Math.imul(seed ^ packId.charCodeAt(i), 1597334677);
  }
  const u1 = ((seed >>> 0) % 10000) / 10000;
  const seed2 = Math.imul(seed ^ 0x9e3779b9, 2246822519);
  const u2 = ((seed2 >>> 0) % 10000) / 10000;
  const macroTrend = Math.sin((hourBucket + packId.length * 4.1) * 0.28) * 0.16;
  const midCycle = Math.cos((hourBucket - packId.length * 2.3) * 0.65) * 0.08;
  const microShock = (u1 - 0.5) * 0.18 + (u2 - 0.5) * 0.08;
  return macroTrend + midCycle + microShock;
}

export function computeSizePrices(pack5Price: number): Record<PackSize, number> {
  const round100 = (n: number) => Math.max(500, Math.round(n / 100) * 100);
  return {
    1: round100(pack5Price * 0.24),
    5: round100(pack5Price),
    10: round100(pack5Price * 1.85),
  };
}

/**
 * Computes live dynamic booster price in Zeni (x100 scale) + 24 Bitcoin-style OHLC candles.
 */
export function computeDynamicPackQuote(
  pack: PackDefinition,
  recentOpenings: number,
  nowMs = Date.now(),
  season = getCurrentSeasonInfo(nowMs),
): DynamicPackQuote {
  const hourBucket = Math.floor(nowMs / 3_600_000);
  const availableList = PACK_DEFINITIONS.filter((p) => season.availablePackIds.includes(p.id));
  const flashIndex =
    availableList.length > 0 ? Math.floor(nowMs / (4 * 3_600_000)) % availableList.length : 0;
  const flashDiscount = availableList[flashIndex]?.id === pack.id;

  const priceAtHour = (bucket: number, openings: number, isFlash: boolean): number => {
    const wave = marketWaveForHour(pack.id, bucket);
    const demandBoost = Math.min(0.28, Math.max(0, openings) * 0.01);
    const discountFactor = isFlash ? 0.8 : 1;
    const raw = pack.basePrice * (1 + wave + demandBoost) * discountFactor;
    const clamped = Math.max(pack.minPrice, Math.min(pack.maxPrice, raw));
    return Math.max(500, Math.round(clamped / 100) * 100);
  };

  const currentPrice = priceAtHour(hourBucket, recentOpenings, flashDiscount);
  const prevPrice = priceAtHour(hourBucket - 1, Math.max(0, recentOpenings - 2), false);
  const deltaPct = Math.round(((currentPrice - pack.basePrice) / pack.basePrice) * 100);
  const trend: "up" | "down" | "stable" =
    currentPrice > prevPrice + 200 ? "up" : currentPrice < prevPrice - 200 ? "down" : "stable";

  const candles: MarketCandle[] = [];
  const history: number[] = [];
  for (let offset = 35; offset >= 0; offset--) {
    const b = hourBucket - offset;
    const f =
      availableList.length > 0 &&
      availableList[Math.floor(b / 4) % availableList.length]?.id === pack.id;
    const close = priceAtHour(
      b,
      offset === 0 ? recentOpenings : Math.floor(recentOpenings * 0.6),
      f,
    );
    const open = priceAtHour(b - 1, Math.floor(recentOpenings * 0.55), false);
    const spread = Math.max(
      300,
      Math.round(Math.abs(close - open) * 0.45 + pack.basePrice * 0.025),
    );
    const high = Math.min(pack.maxPrice, Math.max(open, close) + spread);
    const low = Math.max(pack.minPrice, Math.min(open, close) - spread);
    const ts = b * 3_600_000;
    const dt = new Date(ts);
    const label = `${String(dt.getUTCHours()).padStart(2, "0")}h`;
    const volume = Math.max(
      4,
      Math.round(12 + Math.abs(marketWaveForHour(pack.id, b)) * 60 + recentOpenings),
    );
    candles.push({ ts, label, open, high, low, close, volume });
    if (offset < 12) history.push(close);
  }

  const pool = getPackEligiblePool(pack, season);

  return {
    id: pack.id,
    currentPrice,
    basePrice: pack.basePrice,
    sizePrices: computeSizePrices(currentPrice),
    deltaPct,
    trend,
    flashDiscount,
    availableThisSeason: season.availablePackIds.includes(pack.id),
    poolCount: pool.length,
    recentOpenings,
    history,
    candles,
    definition: pack,
  };
}

export function computeAllPackQuotes(
  openingsByPack: Partial<Record<PackId, number>>,
  nowMs = Date.now(),
): DynamicPackQuote[] {
  const season = getCurrentSeasonInfo(nowMs);
  return PACK_DEFINITIONS.map((pack) =>
    computeDynamicPackQuote(pack, openingsByPack[pack.id] ?? 0, nowMs, season),
  );
}

/** Global Zeni Booster Market Index (Bitcoin-style composite price index of active seasonal packs). */
export function computeZeniMarketIndex(quotes: DynamicPackQuote[]): ZeniMarketIndex {
  const active = quotes.filter((q) => q.availableThisSeason);
  const src = active.length > 0 ? active : quotes;
  const candles: MarketCandle[] = [];
  const count = src[0]?.candles.length ?? 0;

  for (let i = 0; i < count; i++) {
    let open = 0;
    let high = 0;
    let low = 0;
    let close = 0;
    let volume = 0;
    for (const q of src) {
      const c = q.candles[i];
      if (!c) continue;
      open += c.open;
      high += c.high;
      low += c.low;
      close += c.close;
      volume += c.volume;
    }
    const n = Math.max(1, src.length);
    const ref = src[0]!.candles[i]!;
    candles.push({
      ts: ref.ts,
      label: ref.label,
      open: Math.round(open / n),
      high: Math.round(high / n),
      low: Math.round(low / n),
      close: Math.round(close / n),
      volume,
    });
  }

  const first = candles[0]?.open ?? 25_000;
  const last = candles[candles.length - 1]?.close ?? first;
  const high24h = candles.reduce((m, c) => Math.max(m, c.high), last);
  const low24h = candles.reduce((m, c) => Math.min(m, c.low), last);
  const volume24h = candles.reduce((s, c) => s + c.volume, 0);
  const change24hPct = Number((((last - first) / Math.max(1, first)) * 100).toFixed(2));

  return {
    currentIndex: last,
    change24hPct,
    high24h,
    low24h,
    volume24h,
    candles,
  };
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
 * Rolls 1, 5, or 10 cards from the active weekly seasonal pool using authentic Card Warriors drop rates.
 * - Pack of 1: single pull with standard pack rates.
 * - Pack of 5: 4 standard + 5th slot uses `guaranteedLastRates` when defined.
 * - Pack of 10: 8 standard + 9th guaranteed Rare+ + 10th boosted Super Rare / Legendary thriller slot!
 */
export function getWeeklyFocusCardIds(season = getCurrentSeasonInfo()): number[] {
  const highPool = CARD_LIST.filter((c) => c.rarity >= 4 && c.type !== "Support");
  if (highPool.length === 0) return [];
  const base = (season.seasonNumber * 7) % highPool.length;
  return [
    highPool[base % highPool.length]!.id,
    highPool[(base + 5) % highPool.length]!.id,
    highPool[(base + 11) % highPool.length]!.id,
  ];
}

export function rollBoosterPack(
  pack: PackDefinition,
  size: PackSize = 5,
  season = getCurrentSeasonInfo(),
  pity?: { legCounter?: number; supCounter?: number },
): CwCard[] {
  const eligible = getPackEligiblePool(pack, season);
  const focusSet = new Set(getWeeklyFocusCardIds(season));
  const byRarity = new Map<CardRarity, CwCard[]>([
    [1, []],
    [2, []],
    [3, []],
    [4, []],
    [5, []],
  ]);
  for (const card of eligible) {
    const list = byRarity.get(card.rarity);
    if (!list) continue;
    list.push(card);
    if (focusSet.has(card.id)) list.push(card);
  }

  const pickCard = (rarity: CardRarity): CwCard => {
    const pool = byRarity.get(rarity);
    if (pool && pool.length > 0) {
      return pool[Math.floor(cryptoRandomUnit() * pool.length)]!;
    }
    return eligible[Math.floor(cryptoRandomUnit() * eligible.length)] ?? CARD_LIST[0]!;
  };

  const megaSlotRates: PackDropRates = pack.guaranteedLastRates
    ? {
        normal: 0,
        rare: Math.max(40, pack.guaranteedLastRates.rare - 15),
        superRare: Math.min(45, pack.guaranteedLastRates.superRare + 11),
        legendary: Math.min(20, pack.guaranteedLastRates.legendary + 4),
      }
    : { normal: 0, rare: 78, superRare: 17, legendary: 5 };

  const pulled: CwCard[] = [];
  for (let slot = 0; slot < size; slot++) {
    let rates = pack.standardRates;
    if (size === 5 && slot === 4 && pack.guaranteedLastRates) {
      rates = pack.guaranteedLastRates;
    } else if (size === 10 && slot === 8 && pack.guaranteedLastRates) {
      rates = pack.guaranteedLastRates;
    } else if (size === 10 && slot === 9) {
      rates = megaSlotRates;
    }
    pulled.push(pickCard(rollRarity(rates)));
  }

  // Enforce server-side Pity Guarantee (4★+ every 10 packs, 5★ Suprêmatique every 30 packs)
  const hasSup = pulled.some((c) => c.rarity >= 5);
  const hasLeg = pulled.some((c) => c.rarity >= 4);
  if ((pity?.supCounter ?? 0) >= 29 && !hasSup && pulled.length > 0) {
    const supPool = byRarity.get(5);
    const legPool = byRarity.get(4);
    if (supPool && supPool.length > 0) {
      pulled[pulled.length - 1] = supPool[Math.floor(cryptoRandomUnit() * supPool.length)]!;
    } else if (legPool && legPool.length > 0) {
      pulled[pulled.length - 1] = legPool[Math.floor(cryptoRandomUnit() * legPool.length)]!;
    }
  } else if ((pity?.legCounter ?? 0) >= 9 && !hasLeg && pulled.length > 0) {
    const legPool = byRarity.get(4);
    if (legPool && legPool.length > 0) {
      pulled[pulled.length - 1] = legPool[Math.floor(cryptoRandomUnit() * legPool.length)]!;
    }
  }

  return pulled;
}
