// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { CardWarriorsClient } from "@/components/card-warriors/CardWarriorsClient";
import { ogMeta } from "@/lib/og";
import "./card-warriors.css";
import "./card-warriors-pvp.css";
import "./card-warriors-shop.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dragon Ball Card Warriors — Jeu de Cartes, Boosters, Marché & PvP",
  description:
    "Collectionne les 508 cartes officielles Dragon Ball Card Warriors, ouvre des boosters aux taux fidèles avec tes Zénis, construis ton deck 25+5 SP, échange sur le marché et affronte tes amis en PvP avec mises.",
  ...ogMeta({
    title: "Dragon Ball Card Warriors — DBFR",
    description:
      "Jeu de cartes Dragon Ball Card Warriors : 508 cartes officielles, boosters à prix dynamique, marché, échanges, decks 25+5 SP et PvP avec lien d'invitation, chat et mises.",
    canonical: "/card-warriors",
  }),
};

export default function CardWarriorsPage() {
  return (
    <PageShell width="wide" rhythm="tight">
      <Suspense fallback={null}>
        <CardWarriorsClient />
      </Suspense>
    </PageShell>
  );
}
