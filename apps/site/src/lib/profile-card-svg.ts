// SPDX-License-Identifier: Apache-2.0
/**
 * Official 1000x360 Dragon Ball FR profile card & Fusion Duo SVG renderer.
 *
 * Matches the Discord bot's official 1000x360 profile card geometry while
 * adding 5 layouts (classic, scouter, manga, carddass, cinema), 7 avatar
 * frames, 5 SVG image filters + flipX mirror, 5 Kikoha XP gauges, official
 * Kanji/emblem stickers, selectable 4 stats, canonical quotes, and Duo Fusion.
 */
import type { ShenronUser } from "@/lib/shenron";
import {
  CANON_CARD_QUOTES,
  CARD_STICKER_OPTIONS,
  DEFAULT_CARD_STYLE,
  clampCropConfig,
  computeCardImageViewport,
  sanitizeCardStyle,
  type AvatarFrameId,
  type CardBannerOverlayId,
  type CardBgFilter,
  type CardStatKey,
  type ProfileCardStyleConfig,
  type XpGaugeStyle,
} from "@/lib/profile-card-media";

export const PROFILE_CARD_WIDTH = 1000;
export const PROFILE_CARD_HEIGHT = 360;

export interface ProfileCardTheme {
  id: string;
  label: string;
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  accent: string;
  accentSoft: string;
  aura: string;
  bannerPath: string;
}

