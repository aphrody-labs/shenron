// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@/components/kit";
import { ogMeta } from "@/lib/og";
import { getSessionUser } from "@/lib/session";
import { readCommunityHubData, readMemberCommunityState } from "@/lib/community-db";
import { CommunityHubClient } from "@/components/community/CommunityHubClient";
import "./community-sanctuary.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Communauté — Sanctuaire des Guerriers | Dragon Ball FR",
  description:
    "Hub communautaire Dragon Ball France : quêtes quotidiennes Site & Discord, chasse aux 7 Dragon Balls, Guerre des Races (Saiyans, Démons du Froid, Nameks, Terriens, Cyborgs, Majins), galerie des cartes officielles et Mur des Fusions.",
  ...ogMeta({
    title: "Communauté — Sanctuaire des Guerriers",
    description:
      "Quêtes quotidiennes, Chasse aux 7 Dragon Balls, Guerre des Races, Galerie des cartes et Duos Fusionnés.",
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
      <CommunityHubClient initialHub={hub} initialMember={member} />
    </PageShell>
  );
}
