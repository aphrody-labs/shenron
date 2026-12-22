// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import { rarityMeta } from "@/lib/card-warriors/catalog";
import type { CwCard, PackDefinition } from "@/lib/card-warriors/types";
import { CwCardVisual } from "./CwCardVisual";

interface CwBoosterOpeningModalProps {
  pack: PackDefinition;
  pulls: { card: CwCard; isNew: boolean }[];
  onClose: () => void;
}

export function CwBoosterOpeningModal({ pack, pulls, onClose }: CwBoosterOpeningModalProps) {
  const t = useTranslations("cardWarriors");
  const [torn, setTorn] = useState(false);
  const [revealed, setRevealed] = useState<boolean[]>(() => pulls.map(() => false));

  const maxRarity = pulls.reduce((m, p) => Math.max(m, p.card.rarity), 1);
  const allRevealed = revealed.every(Boolean);

  const handleTear = () => {
    cwAudio.playPackTear();
    setTorn(true);
    if (maxRarity >= 4) {
      setTimeout(() => cwAudio.playLegendaryPull(), 260);
    }
  };

  const revealIndex = (idx: number) => {
    setRevealed((prev) => {
      if (prev[idx]) return prev;
      const next = [...prev];
      next[idx] = true;
      const card = pulls[idx]?.card;
      if (card && card.rarity >= 4) cwAudio.playLegendaryPull();
      else cwAudio.playCard();
      return next;
    });
  };

  const revealAll = () => {
    if (maxRarity >= 4) cwAudio.playLegendaryPull();
    else cwAudio.playSpSummon();
    setRevealed(pulls.map(() => true));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md">
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border-2 border-amber-400/70 bg-slate-900/95 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <h2 className="cw-comic-title text-2xl text-amber-300">{t("boosterOpenTitle")}</h2>
            <p className="text-xs text-slate-300">
              {t(`packs.${pack.id}.name`)} ({pack.cardsPerPack})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
          >
            {t("close")}
          </button>
        </div>

        {!torn ? (
          <div className="flex flex-col items-center justify-center py-10">
            <button
              type="button"
              onClick={handleTear}
              className="cw-foil-pack flex flex-col items-center justify-between p-5 text-center"
              style={{
                background: `linear-gradient(155deg, ${pack.accentColor} 0%, #1e293b 55%, #090d16 100%)`,
              }}
            >
              <span className="rounded-full bg-slate-950/80 px-3 py-1 text-[11px] font-black tracking-widest text-amber-300">
                {pack.code}
              </span>
              <div>
                <div className="cw-comic-title text-2xl text-white">
                  {t(`packs.${pack.id}.name`)}
                </div>
                <div className="mt-2 text-xs font-bold text-amber-200">
                  {t("boosterCardCount", { count: pack.cardsPerPack })}
                </div>
              </div>
              <span className="rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-black uppercase text-slate-950 shadow">
                {t("boosterClickToTear")}
              </span>
            </button>
          </div>
        ) : (
          <div className="py-5">
            {maxRarity >= 3 && (
              <div
                className="mb-4 rounded-xl border px-4 py-2 text-center text-sm font-black uppercase tracking-wide"
                style={{
                  borderColor: rarityMeta(maxRarity as 3 | 4).color,
                  color: rarityMeta(maxRarity as 3 | 4).color,
                  background: "rgba(15, 23, 42, 0.85)",
                }}
              >
                {maxRarity >= 4 ? t("boosterLegendaryAura") : t("boosterSuperRareAura")}
              </div>
            )}

            <div className="grid grid-cols-2 place-items-center gap-4 sm:grid-cols-4">
              {pulls.map((item, idx) => {
                const isOpen = revealed[idx];
                const rm = rarityMeta(item.card.rarity);
                return (
                  <div
                    key={`${item.card.id}-${idx}`}
                    className="flex flex-col items-center gap-1.5"
                  >
                    {isOpen ? (
                      <div className="cw-reveal-pop flex flex-col items-center">
                        <CwCardVisual
                          card={item.card}
                          size="md"
                          badgeText={item.isNew ? t("badgeNew") : null}
                        />
                        <span className="mt-1 max-w-[132px] truncate text-xs font-bold text-white">
                          {item.card.name}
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
                            item.card.rarity >= 3
                              ? `0 0 18px ${rm.glow}`
                              : "0 4px 12px rgba(0,0,0,0.5)",
                        }}
                      >
                        <span className="text-xl font-black text-amber-300">{idx + 1}</span>
                        <span className="mt-2 rounded bg-amber-400/90 px-2 py-0.5 text-[10px] font-black uppercase text-slate-950">
                          {t("boosterFlip")}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {!allRevealed && (
                <button
                  type="button"
                  onClick={revealAll}
                  className="rounded-xl bg-amber-400 px-5 py-2 text-sm font-black uppercase text-slate-950 shadow hover:bg-amber-300"
                >
                  {t("boosterRevealAll")}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/25 bg-white/10 px-5 py-2 text-sm font-bold text-white hover:bg-white/20"
              >
                {t("boosterAddToCollection")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
