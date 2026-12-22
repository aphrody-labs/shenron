// SPDX-License-Identifier: Apache-2.0
import rawCards from "./cards-raw.json";
import type { AbilityType, CardIcon, CardRarity, CwCard } from "./types";

export const CARD_LIST: readonly CwCard[] = (rawCards as CwCard[]).map((c) => ({
  ...c,
  rarity: c.rarity as CardRarity,
  icon: (c.icon || "") as CardIcon,
  abilities: (c.abilities || []) as AbilityType[],
}));

export const CARD_BY_ID: ReadonlyMap<number, CwCard> = new Map(
  CARD_LIST.map((card) => [card.id, card]),
);

export const MAIN_DECK_SIZE = 25;
export const MAX_SP_DECK_SIZE = 5;
export const MAX_COPIES_PER_CARD = 3;

export const CARD_SETS = ["BS", "C1", "C2", "C3", "CB3"] as const;

export const CARD_SLEEVES = [
  "0000",
  "0001",
  "0002",
  "0003",
  "0004",
  "0005",
  "0006",
  "0007",
  "0008",
  "0009",
  "0010",
  "0015",
  "0020",
  "0025",
  "0028",
  "0030",
] as const;

export function getCard(cardId: number): CwCard | undefined {
  return CARD_BY_ID.get(cardId);
}

/** Proxied and immutably cached official card thumbnail art URL. */
export function cardThumbUrl(cardId: number): string {
  return `/api/card-warriors/art/cards/${cardId}_thumb.webp`;
}

/** Proxied and immutably cached official full-resolution card art URL. */
export function cardFullUrl(cardId: number): string {
  return `/api/card-warriors/art/cards/${cardId}.png`;
}

export function symbolIconUrl(icon: CardIcon): string | null {
  if (!icon) return null;
  return `/api/card-warriors/art/symbols/${icon.toLowerCase()}.png`;
}

export function sleeveUrl(sleeve: string): string {
  const safe = /^\d{4}$/.test(sleeve) ? sleeve : "0000";
  return `/api/card-warriors/art/sleeves/${safe}.png`;
}

export function rarityMeta(rarity: CardRarity): {
  code: string;
  stars: number;
  color: string;
  glow: string;
} {
  switch (rarity) {
    case 4:
      return { code: "L", stars: 4, color: "#f2d63a", glow: "rgba(242, 214, 58, 0.55)" };
    case 3:
      return { code: "SR", stars: 3, color: "#9ee8ff", glow: "rgba(158, 232, 255, 0.45)" };
    case 2:
      return { code: "R", stars: 2, color: "#e5a076", glow: "rgba(229, 160, 118, 0.35)" };
    default:
      return { code: "N", stars: 1, color: "#a6a3cf", glow: "rgba(166, 163, 207, 0.25)" };
  }
}

export function symbolMeta(icon: CardIcon): {
  kanji: string;
  color: string;
  bg: string;
} {
  switch (icon) {
    case "Blue":
      return { kanji: "気", color: "#38bdf8", bg: "rgba(14, 116, 144, 0.85)" };
    case "Purple":
      return { kanji: "体", color: "#c084fc", bg: "rgba(107, 33, 168, 0.85)" };
    case "Green":
      return { kanji: "技", color: "#4ade80", bg: "rgba(21, 128, 61, 0.85)" };
    case "Yellow":
      return { kanji: "超", color: "#facc15", bg: "rgba(161, 98, 7, 0.88)" };
    default:
      return { kanji: "無", color: "#94a3b8", bg: "rgba(51, 65, 85, 0.8)" };
  }
}

/**
 * Curated balanced starter deck built strictly from the official Base Set (`BS`) cards:
 * 25 Main Deck cards (balanced energy curve 1-6 + Events + Guard/Swift) + 5 SP cards.
 */
export function buildStarterGrant(): {
  mainCards: number[];
  spCards: number[];
  inventory: Map<number, number>;
} {
  const bsChars = CARD_LIST.filter((c) => c.set === "BS" && c.type === "Character").sort(
    (a, b) => a.cost - b.cost || a.id - b.id,
  );
  const bsEvents = CARD_LIST.filter((c) => c.set === "BS" && c.type === "Event").sort(
    (a, b) => a.cost - b.cost || a.id - b.id,
  );
  const bsSp = CARD_LIST.filter((c) => c.set === "BS" && c.type === "Special").sort(
    (a, b) => a.cost - b.cost || a.id - b.id,
  );

  const mainCards: number[] = [];
  for (const c of bsChars.slice(0, 19)) {
    mainCards.push(c.id);
  }
  for (const e of bsEvents.slice(0, 6)) {
    mainCards.push(e.id);
  }
  // Top up to 25 if needed
  let idx = 0;
  while (mainCards.length < MAIN_DECK_SIZE && bsChars.length > 0) {
    mainCards.push(bsChars[idx % bsChars.length]!.id);
    idx++;
  }

  const spCards = bsSp.slice(0, MAX_SP_DECK_SIZE).map((c) => c.id);
  const inventory = new Map<number, number>();
  for (const id of [...mainCards, ...spCards]) {
    inventory.set(id, (inventory.get(id) ?? 0) + 1);
  }
  // Also grant a few extra BS cards so players can immediately customize their deck
  for (const c of bsChars.slice(0, 8)) {
    inventory.set(c.id, Math.min(MAX_COPIES_PER_CARD, (inventory.get(c.id) ?? 0) + 1));
  }

  return { mainCards, spCards, inventory };
}

