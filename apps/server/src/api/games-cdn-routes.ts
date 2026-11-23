// SPDX-License-Identifier: Apache-2.0
/**
 * Real-time Dragon Ball Games CDN + Steam Proxy handler for `apps/server`
 * with Redis caching, Postgres `games_cdn_catalog` fallback, and Steam Web API crawl on miss.
 *
 * Exposes:
 *   - `GET /api/v1/games/cdn/manifest`      -> cached/live `fr1` XFS CDN manifest (+ PG fallback)
 *   - `GET /api/v1/games/cdn/:slug/manifest` -> live file list for a game
 *   - `GET /api/v1/games/cdn/:slug/*`        -> zero-copy HTTP Range streaming proxy to `fr1` XFS
 *   - `GET /api/v1/games/steam/:appId`       -> cached/live Steam Store + players (fr1 or web crawl)
 */
import type { BackendDataStore } from "./data-store";
import type { RealtimeEnrichmentEngine } from "./realtime-crawler";

export function resolveGamesCdnOrigin(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return (env.SHENRON_GAMES_CDN_URL?.trim() || "http://10.200.77.1:8800").replace(/\/+$/, "");
}

export async function proxyGamesCdnRequest(
  request: Request,
  url: URL,
  env: Readonly<Record<string, string | undefined>> = process.env,
  deps: { store?: BackendDataStore; crawler?: RealtimeEnrichmentEngine } = {},
): Promise<Response | null> {
  const pathname = url.pathname;
  const origin = resolveGamesCdnOrigin(env);

  if (pathname === "/api/v1/games/cdn/manifest") {
    const cacheKey = "shenron:games:cdn:manifest:v1";
    const cached = await deps.store?.readCache?.(cacheKey);
    if (cached) {
      return new Response(cached, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=15, stale-while-revalidate=60",
          "X-Shenron-Source": "redis",
        },
      });
    }

    try {
      const upstream = await fetch(`${origin}/manifest.json`, {
        signal: AbortSignal.timeout(4500),
      });
      if (upstream.ok) {
        const text = await upstream.text();
        await deps.store?.writeCache?.(cacheKey, text, 20);
        return new Response(text, {
          status: 200,
          headers: {
            "Content-Type": upstream.headers.get("content-type") ?? "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=15, stale-while-revalidate=60",
            "X-Shenron-Source": "fr1-xfs",
          },
        });
      }
    } catch {
      // Fallback to Postgres / crawler manifest below
    }

    if (deps.crawler) {
      const preload = await deps.crawler.getGamesPreload({ includeSteam: false });
      const payload = JSON.stringify({ games: preload.cdnGames, source: preload.source });
      await deps.store?.writeCache?.(cacheKey, payload, 20);
      return new Response(payload, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=15, stale-while-revalidate=60",
          "X-Shenron-Source": preload.source,
        },
      });
    }
    return null;
  }

  const steamMatch = /^\/api\/v1\/games\/steam\/(\d+)$/.exec(pathname);
  if (steamMatch) {
    const appId = Number(steamMatch[1]!);
    if (deps.crawler) {
      const steam = await deps.crawler.crawlSteamApp(appId);
      return Response.json(steam, {
        status: 200,
        headers: {
          "Cache-Control": "public, max-age=60, stale-while-revalidate=120",
          "X-Shenron-Source": steam.source,
        },
      });
    }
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

  try {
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
  } catch {
    return null;
  }
}
