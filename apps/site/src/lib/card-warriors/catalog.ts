// SPDX-License-Identifier: Apache-2.0
import rawCards from "./cards-raw.json";
import type { AbilityType, CardIcon, CardOverrideRecord, CardRarity, CwCard } from "./types";

export const OFFICIAL_CARD_LIST: readonly CwCard[] = (rawCards as CwCard[]).map((c) => ({
  ...c,
  rarity: c.rarity as CardRarity,
  icon: (c.icon || "") as CardIcon,
  abilities: (c.abilities || []) as AbilityType[],
}));

export const CARD_LIST: readonly CwCard[] = OFFICIAL_CARD_LIST;

const CARD_BY_ID_MUTABLE = new Map<number, CwCard>(
  OFFICIAL_CARD_LIST.map((card) => [card.id, card]),
);

export const CARD_BY_ID: ReadonlyMap<number, CwCard> = CARD_BY_ID_MUTABLE;

/** Pristine snapshot of every official card so admin overrides can always be reverted. */
const OFFICIAL_ORIGINALS = new Map<number, CwCard>(
  OFFICIAL_CARD_LIST.map((card) => [card.id, structuredClone(card)]),
);
const overriddenOfficialIds = new Set<number>();

/**
 * Applies admin overrides to the official cards IN PLACE (CARD_LIST / CARD_BY_ID share the same
 * objects, so boosters, decks, the engine and every view see the edit). Reverts any override that
 * is no longer present, so deleting an override restores the original card.
 */
export function applyCardOverrides(records: readonly CardOverrideRecord[]): void {
  for (const id of overriddenOfficialIds) {
    const live = CARD_BY_ID_MUTABLE.get(id);
    const orig = OFFICIAL_ORIGINALS.get(id);
    if (!live || !orig) continue;
    Object.assign(live, structuredClone(orig));
    delete live.isOverridden;
    delete live.overrideArtUrl;
  }
  overriddenOfficialIds.clear();

  for (const rec of records) {
    if (rec.cardId >= 90_000 || !OFFICIAL_ORIGINALS.has(rec.cardId)) continue;
    const card = CARD_BY_ID_MUTABLE.get(rec.cardId);
    if (!card) continue;
    const p = rec.patch;
    if (p.name !== undefined) card.name = p.name;
    if (p.subName !== undefined) card.subName = p.subName;
    if (p.groups !== undefined) card.groups = [...p.groups];
    if (p.rarity !== undefined) card.rarity = p.rarity;
    if (p.cost !== undefined) card.cost = p.cost;
    if (p.type !== undefined) card.type = p.type;
    if (p.icon !== undefined) card.icon = p.icon;
    if (p.attack !== undefined) card.attack = p.attack;
    if (p.hp !== undefined) card.hp = p.hp;
    if (p.abilities !== undefined) card.abilities = [...p.abilities];
    if (p.effects !== undefined) card.effects = structuredClone(p.effects);
    if (p.customNote !== undefined) card.customNote = p.customNote;
    card.isOverridden = true;
    card.overrideArtUrl = rec.hasArt
      ? `/api/card-warriors/override-art/${rec.cardId}?v=${Date.parse(rec.updatedAt) || 0}`
      : null;
    overriddenOfficialIds.add(rec.cardId);
  }
}

interface CardNumberSlot {
  set: string;
  index: number;
  total: number;
}

function buildNumberMap(cards: readonly CwCard[]): Map<number, CardNumberSlot> {
  const bySet = new Map<string, CwCard[]>();
  for (const c of cards) {
    const list = bySet.get(c.set) ?? [];
    list.push(c);
    bySet.set(c.set, list);
  }
  const out = new Map<number, CardNumberSlot>();
  for (const [set, list] of bySet) {
    const sorted = list.toSorted((a, b) => a.id - b.id);
    sorted.forEach((c, i) => out.set(c.id, { set, index: i + 1, total: sorted.length }));
  }
  return out;
}

const OFFICIAL_NUMBERS = buildNumberMap(OFFICIAL_CARD_LIST);
let customNumbers = new Map<number, CardNumberSlot>();

const pad3 = (n: number): string => String(n).padStart(3, "0");

/** Collector number of a card inside its set, e.g. `BS 003/120` (every card is numbered). */
export function cardNumberInfo(card: CwCard): {
  set: string;
  index: number;
  total: number;
  label: string;
} {
  const slot = OFFICIAL_NUMBERS.get(card.id) ?? customNumbers.get(card.id);
  if (!slot) {
    return { set: card.set, index: 0, total: 0, label: `${card.set} #${card.id}` };
  }
  return {
    set: slot.set,
    index: slot.index,
    total: slot.total,
    label: `${slot.set} ${pad3(slot.index)}/${pad3(slot.total)}`,
  };
}

