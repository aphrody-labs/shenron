// SPDX-License-Identifier: Apache-2.0
/**
 * Pure-TypeScript perceptual hashing (`dHash`, `aHash`), HSV/RGB color signature
 * extraction, pure-Web PNG/BMP decoding (Cloudflare Workers safe — no `sharp`),
 * and strict SSRF-safe media source allowlist validation for `/lens`.
 */

import { ALL_TRUSTED_MEDIA_HOSTS } from "@aphrody/shenron-config/public-urls";
import { resolveApprovedMediaUrl } from "@aphrody/shenron-ui/toriyama-svg/render";
import { ASSET_ORIGIN, CDN_ORIGIN, SITE_URL } from "./config";
import type { LensClientSignature, LensCropBox } from "./lens-types";
import { TV_ORIGIN } from "./tv";

const MAX_DECODE_DIMENSION = 4096;
const MAX_DECODE_PIXELS = 12_000_000;
const HEX_16_RE = /^[0-9a-f]{16}$/i;
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const IPV4_LITERAL_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const NUMERIC_HOST_RE = /^(?:\d+|0x[0-9a-f]+)$/i;

const NIBBLE_POPCOUNT = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4] as const;

const CONFIGURED_HOSTNAMES: ReadonlySet<string> = new Set(
  [SITE_URL, CDN_ORIGIN, ASSET_ORIGIN, TV_ORIGIN]
    .map((origin) => {
      try {
        return new URL(origin).hostname.toLowerCase();
      } catch {
        return "";
      }
    })
    .filter(Boolean),
);

const ALLOWED_PORTS: ReadonlySet<string> = new Set(
  [SITE_URL, CDN_ORIGIN, ASSET_ORIGIN, TV_ORIGIN]
    .map((origin) => {
      try {
        return new URL(origin).port;
      } catch {
        return "";
      }
    })
    .filter(Boolean),
);

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function normalizeCropBox(
  input: Partial<LensCropBox> | null | undefined,
): LensCropBox | null {
  if (!input || typeof input !== "object") return null;
  const x = Number(input.x);
  const y = Number(input.y);
  const w = Number(input.w);
  const h = Number(input.h);
  if (![x, y, w, h].every(Number.isFinite)) return null;
  const clampedX = clamp01(x);
  const clampedY = clamp01(y);
  const maxW = Math.max(0, 1 - clampedX);
  const maxH = Math.max(0, 1 - clampedY);
  const clampedW = Math.min(maxW, Math.max(0, w));
  const clampedH = Math.min(maxH, Math.max(0, h));
  if (clampedW < 0.02 || clampedH < 0.02) return null;
  return {
    x: Number(clampedX.toFixed(4)),
    y: Number(clampedY.toFixed(4)),
    w: Number(clampedW.toFixed(4)),
    h: Number(clampedH.toFixed(4)),
  };
}

function isPrivateOrDisallowedHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  if (!lower) return true;
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower === "0.0.0.0" ||
    lower === "metadata.google.internal"
  ) {
    return true;
  }
  if (lower.startsWith("[") || lower.includes(":")) return true;
  if (IPV4_LITERAL_RE.test(lower) || NUMERIC_HOST_RE.test(lower)) return true;
  return false;
}

export function isTrustedLensHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  if (isPrivateOrDisallowedHostname(lower)) return false;
  if (CONFIGURED_HOSTNAMES.has(lower)) return true;
  for (const pattern of ALL_TRUSTED_MEDIA_HOSTS) {
    const clean = pattern.trim().toLowerCase();
    if (!clean) continue;
    if (clean.startsWith("**.")) {
      const domain = clean.slice(3);
      if (lower === domain || lower.endsWith(`.${domain}`)) return true;
    } else if (lower === clean) {
      return true;
    }
  }
  return false;
}

function hasControlOrWhitespace(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f || /\s/.test(value[i] ?? "")) {
      return true;
    }
  }
  return false;
}

/**
 * Strictly validates a remote image URL or safe relative path for server-side reverse search.
 * Prevents SSRF against loopback, link-local metadata endpoints, private IPs, credentials,
 * non-HTTPS remotes, and arbitrary external hosts.
 */
