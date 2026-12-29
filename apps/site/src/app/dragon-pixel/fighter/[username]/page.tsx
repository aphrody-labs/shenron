// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getPublicFighterProfile } from "@/lib/ryoki-arena/db-v10";
import { BANNER_STYLE_OPTIONS, computeRankedTier } from "@/lib/ryoki-arena/systems-v10";

export const dynamic = "force-dynamic";

export default async function PublicFighterProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const decoded = decodeURIComponent(username);
  const fighter = await getPublicFighterProfile(decoded);
  if (!fighter) notFound();

  const t = await getTranslations("ryokiArena");
  const tier = computeRankedTier(fighter.v10.eloRating);
  const banner =
    BANNER_STYLE_OPTIONS.find((b) => b.id === fighter.appearance.bannerStyle) ??
    BANNER_STYLE_OPTIONS[0]!;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 text-slate-100">
      <div
        className="rounded-2xl border-2 p-6 shadow-2xl"
        style={{ background: banner.gradient, borderColor: banner.border }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-black uppercase tracking-widest text-amber-300">
              {t("v10PublicFighterLabel")}
            </div>
            <h1 className="mt-1 text-3xl font-black uppercase text-white">
              {fighter.clanTag ? `[${fighter.clanTag}] ${fighter.username}` : fighter.username}
            </h1>
            {fighter.equippedTitle && (
              <div className="mt-1 text-xs font-bold uppercase text-sky-200">
                {fighter.equippedTitle}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <span
              className="rounded-full border px-3 py-1 text-xs font-black uppercase"
              style={{ borderColor: tier.color, color: tier.color }}
            >
              {t("v10RankedBadge", { tier: tier.label, elo: fighter.v10.eloRating })}
            </span>
            <span className="rounded-full border border-amber-400/70 bg-amber-950/60 px-3 py-1 text-xs font-black uppercase text-amber-200">
              {t("v10LevelPrestigeBadge", {
                level: fighter.level,
                prestige: fighter.v10.prestigeLevel,
              })}
            </span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-white/15 bg-slate-950/75 p-3">
            <div className="text-[10px] font-bold uppercase text-slate-400">{t("v10StatPvp")}</div>
            <div className="mt-1 text-lg font-black text-emerald-300">
              {`${fighter.pvpWins} / ${fighter.pvpLosses}`}
            </div>
          </div>
          <div className="rounded-xl border border-white/15 bg-slate-950/75 p-3">
            <div className="text-[10px] font-bold uppercase text-slate-400">{t("v10StatBr")}</div>
            <div className="mt-1 text-lg font-black text-amber-300">
              {`${fighter.brKills} (${fighter.brBestStreak})`}
            </div>
          </div>
          <div className="rounded-xl border border-white/15 bg-slate-950/75 p-3">
            <div className="text-[10px] font-bold uppercase text-slate-400">{t("v10StatBossTourney")}</div>
            <div className="mt-1 text-lg font-black text-sky-300">
              {`${fighter.bossWins} / ${fighter.tournamentWins}`}
            </div>
          </div>
          <div className="rounded-xl border border-white/15 bg-slate-950/75 p-3">
            <div className="text-[10px] font-bold uppercase text-slate-400">{t("v10StatTowerCombo")}</div>
            <div className="mt-1 text-lg font-black text-purple-300">
              {`${fighter.v10.towerBestFloor} / ${fighter.bestCombo}`}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <Link
            href="/dragon-pixel"
            className="rounded-full border border-amber-300 bg-amber-400 px-5 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-300"
          >
            {t("v10BackToArena")}
          </Link>
        </div>
      </div>
    </main>
  );
}
