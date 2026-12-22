// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import {
  CARD_BY_ID,
  rarityMeta,
  sleeveUrl,
  symbolIconUrl,
  symbolMeta,
} from "@/lib/card-warriors/catalog";
import { canSummonSpCard } from "@/lib/card-warriors/engine";
import type { BattleAction, BattleState, CwCard } from "@/lib/card-warriors/types";
import { CwCardVisual } from "./CwCardVisual";

interface CwBattleArenaProps {
  battle: BattleState;
  viewerIndex: 0 | 1;
  busy?: boolean;
  onAction: (action: BattleAction) => void;
  onExit?: () => void;
}

const SYMBOLS: readonly ("Blue" | "Purple" | "Green" | "Yellow")[] = [
  "Blue",
  "Purple",
  "Green",
  "Yellow",
];

export function CwBattleArena({
  battle,
  viewerIndex,
  busy = false,
  onAction,
  onExit,
}: CwBattleArenaProps) {
  const t = useTranslations("cardWarriors");
  const oppIndex: 0 | 1 = viewerIndex === 0 ? 1 : 0;
  const me = battle.players[viewerIndex];
  const opp = battle.players[oppIndex];
  const isMyTurn = battle.phase === "main" && battle.activePlayer === viewerIndex;

  const [selectedAttackerId, setSelectedAttackerId] = useState<string | null>(null);
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);
  const [inspectedCard, setInspectedCard] = useState<CwCard | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [muted, setMuted] = useState(cwAudio.muted);
  const [boardShake, setBoardShake] = useState(false);
  const [spFlash, setSpFlash] = useState(false);
  const [popup, setPopup] = useState<{ id: number; text: string; color: string } | null>(null);
  const [lungingId, setLungingId] = useState<string | null>(null);
  const lastSeqRef = useRef(0);

  // Trigger Dragon Ball VFX & Audio when new battle events arrive
  useEffect(() => {
    const fresh = battle.events.filter((e) => e.seq > lastSeqRef.current);
    if (fresh.length === 0) return;
    lastSeqRef.current = fresh[fresh.length - 1]!.seq;

    for (const ev of fresh) {
      if (ev.kind === "attack" || ev.kind === "direct_attack") {
        cwAudio.playAttack();
        setBoardShake(true);
        if (ev.sourceInstanceId) setLungingId(ev.sourceInstanceId);
        setTimeout(() => {
          setBoardShake(false);
          setLungingId(null);
        }, 420);
      } else if (ev.kind === "damage" && ev.amount) {
        setPopup({ id: ev.seq, text: `-${ev.amount}`, color: "#fb7185" });
      } else if (ev.kind === "heal" && ev.amount) {
        setPopup({ id: ev.seq, text: `+${ev.amount}`, color: "#4ade80" });
      } else if (ev.kind === "summon_sp") {
        cwAudio.playSpSummon();
        setSpFlash(true);
        setTimeout(() => setSpFlash(false), 720);
      } else if (ev.kind === "bank_release") {
        cwAudio.playBankRelease();
        setSpFlash(true);
        setTimeout(() => setSpFlash(false), 720);
      } else if (ev.kind === "play_card" || ev.kind === "event_cast") {
        cwAudio.playCard();
      } else if (ev.kind === "victory") {
        if (battle.winner === viewerIndex) cwAudio.playVictory();
        else cwAudio.playDefeat();
      }
    }
  }, [battle.events, battle.winner, viewerIndex]);

  const oppHasGuard = useMemo(
    () => opp.field.some((u) => u.abilities.includes("Guard")),
    [opp.field],
  );

  const selectedHandCard =
    selectedHandIdx !== null ? (CARD_BY_ID.get(me.hand[selectedHandIdx] ?? -1) ?? null) : null;

  const handlePlayHand = (handIndex: number, targetInstanceId?: string) => {
    if (!isMyTurn || busy) return;
    setSelectedHandIdx(null);
    setSelectedAttackerId(null);
    onAction({ type: "play_hand", handIndex, targetInstanceId });
  };

  const handleUnitClick = (ownerIdx: 0 | 1, instanceId: string) => {
    const unit = battle.players[ownerIdx].field.find((u) => u.instanceId === instanceId);
    if (unit) {
      const card = CARD_BY_ID.get(unit.cardId);
      if (card) setInspectedCard(card);
    }

    if (!isMyTurn || busy) return;

    // If an Event card from hand is selected, cast it onto this unit
    if (selectedHandIdx !== null && selectedHandCard?.type === "Event") {
      handlePlayHand(selectedHandIdx, instanceId);
      return;
    }

    if (ownerIdx === viewerIndex) {
      if (unit && unit.canAttack && unit.attacksRemaining > 0) {
        setSelectedHandIdx(null);
        setSelectedAttackerId((prev) => (prev === instanceId ? null : instanceId));
      }
      return;
    }

    // Clicking an enemy unit while we have an attacker selected -> Attack!
    if (selectedAttackerId) {
      const attackerId = selectedAttackerId;
      setSelectedAttackerId(null);
      onAction({
        type: "attack_unit",
        attackerInstanceId: attackerId,
        targetInstanceId: instanceId,
      });
    }
  };

  const handleAttackLeader = () => {
    if (!isMyTurn || busy || !selectedAttackerId || oppHasGuard) return;
    const attackerId = selectedAttackerId;
    setSelectedAttackerId(null);
    onAction({ type: "attack_leader", attackerInstanceId: attackerId });
  };

  const toggleMute = () => {
    cwAudio.muted = !cwAudio.muted;
    setMuted(cwAudio.muted);
  };

  return (
    <div className="space-y-3">
      {/* Main Split Crimson / Cobalt Tabletop Arena */}
      <div className={`cw-board p-3 sm:p-4 ${boardShake ? "cw-board-shake" : ""}`}>
        {spFlash && <div className="cw-sp-flash-overlay" />}
        {popup && (
          <div key={popup.id} className="cw-damage-popup" style={{ color: popup.color }}>
            {popup.text}
          </div>
        )}

        {/* TOP BAR — Opponent Zones (Discard, Deck, SP Deck, Avatar + HP Hex, Hand Count) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <div className="flex items-center gap-2">
            <div className="cw-graveyard-slot flex h-12 w-10 flex-col items-center justify-center text-[10px] font-black text-lime-950">
              <span>{opp.graveyard.length}</span>
            </div>
            <div className="relative h-12 w-9 overflow-hidden rounded border border-amber-300/70 bg-slate-950 shadow">
              <img src={sleeveUrl(opp.sleeve)} alt="" className="h-full w-full object-cover" />
              <span className="absolute bottom-0 right-0 rounded-tl bg-slate-950/90 px-1 text-[9px] font-black text-amber-300">
                {opp.deck.length}
              </span>
            </div>
            <div className="rounded-lg border border-amber-300/40 bg-slate-950/60 px-2 py-1 text-[10px] font-bold text-amber-200">
              {t("hudSpCount", { count: opp.spDeck.length })}
            </div>
            <div className="rounded-lg border border-white/20 bg-slate-950/55 px-2 py-1 text-[10px] font-bold text-slate-200">
              {t("hudHandCount", { count: opp.hand.length })}
            </div>
          </div>

          {/* Opponent Avatar + Clickable Direct Attack Leader Target */}
          <button
            type="button"
            onClick={handleAttackLeader}
            disabled={!selectedAttackerId || oppHasGuard || !isMyTurn}
            className={`flex items-center gap-2.5 rounded-full border-2 px-3 py-1 transition ${
              selectedAttackerId && !oppHasGuard && isMyTurn
                ? "animate-pulse border-amber-300 bg-rose-700/90 shadow-lg shadow-amber-400/40"
                : "border-white/30 bg-slate-950/65"
            }`}
          >
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-amber-300 bg-slate-800 text-xs font-black text-white">
              {opp.avatar ? (
                <img src={opp.avatar} alt="" className="h-full w-full object-cover" />
              ) : (
                opp.username.slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="text-left">
              <div className="text-xs font-black uppercase tracking-wide text-white">
                {opp.username}
              </div>
              <div className="cw-hp-hex cw-hp-hex-enemy mt-0.5 px-4 py-0.5 text-sm">{opp.hp}</div>
            </div>
          </button>

          {/* Opponent Energy & Turn Indicator */}
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-amber-400/50 bg-slate-950/75 px-2.5 py-1 text-xs font-black text-amber-300">
              {t("hudTurn", { turn: battle.turn })}
            </span>
            <span
              className={`rounded-lg px-2.5 py-1 text-xs font-black uppercase ${
                isMyTurn ? "bg-lime-400 text-slate-950" : "bg-rose-500 text-white"
              }`}
            >
              {isMyTurn ? t("hudYourTurn") : t("hudOpponentTurn")}
            </span>
          </div>
        </div>

        {/* OPPONENT FIELD (5 Slots) */}
        <div className="grid min-h-[152px] grid-cols-5 place-items-center gap-2 rounded-xl border border-white/10 bg-black/15 p-2">
          {Array.from({ length: 5 }).map((_, slotIdx) => {
            const unit = opp.field[slotIdx];
            if (!unit) {
              return (
                <div
                  key={`opp-empty-${slotIdx}`}
                  className="aspect-[5/7] w-[88px] rounded-lg border border-dashed border-white/20 bg-white/[0.03] sm:w-[104px]"
                />
              );
            }
            const card = CARD_BY_ID.get(unit.cardId);
            if (!card) return null;
            const isGuardTarget =
              Boolean(selectedAttackerId) &&
              isMyTurn &&
              (!oppHasGuard || unit.abilities.includes("Guard"));
            return (
              <div
                key={unit.instanceId}
                className={lungingId === unit.instanceId ? "cw-anim-lunge-down" : ""}
              >
                <CwCardVisual
                  card={card}
                  unit={unit}
                  size="sm"
                  guardTarget={isGuardTarget}
                  onClick={() => handleUnitClick(oppIndex, unit.instanceId)}
                  onMouseEnter={() => setInspectedCard(card)}
                />
              </div>
            );
          })}
        </div>

        {/* CENTER ACTION BANNER + END TURN RING */}
        <div className="my-2 flex items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-100">
            {selectedAttackerId && (
              <span className="rounded-lg bg-amber-400 px-3 py-1 text-slate-950">
                {oppHasGuard ? t("hudMustAttackGuard") : t("hudChooseAttackTarget")}
              </span>
            )}
            {selectedHandCard && (
              <span className="rounded-lg bg-sky-400 px-3 py-1 text-slate-950">
                {selectedHandCard.type === "Event"
                  ? t("hudCastEventPrompt", { name: selectedHandCard.name })
                  : t("hudDeployPrompt", { name: selectedHandCard.name })}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {selectedHandIdx !== null && selectedHandCard && (
              <button
                type="button"
                onClick={() => handlePlayHand(selectedHandIdx)}
                disabled={!isMyTurn || busy || me.energy < selectedHandCard.cost}
                className="cw-btn-lime px-4 py-2 text-xs"
              >
                {t("hudPlaySelected")}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedAttackerId(null);
                setSelectedHandIdx(null);
                onAction({ type: "end_turn" });
              }}
              disabled={!isMyTurn || busy}
              className="cw-end-turn-btn text-xs"
            >
              {t("hudEndTurn")}
            </button>
          </div>
        </div>

        {/* PLAYER FIELD (5 Slots) */}
        <div className="grid min-h-[152px] grid-cols-5 place-items-center gap-2 rounded-xl border border-white/15 bg-black/15 p-2">
          {Array.from({ length: 5 }).map((_, slotIdx) => {
            const unit = me.field[slotIdx];
            if (!unit) {
              return (
                <div
                  key={`me-empty-${slotIdx}`}
                  className="aspect-[5/7] w-[88px] rounded-lg border border-dashed border-sky-200/25 bg-white/[0.04] sm:w-[104px]"
                />
              );
            }
            const card = CARD_BY_ID.get(unit.cardId);
            if (!card) return null;
            const readyToStrike = isMyTurn && unit.canAttack && unit.attacksRemaining > 0;
            return (
              <div
                key={unit.instanceId}
                className={lungingId === unit.instanceId ? "cw-anim-lunge-up" : ""}
              >
                <CwCardVisual
                  card={card}
                  unit={unit}
                  size="sm"
                  playable={readyToStrike}
                  selected={selectedAttackerId === unit.instanceId}
                  onClick={() => handleUnitClick(viewerIndex, unit.instanceId)}
                  onMouseEnter={() => setInspectedCard(card)}
                />
              </div>
            );
          })}
        </div>

        {/* BOTTOM HUD — Symbols + Energy Wheel + Energy Bank | Player HP & Hand | SP Deck + Deck + Graveyard */}
        <div className="mt-3 grid grid-cols-1 items-end gap-3 lg:grid-cols-[178px_minmax(0,1fr)_224px]">
          {/* Left: 4 Official Card Warriors Symbol Icons + Energy Bank + Golden Energy Wheel */}
          <div className="flex min-w-0 flex-col gap-2">
            <div className="grid grid-cols-2 gap-1.5">
              {SYMBOLS.map((symKey) => {
                const sm = symbolMeta(symKey);
                const iconSrc = symbolIconUrl(symKey);
                return (
                  <div
                    key={symKey}
                    className="flex items-center gap-1.5 rounded-md border border-white/25 bg-slate-950/75 px-2 py-1 text-xs font-black"
                  >
                    {iconSrc ? (
                      <img
                        src={iconSrc}
                        alt=""
                        className="h-5 w-5 shrink-0 rounded border border-white/40 object-contain"
                      />
                    ) : (
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded text-[11px] text-white"
                        style={{ backgroundColor: sm.bg }}
                      >
                        {sm.kanji}
                      </span>
                    )}
                    <span className="text-white">
                      {t("symbolCount", { count: me.symbols[symKey] })}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <div className="cw-energy-wheel shrink-0">
                <span className="text-2xl font-black leading-none">
                  {`${me.energy}/${me.maxEnergy}`}
                </span>
                <span className="mt-0.5 text-[9px] font-black uppercase tracking-wider">
                  {t("hudEnergy")}
                </span>
              </div>

              <button
                type="button"
                disabled={!isMyTurn || busy || me.bankUsed || me.bankEnergy <= 0}
                onClick={() => onAction({ type: "release_bank" })}
                className="cw-bank-diamond flex h-14 w-16 flex-col items-center justify-center p-1"
              >
                <span className="text-xl font-black leading-none">{me.bankEnergy}</span>
                <span className="text-[9px] font-black uppercase">{t("hudBank")}</span>
              </button>
            </div>
          </div>

          {/* Center: Player HP Bar + Fanned Hand */}
          <div className="flex min-w-0 flex-col items-center gap-2">
            <div className="flex items-center gap-3">
              <div className="cw-hp-hex px-6 py-1 text-base">{me.hp}</div>
              <span className="text-xs font-black uppercase tracking-wide text-white">
                {me.username}
              </span>
            </div>

            <div className="flex w-full max-w-full items-end justify-start gap-1.5 overflow-x-auto px-2 pb-1 pt-3 sm:justify-center">
              {me.hand.map((cardId, idx) => {
                const card = CARD_BY_ID.get(cardId);
                if (!card) return null;
                const affordable = isMyTurn && me.energy >= card.cost;
                const isSelected = selectedHandIdx === idx;
                return (
                  <div key={`hand-${idx}-${cardId}`} className="shrink-0">
                    <CwCardVisual
                      card={card}
                      size="sm"
                      playable={affordable}
                      selected={isSelected}
                      dimmed={!affordable}
                      onMouseEnter={() => setInspectedCard(card)}
                      onClick={() => {
                        setInspectedCard(card);
                        if (!isMyTurn || !affordable) return;
                        if (isSelected) {
                          handlePlayHand(idx);
                        } else {
                          setSelectedAttackerId(null);
                          setSelectedHandIdx(idx);
                        }
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: SP Deck Fan + Main Deck + Graveyard + Utility Buttons */}
          <div className="flex min-w-0 flex-col items-end gap-2">
            <div className="flex w-full items-center justify-end gap-1 overflow-x-auto pb-0.5">
              {me.spDeck.map((spId, idx) => {
                const spCard = CARD_BY_ID.get(spId);
                if (!spCard) return null;
                const canSp = isMyTurn && !busy && canSummonSpCard(me, spCard);
                return (
                  <CwCardVisual
                    key={`sp-${idx}-${spId}`}
                    card={spCard}
                    size="xs"
                    playable={canSp}
                    dimmed={!canSp}
                    badgeText={t("spBadge")}
                    onMouseEnter={() => setInspectedCard(spCard)}
                    onClick={() => {
                      setInspectedCard(spCard);
                      if (canSp) onAction({ type: "summon_sp", spIndex: idx });
                    }}
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative h-14 w-10 overflow-hidden rounded border border-amber-300/70 bg-slate-950 shadow">
                <img src={sleeveUrl(me.sleeve)} alt="" className="h-full w-full object-cover" />
                <span className="absolute bottom-0 right-0 rounded-tl bg-slate-950/90 px-1 text-[10px] font-black text-amber-300">
                  {me.deck.length}
                </span>
              </div>
              <div className="cw-graveyard-slot flex h-14 w-10 flex-col items-center justify-center text-xs font-black text-lime-950">
                <span>{me.graveyard.length}</span>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setShowLog((v) => !v)}
                className="cw-btn-ghost px-2.5 py-1 text-[11px]"
              >
                {t("hudLog")}
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="cw-btn-ghost px-2.5 py-1 text-[11px]"
              >
                {muted ? t("hudSoundOff") : t("hudSoundOn")}
              </button>
              {battle.phase === "main" && (
                <button
                  type="button"
                  onClick={() => onAction({ type: "forfeit" })}
                  className="cw-btn-rose px-2.5 py-1 text-[11px]"
                >
                  {t("hudForfeit")}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* VICTORY / DEFEAT OVERLAY */}
        {battle.phase === "finished" && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
            <div className="max-w-md rounded-2xl border-2 border-amber-400 bg-slate-900 p-6 text-center shadow-2xl">
              <div className="cw-comic-title text-4xl text-amber-300">
                {battle.winner === viewerIndex ? t("hudVictory") : t("hudDefeat")}
              </div>
              <p className="mt-2 text-sm text-slate-300">
                {battle.winReason === "deck_out"
                  ? t("hudWinDeckOut")
                  : battle.winReason === "forfeit"
                    ? t("hudWinForfeit")
                    : t("hudWinHpZero")}
              </p>
              {onExit && (
                <button
                  type="button"
                  onClick={onExit}
                  className="mt-5 rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-black uppercase text-slate-950 hover:bg-amber-300"
                >
                  {t("hudReturnLobby")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* OFFICIAL ORANGE/SLATE CARD DETAIL INSPECTOR & BATTLE LOG */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {inspectedCard && (
          <div className="cw-inspector-panel flex gap-3 p-3">
            <CwCardVisual card={inspectedCard} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="rounded-full bg-[#ff7b1c] px-3 py-1 text-center font-black text-slate-950">
                <div className="truncate text-sm">{inspectedCard.name}</div>
                {inspectedCard.subName && (
                  <div className="truncate text-[10px] font-bold opacity-85">
                    {inspectedCard.subName}
                  </div>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
                <span
                  className="rounded px-1.5 py-0.5 text-slate-950"
                  style={{ backgroundColor: rarityMeta(inspectedCard.rarity).color }}
                >
                  {t(`rarity.${inspectedCard.rarity}`)}
                </span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-amber-300">
                  {`${t("costShort")} ${inspectedCard.cost}`}
                </span>
                {inspectedCard.abilities.map((ab) => (
                  <span key={ab} className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">
                    {ab}
                  </span>
                ))}
              </div>
              <div className="mt-2 space-y-1 text-xs text-slate-200">
                {inspectedCard.effects.length > 0 ? (
                  inspectedCard.effects.map((eff, i) => (
                    <div key={i} className="rounded bg-white/5 p-1.5">
                      {eff.trigger && (
                        <span className="mr-1.5 rounded bg-orange-500/80 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                          {eff.trigger}
                        </span>
                      )}
                      {eff.requirements && (
                        <span className="mr-1.5 rounded bg-sky-500/30 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                          {eff.requirements}
                        </span>
                      )}
                      <span>{eff.description}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-400">{t("noSpecialEffect")}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {showLog && (
          <div className="max-h-48 overflow-y-auto rounded-xl border border-white/15 bg-slate-950/90 p-3">
            <div className="mb-2 text-xs font-black uppercase text-amber-300">
              {t("hudBattleLogTitle")}
            </div>
            <div className="space-y-1 text-xs text-slate-300">
              {[...battle.events].reverse().map((ev) => (
                <div key={ev.seq} className="border-b border-white/5 pb-1">
                  {ev.summary}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
