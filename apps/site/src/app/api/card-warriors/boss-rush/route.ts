// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  creditMemberZeni,
  ensureCardWarriorsSchema,
  num,
  rowsOf,
} from "@/lib/card-warriors/db-core";
import { currentDojoWeekKey } from "@/lib/card-warriors/dojos";

export const dynamic = "force-dynamic";

let ready: Promise<void> | null = null;
async function ensureTable() {
  if (!ready) {
    ready = (async () => {
      await ensureCardWarriorsSchema();
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.card_warriors_boss_rush (
          week_key TEXT NOT NULL,
          user_id TEXT NOT NULL,
          username TEXT NOT NULL,
          best_stage INTEGER NOT NULL DEFAULT 0,
          senzu_used BOOLEAN NOT NULL DEFAULT FALSE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (week_key, user_id)
        )
      `);
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  await ready;
}

export async function GET(): Promise<Response> {
  await ensureTable();
  const weekKey = currentDojoWeekKey();
  const res = await db.execute(sql`
    SELECT username, best_stage
    FROM public.card_warriors_boss_rush
    WHERE week_key = ${weekKey}
    ORDER BY best_stage DESC, updated_at ASC
    LIMIT 10
  `);
  const leaderboard = rowsOf<{ username: string; best_stage: number }>(res).map((r) => ({
    username: r.username,
    bestStage: num(r.best_stage, 0),
  }));
  return NextResponse.json(
    { ok: true, weekKey, maxStages: 5, leaderboard },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  await ensureTable();
  const weekKey = currentDojoWeekKey();
  const body = (await req.json().catch(() => ({}))) as { stage?: number; senzuUsed?: boolean };
  const stage = Math.max(0, Math.min(5, Math.trunc(Number(body.stage) || 0)));
  await db.execute(sql`
    INSERT INTO public.card_warriors_boss_rush (week_key, user_id, username, best_stage, senzu_used)
    VALUES (${weekKey}, ${actor.userId}, ${actor.username}, ${stage}, ${Boolean(body.senzuUsed)})
    ON CONFLICT (week_key, user_id) DO UPDATE
      SET best_stage = GREATEST(public.card_warriors_boss_rush.best_stage, EXCLUDED.best_stage),
          senzu_used = EXCLUDED.senzu_used,
          updated_at = CURRENT_TIMESTAMP
  `);
  if (stage === 5) {
    const lock = await db.execute(sql`
      INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id)
      VALUES (${`boss-rush-clear:${weekKey}`}, ${actor.userId})
      ON CONFLICT (code_id, user_id) DO NOTHING
      RETURNING code_id
    `);
    if (rowsOf(lock).length > 0) {
      await creditMemberZeni(actor.userId, actor.discordId, 20_000, `cw_boss_rush:${weekKey}`);
      await db.execute(sql`
        UPDATE public.card_warriors_profiles
        SET booster_tickets = COALESCE(booster_tickets, 0) + 1, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${actor.userId}
      `);
    }
  }
  return NextResponse.json({ ok: true, stage });
}
