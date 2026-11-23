// SPDX-License-Identifier: Apache-2.0
/**
 * Native Bun 1.4.5 HTTP primitives for `apps/server`:
 *   - `Bun.CryptoHasher` SHA-256 + constant-time Bearer token verification
 *   - `Bun.randomUUIDv7()` request tracing (`X-Request-Id`)
 *   - `Bun.CSRF.generate` / `Bun.CSRF.verify`
 *   - `Bun.zstdCompressSync` / `Bun.gzipSync` Accept-Encoding negotiation (>= 1024 bytes)
 *   - `Bun.color` hex + RGBA aura color normalization
 *   - `Bun.CookieMap` theme cookie parsing (`neutral` | `goku` | `beerus`)
 */
import { timingSafeEqual } from "node:crypto";

export const VALID_THEMES = ["neutral", "goku", "beerus"] as const;
export type ShenronTheme = (typeof VALID_THEMES)[number];
export const THEME_COOKIE_NAME = "shenron_theme";
export const THEME_COOKIE_MAX_AGE = 31_536_000;
export const COMPRESSION_THRESHOLD_BYTES = 1024;

export interface NormalizedAuraColor {
  hex: string;
  rgba: { r: number; g: number; b: number; a: number };
  rgb: string;
}

const SERIES_AURA_HEX: Readonly<Record<string, string>> = {
  DB: "#f59e0b",
  DBZ: "#ff7a1a",
  DBZ_KAI: "#ff7a1a",
  DBZ_KAI_FINAL: "#ffd147",
  DBGT: "#ef4444",
  DBS: "#7db3f0",
  DBS_BEERUS: "#c84bff",
  DB_DAIMA: "#38c6ff",
  SDBH: "#edc760",
  GAMES: "#edc760",
};

const FALLBACK_AURA_HEX = "#edc760";

/** Parse and normalize any CSS/hex color via native `Bun.color`. */
export function normalizeAuraColor(input: string | null | undefined): NormalizedAuraColor {
  const candidate = input?.trim() || FALLBACK_AURA_HEX;
  const hex = Bun.color(candidate, "hex") ?? Bun.color(FALLBACK_AURA_HEX, "hex") ?? FALLBACK_AURA_HEX;
  const rgba = Bun.color(hex, "{rgba}") ?? { r: 237, g: 199, b: 96, a: 1 };
  return {
    hex,
    rgba,
    rgb: `${rgba.r}, ${rgba.g}, ${rgba.b}`,
  };
}

/** Resolve the calibrated aura color for a Dragon Ball series via `Bun.color`. */
export function seriesAuraColor(series: string | null | undefined): NormalizedAuraColor {
  const key = series?.trim().toUpperCase() ?? "";
  return normalizeAuraColor(SERIES_AURA_HEX[key] ?? FALLBACK_AURA_HEX);
}

/** Constant-time Bearer token check using native `Bun.CryptoHasher` (SHA-256). */
export function verifyBearerToken(header: string | null, expected: string): boolean {
  if (!header || !expected) return false;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const provided = match?.[1]?.trim();
  if (!provided) return false;
  const a = new Bun.CryptoHasher("sha256").update(provided).digest();
  const b = new Bun.CryptoHasher("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Generate a time-ordered UUIDv7 request ID via `Bun.randomUUIDv7()`. */
export function requestId(): string {
  return Bun.randomUUIDv7();
}

const EPHEMERAL_CSRF_SECRET = Bun.randomUUIDv7();

export function resolveCsrfSecret(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return (
    env.SHENRON_CSRF_SECRET?.trim() ||
    env.BETTER_AUTH_SECRET?.trim() ||
    env.SHENRON_BOT_API_TOKEN?.trim() ||
    EPHEMERAL_CSRF_SECRET
  );
}

/** Generate a native `Bun.CSRF` token. */
export function generateCsrfToken(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return Bun.CSRF.generate(resolveCsrfSecret(env));
}

/** Verify a native `Bun.CSRF` token. */
export function verifyCsrfToken(
  token: string | null | undefined,
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  const clean = token?.trim();
  if (!clean) return false;
  try {
    return Bun.CSRF.verify(clean, { secret: resolveCsrfSecret(env) });
  } catch {
    return false;
  }
}

export function parseThemeValue(value: unknown): ShenronTheme | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return (VALID_THEMES as readonly string[]).includes(normalized)
    ? (normalized as ShenronTheme)
    : null;
}

/** Read `shenron_theme` using native `Bun.CookieMap` (defaults to `"neutral"`). */
export function readThemeCookie(request: Request): ShenronTheme {
  const cookies = new Bun.CookieMap(request.headers.get("cookie") ?? "");
  return parseThemeValue(cookies.get(THEME_COOKIE_NAME)) ?? "neutral";
}

function mergeVary(headers: Headers, token: string): void {
  const existing = headers.get("Vary");
  if (!existing) {
    headers.set("Vary", token);
    return;
  }
  const parts = existing
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.some((p) => p.toLowerCase() === token.toLowerCase())) {
    parts.push(token);
    headers.set("Vary", parts.join(", "));
  }
}

function negotiateEncoding(acceptEncoding: string | null): "zstd" | "gzip" | null {
  if (!acceptEncoding) return null;
  const lower = acceptEncoding.toLowerCase();
  if (/\bzstd\b/.test(lower) && !/\bzstd\s*;\s*q=0(?:\.0+)?\b/.test(lower)) return "zstd";
  if (/\bgzip\b/.test(lower) && !/\bgzip\s*;\s*q=0(?:\.0+)?\b/.test(lower)) return "gzip";
  return null;
}

/**
 * Build a response with `X-Request-Id: Bun.randomUUIDv7()` and native `Bun.zstdCompressSync` /
 * `Bun.gzipSync` compression when payload >= 1024 bytes and client advertises support.
 */
export function compressedResponse(
  request: Request,
  body: string,
  options: {
    status?: number;
    contentType: string;
    headers?: Record<string, string> | Headers;
  },
): Response {
  const status = options.status ?? 200;
  const headers = new Headers(options.headers);
  headers.set("Content-Type", options.contentType);
  if (!headers.has("X-Request-Id")) headers.set("X-Request-Id", requestId());

  const isHead = request.method.toUpperCase() === "HEAD";
  const byteLength = Buffer.byteLength(body, "utf8");
  const encoding =
    !isHead && byteLength >= COMPRESSION_THRESHOLD_BYTES
      ? negotiateEncoding(request.headers.get("accept-encoding"))
      : null;

  if (encoding === "zstd") {
    const compressed = Bun.zstdCompressSync(body);
    headers.set("Content-Encoding", "zstd");
    mergeVary(headers, "Accept-Encoding");
    return new Response(new Uint8Array(compressed), { status, headers });
  }
  if (encoding === "gzip") {
    const compressed = Bun.gzipSync(body);
    headers.set("Content-Encoding", "gzip");
    mergeVary(headers, "Accept-Encoding");
    return new Response(new Uint8Array(compressed), { status, headers });
  }

  mergeVary(headers, "Accept-Encoding");
  return new Response(isHead ? null : body, { status, headers });
}
