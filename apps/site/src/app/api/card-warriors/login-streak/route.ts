// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  creditMemberZeni,
  ensureCardWarriorsSchema,
  ensureMemberProfile,
  rowsOf,
} from "@/lib/card-warriors/db-core";

export const dynamic = "force-dynamic";

export const LOGIN_STREAK_REWARDS = [
  { day: 1, zeni: 3_000, shards: 0, tickets: 0 },
  { day: 2, zeni: 0, shards: 100, tickets: 0 },
  { day: 3, zeni: 5_000, shards: 0, tickets: 0 },
  { day: 4, zeni: 0, shards: 150, tickets: 0 },
  { day: 5, zeni: 8_000, shards: 0, tickets: 0 },
  { day: 6, zeni: 0, shards: 250, tickets: 0 },
  { day: 7, zeni: 10_000, shards: 0, tickets: 1 },
] as const;

function utcDayKey(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

async function readStreakState(userId: string) {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT code_id, clock_timestamp() AS _fresh
    FROM public.card_warriors_promo_redemptions
    WHERE user_id = ${userId} AND code_id LIKE 'login-streak:%'
    ORDER BY code_id DESC
    LIMIT 14
  `);
  const days = new Set(
    rowsOf<{ code_id: string }>(res).map((r) => r.code_id.replace("login-streak:", "")),
  );
  const today = utcDayKey(0);
  const claimedToday = days.has(today);
  let streak = claimedToday ? 1 : 0;
  for (let i = 1; i <= 7; i++) {
    if (days.has(utcDayKey(-i))) streak++;
    else break;
  }
  const currentDay = ((Math.max(1, claimedToday ? streak : streak + 1) - 1) % 7) + 1;
  return { today, claimedToday, streak, currentDay, rewards: LOGIN_STREAK_REWARDS };
}

export async function GET(): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const state = await readStreakState(actor.userId);
  return NextResponse.json({ ok: true, ...state }, { headers: { "cache-control": "no-store" } });
}

export async function POST(): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  await ensureMemberProfile(actor);
  const before = await readStreakState(actor.userId);
  if (before.claimedToday) {
    return NextResponse.json({ ok: false, error: "already_claimed" }, { status: 409 });
  }
  const lock = await db.execute(sql`
    INSERT INTO public.card_warriors_promo_redemptions (code_id, user_id)
    VALUES (${`login-streak:${before.today}`}, ${actor.userId})
    ON CONFLICT (code_id, user_id) DO NOTHING
    RETURNING code_id
  `);
  if (rowsOf(lock).length === 0) {
    return NextResponse.json({ ok: false, error: "already_claimed" }, { status: 409 });
  }
  const reward = LOGIN_STREAK_REWARDS[before.currentDay - 1]!;
  if (reward.zeni > 0) {
    await creditMemberZeni(actor.userId, actor.discordId, reward.zeni, `cw_login_d${reward.day}`);
  }
  if (reward.shards > 0 || reward.tickets > 0) {
    await db.execute(sql`
      UPDATE public.card_warriors_profiles
      SET ki_shards = COALESCE(ki_shards, 0) + ${reward.shards},
          booster_tickets = COALESCE(booster_tickets, 0) + ${reward.tickets},
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}
    `);
  }
  const after = await readStreakState(actor.userId);
  return NextResponse.json({ ok: true, reward, ...after });
}
