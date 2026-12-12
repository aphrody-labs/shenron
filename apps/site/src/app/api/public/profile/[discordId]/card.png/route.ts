// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getShenronUserResult } from "@/lib/shenron";
import {
  renderOfficialProfileCardSvg,
  resolveProfileCardTheme,
  type RenderProfileCardCustomBg,
} from "@/lib/profile-card-svg";
import { clampCropConfig, parseCardMediaKey } from "@/lib/profile-card-media";
import {
  readProfileCardBg,
  resolveCardMediaByKey,
  resolveColorHexFromDb,
} from "@/lib/profile-card-studio-db";

export const dynamic = "force-dynamic";

const ID_DISCORD = /^\d{5,25}$/;

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

interface R2ObjectLike {
  arrayBuffer(): Promise<ArrayBuffer>;
  httpMetadata?: { contentType?: string };
}

interface CfWorkersEnvLike {
  CDN?: { get(key: string): Promise<R2ObjectLike | null> };
  ASSETS?: { fetch(input: RequestInfo | URL): Promise<Response> };
}

async function getCfEnv(): Promise<CfWorkersEnvLike | null> {
  try {
    const cf = (await import("cloudflare:workers")) as { env?: CfWorkersEnvLike };
    return cf.env ?? null;
  } catch {
    return null;
  }
}

function guessMime(pathOrUrl: string, fallback = "image/jpeg"): string {
  const clean = pathOrUrl.split("?")[0]?.split("#")[0] ?? "";
  const ext = clean.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ?? fallback;
}

function bytesToDataUri(bytes: Uint8Array, contentType: string, maxBytes: number): string | null {
  if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) return null;
  return `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}`;
}

/**
 * Loads an image (static `/banners/...`, R2 `cdn.dragonballfr.com/...`, `/api/wiki-assets/...`,
 * or external HTTPS URL) directly into a `data:image/...;base64,...` URI.
 *
 * Uses Cloudflare `env.CDN` (R2) and `env.ASSETS` bindings first to avoid same-zone
 * loopback failures on Cloudflare Workers, with HTTP `fetch` fallback for external hosts.
 */
