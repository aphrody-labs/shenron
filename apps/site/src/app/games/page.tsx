// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { ShenronGamesFramework } from "@/components/games/ShenronGamesFramework";
import { loadGamesFrameworkSnapshot } from "@/app/api/games/framework/route";
import { dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Shenron Games Framework — Jeux, Cartes SQL, Archives CDN & Codecs",
  description:
    "Framework unifié full Bun + Cloudflare Workers : catalogue Dragon Ball, banque d'archives R2 CDN, 4 486 cartes SQL, duel de cartes et inspecteur binaire zero-copy.",
  ...ogMeta({
    title: "Shenron Games Framework — DBFR",
    description:
      "Catalogue officiel des jeux Dragon Ball, banque d'archives CDN, cartes SQL et inspecteur de codecs natifs.",
    canonical: "/games",
  }),
};

export default async function GamesPage() {
  const [gamesData, frameworkSnapshot] = await Promise.all([
    dbUniverse.games().catch(() => null),
    loadGamesFrameworkSnapshot(),
  ]);
  const games = gamesData?.games ?? [];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <ShenronGamesFramework initialSnapshot={frameworkSnapshot} initialGames={games} />
    </main>
  );
}