export function resolveLensSourceUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048 || hasControlOrWhitespace(trimmed)) return null;

  // Safe relative site paths (never protocol-relative `//evil.com`)
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//")) return null;
    if (trimmed.includes("\\") || trimmed.includes("..")) return null;
    try {
      const resolved = new URL(trimmed, SITE_URL);
      const allowedHostSet = new Set([...CONFIGURED_HOSTNAMES, resolved.hostname.toLowerCase()]);
      return resolveApprovedMediaUrl(resolved.toString(), {
        siteOrigin: SITE_URL,
        cdnOrigin: CDN_ORIGIN,
        allowedHosts: allowedHostSet,
      });
    } catch {
      return null;
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.username || parsed.password) return null;
  if (parsed.protocol !== "https:") return null;
  if (parsed.port && !ALLOWED_PORTS.has(parsed.port)) return null;

  const host = parsed.hostname.toLowerCase();
  if (!isTrustedLensHostname(host)) return null;

  return resolveApprovedMediaUrl(parsed.toString(), {
    siteOrigin: SITE_URL,
    cdnOrigin: CDN_ORIGIN,
    allowedHosts: new Set([...CONFIGURED_HOSTNAMES, host]),
  });
}

export function rgbToLuma(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function cropRgba(
  rgba: Uint8Array,
  width: number,
  height: number,
  crop: LensCropBox | null | undefined,
): { rgba: Uint8Array; width: number; height: number } {
  const norm = normalizeCropBox(crop);
  if (!norm || (norm.x === 0 && norm.y === 0 && norm.w >= 0.999 && norm.h >= 0.999)) {
    return { rgba, width, height };
  }
  const startX = Math.max(0, Math.min(width - 1, Math.floor(norm.x * width)));
  const startY = Math.max(0, Math.min(height - 1, Math.floor(norm.y * height)));
  const cropW = Math.max(1, Math.min(width - startX, Math.round(norm.w * width)));
  const cropH = Math.max(1, Math.min(height - startY, Math.round(norm.h * height)));
  const out = new Uint8Array(cropW * cropH * 4);
  for (let row = 0; row < cropH; row++) {
    const srcOffset = ((startY + row) * width + startX) * 4;
    const dstOffset = row * cropW * 4;
    out.set(rgba.subarray(srcOffset, srcOffset + cropW * 4), dstOffset);
  }
  return { rgba: out, width: cropW, height: cropH };
}

export function resizeRgbaBilinear(
  rgba: Uint8Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): Uint8Array {
  const out = new Uint8Array(dstW * dstH * 4);
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) return out;
  for (let y = 0; y < dstH; y++) {
    const gy = dstH === 1 ? 0 : (y * (srcH - 1)) / (dstH - 1);
    const y0 = Math.floor(gy);
    const y1 = Math.min(srcH - 1, y0 + 1);
    const wy = gy - y0;
    for (let x = 0; x < dstW; x++) {
      const gx = dstW === 1 ? 0 : (x * (srcW - 1)) / (dstW - 1);
      const x0 = Math.floor(gx);
      const x1 = Math.min(srcW - 1, x0 + 1);
      const wx = gx - x0;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;

      const outIdx = (y * dstW + x) * 4;
      for (let c = 0; c < 4; c++) {
        const top = (rgba[i00 + c] ?? 0) * (1 - wx) + (rgba[i10 + c] ?? 0) * wx;
        const bot = (rgba[i01 + c] ?? 0) * (1 - wx) + (rgba[i11 + c] ?? 0) * wx;
        out[outIdx + c] = Math.round(top * (1 - wy) + bot * wy);
      }
    }
  }
  return out;
}

function bits64ToHex(bits: readonly number[]): string {
  let out = "";
  for (let i = 0; i < 64; i += 4) {
    const nibble =
      ((bits[i] ?? 0) << 3) |
      ((bits[i + 1] ?? 0) << 2) |
      ((bits[i + 2] ?? 0) << 1) |
      (bits[i + 3] ?? 0);
    out += nibble.toString(16);
  }
  return out;
}

