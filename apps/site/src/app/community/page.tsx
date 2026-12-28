// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { WebPage, WithContext } from "schema-dts";
import { JsonLd } from "@/components/JsonLd";
import { PageShell } from "@/components/kit";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_CORE_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import { getSessionUser } from "@/lib/session";
import { readCommunityHubData, readMemberCommunityState } from "@/lib/community-db";
import { CommunityHubClient } from "@/components/community/CommunityHubClient";
import "./community-sanctuary.css";

export const dynamic = "force-dynamic";

const COMMUNITY_TITLE = "Communauté Dragon Ball — Sanctuaire des Guerriers";
const COMMUNITY_DESCRIPTION =
  "Hub communautaire Dragon Ball France : quêtes quotidiennes Site & Discord, chasse aux 7 Dragon Balls, Guerre des Races (Saiyans, Démons du Froid, Nameks, Terriens, Cyborgs, Majins), galerie des cartes officielles et Mur des Fusions.";

export const metadata: Metadata = {
  title: COMMUNITY_TITLE,
  description: COMMUNITY_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "communauté Dragon Ball",
      "Discord Dragon Ball France",
      "quêtes Dragon Ball",
      "Guerre des Races",
      "Chasse aux 7 Dragon Balls",
    ],
    DRAGON_BALL_CORE_KEYWORDS,
  ),
  ...ogMeta({
    title: COMMUNITY_TITLE,
    description:
      "Quêtes quotidiennes, Chasse aux 7 Dragon Balls, Guerre des Races, Galerie des cartes et Duos Fusionnés.",
    canonical: "/community",
    type: "website",
  }),
};

export default async function CommunityPage() {
  const [hub, session] = await Promise.all([
    readCommunityHubData(),
    getSessionUser().catch(() => null),
  ]);
  const member = session?.discordId
    ? await readMemberCommunityState(session.discordId).catch(() => null)
    : null;

  const webPageLd: WithContext<WebPage> = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: COMMUNITY_TITLE,
    description: COMMUNITY_DESCRIPTION,
    url: `${SITE_URL}/community`,
    inLanguage: "fr",
  };

  return (
    <PageShell width="wide">
      <JsonLd data={webPageLd} />
      <CommunityHubClient initialHub={hub} initialMember={member} />
    </PageShell>
  );
}
