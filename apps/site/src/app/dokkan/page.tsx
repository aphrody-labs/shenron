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
import { DokkanHubClient } from "@/components/games/DokkanHubClient";
import type { DokkanBoxState } from "@/lib/dokkan-data";
import "../legends/legends-dokkan.css";

export const dynamic = "force-dynamic";

const DOKKAN_TITLE = "Dokkan Battle Dragon Ball — Team Builder 200 % & IA";
const DOKKAN_DESCRIPTION =
  "Enregistre ta Box Dokkan Battle (55 % à 100 % ★, ZLR/SEZA, Liens), construis tes équipes 200 % Leader Skill et laisse l'IA planifier tes meilleures rotations.";

export const metadata: Metadata = {
  title: DOKKAN_TITLE,
  description: DOKKAN_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "Dokkan Battle",
      "Dragon Ball Z Dokkan Battle",
      "Dokkan team builder",
      "Leader Skill 200%",
      "ZLR",
      "SEZA",
      "rotations Dokkan",
    ],
    DRAGON_BALL_GAMES_KEYWORDS,
  ),
  ...ogMeta({
    title: "Dokkan Battle Dragon Ball — Team Builder 200 % & Optimiseur IA",
    description:
      "Box synchronisée (55 %–100 % ★, ZLR, Link Levels), Team Builder 200 %, Planificateur de Rotations et Optimiseur IA.",
    canonical: "/dokkan",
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

export default async function DokkanPage() {
  const session = await getSessionUser().catch(() => null);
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

  const appLd: WithContext<WebApplication> = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: DOKKAN_TITLE,
    description: DOKKAN_DESCRIPTION,
    url: `${SITE_URL}/dokkan`,
    applicationCategory: "GameApplication",
    operatingSystem: "Web Browser",
    inLanguage: "fr",
  };

  return (
    <PageShell width="wide">
      <JsonLd data={appLd} />
      <DokkanHubClient
        initialAuthenticated={Boolean(session?.discordId)}
        initialState={initialState}
      />
    </PageShell>
  );
}
