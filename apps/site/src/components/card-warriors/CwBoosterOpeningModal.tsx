// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import { cardFullUrl, cardThumbUrl, rarityMeta } from "@/lib/card-warriors/catalog";
import { translateCardName } from "@/lib/card-warriors/translate-fr";
import type { CwCard, PackDefinition, PackSize } from "@/lib/card-warriors/types";
import { CwCardVisual } from "./CwCardVisual";

interface CwBoosterOpeningModalProps {
  pack: PackDefinition;
  packSize: PackSize;
  reopenPrice: number | null;
  currentZeni: number;
  pulls: { card: CwCard; isNew: boolean; foil?: boolean }[];
  reopening?: boolean;
  onReopen?: () => Promise<void>;
  onClose: () => void;
}

export function CwBoosterOpeningModal({
  pack,
  packSize,
  reopenPrice,
  currentZeni,
  pulls,
  reopening = false,
  onReopen,
  onClose,
}: CwBoosterOpeningModalProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [stage, setStage] = useState<"sealed" | "slashing" | "revealed">("sealed");
  const [fastMode, setFastMode] = useState(false);
  const [revealed, setRevealed] = useState<boolean[]>(() => pulls.map(() => false));

  // Sync reset when spam-opening a fresh booster inside the same modal
  const [lastPullSig, setLastPullSig] = useState(() => pulls.map((p) => p.card.id).join(","));
  const currentSig = pulls.map((p) => p.card.id).join(",");
  if (currentSig !== lastPullSig) {
    setLastPullSig(currentSig);
    if (fastMode) {
      setStage("revealed");
      setRevealed(pulls.map(() => true));
    } else {
      setStage("sealed");
      setRevealed(pulls.map(() => false));
    }
  }

  const maxRarity = pulls.reduce((m, p) => Math.max(m, p.card.rarity), 1);
  const allRevealed = revealed.every(Boolean);
  const [recycling, setRecycling] = useState(false);
  const [recycleNote, setRecycleNote] = useState<string | null>(null);
  const fakeoutUpgrade = maxRarity >= 4 && pulls.length >= 5;
  const newCount = pulls.filter((p) => p.isNew).length;
  const foilCount = pulls.filter((p) => p.foil).length;
  const dupCount = pulls.length - newCount;

  const handleRecycleSurplus = async () => {
    setRecycling(true);
    try {
      const r = await fetch("/api/card-warriors/forge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "recycle_surplus" }),
      });
      const d = (await r.json()) as { ok?: boolean; recycled?: number; shardsEarned?: number };
      if (d.ok) {
        cwAudio.playCard();
        setRecycleNote(
          t("boosterRecycledSummary", {
            cards: d.recycled ?? 0,
            shards: d.shardsEarned ?? 0,
          }),
        );
      }
    } finally {
      setRecycling(false);
    }
  };

  const handleTear = () => {
    cwAudio.playPackTear();
    setStage("slashing");
    setTimeout(() => {
      setStage("revealed");
      if (maxRarity >= 5) cwAudio.playSignatureR5();
      else if (maxRarity >= 4) cwAudio.playLegendaryPull();
      else if (maxRarity >= 3) cwAudio.playSpSummon();
      if (fastMode || pulls.length === 1) {
        setRevealed(pulls.map(() => true));
      }
    }, 520);
  };

  const revealIndex = (idx: number) => {
    setRevealed((prev) => {
      if (prev[idx]) return prev;
      const next = [...prev];
      next[idx] = true;
      const card = pulls[idx]?.card;
      if (card && card.rarity >= 5) cwAudio.playSignatureR5();
      else if (card && card.rarity >= 4) cwAudio.playLegendaryPull();
      else if (card && card.rarity >= 3) cwAudio.playSpSummon();
      else cwAudio.playCard();
      return next;
    });
  };

  const revealAll = () => {
    if (maxRarity >= 5) cwAudio.playSignatureR5();
    else if (maxRarity >= 4) cwAudio.playLegendaryPull();
    else cwAudio.playSpSummon();
    setRevealed(pulls.map(() => true));
  };

  const pillarColor =
    maxRarity >= 5
      ? "linear-gradient(180deg, rgba(255,78,205,0.95) 0%, rgba(250,204,21,0.85) 55%, rgba(56,189,248,0.4) 100%)"
      : maxRarity >= 4
        ? "linear-gradient(180deg, rgba(254,240,138,0.95) 0%, rgba(245,158,11,0.85) 60%, rgba(244,63,94,0.45) 100%)"
        : maxRarity >= 3
          ? "linear-gradient(180deg, rgba(125,211,252,0.95) 0%, rgba(56,189,248,0.75) 60%, rgba(168,85,247,0.45) 100%)"
          : "linear-gradient(180deg, rgba(251,146,60,0.85) 0%, rgba(59,130,246,0.5) 100%)";

  const auraGradient =
    maxRarity >= 5
      ? "radial-gradient(circle, rgba(255,78,205,0.42) 0%, rgba(250,204,21,0.28) 40%, rgba(9,13,24,0.96) 80%)"
      : maxRarity >= 4
        ? "radial-gradient(circle, rgba(250,204,21,0.38) 0%, rgba(244,63,94,0.22) 45%, rgba(9,13,24,0.96) 80%)"
        : maxRarity >= 3
          ? "radial-gradient(circle, rgba(56,189,248,0.32) 0%, rgba(168,85,247,0.2) 50%, rgba(9,13,24,0.96) 80%)"
          : "radial-gradient(circle, rgba(59,130,246,0.2) 0%, rgba(9,13,24,0.96) 75%)";

  const canSpamReopen = Boolean(
    onReopen && reopenPrice !== null && currentZeni >= reopenPrice && !reopening,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-2.5 sm:p-4">
      <div
        className="cw-modal-pop relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border-2 border-amber-400/80 p-3.5 shadow-2xl sm:p-6"
        style={{ background: auraGradient }}
      >
        {stage === "slashing" && (
          <>
            {fakeoutUpgrade && <div className="cw-fakeout-crack" aria-hidden="true" />}
            <div className="cw-gacha-pillar" style={{ background: pillarColor }} />
            <div className="cw-slash-beam" />
            <div className="cw-burst-ring" />
          </>
        )}

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
          <div>
            <h2 className="cw-comic-title text-2xl text-amber-300">{t("boosterOpenTitle")}</h2>
            <p className="text-xs font-bold text-slate-200">
              {`${t(`packs.${pack.id}.name`)} — ${t("boosterCardCount", { count: pulls.length })}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/80 px-2.5 py-1 text-[11px] font-bold text-slate-200">
              <input
                type="checkbox"
                checked={fastMode}
                onChange={(e) => setFastMode(e.target.checked)}
                className="accent-amber-400"
              />
              <span>{t("boosterFastSpamMode")}</span>
            </label>
            <button type="button" onClick={onClose} className="cw-btn-ghost px-3 py-1.5 text-xs">
              {t("close")}
            </button>
          </div>
        </div>

        {stage !== "revealed" ? (
          <div className="relative flex flex-col items-center justify-center py-10">
            <button
              type="button"
              disabled={stage === "slashing"}
              onClick={handleTear}
              className="cw-foil-pack cw-pack-charging flex flex-col items-center justify-between p-5 text-center"
              style={{
                background: `linear-gradient(155deg, ${pack.accentColor} 0%, #1e293b 52%, #090d16 100%)`,
                boxShadow:
                  maxRarity >= 5
                    ? "0 0 56px rgba(255, 78, 205, 0.9), 0 0 32px rgba(250, 204, 21, 0.7), 0 20px 44px rgba(0, 0, 0, 0.75)"
                    : maxRarity >= 4
                      ? "0 0 42px rgba(250, 204, 21, 0.8), 0 20px 44px rgba(0, 0, 0, 0.7)"
                      : maxRarity >= 3
                        ? "0 0 34px rgba(56, 189, 248, 0.7), 0 20px 44px rgba(0, 0, 0, 0.7)"
                        : "0 20px 44px rgba(0, 0, 0, 0.65)",
              }}
            >
              <div className="cw-pack-crimp-top" />
              <div className="cw-pack-crimp-bot" />

              <span className="relative z-10 rounded-full bg-slate-950/90 px-3 py-1 text-[11px] font-black tracking-widest text-amber-300">
                {pack.code}
              </span>

              {/* Illustrated 3-card fan using crisp artwork */}
              <div className="relative z-10 flex items-center justify-center">
                {pack.coverCardIds.map((cid, idx) => (
                  <img
                    key={cid}
                    src={idx === 1 ? cardFullUrl(cid) : cardThumbUrl(cid)}
                    alt=""
                    className={`h-24 w-16 rounded-md border border-black object-cover shadow-lg ${
                      idx === 0
                        ? "-mr-5 -rotate-12 opacity-85"
                        : idx === 2
                          ? "-ml-5 rotate-12 opacity-85"
                          : "z-10 scale-110 ring-2 ring-amber-300"
                    }`}
                  />
                ))}
              </div>

              <div className="relative z-10">
                <div className="cw-comic-title text-xl text-white">
                  {t(`packs.${pack.id}.name`)}
                </div>
                <div className="mt-1 text-xs font-black text-amber-200">
                  {t("boosterCardCount", { count: packSize })}
                </div>
              </div>

              <span className="cw-gacha-invoke-btn relative z-10 px-4 py-1.5 text-[11px]">
                {t("boosterClickToTear")}
              </span>
            </button>
          </div>
        ) : (
          <div className="py-5">
            {maxRarity >= 3 && (
              <div
                className="mb-4 rounded-xl border-2 px-4 py-2 text-center text-sm font-black uppercase tracking-wide shadow-lg"
                style={{
                  borderColor: rarityMeta(maxRarity as 3 | 4 | 5).color,
                  color: rarityMeta(maxRarity as 3 | 4 | 5).color,
                  background: "rgba(9, 13, 24, 0.92)",
                }}
              >
                {maxRarity >= 4 ? t("boosterLegendaryAura") : t("boosterSuperRareAura")}
              </div>
            )}

            <div
              className={`grid place-items-center gap-2.5 sm:gap-4 ${
                pulls.length === 1 ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-5"
              }`}
            >
              {pulls.map((item, idx) => {
                const isOpen = revealed[idx];
                const rm = rarityMeta(item.card.rarity);
                const localizedName = translateCardName(item.card.name, locale);
                return (
                  <div
                    key={`${item.card.id}-${idx}`}
                    className="flex flex-col items-center gap-1.5"
                  >
                    {isOpen ? (
                      <div
                        className={`${
                          item.card.rarity >= 3 ? "cw-reveal-pop-rare" : "cw-reveal-pop"
                        } flex flex-col items-center`}
                        style={{ animationDelay: `${Math.min(idx * 65, 520)}ms` }}
                      >
                        <CwCardVisual
                          card={item.card}
                          size={pulls.length === 1 ? "lg" : "md"}
                          highRes={pulls.length === 1}
                          foil={Boolean(item.foil)}
                          badgeText={item.foil ? t("badgeFoil") : item.isNew ? t("badgeNew") : null}
                        />
                        <span className="mt-1 max-w-[136px] truncate text-xs font-black text-white">
                          {localizedName}
                        </span>
                        <span className="text-[10px] font-black" style={{ color: rm.color }}>
                          {t(`rarity.${item.card.rarity}`)}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => revealIndex(idx)}
                        className="cw-card flex w-[132px] flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-amber-950 p-3 text-center transition hover:scale-105"
                        style={{
                          boxShadow:
                            item.card.rarity >= 4
                              ? `0 0 26px ${rm.glow}`
                              : item.card.rarity >= 3
                                ? `0 0 18px ${rm.glow}`
                                : "0 4px 12px rgba(0,0,0,0.5)",
                        }}
                      >
                        <span className="text-xl font-black text-amber-300">{idx + 1}</span>
                        <span className="cw-gacha-invoke-btn mt-2 px-2.5 py-0.5 text-[10px]">
                          {t("boosterFlip")}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Action Bar: Loot Summary + Recycle Surplus + Reveal All + Spam Open Again + Close */}
            {allRevealed && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2 text-xs font-bold">
                <span className="rounded bg-lime-500/20 px-2 py-0.5 text-lime-300">
                  {t("boosterSummaryNew", { count: newCount })}
                </span>
                <span className="rounded bg-fuchsia-500/20 px-2 py-0.5 text-fuchsia-300">
                  {t("boosterSummaryFoil", { count: foilCount })}
                </span>
                <span className="rounded bg-slate-700/70 px-2 py-0.5 text-slate-200">
                  {t("boosterSummaryDups", { count: dupCount })}
                </span>
                {dupCount > 0 && (
                  <button
                    type="button"
                    disabled={recycling}
                    onClick={() => void handleRecycleSurplus()}
                    className="cw-btn-ghost px-2.5 py-1 text-[10px]"
                  >
                    {recycling ? t("loading") : t("boosterRecycleDupsBtn")}
                  </button>
                )}
                {recycleNote && <span className="text-amber-300">{recycleNote}</span>}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 border-t border-white/15 pt-4">
              {!allRevealed && (
                <button
                  type="button"
                  onClick={revealAll}
                  className="cw-btn-sky px-5 py-2.5 text-xs"
                >
                  {t("boosterRevealAll")}
                </button>
              )}

              {onReopen && reopenPrice !== null && (
                <button
                  type="button"
                  disabled={!canSpamReopen}
                  onClick={() => {
                    void onReopen();
                  }}
                  className="cw-gacha-invoke-btn px-5 py-2.5 text-xs"
                >
                  {reopening
                    ? t("loading")
                    : t("boosterOpenAgain", {
                        count: packSize,
                        price: reopenPrice.toLocaleString(locale),
                      })}
                </button>
              )}

              <button type="button" onClick={onClose} className="cw-btn-ghost px-5 py-2.5 text-xs">
                {t("boosterAddToCollection")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
