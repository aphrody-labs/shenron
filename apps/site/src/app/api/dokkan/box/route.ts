// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  DOKKAN_SKILL_ORB_MAP,
  DOKKAN_SUPPORT_MEMORY_MAP,
  type DokkanBoxState,
  type DokkanCropConfig,
  type DokkanDupePct,
  type DokkanOwnedEntry,
  type DokkanSavedTeam,
} from "@/lib/dokkan-data";

export const dynamic = "force-dynamic";

const UNIT_ID_RE = /^[a-z0-9_-]{2,64}$/;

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

function sanitizeCrops(raw: unknown): Record<string, DokkanCropConfig> {
  const out: Record<string, DokkanCropConfig> = {};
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

function sanitizeDokkanState(raw: unknown): DokkanBoxState {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const owned: Record<string, DokkanOwnedEntry> = {};
  if (obj.owned && typeof obj.owned === "object") {
    for (const [id, val] of Object.entries(obj.owned as Record<string, unknown>)) {
      if (!UNIT_ID_RE.test(id) || !val || typeof val !== "object") continue;
      const v = val as Record<string, unknown>;
      const rawDupe = Number(v.dupePct);
      const dupePct: DokkanDupePct = VALID_DUPES.includes(rawDupe as DokkanDupePct)
        ? (rawDupe as DokkanDupePct)
        : 55;
      const linkLevel = Math.max(1, Math.min(10, Math.round(Number(v.linkLevel) || 1)));
      const rawOrbs =
        v.skillOrbs && typeof v.skillOrbs === "object"
          ? (v.skillOrbs as Record<string, unknown>)
          : {};
      const bronze =
        typeof rawOrbs.bronze === "string" && DOKKAN_SKILL_ORB_MAP[rawOrbs.bronze]
          ? rawOrbs.bronze
          : null;
      const silver =
        typeof rawOrbs.silver === "string" && DOKKAN_SKILL_ORB_MAP[rawOrbs.silver]
          ? rawOrbs.silver
          : null;
      const gold =
        typeof rawOrbs.gold === "string" && DOKKAN_SKILL_ORB_MAP[rawOrbs.gold]
          ? rawOrbs.gold
          : null;
      owned[id] = {
        dupePct,
        eza: Boolean(v.eza),
        seza: Boolean(v.seza),
        linkLevel,
        skillOrbs: { bronze, silver, gold },
      };
    }
  }
  const teams: DokkanSavedTeam[] = [];
  if (Array.isArray(obj.teams)) {
    for (const t of obj.teams.slice(0, 12)) {
      if (!t || typeof t !== "object") continue;
      const item = t as Record<string, unknown>;
      const name =
        String(item.name ?? "Équipe Dokkan")
          .trim()
          .slice(0, 48) || "Équipe Dokkan";
      const rawSlots = Array.isArray(item.slotIds) ? item.slotIds : [];
      const slotIds: (string | null)[] = Array.from({ length: 6 }, (_, i) => {
        const s = rawSlots[i];
        return typeof s === "string" && UNIT_ID_RE.test(s) ? s : null;
      });
      const supportMemoryId =
        typeof item.supportMemoryId === "string" && DOKKAN_SUPPORT_MEMORY_MAP[item.supportMemoryId]
          ? item.supportMemoryId
          : null;
      teams.push({
        id: String(item.id ?? `dk_${Date.now()}_${teams.length}`).slice(0, 48),
        name,
        slotIds,
        supportMemoryId,
        updatedAt: Number(item.updatedAt) || Date.now(),
      });
    }
  }
  const supportMemoryId =
    typeof obj.supportMemoryId === "string" && DOKKAN_SUPPORT_MEMORY_MAP[obj.supportMemoryId]
      ? obj.supportMemoryId
      : null;
  const crops = sanitizeCrops(obj.crops);
  return { owned, teams, crops, supportMemoryId };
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
