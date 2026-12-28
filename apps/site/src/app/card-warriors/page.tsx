// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import type { VideoGame, WithContext } from "schema-dts";
import { Suspense } from "react";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { JsonLd } from "@/components/JsonLd";
import { CardWarriorsClient } from "@/components/card-warriors/CardWarriorsClient";
import { SITE_URL } from "@/lib/config";
import { ogMeta } from "@/lib/og";
import { DRAGON_BALL_GAMES_KEYWORDS, mergeKeywords } from "@/lib/seo-keywords";
import "./card-warriors.css";
import "./card-warriors-pvp.css";
import "./card-warriors-shop.css";

export const dynamic = "force-dynamic";

const CARD_WARRIORS_TITLE = "Dragon Ball Card Warriors — Cartes, Boosters & PvP";
const CARD_WARRIORS_DESCRIPTION =
  "Collectionne les 508 cartes officielles Dragon Ball Card Warriors, ouvre des boosters aux taux fidèles avec tes Zénis, construis ton deck 25+5 SP, échange sur le marché et affronte tes amis en PvP avec mises.";

export const metadata: Metadata = {
  title: CARD_WARRIORS_TITLE,
  description: CARD_WARRIORS_DESCRIPTION,
  keywords: mergeKeywords(
    [
      "Dragon Ball Card Warriors",
      "jeu de cartes Dragon Ball",
      "boosters Dragon Ball",
      "deck Dragon Ball",
      "PvP Dragon Ball",
    ],
    DRAGON_BALL_GAMES_KEYWORDS,
  ),
  ...ogMeta({
    title: "Dragon Ball Card Warriors — DBFR",
    description:
      "Jeu de cartes Dragon Ball Card Warriors : 508 cartes officielles, boosters à prix dynamique, marché, échanges, decks 25+5 SP et PvP avec lien d'invitation, chat et mises.",
    canonical: "/card-warriors",
    type: "website",
  }),
};

export default function CardWarriorsPage() {
  const gameLd: WithContext<VideoGame> = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: CARD_WARRIORS_TITLE,
    description: CARD_WARRIORS_DESCRIPTION,
    url: `${SITE_URL}/card-warriors`,
    genre: ["Card Game", "Strategy"],
    gamePlatform: "Web Browser",
    inLanguage: "fr",
  };
  return (
    <PageShell width="wide" rhythm="tight">
      <JsonLd data={gameLd} />
      <Suspense fallback={null}>
        <CardWarriorsClient />
      </Suspense>
    </PageShell>
  );
}
