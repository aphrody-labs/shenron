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
 * Returns true when an image is significantly wider than tall so horizontal scans
 * can be rotated 90 degrees to match the uniform vertical card grid.
 */
export function isLandscapeDimensions(
  width: number | null | undefined,
  height: number | null | undefined,
): boolean {
  if (!width || !height || width <= 0 || height <= 0) return false;
  return width > height * 1.05;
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

export type MarketSearchLink = {
  id: "ebay" | "mercari" | "yahoo" | "cardmarket";
  label: string;
  href: string;
};

/**
 * Builds pre-filled marketplace search URLs so collectors can check real sold
 * and active prices even before a valuation is recorded in the database.
 */
export function buildMarketLinks(card: {
  seriesName: string;
  cardNumber: string;
  displayName: string;
  japaneseName?: string | null;
}): MarketSearchLink[] {
  const globalQuery = `${card.seriesName} ${card.cardNumber} ${card.displayName}`.trim();
  const jpQuery =
    `ドラゴンボール ${card.cardNumber} ${card.japaneseName || card.displayName}`.trim();
  const cmQuery = `${card.cardNumber} ${card.displayName}`.trim();
  return [
    {
      id: "ebay",
      label: "eBay",
      href: `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(globalQuery)}&LH_Sold=1&LH_Complete=1`,
    },
    {
      id: "mercari",
      label: "Mercari JP",
      href: `https://jp.mercari.com/search?keyword=${encodeURIComponent(jpQuery)}`,
    },
    {
      id: "yahoo",
      label: "Yahoo Auctions JP",
      href: `https://auctions.yahoo.co.jp/search/search?p=${encodeURIComponent(jpQuery)}`,
    },
    {
      id: "cardmarket",
      label: "Cardmarket",
      href: `https://www.cardmarket.com/en/DragonBallSuper/Products/Search?searchString=${encodeURIComponent(cmQuery)}`,
    },
  ];
}