async function loadImageAsDataUri(
  imageUrl: string | null | undefined,
  reqOrigin: string,
  maxBytes = 2_500_000,
  timeoutMs = 3_500,
): Promise<string | null> {
  const raw = imageUrl?.trim();
  if (!raw) return null;

  const cfEnv = await getCfEnv();

  // 1. Try direct Cloudflare R2 binding (`env.CDN`) for site/CDN/wiki-assets paths.
  if (cfEnv?.CDN) {
    const r2Candidates: string[] = [];
    if (raw.startsWith("/banners/")) {
      r2Candidates.push(raw.slice(1), `assets${raw}`);
    } else if (raw.startsWith("/assets/")) {
      r2Candidates.push(raw.slice(1));
    } else if (raw.startsWith("/api/wiki-assets/")) {
      r2Candidates.push(`assets/wiki/${raw.slice("/api/wiki-assets/".length)}`);
    } else if (/^https?:\/\/cdn\.dragonballfr\.com\//i.test(raw)) {
      try {
        const p = new URL(raw).pathname.replace(/^\/+/, "");
        if (p) r2Candidates.push(p);
      } catch {
        // ignore
      }
    } else if (/^https?:\/\/(?:www\.)?dragonballfr\.com\/api\/wiki-assets\//i.test(raw)) {
      try {
        const p = new URL(raw).pathname.slice("/api/wiki-assets/".length);
        if (p) r2Candidates.push(`assets/wiki/${p}`);
      } catch {
        // ignore
      }
    }

    for (const key of r2Candidates) {
      try {
        const obj = await cfEnv.CDN.get(key);
        if (obj) {
          const buf = new Uint8Array(await obj.arrayBuffer());
          const ct = obj.httpMetadata?.contentType?.split(";")[0]?.trim() || guessMime(key);
          const uri = bytesToDataUri(buf, ct, maxBytes);
          if (uri) return uri;
        }
      } catch {
        // try next candidate
      }
    }
  }

  // 2. Try Cloudflare static ASSETS binding for local `/banners/...` paths.
  if (cfEnv?.ASSETS && raw.startsWith("/")) {
    try {
      const assetRes = await cfEnv.ASSETS.fetch(new URL(raw, reqOrigin));
      if (assetRes.ok) {
        const ct = (assetRes.headers.get("content-type") ?? guessMime(raw)).split(";")[0]!.trim();
        if (ct.startsWith("image/")) {
          const buf = new Uint8Array(await assetRes.arrayBuffer());
          const uri = bytesToDataUri(buf, ct, maxBytes);
          if (uri) return uri;
        }
      }
    } catch {
      // fall through to HTTP fetch
    }
  }

  // 3. HTTP fetch fallback (external hosts like Discord CDN, Carddass, or local dev server).
  const fetchUrl = raw.startsWith("/") ? new URL(raw, reqOrigin).toString() : raw;
  if (!/^https?:\/\//i.test(fetchUrl)) return null;
  try {
    const res = await fetch(fetchUrl, {
      headers: { accept: "image/*,*/*;q=0.8" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") ?? guessMime(fetchUrl)).split(";")[0]!.trim();
    if (!ct.startsWith("image/")) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    return bytesToDataUri(buf, ct, maxBytes);
  } catch {
    return null;
  }
}

async function readExtraProfileStats(
  discordId: string,
): Promise<{ messageCount: number | null; rank: number | null }> {
  try {
    const raw = await db.execute(sql`
      SELECT
        u.message_count,
        (SELECT COUNT(*) + 1 FROM bot.users o WHERE COALESCE(o.xp, 0) > COALESCE(u.xp, 0)) AS server_rank
      FROM bot.users u
      WHERE u.id = ${discordId}
      LIMIT 1
    `);
    const rows = Array.isArray(raw)
      ? (raw as Array<{
          message_count?: number | string | null;
          server_rank?: number | string | null;
        }>)
      : raw &&
          typeof raw === "object" &&
          "rows" in raw &&
          Array.isArray((raw as { rows: unknown }).rows)
        ? ((raw as { rows: unknown[] }).rows as Array<{
            message_count?: number | string | null;
            server_rank?: number | string | null;
          }>)
        : [];
    const r = rows[0];
    if (!r) return { messageCount: null, rank: null };
    const mc = Number(r.message_count);
    const rk = Number(r.server_rank);
    return {
      messageCount: Number.isFinite(mc) ? mc : null,
      rank: Number.isFinite(rk) && rk > 0 ? rk : null,
    };
  } catch {
    return { messageCount: null, rank: null };
  }
}

/**
 * GET /api/profile-card/:discordId
 *
 * Renders the official 1000x360 Dragon Ball FR profile card matching the
 * Discord bot's exact model, with embedded base64 avatar, theme banner or
 * cropped episode/databook artwork, Discord color role tint, rank, and XP bar.
 */
export async function GET(req: NextRequest, context: { params: Promise<{ discordId: string }> }) {
  const { discordId } = await context.params;
  if (!ID_DISCORD.test(discordId)) {
    return new NextResponse("Identifiant Discord invalide", { status: 400 });
  }

  const sp = req.nextUrl.searchParams;
  const reqOrigin = req.nextUrl.origin;
  const bgKeyParam = sp.get("bgKey");
  const hasPreviewBg = bgKeyParam !== null;

  const result = await getShenronUserResult(discordId);
  if (result.status !== "ok") {
    return new NextResponse("Profil introuvable", {
      status: result.status === "absent" ? 404 : 503,
    });
  }

  const rawTheme = sp.get("theme") ?? result.user.equipped?.card ?? "default";
  const rawColor = sp.get("color") ?? result.user.equipped?.color ?? null;
  const resolvedColorHex = await resolveColorHexFromDb(rawColor);
  const activeTheme = resolveProfileCardTheme(rawTheme, resolvedColorHex ?? rawColor);

  // Resolve custom cropped background (preview query params override saved DB config).
  let targetBg: {
    imageUrl: string;
    cropX: number;
    cropY: number;
    zoom: number;
    opacity: number;
  } | null = null;

  if (hasPreviewBg) {
    if (bgKeyParam && parseCardMediaKey(bgKeyParam)) {
      const media = await resolveCardMediaByKey(bgKeyParam);
      if (media?.imageUrl) {
        const clamped = clampCropConfig({
          cropX: sp.get("bgX") !== null ? Number(sp.get("bgX")) : 50,
          cropY: sp.get("bgY") !== null ? Number(sp.get("bgY")) : 50,
          zoom: sp.get("bgZoom") !== null ? Number(sp.get("bgZoom")) : 1.15,
          opacity: sp.get("bgOpacity") !== null ? Number(sp.get("bgOpacity")) : 0.55,
        });
        targetBg = { imageUrl: media.imageUrl, ...clamped };
      }
    }
  } else {
    const savedBg = await readProfileCardBg(discordId);
    if (savedBg?.mediaKey) {
      const media = await resolveCardMediaByKey(savedBg.mediaKey);
      const imageUrl = media?.imageUrl || savedBg.imageUrl;
      if (imageUrl) {
        targetBg = {
          imageUrl,
          cropX: savedBg.cropX,
          cropY: savedBg.cropY,
          zoom: savedBg.zoom,
          opacity: savedBg.opacity,
        };
      }
    }
  }

  // Fallback to the active theme's official banner image so themes ALWAYS show their artwork!
  if (!targetBg && activeTheme.bannerPath) {
    targetBg = {
      imageUrl: activeTheme.bannerPath,
      cropX: 50,
      cropY: 50,
      zoom: 1.05,
      opacity: 0.48,
    };
  }

  const [avatarDataUri, bgDataUri, extraStats] = await Promise.all([
    result.user.avatarUrl && /^https:\/\/cdn\.discordapp\.com\//i.test(result.user.avatarUrl)
      ? loadImageAsDataUri(result.user.avatarUrl, reqOrigin, 512_000, 2_000)
      : Promise.resolve(null),
    targetBg
      ? loadImageAsDataUri(targetBg.imageUrl, reqOrigin, 2_500_000, 3_500)
      : Promise.resolve(null),
    readExtraProfileStats(discordId),
  ]);

  const customBg: RenderProfileCardCustomBg | null =
    targetBg && bgDataUri
      ? {
          imageDataUri: bgDataUri,
          cropX: targetBg.cropX,
          cropY: targetBg.cropY,
          zoom: targetBg.zoom,
          opacity: targetBg.opacity,
        }
      : null;

  const svg = renderOfficialProfileCardSvg({
    user: result.user,
    theme: rawTheme,
    badge: sp.get("badge"),
    title: sp.get("title"),
    color: resolvedColorHex ?? rawColor,
    rank: extraStats.rank,
    messageCount: extraStats.messageCount,
    avatarDataUri,
    customBg,
  });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": hasPreviewBg ? "no-store" : "public, max-age=30, stale-while-revalidate=120",
      "x-content-type-options": "nosniff",
      "x-card-bg": customBg ? "embedded" : "gradient-only",
    },
  });
}
