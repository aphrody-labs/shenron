// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { WebApplication, WithContext } from "schema-dts";
import { sql } from "drizzle-orm";
import { JsonLd } from "@/components/JsonLd";
import { PageShell } from "@/components/kit";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_GAMES_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { LegendsHubClient } from "@/components/games/LegendsHubClient";
import type { LegendsBoxState } from "@/lib/legends-data";
import "./legends-dokkan.css";

export const dynamic = "force-dynamic";

const LEGENDS_TITLE = "Dragon Ball Legends — Team Builder, Box & IA";
const LEGENDS_DESCRIPTION =
  "Enregistre ta Box Dragon Ball Legends (1★ à 14★, Zenkai), compose tes équipes PvP avec la règle du Leader Slot et laisse l'IA générer ta meilleure équipe.";

export const metadata: Metadata = {
  title: LEGENDS_TITLE,
  description: LEGENDS_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "Dragon Ball Legends",
      "DB Legends team builder",
      "DB Legends box",
      "Zenkai",
      "Leader Slot",
      "PvP DB Legends",
    ],
    DRAGON_BALL_GAMES_KEYWORDS,
  ),
  ...ogMeta({
    title: "Dragon Ball Legends — Team Builder & Optimiseur IA",
    description:
      "Box synchronisée (1★–14★ & Zenkai), Team Builder 6 slots, Calculateur de Capacité Z et Optimiseur IA.",
    canonical: "/legends",
    type: "website",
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
  const session = await getSessionUser().catch(() => null);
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

  const appLd: WithContext<WebApplication> = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: LEGENDS_TITLE,
    description: LEGENDS_DESCRIPTION,
    url: `${SITE_URL}/legends`,
    applicationCategory: "GameApplication",
    operatingSystem: "Web Browser",
    inLanguage: "fr",
  };

  return (
    <PageShell width="wide">
      <JsonLd data={appLd} />
      <LegendsHubClient
        initialAuthenticated={Boolean(session?.discordId)}
        initialState={initialState}
      />
    </PageShell>
  );
}
