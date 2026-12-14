// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { sql } from "drizzle-orm";
import { PageShell } from "@/components/kit";
import { ogMeta } from "@/lib/og";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { LegendsHubClient } from "@/components/games/LegendsHubClient";
import type { LegendsBoxState } from "@/lib/legends-data";
import { buildFullLegendsRoster } from "@/lib/game-artworks";
import "./legends-dokkan.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dragon Ball Legends — Team Builder, Box & IA | DBFR",
  description:
    "Enregistre ta Box Dragon Ball Legends (1★ à 14★, Zenkai), compose tes équipes PvP avec la règle du Leader Slot et laisse l'IA générer ta meilleure équipe.",
  ...ogMeta({
    title: "Dragon Ball Legends — Team Builder & Optimiseur IA",
    description:
      "Box synchronisée (1★–14★ & Zenkai), Team Builder 6 slots, Calculateur de Capacité Z et Optimiseur IA.",
    canonical: "/legends",
  }),
};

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

export default async function LegendsPage() {
  const [session, roster] = await Promise.all([
    getSessionUser().catch(() => null),
    buildFullLegendsRoster(),
  ]);
  let initialState: LegendsBoxState = { owned: {}, teams: [], crops: {} };

  if (session?.discordId) {
    const identity = `d:${session.discordId}`;
    const res = await db
      .execute(sql`SELECT prefs FROM public.user_preferences WHERE identity = ${identity} LIMIT 1`)
      .catch(() => []);
    const rows = Array.isArray(res)
      ? (res as { prefs?: unknown }[])
      : res && typeof res === "object" && "rows" in res
        ? ((res as { rows: { prefs?: unknown }[] }).rows ?? [])
        : [];
    const prefs = parsePrefs(rows[0]?.prefs);
    if (prefs.dbLegends && typeof prefs.dbLegends === "object") {
      const dbl = prefs.dbLegends as Partial<LegendsBoxState>;
      initialState = {
        owned: dbl.owned && typeof dbl.owned === "object" ? dbl.owned : {},
        teams: Array.isArray(dbl.teams) ? dbl.teams : [],
        crops: dbl.crops && typeof dbl.crops === "object" ? dbl.crops : {},
      };
    }
  }

  return (
    <PageShell width="wide">
      <LegendsHubClient
        initialAuthenticated={Boolean(session?.discordId)}
        initialState={initialState}
        roster={roster}
      />
    </PageShell>
  );
}
