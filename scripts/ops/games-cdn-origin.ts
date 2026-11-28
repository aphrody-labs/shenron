#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Real-time XFS Games CDN Origin + Live Steam Proxy for ALL Dragon Ball Steam games.
 *
 * Serves `/srv/xbuild/steam/<slug>` over the configured host (`SHENRON_GAMES_CDN_HOST`, default `127.0.0.1:8800`) with:
 *   - `GET /health`
 *   - `GET /manifest.json` (live scan of all Dragon Ball Steam games on XFS)
 *   - `GET /games/:slug/manifest.json` (live file index)
 *   - `GET /games/:slug/*` (zero-copy HTTP 206 Range streaming + ETag)
 *   - `GET /steam/app/:appId` (real-time Steam Store + current players + XFS status proxy)
 */
import { readdir, stat } from "node:fs/promises";
import { join, normalize, relative, resolve } from "node:path";

export interface GameCdnEntry {
  readonly path: string;
  readonly size: number;
  readonly mtimeMs: number;
}

export interface GameRootConfig {
  readonly appId: number;
  readonly title: string;
  readonly engineFormat: string;
  readonly virtualRoot: string;
  readonly dir: string;
}

export interface GameCdnGameSummary {
  readonly slug: string;
  readonly appId: number;
  readonly title: string;
  readonly engineFormat: string;
  readonly virtualRoot: string;
  readonly root: string;
  readonly installed: boolean;
  readonly files: number;
  readonly totalBytes: number;
}

const STEAM_BASE = process.env.SHENRON_STEAM_XFS_ROOT ?? "/srv/xbuild/steam";

export const DEFAULT_ROOTS: Readonly<Record<string, GameRootConfig>> = {
  dbxv1: {
    appId: 323470,
    title: "DRAGON BALL XENOVERSE",
    engineFormat: "dimps-cpk",
    virtualRoot: "/Game/DBXV1",
    dir: process.env.SHENRON_DBXV1_DIR ?? `${STEAM_BASE}/dbxv1`,
  },
  dbxv2: {
    appId: 454650,
    title: "DRAGON BALL XENOVERSE 2",
    engineFormat: "dimps-cpk",
    virtualRoot: "/Game/DBXV2",
    dir: process.env.SHENRON_DBXV2_DIR ?? `${STEAM_BASE}/dbxv2`,
  },
  dbfz: {
    appId: 678950,
    title: "DRAGON BALL FighterZ",
    engineFormat: "arcsys-ue4-pak",
    virtualRoot: "/Game/DBFZ",
    dir: process.env.SHENRON_DBFZ_DIR ?? `${STEAM_BASE}/dbfz`,
  },
  kakarot: {
    appId: 851850,
    title: "DRAGON BALL Z: KAKAROT",
    engineFormat: "cc2-ue4-pak",
    virtualRoot: "/Game/Kakarot",
    dir: process.env.SHENRON_KAKAROT_DIR ?? `${STEAM_BASE}/kakarot`,
  },
  breakers: {
    appId: 1276760,
    title: "DRAGON BALL: THE BREAKERS",
    engineFormat: "dimps-cpk",
    virtualRoot: "/Game/Breakers",
    dir: process.env.SHENRON_BREAKERS_DIR ?? `${STEAM_BASE}/breakers`,
  },
  "sparking-zero": {
    appId: 1790600,
    title: "DRAGON BALL: Sparking! ZERO",
    engineFormat: "spike-ue5-pak",
    virtualRoot: "/Game/SparkingZero",
    dir: process.env.SHENRON_SPARKING_ZERO_DIR ?? `${STEAM_BASE}/sparking-zero`,
  },
  "gekishin-squadra": {
    appId: 2125000,
    title: "DRAGON BALL GEKISHIN SQUADRA",
    engineFormat: "ue4-pak",
    virtualRoot: "/Game/GekishinSquadra",
    dir: process.env.SHENRON_GEKISHIN_DIR ?? `${STEAM_BASE}/gekishin-squadra`,
  },
};

