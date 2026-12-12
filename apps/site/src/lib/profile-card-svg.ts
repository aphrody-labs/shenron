// SPDX-License-Identifier: Apache-2.0
/**
 * Pure 1200x630 Dragon Ball FR official profile card SVG renderer.
 *
 * Used by `/api/public/profile/[discordId]/card.png` whenever the bot's Skia
 * canvas upstream is unreachable (HTTP 502/503/timeout). Self-contained and
 * Cloudflare Workers safe (no native canvas bindings).
 */
import type { ShenronUser } from "@/lib/shenron";
import { clampCropConfig, computeCardImageViewport } from "@/lib/profile-card-media";

export interface ProfileCardTheme {
  id: string;
  label: string;
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  accent: string;
  accentSoft: string;
  aura: string;
}

export const PROFILE_CARD_THEMES: Record<string, ProfileCardTheme> = {
  default: {
    id: "default",
    label: "DB CLASSIC",
    bgStart: "#120E09",
    bgMid: "#1F160C",
    bgEnd: "#0B0A09",
    accent: "#F3E603",
    accentSoft: "#F59E0B",
    aura: "#F59E0B",
  },
  goku: {
    id: "goku",
    label: "SON GOKU",
    bgStart: "#160B06",
    bgMid: "#2A1208",
    bgEnd: "#0B0A0F",
    accent: "#F85B1A",
    accentSoft: "#FBBF24",
    aura: "#F97316",
  },
  vegeta: {
    id: "vegeta",
    label: "PRINCE VEGETA",
    bgStart: "#080D1C",
    bgMid: "#0E1B3B",
    bgEnd: "#070910",
    accent: "#3B82F6",
    accentSoft: "#60A5FA",
    aura: "#2563EB",
  },
  kaio: {
    id: "kaio",
    label: "KAIO-KEN",
    bgStart: "#1B0709",
    bgMid: "#360A10",
    bgEnd: "#0C0708",
    accent: "#FA0011",
    accentSoft: "#FB7185",
    aura: "#EF4444",
  },
  ssj: {
    id: "ssj",
    label: "SUPER SAIYAN",
    bgStart: "#171305",
    bgMid: "#2E2408",
    bgEnd: "#0D0B06",
    accent: "#F9EE54",
    accentSoft: "#FDE047",
    aura: "#EAB308",
  },
  blue: {
    id: "blue",
    label: "SUPER SAIYAN BLUE",
    bgStart: "#05141A",
    bgMid: "#082938",
    bgEnd: "#060B10",
    accent: "#00E5FF",
    accentSoft: "#38BDF8",
    aura: "#06B6D4",
  },
  rose: {
    id: "rose",
    label: "SUPER SAIYAN ROSÉ",
    bgStart: "#190814",
    bgMid: "#330D27",
    bgEnd: "#0D070C",
    accent: "#FF4FB0",
    accentSoft: "#F472B6",
    aura: "#EC4899",
  },
  ultra: {
    id: "ultra",
    label: "ULTRA INSTINCT",
    bgStart: "#0B0E14",
    bgMid: "#1B2230",
    bgEnd: "#080A0F",
    accent: "#E5E9F0",
    accentSoft: "#93C5FD",
    aura: "#CBD5E1",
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

function formatCompactFr(n: number): string {
  if (!Number.isFinite(n)) return "0";
  return Math.trunc(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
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
  /** Optional embedded `data:image/...;base64,...` avatar so `<img src="...svg">` renders it cleanly. */
  avatarDataUri?: string | null;
  /** Optional cropped episode frame / databook cover background image. */
  customBg?: RenderProfileCardCustomBg | null;
}

export function renderOfficialProfileCardSvg(opts: RenderProfileCardOptions): string {
  const { user } = opts;
  const theme = resolveProfileCardTheme(
    opts.theme ?? user.equipped?.card,
    opts.color ?? user.equipped?.color,
  );

  const username = truncate(user.username || "Guerrier DBFR", 22);
  const initial = escapeXml((username.charAt(0) || "D").toUpperCase());
  const roleName = user.topRole?.name?.trim() ? truncate(user.topRole.name, 26) : null;
  const roleColor =
    user.topRole?.color && HEX_COLOR_RE.test(user.topRole.color)
      ? user.topRole.color
      : theme.accent;
  const equippedTitle = (opts.title ?? user.equipped?.title)?.trim() || null;
  const equippedBadge = (opts.badge ?? user.equipped?.badge)?.trim() || null;

  const level = Math.max(0, Math.trunc(user.level || 0));
  const xpStr = formatCompactFr(user.xp || 0);
  const zeniStr = `${formatCompactFr(user.zeni || 0)} Ƶ`;
  const achCount = String(user.achievements?.length ?? 0);
  const invCount = String(user.inventory?.length ?? 0);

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
  const barWidth = Math.max(18, Math.round(720 * ratio));
  const nextLevelLabel = user.xpProgress
    ? `PROGRESSION VERS NIV. ${user.xpProgress.nextLevel} · ${pct}%`
    : "NIVEAU MAXIMUM ATTEINT · 100%";

  const fusionLabel = user.fusion ? truncate(`✦ Fusion avec ${user.fusion.partnerName}`, 36) : null;

  const avatarMarkup = opts.avatarDataUri
    ? `<image href="${escapeXml(opts.avatarDataUri)}" x="76" y="128" width="216" height="216" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatarClip)" />`
    : `<rect x="76" y="128" width="216" height="216" rx="34" fill="#18181B" />
       <text x="184" y="264" text-anchor="middle" fill="${theme.accent}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="96" font-weight="900">${initial}</text>`;

  const customBgMarkup = opts.customBg?.imageDataUri
    ? (() => {
        const clamped = clampCropConfig(opts.customBg);
        const vp = computeCardImageViewport(clamped.cropX, clamped.cropY, clamped.zoom, 1200, 630);
        return `
  <!-- Custom Cropped Episode / Databook Artwork -->
  <g clip-path="url(#cardClip)">
    <image href="${escapeXml(opts.customBg.imageDataUri)}" x="${vp.x}" y="${vp.y}" width="${vp.width}" height="${vp.height}" preserveAspectRatio="xMidYMid slice" opacity="${clamped.opacity}" />
    <rect width="1200" height="630" fill="url(#customBgScrim)" />
  </g>`;
      })()
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="Carte officielle de ${escapeXml(username)}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.bgStart}" />
      <stop offset="52%" stop-color="${theme.bgMid}" />
      <stop offset="100%" stop-color="${theme.bgEnd}" />
    </linearGradient>
    <radialGradient id="auraGlow" cx="18%" cy="38%" r="48%">
      <stop offset="0%" stop-color="${theme.aura}" stop-opacity="0.34" />
      <stop offset="60%" stop-color="${theme.aura}" stop-opacity="0.08" />
      <stop offset="100%" stop-color="${theme.aura}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="rightGlow" cx="88%" cy="18%" r="42%">
      <stop offset="0%" stop-color="${theme.accentSoft}" stop-opacity="0.24" />
      <stop offset="100%" stop-color="${theme.accentSoft}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="xpFill" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${theme.accent}" />
      <stop offset="100%" stop-color="${theme.accentSoft}" />
    </linearGradient>
    <linearGradient id="dbBall" x1="25%" y1="20%" x2="80%" y2="85%">
      <stop offset="0%" stop-color="#FDE047" />
      <stop offset="55%" stop-color="#F97316" />
      <stop offset="100%" stop-color="#B45309" />
    </linearGradient>
    <pattern id="scouterGrid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#FFFFFF" stroke-opacity="0.035" stroke-width="1" />
    </pattern>
    <linearGradient id="customBgScrim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#090807" stop-opacity="0.72" />
      <stop offset="55%" stop-color="#090807" stop-opacity="0.46" />
      <stop offset="100%" stop-color="#090807" stop-opacity="0.78" />
    </linearGradient>
    <clipPath id="cardClip">
      <rect width="1200" height="630" rx="28" />
    </clipPath>
    <clipPath id="avatarClip">
      <rect x="76" y="128" width="216" height="216" rx="34" />
    </clipPath>
  </defs>

  <!-- Background & Aura -->
  <rect width="1200" height="630" rx="28" fill="url(#bgGrad)" />${customBgMarkup}
  <rect width="1200" height="630" rx="28" fill="url(#scouterGrid)" />
  <rect width="1200" height="630" rx="28" fill="url(#auraGlow)" />
  <rect width="1200" height="630" rx="28" fill="url(#rightGlow)" />

  <!-- Decorative speed lines -->
  <path d="M 880 0 L 1200 0 L 1200 220 L 980 220 Z" fill="${theme.accent}" fill-opacity="0.06" />
  <line x1="895" y1="0" x2="770" y2="630" stroke="${theme.accent}" stroke-opacity="0.14" stroke-width="2" />
  <line x1="912" y1="0" x2="787" y2="630" stroke="#FFFFFF" stroke-opacity="0.06" stroke-width="1" />

  <!-- Outer Frame -->
  <rect x="18" y="18" width="1164" height="594" rx="22" fill="none" stroke="${theme.accent}" stroke-opacity="0.45" stroke-width="2.5" />
  <rect x="28" y="28" width="1144" height="574" rx="16" fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1" />

  <!-- Top Header Strip -->
  <text x="76" y="78" fill="${theme.accent}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="700" letter-spacing="4">DRAGON BALL FRANCE · CARTE OFFICIELLE</text>
  <rect x="928" y="50" width="204" height="34" rx="17" fill="${theme.accent}" fill-opacity="0.16" stroke="${theme.accent}" stroke-opacity="0.55" stroke-width="1.5" />
  <text x="1030" y="72" text-anchor="middle" fill="${theme.accent}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" letter-spacing="2">${escapeXml(theme.label)}</text>

  <!-- Avatar Container -->
  <rect x="68" y="120" width="232" height="232" rx="40" fill="#000000" fill-opacity="0.45" stroke="${theme.accent}" stroke-width="4" />
  ${avatarMarkup}

  <!-- Level Pill -->
  <rect x="196" y="318" width="124" height="44" rx="22" fill="${theme.accent}" stroke="#0B0A09" stroke-width="5" />
  <text x="258" y="346" text-anchor="middle" fill="#09090B" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="20" font-weight="900">NIV. ${level}</text>

  <!-- 4-Star Dragon Ball Emblem (top-right watermark) -->
  <g transform="translate(1070, 160)" opacity="0.9">
    <circle cx="0" cy="0" r="44" fill="url(#dbBall)" stroke="#FEF08A" stroke-opacity="0.6" stroke-width="2" />
    <ellipse cx="-14" cy="-16" rx="12" ry="7" fill="#FFFFFF" fill-opacity="0.35" transform="rotate(-25 -14 -16)" />
    <text x="-13" y="-6" fill="#B91C1C" font-size="16" font-weight="900">★</text>
    <text x="4" y="-6" fill="#B91C1C" font-size="16" font-weight="900">★</text>
    <text x="-13" y="16" fill="#B91C1C" font-size="16" font-weight="900">★</text>
    <text x="4" y="16" fill="#B91C1C" font-size="16" font-weight="900">★</text>
  </g>

  <!-- Username & Chips -->
  <text x="352" y="182" fill="#FFFFFF" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="56" font-weight="900" letter-spacing="-1">${escapeXml(username)}</text>

  ${
    roleName
      ? `<rect x="352" y="202" width="${Math.min(340, 40 + roleName.length * 10)}" height="32" rx="16" fill="${roleColor}" fill-opacity="0.18" stroke="${roleColor}" stroke-opacity="0.55" stroke-width="1.2" />
         <text x="372" y="223" fill="#FFFFFF" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="15" font-weight="700">${escapeXml(roleName)}</text>`
      : ""
  }

  ${
    equippedTitle
      ? `<text x="352" y="${roleName ? 264 : 226}" fill="${theme.accentSoft}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="700" letter-spacing="1.5">「 ${escapeXml(truncate(equippedTitle, 32))} 」</text>`
      : ""
  }

  ${
    equippedBadge
      ? `<text x="720" y="${roleName ? 223 : 226}" fill="#E4E4E7" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="600">✦ ${escapeXml(truncate(equippedBadge, 24))}</text>`
      : ""
  }

  ${
    fusionLabel
      ? `<rect x="352" y="280" width="440" height="32" rx="16" fill="#C026D3" fill-opacity="0.2" stroke="#E879F9" stroke-opacity="0.5" stroke-width="1.2" />
         <text x="372" y="301" fill="#F5D0FE" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="15" font-weight="700">${escapeXml(fusionLabel)}</text>`
      : ""
  }

  <!-- XP Progress Bar -->
  <text x="352" y="352" fill="#D4D4D8" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="700" letter-spacing="1.5">${escapeXml(nextLevelLabel)}</text>
  <rect x="352" y="366" width="760" height="22" rx="11" fill="#000000" fill-opacity="0.6" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5" />
  <rect x="354" y="368" width="${barWidth}" height="18" rx="9" fill="url(#xpFill)" />

  <!-- Stats Cards Grid -->
  <g transform="translate(76, 430)">
    <rect x="0" y="0" width="320" height="114" rx="18" fill="#000000" fill-opacity="0.42" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1.5" />
    <text x="24" y="36" fill="#A1A1AA" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" letter-spacing="2">XP TOTAL</text>
    <text x="24" y="84" fill="${theme.accent}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="32" font-weight="900">${escapeXml(xpStr)}</text>

    <rect x="344" y="0" width="260" height="114" rx="18" fill="#000000" fill-opacity="0.42" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1.5" />
    <text x="368" y="36" fill="#A1A1AA" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" letter-spacing="2">ZÉNIS</text>
    <text x="368" y="84" fill="#FDE047" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="32" font-weight="900">${escapeXml(zeniStr)}</text>

    <rect x="628" y="0" width="196" height="114" rx="18" fill="#000000" fill-opacity="0.42" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1.5" />
    <text x="652" y="36" fill="#A1A1AA" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" letter-spacing="2">SUCCÈS</text>
    <text x="652" y="84" fill="#FFFFFF" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="34" font-weight="900">${escapeXml(achCount)}</text>

    <rect x="848" y="0" width="196" height="114" rx="18" fill="#000000" fill-opacity="0.42" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1.5" />
    <text x="872" y="36" fill="#A1A1AA" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" letter-spacing="2">OBJETS</text>
    <text x="872" y="84" fill="#FFFFFF" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="34" font-weight="900">${escapeXml(invCount)}</text>
  </g>

  <!-- Footer -->
  <text x="76" y="582" fill="#71717A" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" letter-spacing="2">DRAGONBALLFR.COM · ID ${escapeXml(user.discordId)}</text>
  <text x="1124" y="582" text-anchor="end" fill="#A1A1AA" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" letter-spacing="2">SHENRON CANVAS 1200×630</text>
</svg>`;
}
