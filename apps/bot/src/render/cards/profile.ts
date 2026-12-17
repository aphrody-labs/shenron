/**
 * Profile card (1000 x 360): avatar with aura, name, race and tier chips, rank, a row of
 * stats, the XP gauge and the wordmark. Texts arrive localized in `labels`.
 */
import type { SKRSContext2D } from "@napi-rs/canvas";
import { rgba } from "~/lib/canvas-kit";
import { xpProgress, type XpProgress } from "~/lib/xp";
import {
  drawAvatar,
  drawChip,
  drawCoin,
  drawGauge,
  drawPanel,
  hashSeed,
  measureChipWidth,
  rrect,
} from "../draw";
import { drawIcon } from "../icons";
import type { ShadeZone } from "../backdrop";
import type { FrameBackdrop } from "~/frames/types";
import { avatarImage, loadWordmark } from "../images";
import { renderCard } from "../surface";
import {
  darken,
  lighten,
  mix,
  normalizeHex,
  raceAccent,
  toHexColor,
  type RenderPalette,
} from "../theme";
import { drawText, fitSize, formatCompact, formatInt, graphemes, num, shout, ui } from "../text";
import type { RenderOptions, RenderedCard } from "../types";
import type { RaceId } from "@aphrody/shenron-config/races";
import {
  CARD_RADIUS,
  drawWordmark,
  finishShell,
  frameOptions,
  loadBackdrop,
  paintShell,
  resolveOptions,
} from "./chrome";

export const PROFILE_CARD_SIZE = { width: 1000, height: 360 } as const;

/** Under the title and name, the rank and the gauge: where an episode frame must stay quiet. */
const PROFILE_SHADE: readonly ShadeZone[] = [
  { x: 226, y: 16, w: 540, h: 142, strength: 0.4 },
  { x: 716, y: 10, w: 270, h: 118, strength: 0.34 },
  { x: 226, y: 262, w: 748, h: 90, strength: 0.42 },
];

export interface ProfileCardLabels {
  level: string;
  rank: string;
  zeni: string;
  messages: string;
  experience: string;
  /** Scouter readout, e.g. "KI". */
  power: string;
  /** Shown instead of the next threshold at the top level. */
  max: string;
  fused: string;
}

/** Equipped card theme (database row or built-in), already resolved by the caller. */
export interface ProfileCardTheme {
  accent: string;
  aura: string;
  gradient: readonly [string, string, string];
  overlayOpacity?: number;
  tintStrength?: number;
  gradientAngle?: number;
  /** Name of the theme, printed in the footer. */
  label?: string;
}

export type ProfileCardLayoutId = "classic" | "scouter" | "manga" | "carddass" | "cinema";
export type ProfileAvatarFrameId =
  | "none"
  | "dragonball"
  | "ssj"
  | "ultra"
  | "scouter"
  | "majin"
  | "hakai";
export type ProfileCardBgFilter = "none" | "manga" | "retro" | "aura" | "blur";
export type ProfileCardBannerOverlayId =
  | "auto"
  | "none"
  | "noir"
  | "dark"
  | "cinema"
  | "theme"
  | "blue"
  | "crimson"
  | "gold"
  | "emerald";
export type ProfileXpGaugeStyle = "classic" | "kamehameha" | "finalflash" | "galick" | "kaioken";

export interface ProfileCardCustomBgInput {
  imageUrl: string;
  cropX?: number;
  cropY?: number;
  zoom?: number;
  opacity?: number;
  flipX?: boolean;
  filter?: ProfileCardBgFilter | string | null;
}

export interface ProfileCardStatCell {
  label: string;
  value: string;
  color?: string | null;
  coin?: boolean;
}

export interface ProfileCardStickerChip {
  label: string;
  color: string;
}

export interface ProfileCardStyleInput {
  layout?: ProfileCardLayoutId | string | null;
  layoutHeader?: string | null;
  avatarFrame?: ProfileAvatarFrameId | string | null;
  xpGauge?: ProfileXpGaugeStyle | string | null;
  bannerOverlay?: ProfileCardBannerOverlayId | string | null;
  stickerChips?: ReadonlyArray<ProfileCardStickerChip> | null;
  statCells?: ReadonlyArray<ProfileCardStatCell> | null;
  quoteText?: string | null;
}

interface OverlayVisuals {
  gradient: readonly [string, string, string];
  scrimStops: readonly [number, number, number];
  tintColor: string | null;
  tintOpacity: number;
  auraColor: string | null;
  isPureNoir: boolean;
}

function normalizeBannerOverlay(raw: unknown): ProfileCardBannerOverlayId {
  switch (raw) {
    case "none":
    case "noir":
    case "dark":
    case "cinema":
    case "theme":
    case "blue":
    case "crimson":
    case "gold":
    case "emerald":
      return raw;
    default:
      return "auto";
  }
}

