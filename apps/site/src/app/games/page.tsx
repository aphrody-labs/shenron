// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { DragonBallArenaGame } from "@/components/games/DragonBallArenaGame";
import { ogMeta } from "@/lib/og";

export const metadata: Metadata = {
  title: "Tenkaichi Budokai — Combat d'Arène Dragon Ball",
  description:
    "Joue au combat d'arène Dragon Ball directement dans ton navigateur : 6 guerriers, 3 arènes, Kamehameha, Final Flash et transformations Super Saiyan.",
  ...ogMeta({
    title: "Tenkaichi Budokai — Combat d'Arène — DBFR",
    description: "Jeu de combat d'arène Dragon Ball jouable en direct.",
    canonical: "/games",
  }),
};

export default function GamesPage() {
  return (
    <PageShell rhythm="tight">
      <DragonBallArenaGame />
    </PageShell>
  );
}
