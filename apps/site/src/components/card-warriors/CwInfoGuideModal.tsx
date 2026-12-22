// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { symbolIconUrl } from "@/lib/card-warriors/catalog";
import type { AbilityType } from "@/lib/card-warriors/types";
import { CwAbilityPill } from "./CwAbilityPill";

interface CwInfoGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const SYMBOL_ENTRIES = [
  { id: "Blue", color: "border-sky-400/45 bg-sky-950/40 text-sky-200" },
  { id: "Purple", color: "border-purple-400/45 bg-purple-950/40 text-purple-200" },
  { id: "Green", color: "border-emerald-400/45 bg-emerald-950/40 text-emerald-200" },
  { id: "Yellow", color: "border-amber-400/45 bg-amber-950/40 text-amber-200" },
] as const;

const ABILITY_ENTRIES = [
  {
    key: "guard",
    ability: "Guard",
    accent: "border-sky-400/60 bg-sky-500/15 text-sky-200",
  },
  {
    key: "swift",
    ability: "Swift",
    accent: "border-amber-400/60 bg-amber-500/15 text-amber-200",
  },
  {
    key: "piercing",
    ability: "Piercing Strike",
    accent: "border-rose-400/60 bg-rose-500/15 text-rose-200",
  },
  {
    key: "regen",
    ability: "Natural Recovery",
    accent: "border-emerald-400/60 bg-emerald-500/15 text-emerald-200",
  },
  {
    key: "negate",
    ability: "Negate Damage",
    accent: "border-cyan-400/60 bg-cyan-500/15 text-cyan-200",
  },
  {
    key: "rush",
    ability: "Rush",
    accent: "border-orange-400/60 bg-orange-500/15 text-orange-200",
  },
  {
    key: "overpower",
    ability: "Overpower",
    accent: "border-fuchsia-400/60 bg-fuchsia-500/15 text-fuchsia-200",
  },
  {
    key: "surge",
    ability: "Surge",
    accent: "border-lime-400/60 bg-lime-500/15 text-lime-200",
  },
] as const satisfies readonly { key: string; ability: AbilityType; accent: string }[];

/**
 * Illustrated interactive glossary explaining the 4 Energy Symbols, SP Summon rules,
 * all 8 official special abilities, card types and booster drop rates.
 */
export function CwInfoGuideModal({ open, onClose }: CwInfoGuideModalProps) {
  const t = useTranslations("cardWarriors");
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="cw-panel-accent flex max-h-[88vh] w-full max-w-4xl flex-col gap-4 overflow-hidden p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-3">
          <div>
            <h3 className="cw-menu-btn-title text-xl uppercase text-amber-300">
              {t("guideModalTitle")}
            </h3>
            <p className="text-xs font-semibold text-slate-300">{t("guideModalSubtitle")}</p>
          </div>
          <button type="button" onClick={onClose} className="cw-btn-ghost px-3 py-1.5 text-xs">
            {t("close")}
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto pr-1">
          {/* 1. Colored Symbols & SP Summons */}
          <section className="space-y-2.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-amber-300">
              {t("guideSymbolsTitle")}
            </h4>
            <p className="text-xs text-slate-300">{t("guideSymbolsIntro")}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SYMBOL_ENTRIES.map((sym) => {
                const iconUrl = symbolIconUrl(sym.id);
                return (
                  <div
                    key={sym.id}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 ${sym.color}`}
                  >
                    {iconUrl && <img src={iconUrl} alt="" className="mt-0.5 h-7 w-7 shrink-0" />}
                    <div className="min-w-0">
                      <div className="text-xs font-black uppercase text-white">
                        {t(`symbol.${sym.id}`)}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-200">
                        {t(`guideSymbols.${sym.id}`)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. All 8 Special Abilities */}
          <section className="space-y-2.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-sky-300">
              {t("guideAbilitiesTitle")}
            </h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ABILITY_ENTRIES.map((ab) => (
                <div key={ab.key} className={`rounded-xl border p-3 ${ab.accent}`}>
                  <CwAbilityPill ability={ab.ability} size="md" />
                  <p className="mt-1 text-[11px] leading-snug text-slate-200">
                    {t(`guideAbilities.${ab.key}.desc`)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Card Types & Deck Rules */}
          <section className="space-y-2.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-emerald-300">
              {t("guideTypesTitle")}
            </h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(["Character", "Event", "Special"] as const).map((typeKey) => (
                <div
                  key={typeKey}
                  className="rounded-xl border border-white/15 bg-slate-900/80 p-3 text-xs"
                >
                  <div className="font-black uppercase text-amber-300">
                    {t(`cardType.${typeKey}`)}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-slate-300">
                    {t(`guideTypes.${typeKey}`)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
