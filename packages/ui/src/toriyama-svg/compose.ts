// SPDX-License-Identifier: Apache-2.0
/**
 * Context-linked multi-asset graph & Toriyama-styled visual card/poster/sheet composer.
 * Connects every image, video, SVG, and audio asset to its structured Dragon Ball entity
 * data and composes standalone `image/svg+xml` renders in one call.
 */
import { renderToriyamaSvgAsset } from "./render";

export type AssetKind = "image" | "video" | "svg" | "audio";

export type ContextEntityType =
  | "character"
  | "episode"
  | "manga"
  | "databook"
  | "movie"
  | "saga"
  | "technique"
  | "soundtrack"
  | "item"
  | "dragon"
  | "game"
  | "image";

export interface AssetProvenanceContext {
  entityType: ContextEntityType;
  entityId: string;
  title: string;
  subtitle?: string | null;
  series?: string | null;
  saga?: string | null;
  canon?: string | null;
  webUrl?: string | null;
  apiUrl?: string | null;
}

export interface LinkedAsset {
  id: string;
  kind: AssetKind;
  role: string;
  label: string;
  url: string;
  mimeType: string;
  source: string;
  context: AssetProvenanceContext;
  cropUrl?: string;
  composeUrl?: string;
  meta?: Record<string, string | number | boolean | null>;
}

export interface EntityContextData {
  type: ContextEntityType;
  id: string;
  slug?: string | null;
  title: string;
  titleJa?: string | null;
  subtitle?: string | null;
  description?: string | null;
  series?: string | null;
  saga?: string | null;
  canon?: string | null;
  tags: string[];
  facts: Array<{ label: string; value: string }>;
  webUrl: string;
  apiUrl: string;
}

export interface AssetContextBundle {
  entity: EntityContextData;
  assets: {
    all: LinkedAsset[];
    byKind: Record<AssetKind, LinkedAsset[]>;
    counts: Record<AssetKind, number> & { total: number };
  };
  render: {
    cardSvg: string;
    posterSvg: string;
    sheetSvg: string;
    embedCardSvg: string;
  };
}

export interface ComposeRenderOptions {
  theme?: "nuit" | "jour";
  layout?: "card" | "poster" | "sheet";
  badgeAsset?: string;
  badgeStars?: number;
  /** Optional base64 data URI overriding the primary image href for 100% offline SVG rendering. */
  embeddedImageDataUri?: string | null;
}

const PALETTES = {
  nuit: {
    bg: "#090808",
    surface: "#141210",
    surfaceAlt: "#1D1916",
    border: "#2E2721",
    ink: "#F5F0EB",
    inkMuted: "#A89F96",
    accent: "#FF850D",
    accentSoft: "#2A1B0E",
    chipBg: "#1F1B17",
    chipText: "#F5D0A9",
  },
  jour: {
    bg: "#FAF6F0",
    surface: "#FFFFFF",
    surfaceAlt: "#F3ECE2",
    border: "#DFD5C7",
    ink: "#171412",
    inkMuted: "#5C5349",
    accent: "#C44D00",
    accentSoft: "#FCECE0",
    chipBg: "#EFE6D8",
    chipText: "#7C3100",
  },
} as const;

const SAFE_DATA_IMAGE_URI = /^data:image\/(?:png|jpe?g|webp|avif|gif);base64,[A-Za-z0-9+/=]+$/i;

function safeImageHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (SAFE_DATA_IMAGE_URI.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function wrapText(input: string, maxChars: number, maxLines: number): string[] {
  const clean = input.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines) {
    const joined = lines.join(" ");
    if (joined.length < clean.length) {
      const last = lines[maxLines - 1] ?? "";
      lines[maxLines - 1] =
        last.length >= maxChars ? `${last.slice(0, maxChars - 1)}…` : `${last}…`;
    }
  }
  return lines;
}

function stripOuterSvg(svg: string): { viewBox: string; inner: string } {
  const vbMatch = svg.match(/viewBox="([^"]+)"/i);
  const viewBox = vbMatch?.[1] ?? "0 0 100 100";
  const inner = svg
    .replace(/^[\s\S]*?<svg[^>]*>/i, "")
    .replace(/<\/svg>\s*$/i, "")
    .trim();
  return { viewBox, inner };
}

