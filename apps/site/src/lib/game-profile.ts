// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import type { LegendsBoxState } from "@/lib/legends-data";
import type { DokkanBoxState } from "@/lib/dokkan-data";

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
    .execute(sql`SELECT prefs FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`)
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
    const ownedVals = dk.owned && typeof dk.owned === "object" ? Object.values(dk.owned) : [];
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
    }
  }

  if (!legends && !dokkan) return null;
  return { legends, dokkan };
}
