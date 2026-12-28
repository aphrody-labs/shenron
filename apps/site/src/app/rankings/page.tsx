// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import { asc, eq } from "drizzle-orm";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/config";
import { db } from "@/lib/db";
import { botCharacters, botTechniques } from "@/db/bot-schema";
import { getCommunityTops } from "@/lib/community-tops-data";
import { getCommunityConsensus } from "@/lib/tierlists";
import type { TierlistConsensusResult } from "@/lib/tierlist-consensus";
import { ogMeta } from "@/lib/og";
import {
  DRAGON_BALL_CORE_KEYWORDS,
  DRAGON_BALL_GAMES_KEYWORDS,
  mergeKeywords,
} from "@/lib/seo-keywords";
import { RankingsDomainBar } from "./RankingsNav";
import {
  RankingsHubClient,
  type RankedCharacterRow,
  type RankedTechniqueRow,
} from "@/components/ratings/RankingsHubClient";

export const revalidate = 60;

const RANKINGS_TITLE = "Classements Dragon Ball — Œuvres, Personnages & Méta";
const RANKINGS_DESCRIPTION =
  "Podiums des meilleurs épisodes, films, jeux vidéo, personnages et techniques Dragon Ball, plus Méta auto-actualisée DB Legends & Dokkan Battle.";

export const metadata: Metadata = {
  title: RANKINGS_TITLE,
  description: RANKINGS_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "classements Dragon Ball",
      "top personnages Dragon Ball",
      "meilleurs films Dragon Ball",
      "méta DB Legends",
      "méta Dokkan Battle",
    ],
    DRAGON_BALL_CORE_KEYWORDS,
    DRAGON_BALL_GAMES_KEYWORDS,
  ),
  ...ogMeta({
    title: RANKINGS_TITLE,
    description:
      "Tous les classements de l'univers Dragon Ball : Top 10 œuvres, Personnages, Techniques, Méta Legends & Dokkan.",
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

async function loadCharacterRankings(
  consensus: TierlistConsensusResult,
): Promise<RankedCharacterRow[]> {
  try {
    const rows = await db
      .select({
        id: botCharacters.id,
        slug: botCharacters.slug,
        name: botCharacters.name,
        nameJa: botCharacters.nameJa,
        image: botCharacters.image,
        portrait: botCharacters.portraitXv2,
        race: botCharacters.race,
        affiliation: botCharacters.affiliation,
      })
      .from(botCharacters)
      .where(eq(botCharacters.visible, true))
      .orderBy(asc(botCharacters.id))
      .limit(240);

    const consensusByCharId = new Map<number, { score: number; votes: number; sPercent: number }>();
    for (const c of consensus.topFavorites) {
      const m = /^char:(\d+)$/.exec(c.id);
      if (m)
        consensusByCharId.set(Number(m[1]), {
          score: c.score,
          votes: c.votes,
          sPercent: c.sPercent,
        });
    }

    return rows
      .filter((r) => Boolean(r.portrait || r.image))
      .map((r) => {
        const cons = consensusByCharId.get(r.id);
        return {
          id: r.id,
          slug: r.slug ?? String(r.id),
          name: r.name,
          nameJa: r.nameJa ?? null,
          image: r.portrait || r.image || null,
          race: r.race?.trim() || "Inconnu",
          affiliation: r.affiliation?.trim() || null,
          score: cons ? cons.score : 0.72,
          votes: cons ? cons.votes : 0,
          sPercent: cons ? cons.sPercent : 0,
        };
      })
      .sort((a, b) => b.votes - a.votes || b.score - a.score || a.id - b.id)
      .slice(0, 36);
  } catch {
    return [];
  }
}

async function loadTechniqueRankings(
  techConsensus: TierlistConsensusResult,
): Promise<RankedTechniqueRow[]> {
  try {
    const rows = await db
      .select({
        id: botTechniques.id,
        slug: botTechniques.slug,
        name: botTechniques.name,
        nameJa: botTechniques.nameJa,
        type: botTechniques.type,
        image: botTechniques.image,
        description: botTechniques.description,
      })
      .from(botTechniques)
      .where(eq(botTechniques.visible, true))
      .orderBy(asc(botTechniques.id))
      .limit(240);

    const consensusByTechId = new Map<number, { score: number; votes: number; sPercent: number }>();
    for (const c of techConsensus.topFavorites) {
      const m = /^tech:(\d+)$/.exec(c.id);
      if (m)
        consensusByTechId.set(Number(m[1]), {
          score: c.score,
          votes: c.votes,
          sPercent: c.sPercent,
        });
    }

    return rows
      .filter((r) => Boolean(r.image))
      .map((r) => {
        const cons = consensusByTechId.get(r.id);
        return {
          id: r.id,
          slug: r.slug,
          name: r.name,
          nameJa: r.nameJa ?? null,
          type: r.type?.trim() || "Énergie / Ki",
          image: r.image || null,
          description: r.description?.trim() || null,
          score: cons ? cons.score : 0.7,
          votes: cons ? cons.votes : 0,
          sPercent: cons ? cons.sPercent : 0,
        };
      })
      .sort((a, b) => b.votes - a.votes || b.score - a.score || a.id - b.id)
      .slice(0, 36);
  } catch {
    return [];
  }
}

export default async function ClassementsPage() {
  const [tops, charConsensus, techConsensus] = await Promise.all([
    getCommunityTops(),
    getCommunityConsensus("personnages").catch(() => EMPTY_CONSENSUS),
    getCommunityConsensus("techniques").catch(() => EMPTY_CONSENSUS),
  ]);

  const [characters, techniques] = await Promise.all([
    loadCharacterRankings(charConsensus),
    loadTechniqueRankings(techConsensus),
  ]);

  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: RANKINGS_TITLE,
    description: RANKINGS_DESCRIPTION,
    url: `${SITE_URL}/rankings`,
    inLanguage: "fr",
  };

  return (
    <PageShell width="wide" rhythm="tight">
      <JsonLd data={collectionLd} />
      {/* Pont staff → gestion des classements, invisible pour les visiteurs. */}
      <RankingsDomainBar className="mb-4" />
      <RankingsHubClient
        tops={tops}
        consensus={charConsensus}
        characters={characters}
        techniques={techniques}
      />
    </PageShell>
  );
}
