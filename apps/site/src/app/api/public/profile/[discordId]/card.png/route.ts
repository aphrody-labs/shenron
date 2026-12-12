// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { API_URL } from "@/lib/config";
import { getShenronUserResult } from "@/lib/shenron";
import {
  renderOfficialProfileCardSvg,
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

async function fetchImageAsDataUri(
  imageUrl: string | null | undefined,
  maxBytes = 512_000,
  timeoutMs = 2_000,
): Promise<string | null> {
  if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) return null;
  try {
    const res = await fetch(imageUrl, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const contentType = (res.headers.get("content-type") ?? "image/png").split(";")[0]!.trim();
    if (!contentType.startsWith("image/")) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) return null;
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return `data:${contentType};base64,${btoa(binary)}`;
  } catch {
    return null;
  }
}

/**
 * GET /api/profile-card/:discordId (and legacy /api/public/profile/:discordId/card.png)
 *
 * 1) Loads any saved or previewed custom cropped background (episode frame / databook cover).
 * 2) When no custom cropped background is active, tries the bot's native Skia PNG renderer.
 * 3) Renders the official 1200x630 Dragon Ball FR SVG card with embedded base64 avatar,
 *    embedded cropped artwork, resolved Discord color role tint, XP bar, and fusion badge.
 */
export async function GET(req: NextRequest, context: { params: Promise<{ discordId: string }> }) {
  const { discordId } = await context.params;
  if (!ID_DISCORD.test(discordId)) {
    return new NextResponse("Identifiant Discord invalide", { status: 400 });
  }

  const sp = req.nextUrl.searchParams;
  const bgKeyParam = sp.get("bgKey");
  const hasPreviewBg = bgKeyParam !== null;

  // Resolve custom cropped background (preview query params override saved DB config).
  let resolvedBg: {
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
        resolvedBg = { imageUrl: media.imageUrl, ...clamped };
      }
    }
  } else {
    const savedBg = await readProfileCardBg(discordId);
    if (savedBg?.mediaKey) {
      const media = await resolveCardMediaByKey(savedBg.mediaKey);
      const imageUrl = media?.imageUrl || savedBg.imageUrl;
      if (imageUrl) {
        resolvedBg = {
          imageUrl,
          cropX: savedBg.cropX,
          cropY: savedBg.cropY,
          zoom: savedBg.zoom,
          opacity: savedBg.opacity,
        };
      }
    }
  }

  // 1. Try bot Skia PNG canvas only when online AND no custom cropped background is active.
  if (!resolvedBg && !hasPreviewBg) {
    try {
      const forwardQs = sp.toString();
      const upstreamUrl = `${API_URL}/api/public/profile/${encodeURIComponent(discordId)}/card.png${forwardQs ? `?${forwardQs}` : ""}`;
      const upstream = await fetch(upstreamUrl, {
        headers: { accept: "image/png,image/*;q=0.9" },
        signal: AbortSignal.timeout(2_000),
      });
      const ct = upstream.headers.get("content-type") ?? "";
      if (upstream.ok && ct.startsWith("image/")) {
        const body = await upstream.arrayBuffer();
        return new NextResponse(body, {
          status: 200,
          headers: {
            "content-type": ct,
            "cache-control": "public, max-age=60, stale-while-revalidate=300",
          },
        });
      }
    } catch {
      // Fall through to PostgreSQL-backed SVG canvas renderer.
    }
  }

  // 2. Load member profile from PostgreSQL and render official 1200x630 SVG card.
  const result = await getShenronUserResult(discordId);
  if (result.status !== "ok") {
    return new NextResponse("Profil introuvable", {
      status: result.status === "absent" ? 404 : 503,
    });
  }

  const rawColor = sp.get("color") ?? result.user.equipped?.color ?? null;
  const [avatarDataUri, bgDataUri, resolvedColorHex] = await Promise.all([
    result.user.avatarUrl && /^https:\/\/cdn\.discordapp\.com\//i.test(result.user.avatarUrl)
      ? fetchImageAsDataUri(result.user.avatarUrl, 512_000, 1_500)
      : Promise.resolve(null),
    resolvedBg ? fetchImageAsDataUri(resolvedBg.imageUrl, 2_500_000, 2_500) : Promise.resolve(null),
    resolveColorHexFromDb(rawColor),
  ]);

  const customBg: RenderProfileCardCustomBg | null =
    resolvedBg && bgDataUri
      ? {
          imageDataUri: bgDataUri,
          cropX: resolvedBg.cropX,
          cropY: resolvedBg.cropY,
          zoom: resolvedBg.zoom,
          opacity: resolvedBg.opacity,
        }
      : null;

  const svg = renderOfficialProfileCardSvg({
    user: result.user,
    theme: sp.get("theme"),
    badge: sp.get("badge"),
    title: sp.get("title"),
    color: resolvedColorHex ?? rawColor,
    avatarDataUri,
    customBg,
  });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": hasPreviewBg ? "no-store" : "public, max-age=30, stale-while-revalidate=120",
      "x-content-type-options": "nosniff",
    },
  });
}
