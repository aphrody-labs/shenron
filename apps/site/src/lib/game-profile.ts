// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import type { LegendsBoxState } from "@/lib/legends-data";
import type {
  DokkanBoxState,
  DokkanCropConfig,
  DokkanOwnedEntry,
  DokkanSavedTeam,
} from "@/lib/dokkan-data";

export interface MemberDokkanBoxData {
  owned: Record<string, DokkanOwnedEntry>;
  teams: DokkanSavedTeam[];
  crops?: Record<string, DokkanCropConfig>;
}

export interface MemberGameShowcase {
  legends: {
    ownedCount: number;
    maxedCount: number; // 14★ or Zenkai 7
    favoriteTeam: { name: string; slotIds: (string | null)[] } | null;
  } | null;
  dokkan: {
    ownedCount: number;
    rainbowCount: number; // 100% ★
    favoriteTeam: {
      name: string;
      slotIds: (string | null)[];
      supportMemoryId?: string | null;
    } | null;
  } | null;
  dokkanBox: MemberDokkanBoxData | null;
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

export async function readMemberGameShowcase(
  discordId: string,
): Promise<MemberGameShowcase | null> {
  const identity = `d:${discordId}`;
  const res = await db
    .execute(
      sql`SELECT prefs, clock_timestamp() AS _fresh FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`,
    )
    .catch(() => []);
  const rows = Array.isArray(res)
    ? (res as { prefs?: unknown }[])
    : res && typeof res === "object" && "rows" in res
      ? ((res as { rows: { prefs?: unknown }[] }).rows ?? [])
      : [];
  if (!rows[0]?.prefs) return null;

  const prefs = parsePrefs(rows[0].prefs);
  let legends: MemberGameShowcase["legends"] = null;
  let dokkan: MemberGameShowcase["dokkan"] = null;
  let dokkanBox: MemberDokkanBoxData | null = null;

  if (prefs.dbLegends && typeof prefs.dbLegends === "object") {
    const dbl = prefs.dbLegends as Partial<LegendsBoxState>;
    const ownedVals = dbl.owned && typeof dbl.owned === "object" ? Object.values(dbl.owned) : [];
    const teams = Array.isArray(dbl.teams) ? dbl.teams : [];
    if (ownedVals.length > 0 || teams.length > 0) {
      legends = {
        ownedCount: ownedVals.length,
        maxedCount: ownedVals.filter((e) => e.stars >= 14 || e.zenkai >= 7).length,
        favoriteTeam: teams[0] ? { name: teams[0].name, slotIds: teams[0].slotIds } : null,
      };
    }
  }

  if (prefs.dokkanBattle && typeof prefs.dokkanBattle === "object") {
    const dk = prefs.dokkanBattle as Partial<DokkanBoxState>;
    const ownedMap = dk.owned && typeof dk.owned === "object" ? dk.owned : {};
    const ownedVals = Object.values(ownedMap);
    const teams = Array.isArray(dk.teams) ? dk.teams : [];
    if (ownedVals.length > 0 || teams.length > 0) {
      dokkan = {
        ownedCount: ownedVals.length,
        rainbowCount: ownedVals.filter((e) => e.dupePct === 100).length,
        favoriteTeam: teams[0]
          ? {
              name: teams[0].name,
              slotIds: teams[0].slotIds,
              supportMemoryId: teams[0].supportMemoryId ?? null,
            }
          : null,
      };
      dokkanBox = {
        owned: ownedMap,
        teams: teams.slice(0, 6),
        crops: dk.crops && typeof dk.crops === "object" ? dk.crops : undefined,
      };
    }
  }

  if (!legends && !dokkan) return null;
  return { legends, dokkan, dokkanBox };
}
