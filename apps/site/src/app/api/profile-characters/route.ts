// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  findWikiCharacterBySlug,
  readProfileCharacters,
  searchWikiCharacters,
  writeProfileCharacterSlot,
  type ProfileCharacterSlot,
} from "@/lib/profile-characters-db";

export const dynamic = "force-dynamic";

/**
 * GET /api/profile-characters
 * - `?mine=1`: returns the signed-in member's favorite and hated characters (`private, no-store`).
 * - `?q=...&limit=...`: searches visible wiki characters for the profile picker.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  if (sp.get("mine") === "1") {
    const me = await getSessionUser().catch(() => null);
    if (!me?.discordId) {
      return NextResponse.json(
        { authenticated: false, favorite: null, hated: null },
        { status: 200, headers: { "cache-control": "private, no-store, max-age=0" } },
      );
    }
    const chars = await readProfileCharacters(me.discordId).catch(() => ({
      favorite: null,
      hated: null,
    }));
    return NextResponse.json(
      { authenticated: true, discordId: me.discordId, ...chars },
      { status: 200, headers: { "cache-control": "private, no-store, max-age=0" } },
    );
  }

  const q = (sp.get("q") ?? "").slice(0, 80);
  const rawLimit = Number(sp.get("limit") ?? 18);
  const limit = Number.isFinite(rawLimit) ? rawLimit : 18;
  try {
    const items = await searchWikiCharacters(q, limit);
    return NextResponse.json(
      { items },
      {
        status: 200,
        headers: {
          "cache-control": "public, max-age=60, stale-while-revalidate=300",
        },
      },
    );
  } catch {
    return NextResponse.json({ items: [], error: "search_failed" }, { status: 500 });
  }
}

/**
 * POST /api/profile-characters
 * Body: `{ slot: "favorite" | "hated", slug: string | null }`
 * Sets or clears the signed-in member's favorite or hated Dragon Ball character.
 */
export async function POST(req: NextRequest) {
  const me = await getSessionUser().catch(() => null);
  if (!me?.discordId) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let body: { slot?: unknown; slug?: unknown };
  try {
    body = (await req.json()) as { slot?: unknown; slug?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const slot: ProfileCharacterSlot | null =
    body.slot === "favorite" || body.slot === "hated" ? body.slot : null;
  if (!slot) {
    return NextResponse.json({ ok: false, error: "invalid_slot" }, { status: 400 });
  }

  const rawSlug = typeof body.slug === "string" ? body.slug.trim() : "";
  if (!rawSlug) {
    const updated = await writeProfileCharacterSlot(me.discordId, slot, null);
    return NextResponse.json(
      { ok: true, ...updated },
      { status: 200, headers: { "cache-control": "private, no-store" } },
    );
  }

  const found = await findWikiCharacterBySlug(rawSlug);
  if (!found) {
    return NextResponse.json({ ok: false, error: "character_not_found" }, { status: 404 });
  }

  const updated = await writeProfileCharacterSlot(me.discordId, slot, found);
  return NextResponse.json(
    { ok: true, ...updated },
    { status: 200, headers: { "cache-control": "private, no-store" } },
  );
}