export const PROFILE_CARD_THEMES: Record<string, ProfileCardTheme> = {
  default: {
    id: "default",
    label: "DB CLASSIC",
    bgStart: "#550000",
    bgMid: "#D67711",
    bgEnd: "#1A0A00",
    accent: "#F3E603",
    accentSoft: "#FBBF24",
    aura: "#D67711",
    bannerPath: "/banners/banner-17.jpg",
  },
  goku: {
    id: "goku",
    label: "SON GOKU",
    bgStart: "#3B0D00",
    bgMid: "#F85B1A",
    bgEnd: "#072083",
    accent: "#F85B1A",
    accentSoft: "#FBBF24",
    aura: "#FA5A1E",
    bannerPath: "/banners/banner-08.jpg",
  },
  vegeta: {
    id: "vegeta",
    label: "PRINCE VEGETA",
    bgStart: "#0A0F3D",
    bgMid: "#2955DC",
    bgEnd: "#181463",
    accent: "#2955DC",
    accentSoft: "#60A5FA",
    aura: "#4169E1",
    bannerPath: "/banners/banner-03.png",
  },
  kaio: {
    id: "kaio",
    label: "KAIO-KEN",
    bgStart: "#4A0000",
    bgMid: "#FA0011",
    bgEnd: "#1A0000",
    accent: "#FA0011",
    accentSoft: "#FB7185",
    aura: "#FF3030",
    bannerPath: "/banners/banner-10.jpg",
  },
  ssj: {
    id: "ssj",
    label: "SUPER SAIYAN",
    bgStart: "#422006",
    bgMid: "#F3A903",
    bgEnd: "#0F0800",
    accent: "#F9EE54",
    accentSoft: "#FDE047",
    aura: "#FFD700",
    bannerPath: "/banners/banner-04.jpg",
  },
  blue: {
    id: "blue",
    label: "SUPER SAIYAN BLUE",
    bgStart: "#001A3D",
    bgMid: "#0369A1",
    bgEnd: "#00091F",
    accent: "#00E5FF",
    accentSoft: "#38BDF8",
    aura: "#00B8FF",
    bannerPath: "/banners/banner-15.jpg",
  },
  rose: {
    id: "rose",
    label: "SUPER SAIYAN ROSÉ",
    bgStart: "#3A0420",
    bgMid: "#9D174D",
    bgEnd: "#0A0208",
    accent: "#FF4FB0",
    accentSoft: "#F472B6",
    aura: "#FF1493",
    bannerPath: "/banners/banner-16.png",
  },
  ultra: {
    id: "ultra",
    label: "ULTRA INSTINCT",
    bgStart: "#000814",
    bgMid: "#475569",
    bgEnd: "#000000",
    accent: "#E5E9F0",
    accentSoft: "#93C5FD",
    aura: "#B4C4DD",
    bannerPath: "/banners/banner-02.jpg",
  },
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function resolveProfileCardTheme(
  rawTheme: string | null | undefined,
  colorOverride?: string | null,
): ProfileCardTheme {
  const clean = (rawTheme ?? "default")
    .trim()
    .toLowerCase()
    .replace(/^card_/, "");
  const base = PROFILE_CARD_THEMES[clean] ?? PROFILE_CARD_THEMES.default!;
  const safeColor = colorOverride?.trim();
  if (safeColor && HEX_COLOR_RE.test(safeColor)) {
    return { ...base, accent: safeColor, aura: safeColor };
  }
  return base;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncate(value: string, max: number): string {
  const clean = value.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

function formatSpacedInt(n: number): string {
  if (!Number.isFinite(n)) return "0";
  return Math.trunc(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

const LARGE_XP_TIERS: ReadonlyArray<{ min: number; suffix: string }> = [
  { min: 1e33, suffix: "Dc" },
  { min: 1e30, suffix: "No" },
  { min: 1e27, suffix: "Oc" },
  { min: 1e24, suffix: "Sp" },
  { min: 1e21, suffix: "Sx" },
  { min: 1e18, suffix: "Qi" },
  { min: 1e15, suffix: "Qa" },
  { min: 1e12, suffix: "Bn" },
  { min: 1e9, suffix: "Md" },
  { min: 1e6, suffix: "M" },
];

function formatCompactBot(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const abs = Math.abs(n);
  for (const tier of LARGE_XP_TIERS) {
    if (abs >= tier.min) {
      return `${(n / tier.min).toFixed(1).replace(".", ",")} ${tier.suffix}`;
    }
  }
  if (abs >= 10_000) return `${(n / 1_000).toFixed(1).replace(".", ",")} k`;
  return formatSpacedInt(n);
}

function xpGaugeStops(style: XpGaugeStyle, theme: ProfileCardTheme): [string, string, string] {
  switch (style) {
    case "kamehameha":
      return ["#0284C7", "#38BDF8", "#E0F2FE"];
    case "finalflash":
      return ["#CA8A04", "#FACC15", "#FEF9C3"];
    case "galick":
      return ["#7E22CE", "#C084FC", "#F3E8FF"];
    case "kaioken":
      return ["#991B1B", "#F43F5E", "#FFE4E6"];
    default:
      return [theme.accent, theme.accentSoft, "#FFFFFF"];
  }
}

function bgFilterDefs(filter: CardBgFilter): string {
  switch (filter) {
    case "manga":
      return `<filter id="bgFx"><feColorMatrix type="saturate" values="0" /><feComponentTransfer><feFuncR type="linear" slope="1.35" intercept="-0.15"/><feFuncG type="linear" slope="1.35" intercept="-0.15"/><feFuncB type="linear" slope="1.35" intercept="-0.15"/></feComponentTransfer></filter>`;
    case "retro":
      return `<filter id="bgFx"><feColorMatrix type="matrix" values="1.15 0.12 0.02 0 0  0.04 1.02 0.04 0 0  0.02 0.06 0.85 0 0.04  0 0 0 1 0"/></filter>`;
    case "blur":
      return `<filter id="bgFx"><feGaussianBlur stdDeviation="3.5"/></filter>`;
    case "aura":
      return `<filter id="bgFx"><feColorMatrix type="saturate" values="0.35"/></filter>`;
    default:
      return "";
  }
}

function avatarFrameMarkup(frame: AvatarFrameId, accent: string, aura: string): string {
  switch (frame) {
    case "dragonball":
      return `
  <circle cx="124" cy="138" r="89" fill="none" stroke="#F97316" stroke-width="5" />
  <circle cx="124" cy="138" r="95" fill="none" stroke="#FDE047" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="14 6" />
  <text x="124" y="54" text-anchor="middle" fill="#EF4444" stroke="#FEF08A" stroke-width="1.5" font-size="16" font-weight="900">★</text>
  <text x="124" y="232" text-anchor="middle" fill="#EF4444" stroke="#FEF08A" stroke-width="1.5" font-size="16" font-weight="900">★</text>`;
    case "ssj":
      return `
  <circle cx="124" cy="138" r="90" fill="none" stroke="#FDE047" stroke-width="4" stroke-opacity="0.85" />
  <path d="M 46 86 L 62 70 L 56 88 L 74 74" fill="none" stroke="#FEF08A" stroke-width="3" stroke-linecap="round" />
  <path d="M 196 72 L 210 86 L 194 94 L 212 108" fill="none" stroke="#FEF08A" stroke-width="3" stroke-linecap="round" />
  <path d="M 42 184 L 58 176 L 50 198 L 68 190" fill="none" stroke="#FACC15" stroke-width="2.5" stroke-linecap="round" />`;
    case "ultra":
      return `
  <circle cx="124" cy="138" r="90" fill="none" stroke="#E2E8F0" stroke-width="3.5" stroke-dasharray="18 6 4 6" />
  <circle cx="124" cy="138" r="96" fill="none" stroke="#93C5FD" stroke-opacity="0.65" stroke-width="2" />
  <circle cx="52" cy="76" r="3" fill="#FFFFFF" /><circle cx="198" cy="84" r="2.5" fill="#93C5FD" />
  <circle cx="44" cy="166" r="2.5" fill="#E0F2FE" /><circle cx="204" cy="182" r="3" fill="#FFFFFF" />`;
    case "scouter":
      return `
  <circle cx="124" cy="138" r="90" fill="none" stroke="#22C55E" stroke-width="2.5" stroke-dasharray="10 5" />
  <line x1="22" y1="138" x2="40" y2="138" stroke="#22C55E" stroke-width="3" />
  <line x1="208" y1="138" x2="226" y2="138" stroke="#22C55E" stroke-width="3" />
  <line x1="124" y1="36" x2="124" y2="54" stroke="#22C55E" stroke-width="3" />
  <line x1="124" y1="222" x2="124" y2="240" stroke="#22C55E" stroke-width="3" />`;
    case "majin":
      return `
  <circle cx="124" cy="138" r="89" fill="none" stroke="#EC4899" stroke-width="4" />
  <rect x="106" y="40" width="36" height="24" rx="8" fill="#18181B" stroke="#EC4899" stroke-width="2" />
  <text x="124" y="58" text-anchor="middle" fill="#F9A8D4" font-family="system-ui, sans-serif" font-size="16" font-weight="900">M</text>`;
    case "hakai":
      return `
  <circle cx="124" cy="138" r="90" fill="none" stroke="#A855F7" stroke-width="5" stroke-opacity="0.85" />
  <circle cx="124" cy="138" r="96" fill="none" stroke="#C084FC" stroke-width="2" stroke-dasharray="8 8" />`;
    default:
      return `<circle cx="124" cy="138" r="87" fill="none" stroke="${aura}" stroke-opacity="0.38" stroke-width="8" />
  <circle cx="124" cy="138" r="83" fill="#090807" stroke="${accent}" stroke-width="4.5" />`;
  }
}

export interface RenderProfileCardCustomBg {
  /** Base64 data URI (`data:image/...;base64,...`) embedded for safe canvas PNG export. */
  imageDataUri: string;
  cropX: number;
  cropY: number;
  zoom: number;
  opacity: number;
  flipX?: boolean;
  filter?: CardBgFilter;
}

export interface RenderProfileCardOptions {
  user: ShenronUser;
  theme?: string | null;
  badge?: string | null;
  title?: string | null;
  color?: string | null;
  rank?: number | null;
  messageCount?: number | null;
  knowledgeScore?: number | null;
  knowledgeRank?: number | null;
  raceLabel?: string | null;
  raceRank?: number | null;
  raceWarRank?: number | null;
  favoriteCharacter?: string | null;
  hatedCharacter?: string | null;
  avatarDataUri?: string | null;
  /** Optional embedded site wordmark logo (`data:image/png;base64,...`) drawn bottom-left like the bot. */
  wordmarkDataUri?: string | null;
  customBg?: RenderProfileCardCustomBg | null;
  style?: Partial<ProfileCardStyleConfig> | null;
}

function resolveOverlayVisuals(
  overlay: Exclude<CardBannerOverlayId, "auto">,
  theme: ProfileCardTheme,
  isCinema: boolean,
): {
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  scrimStops: [string, string, string];
  tintColor: string | null;
  tintOpacity: string;
  auraColor: string | null;
  isPureNoir: boolean;
} {
  switch (overlay) {
    case "none":
      return {
        bgStart: "#09090B",
        bgMid: "#141418",
        bgEnd: "#050507",
        scrimStops: ["0.18", "0.08", "0.26"],
        tintColor: null,
        tintOpacity: "0",
        auraColor: null,
        isPureNoir: false,
      };
    case "noir":
      return {
        bgStart: "#08080A",
        bgMid: "#18181B",
        bgEnd: "#040406",
        scrimStops: ["0.42", "0.28", "0.56"],
        tintColor: null,
        tintOpacity: "0",
        auraColor: null,
        isPureNoir: true,
      };
    case "dark":
      return {
        bgStart: "#09090B",
        bgMid: "#141418",
        bgEnd: "#050507",
        scrimStops: ["0.58", "0.44", "0.68"],
        tintColor: null,
        tintOpacity: "0",
        auraColor: null,
        isPureNoir: false,
      };
    case "cinema":
      return {
        bgStart: "#09090B",
        bgMid: "#141418",
        bgEnd: "#050507",
        scrimStops: ["0.26", "0.14", "0.46"],
        tintColor: null,
        tintOpacity: "0",
        auraColor: null,
        isPureNoir: false,
      };
    case "blue":
      return {
        bgStart: "#031629",
        bgMid: "#0C4A6E",
        bgEnd: "#040B14",
        scrimStops: ["0.44", "0.32", "0.58"],
        tintColor: "#0EA5E9",
        tintOpacity: "0.24",
        auraColor: "#38BDF8",
        isPureNoir: false,
      };
    case "crimson":
      return {
        bgStart: "#28060A",
        bgMid: "#7F1D1D",
        bgEnd: "#0E0305",
        scrimStops: ["0.44", "0.32", "0.58"],
        tintColor: "#EF4444",
        tintOpacity: "0.24",
        auraColor: "#F87171",
        isPureNoir: false,
      };
    case "gold":
      return {
        bgStart: "#291A03",
        bgMid: "#92400E",
        bgEnd: "#0D0802",
        scrimStops: ["0.44", "0.32", "0.58"],
        tintColor: "#F59E0B",
        tintOpacity: "0.24",
        auraColor: "#FACC15",
        isPureNoir: false,
      };
    case "emerald":
      return {
        bgStart: "#022115",
        bgMid: "#065F46",
        bgEnd: "#020F0A",
        scrimStops: ["0.44", "0.32", "0.58"],
        tintColor: "#10B981",
        tintOpacity: "0.24",
        auraColor: "#34D399",
        isPureNoir: false,
      };
    case "theme":
    default:
      return {
        bgStart: theme.bgStart,
        bgMid: theme.bgMid,
        bgEnd: theme.bgEnd,
        scrimStops: isCinema ? ["0.32", "0.20", "0.50"] : ["0.56", "0.42", "0.66"],
        tintColor: null,
        tintOpacity: "0",
        auraColor: theme.aura,
        isPureNoir: false,
      };
  }
}

export function renderOfficialProfileCardSvg(opts: RenderProfileCardOptions): string {
  const { user } = opts;
  const style = sanitizeCardStyle(opts.style ?? DEFAULT_CARD_STYLE);
  const theme = resolveProfileCardTheme(
    opts.theme ?? user.equipped?.card,
    opts.color ?? user.equipped?.color,
  );

  const isScouter = style.layout === "scouter";
  const isManga = style.layout === "manga";
  const isCarddass = style.layout === "carddass";
  const isCinema = style.layout === "cinema";

  const requestedFilter: CardBgFilter = opts.customBg?.filter ?? (isManga ? "manga" : "none");
  const effectiveOverlay: Exclude<CardBannerOverlayId, "auto"> =
    style.bannerOverlay === "auto"
      ? isManga || requestedFilter === "manga"
        ? "noir"
        : "theme"
      : style.bannerOverlay;
  const overlayVis = resolveOverlayVisuals(effectiveOverlay, theme, isCinema);
  const isPureNoir = overlayVis.isPureNoir;

  const effectiveAccent = isPureNoir
    ? "#F4F4F5"
    : isScouter
      ? "#22C55E"
      : isCarddass
        ? "#FACC15"
        : isManga
          ? "#F4F4F5"
          : theme.accent;
  const effectiveAccentSoft = isPureNoir ? "#E4E4E7" : theme.accentSoft;
  const effectiveAuraRing = isPureNoir ? "#D4D4D8" : (overlayVis.auraColor ?? effectiveAccent);
  const rankNumberColor = isPureNoir ? "#FFFFFF" : "#FDE047";

  const rawUsername = truncate(user.username || "Guerrier DBFR", 22);
  const displayUsername = rawUsername.toUpperCase();
  const initial = escapeXml((rawUsername.charAt(0) || "D").toUpperCase());
  const roleName = user.topRole?.name?.trim()
    ? truncate(user.topRole.name, 24).toUpperCase()
    : null;
  const roleColor =
    user.topRole?.color && HEX_COLOR_RE.test(user.topRole.color)
      ? user.topRole.color
      : effectiveAccent;
  const equippedTitle = (opts.title ?? user.equipped?.title)?.trim() || null;
  const equippedBadge = (opts.badge ?? user.equipped?.badge)?.trim() || null;
  const badgeGlyph = equippedBadge
    ? (equippedBadge.match(/[\u3400-\u9FFF]/)?.[0] ?? Array.from(equippedBadge)[0] ?? "★")
    : null;

  const level = Math.max(0, Math.trunc(user.level || 0));
  const xp = Math.max(0, Math.trunc(user.xp || 0));
  const zeni = Math.max(0, Math.trunc(user.zeni || 0));
  const achCount = user.achievements?.length ?? 0;
  const invCount = user.inventory?.length ?? 0;

  const resolveStat = (key: CardStatKey): { label: string; value: string; color: string } => {
    const mono = isPureNoir;
    switch (key) {
      case "level":
        return { label: "NIVEAU", value: String(level), color: mono ? "#FFFFFF" : "#FDE047" };
      case "zeni":
        return {
          label: "ZÉNI",
          value: `${formatCompactBot(zeni)} Ƶ`,
          color: mono ? "#E4E4E7" : "#FBBF24",
        };
      case "messages":
        return typeof opts.messageCount === "number"
          ? { label: "MESSAGES", value: formatCompactBot(opts.messageCount), color: "#FFFFFF" }
          : { label: "SUCCÈS", value: formatCompactBot(achCount), color: "#FFFFFF" };
      case "ki":
        return {
          label: "NIVEAU DE KI",
          value: formatCompactBot(xp),
          color: mono ? "#D4D4D8" : "#38BDF8",
        };
      case "achievements":
        return {
          label: "SUCCÈS",
          value: formatCompactBot(achCount),
          color: mono ? "#E4E4E7" : "#F472B6",
        };
      case "inventory":
        return {
          label: "COLLECTION",
          value: formatCompactBot(invCount),
          color: mono ? "#D4D4D8" : "#A78BFA",
        };
      case "rank":
        return {
          label: "RANG",
          value: opts.rank ? `#${formatSpacedInt(opts.rank)}` : "—",
          color: mono ? "#FFFFFF" : "#FDE047",
        };
      case "knowledgeScore":
        return {
          label: "EXAMEN DB",
          value:
            typeof opts.knowledgeScore === "number" && opts.knowledgeScore > 0
              ? `${opts.knowledgeScore.toFixed(1)}/10`
              : "—",
          color: mono ? "#FFFFFF" : "#F59E0B",
        };
      case "knowledgeRank":
        return {
          label: "RANG SAVOIR",
          value: opts.knowledgeRank ? `#${formatSpacedInt(opts.knowledgeRank)}` : "—",
          color: mono ? "#E4E4E7" : "#34D399",
        };
      case "race":
        return {
          label: "RACE",
          value: opts.raceLabel ? truncate(opts.raceLabel, 15) : "—",
          color: mono ? "#FFFFFF" : "#FB923C",
        };
      case "raceRank": {
        const rankVal = opts.raceRank
          ? opts.raceLabel
            ? `#${formatSpacedInt(opts.raceRank)} ${truncate(opts.raceLabel, 9)}`
            : `#${formatSpacedInt(opts.raceRank)}`
          : opts.raceWarRank
            ? `#${formatSpacedInt(opts.raceWarRank)} Clan`
            : "—";
        return {
          label: "RANG RACE",
          value: truncate(rankVal, 15),
          color: mono ? "#E4E4E7" : "#C084FC",
        };
      }
      case "favCharacter":
        return {
          label: "PERSO PRÉFÉRÉ",
          value: opts.favoriteCharacter ? truncate(opts.favoriteCharacter, 15) : "—",
          color: mono ? "#FFFFFF" : "#FACC15",
        };
      case "hatedCharacter":
        return {
          label: "PERSO DÉTESTÉ",
          value: opts.hatedCharacter ? truncate(opts.hatedCharacter, 15) : "—",
          color: mono ? "#D4D4D8" : "#F87171",
        };
    }
  };

  const ratio = user.xpProgress
    ? Math.min(
        1,
        Math.max(
          0,
          typeof user.xpProgress.ratio === "number"
            ? user.xpProgress.ratio
            : user.xpProgress.current / Math.max(1, user.xpProgress.nextLevelXp),
        ),
      )
    : 1;
  const pct = Math.round(ratio * 100);

  const X0 = 238;
  const XR = 960;
  const panelW = XR - X0;
  const cellW = panelW / 4;
  const gaugeW = Math.max(14, Math.round(panelW * ratio));

  const nextLabel = user.xpProgress ? formatCompactBot(user.xpProgress.nextLevelXp) : "MAX";
  const quoteEntry = style.quoteId ? CANON_CARD_QUOTES.find((q) => q.id === style.quoteId) : null;
  const progressFooter = quoteEntry
    ? truncate(quoteEntry.text, 56)
    : user.xpProgress
      ? `${formatSpacedInt(Math.max(0, user.xpProgress.needed))} XP avant le niveau ${user.xpProgress.nextLevel}`
      : "Niveau maximum atteint";

  const hasRank = typeof opts.rank === "number" && opts.rank > 0;
  const nameFontSize = displayUsername.length > 16 ? 40 : displayUsername.length > 11 ? 48 : 54;

  // Chips row
  const chips: Array<{ label: string; color: string }> = [];
  if (roleName) chips.push({ label: roleName, color: roleColor });
  if (user.fusion) {
    chips.push({
      label: truncate(`✦ FUSION · ${user.fusion.partnerName.toUpperCase()}`, 28),
      color: "#EC4899",
    });
  }

  let chipCursor = X0;
  const chipsMarkup = chips
    .map((c) => {
      const w = Math.min(320, Math.max(96, 28 + c.label.length * 8.2));
      const x = chipCursor;
      chipCursor += w + 10;
      return `<rect x="${x}" y="124" width="${Math.round(w)}" height="26" rx="13" fill="#12100E" fill-opacity="0.80" stroke="${c.color}" stroke-width="1.5" />
    <text x="${Math.round(x + w / 2)}" y="141" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="12" font-weight="800" letter-spacing="0.8">${escapeXml(c.label)}</text>`;
    })
    .join("\n  ");

  const activeFilter: CardBgFilter =
    isPureNoir && requestedFilter === "none" ? "manga" : requestedFilter;
  const filterDef = bgFilterDefs(activeFilter);
  const filterAttr = filterDef ? ' filter="url(#bgFx)"' : "";

  const bgMarkup = opts.customBg?.imageDataUri
    ? (() => {
        const clamped = clampCropConfig(opts.customBg);
        const vp = computeCardImageViewport(
          clamped.cropX,
          clamped.cropY,
          clamped.zoom,
          PROFILE_CARD_WIDTH,
          PROFILE_CARD_HEIGHT,
        );
        const opacity =
          isCinema || effectiveOverlay === "none" || effectiveOverlay === "cinema"
            ? Math.min(0.92, clamped.opacity + 0.22)
            : clamped.opacity;
        const flipAttr = clamped.flipX
          ? ` transform="translate(${PROFILE_CARD_WIDTH}, 0) scale(-1, 1)"`
          : "";
        const tintLayer = overlayVis.tintColor
          ? `<rect width="1000" height="360" fill="${overlayVis.tintColor}" fill-opacity="${overlayVis.tintOpacity}" />`
          : activeFilter === "aura" && !isPureNoir
            ? `<rect width="1000" height="360" fill="${theme.aura}" fill-opacity="0.28" />`
            : "";
        const readabilityLayer =
          effectiveOverlay === "none"
            ? `<rect x="226" y="262" width="748" height="90" rx="14" fill="#09090B" fill-opacity="0.24" />`
            : isCinema || effectiveOverlay === "cinema"
              ? `<rect x="0" y="248" width="1000" height="112" fill="#09090B" fill-opacity="0.54" />`
              : `<rect x="226" y="16" width="540" height="142" rx="18" fill="#09090B" fill-opacity="0.30" />
    <rect x="226" y="262" width="748" height="90" rx="14" fill="#09090B" fill-opacity="0.36" />`;
        return `
  <!-- Full-bleed Background Artwork (Theme Banner or Cropped Episode/Databook) -->
  <g clip-path="url(#cardClip)">
    <g${flipAttr}>
      <image href="${escapeXml(opts.customBg.imageDataUri)}" x="${vp.x}" y="${vp.y}" width="${vp.width}" height="${vp.height}" preserveAspectRatio="xMidYMid slice" opacity="${opacity}"${filterAttr} />
    </g>
    ${tintLayer}
    <rect width="1000" height="360" fill="url(#shadeScrim)" />
    ${readabilityLayer}
  </g>`;
      })()
    : "";

  const layoutOverlay = isScouter
    ? `
  <!-- Scouter Tactical HUD Overlay -->
  <rect width="1000" height="360" rx="20" fill="url(#scouterGrid)" />
  <rect width="1000" height="360" rx="20" fill="#052E16" fill-opacity="0.22" />
  <text x="238" y="24" fill="#4ADE80" font-family="ui-monospace, SFMono-Regular, monospace" font-size="10" font-weight="700" letter-spacing="2.5">SCOUTER MODEL-IV · SIGNAL VERROUILLÉ · KI ${escapeXml(formatCompactBot(xp))}</text>`
    : isManga
      ? `
  <!-- Manga Screentone & Onomatopoeia Overlay -->
  <rect width="1000" height="360" rx="20" fill="url(#mangaDots)" />
  <text x="945" y="158" text-anchor="end" fill="#FFFFFF" fill-opacity="0.10" font-family="system-ui, sans-serif" font-size="56" font-weight="900">ゴゴゴ</text>`
      : isCarddass
        ? `
  <!-- Carddass Collector Holographic Trim & Prestige Stars -->
  <rect x="14" y="14" width="972" height="332" rx="12" fill="none" stroke="#FDE047" stroke-opacity="0.55" stroke-width="2" />
  <text x="238" y="24" fill="#FDE047" font-family="ui-monospace, SFMono-Regular, monospace" font-size="10" font-weight="800" letter-spacing="2">CARDDASS SUPER BATTLE · NO. ${hasRank ? String(opts.rank).padStart(3, "0") : "000"} · ${"★".repeat(Math.min(7, Math.max(1, Math.ceil(level / 4))))}</text>`
        : "";

  const avatarMarkup = opts.avatarDataUri
    ? `<image href="${escapeXml(opts.avatarDataUri)}" x="44" y="58" width="160" height="160" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatarCircleClip)" />`
    : `<circle cx="124" cy="138" r="80" fill="#18181B" />
       <text x="124" y="164" text-anchor="middle" fill="${effectiveAccent}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="72" font-weight="900">${initial}</text>`;

  const badgeMarkup = badgeGlyph
    ? `
  <circle cx="184" cy="200" r="24" fill="#000000" fill-opacity="0.55" />
  <circle cx="182" cy="197" r="24" fill="#1A1613" stroke="${effectiveAccent}" stroke-width="3" />
  <text x="182" y="205" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="22" font-weight="800">${escapeXml(badgeGlyph)}</text>`
    : "";

  const stickersMarkup = style.stickers
    .map((sid, idx) => {
      const def = CARD_STICKER_OPTIONS.find((s) => s.id === sid);
      if (!def) return "";
      const cx = idx === 0 ? 790 : 842;
      const cy = 136;
      return `<g transform="translate(${cx}, ${cy})">
    <circle r="18" fill="#0B0A09" fill-opacity="0.82" stroke="${def.color}" stroke-width="2" />
    <text y="6" text-anchor="middle" fill="${def.color}" font-family="system-ui, sans-serif" font-size="${def.glyph.length > 2 ? 9 : 16}" font-weight="900">${escapeXml(def.glyph)}</text>
  </g>`;
    })
    .join("\n  ");

  const [xpC1, xpC2, xpC3] =
    isPureNoir && style.xpGauge === "classic"
      ? (["#71717A", "#E4E4E7", "#FFFFFF"] as [string, string, string])
      : xpGaugeStops(style.xpGauge, theme);
  const stats = style.stats.map(resolveStat);

  const statsCellsMarkup = stats
    .map((st, idx) => {
      const cx = X0 + cellW * (idx + 0.5);
      const valLen = st.value.length;
      const valFontSize = valLen <= 8 ? 30 : valLen <= 11 ? 22 : valLen <= 14 ? 18 : 15;
      const valY = valLen <= 8 ? 232 : 229;
      return `
  <text x="${cx}" y="191" text-anchor="middle" fill="#A1A1AA" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="11" font-weight="800" letter-spacing="1.4">${escapeXml(st.label)}</text>
  <text x="${cx}" y="${valY}" text-anchor="middle" fill="${st.color}" stroke="#090807" stroke-width="3.5" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="${valFontSize}" font-weight="900">${escapeXml(st.value)}</text>`;
    })
    .join("");

  const avatarAuraDef = overlayVis.auraColor
    ? `<radialGradient id="avatarAura" cx="12.4%" cy="38.3%" r="28%">
      <stop offset="0%" stop-color="${overlayVis.auraColor}" stop-opacity="0.44" />
      <stop offset="65%" stop-color="${overlayVis.auraColor}" stop-opacity="0.10" />
      <stop offset="100%" stop-color="${overlayVis.auraColor}" stop-opacity="0" />
    </radialGradient>`
    : "";
  const avatarAuraRect = overlayVis.auraColor
    ? `<rect width="1000" height="360" rx="20" fill="url(#avatarAura)" />`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="360" viewBox="0 0 1000 360" role="img" aria-label="Carte officielle de ${escapeXml(rawUsername)}">
  <defs>
    ${filterDef}
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${overlayVis.bgStart}" />
      <stop offset="52%" stop-color="${overlayVis.bgMid}" />
      <stop offset="100%" stop-color="${overlayVis.bgEnd}" />
    </linearGradient>
    <linearGradient id="shadeScrim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#09090B" stop-opacity="${overlayVis.scrimStops[0]}" />
      <stop offset="50%" stop-color="#09090B" stop-opacity="${overlayVis.scrimStops[1]}" />
      <stop offset="100%" stop-color="#09090B" stop-opacity="${overlayVis.scrimStops[2]}" />
    </linearGradient>
    ${avatarAuraDef}
    <linearGradient id="xpFill" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${xpC1}" />
      <stop offset="78%" stop-color="${xpC2}" />
      <stop offset="100%" stop-color="${xpC3}" />
    </linearGradient>
    <pattern id="scouterGrid" width="28" height="28" patternUnits="userSpaceOnUse">
      <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#22C55E" stroke-opacity="0.14" stroke-width="1" />
    </pattern>
    <pattern id="mangaDots" width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1" fill="#FFFFFF" fill-opacity="0.06" />
    </pattern>
    <clipPath id="cardClip">
      <rect width="1000" height="360" rx="20" />
    </clipPath>
    <clipPath id="avatarCircleClip">
      <circle cx="124" cy="138" r="80" />
    </clipPath>
  </defs>

  <!-- Base Gradient + Artwork + Optional Overlay Aura -->
  <rect width="1000" height="360" rx="20" fill="url(#bgGrad)" />${bgMarkup}
  ${layoutOverlay}
  ${avatarAuraRect}

  <!-- Outer Shell Border -->
  <rect x="6" y="6" width="988" height="348" rx="16" fill="none" stroke="${effectiveAccent}" stroke-opacity="0.80" stroke-width="${isManga ? "4" : "2.5"}" />
  <rect x="12" y="12" width="976" height="336" rx="12" fill="none" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1" />

  <!-- Circular Avatar & Theme Frame -->
  ${avatarFrameMarkup(style.avatarFrame, effectiveAccent, effectiveAuraRing)}
  ${avatarMarkup}
  ${badgeMarkup}

  <!-- Wordmark Logo Bottom-Left (matches bot drawWordmark at x=40, y=280, w=168) -->
  ${
    opts.wordmarkDataUri
      ? `<image href="${escapeXml(opts.wordmarkDataUri)}" x="40" y="268" width="168" height="68" preserveAspectRatio="xMidYMid meet" opacity="0.95" />`
      : `<text x="124" y="294" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="16" font-weight="900" letter-spacing="2.2">DRAGON BALL</text>
  <text x="124" y="314" text-anchor="middle" fill="${effectiveAccent}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="800" letter-spacing="4">FRANCE</text>`
  }

  <!-- Rank Top-Right -->
  ${
    hasRank
      ? `<text x="${XR}" y="38" text-anchor="end" fill="#F4F4F5" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="13" font-weight="800" letter-spacing="3">RANG</text>
  <text x="${XR}" y="106" text-anchor="end" fill="${rankNumberColor}" stroke="#090807" stroke-width="6" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="72" font-weight="900">#${formatSpacedInt(opts.rank!)}</text>`
      : ""
  }

  <!-- Equipped Title & Uppercase Username -->
  ${
    equippedTitle
      ? `<text x="${X0}" y="44" fill="${effectiveAccentSoft}" stroke="#090807" stroke-width="3.5" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="17" font-style="italic" font-weight="700">${escapeXml(truncate(equippedTitle, 36))}</text>`
      : ""
  }
  <text x="${X0}" y="106" fill="#FFFFFF" stroke="#090807" stroke-width="6.5" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="${nameFontSize}" font-weight="900" letter-spacing="-0.5">${escapeXml(displayUsername)}</text>

  <!-- Role, Fusion Chips & Kanji Stickers -->
  ${chipsMarkup}
  ${stickersMarkup}

  <!-- 4-Column Stats Panel -->
  <rect x="${X0}" y="166" width="${panelW}" height="80" rx="14" fill="#0F0D0B" fill-opacity="${isCinema ? "0.68" : "0.82"}" stroke="${effectiveAccent}" stroke-opacity="0.50" stroke-width="1.5" />
  <line x1="${X0 + cellW}" y1="180" x2="${X0 + cellW}" y2="232" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5" />
  <line x1="${X0 + cellW * 2}" y1="180" x2="${X0 + cellW * 2}" y2="232" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5" />
  <line x1="${X0 + cellW * 3}" y1="180" x2="${X0 + cellW * 3}" y2="232" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5" />
  ${statsCellsMarkup}

  <!-- XP Gauge -->
  <text x="${X0}" y="272" fill="#D4D4D8" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="12" font-weight="800" letter-spacing="2">EXPÉRIENCE</text>
  <text x="${XR}" y="274" text-anchor="end" fill="#FFFFFF" stroke="#090807" stroke-width="3" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="20" font-weight="900">${escapeXml(formatCompactBot(xp))} / ${escapeXml(nextLabel)}</text>
  <rect x="${X0}" y="282" width="${panelW}" height="28" rx="14" fill="#14110E" stroke="#090807" stroke-width="2.5" />
  <rect x="${X0}" y="282" width="${gaugeW}" height="28" rx="14" fill="url(#xpFill)" />
  ${
    style.xpGauge !== "classic" && gaugeW > 24
      ? `<circle cx="${X0 + gaugeW - 10}" cy="296" r="11" fill="#FFFFFF" fill-opacity="0.72" />`
      : ""
  }
  ${
    ratio > 0.12
      ? `<text x="${X0 + 16}" y="301" fill="#FFFFFF" stroke="#090807" stroke-width="3.5" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="17" font-weight="900">${pct}%</text>`
      : ""
  }

  <!-- Footer -->
  <text x="${X0}" y="340" fill="#D4D4D8" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="13" font-weight="600">${escapeXml(progressFooter)}</text>
  <text x="${XR}" y="340" text-anchor="end" fill="#D4D4D8" stroke="#090807" stroke-width="3" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="11" font-weight="800" letter-spacing="1.8">${escapeXml(theme.label)}</text>
</svg>`;
}

/**
 * Renders a 1000x360 Duo Fusion card uniting both fused warriors side-by-side
 * with Potara/Metamol lightning clash and combined stats.
 */
export function renderFusionDuoCardSvg(opts: {
  user: ShenronUser;
  partner: ShenronUser;
  userAvatarDataUri?: string | null;
  partnerAvatarDataUri?: string | null;
  customBg?: RenderProfileCardCustomBg | null;
}): string {
  const nameA = truncate(opts.user.username || "Guerrier A", 18).toUpperCase();
  const nameB = truncate(opts.partner.username || "Guerrier B", 18).toUpperCase();
  const initA = escapeXml(nameA.charAt(0) || "A");
  const initB = escapeXml(nameB.charAt(0) || "B");
  const totalXp = Math.max(0, (opts.user.xp || 0) + (opts.partner.xp || 0));
  const totalZeni = Math.max(0, (opts.user.zeni || 0) + (opts.partner.zeni || 0));
  const totalLvl = Math.max(0, (opts.user.level || 0) + (opts.partner.level || 0));

  const bgLayer = opts.customBg?.imageDataUri
    ? `<g clip-path="url(#fusionClip)"><image href="${escapeXml(opts.customBg.imageDataUri)}" x="0" y="0" width="1000" height="360" preserveAspectRatio="xMidYMid slice" opacity="0.38" /></g>`
    : "";

  const avA = opts.userAvatarDataUri
    ? `<image href="${escapeXml(opts.userAvatarDataUri)}" x="72" y="88" width="160" height="160" preserveAspectRatio="xMidYMid slice" clip-path="url(#clipAvA)" />`
    : `<circle cx="152" cy="168" r="80" fill="#18181B" /><text x="152" y="192" text-anchor="middle" fill="#F97316" font-size="68" font-weight="900">${initA}</text>`;

  const avB = opts.partnerAvatarDataUri
    ? `<image href="${escapeXml(opts.partnerAvatarDataUri)}" x="768" y="88" width="160" height="160" preserveAspectRatio="xMidYMid slice" clip-path="url(#clipAvB)" />`
    : `<circle cx="848" cy="168" r="80" fill="#18181B" /><text x="848" y="192" text-anchor="middle" fill="#E879F9" font-size="68" font-weight="900">${initB}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="360" viewBox="0 0 1000 360" role="img" aria-label="Carte Duo Fusion ${escapeXml(nameA)} x ${escapeXml(nameB)}">
  <defs>
    <linearGradient id="fusionBg" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#2A1205" />
      <stop offset="50%" stop-color="#1E0B2C" />
      <stop offset="100%" stop-color="#3B0734" />
    </linearGradient>
    <radialGradient id="clashGlow" cx="50%" cy="46%" r="36%">
      <stop offset="0%" stop-color="#FDE047" stop-opacity="0.45" />
      <stop offset="50%" stop-color="#E879F9" stop-opacity="0.18" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </radialGradient>
    <clipPath id="fusionClip"><rect width="1000" height="360" rx="20" /></clipPath>
    <clipPath id="clipAvA"><circle cx="152" cy="168" r="80" /></clipPath>
    <clipPath id="clipAvB"><circle cx="848" cy="168" r="80" /></clipPath>
  </defs>

  <rect width="1000" height="360" rx="20" fill="url(#fusionBg)" />
  ${bgLayer}
  <rect width="1000" height="360" rx="20" fill="url(#clashGlow)" />
  <rect x="6" y="6" width="988" height="348" rx="16" fill="none" stroke="#E879F9" stroke-width="2.5" stroke-opacity="0.85" />

  <!-- Potara / Metamol Energy Clash -->
  <path d="M 500 26 L 478 130 L 522 146 L 482 252 L 520 268 L 496 340" fill="none" stroke="#FEF08A" stroke-width="3.5" stroke-opacity="0.7" />
  <text x="500" y="54" text-anchor="middle" fill="#FDE047" font-family="ui-monospace, monospace" font-size="13" font-weight="800" letter-spacing="4">✦ CARTE DUO FUSION · DRAGON BALL FRANCE ✦</text>

  <!-- Left Warrior -->
  <circle cx="152" cy="168" r="85" fill="#090807" stroke="#F97316" stroke-width="5" />
  ${avA}
  <text x="152" y="286" text-anchor="middle" fill="#FFFFFF" stroke="#090807" stroke-width="4" paint-order="stroke" font-family="system-ui, sans-serif" font-size="22" font-weight="900">${escapeXml(nameA)}</text>
  <text x="152" y="310" text-anchor="middle" fill="#FDBA74" font-family="ui-monospace, monospace" font-size="13" font-weight="700">NIV. ${opts.user.level || 0}</text>

  <!-- Right Warrior -->
  <circle cx="848" cy="168" r="85" fill="#090807" stroke="#E879F9" stroke-width="5" />
  ${avB}
  <text x="848" y="286" text-anchor="middle" fill="#FFFFFF" stroke="#090807" stroke-width="4" paint-order="stroke" font-family="system-ui, sans-serif" font-size="22" font-weight="900">${escapeXml(nameB)}</text>
  <text x="848" y="310" text-anchor="middle" fill="#F5D0FE" font-family="ui-monospace, monospace" font-size="13" font-weight="700">NIV. ${opts.partner.level || 0}</text>

  <!-- Center Combined Power Panel -->
  <rect x="292" y="96" width="416" height="176" rx="18" fill="#0B090C" fill-opacity="0.82" stroke="#FDE047" stroke-opacity="0.55" stroke-width="1.8" />
  <text x="500" y="128" text-anchor="middle" fill="#E879F9" font-family="ui-monospace, monospace" font-size="12" font-weight="800" letter-spacing="3">PUISSANCE FUSIONNÉE</text>
  <text x="500" y="176" text-anchor="middle" fill="#FDE047" stroke="#090807" stroke-width="4" paint-order="stroke" font-family="system-ui, sans-serif" font-size="42" font-weight="900">${escapeXml(formatCompactBot(totalXp))} KI</text>
  <line x1="330" y1="196" x2="670" y2="196" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5" />
  <text x="415" y="226" text-anchor="middle" fill="#A1A1AA" font-family="system-ui, sans-serif" font-size="11" font-weight="800">NIVEAU CUMULÉ</text>
  <text x="415" y="254" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="24" font-weight="900">${totalLvl}</text>
  <text x="585" y="226" text-anchor="middle" fill="#A1A1AA" font-family="system-ui, sans-serif" font-size="11" font-weight="800">ZÉNIS CUMULÉS</text>
  <text x="585" y="254" text-anchor="middle" fill="#FBBF24" font-family="system-ui, sans-serif" font-size="24" font-weight="900">${escapeXml(formatCompactBot(totalZeni))} Ƶ</text>
</svg>`;
}