function resolveOverlayVisuals(
  overlay: Exclude<ProfileCardBannerOverlayId, "auto">,
  theme: ProfileCardTheme,
  isCinema: boolean,
): OverlayVisuals {
  switch (overlay) {
    case "none":
      return {
        gradient: ["#09090B", "#141418", "#050507"],
        scrimStops: [0.18, 0.08, 0.26],
        tintColor: null,
        tintOpacity: 0,
        auraColor: null,
        isPureNoir: false,
      };
    case "noir":
      return {
        gradient: ["#08080A", "#18181B", "#040406"],
        scrimStops: [0.42, 0.28, 0.56],
        tintColor: null,
        tintOpacity: 0,
        auraColor: null,
        isPureNoir: true,
      };
    case "dark":
      return {
        gradient: ["#09090B", "#141418", "#050507"],
        scrimStops: [0.58, 0.44, 0.68],
        tintColor: null,
        tintOpacity: 0,
        auraColor: null,
        isPureNoir: false,
      };
    case "cinema":
      return {
        gradient: ["#09090B", "#141418", "#050507"],
        scrimStops: [0.26, 0.14, 0.46],
        tintColor: null,
        tintOpacity: 0,
        auraColor: null,
        isPureNoir: false,
      };
    case "blue":
      return {
        gradient: ["#031629", "#0C4A6E", "#040B14"],
        scrimStops: [0.44, 0.32, 0.58],
        tintColor: "#0EA5E9",
        tintOpacity: 0.24,
        auraColor: "#38BDF8",
        isPureNoir: false,
      };
    case "crimson":
      return {
        gradient: ["#28060A", "#7F1D1D", "#0E0305"],
        scrimStops: [0.44, 0.32, 0.58],
        tintColor: "#EF4444",
        tintOpacity: 0.24,
        auraColor: "#F87171",
        isPureNoir: false,
      };
    case "gold":
      return {
        gradient: ["#291A03", "#92400E", "#0D0802"],
        scrimStops: [0.44, 0.32, 0.58],
        tintColor: "#F59E0B",
        tintOpacity: 0.24,
        auraColor: "#FACC15",
        isPureNoir: false,
      };
    case "emerald":
      return {
        gradient: ["#022115", "#065F46", "#020F0A"],
        scrimStops: [0.44, 0.32, 0.58],
        tintColor: "#10B981",
        tintOpacity: 0.24,
        auraColor: "#34D399",
        isPureNoir: false,
      };
    case "theme":
    default:
      return {
        gradient: theme.gradient,
        scrimStops: isCinema ? [0.32, 0.2, 0.5] : [0.56, 0.42, 0.66],
        tintColor: null,
        tintOpacity: 0,
        auraColor: theme.aura,
        isPureNoir: false,
      };
  }
}

const XP_GAUGE_COLORS: Record<ProfileXpGaugeStyle, readonly [string, string, string] | null> = {
  classic: null,
  kamehameha: ["#0284C7", "#38BDF8", "#E0F2FE"],
  finalflash: ["#CA8A04", "#FACC15", "#FEF9C3"],
  galick: ["#7E22CE", "#C084FC", "#F3E8FF"],
  kaioken: ["#991B1B", "#F43F5E", "#FFE4E6"],
};

export interface ProfileCardInput {
  name: string;
  /** Equipped title ("Guerrier du Futur"). */
  title?: string | null;
  avatarUrl?: string | null;
  xp: number;
  zeni: number;
  messages?: number | null;
  rank?: number | null;
  achievementsCount?: number | null;
  inventoryCount?: number | null;
  race?: { id?: RaceId; label: string; emoji?: string; accent?: string } | null;
  /** Current transformation role. */
  tier?: { label: string; accent?: string } | null;
  /** Equipped badge (an emoji or a short text). */
  badge?: string | null;
  fused?: boolean;
  /** Colour chosen by the member (`#hex`, `rgb()` or `hsl()`; anything else is ignored). */
  color?: string | null;
  theme?: Partial<ProfileCardTheme>;
  /** Background candidates in order of preference (banner, theme file, shop card). */
  backgrounds?: ReadonlyArray<string | null | undefined>;
  /** Custom cropped background saved in the site Profile Card Studio. */
  customBg?: ProfileCardCustomBgInput | null;
  /** Studio v3 visual customization (layout, avatar frame, XP gauge, stickers, stats, quote). */
  style?: ProfileCardStyleInput | null;
  /** Episode frame chosen for the card: used first when it loads (see `pickFrameBackdrop`). */
  frame?: FrameBackdrop | null;
  /** "1 200 XP to level 13", localized by the caller. */
  progressLabel?: string | null;
  /** Progress override (tests, custom curves); default `xpProgress(xp)`. */
  progress?: XpProgress;
  labels: ProfileCardLabels;
}

