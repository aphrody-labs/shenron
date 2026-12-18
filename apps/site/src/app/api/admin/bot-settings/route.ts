// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { isAdminOrToken } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

const ALLOWED_KEY_PATTERNS: readonly RegExp[] = [
  /^channel\.log_[a-z_]+$/,
  /^channel\.mod_notify$/,
  /^logs\.ignore_(?:channels|roles)$/,
  /^anticheat\.[a-z0-9_.]+$/,
];

function isAllowedSettingKey(key: string): boolean {
  return key.length > 0 && key.length <= 120 && ALLOWED_KEY_PATTERNS.some((re) => re.test(key));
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

async function readAllowedSettings(): Promise<Record<string, string>> {
  const raw = await db.execute(sql`
    SELECT key, value, clock_timestamp() AS fetched_at
    FROM bot.guild_settings
    WHERE key NOT LIKE '%:%'
      AND (
        key LIKE 'channel.log_%'
        OR key = 'channel.mod_notify'
        OR key LIKE 'logs.ignore_%'
        OR key LIKE 'anticheat.%'
      )
    ORDER BY key ASC
  `);
  const out: Record<string, string> = {};
  for (const r of toRows<{ key?: unknown; value?: unknown }>(raw)) {
    if (typeof r.key === "string" && r.value !== null && r.value !== undefined) {
      out[r.key] = String(r.value);
    }
  }
  return out;
}

export async function GET(request: NextRequest) {
  if (!(await isAdminOrToken(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const settings = await readAllowedSettings();
  return NextResponse.json(
    { ok: true, count: Object.keys(settings).length, settings },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  if (!(await isAdminOrToken(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  let body: { settings?: Record<string, string | null>; guildId?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!body.settings || typeof body.settings !== "object") {
    return NextResponse.json({ error: "settings_object_required" }, { status: 400 });
  }

  const guildId =
    typeof body.guildId === "string" && /^\d{17,20}$/.test(body.guildId) ? body.guildId : null;
  const nowMs = Date.now();
  const applied: string[] = [];
  const rejected: string[] = [];

  for (const [key, value] of Object.entries(body.settings)) {
    if (!isAllowedSettingKey(key)) {
      rejected.push(key);
      continue;
    }
    const prefixed = guildId ? `${guildId}:${key}` : null;
    if (value === null) {
      await db.execute(sql`DELETE FROM bot.guild_settings WHERE key = ${key}`);
      if (prefixed) {
        await db.execute(sql`DELETE FROM bot.guild_settings WHERE key = ${prefixed}`);
      }
    } else {
      const strVal = String(value);
      await db.execute(sql`
        INSERT INTO bot.guild_settings (key, value, updated_at)
        VALUES (${key}, ${strVal}, ${nowMs})
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
      `);
      if (prefixed) {
        await db.execute(sql`DELETE FROM bot.guild_settings WHERE key = ${prefixed}`);
      }
    }
    applied.push(key);
  }

  const settings = await readAllowedSettings();
  return NextResponse.json(
    { ok: true, applied, rejected, settings },
    { headers: { "Cache-Control": "no-store" } },
  );
}
