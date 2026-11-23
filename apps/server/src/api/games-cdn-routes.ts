// SPDX-License-Identifier: Apache-2.0
/**
 * Real-time Dragon Ball Games CDN + Steam Proxy handler for `apps/server`.
 *
 * Exposes:
 *   - `GET /api/v1/games/cdn/manifest`      -> live `fr1` XFS CDN manifest for all Dragon Ball games
 *   - `GET /api/v1/games/cdn/:slug/manifest` -> live file list for a game
 *   - `GET /api/v1/games/cdn/:slug/*`        -> zero-copy HTTP Range streaming proxy to `fr1` XFS
 *   - `GET /api/v1/games/steam/:appId`       -> live Steam Store + players + XFS install status proxy
 */

export function resolveGamesCdnOrigin(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return (env.SHENRON_GAMES_CDN_URL?.trim() || "http://10.200.77.1:8800").replace(/\/+$/, "");
}

export async function proxyGamesCdnRequest(
  request: Request,
  url: URL,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<Response | null> {
  const pathname = url.pathname;
  const origin = resolveGamesCdnOrigin(env);

  if (pathname === "/api/v1/games/cdn/manifest") {
    const upstream = await fetch(`${origin}/manifest.json`, {
      signal: AbortSignal.timeout(10_000),
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=15, stale-while-revalidate=60",
      },
    });
  }

  const steamMatch = /^\/api\/v1\/games\/steam\/(\d+)$/.exec(pathname);
  if (steamMatch) {
    const appId = steamMatch[1]!;
    const upstream = await fetch(`${origin}/steam/app/${appId}`, {
      signal: AbortSignal.timeout(10_000),
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=60, stale-while-revalidate=120",
      },
    });
  }

  const cdnMatch = /^\/api\/v1\/games\/cdn\/([a-z0-9_-]+)(?:\/(.*))?$/.exec(pathname);
  if (!cdnMatch) return null;

  const slug = cdnMatch[1]!;
  const rel = cdnMatch[2] ?? "manifest.json";
  const upstreamHeaders = new Headers();
  const range = request.headers.get("range");
  if (range) upstreamHeaders.set("range", range);
  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch) upstreamHeaders.set("if-none-match", ifNoneMatch);

  const upstream = await fetch(`${origin}/games/${slug}/${rel}`, {
    method: request.method === "HEAD" ? "HEAD" : "GET",
    headers: upstreamHeaders,
    signal: AbortSignal.timeout(30_000),
  });

  const outHeaders = new Headers();
  for (const key of [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
    "etag",
    "cache-control",
  ]) {
    const val = upstream.headers.get(key);
    if (val) outHeaders.set(key, val);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: outHeaders,
  });
}
