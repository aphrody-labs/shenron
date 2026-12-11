// SPDX-License-Identifier: Apache-2.0
/**
 * Reusable on-the-fly Toriyama SVG renderer & normalized panel crop generator.
 * Lives in `@aphrody/shenron-ui/toriyama-svg` so Workers, Bun/Elysia API servers,
 * CLI tools, and web apps share one single source of truth without hardcoding site origins.
 */
import { EMBLEMS } from "./emblems";
import {
  getToriyamaIcon,
  listToriyamaIcons,
  renderToriyamaIconSvg,
  type ToriyamaIconVariant,
} from "./icons";
import {
  KINTO_UN_ILLUSTRATION,
  corpsNuage,
  svgIcone as kintoIconSvg,
  svgMonochrome as kintoMonoSvg,
} from "./kinto-un";
import { svgIcone as potaraIconSvg, svgIllustration as potaraIllustrationSvg } from "./potara";
import { svgIcone as senzuIconSvg, svgIllustration as senzuIllustrationSvg } from "./senzu";
import {
  SPHERE_BOITE,
  SPHERE_DEGRADE,
  SPHERE_ENCRE,
  SPHERE_FOYER,
  SPHERE_R_EXT,
  SPHERE_R_INT,
  SPHERE_ROUGE_ETOILE,
  etoilesSphere,
  nombreEtoiles,
} from "./sphere";
import { renderDragonBallWordmark } from "./wordmark";

export const PUBLIC_ASSET_CORS: Readonly<Record<string, string>> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range, If-Range, If-None-Match",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, ETag",
  "Cross-Origin-Resource-Policy": "cross-origin",
  "X-Content-Type-Options": "nosniff",
};