const steamCache = new Map<number, { expiresAt: number; payload: unknown }>();
const STEAM_CACHE_TTL_MS = 60_000;

async function walkFiles(baseDir: string, currentDir: string, out: GameCdnEntry[]): Promise<void> {
  let entries;
  try {
    entries = await readdir(currentDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = join(currentDir, entry.name);
    if (entry.isDirectory()) {
      await walkFiles(baseDir, full, out);
    } else if (entry.isFile()) {
      const info = await stat(full);
      out.push({
        path: relative(baseDir, full).replaceAll("\\", "/"),
        size: info.size,
        mtimeMs: Math.trunc(info.mtimeMs),
      });
    }
  }
}

export function resolveSafeGamePath(rootDir: string, relPath: string): string | null {
  const decoded = decodeURIComponent(relPath).replace(/^\/+/, "");
  const normalized = normalize(decoded);
  if (normalized.startsWith("..") || normalized.includes("\0")) return null;
  const resolvedRoot = resolve(rootDir);
  const full = resolve(resolvedRoot, normalized);
  if (
    full !== resolvedRoot &&
    !full.startsWith(`${resolvedRoot}/`) &&
    !full.startsWith(`${resolvedRoot}\\`)
  ) {
    return null;
  }
  return full;
}

async function fetchSteamLive(appId: number, roots: Readonly<Record<string, GameRootConfig>>) {
  const now = Date.now();
  const cached = steamCache.get(appId);
  if (cached && cached.expiresAt > now) {
    return cached.payload;
  }

  const [storeRes, playersRes] = await Promise.allSettled([
    fetch(`https://store.steampowered.com/api/appdetails?appids=${appId}&l=french`, {
      signal: AbortSignal.timeout(8_000),
    }),
    fetch(
      `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appId}`,
      { signal: AbortSignal.timeout(5_000) },
    ),
  ]);

  let storeData: Record<string, unknown> | null = null;
  if (storeRes.status === "fulfilled" && storeRes.value.ok) {
    const json = (await storeRes.value.json()) as Record<
      string,
      { success?: boolean; data?: Record<string, unknown> }
    >;
    const entry = json[String(appId)];
    if (entry?.success && entry.data) {
      storeData = {
        name: entry.data.name,
        shortDescription: entry.data.short_description,
        headerImage: entry.data.header_image,
        releaseDate: entry.data.release_date,
        developers: entry.data.developers,
        publishers: entry.data.publishers,
        platforms: entry.data.platforms,
        priceOverview: entry.data.price_overview ?? null,
      };
    }
  }

  let currentPlayers: number | null = null;
  if (playersRes.status === "fulfilled" && playersRes.value.ok) {
    const json = (await playersRes.value.json()) as { response?: { player_count?: number } };
    if (typeof json.response?.player_count === "number") {
      currentPlayers = json.response.player_count;
    }
  }

  const matched = Object.entries(roots).find(([, cfg]) => cfg.appId === appId);
  let xfs: { slug: string; installed: boolean; files: number; totalBytes: number } | null = null;
  if (matched) {
    const [slug, cfg] = matched;
    const files: GameCdnEntry[] = [];
    await walkFiles(cfg.dir, cfg.dir, files);
    xfs = {
      slug,
      installed: files.length > 0,
      files: files.length,
      totalBytes: files.reduce((sum, f) => sum + f.size, 0),
    };
  }

  const payload = {
    appId,
    currentPlayers,
    store: storeData,
    xfs,
    fetchedAt: new Date(now).toISOString(),
  };
  steamCache.set(appId, { expiresAt: now + STEAM_CACHE_TTL_MS, payload });
  return payload;
}

export function createGamesCdnServer(options?: {
  hostname?: string;
  port?: number;
  roots?: Readonly<Record<string, GameRootConfig>>;
}) {
  const hostname = options?.hostname ?? process.env.SHENRON_GAMES_CDN_HOST ?? "127.0.0.1";
  const port = options?.port ?? Number(process.env.SHENRON_GAMES_CDN_PORT ?? "8800");
  const roots = options?.roots ?? DEFAULT_ROOTS;

  return Bun.serve({
    hostname,
    port,
    async fetch(req) {
      const url = new URL(req.url);
      const pathname = url.pathname;

      if (pathname === "/health") {
        return Response.json({
          status: "ok",
          service: "shenron-games-cdn",
          games: Object.keys(roots),
          ts: new Date().toISOString(),
        });
      }

      if (pathname === "/manifest.json") {
        const summaries: GameCdnGameSummary[] = [];
        for (const [slug, cfg] of Object.entries(roots)) {
          const files: GameCdnEntry[] = [];
          await walkFiles(cfg.dir, cfg.dir, files);
          summaries.push({
            slug,
            appId: cfg.appId,
            title: cfg.title,
            engineFormat: cfg.engineFormat,
            virtualRoot: cfg.virtualRoot,
            root: cfg.dir,
            installed: files.length > 0,
            files: files.length,
            totalBytes: files.reduce((sum, f) => sum + f.size, 0),
          });
        }
        return Response.json({ games: summaries, ts: new Date().toISOString() });
      }

      const steamMatch = /^\/steam\/app\/(\d+)$/.exec(pathname);
      if (steamMatch) {
        const appId = Number(steamMatch[1]);
        const payload = await fetchSteamLive(appId, roots);
        return Response.json(payload, {
          headers: { "Cache-Control": "public, max-age=60" },
        });
      }

      const match = /^\/games\/([a-z0-9_-]+)(?:\/(.*))?$/.exec(pathname);
      if (!match) {
        return Response.json({ error: "Not Found" }, { status: 404 });
      }

      const slug = match[1]!;
      const rel = match[2] ?? "";
      const cfg = roots[slug];
      if (!cfg) {
        return Response.json({ error: `Unknown game: ${slug}` }, { status: 404 });
      }

      if (!rel || rel === "manifest.json") {
        const files: GameCdnEntry[] = [];
        await walkFiles(cfg.dir, cfg.dir, files);
        return Response.json({
          slug,
          appId: cfg.appId,
          title: cfg.title,
          virtualRoot: cfg.virtualRoot,
          count: files.length,
          totalBytes: files.reduce((sum, f) => sum + f.size, 0),
          files,
        });
      }

      const target = resolveSafeGamePath(cfg.dir, rel);
      if (!target) {
        return Response.json({ error: "Invalid path" }, { status: 400 });
      }

      const file = Bun.file(target);
      if (!(await file.exists())) {
        return Response.json({ error: "File not found" }, { status: 404 });
      }

      const size = file.size;
      const etag = `W/"${size}-${Math.trunc(file.lastModified)}"`;
      const headers = new Headers({
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=300",
        ETag: etag,
        "Content-Type": file.type || "application/octet-stream",
      });

      const rangeHeader = req.headers.get("range");
      if (rangeHeader) {
        const rangeMatch = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        if (!rangeMatch) {
          return new Response(null, {
            status: 416,
            headers: { "Content-Range": `bytes */${size}` },
          });
        }
        const start = rangeMatch[1] ? Number(rangeMatch[1]) : 0;
        const end = rangeMatch[2] ? Math.min(Number(rangeMatch[2]), size - 1) : size - 1;
        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= size) {
          return new Response(null, {
            status: 416,
            headers: { "Content-Range": `bytes */${size}` },
          });
        }
        headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
        headers.set("Content-Length", String(end - start + 1));
        return new Response(file.slice(start, end + 1), { status: 206, headers });
      }

      headers.set("Content-Length", String(size));
      return new Response(file, { status: 200, headers });
    },
  });
}

if (import.meta.main) {
  const server = createGamesCdnServer();
  console.log(`[shenron-games-cdn] listening on http://${server.hostname}:${server.port}`);
}
