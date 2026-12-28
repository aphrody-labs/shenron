// SPDX-License-Identifier: Apache-2.0
import { ContributeRail, DomainBar } from "@/components/kit";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { WikiPageShell } from "@/components/wiki/WikiPageShell";
import { SITE_URL } from "@/lib/config";
import { dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_GAMES_KEYWORDS } from "@/lib/seo-keywords";
import { getRatingSummaries } from "@/lib/ratings";
import { GamesExplorer } from "@/components/wiki/GamesExplorer";
import type { Metadata } from "next";
import type { CollectionPage, WithContext } from "schema-dts";
import { pageHero } from "@/lib/banner-config";
export const revalidate = 3600;
const GAMES_TITLE = "Jeux vidéo Dragon Ball";
const GAMES_DESCRIPTION =
  "Catalogue des jeux vidéo Dragon Ball : Kakarot, Sparking! ZERO, Xenoverse, FighterZ, Dokkan Battle, Legends et classiques rétro.";
export const metadata: Metadata = {
  title: GAMES_TITLE,
  description: GAMES_DESCRIPTION,
  keywords: [...DRAGON_BALL_GAMES_KEYWORDS],
  ...ogMeta({
    title: GAMES_TITLE,
    description: GAMES_DESCRIPTION,
    canonical: "/wiki/games",
    type: "website",
  }),
};
export default async function GamesPage() {
  const data = await dbUniverse.games();
  const games = data?.games ?? [];
  const ratings = games.length
    ? await getRatingSummaries(
        "game",
        games.map((game) => String(game.id)),
      )
    : new Map<string, { average: number; count: number }>();
  const collectionLd: WithContext<CollectionPage> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: GAMES_TITLE,
    description: GAMES_DESCRIPTION,
    url: `${SITE_URL}/wiki/games`,
    inLanguage: "fr",
  };
  return (
    <>
      <JsonLd data={collectionLd} />
      <GamesExplorer
        navigation={
          <>
            <DomainBar domain="wiki" className="mb-6" />
            <Breadcrumbs items={[{ label: "Jeux" }]} />
          </>
        }
        games={games}
        ratings={Object.fromEntries(ratings)}
        heroImage={games.length ? await pageHero("jeux") : undefined}
        unavailable={!games.length}
      />
      <WikiPageShell>
        <ContributeRail quoiKey="kit.contribute.what.game" />
      </WikiPageShell>
    </>
  );
}
