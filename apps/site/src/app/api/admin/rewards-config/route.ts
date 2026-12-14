// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { botApiBaseUrl } from "@/lib/config";
import { isAdminOrToken } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export interface RewardsNotifSettings {
  notifStyle: "v2" | "embed";
  bundleSameMessage: boolean;
  capsulesEnabled: boolean;
  kiButtonZeni: number;
  senzuMonthlyFree: number;
  questsDailyBonusZeni: number;
  achRewardCommon: number;
  achRewardRare: number;
  achRewardEpic: number;
  achRewardLegendary: number;
  achRewardDivine: number;
  fusionDuoVoiceMultiplier: number;
  fusionDailyComboBonusPct: number;
  fusionCoopBonusZeni: number;
  fusionSenzuShareEnabled: boolean;
}

const DEFAULTS: RewardsNotifSettings = {
  notifStyle: "v2",
  bundleSameMessage: true,
  capsulesEnabled: true,
  kiButtonZeni: 25,
  senzuMonthlyFree: 1,
  questsDailyBonusZeni: 1_500,
  achRewardCommon: 250,
  achRewardRare: 750,
  achRewardEpic: 2_000,
  achRewardLegendary: 6_000,
  achRewardDivine: 15_000,
  fusionDuoVoiceMultiplier: 1.25,
  fusionDailyComboBonusPct: 30,
  fusionCoopBonusZeni: 2_500,
  fusionSenzuShareEnabled: true,
};

const KEY_MAP: ReadonlyArray<[keyof RewardsNotifSettings, string]> = [
  ["notifStyle", "notif.style"],
  ["bundleSameMessage", "notif.bundle_same_message"],
  ["capsulesEnabled", "notif.capsules_enabled"],
  ["kiButtonZeni", "notif.ki_button_zeni"],
  ["senzuMonthlyFree", "daily.senzu_monthly_free"],
  ["questsDailyBonusZeni", "quests.daily_bonus_zeni"],
  ["achRewardCommon", "ach.reward.common"],
  ["achRewardRare", "ach.reward.rare"],
  ["achRewardEpic", "ach.reward.epic"],
  ["achRewardLegendary", "ach.reward.legendary"],
  ["achRewardDivine", "ach.reward.divine"],
  ["fusionDuoVoiceMultiplier", "fusion.duo_voice_multiplier"],
  ["fusionDailyComboBonusPct", "fusion.daily_combo_bonus_pct"],
  ["fusionCoopBonusZeni", "fusion.coop_bonus_zeni"],
  ["fusionSenzuShareEnabled", "fusion.senzu_share_enabled"],
];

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

async function readSettings(): Promise<RewardsNotifSettings> {
  const res = await db.execute(sql`SELECT key, value FROM bot.guild_settings`).catch(() => []);
  const map = new Map<string, string>();
  for (const r of toRows<{ key: string; value: string }>(res)) {
    if (r.key) map.set(r.key, String(r.value ?? ""));
  }

  const boolOf = (k: string, d: boolean) => {
    const v = map.get(k);
    if (v === undefined) return d;
    return /^(true|1)$/i.test(v);
  };
  const intOf = (k: string, d: number) => {
    const v = map.get(k);
    if (v === undefined) return d;
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) && n >= 0 ? n : d;
  };

  const floatOf = (k: string, d: number) => {
    const v = map.get(k);
    if (v === undefined) return d;
    const n = Number.parseFloat(v);
    return Number.isFinite(n) && n >= 1 ? n : d;
  };

  return {
    notifStyle: map.get("notif.style")?.toLowerCase() === "embed" ? "embed" : "v2",
    bundleSameMessage: boolOf("notif.bundle_same_message", DEFAULTS.bundleSameMessage),
    capsulesEnabled: boolOf("notif.capsules_enabled", DEFAULTS.capsulesEnabled),
    kiButtonZeni: intOf("notif.ki_button_zeni", DEFAULTS.kiButtonZeni),
    senzuMonthlyFree: intOf("daily.senzu_monthly_free", DEFAULTS.senzuMonthlyFree),
    questsDailyBonusZeni: intOf("quests.daily_bonus_zeni", DEFAULTS.questsDailyBonusZeni),
    achRewardCommon: intOf("ach.reward.common", DEFAULTS.achRewardCommon),
    achRewardRare: intOf("ach.reward.rare", DEFAULTS.achRewardRare),
    achRewardEpic: intOf("ach.reward.epic", DEFAULTS.achRewardEpic),
    achRewardLegendary: intOf("ach.reward.legendary", DEFAULTS.achRewardLegendary),
    achRewardDivine: intOf("ach.reward.divine", DEFAULTS.achRewardDivine),
    fusionDuoVoiceMultiplier: floatOf(
      "fusion.duo_voice_multiplier",
      DEFAULTS.fusionDuoVoiceMultiplier,
    ),
    fusionDailyComboBonusPct: intOf(
      "fusion.daily_combo_bonus_pct",
      DEFAULTS.fusionDailyComboBonusPct,
    ),
    fusionCoopBonusZeni: intOf("fusion.coop_bonus_zeni", DEFAULTS.fusionCoopBonusZeni),
    fusionSenzuShareEnabled: boolOf("fusion.senzu_share_enabled", DEFAULTS.fusionSenzuShareEnabled),
  };
}

