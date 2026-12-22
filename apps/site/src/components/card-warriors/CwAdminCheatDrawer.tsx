// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cardNumberInfo, cardThumbUrl, getAllCatalogCards } from "@/lib/card-warriors/catalog";
import { translateCardName } from "@/lib/card-warriors/translate-fr";
import type { AdminCheatCommand } from "@/lib/card-warriors/types";

interface CwAdminCheatDrawerProps {
  busy?: boolean;
  onCheat: (cheat: AdminCheatCommand) => void;
}

type CheatTab = "energy" | "cards" | "board";

/**
 * Admin-only in-match testing drawer (energy, bank, symbols, any card to hand/SP/field, HP, board).
 * Callers MUST render this component exclusively when the server confirmed `isAdmin === true`.
 */
export function CwAdminCheatDrawer({ busy = false, onCheat }: CwAdminCheatDrawerProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<CheatTab>("energy");
  const [query, setQuery] = useState("");

  const matches = useMemo(() => {
    const all = getAllCatalogCards().filter((c) => c.type !== "Support");
    const q = query.trim().toLowerCase();
    if (!q) {
      return all.filter((c) => c.isCustom || c.rarity >= 4).slice(0, 24);
    }
    return all
      .filter((c) => {
        const fr = translateCardName(c.name, locale).toLowerCase();
        const num = cardNumberInfo(c).label.toLowerCase();
        return (
          String(c.id).includes(q) ||
          num.includes(q) ||
          c.name.toLowerCase().includes(q) ||
          fr.includes(q) ||
          c.subName.toLowerCase().includes(q)
        );
      })
      .slice(0, 28);
  }, [query, locale]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg border-2 border-fuchsia-400 bg-fuchsia-950/90 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-fuchsia-200 shadow hover:bg-fuchsia-900"
      >
        {t("adminCheat.btnOpen")}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="cw-panel-accent flex max-h-[88vh] w-full max-w-2xl flex-col gap-3 border-fuchsia-400 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-fuchsia-400/35 pb-2.5">
              <div>
                <h3 className="cw-comic-title text-xl text-fuchsia-300">{t("adminCheat.title")}</h3>
                <p className="text-[11px] font-semibold text-slate-300">
                  {t("adminCheat.subtitle")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="cw-btn-ghost px-3 py-1 text-xs"
              >
                {t("close")}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["energy", "cards", "board"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`px-3 py-1.5 text-xs ${tab === k ? "cw-btn-gold" : "cw-btn-ghost"}`}
                >
                  {t(`adminCheat.tabs.${k}`)}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto pr-1 text-xs">
              {tab === "energy" && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black uppercase text-amber-300">
                      {t("adminCheat.energyLabel")}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "gain_energy", amount: 1 })}
                        className="cw-btn-gold px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.plusEnergy", { n: 1 })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "gain_energy", amount: 3 })}
                        className="cw-btn-gold px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.plusEnergy", { n: 3 })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "gain_energy", amount: 5 })}
                        className="cw-btn-gold px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.plusEnergy", { n: 5 })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "fill_energy" })}
                        className="cw-btn-sky px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.fillEnergy")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "set_max_energy", amount: 10 })}
                        className="cw-btn-ghost px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.maxEnergy", { n: 10 })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "set_max_energy", amount: 15 })}
                        className="cw-btn-ghost px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.maxEnergy", { n: 15 })}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black uppercase text-lime-300">
                      {t("adminCheat.bankLabel")}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "add_bank", amount: 3 })}
                        className="cw-btn-lime px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.plusBank", { n: 3 })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "add_bank", amount: 5 })}
                        className="cw-btn-lime px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.plusBank", { n: 5 })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "unlock_bank" })}
                        className="cw-btn-sky px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.unlockBank")}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black uppercase text-sky-300">
                      {t("adminCheat.symbolsLabel")}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(["Blue", "Purple", "Green", "Yellow"] as const).map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          disabled={busy}
                          onClick={() => onCheat({ type: "add_symbol", symbol: sym, amount: 2 })}
                          className="cw-btn-ghost px-3 py-1.5 text-xs"
                        >
                          {`+2 ${t(`symbol.${sym}`)}`}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "add_all_symbols", amount: 2 })}
                        className="cw-btn-gold px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.plusAllSymbols", { n: 2 })}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {tab === "cards" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 3, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "draw_cards", amount: n })}
                        className="cw-btn-sky px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.drawCards", { n })}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t("adminCheat.searchCardPlaceholder")}
                    className="w-full rounded-lg border border-white/20 bg-slate-950 px-3 py-2 text-xs text-white"
                  />

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {matches.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/90 p-2"
                      >
                        <img
                          src={cardThumbUrl(c.id)}
                          alt=""
                          className="h-12 w-9 shrink-0 rounded object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-black text-white">
                            {translateCardName(c.name, locale)}
                          </div>
                          <div className="text-[10px] font-bold text-slate-400">
                            {`${cardNumberInfo(c).label} · ${t(`rarity.${c.rarity}`)}`}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onCheat({ type: "add_card_hand", cardId: c.id })}
                              className="cw-btn-gold px-2 py-0.5 text-[10px]"
                            >
                              {t("adminCheat.btnToHand")}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onCheat({ type: "add_card_sp", cardId: c.id })}
                              className="cw-btn-sky px-2 py-0.5 text-[10px]"
                            >
                              {t("adminCheat.btnToSp")}
                            </button>
                            {c.type !== "Event" && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => onCheat({ type: "summon_card", cardId: c.id })}
                                className="cw-btn-lime px-2 py-0.5 text-[10px]"
                              >
                                {t("adminCheat.btnSummon")}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === "board" && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black uppercase text-emerald-300">
                      {t("adminCheat.selfHpLabel")}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "heal_self", amount: 5000 })}
                        className="cw-btn-lime px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.deltaHp", { sign: "+", hp: (5000).toLocaleString(locale) })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "heal_self", amount: 10000 })}
                        className="cw-btn-lime px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.deltaHp", { sign: "+", hp: (10000).toLocaleString(locale) })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "set_self_hp", amount: 30000 })}
                        className="cw-btn-sky px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.setHp", { hp: 30000 })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "damage_self", amount: 5000 })}
                        className="cw-btn-rose px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.deltaHp", { sign: "−", hp: (5000).toLocaleString(locale) })}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black uppercase text-rose-300">
                      {t("adminCheat.oppHpLabel")}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "damage_opp", amount: 5000 })}
                        className="cw-btn-rose px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.deltaHp", { sign: "−", hp: (5000).toLocaleString(locale) })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "damage_opp", amount: 10000 })}
                        className="cw-btn-rose px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.deltaHp", { sign: "−", hp: (10000).toLocaleString(locale) })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "set_opp_hp", amount: 500 })}
                        className="cw-btn-gold px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.setHp", { hp: 500 })}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "heal_opp", amount: 5000 })}
                        className="cw-btn-ghost px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.deltaHp", { sign: "+", hp: (5000).toLocaleString(locale) })}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black uppercase text-amber-300">
                      {t("adminCheat.boardLabel")}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "ready_all_units" })}
                        className="cw-btn-gold px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.readyAll")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "buff_all_allies", attack: 3000, hp: 3000 })}
                        className="cw-btn-lime px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.buffAll")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "shield_all_allies" })}
                        className="cw-btn-sky px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.shieldAll")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "clear_opp_field" })}
                        className="cw-btn-rose px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.clearOppField")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCheat({ type: "clear_pending_target" })}
                        className="cw-btn-ghost px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.clearTarget")}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                    <div className="text-[10px] font-black uppercase text-fuchsia-300">
                      {t("adminCheat.matchLabel")}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          onCheat({ type: "instant_win" });
                          setOpen(false);
                        }}
                        className="cw-btn-lime px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.instantWin")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          onCheat({ type: "instant_lose" });
                          setOpen(false);
                        }}
                        className="cw-btn-rose px-3 py-1.5 text-xs"
                      >
                        {t("adminCheat.instantLose")}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
