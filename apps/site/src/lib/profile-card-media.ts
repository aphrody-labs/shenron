// SPDX-License-Identifier: Apache-2.0
/**
 * Pure catalog, pricing, crop geometry, and key-parsing helpers for
 * custom profile card backgrounds (episode GIF/scene frames & databook covers).
 *
 * Client- & Workers-safe: no `server-only`, no database imports.
 */

export type CardMediaKind = "episode_frame" | "episode_cover" | "databook_cover" | "theme_banner";

export interface CardMediaItem {
  /** Stable inventory key, e.g. `ep:123:0`, `ep-cover:123`, or `db:42`. */
  key: string;
  kind: CardMediaKind;
  title: string;
  subtitle: string;
  imageUrl: string;
  price: number;
  owned: boolean;
  series?: string | null;
  category?: string | null;
  notable?: boolean;
}

export interface ProfileCardCropConfig {
  mediaKey: string;
  imageUrl: string;
  title?: string | null;
  /** Horizontal focal point in percent (0 = left, 50 = center, 100 = right). */
  cropX: number;
  /** Vertical focal point in percent (0 = top, 50 = center, 100 = bottom). */
  cropY: number;
  /** Zoom multiplier (1.0 to 3.0). */
  zoom: number;
  /** Background image opacity over the dark card base (0.2 to 0.85). */
  opacity: number;
}

/** Economy-balanced Zeni prices aligned with `shop_items` banners (1 500 – 5 000 Ƶ). */
export const CARD_MEDIA_PRICES = {
  episodeFrameStandard: 1_200,
  episodeFrameNotable: 1_800,
  episodeCover: 1_500,
  databookStandard: 2_500,
  databookPremium: 3_500,
} as const;

const PREMIUM_DATABOOK_RE =
  /daizenshuu|ch[oō]zensh[uū]|super exciting|landmark|forever|art\s*book|illustration|compendium|encyclop/i;

export function priceForEpisodeFrame(isNotable: boolean): number {
  return isNotable ? CARD_MEDIA_PRICES.episodeFrameNotable : CARD_MEDIA_PRICES.episodeFrameStandard;
}

export function priceForEpisodeCover(): number {
  return CARD_MEDIA_PRICES.episodeCover;
}

export function priceForDatabookCover(
  category: string | null | undefined,
  title: string | null | undefined,
): number {
  const cat = (category ?? "").trim().toLowerCase();
  if (cat === "databook" || cat === "art book" || cat === "artbook") {
    return CARD_MEDIA_PRICES.databookPremium;
  }
  if (title && PREMIUM_DATABOOK_RE.test(title)) {
    return CARD_MEDIA_PRICES.databookPremium;
  }
  return CARD_MEDIA_PRICES.databookStandard;
}

export type ParsedCardMediaKey =
  | { kind: "episode_frame"; episodeId: number; frameIndex: number }
  | { kind: "episode_cover"; episodeId: number }
  | { kind: "databook_cover"; databookId: number }
  | { kind: "theme_banner"; themeId: string };

const EP_FRAME_RE = /^ep:(\d{1,7}):(\d{1,4})$/;
const EP_COVER_RE = /^ep-cover:(\d{1,7})$/;
const DB_COVER_RE = /^db:(\d{1,7})$/;
const THEME_BANNER_RE = /^theme:([a-z0-9_-]{1,32})$/i;

export function parseCardMediaKey(key: string | null | undefined): ParsedCardMediaKey | null {
  if (!key) return null;
  const trimmed = key.trim();
  const epFrame = EP_FRAME_RE.exec(trimmed);
  if (epFrame) {
    return {
      kind: "episode_frame",
      episodeId: Number(epFrame[1]),
      frameIndex: Number(epFrame[2]),
    };
  }
  const epCover = EP_COVER_RE.exec(trimmed);
  if (epCover) {
    return { kind: "episode_cover", episodeId: Number(epCover[1]) };
  }
  const dbCover = DB_COVER_RE.exec(trimmed);
  if (dbCover) {
    return { kind: "databook_cover", databookId: Number(dbCover[1]) };
  }
  const themeBanner = THEME_BANNER_RE.exec(trimmed);
  if (themeBanner) {
    return { kind: "theme_banner", themeId: themeBanner[1]!.toLowerCase().replace(/^card_/, "") };
  }
  return null;
}

export function clampCropConfig(input: Partial<ProfileCardCropConfig>): {
  cropX: number;
  cropY: number;
  zoom: number;
  opacity: number;
} {
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v)
      ? v
      : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))
        ? Number(v)
        : fallback;

  const cropX = Math.min(100, Math.max(0, Math.round(num(input.cropX, 50))));
  const cropY = Math.min(100, Math.max(0, Math.round(num(input.cropY, 50))));
  const zoom = Math.min(3, Math.max(1, Math.round(num(input.zoom, 1.15) * 100) / 100));
  const opacity = Math.min(0.85, Math.max(0.2, Math.round(num(input.opacity, 0.55) * 100) / 100));
  return { cropX, cropY, zoom, opacity };
}

/**
 * Computes the SVG `<image>` x, y, width, height inside a 1200x630 viewport
 * for a given crop focal point (0..100%) and zoom factor (1..3).
 */
export function computeCardImageViewport(
  cropX: number,
  cropY: number,
  zoom: number,
  cardWidth = 1000,
  cardHeight = 360,
): { x: number; y: number; width: number; height: number } {
  const safe = clampCropConfig({ cropX, cropY, zoom });
  const width = Math.round(cardWidth * safe.zoom);
  const height = Math.round(cardHeight * safe.zoom);
  const overflowX = width - cardWidth;
  const overflowY = height - cardHeight;
  const x = -Math.round((overflowX * safe.cropX) / 100);
  const y = -Math.round((overflowY * safe.cropY) / 100);
  return { x, y, width, height };
}

/** Convert a Discord integer role color (`0xRRGGBB`) to `#rrggbb`, or null when 0. */
export function discordColorIntToHex(color: number | string | null | undefined): string | null {
  if (color === null || color === undefined) return null;
  const n = typeof color === "number" ? color : Number(color);
  if (!Number.isFinite(n) || n <= 0) return null;
  return `#${Math.trunc(n).toString(16).padStart(6, "0").slice(-6)}`;
}
