// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  analyzeCardTactics,
  cardNumberInfo,
  rarityMeta,
  symbolIconUrl,
} from "@/lib/card-warriors/catalog";
import { localizeCardForDisplay } from "@/lib/card-warriors/translate-fr";
import type { CwCard } from "@/lib/card-warriors/types";
import { CwAbilityPill } from "./CwAbilityPill";
import { CwCardVisual } from "./CwCardVisual";
import { CwSymbolPill } from "./CwSymbolPill";

interface CwCardQuickInspectProps {
  card: CwCard | null;
  ownedQty?: number;
  pinned?: boolean;
  onClose?: () => void;
}

/**
 * Floating hover / touch tactical card preview for Boosters, Collection & Deck Builder.
 * Shows full localized effects, colored SP/ability symbols, tactical Strength and Utility.
 */
export function CwCardQuickInspect({
  card,
  ownedQty,
  pinned = false,
  onClose,
}: CwCardQuickInspectProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();

  const localized = useMemo(
    () => (card ? localizeCardForDisplay(card, locale) : null),
    [card, locale],
  );
  const tactics = useMemo(() => (card ? analyzeCardTactics(card) : null), [card]);

  if (!card || !localized || !tactics) return null;

  const rMeta = rarityMeta(card.rarity);
  const iconUrl = symbolIconUrl(card.icon);

  return (
    <aside
      aria-live="polite"
      className={`fixed bottom-4 right-4 z-[70] w-[min(92vw,370px)] rounded-2xl border-2 border-amber-400/85 bg-slate-950/97 p-3.5 text-slate-100 shadow-[0_20px_60px_rgba(0,0,0,0.85)] backdrop-blur-md transition ${
        pinned ? "pointer-events-auto" : "pointer-events-none"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="shrink-0">
          <CwCardVisual card={card} size="sm" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h4 className="truncate text-sm font-black text-white">{localized.name}</h4>
              {card.subName && (
                <div className="truncate text-[11px] font-bold text-amber-300">{card.subName}</div>
              )}
            </div>
            {pinned && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="cw-btn-ghost shrink-0 px-2 py-0.5 text-[10px]"
              >
                {t("close")}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 text-[10px] font-black">
            <span
              className="rounded px-1.5 py-0.5 text-slate-950"
              style={{ backgroundColor: rMeta.color }}
            >
              {rMeta.stars}
            </span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-amber-300">
              {`${t("costShort")} ${card.cost}`}
            </span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200">
              {t("cardNumberChip", { num: cardNumberInfo(card).label, id: card.id })}
            </span>
            {card.attack !== null && card.hp !== null && (
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-sky-300">
                {`${card.attack} / ${card.hp}`}
              </span>
            )}
            {iconUrl && (
              <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 text-slate-200">
                <img src={iconUrl} alt="" className="h-3.5 w-3.5" />
                {t(`symbol.${card.icon}`)}
              </span>
            )}
            {typeof ownedQty === "number" && (
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                {t("ownedCopiesTag", { count: ownedQty })}
              </span>
            )}
          </div>

          {card.abilities.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {card.abilities.map((ab) => (
                <CwAbilityPill key={ab} ability={ab} size="sm" />
              ))}
            </div>
          )}
        </div>
      </div>

      {localized.spSummonPills.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200">
          <span>{t("spSummonGuideLabel")}</span>
          {localized.spSummonPills.map((pill, idx) => (
            <CwSymbolPill key={`qi-sp-${idx}`} pill={pill} size="sm" />
          ))}
          <span className="text-amber-300">{t("spSummonCostHint", { cost: card.cost })}</span>
        </div>
      )}

      {/* Effects */}
      <div className="mt-2 max-h-28 space-y-1 overflow-y-auto text-[11px]">
        {localized.effects.length > 0 ? (
          localized.effects.map((eff, i) => (
            <div
              key={`${card.id}-qi-eff-${i}`}
              className="rounded-lg border border-white/10 bg-white/5 px-2 py-1"
            >
              <div className="mb-0.5 flex flex-wrap items-center gap-1">
                {eff.trigger && (
                  <span className="rounded bg-orange-500/90 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                    {eff.trigger}
                  </span>
                )}
                {eff.symbolPills.map((pill, pIdx) => (
                  <CwSymbolPill key={`qi-pill-${i}-${pIdx}`} pill={pill} size="sm" />
                ))}
              </div>
              <p className="leading-snug text-slate-100">{eff.description}</p>
            </div>
          ))
        ) : (
          <p className="text-[11px] italic text-slate-400">{t("noSpecialEffect")}</p>
        )}
      </div>

      {/* Tactical Strength & Utility */}
      <div className="mt-2 space-y-1 rounded-xl border border-emerald-400/35 bg-emerald-950/35 p-2 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-black uppercase text-emerald-300">
            {t("tacticsStrengthLabel")}
          </span>
          <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
            {t("tacticsRatingBadge", { score: tactics.powerRating })}
          </span>
        </div>
        <p className="font-semibold leading-snug text-emerald-100">{t(tactics.strengthKey)}</p>
        <div className="text-[10px] font-black uppercase text-sky-300">
          {t("tacticsUtilityLabel")}
        </div>
        <p className="font-semibold leading-snug text-sky-100">{t(tactics.utilityKey)}</p>
      </div>
    </aside>
  );
}
