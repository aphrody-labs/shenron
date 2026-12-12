// SPDX-License-Identifier: Apache-2.0
/**
 * Official 1000x360 Dragon Ball FR profile card SVG renderer.
 *
 * Matches the exact geometry, palette, and visual model of the Discord bot's
 * profile card (`apps/bot/src/render/cards/profile.ts`: 1000x360, circular
 * avatar at (124, 138, r=80), title + uppercase name, role/fusion chips,
 * 4-column stats panel, XP gauge, and full-bleed background artwork).
 */
import type { ShenronUser } from "@/lib/shenron";
import { clampCropConfig, computeCardImageViewport } from "@/lib/profile-card-media";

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

function formatCompactBot(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace(".", ",")} Md`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(".", ",")} M`;
  if (abs >= 10_000) return `${(n / 1_000).toFixed(1).replace(".", ",")} k`;
  return formatSpacedInt(n);
}

export interface RenderProfileCardCustomBg {
  /** Base64 data URI (`data:image/...;base64,...`) embedded for safe canvas PNG export. */
  imageDataUri: string;
  cropX: number;
  cropY: number;
  zoom: number;
  opacity: number;
}

export interface RenderProfileCardOptions {
  user: ShenronUser;
  theme?: string | null;
  badge?: string | null;
  title?: string | null;
  color?: string | null;
  /** Optional server rank (e.g. `#1`), rendered top-right like the Discord bot card. */
  rank?: number | null;
  /** Optional message count for the 3rd stat column (falls back to achievements count). */
  messageCount?: number | null;
  /** Optional embedded `data:image/...;base64,...` avatar so `<img src="...svg">` renders it cleanly. */
  avatarDataUri?: string | null;
  /** Optional cropped episode frame / databook cover / theme banner image. */
  customBg?: RenderProfileCardCustomBg | null;
}

