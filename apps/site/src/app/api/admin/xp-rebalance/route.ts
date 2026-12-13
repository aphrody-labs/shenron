// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { isAdminOrToken } from "@/lib/admin-guard";
import {
  computeExponentialRoleMultipliers,
  RECOMMENDED_BONUSES,
  type RaceRoleRow,
  type XpRaceBonus,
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

function readNum(settings: Map<string, string>, key: string, fallback: number): number {
  const raw = settings.get(key);
  if (raw === undefined) return fallback;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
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

  const msgMin = readNum(settings, "xp.message.min", 15);
  const msgMax = Math.max(msgMin, readNum(settings, "xp.message.max", 25));
  const avgMessageXp = Math.max(1, (msgMin + msgMax) / 2);
  const voicePerMinute = readNum(settings, "xp.voice.per_minute", 20);
  const cooldownMs = readNum(settings, "xp.message.cooldown_ms", 30_000);
  const currentMaxMultiplier = Math.max(1, readNum(settings, "xp.multiplier.max", 10));

  const currentRaces: Record<string, XpRaceBonus> = {};
  for (const race of Object.keys(RECOMMENDED_BONUSES.races)) {
    currentRaces[race] = {
      message: readNum(settings, `xp.race.${race}.message`, 1),
      voice: readNum(settings, `xp.race.${race}.voice`, 1),
    };
  }

  const currentBonuses = {
    nightMessage: readNum(settings, "xp.night.message_multiplier", 1.5),
    nightVoice: readNum(settings, "xp.night.voice_multiplier", 1.5),
    sleepcall: readNum(settings, "xp.sleepcall.multiplier", 2),
    groupBonus: readNum(settings, "xp.voice.group.bonus_per_member", 0.1),
    groupMax: readNum(settings, "xp.voice.group.max_multiplier", 2),
    zenkai: readNum(settings, "xp.zenkai.multiplier", 2),
    booster: readNum(settings, "xp.boost.boosters", 1.5),
    races: currentRaces,
  };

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
    currentMessageMin: msgMin,
    currentMessageMax: msgMax,
    currentVoicePerMinute: voicePerMinute,
    currentCooldownMs: cooldownMs,
    currentBonuses,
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
  const body = (await req.json().catch(() => ({}))) as {
    targetMessages?: number;
    applyBase?: boolean;
    applyBonuses?: boolean;
    applyRoles?: boolean;
  };
  const target = Number(body.targetMessages ?? 150) || 150;
  const applyBase = body.applyBase !== false;
  const applyBonuses = body.applyBonuses !== false;
  const applyRoles = body.applyRoles !== false;

  const plan = await buildLivePlan(target);
  const now = Date.now();
  const writes: Array<[string, string]> = [];

  if (applyBase) {
    writes.push(
      ["xp.message.min", String(plan.recommendedBase.messageMin)],
      ["xp.message.max", String(plan.recommendedBase.messageMax)],
      ["xp.voice.per_minute", String(plan.recommendedBase.voicePerMinute)],
      ["xp.message.cooldown_ms", String(plan.recommendedBase.cooldownMs)],
    );
  }

  if (applyBonuses) {
    const b = plan.recommendedBonuses;
    writes.push(
      ["xp.night.message_multiplier", String(b.nightMessage)],
      ["xp.night.voice_multiplier", String(b.nightVoice)],
      ["xp.sleepcall.multiplier", String(b.sleepcall)],
      ["xp.voice.group.bonus_per_member", String(b.groupBonus)],
      ["xp.voice.group.max_multiplier", String(b.groupMax)],
      ["xp.zenkai.multiplier", String(b.zenkai)],
      ["xp.boost.boosters", String(b.booster)],
    );
    for (const [race, mult] of Object.entries(b.races)) {
      writes.push(
        [`xp.race.${race}.message`, String(mult.message)],
        [`xp.race.${race}.voice`, String(mult.voice)],
      );
    }
  }

  if (applyRoles) {
    writes.push(
      ["xp.multiplier.max", String(plan.recommendedMaxMultiplier)],
      ["xp.gain.max_single", "0"],
      ["xp.gain.max_per_minute", "0"],
      ...plan.roles.map((r): [string, string] => [
        `xp.boost.role.${r.roleId}`,
        String(r.recommendedMultiplier),
      ]),
    );
  }

  for (const [key, value] of writes) {
    await db.execute(sql`
      INSERT INTO bot.guild_settings (key, value, updated_at)
      VALUES (${key}, ${value}, ${now})
      ON CONFLICT (key) DO UPDATE
      SET value = ${value}, updated_at = ${now}
    `);
  }

  // Recompute plan with newly persisted values so the UI reflects live state
  const updatedPlan = await buildLivePlan(target);

  return NextResponse.json({
    ok: true,
    appliedCount: writes.length,
    plan: updatedPlan,
  });
}