let customCardsRegistry: CwCard[] = [];

/**
 * Registers admin-created custom/exclusive cards into the live runtime catalog
 * so `CARD_BY_ID`, `cardThumbUrl`, `cardFullUrl`, Deck validation, and Battle Engine
 * seamlessly support them without mutating the static 508-card official list.
 */
export function registerCustomCards(cards: readonly CwCard[]): void {
  // Remove stale custom entries first
  for (const prev of customCardsRegistry) {
    if (prev.id >= 90_000) CARD_BY_ID_MUTABLE.delete(prev.id);
  }
  customCardsRegistry = [...cards];
  customNumbers = buildNumberMap(customCardsRegistry);
  for (const card of customCardsRegistry) {
    CARD_BY_ID_MUTABLE.set(card.id, card);
  }
}

/** Returns all official 508 cards plus currently registered custom/exclusive cards. */
export function getAllCatalogCards(): CwCard[] {
  return customCardsRegistry.length > 0
    ? [...OFFICIAL_CARD_LIST, ...customCardsRegistry]
    : [...OFFICIAL_CARD_LIST];
}

/** True when a deck contains at least one card marked as exclusive (off standard gameplay). */
export function deckHasExclusiveCards(mainCards: number[], spCards: number[]): boolean {
  for (const id of [...mainCards, ...spCards]) {
    const c = CARD_BY_ID.get(id);
    if (c?.isExclusive) return true;
  }
  return false;
}

export const MAIN_DECK_SIZE = 25;
export const MAX_SP_DECK_SIZE = 5;
export const MAX_COPIES_PER_CARD = 3;

export const CARD_SETS = ["BS", "C1", "C2", "C3", "CB3", "EX"] as const;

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

/** Proxied and immutably cached official card thumbnail art URL (or custom uploaded art). */
export function cardThumbUrl(cardId: number): string {
  const custom = CARD_BY_ID.get(cardId);
  if (custom?.isCustom) {
    return custom.imageUrl || `/api/card-warriors/custom-art/${cardId}`;
  }
  if (custom?.overrideArtUrl) return custom.overrideArtUrl;
  return `/api/card-warriors/art/cards/${cardId}_thumb.webp`;
}

