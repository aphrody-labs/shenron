// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import { Award, CheckCircle2, Coins, Crown, Medal, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import type { RyokiProfile } from "@/lib/ryoki-arena/types";

interface AchievementsModalProps {
  profile: RyokiProfile;
  onClaimAchievement: (achievementId: string) => Promise<string>;
  onEquipTitle: (title: string) => Promise<void>;
  onClose: () => void;
}

export function AchievementsModal({
  profile,
  onClaimAchievement,
  onEquipTitle,
  onClose,
}: AchievementsModalProps) {
  const t = useTranslations("ryokiArena");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleClaim(id: string) {
    setBusyId(id);
    setFeedback(null);
    try {
      const msg = await onClaimAchievement(id);
      dragonPixelAudio.playSfx("level_up", { volume: 0.8 });
      setFeedback(msg);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusyId(null);
    }
  }

  async function handleEquipTitle(title: string) {
    setBusyId(`title_${title}`);
    setFeedback(null);
    try {
      await onEquipTitle(title);
      dragonPixelAudio.playSfx("ui_select", { volume: 0.55 });
      setFeedback(title ? t("achUnlockedTitle", { title }) : t("achRemoveTitle"));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="ra-gold-frame rounded-xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-xl font-black uppercase sm:text-2xl">
            <Medal className="h-6 w-6 text-amber-400" />
            {t("achTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">{t("achSub")}</p>
        </div>
        <div className="flex items-center gap-2">
          {profile.equippedTitle && (
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => handleEquipTitle("")}
              className="rounded-full border border-slate-600 bg-slate-900 px-3 py-1 text-[10px] font-bold text-slate-300 hover:border-rose-400"
            >
              {t("achRemoveTitle")}
            </button>
          )}
          <div className="flex items-center gap-1.5 rounded-full border-2 border-amber-400 bg-slate-950 px-3.5 py-1 text-xs font-black text-amber-300">
            <Coins className="h-4 w-4" />
            {`${profile.zeni} ${t("zeni")}`}
          </div>
        </div>
      </div>

      {/* Career Stats Row */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <CareerCard label={t("achStatPvp")} value={`${profile.pvpWins}`} color="#22c55e" />
        <CareerCard label={t("achStatBr")} value={`${profile.brKills}`} color="#a855f7" />
        <CareerCard label={t("achStatBoss")} value={`${profile.bossWins}`} color="#f43f5e" />
        <CareerCard label={t("achStatTourney")} value={`${profile.tournamentWins}`} color="#facc15" />
        <CareerCard label={t("achStatCombo")} value={`${profile.bestCombo}`} color="#fb923c" />
        <CareerCard label={t("achStatParry")} value={`${profile.totalParries}`} color="#38bdf8" />
      </div>

      {feedback && (
        <div className="mb-3 rounded border border-emerald-400/70 bg-emerald-950/60 px-3 py-2 text-center text-xs font-bold text-emerald-200">
          {feedback}
        </div>
      )}

      {/* 12 Achievements Grid */}
      <div className="grid max-h-[480px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
        {profile.achievements.map((ach) => {
          const pct = Math.min(100, Math.round((ach.progress / Math.max(1, ach.target)) * 100));
          const isEquipped = profile.equippedTitle === ach.rewardTitle;
          return (
            <div
              key={ach.id}
              className={`flex flex-col justify-between rounded-xl border-2 p-3.5 ${
                ach.claimed
                  ? "border-emerald-400/60 bg-emerald-950/20"
                  : ach.unlocked
                    ? "border-amber-300 bg-amber-950/35"
                    : "border-slate-700 bg-slate-900/90"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-black text-white">
                    {ach.claimed ? (
                      <Crown className="h-4 w-4 shrink-0 text-amber-300" />
                    ) : (
                      <Award className="h-4 w-4 shrink-0 text-sky-300" />
                    )}
                    <span>{ach.title}</span>
                  </div>
                  <span className="text-[11px] font-black text-sky-300">
                    {`${ach.progress}/${ach.target}`}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-300">{ach.desc}</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-emerald-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px] font-bold">
                  <span className="text-purple-300">
                    {t("achUnlockedTitle", { title: ach.rewardTitle })}
                  </span>
                  <span className="text-amber-300">{`+${ach.rewardZeni} ${t("zeni")}`}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-800 pt-2">
                {ach.claimed ? (
                  isEquipped ? (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-600/30 px-2.5 py-1 text-[10px] font-black uppercase text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> {t("achTitleEquipped")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => handleEquipTitle(ach.rewardTitle)}
                      className="rounded border border-sky-400/60 bg-sky-950/70 px-2.5 py-1 text-[10px] font-black uppercase text-sky-200 hover:bg-sky-900"
                    >
                      {t("achEquipTitle")}
                    </button>
                  )
                ) : ach.unlocked ? (
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => handleClaim(ach.id)}
                    className="ra-btn-pill ra-btn-gold flex items-center gap-1 px-3 py-1 text-[10px]"
                  >
                    <Sparkles className="h-3 w-3" />
                    {t("achClaimBtn", { zeni: ach.rewardZeni })}
                  </button>
                ) : (
                  <span className="text-[10px] font-bold uppercase text-slate-500">
                    {t("questsInProgress")}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={() => {
            dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
            onClose();
          }}
          className="ra-btn-pill ra-btn-silver px-5 py-2 text-xs"
        >
          {t("back")}
        </button>
      </div>
    </div>
  );
}

function CareerCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div
      className="rounded-lg border-2 bg-slate-950/85 px-3 py-2 text-center"
      style={{ borderColor: color }}
    >
      <div className="text-[10px] font-bold uppercase text-slate-400">{label}</div>
      <div className="text-base font-black" style={{ color }}>
        {value}
      </div>
    </div>
  );
}
