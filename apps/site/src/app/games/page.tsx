// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { GamesHub } from "@/components/games/GamesHub";
import { dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";
import { getRatingSummaries } from "@/lib/ratings";
import { getLaunchConfig } from "@/lib/wiki-launch-config";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Jeux Dragon Ball",
  description:
    "Catalogue complet des jeux vidéo Dragon Ball, modules WebGPU/WASM, explorateurs natifs et mini-jeux jouables en ligne.",
  ...ogMeta({
    title: "Jeux Dragon Ball — DBFR",
    description:
      "Catalogue officiel des jeux Dragon Ball, lanceur WebGPU/WASM, explorateurs d'archives et mini-jeux.",
    canonical: "/games",
  }),
};

export default async function GamesPage() {
  const [access, gamesData] = await Promise.all([
    getLaunchConfig().catch(() => null),
    dbUniverse.games().catch(() => null),
  ]);
  const games = gamesData?.games ?? [];
  const ratings = games.length
    ? await getRatingSummaries(
        "game",
        games.map((game) => String(game.id)),
      ).catch(() => new Map<string, { average: number; count: number }>())
    : new Map<string, { average: number; count: number }>();

  return (
    <GamesHub access={access} initialGames={games} initialRatings={Object.fromEntries(ratings)} />
  );
}