/** Proxied and immutably cached official full-resolution card art URL (or custom uploaded art). */
export function cardFullUrl(cardId: number): string {
  const custom = CARD_BY_ID.get(cardId);
  if (custom?.isCustom) {
    return custom.imageUrl || `/api/card-warriors/custom-art/${cardId}`;
  }
  if (custom?.overrideArtUrl) return custom.overrideArtUrl;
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
    case 5:
      return { code: "SUP", stars: 5, color: "#ff4ecd", glow: "rgba(255, 78, 205, 0.72)" };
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

/** Counts how many valid main-deck card copies a member owns (counting max 3 per card ID). */
export function countPlayableMainCopies(ownedQuantities: ReadonlyMap<number, number>): number {
  let total = 0;
  for (const [cardId, qty] of ownedQuantities.entries()) {
    if (qty <= 0) continue;
    const card = CARD_BY_ID.get(cardId);
    if (!card || card.type === "Special" || card.type === "Support") continue;
    total += Math.min(MAX_COPIES_PER_CARD, qty);
  }
  return total;
}

export type DeckArchetype = "balanced" | "aggro" | "guard" | "sp_synergy";

export interface DeckSynergyReport {
  characters: number;
  events: number;
  guards: number;
  swifts: number;
  piercers: number;
  regens: number;
  symbols: Record<"Blue" | "Purple" | "Green" | "Yellow", number>;
  spReadyCount: number;
  avgCost: number;
}

export function analyzeDeckSynergy(mainCards: number[], spCards: number[]): DeckSynergyReport {
  const symbols: Record<"Blue" | "Purple" | "Green" | "Yellow", number> = {
    Blue: 0,
    Purple: 0,
    Green: 0,
    Yellow: 0,
  };
  let characters = 0;
  let events = 0;
  let guards = 0;
  let swifts = 0;
  let piercers = 0;
  let regens = 0;
  let costSum = 0;

  for (const cid of mainCards) {
    const c = CARD_BY_ID.get(cid);
    if (!c) continue;
    costSum += c.cost;
    if (c.type === "Character") characters++;
    if (c.type === "Event") events++;
    if (c.abilities.includes("Guard")) guards++;
    if (c.abilities.includes("Swift") || c.abilities.includes("Rush")) swifts++;
    if (c.abilities.includes("Piercing Strike")) piercers++;
    if (c.abilities.includes("Natural Recovery")) regens++;
    if (c.icon && c.icon in symbols) {
      symbols[c.icon as keyof typeof symbols]++;
    }
  }

  let spReadyCount = 0;
  for (const sid of spCards) {
    const sp = CARD_BY_ID.get(sid);
    if (!sp) continue;
    if (!sp.icon || symbols[sp.icon as keyof typeof symbols] >= 3) {
      spReadyCount++;
    }
  }

  return {
    characters,
    events,
    guards,
    swifts,
    piercers,
    regens,
    symbols,
    spReadyCount,
    avgCost: mainCards.length > 0 ? Number((costSum / mainCards.length).toFixed(1)) : 0,
  };
}

/**
 * Automatically composes an optimized 25-card Main Deck + up to 5 SP Deck from the member's
 * owned collection according to the chosen strategy archetype (balanced / aggro / guard / sp_synergy).
 */
export function autoBuildDeckFromCollection(
  ownedQuantities: ReadonlyMap<number, number>,
  archetype: DeckArchetype = "balanced",
):
  | { ok: true; mainCards: number[]; spCards: number[]; dominantIcon: CardIcon }
  | { ok: false; ownedMainCount: number; required: number } {
  const ownedMainCount = countPlayableMainCopies(ownedQuantities);
  if (ownedMainCount < MAIN_DECK_SIZE) {
    return { ok: false, ownedMainCount, required: MAIN_DECK_SIZE };
  }

  const iconScore: Record<string, number> = { Blue: 0, Purple: 0, Green: 0, Yellow: 0 };
  const ownedMainCards: { card: (typeof CARD_LIST)[number]; copies: number }[] = [];
  const ownedSpCards: { card: (typeof CARD_LIST)[number]; copies: number }[] = [];

  for (const [cardId, rawQty] of ownedQuantities.entries()) {
    const copies = Math.min(MAX_COPIES_PER_CARD, Math.max(0, rawQty));
    if (copies <= 0) continue;
    const card = CARD_BY_ID.get(cardId);
    if (!card || card.type === "Support") continue;
    if (card.icon && card.icon in iconScore) {
      const spWeight = card.type === "Special" && archetype === "sp_synergy" ? 4 : 1;
      iconScore[card.icon] = (iconScore[card.icon] ?? 0) + card.rarity * copies * spWeight;
    }
    if (card.type === "Special") {
      ownedSpCards.push({ card, copies });
    } else {
      ownedMainCards.push({ card, copies });
    }
  }

  const dominantIcon = (Object.entries(iconScore).toSorted((a, b) => b[1] - a[1])[0]?.[0] ??
    "Blue") as CardIcon;

  const scoreCard = (c: (typeof CARD_LIST)[number]) => {
    let base =
      c.rarity * 18 +
      (c.icon === dominantIcon ? (archetype === "sp_synergy" ? 30 : 14) : 0) +
      ((c.attack ?? 0) + (c.hp ?? 0)) / 1000;
    if (archetype === "aggro") {
      base +=
        (c.abilities.includes("Swift") ? 24 : 0) +
        (c.abilities.includes("Rush") ? 24 : 0) +
        (c.abilities.includes("Piercing Strike") ? 18 : 0) +
        (c.cost <= 3 ? 10 : 0);
    } else if (archetype === "guard") {
      base +=
        (c.abilities.includes("Guard") ? 28 : 0) +
        (c.abilities.includes("Natural Recovery") ? 22 : 0) +
        (c.abilities.includes("Negate Damage") ? 20 : 0);
    } else {
      base +=
        (c.abilities.includes("Guard") ? 8 : 0) +
        (c.abilities.includes("Swift") ? 8 : 0) +
        (c.abilities.includes("Piercing Strike") ? 6 : 0);
    }
    return base;
  };

  const mainCards: number[] = [];
  const used = new Map<number, number>();
  const tryAdd = (cardId: number, maxAvail: number) => {
    if (mainCards.length >= MAIN_DECK_SIZE) return false;
    const cur = used.get(cardId) ?? 0;
    if (cur >= maxAvail || cur >= MAX_COPIES_PER_CARD) return false;
    used.set(cardId, cur + 1);
    mainCards.push(cardId);
    return true;
  };

  // Target balanced energy curve: 1-2 cost (8), 3-4 cost (9), 5+ cost (5), Events (3)
  const sortedChars = ownedMainCards
    .filter((x) => x.card.type === "Character")
    .toSorted((a, b) => scoreCard(b.card) - scoreCard(a.card));
  const sortedEvents = ownedMainCards
    .filter((x) => x.card.type === "Event")
    .toSorted((a, b) => scoreCard(b.card) - scoreCard(a.card));

  const fillBucket = (
    list: typeof sortedChars,
    predicate: (c: (typeof CARD_LIST)[number]) => boolean,
    targetCount: number,
  ) => {
    let added = 0;
    for (let pass = 0; pass < MAX_COPIES_PER_CARD && added < targetCount; pass++) {
      for (const item of list) {
        if (added >= targetCount) break;
        if (!predicate(item.card)) continue;
        if (tryAdd(item.card.id, item.copies)) added++;
      }
    }
  };

  fillBucket(sortedChars, (c) => c.cost <= 2, 8);
  fillBucket(sortedChars, (c) => c.cost >= 3 && c.cost <= 4, 9);
  fillBucket(sortedChars, (c) => c.cost >= 5, 5);
  fillBucket(sortedEvents, () => true, 3);

  // Fill any remaining slots with best remaining owned main cards
  const allSorted = [...sortedChars, ...sortedEvents].toSorted(
    (a, b) => scoreCard(b.card) - scoreCard(a.card),
  );
  for (let pass = 0; pass < MAX_COPIES_PER_CARD && mainCards.length < MAIN_DECK_SIZE; pass++) {
    for (const item of allSorted) {
      if (mainCards.length >= MAIN_DECK_SIZE) break;
      tryAdd(item.card.id, item.copies);
    }
  }

  // Pick up to 5 best SP cards favoring symbols present in the built main deck
  const deckSymbols = new Set<string>();
  for (const id of mainCards) {
    const ic = CARD_BY_ID.get(id)?.icon;
    if (ic) deckSymbols.add(ic);
  }
  const spCards: number[] = [];
  const sortedSp = ownedSpCards.toSorted((a, b) => {
    const syA = !a.card.icon || deckSymbols.has(a.card.icon) ? 25 : 0;
    const syB = !b.card.icon || deckSymbols.has(b.card.icon) ? 25 : 0;
    return syB + scoreCard(b.card) - (syA + scoreCard(a.card));
  });
  for (const item of sortedSp) {
    if (spCards.length >= MAX_SP_DECK_SIZE) break;
    spCards.push(item.card.id);
  }

  return { ok: true, mainCards, spCards, dominantIcon };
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

const DISCORD_SNOWFLAKE_RE = /^\d{5,25}$/;

/** Extracts a valid Discord snowflake either directly or from a `d:<snowflake>` Card Warriors userId. */
export function extractDiscordId(
  discordId: string | null | undefined,
  userId?: string | null,
): string | null {
  const direct = discordId?.trim();
  if (direct && DISCORD_SNOWFLAKE_RE.test(direct)) return direct;
  const fromUid = userId?.trim().match(/^d:(\d{5,25})$/)?.[1];
  return fromUid ?? null;
}

/**
 * Canonical DBFR customized 1000x360 profile card endpoint (identical to `/profile`).
 * Uses `/api/profile-card/<discordId>` (never `/api/public/profile/` which bypasses the site Worker).
 */
export function getOfficialProfileCardUrl(
  discordId: string | null | undefined,
  userId?: string | null,
  cacheBucketMs = 60_000,
): string | null {
  const id = extractDiscordId(discordId, userId);
  if (!id) return null;
  const bucket = Math.floor(Date.now() / Math.max(1000, cacheBucketMs));
  return `/api/profile-card/${encodeURIComponent(id)}?v=${bucket}`;
}

export interface CardTacticalProfile {
  roleKey:
    | "guard_wall"
    | "swift_striker"
    | "piercing_breaker"
    | "sustain_tank"
    | "sp_finisher"
    | "tactical_event"
    | "tempo_fighter"
    | "heavy_boss";
  strengthKey: string;
  utilityKey: string;
  powerRating: number;
}

/**
 * Computes an authentic tactical breakdown (Strength + Utility + Role + Power Score)
 * for any of the 508 official cards directly from its real stats, keywords, and effect text.
 */
export function analyzeCardTactics(card: CwCard): CardTacticalProfile {
  const atk = card.attack ?? 0;
  const hp = card.hp ?? 0;
  const eff = card.effects
    .map((e) => e.description)
    .join(" ")
    .toLowerCase();
  const has = (kw: CwCard["abilities"][number]) => card.abilities.includes(kw);

  const statTotal = atk + hp;
  const costDiv = Math.max(1, card.cost);
  const ratio = statTotal / (costDiv * 1000);
  const abilityBonus =
    card.abilities.length * 8 + (card.effects.length > 0 ? 10 : 0) + card.rarity * 9;
  const powerRating = Math.max(20, Math.min(99, Math.round(ratio * 11 + abilityBonus)));

  if (card.type === "Special") {
    const strengthKey =
      atk >= 12_000
        ? "tactics.strSpNuke"
        : eff.includes("destroy") || eff.includes("damage")
          ? "tactics.strSpBoardWipe"
          : eff.includes("draw") || eff.includes("energy")
            ? "tactics.strSpTempo"
            : "tactics.strSpBoss";
    const utilityKey = card.icon ? "tactics.utilSpSymbolPayoff" : "tactics.utilSpUniversal";
    return { roleKey: "sp_finisher", strengthKey, utilityKey, powerRating };
  }

  if (card.type === "Event") {
    if (eff.includes("destroy") || eff.includes("ko") || eff.includes("damage")) {
      return {
        roleKey: "tactical_event",
        strengthKey: "tactics.strEventRemoval",
        utilityKey: "tactics.utilEventRemoval",
        powerRating,
      };
    }
    if (eff.includes("draw") || eff.includes("search") || eff.includes("deck")) {
      return {
        roleKey: "tactical_event",
        strengthKey: "tactics.strEventDraw",
        utilityKey: "tactics.utilEventDraw",
        powerRating,
      };
    }
    if (eff.includes("energy") || eff.includes("bank")) {
      return {
        roleKey: "tactical_event",
        strengthKey: "tactics.strEventRamp",
        utilityKey: "tactics.utilEventRamp",
        powerRating,
      };
    }
    if (eff.includes("recover") || eff.includes("heal") || eff.includes("hp")) {
      return {
        roleKey: "tactical_event",
        strengthKey: "tactics.strEventHeal",
        utilityKey: "tactics.utilEventHeal",
        powerRating,
      };
    }
    return {
      roleKey: "tactical_event",
      strengthKey: "tactics.strEventBuff",
      utilityKey: "tactics.utilEventBuff",
      powerRating,
    };
  }

  if (has("Guard")) {
    return {
      roleKey: "guard_wall",
      strengthKey: hp >= 7000 ? "tactics.strGuardFortress" : "tactics.strGuardShield",
      utilityKey: card.cost <= 3 ? "tactics.utilGuardEarly" : "tactics.utilGuardLate",
      powerRating,
    };
  }
  if (has("Piercing Strike") || has("Overpower")) {
    return {
      roleKey: "piercing_breaker",
      strengthKey: "tactics.strPiercing",
      utilityKey: "tactics.utilPiercing",
      powerRating,
    };
  }
  if (has("Swift") || has("Rush")) {
    return {
      roleKey: "swift_striker",
      strengthKey: "tactics.strSwift",
      utilityKey: card.cost <= 3 ? "tactics.utilSwiftAggro" : "tactics.utilSwiftFinisher",
      powerRating,
    };
  }
  if (has("Natural Recovery") || has("Negate Damage")) {
    return {
      roleKey: "sustain_tank",
      strengthKey: "tactics.strSustain",
      utilityKey: "tactics.utilSustain",
      powerRating,
    };
  }
  if (has("Surge") || eff.includes("energy") || eff.includes("draw")) {
    return {
      roleKey: "tempo_fighter",
      strengthKey: "tactics.strEngineValue",
      utilityKey: "tactics.utilEngineValue",
      powerRating,
    };
  }
  if (card.cost >= 6 || atk >= 8000) {
    return {
      roleKey: "heavy_boss",
      strengthKey: "tactics.strHeavyBoss",
      utilityKey: "tactics.utilHeavyBoss",
      powerRating,
    };
  }
  return {
    roleKey: "tempo_fighter",
    strengthKey: card.cost <= 2 ? "tactics.strEarlyCurve" : "tactics.strBalancedStats",
    utilityKey: card.icon ? "tactics.utilSymbolFuel" : "tactics.utilFlexibleFill",
    powerRating,
  };
}
