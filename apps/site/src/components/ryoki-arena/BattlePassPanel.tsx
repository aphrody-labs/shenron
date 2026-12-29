// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import { Award, CheckCircle2, Coins, Crown, Gift, Lock, Sparkles, Target } from "lucide-react";
import { useTranslations } from "next-intl";
import { RIVAL_PORTRAITS, UI_ASSETS } from "@/lib/ryoki-arena/asset-manifest";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import { BATTLE_PASS_TIERS } from "@/lib/ryoki-arena/catalog";
import type { RyokiProfile } from "@/lib/ryoki-arena/types";

interface BattlePassPanelProps {
  profile: RyokiProfile;
  onUpgradePremium: () => Promise<string>;
  onClaimTier: (tier: number, track: "free" | "premium") => Promise<string>;
  onClaimQuest: (questId: string) => Promise<string>;
  onClose: () => void;
}

export function BattlePassPanel({
  profile,
  onUpgradePremium,
  onClaimTier,
  onClaimQuest,
  onClose,
}: BattlePassPanelProps) {
  const t = useTranslations("ryokiArena");
  const bp = profile.battlePass;
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const currentTierXp = bp.xp % bp.xpPerTier;
  const pct =
    bp.tier >= bp.maxTier ? 100 : Math.min(100, Math.round((currentTierXp / bp.xpPerTier) * 100));

  async function handleUpgrade() {
    setBusyKey("upgrade");
    setFeedback(null);
    try {
      const msg = await onUpgradePremium();
      dragonPixelAudio.playSfx("level_up", { volume: 0.8 });
      setFeedback(msg);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleClaim(tier: number, track: "free" | "premium") {
    const key = `${track}_${tier}`;
    setBusyKey(key);
    setFeedback(null);
    try {
      const msg = await onClaimTier(tier, track);
      dragonPixelAudio.playSfx("buy", { volume: 0.75 });
      setFeedback(
        `${t("passTierBadge", { tier })} (${track === "free" ? t("passFree") : t("passPremium")}) : ${msg}`,
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleClaimQuest(questId: string, title: string) {
    setBusyKey(questId);
    setFeedback(null);
    try {
      const msg = await onClaimQuest(questId);
      dragonPixelAudio.playSfx("level_up", { volume: 0.8 });
      setFeedback(`${title} : ${msg}`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="ra-studio-shell rounded-3xl p-4 sm:p-6">
      <div className="ra-tex-slot-gold mb-4 flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex items-center gap-3">
          <img
            src={UI_ASSETS.bannerPassWarriors}
            alt={bp.seasonName}
            className="ra-pixel-canvas hidden h-14 w-auto rounded-lg object-contain sm:block"
          />
          <div>
            <div className="flex items-center gap-2">
              <img
                src={UI_ASSETS.iconCrown}
                alt=""
                className="ra-pixel-canvas h-5 w-6 object-contain"
              />
              <h2 className="ra-gold-text text-xl font-black uppercase sm:text-2xl">
                {bp.seasonName}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-200">{t("passDesc")}</p>
          </div>
        </div>
        <div className="ra-tex-slot-active flex items-center gap-2 px-3 py-1 text-sm font-black text-amber-300">
          <img
            src={UI_ASSETS.iconZeni}
            alt={t("zeni")}
            className="ra-pixel-canvas h-5 w-5 object-contain"
          />
          {`${profile.zeni} ${t("zeni")}`}
        </div>
      </div>

      {/* Daily Quests / Missions Section */}
      {profile.dailyQuests && profile.dailyQuests.length > 0 && (
        <div className="mb-5 rounded-xl border-2 border-sky-400/70 bg-slate-950/90 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-sm font-black uppercase text-sky-300">
                <Target className="h-4 w-4 text-amber-300" />
                {t("questsTitle")}
              </div>
              <p className="text-[11px] text-slate-300">{t("questsSubtitle")}</p>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            {profile.dailyQuests.map((q) => {
              const qPct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
              const canClaim = !q.claimed && q.progress >= q.target;
              return (
                <div
                  key={q.questId}
                  className={`flex flex-col justify-between rounded-lg border-2 p-3 ${
                    q.claimed
                      ? "border-emerald-500/40 bg-emerald-950/20"
                      : canClaim
                        ? "border-amber-300 bg-amber-950/35"
                        : "border-slate-700 bg-slate-900/90"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-white">{q.title}</span>
                      <span className="text-[11px] font-black text-sky-300">
                        {`${q.progress}/${q.target}`}
                      </span>
                    </div>
                    <div className="ra-bar-track mt-1.5 h-3">
                      <div
                        className="ra-bar-guard h-full transition-all"
                        style={{ width: `${qPct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 text-[10px] font-bold text-amber-300">
                      {t("questsReward", { zeni: q.rewardZeni, xp: q.rewardPassXp })}
                    </div>
                  </div>
                  <div className="mt-2.5">
                    {q.claimed ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-600/30 px-2.5 py-0.5 text-[10px] font-black uppercase text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> {t("questsClaimed")}
                      </span>
                    ) : canClaim ? (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => handleClaimQuest(q.questId, q.title)}
                        className="ra-btn-pill ra-btn-gold w-full py-1 text-[10px]"
                      >
                        {busyKey === q.questId ? "..." : t("questsClaim")}
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold uppercase text-slate-400">
                        {t("questsInProgress")}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Progress & Premium unlock banner */}
      <div className="mb-5 grid gap-3 lg:grid-cols-[1fr_auto]">
        <div className="rounded-xl border-2 border-amber-400/60 bg-slate-950/85 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black uppercase">
            <span className="text-amber-300">
              {t("passTierProgress", { tier: bp.tier, max: bp.maxTier })}
            </span>
            <span className="text-sky-300">
              {bp.tier >= bp.maxTier
                ? t("passComplete")
                : t("passXpToNext", {
                    xp: currentTierXp,
                    need: bp.xpPerTier,
                    next: bp.tier + 1,
                  })}
            </span>
          </div>
          <div className="mt-2 h-3.5 w-full overflow-hidden rounded-full border border-amber-400/50 bg-slate-900">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-300">
            <span>{t("passSourcePvp")}</span>
            <span>{t("passSourceBr")}</span>
            <span>{t("passSourceDaily")}</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border-2 border-purple-400 bg-gradient-to-b from-purple-950/90 to-slate-950 p-3.5">
          <div className="flex items-center gap-2 text-xs font-black uppercase text-purple-200">
            <Crown className="h-4 w-4 text-amber-300" />
            {t("passPremiumTitle")}
          </div>
          <p className="mt-1 max-w-xs text-[11px] text-purple-100/80">{t("passPremiumDesc")}</p>
          {bp.premiumUnlocked ? (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-600/30 px-3 py-1 text-xs font-black uppercase text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> {t("passActive")}
            </div>
          ) : (
            <button
              type="button"
              disabled={busyKey !== null || profile.zeni < bp.premiumPrice}
              onClick={handleUpgrade}
              className="ra-btn-pill ra-btn-gold mt-2 flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {t("passUnlockBtn", { price: bp.premiumPrice })}
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="mb-3 rounded border border-emerald-400/70 bg-emerald-950/60 px-3 py-2 text-center text-xs font-bold text-emerald-200">
          {feedback}
        </div>
      )}

      {/* 20 Tiers Grid */}
      <div className="grid max-h-[540px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-4">
        {BATTLE_PASS_TIERS.map((tDef) => {
          const reached = bp.tier >= tDef.tier;
          const freeClaimed = bp.claimedFree.includes(tDef.tier);
          const premClaimed = bp.claimedPremium.includes(tDef.tier);
          const portraitKey = tDef.premiumReward.portraitKey ?? tDef.freeReward.portraitKey;
          const portraitUrl =
            portraitKey && portraitKey in RIVAL_PORTRAITS
              ? RIVAL_PORTRAITS[portraitKey as keyof typeof RIVAL_PORTRAITS].icon
              : null;

          return (
            <div
              key={tDef.tier}
              className={`flex flex-col justify-between rounded-xl border-2 p-3 ${
                reached
                  ? "border-amber-400 bg-slate-900/95"
                  : "border-slate-700/80 bg-slate-950/75 opacity-85"
              }`}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="rounded bg-amber-400 px-2 py-0.5 text-[11px] font-black uppercase text-slate-950">
                  {t("passTierBadge", { tier: tDef.tier })}
                </span>
                {portraitUrl ? (
                  <img
                    src={portraitUrl}
                    alt={tDef.premiumReward.label}
                    className="ra-pixel-canvas h-8 w-8 rounded border border-amber-300/60 object-cover"
                  />
                ) : (
                  <span className="text-[10px] font-bold text-slate-400">
                    {t("passXpLabel", { xp: tDef.xpRequired })}
                  </span>
                )}
              </div>

              {/* Free Track */}
              <div className="rounded-lg border border-sky-400/40 bg-slate-950/80 p-2">
                <div className="flex items-center justify-between text-[10px] font-black uppercase text-sky-300">
                  <span className="flex items-center gap-1">
                    <Gift className="h-3 w-3" /> {t("passFree")}
                  </span>
                  {freeClaimed && <span className="text-emerald-400">{t("passDone")}</span>}
                </div>
                <div className="mt-1 text-xs font-bold text-white">{tDef.freeReward.label}</div>
                {reached && !freeClaimed && (
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => handleClaim(tDef.tier, "free")}
                    className="ra-btn-pill ra-btn-green mt-2 w-full py-1 text-[10px]"
                  >
                    {t("passClaim")}
                  </button>
                )}
              </div>

              {/* Premium Track */}
              <div className="mt-2 rounded-lg border border-purple-400/50 bg-purple-950/35 p-2">
                <div className="flex items-center justify-between text-[10px] font-black uppercase text-amber-300">
                  <span className="flex items-center gap-1">
                    <Crown className="h-3 w-3" /> {t("passPremium")}
                  </span>
                  {!bp.premiumUnlocked ? (
                    <Lock className="h-3 w-3 text-slate-400" />
                  ) : premClaimed ? (
                    <span className="text-emerald-400">{t("passDone")}</span>
                  ) : null}
                </div>
                <div className="mt-1 text-xs font-bold text-amber-100">
                  {tDef.premiumReward.label}
                </div>
                {reached && bp.premiumUnlocked && !premClaimed && (
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => handleClaim(tDef.tier, "premium")}
                    className="ra-btn-pill ra-btn-gold mt-2 w-full py-1 text-[10px]"
                  >
                    {t("passClaim")}
                  </button>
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
