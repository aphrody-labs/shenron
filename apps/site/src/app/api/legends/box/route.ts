// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  LEGENDS_EQUIP_MAP,
  type LegendsBoxState,
  type LegendsCropConfig,
  type LegendsEquipRank,
  type LegendsEquippedSlot,
  type LegendsOwnedEntry,
  type LegendsSavedTeam,
} from "@/lib/legends-data";

export const dynamic = "force-dynamic";

const UNIT_ID_RE = /^[a-z0-9_-]{2,64}$/;
const VALID_EQUIP_RANKS: readonly LegendsEquipRank[] = ["Godly", "Z+", "Z", "S", "A"];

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

function parsePrefs(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      return p && typeof p === "object" ? (p as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

function sanitizeCrops(raw: unknown): Record<string, LegendsCropConfig> {
  const out: Record<string, LegendsCropConfig> = {};
  if (!raw || typeof raw !== "object") return out;
  let count = 0;
  for (const [id, val] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 120) break;
    if (!UNIT_ID_RE.test(id) || !val || typeof val !== "object") continue;
    const v = val as Record<string, unknown>;
    const x = Math.max(0, Math.min(100, Math.round(Number(v.x) || 50)));
    const y = Math.max(0, Math.min(100, Math.round(Number(v.y) || 20)));
    const zoom = Math.max(100, Math.min(220, Math.round(Number(v.zoom) || 110)));
    let customUrl: string | undefined;
    if (typeof v.customUrl === "string") {
      const trimmed = v.customUrl.trim();
      if (
        trimmed.length > 0 &&
        trimmed.length <= 160_000 &&
        (trimmed.startsWith("https://") ||
          trimmed.startsWith("http://") ||
          trimmed.startsWith("/") ||
          trimmed.startsWith("data:image/"))
      ) {
        customUrl = trimmed;
      }
    }
    out[id] = customUrl ? { x, y, zoom, customUrl } : { x, y, zoom };
    count++;
  }
  return out;
}

function sanitizeLegendsState(raw: unknown): LegendsBoxState {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const owned: Record<string, LegendsOwnedEntry> = {};
  if (obj.owned && typeof obj.owned === "object") {
    for (const [id, val] of Object.entries(obj.owned as Record<string, unknown>)) {
      if (!UNIT_ID_RE.test(id) || !val || typeof val !== "object") continue;
      const v = val as Record<string, unknown>;
      const stars = Math.max(1, Math.min(14, Math.round(Number(v.stars) || 1)));
      const zenkai = Math.max(0, Math.min(7, Math.round(Number(v.zenkai) || 0)));
      const rawEquips = Array.isArray(v.equipments) ? v.equipments : [];
      const equipments: (LegendsEquippedSlot | null)[] = Array.from({ length: 3 }, (_, idx) => {
        const slot = rawEquips[idx];
        if (!slot || typeof slot !== "object") return null;
        const sObj = slot as Record<string, unknown>;
        const equipId = typeof sObj.equipId === "string" ? sObj.equipId : "";
        if (!LEGENDS_EQUIP_MAP[equipId] && !/^eq-\d{1,8}$/.test(equipId)) return null;
        const rank: LegendsEquipRank = VALID_EQUIP_RANKS.includes(sObj.rank as LegendsEquipRank)
          ? (sObj.rank as LegendsEquipRank)
          : "Z+";
        return { equipId, rank };
      });
      owned[id] = {
        stars,
        zenkai,
        artsBoost: Boolean(v.artsBoost),
        equipments,
      };
    }
  }
  const teams: LegendsSavedTeam[] = [];
  if (Array.isArray(obj.teams)) {
    for (const t of obj.teams.slice(0, 12)) {
      if (!t || typeof t !== "object") continue;
      const item = t as Record<string, unknown>;
      const name =
        String(item.name ?? "Équipe")
          .trim()
          .slice(0, 48) || "Équipe";
      const rawSlots = Array.isArray(item.slotIds) ? item.slotIds : [];
      const slotIds: (string | null)[] = Array.from({ length: 6 }, (_, i) => {
        const s = rawSlots[i];
        return typeof s === "string" && UNIT_ID_RE.test(s) ? s : null;
      });
      teams.push({
        id: String(item.id ?? `team_${Date.now()}_${teams.length}`).slice(0, 48),
        name,
        slotIds,
        updatedAt: Number(item.updatedAt) || Date.now(),
      });
    }
  }
  const crops = sanitizeCrops(obj.crops);
  return { owned, teams, crops };
}

export async function GET() {
  const session = await getSessionUser().catch(() => null);
  if (!session?.discordId) {
    return NextResponse.json({ authenticated: false, state: { owned: {}, teams: [] } });
  }
  const identity = `d:${session.discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(sql`SELECT prefs FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`)
      .catch(() => []),
  );
  const prefs = parsePrefs(rows[0]?.prefs);
  return NextResponse.json({
    authenticated: true,
    discordId: session.discordId,
    state: sanitizeLegendsState(prefs.dbLegends),
  });
}

export async function POST(req: Request) {
  const session = await getSessionUser().catch(() => null);
  if (!session?.discordId) {
    return NextResponse.json(
      { ok: false, error: "Connecte-toi avec Discord pour enregistrer ta box Legends." },
      { status: 401 },
    );
  }
  const body = (await req.json().catch(() => null)) as { state?: unknown } | null;
  if (!body?.state) {
    return NextResponse.json({ ok: false, error: "Données invalides." }, { status: 400 });
  }
  const clean = sanitizeLegendsState(body.state);
  const identity = `d:${session.discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(sql`SELECT prefs FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`)
      .catch(() => []),
  );
  const existing = parsePrefs(rows[0]?.prefs);
  const nextPrefs = { ...existing, dbLegends: clean };
  const payload = JSON.stringify(nextPrefs);
  const newId = `dbl_${session.discordId}_${Date.now().toString(36)}`;

  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES (${newId}, ${identity}, ${session.discordId}, ${payload}::jsonb, 0, CURRENT_TIMESTAMP)
    ON CONFLICT (identity) DO UPDATE
    SET prefs = ${payload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  `);

  return NextResponse.json({ ok: true, state: clean });
}
