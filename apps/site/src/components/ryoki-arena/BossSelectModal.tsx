// SPDX-License-Identifier: Apache-2.0
"use client";

import { Coins, Flame, Skull, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { RIVAL_PORTRAITS } from "@/lib/ryoki-arena/asset-manifest";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import { BOSS_RAIDS } from "@/lib/ryoki-arena/catalog";
import type { BossRaidDef } from "@/lib/ryoki-arena/types";

interface BossSelectModalProps {
  selectedBossId: string;
  onSelect: (boss: BossRaidDef) => void;
  onLaunch: (boss: BossRaidDef) => void;
  onBack: () => void;
}

const DIFF_COLORS: Record<BossRaidDef["difficulty"], string> = {
  Normal: "#22c55e",
  Difficile: "#38bdf8",
  Extreme: "#a855f7",
  Divin: "#f59e0b",
  Mythique: "#f43f5e",
};

export function BossSelectModal({
  selectedBossId,
  onSelect,
  onLaunch,
  onBack,
}: BossSelectModalProps) {
  const t = useTranslations("ryokiArena");
  const current = BOSS_RAIDS.find((b) => b.id === selectedBossId) ?? BOSS_RAIDS[0]!;

  return (
    <div className="ra-gold-frame rounded-xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-xl font-black uppercase sm:text-2xl">
            <Skull className="h-6 w-6 text-rose-400" />
            {t("bossSelectTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">{t("bossSelectSub")}</p>
        </div>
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {BOSS_RAIDS.map((boss) => {
          const active = boss.id === current.id;
          const color = DIFF_COLORS[boss.difficulty];
          return (
            <button
              key={boss.id}
              type="button"
              onClick={() => {
                dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
                onSelect(boss);
              }}
              className={`flex flex-col items-center rounded-xl border-2 p-3 text-center transition ${
                active
                  ? "border-amber-300 bg-rose-950/60 shadow-lg shadow-rose-900/40"
                  : "border-slate-700 bg-slate-950/85 hover:border-rose-400/70"
              }`}
            >
              <img
                src={RIVAL_PORTRAITS[boss.portraitKey].face}
                alt={boss.name}
                className="ra-pixel-canvas h-20 w-20 rounded-xl border-2 object-cover"
                style={{ borderColor: color }}
              />
              <span
                className="mt-2 rounded-full px-2 py-0.5 text-[10px] font-black uppercase text-slate-950"
                style={{ backgroundColor: color }}
              >
                {boss.difficulty}
              </span>
              <div className="mt-1.5 text-sm font-black uppercase text-white">{boss.name}</div>
              <div className="text-[10px] text-slate-300">{boss.title}</div>
              <div className="mt-2 flex items-center gap-1 text-xs font-black text-amber-300">
                <Coins className="h-3.5 w-3.5" />
                {`+${boss.rewardZeni} ${t("zeni")}`}
              </div>
              <div className="text-[10px] font-bold text-purple-300">
                {t("passXpLabel", { xp: boss.rewardPassXp })}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-rose-400/60 bg-slate-950/90 p-4">
        <div className="flex items-center gap-3">
          <img
            src={RIVAL_PORTRAITS[current.portraitKey].face}
            alt={current.name}
            className="ra-pixel-canvas h-16 w-16 rounded-lg border-2 border-amber-300 object-cover"
          />
          <div>
            <div className="flex items-center gap-2 text-base font-black uppercase text-amber-300">
              <span>{current.name}</span>
              <span className="rounded bg-rose-600 px-2 py-0.5 text-[10px] text-white">
                {t("bossPhase2Badge")}
              </span>
            </div>
            <div className="text-xs text-slate-200">{current.title}</div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] font-bold">
              <span className="text-rose-300">
                {`${t("bossDifficultyLabel")} : ${current.difficulty} (${t("hp")} ×${current.hpMultiplier})`}
              </span>
              <span className="flex items-center gap-1 text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                {`${t("bossRewardLabel")} : ${t("questsReward", { zeni: current.rewardZeni, xp: current.rewardPassXp })}`}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            dragonPixelAudio.playSfx("transform", { volume: 0.6 });
            onLaunch(current);
          }}
          className="ra-btn-pill ra-btn-gold flex items-center gap-2 px-6 py-2.5 text-xs"
        >
          <Flame className="h-4 w-4" />
          {t("bossLaunchBtn")}
        </button>
      </div>
    </div>
  );
}