export function renderContextCardSvg(
  bundle: Pick<AssetContextBundle, "entity" | "assets">,
  options: ComposeRenderOptions = {},
): string {
  const theme = options.theme === "jour" ? "jour" : "nuit";
  const layout =
    options.layout === "poster" || options.layout === "sheet" ? options.layout : "card";
  const p = PALETTES[theme];
  const { entity, assets } = bundle;

  const width = layout === "poster" ? 900 : 1200;
  const height = layout === "poster" ? 1200 : layout === "sheet" ? 900 : 630;

  const primaryImage = assets.byKind.image[0] ?? null;
  const imageHref = safeImageHref(options.embeddedImageDataUri) || safeImageHref(primaryImage?.url);

  const badgeParams = new URLSearchParams();
  badgeParams.set("size", "96");
  if (options.badgeStars) badgeParams.set("stars", String(options.badgeStars));
  const badgeRendered =
    renderToriyamaSvgAsset(options.badgeAsset || "dragon-ball", badgeParams) ??
    renderToriyamaSvgAsset("dragon-ball", badgeParams);
  const badgeInner = badgeRendered ? stripOuterSvg(badgeRendered.svg) : null;

  const titleLines = wrapText(entity.title, layout === "poster" ? 28 : 26, 2);
  const descLines = wrapText(
    entity.description || entity.subtitle || "Dragon Ball verified asset bundle",
    layout === "poster" ? 56 : 52,
    layout === "card" ? 3 : 4,
  );

  const facts = entity.facts.slice(0, layout === "card" ? 4 : 6);
  const kindBadges: Array<{ kind: AssetKind; label: string; count: number }> = [
    { kind: "image", label: "IMG", count: assets.counts.image },
    { kind: "video", label: "VID", count: assets.counts.video },
    { kind: "svg", label: "SVG", count: assets.counts.svg },
    { kind: "audio", label: "AUD", count: assets.counts.audio },
  ];

  // Media box geometry
  const mediaBox =
    layout === "poster" ? { x: 48, y: 112, w: 804, h: 500 } : { x: 48, y: 108, w: 410, h: 420 };

  const textX = layout === "poster" ? 48 : 494;
  const textY = layout === "poster" ? 656 : 138;

  const mediaElement = imageHref
    ? `<g clip-path="url(#media-clip)">` +
      `<rect x="${mediaBox.x}" y="${mediaBox.y}" width="${mediaBox.w}" height="${mediaBox.h}" fill="${p.surfaceAlt}"/>` +
      `<image href="${esc(imageHref)}" x="${mediaBox.x}" y="${mediaBox.y}" width="${mediaBox.w}" height="${mediaBox.h}" preserveAspectRatio="xMidYMid slice"/>` +
      `</g>`
    : `<g>` +
      `<rect x="${mediaBox.x}" y="${mediaBox.y}" width="${mediaBox.w}" height="${mediaBox.h}" rx="18" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="2"/>` +
      (badgeInner
        ? `<svg x="${mediaBox.x + Math.round((mediaBox.w - 180) / 2)}" y="${mediaBox.y + Math.round((mediaBox.h - 180) / 2)}" width="180" height="180" viewBox="${esc(badgeInner.viewBox)}">${badgeInner.inner}</svg>`
        : "") +
      `</g>`;

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="${textX}" y="${textY + 46 + idx * 48}" font-family="'Google Sans Flex','Segoe UI',system-ui,sans-serif" font-size="40" font-weight="800" fill="${p.ink}">${esc(line)}</text>`,
    )
    .join("");

  const afterTitleY = textY + 46 + titleLines.length * 48;
  const subtitleText = [entity.titleJa, entity.subtitle].filter(Boolean).join(" · ");
  const subtitleSvg = subtitleText
    ? `<text x="${textX}" y="${afterTitleY}" font-family="'Google Sans Flex','Segoe UI',system-ui,sans-serif" font-size="18" font-weight="600" fill="${p.accent}">${esc(subtitleText.slice(0, 68))}</text>`
    : "";

  const descStartY = afterTitleY + (subtitleText ? 34 : 12);
  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="${textX}" y="${descStartY + idx * 26}" font-family="'Google Sans Flex','Segoe UI',system-ui,sans-serif" font-size="17" fill="${p.inkMuted}">${esc(line)}</text>`,
    )
    .join("");

  const factsStartY = descStartY + Math.max(1, descLines.length) * 26 + 24;
  const factCols = 2;
  const factColW = layout === "poster" ? 390 : 320;
  const factsSvg = facts
    .map((fact, i) => {
      const col = i % factCols;
      const row = Math.floor(i / factCols);
      const fx = textX + col * (factColW + 16);
      const fy = factsStartY + row * 56;
      return (
        `<rect x="${fx}" y="${fy}" width="${factColW}" height="46" rx="10" fill="${p.surfaceAlt}" stroke="${p.border}" stroke-width="1"/>` +
        `<text x="${fx + 14}" y="${fy + 18}" font-family="'JetBrains Mono',monospace" font-size="11" font-weight="700" fill="${p.inkMuted}">${esc(fact.label.toUpperCase().slice(0, 24))}</text>` +
        `<text x="${fx + 14}" y="${fy + 36}" font-family="'Google Sans Flex','Segoe UI',system-ui,sans-serif" font-size="15" font-weight="600" fill="${p.ink}">${esc(fact.value.slice(0, 32))}</text>`
      );
    })
    .join("");

  const sheetRowsSvg =
    layout === "sheet"
      ? (() => {
          const rows = assets.all.slice(0, 5);
          const baseY = 574;
          const header = `<text x="48" y="${baseY - 12}" font-family="'JetBrains Mono',monospace" font-size="13" font-weight="700" fill="${p.accent}">LINKED ASSETS (${assets.counts.total}) — CONTEXT &amp; PROVENANCE</text>`;
          const body = rows
            .map((a, idx) => {
              const ry = baseY + idx * 52;
              return (
                `<rect x="48" y="${ry}" width="1104" height="44" rx="10" fill="${p.surface}" stroke="${p.border}" stroke-width="1"/>` +
                `<rect x="60" y="${ry + 10}" width="64" height="24" rx="6" fill="${p.accentSoft}"/>` +
                `<text x="92" y="${ry + 26}" text-anchor="middle" font-family="'JetBrains Mono',monospace" font-size="11" font-weight="700" fill="${p.accent}">${esc(a.kind.toUpperCase())}</text>` +
                `<text x="138" y="${ry + 27}" font-family="'Google Sans Flex','Segoe UI',system-ui,sans-serif" font-size="14" font-weight="700" fill="${p.ink}">${esc(a.label.slice(0, 36))}</text>` +
                `<text x="450" y="${ry + 27}" font-family="'JetBrains Mono',monospace" font-size="12" fill="${p.inkMuted}">${esc(a.url.slice(0, 82))}</text>`
              );
            })
            .join("");
          return header + body;
        })()
      : "";

  const footerY = height - 42;
  const kindStripSvg = kindBadges
    .map((b, idx) => {
      const bx = 48 + idx * 108;
      return (
        `<rect x="${bx}" y="${footerY - 22}" width="98" height="28" rx="8" fill="${b.count > 0 ? p.chipBg : p.surfaceAlt}" stroke="${p.border}" stroke-width="1"/>` +
        `<text x="${bx + 49}" y="${footerY - 4}" text-anchor="middle" font-family="'JetBrains Mono',monospace" font-size="12" font-weight="700" fill="${b.count > 0 ? p.chipText : p.inkMuted}">${b.label} ${b.count}</text>`
      );
    })
    .join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(entity.title)} — Shenron Dragon Ball Context Card">` +
    `<defs>` +
    `<clipPath id="media-clip"><rect x="${mediaBox.x}" y="${mediaBox.y}" width="${mediaBox.w}" height="${mediaBox.h}" rx="18"/></clipPath>` +
    `</defs>` +
    `<rect width="${width}" height="${height}" fill="${p.bg}"/>` +
    `<rect x="20" y="20" width="${width - 40}" height="${height - 40}" rx="24" fill="${p.surface}" stroke="${p.border}" stroke-width="1.5"/>` +
    // Top bar
    `<rect x="48" y="44" width="150" height="32" rx="16" fill="${p.accentSoft}" stroke="${p.accent}" stroke-width="1"/>` +
    `<text x="123" y="65" text-anchor="middle" font-family="'JetBrains Mono',monospace" font-size="12" font-weight="700" fill="${p.accent}">${esc(entity.type.toUpperCase())}</text>` +
    `<text x="214" y="65" font-family="'JetBrains Mono',monospace" font-size="13" fill="${p.inkMuted}">${esc([entity.series, entity.saga, entity.canon].filter(Boolean).join(" · ") || "dragonballfr.com")}</text>` +
    (badgeInner
      ? `<svg x="${width - 102}" y="36" width="52" height="52" viewBox="${esc(badgeInner.viewBox)}">${badgeInner.inner}</svg>`
      : "") +
    mediaElement +
    `<rect x="${mediaBox.x}" y="${mediaBox.y}" width="${mediaBox.w}" height="${mediaBox.h}" rx="18" fill="none" stroke="${p.border}" stroke-width="1.5"/>` +
    titleSvg +
    subtitleSvg +
    descSvg +
    factsSvg +
    sheetRowsSvg +
    kindStripSvg +
    `<text x="${width - 48}" y="${footerY - 4}" text-anchor="end" font-family="'JetBrains Mono',monospace" font-size="12" fill="${p.inkMuted}">${esc(entity.webUrl.replace(/^https?:\/\//, ""))}</text>` +
    `</svg>\n`
  );
}
