// SPDX-License-Identifier: Apache-2.0
/**
 * Signed HLS & direct media stream proxy for `apps/server`.
 *
 * Allows `<video>` + `hls.js` on `tv.dragonballfr.com` to stream:
 *   - Direct CDN MP4 / HLS assets (`cdn.dragonballfr.com`)
 *   - Upstream HLS (`.m3u8`) streams stored in `bot.db_episodes` / `bot.db_movies` that require
 *     custom `stream_headers` (such as `Referer` or `Origin`) without leaking an open proxy.
 *
 * Every proxied sub-playlist or segment URL is signed with HMAC-SHA256 (`Bun.CryptoHasher`)
 * and expires automatically after 6 hours.
 */

export interface ResolvedMediaStream {
  url: string;
  headers: Record<string, string>;
  type: "hls" | "mp4";
  provider: string;
  lang: string;
}

const STREAM_TOKEN_TTL_SEC = 6 * 3600;
const FALLBACK_KEY = Bun.randomUUIDv7();

const STREAM_CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range, Content-Type, Accept",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Type",
};

function signingSecret(env: Readonly<Record<string, string | undefined>>): string {
  return (
    env.SHENRON_STREAM_PROXY_SECRET?.trim() ||
    env.SHENRON_CSRF_SECRET?.trim() ||
    env.BETTER_AUTH_SECRET?.trim() ||
    FALLBACK_KEY
  );
}

function hmacHex(secret: string, payload: string): string {
  const hasher = new Bun.CryptoHasher("sha256", secret);
  hasher.update(payload);
  return hasher.digest("hex");
}

function constantTimeEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isAllowedUpstreamUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    // Block loopback and link-local metadata endpoints (SSRF protection).
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "0.0.0.0" ||
      host.startsWith("169.254.") ||
      host.endsWith(".internal")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export interface SignedProxyPayload {
  u: string;
  h: Record<string, string>;
  exp: number;
}

export function signProxyToken(
  targetUrl: string,
  headers: Record<string, string>,
  env: Readonly<Record<string, string | undefined>>,
): string {
  const payload: SignedProxyPayload = {
    u: targetUrl,
    h: headers,
    exp: Math.floor(Date.now() / 1000) + STREAM_TOKEN_TTL_SEC,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = hmacHex(signingSecret(env), encoded);
  return `${encoded}.${sig}`;
}

export function verifyProxyToken(
  token: string,
  env: Readonly<Record<string, string | undefined>>,
): SignedProxyPayload | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = hmacHex(signingSecret(env), encoded);
  if (!constantTimeEq(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SignedProxyPayload;
    if (!parsed || typeof parsed.u !== "string" || typeof parsed.exp !== "number") return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (!isAllowedUpstreamUrl(parsed.u)) return null;
    return {
      u: parsed.u,
      h: parsed.h && typeof parsed.h === "object" ? parsed.h : {},
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

/** Rewrite an M3U8 playlist so variant playlists, keys, maps, and segments resolve via the signed proxy. */
export function rewriteM3u8Playlist(
  manifest: string,
  baseUrl: string,
  upstreamHeaders: Record<string, string>,
  proxyBasePath: string,
  env: Readonly<Record<string, string | undefined>>,
): string {
  const toProxyUrl = (rawRef: string): string => {
    try {
      const resolved = new URL(rawRef, baseUrl).toString();
      const token = signProxyToken(resolved, upstreamHeaders, env);
      return `${proxyBasePath}?t=${encodeURIComponent(token)}`;
    } catch {
      return rawRef;
    }
  };

  return manifest
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith("#")) {
        return line.replace(/URI="([^"]+)"/g, (_match, uri: string) => `URI="${toProxyUrl(uri)}"`);
      }
      return toProxyUrl(trimmed);
    })
    .join("\n");
}

