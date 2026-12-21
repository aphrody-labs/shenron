// SPDX-License-Identifier: Apache-2.0

export type CardCollectionStatus = "owned" | "duplicate" | "wishlist";
export type CardCollectionMap = Record<string, CardCollectionStatus>;

export const CARD_COLLECTION_STORAGE_KEY = "dbfr-card-collection-v1";

export function normalizeCardImageSrc(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) return trimmed;
  return `/${trimmed.replace(/^\.\//, "")}`;
}

/**
 * Returns true when an image is significantly wider than tall (landscape format).
 * Note: Bandai Carddass (1988–1997) natively printed ~45% of its cards in horizontal
 * landscape layout, so callers must render them upright with `object-contain` by default
 * and only apply 90-degree rotation on explicit user action.
 */
export function isLandscapeDimensions(
  width: number | null | undefined,
  height: number | null | undefined,
): boolean {
  if (!width || !height || width <= 0 || height <= 0) return false;
  return width > height * 1.05;
}

/**
 * Returns true when an image is natively square (1:1 aspect ratio, e.g. Bandai Candy
 * Chousenshi Seal Wafer 52x52mm square stickers).
 */
export function isSquareDimensions(
  width: number | null | undefined,
  height: number | null | undefined,
): boolean {
  if (!width || !height || width <= 0 || height <= 0) return false;
  const ratio = width / height;
  return ratio >= 0.88 && ratio <= 1.12;
}

/**
 * Computes a deterministic chronological sort tuple `[eraRank, setNumber, name]`
 * across all official Dragon Ball card eras:
 * - Carddass Français (Serie 0 -> Partie 1..10)
 * - Carddass Hondan / Super Battle / Visual Adventure (第1弾..第4弾 -> Part 5..30)
 * - Dragon Ball Heroes (第1弾..第8弾 -> GM -> JM -> GDM -> Promos)
 * - Super Dragon Ball Heroes (SH -> UM -> BM -> UGM -> MM -> Promos)
 * - DBS Card Game Masters (SD -> BT -> TB -> EX -> DB -> UB -> Promos)
 * - DBS Card Game Fusion World (FS -> FB -> SB -> ST -> Promos)
 * - Dragon Ball Super Divers (SDV1.. -> EX -> Promos)
 */