export interface DeckValidationResult {
  valid: boolean;
  errors: string[];
  mainCount: number;
  spCount: number;
  energyCurve: number[];
}

export function validateDeck(
  mainCards: number[],
  spCards: number[],
  ownedQuantities?: ReadonlyMap<number, number>,
): DeckValidationResult {
  const errors: string[] = [];
  const curve = [0, 0, 0, 0, 0, 0, 0, 0]; // 0,1,2,3,4,5,6,7+

  if (mainCards.length !== MAIN_DECK_SIZE) {
    errors.push(`main_size:${mainCards.length}/${MAIN_DECK_SIZE}`);
  }
  if (spCards.length > MAX_SP_DECK_SIZE) {
    errors.push(`sp_size:${spCards.length}/${MAX_SP_DECK_SIZE}`);
  }

  const totalCounts = new Map<number, number>();
  for (const id of mainCards) {
    const card = CARD_BY_ID.get(id);
    if (!card) {
      errors.push(`unknown_card:${id}`);
      continue;
    }
    if (card.type === "Special" || card.type === "Support") {
      errors.push(`invalid_main_type:${id}`);
    }
    const next = (totalCounts.get(id) ?? 0) + 1;
    totalCounts.set(id, next);
    if (next > MAX_COPIES_PER_CARD) {
      errors.push(`max_copies:${id}`);
    }
    const bucket = Math.max(0, Math.min(7, card.cost));
    curve[bucket] = (curve[bucket] ?? 0) + 1;
  }

  for (const id of spCards) {
    const card = CARD_BY_ID.get(id);
    if (!card) {
      errors.push(`unknown_card:${id}`);
      continue;
    }
    if (card.type !== "Special") {
      errors.push(`invalid_sp_type:${id}`);
    }
    const next = (totalCounts.get(id) ?? 0) + 1;
    totalCounts.set(id, next);
    if (next > MAX_COPIES_PER_CARD) {
      errors.push(`max_copies:${id}`);
    }
  }

  if (ownedQuantities) {
    for (const [cardId, needed] of totalCounts.entries()) {
      const owned = ownedQuantities.get(cardId) ?? 0;
      if (owned < needed) {
        errors.push(`not_owned:${cardId}:${owned}/${needed}`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    mainCount: mainCards.length,
    spCount: spCards.length,
    energyCurve: curve,
  };
}

/** Build themed AI decks from the official 508-card database. */
export function buildAiDeck(difficulty: "easy" | "normal" | "hard"): {
  name: string;
  mainCards: number[];
  spCards: number[];
  sleeve: string;
} {
  if (difficulty === "easy") {
    const starter = buildStarterGrant();
    return {
      name: "Krilin — Garde Terrestre",
      mainCards: starter.mainCards,
      spCards: starter.spCards,
      sleeve: "0001",
    };
  }

  const maxRarity = difficulty === "normal" ? 3 : 4;
  const preferredIcon: CardIcon = difficulty === "normal" ? "Purple" : "Yellow";
  const chars = CARD_LIST.filter(
    (c) =>
      c.type === "Character" &&
      c.rarity <= maxRarity &&
      (c.icon === preferredIcon || c.icon === "Blue" || c.abilities.includes("Guard")),
  ).sort((a, b) => {
    const scoreA = (a.icon === preferredIcon ? 2 : 0) + a.rarity;
    const scoreB = (b.icon === preferredIcon ? 2 : 0) + b.rarity;
    return scoreB - scoreA || a.cost - b.cost;
  });

  const events = CARD_LIST.filter((c) => c.type === "Event" && c.rarity <= maxRarity).sort(
    (a, b) => b.rarity - a.rarity || a.cost - b.cost,
  );

  const sps = CARD_LIST.filter((c) => c.type === "Special" && c.rarity <= maxRarity).sort(
    (a, b) => b.rarity - a.rarity || (b.attack ?? 0) - (a.attack ?? 0),
  );

  // Build balanced mana curve
  const mainCards: number[] = [];
  const count = new Map<number, number>();
  const tryPush = (id: number) => {
    if (mainCards.length >= MAIN_DECK_SIZE) return;
    const cur = count.get(id) ?? 0;
    if (cur >= 2) return;
    count.set(id, cur + 1);
    mainCards.push(id);
  };

  for (const costBucket of [1, 2, 3, 4, 5, 6, 7]) {
    const bucket = chars.filter((c) => c.cost === costBucket);
    const target = costBucket <= 3 ? 4 : costBucket <= 5 ? 3 : 2;
    for (const c of bucket.slice(0, target)) {
      tryPush(c.id);
    }
  }
  for (const e of events.slice(0, 6)) {
    tryPush(e.id);
  }
  for (const c of chars) {
    if (mainCards.length >= MAIN_DECK_SIZE) break;
    tryPush(c.id);
  }

  const spCards = sps.slice(0, MAX_SP_DECK_SIZE).map((c) => c.id);
  return {
    name: difficulty === "normal" ? "Vegeta — Fierté Saiyan" : "Freezer — Empereur Galactique",
    mainCards: mainCards.slice(0, MAIN_DECK_SIZE),
    spCards,
    sleeve: difficulty === "normal" ? "0004" : "0008",
  };
}
