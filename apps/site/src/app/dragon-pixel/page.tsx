// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { RyokiArenaClient } from "@/components/ryoki-arena/RyokiArenaClient";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dragon Pixel — Combat Pixel Platformer | Dragon Ball FR",
  description:
    "Jeu de combat 2D pixel art inspire de Dragon Ball FighterZ, Dragon Crystal et Warriors of the Universe : vol de ki, customisation, transformations, boutique Zeni, Boss Raid, 2J local et arbre de competences.",
};

export default async function DragonPixelPage() {
  const session = await getSessionUser().catch(() => null);
  const t = await getTranslations("ryokiArena");

  return (
    <PageShell rhythm="tight">
      {!session ? (
        <div className="mx-auto my-8 max-w-2xl rounded-2xl border-4 border-amber-400 bg-gradient-to-b from-purple-950 via-slate-900 to-slate-950 p-8 text-center text-white shadow-2xl">
          <p className="text-xs font-black uppercase tracking-widest text-amber-300">
            {t("gateBadge")}
          </p>
          <h1 className="mt-2 text-4xl font-black uppercase tracking-wider text-amber-300">
            {t("gateTitle")}
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm text-slate-200">
            {t("gateDesc")}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/signin?next=/dragon-pixel"
              className="rounded-full border-2 border-amber-300 bg-amber-400 px-6 py-2.5 text-sm font-black uppercase text-slate-950 transition hover:brightness-110"
            >
              {t("gateSignIn")}
            </Link>
            <Link
              href="/games"
              className="rounded-full border-2 border-slate-500 bg-slate-800 px-6 py-2.5 text-sm font-bold uppercase text-white transition hover:bg-slate-700"
            >
              {t("gateBack")}
            </Link>
          </div>
        </div>
      ) : (
        <RyokiArenaClient username={session.user?.username ?? "Guerrier"} />
      )}
    </PageShell>
  );
}