export function getCardSetChronoKey(setName: string): readonly [number, number, string] {
  const trimmed = setName.trim();

  // Dragon Ball Carddass Français: Serie 0 first, then Partie 1..10
  if (/^serie\s*0\b/i.test(trimmed)) return [0, 0, trimmed];
  const frPartie = /^partie\s*(\d+)\b/i.exec(trimmed);
  if (frPartie) return [1, Number(frPartie[1]), trimmed];

  // Dragon Ball Heroes promotional eras (after main missions)
  if (/promotional\s+cards|promo/i.test(trimmed)) {
    if (/\(pre-gm\)/i.test(trimmed)) return [50, 1, trimmed];
    if (/\(gm\)/i.test(trimmed)) return [50, 2, trimmed];
    if (/\(jm\)/i.test(trimmed)) return [50, 3, trimmed];
    if (/\(gdm\)/i.test(trimmed)) return [50, 4, trimmed];
    return [85, 99, trimmed];
  }

  // Dragon Ball Heroes missions: H1..H8 -> GM -> JM -> GDM
  const dbhGm = /\bGM(\d+)\b/i.exec(trimmed);
  if (dbhGm) return [20, Number(dbhGm[1]), trimmed];
  const dbhJm = /\bJM(\d+)\b/i.exec(trimmed);
  if (dbhJm) return [30, Number(dbhJm[1]), trimmed];
  const dbhGdm = /\bGDM(\d+)\b/i.exec(trimmed);
  if (dbhGdm) return [40, Number(dbhGdm[1]), trimmed];

  // Super Dragon Ball Heroes eras: SH -> UM -> BM -> UGM -> MM
  const sdbhSh = /\bSH(\d+)\b|Super Dragon Ball Heroes\s+(\d+)\b/i.exec(trimmed);
  if (sdbhSh) return [52, Number(sdbhSh[1] ?? sdbhSh[2]), trimmed];
  const sdbhUm = /\bUM(\d+)\b|Universe\s+Mission\s*(\d+)/i.exec(trimmed);
  if (sdbhUm) return [54, Number(sdbhUm[1] ?? sdbhUm[2]), trimmed];
  const sdbhBm = /\bBM(\d+)\b|Big\s+Bang\s+Mission\s*(\d+)/i.exec(trimmed);
  if (sdbhBm) return [56, Number(sdbhBm[1] ?? sdbhBm[2]), trimmed];
  const sdbhUgm = /\bUGM(\d+)\b|Ultra\s+God\s+Mission\s*(\d+)/i.exec(trimmed);
  if (sdbhUgm) return [58, Number(sdbhUgm[1] ?? sdbhUgm[2]), trimmed];
  const sdbhMm = /\bMM(\d+)\b|Meteor\s+Mission\s*(\d+)/i.exec(trimmed);
  if (sdbhMm) return [60, Number(sdbhMm[1] ?? sdbhMm[2]), trimmed];

  // Dragon Ball Super Card Game — Fusion World: FS -> FB -> SB -> ST
  const fwFs = /\[FS(\d+)\]\b|\bFS(\d+)\b/i.exec(trimmed);
  if (fwFs) return [62, Number(fwFs[1] ?? fwFs[2]), trimmed];
  const fwFb = /\[FB(\d+)\]\b|\bFB(\d+)\b/i.exec(trimmed);
  if (fwFb) return [64, Number(fwFb[1] ?? fwFb[2]), trimmed];
  const fwSb = /\[SB(\d+)\]\b|\bSB(\d+)\b/i.exec(trimmed);
  if (fwSb) return [65, Number(fwSb[1] ?? fwSb[2]), trimmed];
  const fwSt = /\[ST(\d+)\]\b|\bST(\d+)\b/i.exec(trimmed);
  if (fwSt) return [66, Number(fwSt[1] ?? fwSt[2]), trimmed];

  // Dragon Ball Super Divers: SDV1..
  const sdv = /\bSDV(\d+)\b|Super\s+Divers\s+(?:Set|Part|Vol\.?)\s*(\d+)/i.exec(trimmed);
  if (sdv) return [68, Number(sdv[1] ?? sdv[2]), trimmed];

  // DBS Card Game Masters: SD -> BT -> TB -> EX -> DB -> UB
  const mSd = /\bSD(\d+)\b/i.exec(trimmed);
  if (mSd) return [70, Number(mSd[1]), trimmed];
  const mBt = /\bBT(\d+)\b/i.exec(trimmed);
  if (mBt) return [72, Number(mBt[1]), trimmed];
  const mTb = /\bTB(\d+)\b/i.exec(trimmed);
  if (mTb) return [73, Number(mTb[1]), trimmed];
  const mEx = /\bEX(\d+)\b/i.exec(trimmed);
  if (mEx) return [74, Number(mEx[1]), trimmed];
  const mDb = /\bDB(\d+)\b/i.exec(trimmed);
  if (mDb) return [75, Number(mDb[1]), trimmed];
  const mUb = /\bUB(\d+)\b/i.exec(trimmed);
  if (mUb) return [76, Number(mUb[1]), trimmed];

  // Bandai Candy Seal Wafers: Original S01/S02 -> Snack -> Z (W01..W18) -> Super (超01..超17) -> 40th
  const waferOrig = /^Seal Wafer Original\s+(\d+)/i.exec(trimmed);
  if (waferOrig) return [12, Number(waferOrig[1]), trimmed];
  if (/Seal Snack/i.test(trimmed)) return [14, 1, trimmed];
  const waferZ = /\[W(\d+)\]|【W(\d+)】/i.exec(trimmed);
  if (waferZ) return [16, Number(waferZ[1] ?? waferZ[2]), trimmed];
  const waferSuper = /\[超(\d+)\]|【超(\d+)】/i.exec(trimmed);
  if (waferSuper) return [18, Number(waferSuper[1] ?? waferSuper[2]), trimmed];
  const wafer40th = /40(?:th|周年)[^0-9]*(\d+)?/i.exec(trimmed);
  if (wafer40th) return [19, Number(wafer40th[1] ?? 1), trimmed];

  // Itajaga Dragon Ball: Vol.1..Vol.11
  const itajaga = /Itajaga[^0-9]*Vol\.?\s*(\d+)/i.exec(trimmed);
  if (itajaga) return [15, Number(itajaga[1]), trimmed];

  // Lamincards Diramix Ultra Power: Base (1-153) before Limited Metal (154-162)
  if (/Limited\s+Metal/i.test(trimmed)) return [13, 2, trimmed];
  if (/Lamincard/i.test(trimmed)) return [12, 1, trimmed];

  // Japanese numbered wave (Carddass Hondan 第1弾..第4弾 or DBH 第1弾..第8弾)
  const jpWave = /^第(\d+)弾/.exec(trimmed);
  if (jpWave) return [10, Number(jpWave[1]), trimmed];

  // English Hondan / Super Battle / Visual Adventure Part N
  const hondanPart = /\bPart\s*(\d+)\b/i.exec(trimmed);
  if (hondanPart) return [10, Number(hondanPart[1]), trimmed];

  const anyNum = /(\d{1,6})/.exec(trimmed);
  return [90, anyNum ? Number(anyNum[1]) : 999999, trimmed];
}

