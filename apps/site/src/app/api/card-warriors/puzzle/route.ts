// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  creditMemberZeni,
  ensureMemberProfile,
  rowsOf,
} from "@/lib/card-warriors/db-core";
import { currentPuzzleDateKey, getDailyPuzzle } from "@/lib/card-warriors/daily-puzzle";
import { incrementDailyMissionProgress } from "@/lib/card-warriors/db-extras";
import { awardSeasonPassXp } from "@/lib/card-warriors/db-pass";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as { dateKey?: string; won?: boolean };
    const today = currentPuzzleDateKey();
    if (!body.won) {
      return NextResponse.json({ ok: false, error: "puzzle_not_solved" }, { status: 400 });
    }
    if (body.dateKey && body.dateKey !== today) {
      return NextResponse.json({ ok: false, error: "puzzle_date_mismatch" }, { status: 400 });
    }
    await ensureMemberProfile(actor);
    const key = `puzzle:${today}`;
    const lockRes = await db.execute(sql`
      INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id, redeem_count)
      VALUES (${key}, ${actor.userId}, 1)
      ON CONFLICT (code_id, user_id) DO NOTHING
      RETURNING code_id
    `);
    if (rowsOf(lockRes).length === 0) {
      return NextResponse.json({ ok: false, error: "already_claimed" }, { status: 409 });
    }
    const puzzle = getDailyPuzzle(today);
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET ki_shards = ki_shards + ${puzzle.rewardShards},
          battle_xp = battle_xp + 120,
          battle_level = GREATEST(1, 1 + FLOOR((battle_xp + 120) / 200)::int),
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
    const newBalance = await creditMemberZeni(
      actor.userId,
      actor.discordId,
      puzzle.rewardZeni,
      `puzzle:${today}`,
    );
    await incrementDailyMissionProgress(actor.userId, "battles_won", 1).catch(() => {});
    await awardSeasonPassXp(actor.userId, 150).catch(() => {});
    return NextResponse.json(
      {
        ok: true,
        zeniReward: puzzle.rewardZeni,
        shardsReward: puzzle.rewardShards,
        newBalance,
      },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "puzzle_claim_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
