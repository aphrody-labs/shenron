// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

interface PrefRow {
  user_id: string | null;
  identity: string;
  prefs: unknown;
  updated_at: string | null;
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

export interface CommunityBoxLeader {
  discordId: string;
  displayName: string;
  ownedCount: number;
  highlightCount: number; // 14★/Zenkai for Legends, 100% Rainbow for Dokkan
  teamCount: number;
}

export interface CommunitySharedTeam {
  id: string;
  authorId: string;
  authorName: string;
  name: string;
  slotIds: (string | null)[];
  supportMemoryId?: string | null;
  updatedAt: number;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const game = searchParams.get("game") === "dokkan" ? "dokkan" : "legends";
  const prefKey = game === "dokkan" ? "dokkanBattle" : "dbLegends";

  const rows = toRows<PrefRow>(
    await db
      .execute(sql`
        SELECT "userId" AS user_id, identity, prefs, "updatedAt" AS updated_at
        FROM public.user_preferences
        WHERE identity LIKE 'd:%'
        ORDER BY "updatedAt" DESC
        LIMIT 120
      `)
      .catch(() => []),
  );

  // Resolve Discord display names if available in bot.users
  const discordIds = Array.from(
    new Set(
      rows
        .map((r) => r.user_id || r.identity.replace(/^d:/, ""))
        .filter((id) => /^\d{15,22}$/.test(id)),
    ),
  );

  const nameMap = new Map<string, string>();
  if (discordIds.length > 0) {
    const userRows = toRows<{ id: string; username: string | null; display_name?: string | null }>(
      await db
        .execute(sql`
          SELECT id::text AS id, username
          FROM bot.users
          WHERE id::text = ANY(ARRAY[${sql.join(
            discordIds.map((id) => sql`${id}`),
            sql`, `,
          )}]::text[])
        `)
        .catch(() => []),
    );
    for (const u of userRows) {
      if (u.username) nameMap.set(u.id, u.username);
    }
  }

  const leaders: CommunityBoxLeader[] = [];
  const teams: CommunitySharedTeam[] = [];

  for (const r of rows) {
    const prefs = parsePrefs(r.prefs);
    const data = prefs[prefKey];
    if (!data || typeof data !== "object") continue;
    const obj = data as {
      owned?: Record<string, Record<string, unknown>>;
      teams?: Array<{
        id?: string;
        name?: string;
        slotIds?: (string | null)[];
        supportMemoryId?: string | null;
        updatedAt?: number;
      }>;
    };

    const ownedEntries = obj.owned && typeof obj.owned === "object" ? Object.values(obj.owned) : [];
    const ownedCount = ownedEntries.length;
    const savedTeams = Array.isArray(obj.teams) ? obj.teams : [];
    if (ownedCount === 0 && savedTeams.length === 0) continue;

    const discordId = r.user_id || r.identity.replace(/^d:/, "");
    const displayName = nameMap.get(discordId) || `Guerrier #${discordId.slice(-4)}`;

    const highlightCount =
      game === "legends"
        ? ownedEntries.filter((e) => Number(e?.stars) >= 14 || Number(e?.zenkai) >= 7).length
        : ownedEntries.filter((e) => Number(e?.dupePct) === 100).length;

    leaders.push({
      discordId,
      displayName,
      ownedCount,
      highlightCount,
      teamCount: savedTeams.length,
    });

    for (const t of savedTeams.slice(0, 2)) {
      if (!Array.isArray(t.slotIds)) continue;
      const filled = t.slotIds.filter(Boolean).length;
      if (filled < 3) continue;
      teams.push({
        id: `${discordId}_${t.id ?? teams.length}`,
        authorId: discordId,
        authorName: displayName,
        name: String(t.name ?? "Équipe").slice(0, 48),
        slotIds: Array.from({ length: 6 }, (_, i) =>
          typeof t.slotIds?.[i] === "string" ? t.slotIds[i]! : null,
        ),
        supportMemoryId: typeof t.supportMemoryId === "string" ? t.supportMemoryId : null,
        updatedAt: Number(t.updatedAt) || Date.now(),
      });
    }
  }

  leaders.sort((a, b) => b.ownedCount - a.ownedCount || b.highlightCount - a.highlightCount);
  teams.sort((a, b) => b.updatedAt - a.updatedAt);

  return NextResponse.json({
    game,
    leaderboard: leaders.slice(0, 15),
    teams: teams.slice(0, 18),
  });
}
