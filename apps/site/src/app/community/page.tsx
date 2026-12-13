// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@/components/kit";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { ogMeta } from "@/lib/og";
import { getSessionUser } from "@/lib/session";
import { readCommunityHubData, readMemberCommunityState } from "@/lib/community-db";
import { CommunityHubClient } from "@/components/community/CommunityHubClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Communauté — Sanctuaire DBFR",
  description:
    "Hub communautaire Dragon Ball France : quêtes quotidiennes Site & Discord, chasse aux 7 Dragon Balls, galerie des cartes officielles, Guerre des Races et Mur des Fusions.",
  ...ogMeta({
    title: "Communauté — Sanctuaire DBFR",
    description:
      "Quêtes quotidiennes, Chasse aux 7 Dragon Balls, Galerie des cartes, Guerre des Races et Duos Fusionnés.",
    canonical: "/community",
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

  return (
    <PageShell width="wide">
      <PageHeader
        eyebrow="Communauté · Site ↔ Discord"
        title="Sanctuaire des Guerriers"
        subtitle="Gagne des Zéni et de l'XP chaque jour, chasse les 7 Dragon Balls, partage ton Ki sur les plus belles cartes et défends ta race."
      />
      <CommunityHubClient initialHub={hub} initialMember={member} />
    </PageShell>
  );
}