export function computeDHashFromRgba(rgba: Uint8Array, width: number, height: number): string {
  const scaled = resizeRgbaBilinear(rgba, width, height, 9, 8);
  const bits: number[] = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const li = (y * 9 + x) * 4;
      const ri = (y * 9 + (x + 1)) * 4;
      const left = rgbToLuma(scaled[li] ?? 0, scaled[li + 1] ?? 0, scaled[li + 2] ?? 0);
      const right = rgbToLuma(scaled[ri] ?? 0, scaled[ri + 1] ?? 0, scaled[ri + 2] ?? 0);
      bits.push(left > right ? 1 : 0);
    }
  }
  return bits64ToHex(bits);
}

export function computeAHashFromRgba(rgba: Uint8Array, width: number, height: number): string {
  const scaled = resizeRgbaBilinear(rgba, width, height, 8, 8);
  const lumas: number[] = [];
  let sum = 0;
  for (let i = 0; i < 64; i++) {
    const idx = i * 4;
    const l = rgbToLuma(scaled[idx] ?? 0, scaled[idx + 1] ?? 0, scaled[idx + 2] ?? 0);
    lumas.push(l);
    sum += l;
  }
  const mean = sum / 64;
  return bits64ToHex(lumas.map((l) => (l >= mean ? 1 : 0)));
}

function toHexByte(v: number): string {
  return Math.max(0, Math.min(255, Math.round(v)))
    .toString(16)
    .padStart(2, "0");
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const s = max === 0 ? 0 : delta / max;
  if (delta === 0) return { h: -1, s, v: max };
  let h = 0;
  if (max === rn) h = ((gn - bn) / delta) % 6;
  else if (max === gn) h = (bn - rn) / delta + 2;
  else h = (rn - gn) / delta + 4;
  h = Math.round(h * 60);
  if (h < 0) h += 360;
  return { h, s, v: max };
}

export function extractColorSignatureFromRgba(
  rgba: Uint8Array,
  width: number,
  height: number,
): Pick<LensClientSignature, "dominantHex" | "hue" | "luma" | "contrast" | "saturation"> {
  const grid = resizeRgbaBilinear(rgba, width, height, 16, 16);
  const total = 256;
  const lumas = new Float64Array(total);
  let lumaSum = 0;
  let satSum = 0;
  let rWeighted = 0;
  let gWeighted = 0;
  let bWeighted = 0;
  let weightSum = 0;

  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    const a = (grid[idx + 3] ?? 255) / 255;
    if (a < 0.05) continue;
    const r = grid[idx] ?? 0;
    const g = grid[idx + 1] ?? 0;
    const b = grid[idx + 2] ?? 0;
    const lum = rgbToLuma(r, g, b) / 255;
    const hsv = rgbToHsv(r, g, b);
    lumas[i] = lum;
    lumaSum += lum;
    satSum += hsv.s;
    const weight = (0.35 + hsv.s * 0.65) * a;
    rWeighted += r * weight;
    gWeighted += g * weight;
    bWeighted += b * weight;
    weightSum += weight;
  }

  const meanLuma = lumaSum / total;
  let variance = 0;
  for (let i = 0; i < total; i++) {
    const d = (lumas[i] ?? 0) - meanLuma;
    variance += d * d;
  }
  const contrast = clamp01(Math.sqrt(variance / total) * 2.1);
  const saturation = clamp01(satSum / total);
  const domR = weightSum > 0 ? rWeighted / weightSum : 128;
  const domG = weightSum > 0 ? gWeighted / weightSum : 128;
  const domB = weightSum > 0 ? bWeighted / weightSum : 128;
  const domHsv = rgbToHsv(domR, domG, domB);
  const dominantHex = `#${toHexByte(domR)}${toHexByte(domG)}${toHexByte(domB)}`;
  const hue = domHsv.s < 0.08 ? -1 : domHsv.h;

  return {
    dominantHex,
    hue,
    luma: Number(meanLuma.toFixed(3)),
    contrast: Number(contrast.toFixed(3)),
    saturation: Number(saturation.toFixed(3)),
  };
}

