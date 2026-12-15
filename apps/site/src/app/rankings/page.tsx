// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { getCommunityTops } from "@/lib/community-tops-data";
import { getCommunityConsensus } from "@/lib/tierlists";
import type { TierlistConsensusResult } from "@/lib/tierlist-consensus";
import { ogMeta } from "@/lib/og";
import { RankingsDomainBar } from "./RankingsNav";
import { RankingsHubClient } from "@/components/ratings/RankingsHubClient";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Classements Dragon Ball — Top 10 Œuvres, Méta Jeux & Consensus Personnages",
  description:
    "Top 10 des épisodes DB, DBZ, Super, Daima, Kai et GT, films et jeux vidéo notés par les fans, Méta auto-actualisée DB Legends & Dokkan Battle, Consensus Tier Lists et Matières de l'Examen Dragon Ball.",
  ...ogMeta({
    title: "Classements Dragon Ball — Œuvres, Méta Jeux & Personnages",
    description:
      "Tous les classements de l'œuvre Dragon Ball : Top 10 épisodes/films/jeux, Méta Legends & Dokkan et Consensus des personnages.",
    type: "website",
    canonical: "/rankings",
  }),
};

const EMPTY_CONSENSUS: TierlistConsensusResult = {
  tiers: [],
  totalLists: 0,
  totalVotes: 0,
  topFavorites: [],
};

export default async function ClassementsPage() {
  const [tops, consensus] = await Promise.all([
    getCommunityTops(),
    getCommunityConsensus("personnages").catch(() => EMPTY_CONSENSUS),
  ]);

  return (
    <PageShell width="wide" rhythm="tight">
      {/* Pont staff → gestion des classements, invisible pour les visiteurs. */}
      <RankingsDomainBar className="mb-4" />
      <RankingsHubClient tops={tops} consensus={consensus} />
    </PageShell>
  );
}
