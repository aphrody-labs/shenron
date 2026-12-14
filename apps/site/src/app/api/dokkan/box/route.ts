// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  DOKKAN_UNIT_MAP,
  type DokkanBoxState,
  type DokkanDupePct,
  type DokkanOwnedEntry,
  type DokkanSavedTeam,
} from "@/lib/dokkan-data";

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

const VALID_DUPES: readonly DokkanDupePct[] = [55, 69, 79, 90, 100];

function sanitizeDokkanState(raw: unknown): DokkanBoxState {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const owned: Record<string, DokkanOwnedEntry> = {};
  if (obj.owned && typeof obj.owned === "object") {
    for (const [id, val] of Object.entries(obj.owned as Record<string, unknown>)) {
      if (!DOKKAN_UNIT_MAP[id] || !val || typeof val !== "object") continue;
      const v = val as Record<string, unknown>;
      const rawDupe = Number(v.dupePct);
      const dupePct: DokkanDupePct = VALID_DUPES.includes(rawDupe as DokkanDupePct)
        ? (rawDupe as DokkanDupePct)
        : 55;
      const linkLevel = Math.max(1, Math.min(10, Math.round(Number(v.linkLevel) || 1)));
      owned[id] = { dupePct, eza: Boolean(v.eza), linkLevel };
    }
  }
  const teams: DokkanSavedTeam[] = [];
  if (Array.isArray(obj.teams)) {
    for (const t of obj.teams.slice(0, 10)) {
      if (!t || typeof t !== "object") continue;
      const item = t as Record<string, unknown>;
      const name =
        String(item.name ?? "Équipe Dokkan")
          .trim()
          .slice(0, 48) || "Équipe Dokkan";
      const rawSlots = Array.isArray(item.slotIds) ? item.slotIds : [];
      const slotIds: (string | null)[] = Array.from({ length: 6 }, (_, i) => {
        const s = rawSlots[i];
        return typeof s === "string" && DOKKAN_UNIT_MAP[s] ? s : null;
      });
      teams.push({
        id: String(item.id ?? `dk_${Date.now()}_${teams.length}`).slice(0, 48),
        name,
        slotIds,
        updatedAt: Number(item.updatedAt) || Date.now(),
      });
    }
  }
  return { owned, teams };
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
    state: sanitizeDokkanState(prefs.dokkanBattle),
  });
}

export async function POST(req: Request) {
  const session = await getSessionUser().catch(() => null);
  if (!session?.discordId) {
    return NextResponse.json(
      { ok: false, error: "Connecte-toi avec Discord pour enregistrer ta box Dokkan." },
      { status: 401 },
    );
  }
  const body = (await req.json().catch(() => null)) as { state?: unknown } | null;
  if (!body?.state) {
    return NextResponse.json({ ok: false, error: "Données invalides." }, { status: 400 });
  }
  const clean = sanitizeDokkanState(body.state);
  const identity = `d:${session.discordId}`;
  const rows = toRows<{ prefs: unknown }>(
    await db
      .execute(sql`SELECT prefs FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`)
      .catch(() => []),
  );
  const existing = parsePrefs(rows[0]?.prefs);
  const nextPrefs = { ...existing, dokkanBattle: clean };
  const payload = JSON.stringify(nextPrefs);
  const newId = `dkb_${session.discordId}_${Date.now().toString(36)}`;

  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES (${newId}, ${identity}, ${session.discordId}, ${payload}::jsonb, 0, CURRENT_TIMESTAMP)
    ON CONFLICT (identity) DO UPDATE
    SET prefs = ${payload}::jsonb, "updatedAt" = CURRENT_TIMESTAMP
  `);

  return NextResponse.json({ ok: true, state: clean });
}