export function computeSignatureFromRgba(
  rgba: Uint8Array,
  width: number,
  height: number,
  crop?: LensCropBox | null,
): LensClientSignature {
  const region = cropRgba(rgba, width, height, crop);
  const dHash = computeDHashFromRgba(region.rgba, region.width, region.height);
  const aHash = computeAHashFromRgba(region.rgba, region.width, region.height);
  const color = extractColorSignatureFromRgba(region.rgba, region.width, region.height);
  return {
    dHash,
    aHash,
    ...color,
    width: region.width,
    height: region.height,
  };
}

export function parseClientSignature(input: unknown): LensClientSignature | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const dHash =
    typeof raw.dHash === "string" && HEX_16_RE.test(raw.dHash) ? raw.dHash.toLowerCase() : null;
  const aHash =
    typeof raw.aHash === "string" && HEX_16_RE.test(raw.aHash) ? raw.aHash.toLowerCase() : null;
  const dominantHex =
    typeof raw.dominantHex === "string" && HEX_COLOR_RE.test(raw.dominantHex)
      ? raw.dominantHex.toLowerCase()
      : "#808080";
  const hue = Number(raw.hue);
  const luma = Number(raw.luma);
  const contrast = Number(raw.contrast);
  const saturation = Number(raw.saturation);
  if (!dHash || !aHash) return null;
  if (![hue, luma, contrast, saturation].every(Number.isFinite)) return null;
  return {
    dHash,
    aHash,
    dominantHex,
    hue: hue < 0 ? -1 : Math.max(0, Math.min(359, Math.round(hue))),
    luma: clamp01(luma),
    contrast: clamp01(contrast),
    saturation: clamp01(saturation),
    width: typeof raw.width === "number" && raw.width > 0 ? Math.round(raw.width) : undefined,
    height: typeof raw.height === "number" && raw.height > 0 ? Math.round(raw.height) : undefined,
  };
}

export function hammingDistanceHex(a: string, b: string): number {
  if (!HEX_16_RE.test(a) || !HEX_16_RE.test(b)) return 64;
  let dist = 0;
  for (let i = 0; i < 16; i++) {
    const na = Number.parseInt(a[i] ?? "0", 16);
    const nb = Number.parseInt(b[i] ?? "0", 16);
    dist += NIBBLE_POPCOUNT[na ^ nb] ?? 0;
  }
  return dist;
}

export function hashSimilarity(a: string, b: string): number {
  return clamp01(1 - hammingDistanceHex(a, b) / 64);
}

