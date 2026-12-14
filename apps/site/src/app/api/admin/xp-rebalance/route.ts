// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { botApiBaseUrl } from "@/lib/config";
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

async function fetchBotLevelsConfig(): Promise<{
  overrides?: Record<string, string>;
  thresholds?: XpThresholdRow[];
} | null> {
  const token = env.SHENRON_ADMIN_TOKEN ?? "";
  if (!token) return null;
  try {
    const res = await fetch(`${botApiBaseUrl()}/api/levels/config`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      overrides?: Record<string, string>;
      thresholds?: XpThresholdRow[];
    };
  } catch {
    return null;
  }
}

async function pushSettingToBot(
  key: string,
  value: string,
): Promise<{ ok: boolean; error?: string }> {
  const token = env.SHENRON_ADMIN_TOKEN ?? "";
  if (!token) return { ok: false, error: "missing SHENRON_ADMIN_TOKEN" };
  try {
    const res = await fetch(`${botApiBaseUrl()}/api/services/settings/set`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({ key, value }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => `HTTP ${res.status}`);
      return { ok: false, error: `${key}: ${txt.slice(0, 120)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: `${key}: ${err instanceof Error ? err.message : "network error"}` };
  }
}

async function buildLivePlan(targetMessagesPerLevel: number) {
  const [settingsRes, raceRolesRes, roleNamesRes, botConfig] = await Promise.all([
    db.execute(sql`SELECT key, value FROM bot.guild_settings`).catch(() => []),
    db
      .execute(sql`SELECT race, level, role_id FROM bot.race_level_roles ORDER BY race, level`)
      .catch(() => []),
    db.execute(sql`SELECT role_id, name FROM bot.discord_roles`).catch(() => []),
    fetchBotLevelsConfig(),
  ]);

  const settings = new Map<string, string>();
  for (const r of toRows<{ key: string; value: string }>(settingsRes)) {
    if (r.key) settings.set(r.key, String(r.value ?? ""));
  }
  // Overlay live SQLite overrides from the bot REST API (authoritative source of truth)
  if (botConfig?.overrides) {
    for (const [k, v] of Object.entries(botConfig.overrides)) {
      settings.set(k, String(v ?? ""));
    }
  }

  let thresholds: XpThresholdRow[] = [];
  if (Array.isArray(botConfig?.thresholds) && botConfig.thresholds.length > 0) {
    thresholds = botConfig.thresholds
      .map((t) => ({ level: Number(t.level), xp: Number(t.xp) }))
      .filter((t) => Number.isFinite(t.level) && Number.isFinite(t.xp));
  } else {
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
  const writes: Array<[string, string]> = [];

  // Write cumulative cap FIRST so subsequent role boost writes are never rejected by cap checks
  if (applyRoles) {
    writes.push(
      ["xp.multiplier.max", String(plan.recommendedMaxMultiplier)],
      ["xp.gain.max_single", "0"],
      ["xp.gain.max_per_minute", "0"],
    );
  }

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
    for (const r of plan.roles) {
      writes.push([`xp.boost.role.${r.roleId}`, String(r.recommendedMultiplier)]);
    }
  }

  // 1. Push authoritatively to the live Discord bot REST API (SQLite + immediate cache refresh)
  let botAppliedCount = 0;
  const botErrors: string[] = [];

  // Send the cap & base first sequentially so cap is active before role boosts
  const head = writes.slice(0, 3);
  const tail = writes.slice(3);
  for (const [key, value] of head) {
    const r = await pushSettingToBot(key, value);
    if (r.ok) botAppliedCount++;
    else if (r.error && botErrors.length < 10) botErrors.push(r.error);
  }

  const BATCH_SIZE = 10;
  for (let i = 0; i < tail.length; i += BATCH_SIZE) {
    const batch = tail.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(batch.map(([k, v]) => pushSettingToBot(k, v)));
    for (const r of results) {
      if (r.ok) botAppliedCount++;
      else if (r.error && botErrors.length < 10) botErrors.push(r.error);
    }
  }

  // 2. Mirror into PostgreSQL bot.guild_settings for immediate site read-back
  const now = Date.now();
  for (const [key, value] of writes) {
    await db
      .execute(sql`
        INSERT INTO bot.guild_settings (key, value, updated_at)
        VALUES (${key}, ${value}, ${now})
        ON CONFLICT (key) DO UPDATE
        SET value = ${value}, updated_at = ${now}
      `)
      .catch(() => {});
  }

  const updatedPlan = await buildLivePlan(target);

  return NextResponse.json({
    ok: botErrors.length === 0 || botAppliedCount > 0,
    appliedCount: writes.length,
    botAppliedCount,
    botErrors,
    plan: updatedPlan,
  });
}