function defaultTheme(palette: RenderPalette): ProfileCardTheme {
  return {
    accent: palette.orange,
    aura: palette.ember,
    gradient: [
      mix(palette.bg, palette.ember, 0.28),
      mix(palette.bg, palette.orange, 0.5),
      palette.bg,
    ],
  };
}

/** Cell of the stats panel. */
function drawStat(
  ctx: SKRSContext2D,
  palette: RenderPalette,
  label: string,
  value: string,
  x: number,
  y: number,
  w: number,
  color: string,
  coin = false,
): void {
  drawText(ctx, shout(label), x + w / 2, y + 25, {
    font: ui(700, 12),
    fill: palette.muted,
    align: "center",
    spacing: "1.6px",
    maxWidth: w - 16,
  });
  const size = fitSize(ctx, value, w - 24 - (coin ? 30 : 0), num, 50, 18);
  const text = { font: num(size), fill: color, baseline: "alphabetic" as const };
  if (coin) {
    ctx.font = num(size);
    const width = ctx.measureText(value).width;
    const total = width + 36;
    const left = x + (w - total) / 2;
    drawCoin(ctx, palette, left + 12, y + 56, 11);
    drawText(ctx, value, left + 36, y + 68, {
      ...text,
      stroke: { color: palette.ink, width: 4 },
    });
  } else {
    drawText(ctx, value, x + w / 2, y + 68, {
      ...text,
      align: "center",
      stroke: { color: palette.ink, width: 4 },
    });
  }
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/** Draws a user-cropped Studio background image with zoom, focal point, mirror, opacity, filter and banner overlay. */
function drawCustomCroppedBackground(
  ctx: SKRSContext2D,
  image: import("@napi-rs/canvas").Image,
  W: number,
  H: number,
  cfg: ProfileCardCustomBgInput,
  auraColor: string,
  forceMangaFilter: boolean,
  isCinema = false,
  effectiveOverlay: Exclude<ProfileCardBannerOverlayId, "auto"> = "theme",
  overlayVis?: OverlayVisuals,
): void {
  const cropX = clampNum(cfg.cropX, 0, 100, 50);
  const cropY = clampNum(cfg.cropY, 0, 100, 50);
  const zoom = clampNum(cfg.zoom, 1, 3, 1.15);
  const rawOpacity = clampNum(cfg.opacity, 0.2, 0.85, 0.55);
  const opacity =
    isCinema || effectiveOverlay === "none" || effectiveOverlay === "cinema"
      ? Math.min(0.92, rawOpacity + 0.22)
      : rawOpacity;
  const requestedFilter = (
    cfg.filter && cfg.filter !== "none" ? cfg.filter : forceMangaFilter ? "manga" : "none"
  ) as ProfileCardBgFilter;
  const isPureNoir = overlayVis?.isPureNoir ?? false;
  const activeFilter: ProfileCardBgFilter =
    isPureNoir && requestedFilter === "none" ? "manga" : requestedFilter;

  // Match cover + zoom geometry from profile-card-media.ts
  const imgRatio = image.width / Math.max(1, image.height);
  const cardRatio = W / H;
  let baseW: number;
  let baseH: number;
  if (imgRatio > cardRatio) {
    baseH = H;
    baseW = H * imgRatio;
  } else {
    baseW = W;
    baseH = W / imgRatio;
  }
  const drawW = baseW * zoom;
  const drawH = baseH * zoom;
  const dx = -((drawW - W) * (cropX / 100));
  const dy = -((drawH - H) * (cropY / 100));

  ctx.save();
  rrect(ctx, 0, 0, W, H, CARD_RADIUS);
  ctx.clip();

  if (activeFilter === "manga") {
    ctx.filter = "grayscale(1) contrast(1.35)";
  } else if (activeFilter === "retro") {
    ctx.filter = "sepia(0.32) saturate(1.22) contrast(1.06)";
  } else if (activeFilter === "blur") {
    ctx.filter = "blur(3.5px)";
  } else if (activeFilter === "aura") {
    ctx.filter = "saturate(0.45)";
  }

  ctx.save();
  ctx.globalAlpha = opacity;
  if (cfg.flipX) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(image, dx, dy, drawW, drawH);
  ctx.restore();
  ctx.filter = "none";

  if (overlayVis?.tintColor) {
    ctx.globalAlpha = overlayVis.tintOpacity;
    ctx.fillStyle = overlayVis.tintColor;
    ctx.fillRect(0, 0, W, H);
  } else if (activeFilter === "aura" && !isPureNoir) {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = auraColor;
    ctx.fillRect(0, 0, W, H);
  }

  // Scrim & readability bands matching profile-card-svg.ts
  ctx.globalAlpha = 1;
  const scrim = overlayVis?.scrimStops ?? [0.35, 0.22, 0.78];
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, `rgba(9, 9, 11, ${scrim[0]})`);
  grad.addColorStop(0.5, `rgba(9, 9, 11, ${scrim[1]})`);
  grad.addColorStop(1, `rgba(9, 9, 11, ${scrim[2]})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (effectiveOverlay === "none") {
    ctx.fillStyle = "rgba(9, 9, 11, 0.24)";
    rrect(ctx, 226, 262, 748, 90, 14);
    ctx.fill();
  } else if (isCinema || effectiveOverlay === "cinema") {
    ctx.fillStyle = "rgba(9, 9, 11, 0.54)";
    ctx.fillRect(0, 248, W, H - 248);
  } else {
    ctx.fillStyle = "rgba(9, 9, 11, 0.30)";
    rrect(ctx, 226, 16, 540, 142, 18);
    ctx.fill();
    ctx.fillStyle = "rgba(9, 9, 11, 0.36)";
    rrect(ctx, 226, 262, 748, 90, 14);
    ctx.fill();
  }
  ctx.restore();
}

/** Draws Studio v3 layout overlays (Scouter HUD, Manga ink, Carddass gold, Cinema). */
function drawLayoutOverlay(
  ctx: SKRSContext2D,
  W: number,
  H: number,
  layout: ProfileCardLayoutId,
  layoutHeader?: string | null,
): void {
  if (layout === "classic" || layout === "cinema") return;
  ctx.save();
  rrect(ctx, 0, 0, W, H, CARD_RADIUS);
  ctx.clip();

  if (layout === "scouter") {
    ctx.fillStyle = "rgba(16, 185, 129, 0.09)";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(52, 211, 153, 0.16)";
    ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 40; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(52, 211, 153, 0.72)";
    ctx.lineWidth = 2.5;
    // Corner HUD brackets
    const b = 26;
    const m = 16;
    for (const [cx, cy, sx, sy] of [
      [m, m, 1, 1],
      [W - m, m, -1, 1],
      [m, H - m, 1, -1],
      [W - m, H - m, -1, -1],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * b);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + sx * b, cy);
      ctx.stroke();
    }
    if (layoutHeader) {
      drawText(ctx, layoutHeader, W - 26, 20, {
        font: ui(700, 10),
        fill: "#34D399",
        align: "right",
        spacing: "2px",
      });
    }
  } else if (layout === "manga") {
    ctx.strokeStyle = "#090807";
    ctx.lineWidth = 10;
    rrect(ctx, 5, 5, W - 10, H - 10, 16);
    ctx.stroke();
    ctx.strokeStyle = "#F5F2EB";
    ctx.lineWidth = 2.5;
    rrect(ctx, 12, 12, W - 24, H - 24, 12);
    ctx.stroke();
  } else if (layout === "carddass") {
    const gold = ctx.createLinearGradient(0, 0, W, H);
    gold.addColorStop(0, "#FEF08A");
    gold.addColorStop(0.5, "#F59E0B");
    gold.addColorStop(1, "#FDE047");
    ctx.strokeStyle = gold;
    ctx.lineWidth = 6;
    rrect(ctx, 6, 6, W - 12, H - 12, 18);
    ctx.stroke();
    ctx.strokeStyle = "rgba(254, 240, 138, 0.5)";
    ctx.lineWidth = 1.5;
    rrect(ctx, 14, 14, W - 28, H - 28, 14);
    ctx.stroke();
    if (layoutHeader) {
      drawText(ctx, layoutHeader, W / 2, 22, {
        font: ui(700, 10),
        fill: "#FEF08A",
        align: "center",
        spacing: "2.4px",
        stroke: { color: "#090807", width: 3 },
      });
    }
  }
  ctx.restore();
}

/** Draws Studio v3 avatar frame decoration around the circular avatar. */
function drawAvatarFrameOverlay(
  ctx: SKRSContext2D,
  cx: number,
  cy: number,
  r: number,
  frame: ProfileAvatarFrameId,
  accent: string,
): void {
  if (frame === "none") return;
  ctx.save();
  if (frame === "dragonball") {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 6;
    ctx.stroke();
    // 4 canonical manga stars at top of the Dragon Ball ring
    for (const angle of [
      -Math.PI / 2 - 0.34,
      -Math.PI / 2 - 0.11,
      -Math.PI / 2 + 0.11,
      -Math.PI / 2 + 0.34,
    ]) {
      const sx = cx + Math.cos(angle) * (r + 6);
      const sy = cy + Math.sin(angle) * (r + 6);
      drawIcon(ctx, "ballStar", sx, sy, 12, "#DC2626", {
        outline: { color: "#131b08", width: 1.5 },
      });
    }
  } else if (frame === "ssj") {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
    ctx.strokeStyle = "#FACC15";
    ctx.lineWidth = 5;
    ctx.shadowColor = "#FACC15";
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 13, 0, Math.PI * 2);
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = "#FEF08A";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (frame === "ultra") {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
    ctx.strokeStyle = "#C084FC";
    ctx.lineWidth = 4.5;
    ctx.shadowColor = "#A855F7";
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 13, 0, Math.PI * 2);
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = "#E9D5FF";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (frame === "scouter") {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
    ctx.strokeStyle = "#34D399";
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    // 4 targeting ticks
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * (r + 2), cy + dy * (r + 2));
      ctx.lineTo(cx + dx * (r + 15), cy + dy * (r + 15));
      ctx.strokeStyle = "#10B981";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else if (frame === "majin") {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = "#EC4899";
    ctx.lineWidth = 5;
    ctx.stroke();
    // Top Majin crest pill
    ctx.beginPath();
    ctx.arc(cx, cy - r - 4, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#18181B";
    ctx.fill();
    ctx.strokeStyle = "#EC4899";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    drawText(ctx, "M", cx, cy - r - 3, {
      font: num(18),
      fill: "#F472B6",
      align: "center",
      baseline: "middle",
    });
  } else if (frame === "hakai") {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = "#A855F7";
    ctx.lineWidth = 5;
    ctx.shadowColor = "#A855F7";
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 13, 0, Math.PI * 2);
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = "#C084FC";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws a custom Kikoha gradient XP gauge with hard drop shadow, specular highlight and glowing tip. */
function drawKikohaGauge(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  stops: readonly [string, string, string],
  ink: string,
): void {
  const r = h / 2;
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.save();
  // Hard Toriyama drop shadow matching `drawGauge`.
  rrect(ctx, x + 3, y + 3, w, h, r);
  ctx.fillStyle = rgba(ink, 0.58);
  ctx.fill();

  rrect(ctx, x, y, w, h, r);
  ctx.fillStyle = "rgba(12, 10, 9, 0.85)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = ink;
  ctx.stroke();

  if (clamped > 0.005) {
    const fillW = Math.max(h, Math.round(w * clamped));
    ctx.save();
    rrect(ctx, x + 2, y + 2, w - 4, h - 4, r - 2);
    ctx.clip();
    const grad = ctx.createLinearGradient(x, y, x + fillW, y);
    grad.addColorStop(0, stops[0]);
    grad.addColorStop(0.75, stops[1]);
    grad.addColorStop(1, stops[2]);
    ctx.fillStyle = grad;
    rrect(ctx, x + 2, y + 2, fillW - 4, h - 4, r - 2);
    ctx.fill();

    // Subtle upper specular highlight band.
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fillRect(x + 2, y + 3, Math.max(0, fillW - 6), Math.max(3, Math.round(h * 0.24)));

    // Glowing energy orb at tip
    const tipX = x + Math.min(w - r, Math.max(r, fillW - r / 2));
    ctx.beginPath();
    ctx.arc(tipX, y + r, r - 3, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.shadowColor = stops[1];
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export async function renderProfileCard(
  input: ProfileCardInput,
  options: RenderOptions = {},
): Promise<RenderedCard> {
  const { width: W, height: H } = PROFILE_CARD_SIZE;
  const { palette, images, locale } = resolveOptions(options);
  const base = defaultTheme(palette);
  const theme: ProfileCardTheme = {
    ...base,
    ...input.theme,
    accent: normalizeHex(input.theme?.accent) ?? base.accent,
    aura: normalizeHex(input.theme?.aura) ?? base.aura,
  };
  const userColor = toHexColor(input.color);
  const progress = input.progress ?? xpProgress(input.xp);
  const { labels } = input;

  const rawStyle = input.style ?? {};
  const layout: ProfileCardLayoutId =
    rawStyle.layout === "scouter" ||
    rawStyle.layout === "manga" ||
    rawStyle.layout === "carddass" ||
    rawStyle.layout === "cinema"
      ? rawStyle.layout
      : "classic";
  const isCinema = layout === "cinema";
  const rawOverlay = normalizeBannerOverlay(rawStyle.bannerOverlay);
  const requestedFilter = (
    input.customBg?.filter && input.customBg.filter !== "none"
      ? input.customBg.filter
      : layout === "manga"
        ? "manga"
        : "none"
  ) as ProfileCardBgFilter;
  const effectiveOverlay: Exclude<ProfileCardBannerOverlayId, "auto"> =
    rawOverlay === "auto"
      ? layout === "manga" || requestedFilter === "manga"
        ? "noir"
        : "theme"
      : rawOverlay;
  const overlayVis = resolveOverlayVisuals(effectiveOverlay, theme, isCinema);
  const isPureNoir = overlayVis.isPureNoir;

  const accent = isPureNoir
    ? "#F4F4F5"
    : layout === "scouter"
      ? "#22C55E"
      : layout === "carddass"
        ? "#FACC15"
        : layout === "manga"
          ? "#F4F4F5"
          : (userColor ?? theme.accent);
  const effectiveAura = isPureNoir ? "#D4D4D8" : (overlayVis.auraColor ?? theme.aura);
  const rankNumberColor = isPureNoir ? "#FFFFFF" : palette.title;
  const avatarFrame: ProfileAvatarFrameId =
    rawStyle.avatarFrame === "dragonball" ||
    rawStyle.avatarFrame === "ssj" ||
    rawStyle.avatarFrame === "ultra" ||
    rawStyle.avatarFrame === "scouter" ||
    rawStyle.avatarFrame === "majin" ||
    rawStyle.avatarFrame === "hakai"
      ? rawStyle.avatarFrame
      : "none";
  const xpGauge: ProfileXpGaugeStyle =
    rawStyle.xpGauge === "kamehameha" ||
    rawStyle.xpGauge === "finalflash" ||
    rawStyle.xpGauge === "galick" ||
    rawStyle.xpGauge === "kaioken"
      ? rawStyle.xpGauge
      : "classic";
  const stickerChips = Array.isArray(rawStyle.stickerChips)
    ? rawStyle.stickerChips.slice(0, 2)
    : [];
  const customStatCells =
    Array.isArray(rawStyle.statCells) && rawStyle.statCells.length === 4
      ? rawStyle.statCells
      : null;
  const quoteText =
    typeof rawStyle.quoteText === "string" && rawStyle.quoteText.trim()
      ? rawStyle.quoteText.trim()
      : null;

  return renderCard(W, H, options, async ({ ctx }) => {
    const [avatar, customBgImage, backdrop, wordmark] = await Promise.all([
      avatarImage(images, input.avatarUrl),
      input.customBg?.imageUrl
        ? images.asset(input.customBg.imageUrl).catch(() => null)
        : Promise.resolve(null),
      loadBackdrop(images, input.frame, input.backgrounds ?? []),
      loadWordmark(images),
    ]);
    const seed = hashSeed(`${input.name}|${input.xp}`);
    const AV = { x: 124, y: 138, r: 80 } as const;

    if (customBgImage && input.customBg) {
      paintShell(ctx, palette, {
        width: W,
        height: H,
        image: null,
        gradient: overlayVis.gradient,
        angle: theme.gradientAngle,
        tint: overlayVis.auraColor ? { color: overlayVis.auraColor, strength: 0.06 } : undefined,
        focal: { x: AV.x, y: AV.y },
        accent,
        seed,
        speedLines: layout === "manga",
      });
      drawCustomCroppedBackground(
        ctx,
        customBgImage,
        W,
        H,
        input.customBg,
        effectiveAura,
        layout === "manga",
        isCinema,
        effectiveOverlay,
        overlayVis,
      );
    } else if (backdrop.image && rawOverlay !== "auto" && rawOverlay !== "theme") {
      // Honor explicit bannerOverlay (noir, none, dark, cinema, blue, crimson, gold, emerald)
      // over theme/shop banner backdrops identically to the site SVG renderer.
      paintShell(ctx, palette, {
        width: W,
        height: H,
        image: null,
        gradient: overlayVis.gradient,
        angle: theme.gradientAngle,
        tint: overlayVis.auraColor ? { color: overlayVis.auraColor, strength: 0.06 } : undefined,
        focal: { x: AV.x, y: AV.y },
        accent,
        seed,
        speedLines: layout === "manga",
      });
      drawCustomCroppedBackground(
        ctx,
        backdrop.image,
        W,
        H,
        {
          imageUrl: "",
          cropX: 50,
          cropY: 50,
          zoom: 1.05,
          opacity: 0.55,
          flipX: false,
          filter: isPureNoir ? "manga" : "none",
        },
        effectiveAura,
        layout === "manga",
        isCinema,
        effectiveOverlay,
        overlayVis,
      );
    } else {
      paintShell(ctx, palette, {
        width: W,
        height: H,
        image: backdrop.image,
        gradient: overlayVis.gradient,
        angle: theme.gradientAngle,
        ...frameOptions(
          backdrop,
          PROFILE_SHADE,
          isCinema ? Math.min(0.42, theme.overlayOpacity ?? 0.42) : theme.overlayOpacity,
        ),
        tint: overlayVis.auraColor
          ? { color: overlayVis.auraColor, strength: theme.tintStrength ?? 0.08 }
          : undefined,
        focal: { x: AV.x, y: AV.y },
        accent,
        seed,
      });
    }

    if (isCinema && !customBgImage && (rawOverlay === "auto" || rawOverlay === "theme")) {
      ctx.save();
      rrect(ctx, 0, 0, W, H, CARD_RADIUS);
      ctx.clip();
      ctx.fillStyle = "rgba(9, 8, 7, 0.54)";
      ctx.fillRect(0, 248, W, H - 248);
      ctx.restore();
    }

    drawLayoutOverlay(ctx, W, H, layout, rawStyle.layoutHeader);

    // Always preserve base Toriyama avatar shadow, Ki aura, and inner ink ring under custom frames.
    drawAvatar(ctx, palette, AV.x, AV.y, AV.r, avatar, {
      ring: accent,
      aura: effectiveAura,
      seed,
      name: input.name,
    });
    drawAvatarFrameOverlay(ctx, AV.x, AV.y, AV.r, avatarFrame, accent);
    const badge = input.badge ? graphemes(input.badge)[0] : null;
    if (badge) {
      const bx = AV.x + AV.r * 0.72;
      const by = AV.y + AV.r * 0.74;
      ctx.beginPath();
      ctx.arc(bx + 2, by + 3, 25, 0, Math.PI * 2);
      ctx.fillStyle = rgba(palette.ink, 0.6);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx, by, 25, 0, Math.PI * 2);
      ctx.fillStyle = mix(palette.card, accent, 0.35);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = palette.ink;
      ctx.stroke();
      drawText(ctx, badge, bx, by + 2, {
        font: ui(500, 26),
        fill: palette.text,
        align: "center",
        baseline: "middle",
      });
    }
    drawWordmark(ctx, wordmark, 40, 280, 168, 0.95);

    const X0 = 238;
    const XR = 960;
    const hasRank = typeof input.rank === "number" && input.rank > 0;

    // Rank, top right.
    let rankWidth = 0;
    if (hasRank) {
      const rankStr = `#${formatInt(input.rank as number, locale)}`;
      ctx.save();
      ctx.font = num(92);
      rankWidth = ctx.measureText(rankStr).width;
      ctx.restore();
      drawText(ctx, shout(labels.rank), XR, 38, {
        font: ui(700, 13),
        fill: palette.text,
        stroke: { color: rgba(palette.ink, 0.85), width: 4 },
        align: "right",
        spacing: "3px",
      });
      drawText(ctx, rankStr, XR, 108, {
        font: num(92),
        fill: rankNumberColor,
        align: "right",
        stroke: { color: palette.ink, width: 8 },
        shadow: { color: rgba(palette.ink, 0.7), dx: 4, dy: 4 },
      });
    }

    // Title, name.
    const nameMax = hasRank ? Math.max(220, XR - X0 - Math.ceil(rankWidth) - 24) : XR - X0;
    if (input.title) {
      drawText(ctx, input.title, X0, 44, {
        font: `italic ${ui(600, 17)}`,
        fill: lighten(accent, 0.45),
        maxWidth: Math.min(420, nameMax),
        stroke: { color: rgba(palette.ink, 0.7), width: 4 },
      });
    }
    const name = shout(input.name);
    const nameSize = fitSize(ctx, name, nameMax, num, 68, 34);
    drawText(ctx, name, X0, 110, {
      font: num(nameSize),
      fill: input.style ? palette.os : lighten(accent, 0.18),
      maxWidth: nameMax,
      stroke: { color: palette.ink, width: 8 },
      shadow: { color: rgba(palette.ink, 0.7), dx: 3, dy: 4 },
    });

    // Race, tier and fusion chips — bounded strictly within XR so long combos never overflow the right frame.
    let chipX = X0;
    const chipY = 124;
    const chip = (text: string, color: string) => {
      const chipOpts = {
        font: ui(700, 14),
        color: lighten(color, 0.5),
        fill: mix(palette.card, color, 0.3),
        line: color,
        spacing: "1px",
        shadow: rgba(palette.ink, 0.6),
      };
      const needed = measureChipWidth(ctx, text, chipOpts);
      if (chipX + needed > XR) return;
      chipX += drawChip(ctx, text, chipX, chipY, chipOpts) + 12;
    };
    if (input.race) {
      const color =
        normalizeHex(input.race.accent) ??
        (input.race.id ? raceAccent(input.race.id) : palette.orange);
      chip(`${input.race.emoji ? `${input.race.emoji} ` : ""}${shout(input.race.label)}`, color);
    }
    if (input.tier)
      chip(shout(input.tier.label), normalizeHex(input.tier.accent) ?? palette.purple);
    if (input.fused) chip(`\u{1F49E} ${shout(labels.fused)}`, palette.pink);
    for (const sc of stickerChips) {
      chip(sc.label, sc.color);
    }

    // Stats panel (4 customizable stats from Studio v3 or default 4 cells).
    const panelY = 166;
    const panelW = XR - X0;
    const cell = panelW / 4;
    if (isCinema) {
      ctx.save();
      rrect(ctx, X0, panelY, panelW, 80, 14);
      ctx.fillStyle = "rgba(15, 13, 11, 0.68)";
      ctx.fill();
      ctx.strokeStyle = rgba(accent, 0.55);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    } else {
      drawPanel(ctx, palette, X0, panelY, panelW, 80, { accent });
    }
    ctx.save();
    ctx.fillStyle = rgba(palette.os, 0.16);
    for (let i = 1; i < 4; i++) ctx.fillRect(X0 + cell * i - 1, panelY + 14, 2, 52);
    ctx.restore();
    if (customStatCells) {
      customStatCells.forEach((st, idx) => {
        drawStat(
          ctx,
          palette,
          st.label,
          st.value,
          X0 + cell * idx,
          panelY,
          cell,
          st.color || palette.text,
          Boolean(st.coin),
        );
      });
    } else {
      drawStat(
        ctx,
        palette,
        labels.level,
        formatInt(progress.level, locale),
        X0,
        panelY,
        cell,
        palette.title,
      );
      drawStat(
        ctx,
        palette,
        labels.zeni,
        formatCompact(input.zeni, locale),
        X0 + cell,
        panelY,
        cell,
        palette.amber,
        true,
      );
      drawStat(
        ctx,
        palette,
        labels.messages,
        formatCompact(input.messages ?? 0, locale),
        X0 + cell * 2,
        panelY,
        cell,
        palette.text,
      );
      drawStat(
        ctx,
        palette,
        labels.power,
        formatCompact(input.xp, locale),
        X0 + cell * 3,
        panelY,
        cell,
        palette.ki,
      );
    }

    // XP gauge (5 Kikoha styles from Studio v3).
    const gaugeY = 282;
    drawText(ctx, shout(labels.experience), X0, gaugeY - 10, {
      font: ui(700, 12),
      fill: palette.muted,
      spacing: "2px",
    });
    const nextLabel = progress.next ? formatCompact(progress.next.xp, locale) : labels.max;
    drawText(ctx, `${formatCompact(input.xp, locale)} / ${nextLabel}`, XR, gaugeY - 8, {
      font: num(26),
      fill: palette.text,
      align: "right",
      stroke: { color: palette.ink, width: 4 },
    });
    const kikohaStops = XP_GAUGE_COLORS[xpGauge];
    if (kikohaStops) {
      drawKikohaGauge(ctx, X0, gaugeY, panelW, 28, progress.ratio, kikohaStops, palette.ink);
    } else {
      drawGauge(ctx, X0, gaugeY, panelW, 28, progress.ratio, {
        fill: accent,
        track: darken(mix(palette.card, accent, 0.2), 0.4),
        ink: palette.ink,
        paper: palette.os,
      });
    }
    const pctLabel = `${Math.round(progress.ratio * 100)}%`;
    if (progress.ratio > 0.12) {
      drawText(ctx, pctLabel, X0 + 16, gaugeY + 15, {
        font: num(22),
        fill: palette.os,
        baseline: "middle",
        stroke: { color: palette.ink, width: 4 },
      });
    } else {
      drawText(ctx, pctLabel, XR - 14, gaugeY + 15, {
        font: num(20),
        fill: palette.muted,
        align: "right",
        baseline: "middle",
        stroke: { color: palette.ink, width: 4 },
      });
    }

    // Footer (canonical Studio quote takes priority over XP progress line).
    const footerLeft = quoteText ?? input.progressLabel;
    if (footerLeft) {
      drawText(ctx, footerLeft, X0, 340, {
        font: quoteText ? `italic ${ui(600, 13)}` : ui(600, 13),
        fill: quoteText ? palette.text : palette.muted,
        maxWidth: 460,
        ...(quoteText ? { stroke: { color: rgba(palette.ink, 0.8), width: 3 } } : {}),
      });
    }
    if (theme.label) {
      drawText(ctx, shout(theme.label), XR, 340, {
        font: ui(700, 11),
        fill: palette.muted,
        stroke: { color: rgba(palette.ink, 0.85), width: 4 },
        align: "right",
        spacing: "1.8px",
        maxWidth: 260,
      });
    }

    finishShell(ctx, palette, W, H, accent);
  });
}
