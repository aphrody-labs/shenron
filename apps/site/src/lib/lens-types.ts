// SPDX-License-Identifier: Apache-2.0
/**
 * Shared types and curated sample anchors for Dragon Ball Google Lens (`/lens`).
 * Client- and edge-safe: zero Node built-ins or DB dependencies.
 */

export interface LensCropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LensClientSignature {
  dHash: string;
  aHash: string;
  dominantHex: string;
  hue: number;
  luma: number;
  contrast: number;
  saturation: number;
  width?: number;
  height?: number;
}

export type LensMatchKind = "anime" | "manga" | "databook" | "card" | "character" | "gallery";

export interface LensVisionInsights {
  status: "ok" | "partial" | "offline";
  engine: string;
  model: string | null;
  bubblesJa: string[];
  bubblesFr: string[];
  detectedText: string[];
  characters: string[];
  transformations: string[];
  techniques: string[];
  sagaOrArc: string | null;
  mediaKindHint: LensMatchKind | null;
  sceneDescription: string;
  searchQueries: string[];
  confidence: number;
}

export interface LensMatch {
  id: string;
  kind: LensMatchKind;
  score: number;
  tier: "perceptual" | "vision+db" | "hybrid";
  title: string;
  subtitle: string;
  locator: string;
  url: string;
  imageUrl: string | null;
  excerptJa: string | null;
  excerptFr: string | null;
  canonQuery: string;
  canonUrl: string;
  matchSignals: string[];
  metadata?: Record<string, string | number | boolean | null>;
}

export interface LensQuerySummary {
  src: string | null;
  crop: LensCropBox | null;
  width: number | null;
  height: number | null;
  mime: string | null;
  signature: LensClientSignature | null;
  savedGalleryUrl: string | null;
}

export interface LensResponse {
  ok: boolean;
  query: LensQuerySummary;
  vision: LensVisionInsights;
  matches: LensMatch[];
  counts: Record<LensMatchKind, number>;
  timingsMs: {
    total: number;
    perceptual: number;
    vision: number;
    db: number;
  };
  degradedReason: string | null;
}

export interface LensFrameIndexEntry {
  /** Relative frame path under `frameBase` (e.g. `DB/ep014/frame-00006.webp`). */
  p: string;
  /** Episode ID in `bot.db_episodes`. */
  e: number;
  /** Series code (`DB`, `DBZ`, `DBZ_KAI`, `DBGT`, `DBS`, `DB_DAIMA`). */
  s: string;
  /** Episode number within series. */
  n: number;
  /** Timecode in seconds. */
  t: number;
  /** Dominant sRGB hex color. */
  d: string;
  /** Hue in degrees (-1 when achromatic). */
  h: number;
  /** Mean normalized luminance (0..1). */
  l: number;
  /** Contrast (0..1). */
  k: number;
  /** Saturation (0..1). */
  sa: number;
  /** Normalized focal point `[x, y]`. */
  f?: [number, number];
  /** Optional 64-bit hex dHash populated by `scripts/ops/lens-index-visuals.ts`. */
  dh?: string;
  /** Optional 64-bit hex aHash populated by `scripts/ops/lens-index-visuals.ts`. */
  ah?: string;
}

export interface LensVisualIndexEntry {
  id: string;
  kind: LensMatchKind;
  title: string;
  subtitle: string;
  locator: string;
  url: string;
  imageUrl: string;
  dHash?: string;
  aHash?: string;
  dominantHex: string;
  hue: number;
  luma: number;
  contrast: number;
  saturation: number;
  canonQuery?: string;
}

export interface LensFrameIndexDocument {
  version: number;
  generatedAt: string;
  frameBase: string;
  totals: {
    frames: number;
    withPerceptualHash: number;
    extraVisuals: number;
  };
  frames: LensFrameIndexEntry[];
  extraVisuals: LensVisualIndexEntry[];
}

export interface LensCuratedSample {
  id: "animeFrame" | "mangaPanel" | "databookPlate" | "officialCard";
  kind: LensMatchKind;
  src: string;
  hint: string;
}

export const CURATED_LENS_SAMPLES: readonly LensCuratedSample[] = [
  {
    id: "animeFrame",
    kind: "anime",
    src: "https://cdn.dragonballfr.com/assets/ext/db_episodes_frames/DBS/ep009/frame-00008.webp",
    hint: "DBS ep 9 Beerus ritual",
  },
  {
    id: "mangaPanel",
    kind: "manga",
    src: "https://dragonballfr.com/assets/manga/DB/regular/vol2/011.webp",
    hint: "Manga planche Dragon Ball Tome 2 Kamehameha",
  },
  {
    id: "databookPlate",
    kind: "databook",
    src: "https://cdn.dragonballfr.com/assets/wiki/databooks/36582dcd-493a-4d2b-b597-edbc28b0f74a.jpg",
    hint: "Databook Dragon Ball Z scan",
  },
  {
    id: "officialCard",
    kind: "card",
    src: "https://cdn.dragonballfr.com/assets/dbz/characters/gogeta.webp",
    hint: "Gogeta Super Saiyan",
  },
];
