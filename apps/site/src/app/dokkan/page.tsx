// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { sql } from "drizzle-orm";
import { PageShell } from "@/components/kit";
import { ogMeta } from "@/lib/og";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { DokkanHubClient } from "@/components/games/DokkanHubClient";
import type { DokkanBoxState } from "@/lib/dokkan-data";
import { buildFullDokkanRoster } from "@/lib/game-artworks";
import "../legends/legends-dokkan.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dokkan Battle — Team Builder 200 %, Rotations & Box IA | DBFR",
  description:
    "Enregistre ta Box Dokkan Battle (55 % à 100 % ★, ZLR/SEZA, Liens), construis tes équipes 200 % Leader Skill et laisse l'IA planifier tes meilleures rotations.",
  ...ogMeta({
    title: "Dokkan Battle — Team Builder 200 % & Optimiseur IA",
    description:
      "Box synchronisée (55 %–100 % ★, ZLR, Link Levels), Team Builder 200 %, Planificateur de Rotations et Optimiseur IA.",
    canonical: "/dokkan",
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

export default async function DokkanPage() {
  const [session, roster] = await Promise.all([
    getSessionUser().catch(() => null),
    buildFullDokkanRoster(),
  ]);
  let initialState: DokkanBoxState = { owned: {}, teams: [], crops: {}, supportMemoryId: null };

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
    if (prefs.dokkanBattle && typeof prefs.dokkanBattle === "object") {
      const dk = prefs.dokkanBattle as Partial<DokkanBoxState>;
      initialState = {
        owned: dk.owned && typeof dk.owned === "object" ? dk.owned : {},
        teams: Array.isArray(dk.teams) ? dk.teams : [],
        crops: dk.crops && typeof dk.crops === "object" ? dk.crops : {},
        supportMemoryId: typeof dk.supportMemoryId === "string" ? dk.supportMemoryId : null,
      };
    }
  }

  return (
    <PageShell width="wide">
      <DokkanHubClient
        initialAuthenticated={Boolean(session?.discordId)}
        initialState={initialState}
        roster={roster}
      />
    </PageShell>
  );
}
