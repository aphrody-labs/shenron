// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { isAdminOrToken } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

const SNOWFLAKE_RE = /^\d{17,20}$/;

interface UserBalanceSnapshot {
  id: string;
  username: string | null;
  xp: number;
  zeni: number;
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

async function readUserSnapshot(userId: string): Promise<UserBalanceSnapshot | null> {
  // Volatile `clock_timestamp()` prevents Cloudflare Hyperdrive from serving cached
  // rows right before/after an admin XP/Zeni mutation.
  const raw = await db.execute(sql`
    SELECT
      u.id,
      COALESCE(NULLIF(m.nickname, ''), NULLIF(m.global_name, ''), NULLIF(m.username, '')) AS username,
      COALESCE(u.xp, 0)::double precision AS xp,
      COALESCE(u.zeni, 0)::bigint AS zeni,
      COALESCE(u.last_level_reached, 0)::integer AS last_level_reached,
      clock_timestamp() AS fetched_at
    FROM bot.users u
    LEFT JOIN bot.discord_members m ON m.user_id = u.id
    WHERE u.id = ${userId}
    LIMIT 1
  `);
  const row = toRows<Record<string, unknown>>(raw)[0];
  if (!row) return null;
  return {
    id: String(row.id ?? userId),
    username: typeof row.username === "string" && row.username.trim() ? row.username.trim() : null,
    xp: Number(row.xp ?? 0),
    zeni: Number(row.zeni ?? 0),
    lastLevelReached: Number(row.last_level_reached ?? 0),
  };
}

export async function GET(request: NextRequest) {
  if (!(await isAdminOrToken(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const rawIds = (request.nextUrl.searchParams.get("userIds") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => SNOWFLAKE_RE.test(s));
  const ids = [...new Set(rawIds)].slice(0, 50);
  if (ids.length === 0) {
    return NextResponse.json({ error: "userIds_required" }, { status: 400 });
  }
  const users: Array<UserBalanceSnapshot | { id: string; missing: true }> = [];
  for (const id of ids) {
    const snap = await readUserSnapshot(id);
    users.push(snap ?? { id, missing: true });
  }
  return NextResponse.json({ ok: true, users }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!(await isAdminOrToken(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: {
    userId?: string;
    userIds?: string[];
    xp?: number;
    zeni?: number;
    resetLevel?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const ids = [
    ...new Set([
      ...(typeof body.userId === "string" && SNOWFLAKE_RE.test(body.userId) ? [body.userId] : []),
      ...(Array.isArray(body.userIds)
        ? body.userIds.filter((id): id is string => typeof id === "string" && SNOWFLAKE_RE.test(id))
        : []),
    ]),
  ].slice(0, 50);

  if (ids.length === 0) {
    return NextResponse.json({ error: "userId_or_userIds_required" }, { status: 400 });
  }

  const setXp =
    typeof body.xp === "number" && Number.isFinite(body.xp) && body.xp >= 0 ? body.xp : null;
  const setZeni =
    typeof body.zeni === "number" && Number.isFinite(body.zeni) && body.zeni >= 0
      ? Math.trunc(body.zeni)
      : null;

  if (setXp === null && setZeni === null) {
    return NextResponse.json({ error: "xp_or_zeni_required" }, { status: 400 });
  }

  const resetLevel = body.resetLevel === true || setXp === 0;
  const nowMs = String(Date.now());
  const xpStr = setXp !== null ? String(setXp) : null;
  const zeniStr = setZeni !== null ? String(setZeni) : null;
  const initialLevel = resetLevel ? 0 : 1;
  const results: Array<{
    id: string;
    before: UserBalanceSnapshot | null;
    after: UserBalanceSnapshot | null;
  }> = [];

  for (const uid of ids) {
    const before = await readUserSnapshot(uid);
    if (xpStr !== null && zeniStr !== null) {
      await db.execute(sql`
        INSERT INTO bot.users (id, xp, zeni, last_level_reached, updated_at)
        VALUES (${uid}, CAST(${xpStr} AS double precision), CAST(${zeniStr} AS bigint), ${initialLevel}, CAST(${nowMs} AS bigint))
        ON CONFLICT (id) DO UPDATE SET
          xp = CAST(${xpStr} AS double precision),
          zeni = CAST(${zeniStr} AS bigint),
          last_level_reached = CASE WHEN ${resetLevel} THEN 0 ELSE bot.users.last_level_reached END,
          updated_at = CAST(${nowMs} AS bigint)
      `);
    } else if (xpStr !== null) {
      await db.execute(sql`
        INSERT INTO bot.users (id, xp, last_level_reached, updated_at)
        VALUES (${uid}, CAST(${xpStr} AS double precision), ${initialLevel}, CAST(${nowMs} AS bigint))
        ON CONFLICT (id) DO UPDATE SET
          xp = CAST(${xpStr} AS double precision),
          last_level_reached = CASE WHEN ${resetLevel} THEN 0 ELSE bot.users.last_level_reached END,
          updated_at = CAST(${nowMs} AS bigint)
      `);
    } else if (zeniStr !== null) {
      await db.execute(sql`
        INSERT INTO bot.users (id, zeni, updated_at)
        VALUES (${uid}, CAST(${zeniStr} AS bigint), CAST(${nowMs} AS bigint))
        ON CONFLICT (id) DO UPDATE SET
          zeni = CAST(${zeniStr} AS bigint),
          updated_at = CAST(${nowMs} AS bigint)
      `);
    }
    const after = await readUserSnapshot(uid);
    results.push({ id: uid, before, after });
  }

  return NextResponse.json(
    { ok: true, updated: results.length, results },
    { headers: { "Cache-Control": "no-store" } },
  );
}