async function pushToBot(key: string, value: string): Promise<boolean> {
  const token = env.SHENRON_ADMIN_TOKEN ?? "";
  if (!token) return false;
  try {
    const res = await fetch(`${botApiBaseUrl()}/api/services/settings/set`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ key, value }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const settings = await readSettings();
  return NextResponse.json({ ok: true, settings }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as Partial<RewardsNotifSettings>;
  const current = await readSettings();
  const next: RewardsNotifSettings = {
    notifStyle:
      body.notifStyle === "embed" ? "embed" : body.notifStyle === "v2" ? "v2" : current.notifStyle,
    bundleSameMessage:
      typeof body.bundleSameMessage === "boolean"
        ? body.bundleSameMessage
        : current.bundleSameMessage,
    capsulesEnabled:
      typeof body.capsulesEnabled === "boolean" ? body.capsulesEnabled : current.capsulesEnabled,
    kiButtonZeni: Math.max(
      0,
      Math.min(5_000, Math.round(body.kiButtonZeni ?? current.kiButtonZeni)),
    ),
    senzuMonthlyFree: Math.max(
      0,
      Math.min(10, Math.round(body.senzuMonthlyFree ?? current.senzuMonthlyFree)),
    ),
    questsDailyBonusZeni: Math.max(
      0,
      Math.min(100_000, Math.round(body.questsDailyBonusZeni ?? current.questsDailyBonusZeni)),
    ),
    achRewardCommon: Math.max(
      0,
      Math.min(500_000, Math.round(body.achRewardCommon ?? current.achRewardCommon)),
    ),
    achRewardRare: Math.max(
      0,
      Math.min(500_000, Math.round(body.achRewardRare ?? current.achRewardRare)),
    ),
    achRewardEpic: Math.max(
      0,
      Math.min(500_000, Math.round(body.achRewardEpic ?? current.achRewardEpic)),
    ),
    achRewardLegendary: Math.max(
      0,
      Math.min(500_000, Math.round(body.achRewardLegendary ?? current.achRewardLegendary)),
    ),
    achRewardDivine: Math.max(
      0,
      Math.min(1_000_000, Math.round(body.achRewardDivine ?? current.achRewardDivine)),
    ),
    fusionDuoVoiceMultiplier: Math.max(
      1,
      Math.min(
        5,
        Math.round((body.fusionDuoVoiceMultiplier ?? current.fusionDuoVoiceMultiplier) * 100) / 100,
      ),
    ),
    fusionDailyComboBonusPct: Math.max(
      0,
      Math.min(300, Math.round(body.fusionDailyComboBonusPct ?? current.fusionDailyComboBonusPct)),
    ),
    fusionCoopBonusZeni: Math.max(
      0,
      Math.min(500_000, Math.round(body.fusionCoopBonusZeni ?? current.fusionCoopBonusZeni)),
    ),
    fusionSenzuShareEnabled:
      typeof body.fusionSenzuShareEnabled === "boolean"
        ? body.fusionSenzuShareEnabled
        : current.fusionSenzuShareEnabled,
  };

  const now = Date.now();
  const entries = KEY_MAP.map(([field, key]): [string, string] => [key, String(next[field])]);

  await Promise.all(entries.map(([k, v]) => pushToBot(k, v)));
  for (const [key, value] of entries) {
    await db.execute(sql`
      INSERT INTO bot.guild_settings (key, value, updated_at)
      VALUES (${key}, ${value}, ${now})
      ON CONFLICT (key) DO UPDATE
      SET value = ${value}, updated_at = ${now}
    `);
  }

  return NextResponse.json({ ok: true, settings: next });
}