export function compareCardSetsChronologically(a: { name: string }, b: { name: string }): number {
  const [eraA, numA, nameA] = getCardSetChronoKey(a.name);
  const [eraB, numB, nameB] = getCardSetChronoKey(b.name);
  if (eraA !== eraB) return eraA - eraB;
  if (numA !== numB) return numA - numB;
  return nameA.localeCompare(nameB, undefined, { numeric: true, sensitivity: "base" });
}

/**
 * Formats raw set names into clear reader-friendly labels (adds Part/H prefix to
 * Japanese wave titles so Hondan Parts 1–4 and DBH H1–H8 read cleanly next to Part 5+ / GM1+).
 */
export function formatCardSetLabel(setName: string, seriesName?: string): string {
  const trimmed = setName.trim();
  const jpWave = /^第(\d+)弾(.*)$/.exec(trimmed);
  if (jpWave) {
    const n = jpWave[1];
    const rest = jpWave[2]?.trim() ?? "";
    const isHeroes = (seriesName ?? "").toLowerCase().includes("heroes") || rest === "";
    if (isHeroes) return `DBH H${n} · ${trimmed}`;
    return `Hondan Part ${n} · ${trimmed}`;
  }
  return trimmed
    .replace(/^Dragon Ball Carddass Hondan\s+/i, "Hondan ")
    .replace(/^Super Dragon Ball Heroes\s+/i, "SDBH ")
    .replace(/^Dragon Ball Heroes\s+/i, "DBH ")
    .replace(/^Dragon Ball Super Card Game Fusion World\s+/i, "FW ")
    .replace(/^Dragon Ball Super Divers\s+/i, "Divers ");
}

/** Cleans verbose placeholder titles such as `Carddass FR #1 (Partie 1 (Le Grand Combat))`. */
export function cleanCardDisplayName(name: string): string {
  const m = /^(Carddass FR #[A-Za-z0-9-]+)\s*\(.+\)$/.exec(name.trim());
  return m ? m[1]! : name;
}

export type SequentialSetCompletion = {
  archivedCount: number;
  expectedCount: number;
  completionPct: number;
  missingNumbers: string[];
};

/**
 * Computes missing numbered card slots inside a sequential integer set (e.g.
 * Carddass FR Partie 6 missing #248, Partie 7 missing #273, Partie 8 missing #303 & #317).
 * Returns `null` for sparse promo sets or non-sequential code-only sets to avoid false alarms.
 */
export function computeSequentialSetGaps(
  cardNumbers: readonly string[],
  setName?: string,
): SequentialSetCompletion | null {
  if (cardNumbers.length < 15) return null;
  const ints = new Set<number>();
  for (const raw of cardNumbers) {
    const m = /^(\d+)(?:-[AB])?$/.exec(raw.trim());
    if (m) ints.add(Number(m[1]));
  }
  if (ints.size < 15) return null;

  const sorted = [...ints].toSorted((a, b) => a - b);
  // Ignore outlier numbers (e.g. Bandai Part 14 carrying #504-#506 alongside #545-#583,
  // or Part 7 carrying Bandai's historical #216 alongside #253-#293) by finding the main contiguous cluster.
  let bestStart = sorted[0]!;
  let bestEnd = sorted[0]!;
  let bestCount = 0;
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1]! - sorted[j]! <= 6) {
      j++;
    }
    const count = j - i + 1;
    if (count > bestCount) {
      bestCount = count;
      bestStart = sorted[i]!;
      bestEnd = sorted[j]!;
    }
    i = j;
  }

  const span = bestEnd - bestStart + 1;
  if (bestCount < 15 || span > 120 || span - bestCount > 18) return null;

  // Authentic Bandai Carddass Hondan Part 6 intentionally skipped #216 (printed in Part 7 instead)
  // because #215 had two variants (Fake & Real Goku).
  const isHondanPart6 = /\bPart\s*6\b/i.test(setName ?? "") && bestStart === 211 && bestEnd === 252;
  const missingNumbers: string[] = [];
  for (let n = bestStart; n <= bestEnd; n++) {
    if (isHondanPart6 && n === 216) continue;
    if (!ints.has(n)) missingNumbers.push(String(n));
  }

  const expectedCount = cardNumbers.length + missingNumbers.length;
  const completionPct =
    expectedCount > 0 ? Math.round((cardNumbers.length / expectedCount) * 100) : 100;
  return {
    archivedCount: cardNumbers.length,
    expectedCount,
    completionPct,
    missingNumbers,
  };
}

