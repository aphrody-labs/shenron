// SPDX-License-Identifier: Apache-2.0
import { CARD_BY_ID, CARD_LIST, MAIN_DECK_SIZE, MAX_SP_DECK_SIZE } from "./catalog";

export interface FactionSynergyBadge {
  id: "saiyan" | "ginyu" | "android" | "frieza" | "son_family" | "buu" | "fusion" | "namek";
  count: number;
  tier: "bronze" | "gold";
  color: string;
}

const FACTION_RULES: readonly {
  id: FactionSynergyBadge["id"];
  tags: readonly string[];
  color: string;
}[] = [
  { id: "saiyan", tags: ["saiyan"], color: "#facc15" },
  { id: "son_family", tags: ["goku", "gohan", "goten"], color: "#fb923c" },
  { id: "ginyu", tags: ["ginyu force"], color: "#c084fc" },
  { id: "android", tags: ["android"], color: "#38bdf8" },
  { id: "frieza", tags: ["frieza force", "frieza"], color: "#f43f5e" },
  { id: "buu", tags: ["majin buu", "babidi", "dabura"], color: "#f472b6" },
  { id: "fusion", tags: ["vegito", "gotenks", "gogeta"], color: "#22d3ee" },
  { id: "namek", tags: ["namekian", "piccolo"], color: "#4ade80" },
];

/** Computes active Dragon Ball faction synergy badges for a deck or live field. */
export function computeFactionSynergies(
  cardIds: readonly number[],
  minBronze = 3,
  minGold = 6,
): FactionSynergyBadge[] {
  const badges: FactionSynergyBadge[] = [];
  for (const rule of FACTION_RULES) {
    let count = 0;
    for (const cid of cardIds) {
      const card = CARD_BY_ID.get(cid);
      if (!card) continue;
      const hay = `${card.name} ${card.groups.join(" ")}`.toLowerCase();
      if (rule.tags.some((t) => hay.includes(t))) count++;
    }
    if (count >= minBronze) {
      badges.push({
        id: rule.id,
        count,
        tier: count >= minGold ? "gold" : "bronze",
        color: rule.color,
      });
    }
  }
  return badges.toSorted((a, b) => b.count - a.count);
}

function simpleChecksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 4).toUpperCase();
}

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToUtf8(input: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) return null;
  try {
    const padded =
      input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/** Encodes a Card Warriors deck into a portable, checksum-protected share code (`CW1-...`). */
export function encodeDeckCode(deck: {
  mainCards: readonly number[];
  spCards: readonly number[];
  sleeve?: string;
}): string {
  const payload = JSON.stringify({
    m: deck.mainCards.slice(0, MAIN_DECK_SIZE),
    s: deck.spCards.slice(0, MAX_SP_DECK_SIZE),
    sl: (deck.sleeve || "0000").slice(0, 8),
  });
  const encoded = utf8ToBase64Url(payload);
  return `CW1-${encoded}-${simpleChecksum(encoded)}`;
}

/** Decodes & validates a `CW1-...` share code (returns null if invalid or tampered). */
export function decodeDeckCode(
  rawCode: string,
): { mainCards: number[]; spCards: number[]; sleeve: string } | null {
  const clean = rawCode.trim();
  const match = clean.match(/^CW1-([A-Za-z0-9_-]+)-([A-Fa-f0-9]{4})$/);
  if (!match) return null;
  const [, encoded, check] = match as [string, string, string];
  if (simpleChecksum(encoded) !== check.toUpperCase()) return null;
  const jsonText = base64UrlToUtf8(encoded);
  if (!jsonText) return null;
  try {
    const parsed = JSON.parse(jsonText) as { m?: unknown; s?: unknown; sl?: unknown };
    if (!Array.isArray(parsed.m)) return null;
    const mainCards = parsed.m
      .map((x) => Math.trunc(Number(x)))
      .filter((x) => Number.isFinite(x) && CARD_BY_ID.has(x))
      .slice(0, MAIN_DECK_SIZE);
    const spCards = Array.isArray(parsed.s)
      ? parsed.s
          .map((x) => Math.trunc(Number(x)))
          .filter((x) => Number.isFinite(x) && CARD_BY_ID.has(x))
          .slice(0, MAX_SP_DECK_SIZE)
      : [];
    const sleeve =
      typeof parsed.sl === "string" && /^[0-9]{4}$/.test(parsed.sl) ? parsed.sl : "0000";
    if (mainCards.length === 0) return null;
    return { mainCards, spCards, sleeve };
  } catch {
    return null;
  }
}

/** Deterministic PRNG (Mulberry32) for Sealed Arena Draft choices. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generates 3 distinct cards for the given Sealed Arena Draft pick index. */
export function generateDraftChoices(seed: number, pickIndex: number, isSpPick = false): number[] {
  const pool = CARD_LIST.filter((c) =>
    isSpPick ? c.type === "Special" : c.type === "Character" || c.type === "Event",
  );
  const rng = mulberry32(seed * 313 + pickIndex * 7919 + (isSpPick ? 17 : 3));
  const chosen: number[] = [];
  const used = new Set<number>();
  for (let guard = 0; guard < 80 && chosen.length < 3; guard++) {
    const pick = pool[Math.floor(rng() * pool.length)];
    if (!pick || used.has(pick.id)) continue;
    used.add(pick.id);
    chosen.push(pick.id);
  }
  return chosen;
}
