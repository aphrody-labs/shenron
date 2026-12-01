// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { PageHeader } from "@aphrody/shenron-ui/layout/PageHeader";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Jeux vidéo Dragon Ball",
  description: "Catalogue des jeux vidéo Dragon Ball.",
  ...ogMeta({
    title: "Jeux vidéo Dragon Ball — DBFR",
    description: "Catalogue des jeux vidéo Dragon Ball.",
    canonical: "/games",
  }),
};

export default async function GamesPage() {
  const gamesData = await dbUniverse.games().catch(() => null);
  const games = gamesData?.games ?? [];

  return (
    <PageShell rhythm="tight">
      <PageHeader title="Jeux vidéo Dragon Ball" subtitle={`${games.length} titres répertoriés`} />
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {games.map((game) => (
          <a
            key={game.id}
            href={`/wiki/games/${game.slug}`}
            className="card group p-3 transition hover:border-dbz-orange/60 [content-visibility:auto]"
          >
            <div className="truncate text-sm font-bold text-white group-hover:text-dbz-orange">
              {game.title}
            </div>
            {game.platforms && (
              <div className="mt-1 truncate text-xs text-white/60">{game.platforms}</div>
            )}
            {game.developer && (
              <div className="mt-0.5 truncate text-xs text-white/40">{game.developer}</div>
            )}
          </a>
        ))}
      </section>
    </PageShell>
  );
}