function parseHexRgb(hex: string): [number, number, number] {
  if (!HEX_COLOR_RE.test(hex)) return [128, 128, 128];
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

export function colorSignatureSimilarity(
  a: Pick<LensClientSignature, "dominantHex" | "hue" | "luma" | "contrast" | "saturation">,
  b: Pick<LensClientSignature, "dominantHex" | "hue" | "luma" | "contrast" | "saturation">,
): number {
  const [ar, ag, ab] = parseHexRgb(a.dominantHex);
  const [br, bg, bb] = parseHexRgb(b.dominantHex);
  const rgbDist = Math.hypot(ar - br, ag - bg, ab - bb) / Math.hypot(255, 255, 255);
  const hexSim = clamp01(1 - rgbDist * 1.45);

  let hueSim = 0.72;
  if (a.hue >= 0 && b.hue >= 0) {
    const rawDiff = Math.abs(a.hue - b.hue);
    const circularDiff = Math.min(rawDiff, 360 - rawDiff);
    hueSim = clamp01(1 - circularDiff / 140);
  } else if (a.hue < 0 && b.hue < 0) {
    hueSim = 0.94;
  } else {
    hueSim = 0.45;
  }

  const lumaSim = clamp01(1 - Math.abs(a.luma - b.luma) * 1.6);
  const contrastSim = clamp01(1 - Math.abs(a.contrast - b.contrast) * 1.8);
  const satSim = clamp01(1 - Math.abs(a.saturation - b.saturation) * 1.6);

  return clamp01(
    hexSim * 0.34 + hueSim * 0.26 + lumaSim * 0.18 + satSim * 0.12 + contrastSim * 0.1,
  );
}

function readU32Be(bytes: Uint8Array, offset: number): number {
  return (
    (((bytes[offset] ?? 0) << 24) |
      ((bytes[offset + 1] ?? 0) << 16) |
      ((bytes[offset + 2] ?? 0) << 8) |
      (bytes[offset + 3] ?? 0)) >>>
    0
  );
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Pure-Web PNG RGBA decoder backed by Web Standard `DecompressionStream("deflate")`.
 * Supports 8-bit grayscale, RGB, indexed PLTE, grayscale+alpha, and RGBA non-interlaced PNGs.
 */
export async function decodePngToRgba(
  bytes: Uint8Array,
): Promise<{ rgba: Uint8Array; width: number; height: number } | null> {
  if (bytes.byteLength < 33) return null;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== sig[i]) return null;
  }

  let pos = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette: Uint8Array | null = null;
  const idatChunks: Uint8Array[] = [];

  while (pos + 12 <= bytes.byteLength) {
    const length = readU32Be(bytes, pos);
    const type = String.fromCharCode(
      bytes[pos + 4] ?? 0,
      bytes[pos + 5] ?? 0,
      bytes[pos + 6] ?? 0,
      bytes[pos + 7] ?? 0,
    );
    const dataStart = pos + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.byteLength) return null;
    const chunk = bytes.subarray(dataStart, dataEnd);

    if (type === "IHDR") {
      if (length !== 13) return null;
      width = readU32Be(chunk, 0);
      height = readU32Be(chunk, 4);
      bitDepth = chunk[8] ?? 0;
      colorType = chunk[9] ?? 0;
      interlace = chunk[12] ?? 0;
      if (
        width <= 0 ||
        height <= 0 ||
        width > MAX_DECODE_DIMENSION ||
        height > MAX_DECODE_DIMENSION ||
        width * height > MAX_DECODE_PIXELS ||
        bitDepth !== 8 ||
        interlace !== 0
      ) {
        return null;
      }
    } else if (type === "PLTE") {
      palette = chunk;
    } else if (type === "IDAT") {
      idatChunks.push(chunk);
    } else if (type === "IEND") {
      break;
    }

    pos = dataEnd + 4;
  }

  if (
    width === 0 ||
    height === 0 ||
    idatChunks.length === 0 ||
    typeof DecompressionStream === "undefined"
  ) {
    return null;
  }

  const channels =
    colorType === 0
      ? 1
      : colorType === 2
        ? 3
        : colorType === 3
          ? 1
          : colorType === 4
            ? 2
            : colorType === 6
              ? 4
              : 0;
  if (channels === 0) return null;
  if (colorType === 3 && !palette) return null;

  const totalCompressed = idatChunks.reduce((acc, c) => acc + c.byteLength, 0);
  const compressed = new Uint8Array(totalCompressed);
  let writeOffset = 0;
  for (const c of idatChunks) {
    compressed.set(c, writeOffset);
    writeOffset += c.byteLength;
  }

  let raw: Uint8Array;
  try {
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate"));
    raw = new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }

  const rowBytes = width * channels;
  const expectedLen = height * (1 + rowBytes);
  if (raw.byteLength < expectedLen) return null;

  const recon = new Uint8Array(height * rowBytes);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (1 + rowBytes)] ?? 0;
    const scanStart = y * (1 + rowBytes) + 1;
    const outStart = y * rowBytes;
    const prevStart = (y - 1) * rowBytes;
    for (let i = 0; i < rowBytes; i++) {
      const x = raw[scanStart + i] ?? 0;
      const a = i >= channels ? (recon[outStart + i - channels] ?? 0) : 0;
      const b = y > 0 ? (recon[prevStart + i] ?? 0) : 0;
      const c = y > 0 && i >= channels ? (recon[prevStart + i - channels] ?? 0) : 0;
      let val = x;
      if (filter === 1) val = (x + a) & 0xff;
      else if (filter === 2) val = (x + b) & 0xff;
      else if (filter === 3) val = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (x + paethPredictor(a, b, c)) & 0xff;
      recon[outStart + i] = val;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  for (let p = 0; p < width * height; p++) {
    const dst = p * 4;
    if (colorType === 6) {
      const src = p * 4;
      rgba[dst] = recon[src] ?? 0;
      rgba[dst + 1] = recon[src + 1] ?? 0;
      rgba[dst + 2] = recon[src + 2] ?? 0;
      rgba[dst + 3] = recon[src + 3] ?? 255;
    } else if (colorType === 2) {
      const src = p * 3;
      rgba[dst] = recon[src] ?? 0;
      rgba[dst + 1] = recon[src + 1] ?? 0;
      rgba[dst + 2] = recon[src + 2] ?? 0;
      rgba[dst + 3] = 255;
    } else if (colorType === 0) {
      const v = recon[p] ?? 0;
      rgba[dst] = v;
      rgba[dst + 1] = v;
      rgba[dst + 2] = v;
      rgba[dst + 3] = 255;
    } else if (colorType === 4) {
      const src = p * 2;
      const v = recon[src] ?? 0;
      rgba[dst] = v;
      rgba[dst + 1] = v;
      rgba[dst + 2] = v;
      rgba[dst + 3] = recon[src + 1] ?? 255;
    } else if (colorType === 3 && palette) {
      const pi = (recon[p] ?? 0) * 3;
      rgba[dst] = palette[pi] ?? 0;
      rgba[dst + 1] = palette[pi + 1] ?? 0;
      rgba[dst + 2] = palette[pi + 2] ?? 0;
      rgba[dst + 3] = 255;
    }
  }

  return { rgba, width, height };
}