export type RarityTheme = {
  tier: "gold" | "violet" | "blue" | "orange" | "classic";
  border: string;
  glow: string;
  badge: string;
  placeholderGradient: string;
  isPrism: boolean;
};

export function getRarityTheme(rarity: string | null | undefined): RarityTheme {
  const code = rarity?.trim().toUpperCase() ?? "";
  if (/^(LR|SEC|SCR|GDR|PRISM|HOLO|GOLD|L\b)/.test(code)) {
    return {
      tier: "gold",
      border: "border-amber-400/70 group-hover:border-amber-300",
      glow: "hover:shadow-[0_14px_34px_-8px_rgba(250,204,21,0.55)]",
      badge:
        "border-amber-300/70 bg-gradient-to-r from-amber-500/90 to-yellow-400/90 text-slate-950 shadow-[0_0_12px_rgba(250,204,21,0.45)]",
      placeholderGradient: "from-amber-500/30 via-orange-500/20 to-slate-950",
      isPrism: true,
    };
  }
  if (/^(UR|GOD|MR|DR|M\b)/.test(code)) {
    return {
      tier: "violet",
      border: "border-fuchsia-400/65 group-hover:border-fuchsia-300",
      glow: "hover:shadow-[0_14px_34px_-8px_rgba(217,70,239,0.5)]",
      badge:
        "border-fuchsia-300/70 bg-gradient-to-r from-fuchsia-600/90 to-purple-500/90 text-white shadow-[0_0_12px_rgba(217,70,239,0.4)]",
      placeholderGradient: "from-fuchsia-600/30 via-purple-700/20 to-slate-950",
      isPrism: true,
    };
  }
  if (/^(SR|SP|CP|PR|PROMO|P\b)/.test(code)) {
    return {
      tier: "blue",
      border: "border-sky-400/65 group-hover:border-cyan-300",
      glow: "hover:shadow-[0_14px_34px_-8px_rgba(56,189,248,0.5)]",
      badge:
        "border-cyan-300/70 bg-gradient-to-r from-sky-500/90 to-cyan-400/90 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.4)]",
      placeholderGradient: "from-sky-500/30 via-blue-700/20 to-slate-950",
      isPrism: true,
    };
  }
  if (/^(R|UC|RARE)/.test(code)) {
    return {
      tier: "orange",
      border: "border-orange-400/60 group-hover:border-orange-300",
      glow: "hover:shadow-[0_14px_34px_-8px_rgba(249,115,22,0.48)]",
      badge:
        "border-orange-300/70 bg-gradient-to-r from-orange-500/90 to-amber-500/90 text-slate-950",
      placeholderGradient: "from-orange-500/30 via-red-600/20 to-slate-950",
      isPrism: false,
    };
  }
  return {
    tier: "classic",
    border: "border-white/15 group-hover:border-amber-400/70",
    glow: "hover:shadow-[0_14px_30px_-8px_rgba(249,115,22,0.38)]",
    badge: "border-white/25 bg-black/70 text-amber-200",
    placeholderGradient: "from-orange-500/25 via-amber-500/15 to-slate-950",
    isPrism: false,
  };
}