function clampInt(raw: string | null, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function escapeAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function renderDragonBallSphereSvg(starsInput = 4, size = 512): string {
  const n = nombreEtoiles(starsInput);
  const gid = `db-sphere-${n}`;
  const stops = SPHERE_DEGRADE.map(
    ([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`,
  ).join("");
  const stars = etoilesSphere(n)
    .map((points) => `<polygon points="${points}" fill="${SPHERE_ROUGE_ETOILE}"/>`)
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SPHERE_BOITE} ${SPHERE_BOITE}" width="${size}" height="${size}" role="img" aria-label="Dragon Ball ${n} stars">` +
    `<defs><radialGradient id="${gid}" gradientUnits="userSpaceOnUse" cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_INT}" fx="${SPHERE_FOYER.x}" fy="${SPHERE_FOYER.y}">${stops}</radialGradient></defs>` +
    `<circle cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_EXT}" fill="${SPHERE_ENCRE}"/>` +
    `<circle cx="${SPHERE_R_EXT}" cy="${SPHERE_R_EXT}" r="${SPHERE_R_INT}" fill="url(#${gid})"/>` +
    `${stars}</svg>\n`
  );
}

export function renderEmblemSvg(name: string, size = 256): string | null {
  const key = name.toLowerCase().trim();
  const emblem = EMBLEMS[key];
  if (!emblem) return null;
  const paths = emblem.paths
    .map((p) => {
      const attrs = [
        `d="${p.d}"`,
        p.fill ? `fill="${p.fill}"` : `fill="none"`,
        p.stroke ? `stroke="${p.stroke}"` : "",
        p.strokeWidth
          ? `stroke-width="${p.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"`
          : "",
      ]
        .filter(Boolean)
        .join(" ");
      return `<path ${attrs}/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${emblem.viewBox}" width="${size}" height="${size}" role="img" aria-label="${escapeAttr(emblem.id)}">${paths}</svg>\n`;
}

export function renderToriyamaSvgAsset(
  asset: string,
  params: URLSearchParams,
): { svg: string; id: string } | null {
  const key = asset
    .toLowerCase()
    .trim()
    .replace(/\.svg$/, "");
  const size = clampInt(params.get("size"), 512, 16, 2048);
  const variant = (params.get("variant") ?? "illustration").toLowerCase();

  if (key === "wordmark") {
    return { id: "wordmark", svg: renderDragonBallWordmark() };
  }

  if (key === "dragon-ball" || key === "sphere") {
    const stars = clampInt(params.get("stars"), 4, 1, 7);
    return { id: `dragon-ball-${stars}`, svg: renderDragonBallSphereSvg(stars, size) };
  }

  if (key === "kinto-un" || key === "kintoun") {
    if (variant === "monochrome" || variant === "mask") {
      return { id: "kinto-un-monochrome", svg: kintoMonoSvg() };
    }
    if (variant === "icon" || variant === "icone") {
      return { id: "kinto-un-icon", svg: kintoIconSvg({ volutes: size >= 64 }) };
    }
    const n = KINTO_UN_ILLUSTRATION;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n.largeur} ${n.hauteur}" width="${size}" role="img" aria-label="Kinto-Un">${corpsNuage(n, "kt", size >= 64)}</svg>\n`;
    return { id: "kinto-un-illustration", svg };
  }

  if (key === "senzu") {
    const svg =
      variant === "icon" || variant === "icone" ? senzuIconSvg(size) : senzuIllustrationSvg(size);
    return { id: `senzu-${variant}`, svg };
  }

  if (key === "potara") {
    const svg =
      variant === "icon" || variant === "icone" ? potaraIconSvg(size) : potaraIllustrationSvg(size);
    return { id: `potara-${variant}`, svg };
  }

  if (key === "emblem" || key === "emblems") {
    const name = params.get("name") ?? "kame";
    const svg = renderEmblemSvg(name, size);
    return svg ? { id: `emblem-${name.toLowerCase()}`, svg } : null;
  }

  const directEmblem = renderEmblemSvg(key, size);
  if (directEmblem) {
    return { id: `emblem-${key}`, svg: directEmblem };
  }

  const icon = getToriyamaIcon(key);
  if (icon) {
    const iconVariant: ToriyamaIconVariant =
      variant === "duotone" || variant === "ink" ? variant : "outline";
    const strokeRaw = params.get("stroke") ?? params.get("strokeWidth");
    const strokeWidth = strokeRaw ? Number.parseFloat(strokeRaw) : undefined;
    const svg = renderToriyamaIconSvg(icon.id, {
      size: clampInt(params.get("size"), 64, 12, 2048),
      variant: iconVariant,
      strokeWidth: Number.isFinite(strokeWidth) ? strokeWidth : undefined,
      color: params.get("color") ?? undefined,
      accentColor: params.get("accent") ?? undefined,
    });
    if (svg) return { id: `icon-${icon.id}`, svg };
  }

  return null;
}

export function listToriyamaSvgCatalog(basePath = "/api/assets/toriyama-svg") {
  const prefix = basePath.replace(/\/+$/, "");
  const icons = listToriyamaIcons().map((icon) => ({
    id: icon.id,
    label: icon.label,
    labelJa: icon.labelJa,
    category: icon.category,
    volume: icon.volume,
    chapter: icon.chapter,
    tags: icon.tags,
    url: `${prefix}/${icon.id}?size=64&variant=duotone`,
    params: [
      "size=12..2048",
      "variant=outline|duotone|ink",
      "stroke=0.5..4",
      "color=hex|currentColor",
      "accent=hex",
    ],
  }));
  return {
    assets: [
      { id: "wordmark", url: `${prefix}/wordmark`, params: [] },
      {
        id: "dragon-ball",
        url: `${prefix}/dragon-ball?stars=4&size=512`,
        params: ["stars=1..7", "size=16..2048"],
      },
      {
        id: "kinto-un",
        url: `${prefix}/kinto-un?variant=icon&size=512`,
        params: ["variant=illustration|icon|monochrome", "size=16..2048"],
      },
      {
        id: "senzu",
        url: `${prefix}/senzu?variant=illustration&size=480`,
        params: ["variant=illustration|icon", "size=16..2048"],
      },
      {
        id: "potara",
        url: `${prefix}/potara?variant=illustration&size=320`,
        params: ["variant=illustration|icon", "size=16..2048"],
      },
      {
        id: "emblem",
        url: `${prefix}/emblem?name=kame&size=256`,
        names: Object.keys(EMBLEMS),
        params: [`name=${Object.keys(EMBLEMS).join("|")}`, "size=16..2048"],
      },
    ],
    iconCount: icons.length,
    icons,
  };
}

export interface MediaUrlResolveOptions {
  siteOrigin: string;
  cdnOrigin: string;
  allowedHosts: ReadonlySet<string>;
}

/** Validates and resolves a media URL against caller-configured origins (strict SSRF allow-list). */
export function resolveApprovedMediaUrl(
  raw: string | null,
  opts: MediaUrlResolveOptions,
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) {
    if (trimmed.includes("..") || trimmed.includes("\\")) return null;
    if (trimmed.startsWith("/api/wiki-assets/") || trimmed.startsWith("/api/ext-image/")) {
      return `${opts.siteOrigin.replace(/\/+$/, "")}${trimmed}`;
    }
    return `${opts.cdnOrigin.replace(/\/+$/, "")}${trimmed}`;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "https:") return null;
    if (!opts.allowedHosts.has(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export interface NormalizedCropBox {
  x: number;
  y: number;
  w: number;
  h: number;
  width: number;
  height: number;
  radius: number;
  inkBorder: boolean;
  style?: "panel" | "icon";
}

/** Parses normalized (`0..1`) crop coordinates into an explicit output canvas. */
export function parseCropBox(params: URLSearchParams): NormalizedCropBox | null {
  const x = Number(params.get("x") ?? "0");
  const y = Number(params.get("y") ?? "0");
  const w = Number(params.get("w") ?? "1");
  const h = Number(params.get("h") ?? "1");
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(w) ||
    !Number.isFinite(h) ||
    x < 0 ||
    y < 0 ||
    w <= 0 ||
    h <= 0 ||
    x + w > 1.0001 ||
    y + h > 1.0001
  ) {
    return null;
  }
  const style = params.get("style") === "icon" ? "icon" : "panel";
  const width = clampInt(params.get("width"), style === "icon" ? 256 : 800, 32, 2048);
  const height =
    style === "icon"
      ? clampInt(params.get("height"), width, 32, 2048)
      : clampInt(params.get("height"), Math.max(32, Math.round((width * h) / w)), 32, 2048);
  const defaultRadius = style === "icon" ? Math.round(Math.min(width, height) * 0.22) : 0;
  const radius = clampInt(
    params.get("radius"),
    defaultRadius,
    0,
    Math.round(Math.min(width, height) / 2),
  );
  const inkBorder =
    style === "icon"
      ? params.get("inkBorder") !== "0" && params.get("inkBorder") !== "false"
      : params.get("inkBorder") === "1" || params.get("inkBorder") === "true";
  return { x, y, w, h, width, height, radius, inkBorder, style };
}

/**
 * Renders a lossless, Workers/Bun/browser-safe SVG panel cutout that crops the source image
 * to `(x, y, w, h)` in normalized coordinates, with optional authentic Toriyama ink border.
 * When `box.style === "icon"`, renders a crisp manga-panel icon cutout with Toriyama ink ring.
 */
export function renderCroppedPanelSvg(sourceUrl: string, box: NormalizedCropBox): string {
  const fullW = Math.round(box.width / box.w);
  const fullH = Math.round(box.height / box.h);
  const offsetX = -Math.round(box.x * fullW);
  const offsetY = -Math.round(box.y * fullH);
  const clipId = "panel-crop-clip";
  const strokeW = box.style === "icon" ? Math.max(3, Math.round(box.width * 0.03)) : 4;
  const inset = strokeW / 2;
  const border = box.inkBorder
    ? `<rect x="${inset}" y="${inset}" width="${box.width - strokeW}" height="${box.height - strokeW}" rx="${box.radius}" fill="none" stroke="#131b08" stroke-width="${strokeW}"/>`
    : "";
  const label = box.style === "icon" ? "Dragon Ball manga panel icon" : "Dragon Ball panel cutout";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box.width} ${box.height}" width="${box.width}" height="${box.height}" role="img" aria-label="${label}">` +
    `<defs><clipPath id="${clipId}"><rect x="0" y="0" width="${box.width}" height="${box.height}" rx="${box.radius}"/></clipPath></defs>` +
    `<g clip-path="url(#${clipId})"><image href="${escapeAttr(sourceUrl)}" x="${offsetX}" y="${offsetY}" width="${fullW}" height="${fullH}" preserveAspectRatio="none"/></g>` +
    `${border}</svg>\n`
  );
}
