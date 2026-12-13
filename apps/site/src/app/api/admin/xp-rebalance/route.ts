// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { isAdminOrToken } from "@/lib/admin-guard";
import {
  computeExponentialRoleMultipliers,
  type RaceRoleRow,
  type XpThresholdRow,
} from "@/lib/xp-rebalance";

export const dynamic = "force-dynamic";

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

async function buildLivePlan(targetMessagesPerLevel: number) {
  const [settingsRes, raceRolesRes, roleNamesRes] = await Promise.all([
    db.execute(sql`SELECT key, value FROM bot.guild_settings`).catch(() => []),
    db
      .execute(sql`SELECT race, level, role_id FROM bot.race_level_roles ORDER BY race, level`)
      .catch(() => []),
    db.execute(sql`SELECT role_id, name FROM bot.discord_roles`).catch(() => []),
  ]);

  const settings = new Map<string, string>();
  for (const r of toRows<{ key: string; value: string }>(settingsRes)) {
    if (r.key) settings.set(r.key, String(r.value ?? ""));
  }

  let thresholds: XpThresholdRow[] = [];
  const rawThresholds = settings.get("xp.thresholds");
  if (rawThresholds) {
    try {
      const parsed = JSON.parse(rawThresholds);
      if (Array.isArray(parsed)) {
        thresholds = parsed
          .map((t: { level?: unknown; xp?: unknown }) => ({
            level: Number(t.level),
            xp: Number(t.xp),
          }))
          .filter((t) => Number.isFinite(t.level) && Number.isFinite(t.xp));
      }
    } catch {}
  }

  const msgMin = Number(settings.get("xp.message.min") ?? 15) || 15;
  const msgMax = Number(settings.get("xp.message.max") ?? 25) || 25;
  const avgMessageXp = Math.max(1, (msgMin + Math.max(msgMin, msgMax)) / 2);
  const currentMaxMultiplier = Math.max(1, Number(settings.get("xp.multiplier.max") ?? 10) || 10);

  const currentRoleBoosts: Record<string, number> = {};
  for (const [k, v] of settings.entries()) {
    if (!k.startsWith("xp.boost.role.")) continue;
    const roleId = k.slice("xp.boost.role.".length);
    const mult = Number.parseFloat(v);
    if (Number.isFinite(mult) && mult > 0) currentRoleBoosts[roleId] = mult;
  }

  const roleNameMap = new Map<string, string>();
  for (const r of toRows<{ role_id: string; name: string }>(roleNamesRes)) {
    if (r.role_id && r.name) roleNameMap.set(r.role_id, r.name);
  }

  const raceRoles: RaceRoleRow[] = toRows<{
    race: string;
    level: number | string;
    role_id: string;
  }>(raceRolesRes).map((r) => ({
    race: r.race,
    level: Number(r.level),
    roleId: r.role_id,
    roleName: roleNameMap.get(r.role_id) ?? null,
  }));

  return computeExponentialRoleMultipliers({
    thresholds,
    raceRoles,
    currentRoleBoosts,
    avgMessageXp,
    currentMaxMultiplier,
    targetMessagesPerLevel,
  });
}

export async function GET(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const target = Number(req.nextUrl.searchParams.get("targetMessages") ?? 150) || 150;
  const plan = await buildLivePlan(target);
  return NextResponse.json(
    { ok: true, plan },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as { targetMessages?: number };
  const target = Number(body.targetMessages ?? 150) || 150;
  const plan = await buildLivePlan(target);

  const now = Date.now();
  const writes: Array<[string, string]> = [
    ["xp.multiplier.max", String(plan.recommendedMaxMultiplier)],
    ["xp.gain.max_single", "0"],
    ["xp.gain.max_per_minute", "0"],
    ...plan.roles.map((r): [string, string] => [
      `xp.boost.role.${r.roleId}`,
      String(r.recommendedMultiplier),
    ]),
  ];

  for (const [key, value] of writes) {
    await db.execute(sql`
      INSERT INTO bot.guild_settings (key, value, updated_at)
      VALUES (${key}, ${value}, ${now})
      ON CONFLICT (key) DO UPDATE
      SET value = ${value}, updated_at = ${now}
    `);
  }

  return NextResponse.json({
    ok: true,
    appliedCount: writes.length,
    plan,
  });
}
