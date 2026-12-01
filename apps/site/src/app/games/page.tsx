// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { ShenronCanonEngineMount } from "@/components/games/ShenronCanonEngineMount";
import { ogMeta } from "@/lib/og";

export const metadata: Metadata = {
  title: "Jeu Canon Dragon Ball — Shenron Engine",
  description: "Mode histoire et combat canon Dragon Ball propulsé par @aphrody/shenron-engine.",
  ...ogMeta({
    title: "Jeu Canon Dragon Ball — DBFR",
    description: "Mode histoire et combat canon Dragon Ball.",
    canonical: "/games",
  }),
};

export default function GamesPage() {
  return (
    <PageShell rhythm="tight">
      <ShenronCanonEngineMount />
    </PageShell>
  );
}
