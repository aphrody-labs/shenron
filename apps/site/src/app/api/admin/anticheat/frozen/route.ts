// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { isAdminOrToken } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

const DEFAULT_SAFE_ZENI_CAP = 10_000_000_000;

interface FrozenUserRow {
  id: string;
  xp: number;
  zeni: number;
  messageCount: number;
  totalVoiceMs: number;
  race: string | null;
  lastLevelReached: number;
}

function toRows<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (
    res &&
    typeof res === "object" &&
    "rows" in res &&
    Array.isArray((res as { rows: unknown }).rows)
  ) {
    return (res as { rows: T[] }).rows;
  }
  return [];
}

async function listFrozenUsers(limit = 500): Promise<FrozenUserRow[]> {
  const safeLimit = Math.min(500, Math.max(1, Math.trunc(limit)));
  // Include volatile `clock_timestamp()` so Cloudflare Hyperdrive never serves a stale
  // cached SELECT right after an admin unfreeze mutation.
  const raw = await db.execute(sql`
    SELECT
      id,
      COALESCE(xp, 0)::double precision AS xp,
      COALESCE(zeni, 0)::double precision AS zeni,
      COALESCE(message_count, 0)::integer AS message_count,
      COALESCE(total_voice_ms, 0)::double precision AS total_voice_ms,
      race,
      COALESCE(last_level_reached, 0)::integer AS last_level_reached,
      clock_timestamp() AS fetched_at
    FROM bot.users
    WHERE COALESCE(zeni_frozen, 0) <> 0
    ORDER BY xp DESC
    LIMIT ${safeLimit}
  `);
  return toRows<Record<string, unknown>>(raw).map((r) => ({
    id: String(r.id ?? ""),
    xp: Number(r.xp ?? 0),
    zeni: Number(r.zeni ?? 0),
    messageCount: Number(r.message_count ?? 0),
    totalVoiceMs: Number(r.total_voice_ms ?? 0),
    race: typeof r.race === "string" ? r.race : null,
    lastLevelReached: Number(r.last_level_reached ?? 0),
  }));
}

export async function GET(request: NextRequest) {
  if (!(await isAdminOrToken(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const limitParam = Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "500", 10);
  const frozen = await listFrozenUsers(Number.isFinite(limitParam) ? limitParam : 500);
  return NextResponse.json(
    { ok: true, count: frozen.length, frozen },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  if (!(await isAdminOrToken(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  let body: {
    action?: "unfreeze_safe" | "unfreeze" | "freeze";
    userId?: string;
    userIds?: string[];
    safeZeniCap?: number;
    resolveFlags?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const action = body.action ?? "unfreeze_safe";
  const resolveFlags = body.resolveFlags !== false;

  if (action === "unfreeze_safe") {
    const cap =
      typeof body.safeZeniCap === "number" &&
      Number.isFinite(body.safeZeniCap) &&
      body.safeZeniCap > 0
        ? body.safeZeniCap
        : DEFAULT_SAFE_ZENI_CAP;
    const allFrozen = await listFrozenUsers(500);
    const toUnfreeze = allFrozen.filter((u) => u.zeni < cap);
    const keptFrozen = allFrozen.filter((u) => u.zeni >= cap);

    let updated = 0;
    for (const u of toUnfreeze) {
      await db.execute(sql`UPDATE bot.users SET zeni_frozen = 0 WHERE id = ${u.id}`);
      updated++;
      if (resolveFlags) {
        await db
          .execute(
            sql`UPDATE bot.economy_flags SET status = 'resolved' WHERE user_id = ${u.id} AND status = 'open'`,
          )
          .catch(() => null);
      }
    }

    return NextResponse.json(
      {
        ok: true,
        action,
        updated,
        unfrozen: toUnfreeze,
        keptFrozen,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const ids = [
    ...new Set([
      ...(typeof body.userId === "string" && /^\d{17,20}$/.test(body.userId) ? [body.userId] : []),
      ...(Array.isArray(body.userIds)
        ? body.userIds.filter(
            (id): id is string => typeof id === "string" && /^\d{17,20}$/.test(id),
          )
        : []),
    ]),
  ];
  if (ids.length === 0) {
    return NextResponse.json({ error: "userId_or_userIds_required" }, { status: 400 });
  }

  const flagVal = action === "freeze" ? 1 : 0;
  let updated = 0;
  for (const uid of ids) {
    await db.execute(sql`UPDATE bot.users SET zeni_frozen = ${flagVal} WHERE id = ${uid}`);
    updated++;
    if (flagVal === 0 && resolveFlags) {
      await db
        .execute(
          sql`UPDATE bot.economy_flags SET status = 'resolved' WHERE user_id = ${uid} AND status = 'open'`,
        )
        .catch(() => null);
    }
  }

  return NextResponse.json(
    { ok: true, action, updated, userIds: ids },
    { headers: { "Cache-Control": "no-store" } },
  );
}