export function renderOfficialProfileCardSvg(opts: RenderProfileCardOptions): string {
  const { user } = opts;
  const theme = resolveProfileCardTheme(
    opts.theme ?? user.equipped?.card,
    opts.color ?? user.equipped?.color,
  );

  const rawUsername = truncate(user.username || "Guerrier DBFR", 22);
  const displayUsername = rawUsername.toUpperCase();
  const initial = escapeXml((rawUsername.charAt(0) || "D").toUpperCase());
  const roleName = user.topRole?.name?.trim()
    ? truncate(user.topRole.name, 24).toUpperCase()
    : null;
  const roleColor =
    user.topRole?.color && HEX_COLOR_RE.test(user.topRole.color)
      ? user.topRole.color
      : theme.accent;
  const equippedTitle = (opts.title ?? user.equipped?.title)?.trim() || null;
  const equippedBadge = (opts.badge ?? user.equipped?.badge)?.trim() || null;
  const badgeGlyph = equippedBadge
    ? (equippedBadge.match(/[\u3400-\u9FFF]/)?.[0] ?? Array.from(equippedBadge)[0] ?? "★")
    : null;

  const level = Math.max(0, Math.trunc(user.level || 0));
  const xp = Math.max(0, Math.trunc(user.xp || 0));
  const zeni = Math.max(0, Math.trunc(user.zeni || 0));
  const thirdStatLabel = typeof opts.messageCount === "number" ? "MESSAGES" : "SUCCÈS";
  const thirdStatValue =
    typeof opts.messageCount === "number"
      ? formatCompactBot(opts.messageCount)
      : formatCompactBot(user.achievements?.length ?? 0);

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

  // Exact bot geometry: X0=238, XR=960, panelW=722
  const X0 = 238;
  const XR = 960;
  const panelW = XR - X0; // 722
  const cellW = panelW / 4; // 180.5
  const gaugeW = Math.max(14, Math.round(panelW * ratio));

  const nextLabel = user.xpProgress ? formatCompactBot(user.xpProgress.nextLevelXp) : "MAX";
  const progressFooter = user.xpProgress
    ? `${formatSpacedInt(Math.max(0, user.xpProgress.needed))} XP avant le niveau ${user.xpProgress.nextLevel}`
    : "Niveau maximum atteint";

  const hasRank = typeof opts.rank === "number" && opts.rank > 0;
  const nameFontSize = displayUsername.length > 16 ? 40 : displayUsername.length > 11 ? 48 : 54;

  // Chips row (y=124, height=26) matching bot's role + fusion pills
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
      return `<rect x="${x}" y="124" width="${Math.round(w)}" height="26" rx="13" fill="#12100E" fill-opacity="0.78" stroke="${c.color}" stroke-width="1.5" />
    <text x="${Math.round(x + w / 2)}" y="141" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="12" font-weight="800" letter-spacing="0.8">${escapeXml(c.label)}</text>`;
    })
    .join("\n  ");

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
        return `
  <!-- Full-bleed Background Artwork (Theme Banner or Cropped Episode/Databook) -->
  <g clip-path="url(#cardClip)">
    <image href="${escapeXml(opts.customBg.imageDataUri)}" x="${vp.x}" y="${vp.y}" width="${vp.width}" height="${vp.height}" preserveAspectRatio="xMidYMid slice" opacity="${clamped.opacity}" />
    <rect width="1000" height="360" fill="url(#shadeScrim)" />
    <rect x="226" y="16" width="540" height="142" rx="18" fill="#090807" fill-opacity="0.34" />
    <rect x="226" y="262" width="748" height="90" rx="14" fill="#090807" fill-opacity="0.40" />
  </g>`;
      })()
    : "";

  const avatarMarkup = opts.avatarDataUri
    ? `<image href="${escapeXml(opts.avatarDataUri)}" x="44" y="58" width="160" height="160" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatarCircleClip)" />`
    : `<circle cx="124" cy="138" r="80" fill="#18181B" />
       <text x="124" y="164" text-anchor="middle" fill="${theme.accent}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="72" font-weight="900">${initial}</text>`;

  const badgeMarkup = badgeGlyph
    ? `
  <!-- Equipped Badge Circle (bot coordinates: cx=182, cy=197, r=24) -->
  <circle cx="184" cy="200" r="24" fill="#000000" fill-opacity="0.55" />
  <circle cx="182" cy="197" r="24" fill="#1A1613" stroke="${theme.accent}" stroke-width="3" />
  <text x="182" y="205" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="22" font-weight="800">${escapeXml(badgeGlyph)}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="360" viewBox="0 0 1000 360" role="img" aria-label="Carte officielle de ${escapeXml(rawUsername)}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.bgStart}" />
      <stop offset="52%" stop-color="${theme.bgMid}" />
      <stop offset="100%" stop-color="${theme.bgEnd}" />
    </linearGradient>
    <linearGradient id="shadeScrim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0B0908" stop-opacity="0.62" />
      <stop offset="50%" stop-color="#0B0908" stop-opacity="0.48" />
      <stop offset="100%" stop-color="#0B0908" stop-opacity="0.72" />
    </linearGradient>
    <radialGradient id="avatarAura" cx="12.4%" cy="38.3%" r="28%">
      <stop offset="0%" stop-color="${theme.aura}" stop-opacity="0.48" />
      <stop offset="65%" stop-color="${theme.aura}" stop-opacity="0.12" />
      <stop offset="100%" stop-color="${theme.aura}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="xpFill" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${theme.accent}" />
      <stop offset="100%" stop-color="${theme.accentSoft}" />
    </linearGradient>
    <clipPath id="cardClip">
      <rect width="1000" height="360" rx="20" />
    </clipPath>
    <clipPath id="avatarCircleClip">
      <circle cx="124" cy="138" r="80" />
    </clipPath>
  </defs>

  <!-- Base Gradient + Artwork + Aura -->
  <rect width="1000" height="360" rx="20" fill="url(#bgGrad)" />${bgMarkup}
  <rect width="1000" height="360" rx="20" fill="url(#avatarAura)" />

  <!-- Outer Shell Border (matches finishShell) -->
  <rect x="6" y="6" width="988" height="348" rx="16" fill="none" stroke="${theme.accent}" stroke-opacity="0.75" stroke-width="2.5" />
  <rect x="12" y="12" width="976" height="336" rx="12" fill="none" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1" />

  <!-- Circular Avatar (cx=124, cy=138, r=80) -->
  <circle cx="124" cy="138" r="87" fill="none" stroke="${theme.aura}" stroke-opacity="0.38" stroke-width="8" />
  <circle cx="124" cy="138" r="83" fill="#090807" stroke="${theme.accent}" stroke-width="4.5" />
  ${avatarMarkup}
  ${badgeMarkup}

  <!-- Wordmark Bottom-Left (x=40, y=280) -->
  <text x="124" y="294" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="16" font-weight="900" letter-spacing="2.2">DRAGON BALL</text>
  <text x="124" y="314" text-anchor="middle" fill="${theme.accent}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" font-weight="800" letter-spacing="4">FRANCE</text>

  <!-- Rank Top-Right (XR=960) -->
  ${
    hasRank
      ? `<text x="${XR}" y="38" text-anchor="end" fill="#F4F4F5" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="13" font-weight="800" letter-spacing="3">RANG</text>
  <text x="${XR}" y="106" text-anchor="end" fill="#FDE047" stroke="#090807" stroke-width="6" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="72" font-weight="900">#${formatSpacedInt(opts.rank!)}</text>`
      : ""
  }

  <!-- Equipped Title & Uppercase Username (X0=238) -->
  ${
    equippedTitle
      ? `<text x="${X0}" y="44" fill="${theme.accentSoft}" stroke="#090807" stroke-width="3.5" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="17" font-style="italic" font-weight="700">${escapeXml(truncate(equippedTitle, 36))}</text>`
      : ""
  }
  <text x="${X0}" y="106" fill="#FFFFFF" stroke="#090807" stroke-width="6.5" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="${nameFontSize}" font-weight="900" letter-spacing="-0.5">${escapeXml(displayUsername)}</text>

  <!-- Role & Fusion Chips (y=124) -->
  ${chipsMarkup}

  <!-- 4-Column Stats Panel (x=238, y=166, w=722, h=80) -->
  <rect x="${X0}" y="166" width="${panelW}" height="80" rx="14" fill="#0F0D0B" fill-opacity="0.82" stroke="${theme.accent}" stroke-opacity="0.48" stroke-width="1.5" />
  <line x1="${X0 + cellW}" y1="180" x2="${X0 + cellW}" y2="232" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5" />
  <line x1="${X0 + cellW * 2}" y1="180" x2="${X0 + cellW * 2}" y2="232" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5" />
  <line x1="${X0 + cellW * 3}" y1="180" x2="${X0 + cellW * 3}" y2="232" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5" />

  <!-- Cell 1: NIVEAU -->
  <text x="${X0 + cellW * 0.5}" y="191" text-anchor="middle" fill="#A1A1AA" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="11" font-weight="800" letter-spacing="1.6">NIVEAU</text>
  <text x="${X0 + cellW * 0.5}" y="232" text-anchor="middle" fill="#FDE047" stroke="#090807" stroke-width="3.5" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="34" font-weight="900">${level}</text>

  <!-- Cell 2: ZÉNI -->
  <text x="${X0 + cellW * 1.5}" y="191" text-anchor="middle" fill="#A1A1AA" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="11" font-weight="800" letter-spacing="1.6">ZÉNI</text>
  <text x="${X0 + cellW * 1.5}" y="232" text-anchor="middle" fill="#FBBF24" stroke="#090807" stroke-width="3.5" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="30" font-weight="900">${escapeXml(formatCompactBot(zeni))} Ƶ</text>

  <!-- Cell 3: MESSAGES / SUCCÈS -->
  <text x="${X0 + cellW * 2.5}" y="191" text-anchor="middle" fill="#A1A1AA" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="11" font-weight="800" letter-spacing="1.6">${thirdStatLabel}</text>
  <text x="${X0 + cellW * 2.5}" y="232" text-anchor="middle" fill="#FFFFFF" stroke="#090807" stroke-width="3.5" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="32" font-weight="900">${escapeXml(thirdStatValue)}</text>

  <!-- Cell 4: NIVEAU DE KI -->
  <text x="${X0 + cellW * 3.5}" y="191" text-anchor="middle" fill="#A1A1AA" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="11" font-weight="800" letter-spacing="1.6">NIVEAU DE KI</text>
  <text x="${X0 + cellW * 3.5}" y="232" text-anchor="middle" fill="#38BDF8" stroke="#090807" stroke-width="3.5" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="30" font-weight="900">${escapeXml(formatCompactBot(xp))}</text>

  <!-- XP Gauge (x=238, y=282, w=722, h=28) -->
  <text x="${X0}" y="272" fill="#D4D4D8" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="12" font-weight="800" letter-spacing="2">EXPÉRIENCE</text>
  <text x="${XR}" y="274" text-anchor="end" fill="#FFFFFF" stroke="#090807" stroke-width="3" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="20" font-weight="900">${escapeXml(formatCompactBot(xp))} / ${escapeXml(nextLabel)}</text>
  <rect x="${X0}" y="282" width="${panelW}" height="28" rx="14" fill="#14110E" stroke="#090807" stroke-width="2.5" />
  <rect x="${X0}" y="282" width="${gaugeW}" height="28" rx="14" fill="url(#xpFill)" />
  ${
    ratio > 0.12
      ? `<text x="${X0 + 16}" y="301" fill="#FFFFFF" stroke="#090807" stroke-width="3.5" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="17" font-weight="900">${pct}%</text>`
      : ""
  }

  <!-- Footer (y=340) -->
  <text x="${X0}" y="340" fill="#D4D4D8" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="13" font-weight="600">${escapeXml(progressFooter)}</text>
  <text x="${XR}" y="340" text-anchor="end" fill="#D4D4D8" stroke="#090807" stroke-width="3" paint-order="stroke" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="11" font-weight="800" letter-spacing="1.8">${escapeXml(theme.label)}</text>
</svg>`;
}
