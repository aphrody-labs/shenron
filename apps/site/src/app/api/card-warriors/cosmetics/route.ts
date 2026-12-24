// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  actorFromSession,
  debitMemberZeni,
  ensureCardWarriorsSchema,
  ensureMemberProfile,
  parseJson,
  rowsOf,
} from "@/lib/card-warriors/db-core";

export const dynamic = "force-dynamic";

export const COSMETIC_CATALOG = [
  { id: "arena_time_chamber", kind: "arena", costZeni: 25_000, accent: "#e2e8f0" },
  { id: "arena_top", kind: "arena", costZeni: 40_000, accent: "#a855f7" },
  { id: "arena_beerus", kind: "arena", costZeni: 60_000, accent: "#f472b6" },
  { id: "sleeve_shenron_gold", kind: "sleeve", costZeni: 20_000, accent: "#facc15" },
  { id: "sleeve_ultra_instinct", kind: "sleeve", costZeni: 50_000, accent: "#38bdf8" },
] as const;

let colReady: Promise<void> | null = null;
async function ensureCol() {
  if (!colReady) {
    colReady = (async () => {
      await ensureCardWarriorsSchema();
      await db.execute(sql`
        ALTER TABLE public.card_warriors_profiles
          ADD COLUMN IF NOT EXISTS cosmetics_owned JSONB NOT NULL DEFAULT '[]'::jsonb
      `);
    })().catch((e) => {
      colReady = null;
      throw e;
    });
  }
  await colReady;
}

export async function GET(): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  let owned: string[] = [];
  if (actor) {
    await ensureCol();
    const res = await db.execute(sql`
      SELECT cosmetics_owned, clock_timestamp() AS _fresh
      FROM public.card_warriors_profiles
      WHERE user_id = ${actor.userId}
      LIMIT 1
    `);
    owned = parseJson<string[]>(rowsOf<{ cosmetics_owned: unknown }>(res)[0]?.cosmetics_owned, []);
  }
  return NextResponse.json(
    { ok: true, items: COSMETIC_CATALOG, owned },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  await ensureMemberProfile(actor);
  await ensureCol();
  const body = (await req.json().catch(() => ({}))) as { itemId?: string };
  const item = COSMETIC_CATALOG.find((c) => c.id === body.itemId);
  if (!item) return NextResponse.json({ ok: false, error: "invalid_item" }, { status: 400 });

  const curRes = await db.execute(sql`
    SELECT cosmetics_owned, clock_timestamp() AS _fresh
    FROM public.card_warriors_profiles WHERE user_id = ${actor.userId} LIMIT 1
  `);
  const owned = parseJson<string[]>(
    rowsOf<{ cosmetics_owned: unknown }>(curRes)[0]?.cosmetics_owned,
    [],
  );
  if (owned.includes(item.id)) {
    return NextResponse.json({ ok: false, error: "already_owned" }, { status: 409 });
  }
  const debit = await debitMemberZeni(
    actor.userId,
    actor.discordId,
    item.costZeni,
    `cw_cosmetic:${item.id}`,
  );
  if (!debit.ok) {
    return NextResponse.json(
      { ok: false, error: debit.error ?? "insufficient_zeni" },
      { status: 400 },
    );
  }
  const next = [...new Set([...owned, item.id])];
  await db.execute(sql`
    UPDATE public.card_warriors_profiles
    SET cosmetics_owned = ${JSON.stringify(next)}::jsonb, updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${actor.userId}
  `);
  return NextResponse.json({ ok: true, owned: next, newBalance: debit.balance });
}
