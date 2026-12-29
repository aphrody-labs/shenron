// SPDX-License-Identifier: Apache-2.0
"use client";

import { CheckCircle2, Coins, Lock, RotateCcw, Swords, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { RIVAL_PORTRAITS } from "@/lib/ryoki-arena/asset-manifest";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import { TOURNAMENT_ROUNDS } from "@/lib/ryoki-arena/catalog";
import type { TournamentRoundDef } from "@/lib/ryoki-arena/types";

interface TournamentModalProps {
  currentRound: 1 | 2 | 3 | 4;
  completedRounds: number[];
  tournamentWins: number;
  onLaunchRound: (roundDef: TournamentRoundDef) => void;
  onRestart: () => void;
  onBack: () => void;
}

export function TournamentModal({
  currentRound,
  completedRounds,
  tournamentWins,
  onLaunchRound,
  onRestart,
  onBack,
}: TournamentModalProps) {
  const t = useTranslations("ryokiArena");
  const activeDef =
    TOURNAMENT_ROUNDS.find((r) => r.round === currentRound) ?? TOURNAMENT_ROUNDS[0]!;
  const allDone = completedRounds.length >= TOURNAMENT_ROUNDS.length;

  return (
    <div className="ra-gold-frame rounded-xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-xl font-black uppercase sm:text-2xl">
            <Trophy className="h-6 w-6 text-amber-400" />
            {t("tourneyTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">{t("tourneySub")}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-amber-400/70 bg-amber-950/60 px-3 py-1 text-xs font-black text-amber-300">
            {t("tourneyCupsBadge", { count: tournamentWins })}
          </span>
          <button
            type="button"
            onClick={() => {
              dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
              onBack();
            }}
            className="ra-btn-pill ra-btn-silver px-4 py-1.5 text-xs"
          >
            {t("back")}
          </button>
        </div>
      </div>

      {/* 4-Round Bracket */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TOURNAMENT_ROUNDS.map((r) => {
          const isDone = completedRounds.includes(r.round);
          const isCurrent = !allDone && r.round === currentRound;
          const isLocked = !isDone && !isCurrent;
          return (
            <div
              key={r.round}
              className={`flex flex-col items-center rounded-xl border-2 p-3.5 text-center transition ${
                isDone
                  ? "border-emerald-400 bg-emerald-950/30"
                  : isCurrent
                    ? "border-amber-300 bg-amber-950/35 shadow-lg shadow-amber-900/40"
                    : "border-slate-700 bg-slate-950/80 opacity-65"
              }`}
            >
              <div className="mb-2 flex w-full items-center justify-between text-[10px] font-black uppercase">
                <span className="rounded bg-slate-900 px-2 py-0.5 text-amber-300">
                  {t("tourneyRoundBadge", { round: r.round })}
                </span>
                {isDone ? (
                  <span className="flex items-center gap-1 text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {t("tourneyDone")}
                  </span>
                ) : isCurrent ? (
                  <span className="text-amber-300">{t("tourneyNext")}</span>
                ) : (
                  <span className="flex items-center gap-1 text-slate-400">
                    <Lock className="h-3 w-3" /> {t("tourneyLocked")}
                  </span>
                )}
              </div>

              <img
                src={RIVAL_PORTRAITS[r.opponentId].face}
                alt={r.name}
                className="ra-pixel-canvas h-20 w-20 rounded-xl border-2 border-amber-300/70 object-cover"
              />
              <div className="mt-2 text-xs font-black uppercase text-sky-300">{r.stageLabel}</div>
              <div className="text-sm font-black text-white">{r.name}</div>
              <div className="text-[10px] text-slate-300">{r.title}</div>
              <div className="mt-2 flex items-center gap-1 text-xs font-black text-amber-300">
                <Coins className="h-3.5 w-3.5" />
                {`+${r.rewardZeni} ${t("zeni")}`}
              </div>
              <div className="text-[10px] font-bold text-purple-300">
                {t("passXpLabel", { xp: r.rewardPassXp })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-amber-400/60 bg-slate-950/90 p-4">
        <button
          type="button"
          onClick={() => {
            dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
            onRestart();
          }}
          className="ra-btn-pill ra-btn-silver flex items-center gap-1.5 px-4 py-2 text-xs"
        >
          <RotateCcw className="h-3.5 w-3.5" /> {t("tourneyRestartBtn")}
        </button>

        {!allDone ? (
          <button
            type="button"
            onClick={() => {
              dragonPixelAudio.playSfx("transform", { volume: 0.55 });
              onLaunchRound(activeDef);
            }}
            className="ra-btn-pill ra-btn-gold flex items-center gap-2 px-6 py-2.5 text-xs"
          >
            <Swords className="h-4 w-4" />
            {t("tourneyLaunchBtn", { stage: activeDef.stageLabel })}
          </button>
        ) : (
          <span className="ra-gold-text text-sm font-black uppercase">
            {t("tourneyChampionTitle")}
          </span>
        )}
      </div>
    </div>
  );
}