export function decodeBmpToRgba(
  bytes: Uint8Array,
): { rgba: Uint8Array; width: number; height: number } | null {
  if (bytes.byteLength < 54 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const pixelOffset = view.getUint32(10, true);
  const dibSize = view.getUint32(14, true);
  if (dibSize < 40) return null;
  const width = view.getInt32(18, true);
  const rawHeight = view.getInt32(22, true);
  const bpp = view.getUint16(28, true);
  const compression = view.getUint32(30, true);
  const height = Math.abs(rawHeight);
  if (
    width <= 0 ||
    height <= 0 ||
    width > MAX_DECODE_DIMENSION ||
    height > MAX_DECODE_DIMENSION ||
    width * height > MAX_DECODE_PIXELS ||
    compression !== 0 ||
    (bpp !== 24 && bpp !== 32)
  ) {
    return null;
  }

  const bytesPerPixel = bpp / 8;
  const rowStride = Math.floor((width * bpp + 31) / 32) * 4;
  if (pixelOffset + rowStride * height > bytes.byteLength) return null;
  const topDown = rawHeight < 0;
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const srcY = topDown ? y : height - 1 - y;
    const rowStart = pixelOffset + srcY * rowStride;
    for (let x = 0; x < width; x++) {
      const src = rowStart + x * bytesPerPixel;
      const dst = (y * width + x) * 4;
      rgba[dst] = bytes[src + 2] ?? 0;
      rgba[dst + 1] = bytes[src + 1] ?? 0;
      rgba[dst + 2] = bytes[src] ?? 0;
      rgba[dst + 3] = bpp === 32 ? (bytes[src + 3] ?? 255) : 255;
    }
  }
  return { rgba, width, height };
}

/**
 * Decodes PNG or BMP server-side without native dependencies.
 * For JPEG/WebP/GIF on Cloudflare Workers, returns `null` cleanly so callers can
 * rely on client-extracted canvas signature or Cloudflare `IMAGES` binding + Vision OCR.
 */
export async function decodeImageBytesPureTs(
  bytes: Uint8Array,
): Promise<{ rgba: Uint8Array; width: number; height: number } | null> {
  if (bytes.byteLength < 12) return null;
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return decodePngToRgba(bytes);
  }
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return decodeBmpToRgba(bytes);
  }
  return null;
}

export function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.byteLength));
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}
