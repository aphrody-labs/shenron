// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  findWikiCharacterById,
  findWikiCharacterBySlug,
  mutateProfileCharacters,
  readProfileCharacters,
  searchWikiCharacters,
  type ProfileCharacterMutationAction,
  type ProfileCharacterSlot,
} from "@/lib/profile-characters-db";

export const dynamic = "force-dynamic";

const VALID_ACTIONS = new Set<ProfileCharacterMutationAction>([
  "toggle",
  "add",
  "remove",
  "move_up",
  "move_down",
  "clear",
]);

/**
 * GET /api/profile-characters
 * - `?mine=1`: returns the signed-in member's Top 5 favorite & Top 5 hated characters (`private, no-store`).
 * - `?userId=<discordId>`: returns a member's public Top 5 favorite & Top 5 hated characters.
 * - `?q=...&limit=...`: searches visible wiki characters for the profile picker.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  if (sp.get("mine") === "1") {
    const me = await getSessionUser().catch(() => null);
    if (!me?.discordId) {
      return NextResponse.json(
        {
          authenticated: false,
          favorites: [],
          hatedList: [],
          favorite: null,
          hated: null,
        },
        { status: 200, headers: { "cache-control": "private, no-store, max-age=0" } },
      );
    }
    const chars = await readProfileCharacters(me.discordId).catch(() => ({
      favorites: [],
      hatedList: [],
      favorite: null,
      hated: null,
    }));
    return NextResponse.json(
      { authenticated: true, discordId: me.discordId, ...chars },
      { status: 200, headers: { "cache-control": "private, no-store, max-age=0" } },
    );
  }

  const userIdParam = (sp.get("userId") ?? "").trim();
  if (/^\d{5,25}$/.test(userIdParam)) {
    const chars = await readProfileCharacters(userIdParam).catch(() => ({
      favorites: [],
      hatedList: [],
      favorite: null,
      hated: null,
    }));
    return NextResponse.json(
      { discordId: userIdParam, ...chars },
      {
        status: 200,
        headers: { "cache-control": "public, max-age=30, stale-while-revalidate=120" },
      },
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
 * Body:
 * `{ slot: "favorite" | "hated", action?: "toggle" | "add" | "remove" | "move_up" | "move_down" | "clear", slug?: string | null, characterId?: number, rank?: number }`
 *
 * Updates the signed-in member's Top 5 favorite or Top 5 hated Dragon Ball characters.
 */
export async function POST(req: NextRequest) {
  const me = await getSessionUser().catch(() => null);
  if (!me?.discordId) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let body: {
    slot?: unknown;
    action?: unknown;
    slug?: unknown;
    characterId?: unknown;
    rank?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const slot: ProfileCharacterSlot | null =
    body.slot === "favorite" || body.slot === "hated" ? body.slot : null;
  if (!slot) {
    return NextResponse.json({ ok: false, error: "invalid_slot" }, { status: 400 });
  }

  const rawSlug = typeof body.slug === "string" ? body.slug.trim() : "";
  const rawCharId =
    typeof body.characterId === "number" && Number.isInteger(body.characterId)
      ? body.characterId
      : null;
  const rank = typeof body.rank === "number" && Number.isInteger(body.rank) ? body.rank : null;

  const action: ProfileCharacterMutationAction =
    typeof body.action === "string" &&
    VALID_ACTIONS.has(body.action as ProfileCharacterMutationAction)
      ? (body.action as ProfileCharacterMutationAction)
      : !rawSlug && !rawCharId
        ? "clear"
        : "toggle";

  try {
    let character = null;
    if (action === "toggle" || action === "add") {
      if (rawCharId) {
        character = await findWikiCharacterById(rawCharId);
      }
      if (!character && rawSlug) {
        character = await findWikiCharacterBySlug(rawSlug);
      }
      if (!character) {
        return NextResponse.json({ ok: false, error: "character_not_found" }, { status: 404 });
      }
    }

    const result = await mutateProfileCharacters(me.discordId, {
      slot,
      action,
      character,
      slug: rawSlug || null,
      rank,
    });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error ?? "mutation_failed", ...result.state },
        { status: 409, headers: { "cache-control": "private, no-store" } },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        added: Boolean(result.added),
        removed: Boolean(result.removed),
        ...result.state,
      },
      { status: 200, headers: { "cache-control": "private, no-store" } },
    );
  } catch (err) {
    console.error("[api/profile-characters] POST failed:", err);
    return NextResponse.json({ ok: false, error: "save_failed" }, { status: 500 });
  }
}
