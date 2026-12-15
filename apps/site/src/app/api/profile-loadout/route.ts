// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import {
  MAX_PINNED_ACHIEVEMENTS,
  findWikiSagaBySlug,
  findWikiTechniqueBySlug,
  readOwnedAchievementCodes,
  readProfileLoadout,
  searchWikiSagas,
  searchWikiTechniques,
  writeProfileLoadout,
} from "@/lib/profile-loadout-db";

export const dynamic = "force-dynamic";

/**
 * GET /api/profile-loadout?kind=sagas|techniques&q=...
 * Searches curated wiki sagas or techniques (no free-text input ever stored).
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const kind = sp.get("kind");
  const q = (sp.get("q") ?? "").slice(0, 80);
  const rawLimit = Number(sp.get("limit") ?? 24);
  const limit = Number.isFinite(rawLimit) ? rawLimit : 24;

  try {
    if (kind === "sagas") {
      const items = await searchWikiSagas(q, limit);
      return NextResponse.json(
        { items },
        { headers: { "cache-control": "public, max-age=120, stale-while-revalidate=300" } },
      );
    }
    if (kind === "techniques") {
      const items = await searchWikiTechniques(q, limit);
      return NextResponse.json(
        { items },
        { headers: { "cache-control": "public, max-age=120, stale-while-revalidate=300" } },
      );
    }
    return NextResponse.json({ items: [], error: "invalid_kind" }, { status: 400 });
  } catch {
    return NextResponse.json({ items: [], error: "search_failed" }, { status: 500 });
  }
}

/**
 * POST /api/profile-loadout
 * Body:
 * - `{ action: "set_saga", slug: string | null }`
 * - `{ action: "set_technique", slug: string | null }`
 * - `{ action: "toggle_achievement", code: string }`
 *
 * Strictly validated against `bot.db_sagas`, `bot.db_techniques`, and `bot.achievements`.
 */
export async function POST(req: NextRequest) {
  const me = await getSessionUser().catch(() => null);
  if (!me?.discordId) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let body: { action?: unknown; slug?: unknown; code?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const action = typeof body.action === "string" ? body.action : "";

  try {
    const current = await readProfileLoadout(me.discordId);

    if (action === "set_saga") {
      const slug = typeof body.slug === "string" ? body.slug.trim() : "";
      const saga = slug ? await findWikiSagaBySlug(slug) : null;
      if (slug && !saga) {
        return NextResponse.json({ ok: false, error: "saga_not_found" }, { status: 404 });
      }
      const saved = await writeProfileLoadout(me.discordId, {
        ...current,
        favoriteSaga: saga,
      });
      return NextResponse.json(
        { ok: true, loadout: saved },
        { headers: { "cache-control": "private, no-store" } },
      );
    }

    if (action === "set_technique") {
      const slug = typeof body.slug === "string" ? body.slug.trim() : "";
      const technique = slug ? await findWikiTechniqueBySlug(slug) : null;
      if (slug && !technique) {
        return NextResponse.json({ ok: false, error: "technique_not_found" }, { status: 404 });
      }
      const saved = await writeProfileLoadout(me.discordId, {
        ...current,
        signatureTechnique: technique,
      });
      return NextResponse.json(
        { ok: true, loadout: saved },
        { headers: { "cache-control": "private, no-store" } },
      );
    }

    if (action === "toggle_achievement") {
      const code = typeof body.code === "string" ? body.code.trim() : "";
      if (!code) {
        return NextResponse.json({ ok: false, error: "invalid_code" }, { status: 400 });
      }
      const alreadyPinned = current.pinnedAchievements.includes(code);
      let nextPinned: string[];
      if (alreadyPinned) {
        nextPinned = current.pinnedAchievements.filter((c) => c !== code);
      } else {
        const owned = await readOwnedAchievementCodes(me.discordId);
        if (!owned.has(code)) {
          return NextResponse.json({ ok: false, error: "achievement_not_owned" }, { status: 403 });
        }
        if (current.pinnedAchievements.length >= MAX_PINNED_ACHIEVEMENTS) {
          return NextResponse.json(
            { ok: false, error: "pin_limit_reached", loadout: current },
            { status: 409, headers: { "cache-control": "private, no-store" } },
          );
        }
        nextPinned = [...current.pinnedAchievements, code];
      }
      const saved = await writeProfileLoadout(me.discordId, {
        ...current,
        pinnedAchievements: nextPinned,
      });
      return NextResponse.json(
        { ok: true, loadout: saved },
        { headers: { "cache-control": "private, no-store" } },
      );
    }

    return NextResponse.json({ ok: false, error: "invalid_action" }, { status: 400 });
  } catch (err) {
    console.error("[api/profile-loadout] POST failed:", err);
    return NextResponse.json({ ok: false, error: "save_failed" }, { status: 500 });
  }
}