function sanitizeUpstreamHeaders(
  upstreamHeaders: Record<string, string>,
  request: Request,
): Headers {
  const out = new Headers();
  for (const [key, value] of Object.entries(upstreamHeaders)) {
    const lower = key.toLowerCase();
    if (lower === "host" || lower === "cookie" || lower === "authorization") continue;
    if (typeof value === "string" && value.trim()) out.set(key, value.trim());
  }
  if (!out.has("User-Agent")) {
    out.set(
      "User-Agent",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36",
    );
  }
  const range = request.headers.get("range");
  if (range) out.set("Range", range);
  return out;
}

/** Build a signed `/api/v1/media/proxy?t=...` URL for valid external non-loopback assets. */
export function createMediaProxyUrl(
  targetUrl: string,
  env: Readonly<Record<string, string | undefined>>,
  headers: Record<string, string> = {},
): string | null {
  if (!isAllowedUpstreamUrl(targetUrl)) return null;
  const token = signProxyToken(targetUrl, headers, env);
  return `/api/v1/media/proxy?t=${encodeURIComponent(token)}`;
}

/** Stream or rewrite an upstream HLS playlist / media segment / MP4 / media asset file. */
export async function proxyUpstreamMedia(
  request: Request,
  targetUrl: string,
  upstreamHeaders: Record<string, string>,
  proxyBasePath: string,
  env: Readonly<Record<string, string | undefined>>,
  options?: { cacheControl?: string },
): Promise<Response> {
  if (!isAllowedUpstreamUrl(targetUrl)) {
    return new Response("Forbidden upstream stream origin", { status: 403, headers: STREAM_CORS });
  }

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method: request.method === "HEAD" ? "HEAD" : "GET",
      headers: sanitizeUpstreamHeaders(upstreamHeaders, request),
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return new Response("Upstream media stream unavailable", { status: 502, headers: STREAM_CORS });
  }

  if (!upstream.ok && upstream.status !== 206) {
    return new Response(`Upstream stream returned HTTP ${upstream.status}`, {
      status: upstream.status === 404 ? 404 : 502,
      headers: STREAM_CORS,
    });
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  const isPlaylist =
    targetUrl.toLowerCase().includes(".m3u8") ||
    contentType.toLowerCase().includes("mpegurl") ||
    contentType.toLowerCase().includes("vnd.apple.mpegurl");

  if (isPlaylist && request.method !== "HEAD") {
    const text = await upstream.text();
    const rewritten = rewriteM3u8Playlist(
      text,
      upstream.url || targetUrl,
      upstreamHeaders,
      proxyBasePath,
      env,
    );
    return new Response(rewritten, {
      status: 200,
      headers: {
        ...STREAM_CORS,
        "Content-Type": "application/vnd.apple.mpegurl; charset=utf-8",
        "Cache-Control": "private, max-age=30",
      },
    });
  }

  const headers = new Headers(STREAM_CORS);
  for (const h of ["content-type", "content-length", "content-range", "accept-ranges", "etag"]) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  headers.set("Cache-Control", options?.cacheControl ?? "public, max-age=300");

  return new Response(request.method === "HEAD" ? null : upstream.body, {
    status: upstream.status,
    headers,
  });
}

/**
 * Recursively tries each resolved stream candidate in priority order and returns the first
 * healthy HTTP 200/206 stream (playlist or media bytes), tagging the winning provider.
 */
export async function proxyFirstHealthyStream(
  request: Request,
  candidates: readonly ResolvedMediaStream[],
  proxyBasePath: string,
  env: Readonly<Record<string, string | undefined>>,
): Promise<Response> {
  let lastResponse: Response | null = null;
  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i]!;
    const response = await proxyUpstreamMedia(
      request,
      candidate.url,
      candidate.headers,
      proxyBasePath,
      env,
    );
    if (response.ok || response.status === 206) {
      const headers = new Headers(response.headers);
      headers.set("X-Shenron-Stream-Provider", candidate.provider);
      headers.set("X-Shenron-Stream-Lang", candidate.lang);
      headers.set("X-Shenron-Stream-Attempt", String(i + 1));
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }
    lastResponse = response;
  }
  return (
    lastResponse ??
    new Response("No healthy upstream stream available", { status: 502, headers: STREAM_CORS })
  );
}
