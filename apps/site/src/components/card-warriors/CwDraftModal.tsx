// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import { CARD_BY_ID, MAIN_DECK_SIZE, MAX_SP_DECK_SIZE } from "@/lib/card-warriors/catalog";
import { generateDraftChoices } from "@/lib/card-warriors/deck-extras";
import { localizeCardForDisplay } from "@/lib/card-warriors/translate-fr";
import { CwCardVisual } from "./CwCardVisual";

interface CwDraftModalProps {
  open: boolean;
  onClose: () => void;
  onLaunchDraft: (deck: { mainCards: number[]; spCards: number[] }) => void;
}

export function CwDraftModal({ open, onClose, onLaunchDraft }: CwDraftModalProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [seed, setSeed] = useState(() => Math.floor(Date.now() / 1000) % 100_000);
  const [mainPicks, setMainPicks] = useState<number[]>([]);
  const [spPicks, setSpPicks] = useState<number[]>([]);

  const isSpPhase = mainPicks.length >= MAIN_DECK_SIZE;
  const done = isSpPhase && spPicks.length >= MAX_SP_DECK_SIZE;
  const pickIndex = isSpPhase ? spPicks.length : mainPicks.length;

  const choices = useMemo(
    () => (done ? [] : generateDraftChoices(seed, pickIndex, isSpPhase)),
    [done, isSpPhase, pickIndex, seed],
  );

  if (!open) return null;

  const handlePick = (cardId: number) => {
    cwAudio.playCard();
    if (isSpPhase) setSpPicks((prev) => [...prev, cardId]);
    else setMainPicks((prev) => [...prev, cardId]);
  };

  const handleReset = () => {
    cwAudio.playClick();
    setSeed(Math.floor(Math.random() * 100_000));
    setMainPicks([]);
    setSpPicks([]);
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/88 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="cw-panel-accent cw-modal-pop flex max-h-[90dvh] w-full max-w-3xl flex-col gap-4 overflow-y-auto p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/35 pb-2.5">
          <div>
            <span className="cw-badge-lime px-2.5 py-0.5 text-[10px] uppercase">
              {t("draft.badge")}
            </span>
            <h2 className="cw-comic-title mt-1 text-2xl text-sky-300">{t("draft.title")}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="cw-btn-ghost px-3 py-1.5 text-xs"
            >
              {t("draft.resetBtn")}
            </button>
            <button type="button" onClick={onClose} className="cw-btn-ghost px-3 py-1.5 text-xs">
              {t("close")}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black text-amber-300">
          <span>
            {t("draft.progress", {
              main: mainPicks.length,
              mainMax: MAIN_DECK_SIZE,
              sp: spPicks.length,
              spMax: MAX_SP_DECK_SIZE,
            })}
          </span>
          <span className="text-sky-200">
            {done
              ? t("draft.readyHint")
              : isSpPhase
                ? t("draft.pickSpHint")
                : t("draft.pickMainHint")}
          </span>
        </div>

        {done ? (
          <div className="flex flex-col items-center gap-4 py-4">
            <button
              type="button"
              onClick={() => {
                onLaunchDraft({ mainCards: mainPicks, spCards: spPicks });
                onClose();
              }}
              className="cw-btn-lime px-6 py-3 text-sm"
            >
              {t("draft.launchBtn")}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {choices.map((cid) => {
              const card = CARD_BY_ID.get(cid);
              if (!card) return null;
              const loc = localizeCardForDisplay(card, locale);
              return (
                <button
                  key={`${pickIndex}-${cid}`}
                  type="button"
                  onClick={() => handlePick(cid)}
                  className="flex flex-col items-center gap-2 rounded-xl border-2 border-white/15 bg-slate-950/85 p-3 text-center transition hover:scale-[1.03] hover:border-amber-400"
                >
                  <CwCardVisual card={card} size="md" />
                  <div className="text-xs font-black text-amber-200">{loc.name}</div>
                  {loc.effects[0] && (
                    <p className="line-clamp-3 text-[10px] text-slate-300">
                      {loc.effects[0].description}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
