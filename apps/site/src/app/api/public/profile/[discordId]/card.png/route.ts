// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { API_URL } from "@/lib/config";
import { getShenronUserResult } from "@/lib/shenron";
import { renderOfficialProfileCardSvg } from "@/lib/profile-card-svg";

export const dynamic = "force-dynamic";

const ID_DISCORD = /^\d{5,25}$/;

async function fetchAvatarAsDataUri(avatarUrl: string | null): Promise<string | null> {
  if (!avatarUrl || !/^https:\/\/cdn\.discordapp\.com\//i.test(avatarUrl)) return null;
  try {
    const res = await fetch(avatarUrl, { signal: AbortSignal.timeout(1_500) });
    if (!res.ok) return null;
    const contentType = (res.headers.get("content-type") ?? "image/png").split(";")[0]!.trim();
    if (!contentType.startsWith("image/")) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > 512_000) return null;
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
 * GET /api/public/profile/:discordId/card.png
 *
 * 1) Tries the bot's native Skia canvas renderer first (short timeout).
 * 2) When the bot API is unavailable (502/503/timeout), renders an official
 *    1200x630 Dragon Ball FR vector card directly from PostgreSQL (Hyperdrive)
 *    with full support for the 8 themes, equipped title/badge/color, fusion,
 *    XP progress bar, and embedded Discord avatar.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ discordId: string }> },
) {
  const { discordId } = await context.params;
  if (!ID_DISCORD.test(discordId)) {
    return new NextResponse("Identifiant Discord invalide", { status: 400 });
  }

  const sp = req.nextUrl.searchParams;
  const forwardQs = sp.toString();

  // 1. Try bot Skia PNG canvas when online.
  try {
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

  // 2. Fallback: load member profile from PostgreSQL and render official 1200x630 SVG card.
  const result = await getShenronUserResult(discordId);
  if (result.status !== "ok") {
    return new NextResponse("Profil introuvable", {
      status: result.status === "absent" ? 404 : 503,
    });
  }

  const avatarDataUri = await fetchAvatarAsDataUri(result.user.avatarUrl);
  const svg = renderOfficialProfileCardSvg({
    user: result.user,
    theme: sp.get("theme"),
    badge: sp.get("badge"),
    title: sp.get("title"),
    color: sp.get("color"),
    avatarDataUri,
  });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "public, max-age=60, stale-while-revalidate=300",
      "x-content-type-options": "nosniff",
    },
  });
}