export function cycleCollectionStatus(
  current: CardCollectionStatus | undefined,
): CardCollectionStatus | undefined {
  if (!current) return "owned";
  if (current === "owned") return "duplicate";
  if (current === "duplicate") return "wishlist";
  return undefined;
}

export function readCardCollection(): CardCollectionMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CARD_COLLECTION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const clean: CardCollectionMap = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (value === "owned" || value === "duplicate" || value === "wishlist") {
        clean[key] = value;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function writeCardCollection(next: CardCollectionMap): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CARD_COLLECTION_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function extractReleaseYear(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4})/.exec(value.trim());
  return match ? match[1]! : null;
}

export type OfficialCardLine = {
  id: string;
  name: string;
  publisher: string;
  years: string;
  regions: string;
  category: "vintage" | "arcade" | "tcg" | "candy";
  matchKeywords: string[];
};

/**
 * Exhaustive verified directory of official Dragon Ball card editions across
 * Japan, France, Europe and North America (1988–present) so no official
 * licensed edition is overlooked in the catalog navigation.
 */
export const OFFICIAL_DRAGON_BALL_CARD_LINES: readonly OfficialCardLine[] = [
  {
    id: "carddass-hondan",
    name: "Carddass Hondan (Parts 1–30)",
    publisher: "Bandai",
    years: "1988–1997",
    regions: "JP",
    category: "vintage",
    matchKeywords: ["dragon ball carddass"],
  },
  {
    id: "carddass-fr",
    name: "Carddass Français (Le Grand Combat)",
    publisher: "Bandai France",
    years: "1994–1997",
    regions: "FR",
    category: "vintage",
    matchKeywords: ["carddass francais", "grand combat"],
  },
  {
    id: "super-battle",
    name: "Carddass Super Battle / Power Level",
    publisher: "Bandai",
    years: "1991–1997",
    regions: "JP · FR",
    category: "vintage",
    matchKeywords: ["super battle", "power level"],
  },
  {
    id: "visual-adventure",
    name: "Visual Adventure",
    publisher: "Bandai",
    years: "1991–1995",
    regions: "JP",
    category: "vintage",
    matchKeywords: ["visual adventure"],
  },
  {
    id: "super-barcode-wars",
    name: "Super Barcode Wars",
    publisher: "Bandai",
    years: "1992–1993",
    regions: "JP",
    category: "vintage",
    matchKeywords: ["barcode"],
  },
  {
    id: "character-collection",
    name: "Character Collection",
    publisher: "Bandai",
    years: "1994–1995",
    regions: "JP",
    category: "vintage",
    matchKeywords: ["character collection"],
  },
  {
    id: "carddass-special-revival",
    name: "Carddass Tokubetsudan / Complete Box & Remix",
    publisher: "Bandai",
    years: "1997 / 2008–",
    regions: "JP",
    category: "vintage",
    matchKeywords: ["tokubetsudan", "complete box", "revival", "remix"],
  },
  {
    id: "pp-cards",
    name: "PP Cards (Parts 1–30)",
    publisher: "Amada",
    years: "1988–1996",
    regions: "JP",
    category: "vintage",
    matchKeywords: ["pp card", "amada pp"],
  },
  {
    id: "hero-collection",
    name: "Hero Collection",
    publisher: "Amada",
    years: "1994–1996",
    regions: "JP",
    category: "vintage",
    matchKeywords: ["hero collection"],
  },
  {
    id: "trading-collection",
    name: "Trading Collection",
    publisher: "Amada",
    years: "1995–2005",
    regions: "JP",
    category: "vintage",
    matchKeywords: ["trading collection"],
  },
  {
    id: "dbz-cardgame-jcc",
    name: "Dragon Ball Z / GT Cardgame (JCC)",
    publisher: "Bandai",
    years: "2003–2008",
    regions: "JP · FR",
    category: "tcg",
    matchKeywords: ["cardgame", "jcc"],
  },
  {
    id: "dbz-tcg-score",
    name: "Dragon Ball Z / GT TCG (Score)",
    publisher: "Score Entertainment",
    years: "2000–2006",
    regions: "US · EN",
    category: "tcg",
    matchKeywords: ["score"],
  },
  {
    id: "dbz-tcg-panini",
    name: "Dragon Ball Z TCG (Panini)",
    publisher: "Panini America",
    years: "2014–2016",
    regions: "US · EN",
    category: "tcg",
    matchKeywords: ["panini"],
  },
  {
    id: "morinaga-wafer",
    name: "Morinaga Wafer Cards (3D / Plastique)",
    publisher: "Morinaga",
    years: "2004–2009",
    regions: "JP",
    category: "candy",
    matchKeywords: ["morinaga"],
  },
  {
    id: "meiji-promo",
    name: "Meiji Promo Cards",
    publisher: "Meiji",
    years: "2005–2008",
    regions: "JP",
    category: "candy",
    matchKeywords: ["meiji"],
  },
  {
    id: "gumica",
    name: "Dragon Ball Gumica",
    publisher: "Bandai",
    years: "2005–2008",
    regions: "JP",
    category: "candy",
    matchKeywords: ["gumica"],
  },
  {
    id: "data-carddass-bakuretsu",
    name: "Data Carddass / Z2 / Bakuretsu Impact",
    publisher: "Bandai",
    years: "2005–2009",
    regions: "JP",
    category: "arcade",
    matchKeywords: ["data carddass", "bakuretsu"],
  },
  {
    id: "dragon-battlers",
    name: "Dragon Ball Kai: Dragon Battlers",
    publisher: "Bandai",
    years: "2009–2010",
    regions: "JP",
    category: "arcade",
    matchKeywords: ["dragon battlers"],
  },
  {
    id: "miracle-battle",
    name: "Miracle Battle Carddass (MBC)",
    publisher: "Bandai",
    years: "2009–2014",
    regions: "JP",
    category: "tcg",
    matchKeywords: ["miracle battle"],
  },
  {
    id: "db-heroes",
    name: "Dragon Ball Heroes (DBH)",
    publisher: "Bandai",
    years: "2010–2016",
    regions: "JP",
    category: "arcade",
    matchKeywords: ["dragon ball heroes"],
  },
  {
    id: "sdbh",
    name: "Super Dragon Ball Heroes (SDBH)",
    publisher: "Bandai",
    years: "2016–2024",
    regions: "JP",
    category: "arcade",
    matchKeywords: ["super dragon ball heroes", "sdbh"],
  },
  {
    id: "ic-carddass",
    name: "IC Carddass Dragon Ball",
    publisher: "Bandai",
    years: "2015–2017",
    regions: "JP · EN",
    category: "tcg",
    matchKeywords: ["ic carddass"],
  },
  {
    id: "dbs-masters",
    name: "DBS Card Game — Masters",
    publisher: "Bandai",
    years: "2017–",
    regions: "EN · FR",
    category: "tcg",
    matchKeywords: ["masters"],
  },
  {
    id: "dbs-fusion-world",
    name: "DBS Card Game — Fusion World",
    publisher: "Bandai",
    years: "2024–",
    regions: "JP · EN · FR",
    category: "tcg",
    matchKeywords: ["fusion world"],
  },
  {
    id: "super-divers",
    name: "Dragon Ball Super Divers",
    publisher: "Bandai",
    years: "2024–",
    regions: "JP",
    category: "arcade",
    matchKeywords: ["super divers"],
  },
  {
    id: "seal-wafer",
    name: "Chousenshi Seal Wafer (Original / Z / Super / 40th)",
    publisher: "Bandai Candy",
    years: "2016–",
    regions: "JP",
    category: "candy",
    matchKeywords: ["seal wafer", "chousenshi", "wafer"],
  },
  {
    id: "itajaga",
    name: "Itajaga Dragon Ball",
    publisher: "Bandai Candy",
    years: "2022–",
    regions: "JP",
    category: "candy",
    matchKeywords: ["itajaga"],
  },
  {
    id: "lamincards-diramix",
    name: "Lamincards Dragon Ball / Super (Edibas & Diramix)",
    publisher: "Edibas / Diramix",
    years: "2005–",
    regions: "IT · EU",
    category: "tcg",
    matchKeywords: ["lamincard", "diramix"],
  },
];
