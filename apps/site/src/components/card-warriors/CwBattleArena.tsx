// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import {
  CARD_BY_ID,
  rarityMeta,
  sleeveUrl,
  symbolIconUrl,
  symbolMeta,
} from "@/lib/card-warriors/catalog";
import { canSummonSpCard } from "@/lib/card-warriors/engine";
import { localizeCardForDisplay } from "@/lib/card-warriors/translate-fr";
import type {
  BattleAction,
  BattlePlayerState,
  BattleState,
  CwCard,
} from "@/lib/card-warriors/types";
import { CwCardVisual } from "./CwCardVisual";
import { CwSymbolPill } from "./CwSymbolPill";

interface CwBattleArenaProps {
  battle: BattleState;
  viewerIndex: 0 | 1;
  busy?: boolean;
  isTutorial?: boolean;
  turnDeadlineAt?: string | null;
  timeoutClaimable?: boolean;
  onClaimTimeout?: () => void;
  onAction: (action: BattleAction) => void;
  onExit?: () => void;
}

type DragPayload =
  | { kind: "hand"; handIndex: number; cardType: string }
  | { kind: "sp"; spIndex: number }
  | { kind: "attacker"; instanceId: string };

const SYMBOLS: readonly ("Blue" | "Purple" | "Green" | "Yellow")[] = [
  "Blue",
  "Purple",
  "Green",
  "Yellow",
];

function profileCardImageUrl(discordId: string | null | undefined): string | null {
  if (!discordId || !/^\d{15,22}$/.test(discordId)) return null;
  return `/api/public/profile/${discordId}/card.png`;
}

function BoardProfileCardPreview({
  player,
  isOpponent,
  onZoom,
}: {
  player: BattlePlayerState;
  isOpponent: boolean;
  onZoom: (info: { username: string; url: string }) => void;
}) {
  const t = useTranslations("cardWarriors");
  const [imgFailed, setImgFailed] = useState(false);
  const cardUrl = profileCardImageUrl(player.discordId);
  const hpPct = Math.max(0, Math.min(100, Math.round((player.hp / Math.max(1, player.maxHp)) * 100)));

  if (cardUrl && !imgFailed) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          cwAudio.playClick();
          onZoom({ username: player.username, url: cardUrl });
        }}
        className="cw-board-profile-card group text-left"
        aria-label={t("profileCardInspectLabel", { name: player.username })}
      >
        <img
          src={cardUrl}
          alt=""
          onError={() => setImgFailed(true)}
          className="cw-board-profile-img"
        />
        <div className="hidden flex-col justify-center sm:flex">
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 group-hover:text-amber-200">
            {t("profileCardChipLabel")}
          </span>
          <span className="mt-0.5 text-[10px] font-bold text-slate-300">
            {t("profileCardZoomHint")}
          </span>
        </div>
      </button>
    );
  }

  return (
    <div
      className={`cw-board-scouter-card ${isOpponent ? "cw-board-scouter-card-enemy" : ""}`}
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-amber-300/80 bg-slate-900 text-xs font-black text-amber-300 shadow">
        {player.avatar ? (
          <img src={player.avatar} alt="" className="h-full w-full object-cover" />
        ) : (
          player.username.slice(0, 2).toUpperCase()
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-black uppercase tracking-wide text-white">
            {player.username}
          </span>
          <span className="shrink-0 rounded bg-slate-950/80 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-300">
            {isOpponent ? t("scouterEnemyTag") : t("scouterPlayerTag")}
          </span>
        </div>
        <div className="mt-1 h-2 w-full overflow-hidden rounded-full border border-white/20 bg-slate-950/90">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isOpponent
                ? "bg-gradient-to-r from-rose-600 via-rose-400 to-amber-300"
                : "bg-gradient-to-r from-sky-500 via-cyan-400 to-lime-300"
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function CwBattleArena({
  battle,
  viewerIndex,
  busy = false,
  isTutorial = false,
  turnDeadlineAt = null,
  timeoutClaimable = false,
  onClaimTimeout,
  onAction,
  onExit,
}: CwBattleArenaProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const oppIndex: 0 | 1 = viewerIndex === 0 ? 1 : 0;
  const me = battle.players[viewerIndex];
  const opp = battle.players[oppIndex];
  const isMyTurn = battle.phase === "main" && battle.activePlayer === viewerIndex;

  const [selectedAttackerId, setSelectedAttackerId] = useState<string | null>(null);
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [overTarget, setOverTarget] = useState<string | null>(null);
  const [inspectedCard, setInspectedCard] = useState<CwCard | null>(null);
  const [zoomProfileCard, setZoomProfileCard] = useState<{ username: string; url: string } | null>(
    null,
  );
  const [showLog, setShowLog] = useState(false);
  const [muted, setMuted] = useState(cwAudio.muted);
  const [boardShake, setBoardShake] = useState(false);
  const [spFlash, setSpFlash] = useState(false);
  const [kiBeam, setKiBeam] = useState<{ id: number; dir: "up" | "down" } | null>(null);
  const [impactShock, setImpactShock] = useState<number | null>(null);
  const [deployedId, setDeployedId] = useState<string | null>(null);
  const [turnBanner, setTurnBanner] = useState<{ id: number; isMe: boolean; turn: number } | null>(
    null,
  );
  const [spBanner, setSpBanner] = useState<{ id: number; cardName: string } | null>(null);
  const [popup, setPopup] = useState<{ id: number; text: string; color: string } | null>(null);
  const [lungingId, setLungingId] = useState<string | null>(null);
  const [hitFlashId, setHitFlashId] = useState<string | null>(null);
  const [buffFlashId, setBuffFlashId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const lastSeqRef = useRef(0);

  // Live 60s PvP turn timer display
  useEffect(() => {
    if (!turnDeadlineAt || battle.phase !== "main") {
      setSecondsLeft(null);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((new Date(turnDeadlineAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [turnDeadlineAt, battle.phase]);

  // Trigger upgraded Dragon Ball VFX & Audio when new battle events arrive
  useEffect(() => {
    const fresh = battle.events.filter((e) => e.seq > lastSeqRef.current);
    if (fresh.length === 0) return;
    lastSeqRef.current = fresh[fresh.length - 1]!.seq;

    for (const ev of fresh) {
      if (ev.kind === "attack" || ev.kind === "direct_attack") {
        if (ev.kind === "direct_attack") cwAudio.playDirectAttack();
        else cwAudio.playAttack();
        setBoardShake(true);
        setKiBeam({ id: ev.seq, dir: ev.actor === viewerIndex ? "up" : "down" });
        setImpactShock(ev.seq);
        if (ev.sourceInstanceId) setLungingId(ev.sourceInstanceId);
        if (ev.targetInstanceId) setHitFlashId(ev.targetInstanceId);
        setTimeout(() => {
          setBoardShake(false);
          setLungingId(null);
          setHitFlashId(null);
          setKiBeam((cur) => (cur?.id === ev.seq ? null : cur));
          setImpactShock((cur) => (cur === ev.seq ? null : cur));
        }, 520);
      } else if (ev.kind === "damage" && ev.amount) {
        setPopup({ id: ev.seq, text: `-${ev.amount}`, color: "#fb7185" });
        if (ev.targetInstanceId) {
          setHitFlashId(ev.targetInstanceId);
          setTimeout(() => setHitFlashId(null), 420);
        }
      } else if ((ev.kind === "heal" || ev.kind === "buff") && ev.amount) {
        cwAudio.playHealBuff();
        setPopup({ id: ev.seq, text: `+${ev.amount}`, color: "#4ade80" });
        if (ev.targetInstanceId) {
          setBuffFlashId(ev.targetInstanceId);
          setTimeout(() => setBuffFlashId(null), 620);
        }
      } else if (ev.kind === "destroy") {
        cwAudio.playKo();
        setImpactShock(ev.seq);
        setTimeout(() => setImpactShock((cur) => (cur === ev.seq ? null : cur)), 520);
      } else if (ev.kind === "summon_sp") {
        cwAudio.playSpSummon();
        setSpFlash(true);
        if (ev.sourceInstanceId) setDeployedId(ev.sourceInstanceId);
        const spCard = ev.cardId ? CARD_BY_ID.get(ev.cardId) : null;
        if (spCard) {
          setSpBanner({ id: ev.seq, cardName: localizeCardForDisplay(spCard, locale).name });
        }
        setTimeout(() => {
          setSpFlash(false);
          setDeployedId(null);
          setSpBanner((cur) => (cur?.id === ev.seq ? null : cur));
        }, 1250);
      } else if (ev.kind === "bank_release") {
        cwAudio.playBankRelease();
        setSpFlash(true);
        setTimeout(() => setSpFlash(false), 720);
      } else if (ev.kind === "play_card" || ev.kind === "event_cast") {
        cwAudio.playCard();
        if (ev.sourceInstanceId) {
          setDeployedId(ev.sourceInstanceId);
          setTimeout(() => setDeployedId(null), 380);
        }
      } else if (ev.kind === "turn_start") {
        const isMe = ev.actor === viewerIndex;
        cwAudio.playTurnStart(isMe);
        setTurnBanner({ id: ev.seq, isMe, turn: battle.turn });
        setTimeout(() => {
          setTurnBanner((cur) => (cur?.id === ev.seq ? null : cur));
        }, 1150);
      } else if (ev.kind === "victory") {
        if (battle.winner === viewerIndex) cwAudio.playVictory();
        else cwAudio.playDefeat();
      }
    }
  }, [battle.events, battle.turn, battle.winner, locale, viewerIndex]);

  const oppHasGuard = useMemo(
    () => opp.field.some((u) => u.abilities.includes("Guard")),
    [opp.field],
  );

  // Interactive Tutorial Step Computation
  const tutorialStepKey = useMemo(() => {
    if (!isTutorial || battle.phase === "finished") return null;
    if (!isMyTurn) return "tutWaitOpp";
    const hasPlayableHand = me.hand.some((id) => {
      const c = CARD_BY_ID.get(id);
      return c && c.cost <= me.energy;
    });
    const hasReadyUnit = me.field.some((u) => u.canAttack && u.attacksRemaining > 0);
    const hasReadySp = me.spDeck.some((id) => {
      const c = CARD_BY_ID.get(id);
      return c && canSummonSpCard(me, c);
    });
    if (battle.turn === 1 && me.field.length === 0 && hasPlayableHand) return "tutStep1Deploy";
    if (hasReadyUnit) return oppHasGuard ? "tutStepGuard" : "tutStepAttack";
    if (hasReadySp) return "tutStepSp";
    if (!me.bankUsed && me.bankEnergy >= 2) return "tutStepBank";
    if (hasPlayableHand && me.field.length < 5) return "tutStepMoreCards";
    return "tutStepEndTurn";
  }, [isTutorial, battle.phase, battle.turn, isMyTurn, me, oppHasGuard]);

  const selectedHandCard =
    selectedHandIdx !== null ? (CARD_BY_ID.get(me.hand[selectedHandIdx] ?? -1) ?? null) : null;

  const localizedInspected = useMemo(
    () => (inspectedCard ? localizeCardForDisplay(inspectedCard, locale) : null),
    [inspectedCard, locale],
  );

  const handlePlayHand = (handIndex: number, targetInstanceId?: string) => {
    if (!isMyTurn || busy) return;
    setSelectedHandIdx(null);
    setSelectedAttackerId(null);
    setDragPayload(null);
    setOverTarget(null);
    onAction({ type: "play_hand", handIndex, targetInstanceId });
  };

  const handleUnitClick = (ownerIdx: 0 | 1, instanceId: string) => {
    const unit = battle.players[ownerIdx].field.find((u) => u.instanceId === instanceId);
    if (unit) {
      const card = CARD_BY_ID.get(unit.cardId);
      if (card) setInspectedCard(card);
    }

    if (!isMyTurn || busy) return;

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

  const handleAttackLeader = (forcedAttackerId?: string) => {
    const attackerId = forcedAttackerId ?? selectedAttackerId;
    if (!isMyTurn || busy || !attackerId || oppHasGuard) return;
    setSelectedAttackerId(null);
    setDragPayload(null);
    setOverTarget(null);
    onAction({ type: "attack_leader", attackerInstanceId: attackerId });
  };

  // Drop Handlers for Intuitive Drag & Drop
  const handleDropOnPlayerField = (e: React.DragEvent) => {
    e.preventDefault();
    setOverTarget(null);
    if (!isMyTurn || busy || !dragPayload) return;
    if (dragPayload.kind === "hand") {
      handlePlayHand(dragPayload.handIndex);
    } else if (dragPayload.kind === "sp") {
      setDragPayload(null);
      onAction({ type: "summon_sp", spIndex: dragPayload.spIndex });
    }
  };

  const handleDropOnEnemyUnit = (e: React.DragEvent, targetInstanceId: string) => {
    e.preventDefault();
    setOverTarget(null);
    if (!isMyTurn || busy || !dragPayload) return;
    if (dragPayload.kind === "attacker") {
      const attackerId = dragPayload.instanceId;
      setDragPayload(null);
      setSelectedAttackerId(null);
      onAction({
        type: "attack_unit",
        attackerInstanceId: attackerId,
        targetInstanceId,
      });
    } else if (dragPayload.kind === "hand" && dragPayload.cardType === "Event") {
      handlePlayHand(dragPayload.handIndex, targetInstanceId);
    }
  };

  const handleDropOnEnemyLeader = (e: React.DragEvent) => {
    e.preventDefault();
    setOverTarget(null);
    if (!isMyTurn || busy || !dragPayload) return;
    if (dragPayload.kind === "attacker" && !oppHasGuard) {
      handleAttackLeader(dragPayload.instanceId);
    } else if (dragPayload.kind === "hand" && dragPayload.cardType === "Event") {
      handlePlayHand(dragPayload.handIndex);
    }
  };

  const toggleMute = () => {
    cwAudio.muted = !cwAudio.muted;
    setMuted(cwAudio.muted);
  };

  const isDraggingDeployable = dragPayload?.kind === "hand" || dragPayload?.kind === "sp";
  const isDraggingAttacker = dragPayload?.kind === "attacker";
  const activeAttacker = isDraggingAttacker ? dragPayload.instanceId : selectedAttackerId;

  return (
    <div className="space-y-3">
      {/* Guided Tutorial Coach Banner (Level 1) */}
      {tutorialStepKey && (
        <div className="cw-tutorial-banner flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
          <div>
            <span className="cw-badge-lime px-2.5 py-0.5 text-[10px] uppercase">
              {t("tutorialBadge")}
            </span>
            <p className="mt-1 text-xs font-bold text-white sm:text-sm">
              {t(`tutorial.${tutorialStepKey}`)}
            </p>
          </div>
          <span className="text-[11px] font-bold text-lime-300">{t("dragDropHint")}</span>
        </div>
      )}

      {/* Main Split Crimson / Cobalt Tabletop Arena */}
      <div className={`cw-board p-3 sm:p-4 ${boardShake ? "cw-board-shake" : ""}`}>
        {spFlash && <div className="cw-sp-flash-overlay" />}
        {kiBeam && (
          <div
            key={`beam-${kiBeam.id}`}
            className={kiBeam.dir === "up" ? "cw-ki-beam-up" : "cw-ki-beam-down"}
          />
        )}
        {impactShock !== null && (
          <div key={`shock-${impactShock}`} className="cw-impact-shockwave" />
        )}
        {turnBanner && (
          <div key={`turn-${turnBanner.id}`} className="cw-turn-banner">
            <div className="cw-comic-title text-lg text-amber-200 sm:text-2xl">
              {turnBanner.isMe ? t("hudYourTurn") : t("hudOpponentTurn")}
            </div>
            <div className="text-[11px] font-black uppercase text-white/90">
              {t("hudTurn", { turn: turnBanner.turn })}
            </div>
          </div>
        )}
        {spBanner && (
          <div key={`spb-${spBanner.id}`} className="cw-sp-banner text-center">
            <div className="text-[10px] font-black uppercase tracking-widest text-amber-200">
              {t("spSummonVfxTitle")}
            </div>
            <div className="cw-comic-title text-xl text-white sm:text-2xl">{spBanner.cardName}</div>
          </div>
        )}
        {popup && (
          <div key={popup.id} className="cw-damage-popup" style={{ color: popup.color }}>
            {popup.text}
          </div>
        )}

        {/* TOP BAR — Opponent Profile Card, Zones, Direct Attack Drop Zone & Turn Timer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="cw-graveyard-slot flex h-10 w-8 flex-col items-center justify-center text-[10px] font-black text-lime-950 sm:h-12 sm:w-10">
              <span>{opp.graveyard.length}</span>
            </div>
            <div className="relative h-10 w-8 overflow-hidden rounded border border-amber-300/70 bg-slate-950 shadow sm:h-12 sm:w-9">
              <img src={sleeveUrl(opp.sleeve)} alt="" className="h-full w-full object-cover" />
              <span className="absolute bottom-0 right-0 rounded-tl bg-slate-950/90 px-1 text-[9px] font-black text-amber-300">
                {opp.deck.length}
              </span>
            </div>
            <div className="rounded-lg border border-amber-300/40 bg-slate-950/60 px-2 py-1 text-[10px] font-bold text-amber-200">
              {t("hudSpCount", { count: opp.spDeck.length })}
            </div>
            <div className="hidden rounded-lg border border-white/20 bg-slate-950/55 px-2 py-1 text-[10px] font-bold text-slate-200 sm:block">
              {t("hudHandCount", { count: opp.hand.length })}
            </div>
          </div>

          {/* Opponent Avatar + Official Member Profile Card + Click/Drop Direct Attack Leader Target */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAttackLeader()}
              onDragOver={(e) => {
                if (
                  isMyTurn &&
                  !oppHasGuard &&
                  (isDraggingAttacker || dragPayload?.kind === "hand")
                ) {
                  e.preventDefault();
                  setOverTarget("enemy-leader");
                }
              }}
              onDragLeave={() => setOverTarget(null)}
              onDrop={handleDropOnEnemyLeader}
              disabled={!activeAttacker && !isDraggingDeployable}
              className={`flex items-center gap-2 rounded-full border-2 px-2.5 py-1 transition sm:gap-2.5 sm:px-3 ${
                overTarget === "enemy-leader"
                  ? "cw-drop-zone-over"
                  : activeAttacker && !oppHasGuard && isMyTurn
                    ? "animate-pulse border-amber-300 bg-rose-700/90 shadow-lg shadow-amber-400/40"
                    : "border-white/30 bg-slate-950/65"
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-300 bg-slate-800 text-xs font-black text-white sm:h-10 sm:w-10">
                {opp.avatar ? (
                  <img src={opp.avatar} alt="" className="h-full w-full object-cover" />
                ) : (
                  opp.username.slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="text-left">
                <div className="max-w-[120px] truncate text-[11px] font-black uppercase tracking-wide text-white sm:max-w-[180px] sm:text-xs">
                  {opp.username}
                </div>
                <div className="cw-hp-hex cw-hp-hex-enemy mt-0.5 px-3 py-0.5 text-xs sm:px-4 sm:text-sm">
                  {opp.hp}
                </div>
              </div>
            </button>

            <BoardProfileCardPreview player={opp} isOpponent onZoom={setZoomProfileCard} />
          </div>

          {/* Turn + Countdown + Anti-Ragequit Timeout Claim */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="rounded-lg border border-amber-400/50 bg-slate-950/80 px-2 py-1 text-[11px] font-black text-amber-300 sm:px-2.5 sm:text-xs">
              {t("hudTurn", { turn: battle.turn })}
            </span>
            {secondsLeft !== null && (
              <span
                className={`rounded-lg px-2 py-1 text-[11px] font-black sm:text-xs ${
                  secondsLeft <= 15 ? "bg-rose-500 text-white" : "bg-slate-950/80 text-sky-300"
                }`}
              >
                {t("hudTimerSeconds", { seconds: secondsLeft })}
              </span>
            )}
            <span
              className={`rounded-lg px-2 py-1 text-[11px] font-black uppercase sm:px-2.5 sm:text-xs ${
                isMyTurn ? "bg-lime-400 text-slate-950" : "bg-rose-500 text-white"
              }`}
            >
              {isMyTurn ? t("hudYourTurn") : t("hudOpponentTurn")}
            </span>
            {timeoutClaimable && !isMyTurn && onClaimTimeout && (
              <button
                type="button"
                onClick={onClaimTimeout}
                className="cw-btn-rose px-2.5 py-1 text-[11px]"
              >
                {t("btnClaimTimeoutWin")}
              </button>
            )}
          </div>
        </div>

        {/* OPPONENT FIELD (5 Slots — Responsive on Mobile & Desktop) */}
        <div className="cw-field-grid grid min-h-[146px] grid-cols-5 place-items-center gap-2 rounded-xl border border-white/15 bg-black/15 p-2">
          {Array.from({ length: 5 }).map((_, slotIdx) => {
            const unit = opp.field[slotIdx];
            if (!unit) {
              return (
                <div
                  key={`opp-empty-${slotIdx}`}
                  className="cw-field-slot-empty aspect-[5/7] w-[84px] rounded-lg border border-dashed border-white/20 bg-white/[0.03] sm:w-[100px]"
                />
              );
            }
            const card = CARD_BY_ID.get(unit.cardId);
            if (!card) return null;
            const isValidTarget =
              Boolean(activeAttacker) &&
              isMyTurn &&
              (!oppHasGuard || unit.abilities.includes("Guard"));
            return (
              <div
                key={unit.instanceId}
                onDragOver={(e) => {
                  if (
                    isValidTarget ||
                    (isMyTurn && dragPayload?.kind === "hand" && dragPayload.cardType === "Event")
                  ) {
                    e.preventDefault();
                    setOverTarget(unit.instanceId);
                  }
                }}
                onDragLeave={() => setOverTarget(null)}
                onDrop={(e) => handleDropOnEnemyUnit(e, unit.instanceId)}
                className={`flex w-full justify-center ${
                  lungingId === unit.instanceId ? "cw-anim-lunge-down" : ""
                } ${deployedId === unit.instanceId ? "cw-anim-deploy" : ""} ${
                  hitFlashId === unit.instanceId ? "cw-anim-hit-flash" : ""
                } ${buffFlashId === unit.instanceId ? "cw-anim-buff-aura" : ""} ${
                  overTarget === unit.instanceId ? "scale-105 rounded-lg ring-2 ring-amber-300" : ""
                }`}
              >
                <CwCardVisual
                  card={card}
                  unit={unit}
                  size="sm"
                  guardTarget={isValidTarget}
                  onClick={() => handleUnitClick(oppIndex, unit.instanceId)}
                  onMouseEnter={() => setInspectedCard(card)}
                />
              </div>
            );
          })}
        </div>

        {/* CENTER ACTION BANNER + TOUCH-FRIENDLY QUICK ACTIONS + END TURN RING */}
        <div className="my-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-100">
            {activeAttacker && (
              <span className="rounded-lg bg-amber-400 px-3 py-1 text-slate-950">
                {oppHasGuard ? t("hudMustAttackGuard") : t("hudChooseAttackTarget")}
              </span>
            )}
            {selectedHandCard && (
              <span className="rounded-lg bg-sky-400 px-3 py-1 text-slate-950">
                {selectedHandCard.type === "Event"
                  ? t("hudCastEventPrompt", {
                      name: localizeCardForDisplay(selectedHandCard, locale).name,
                    })
                  : t("hudDeployPrompt", {
                      name: localizeCardForDisplay(selectedHandCard, locale).name,
                    })}
              </span>
            )}
            {!activeAttacker && !selectedHandCard && isMyTurn && (
              <span className="rounded-lg bg-slate-950/65 px-2.5 py-1 text-[11px] text-slate-200">
                {t("dragDropHint")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {activeAttacker && !oppHasGuard && isMyTurn && (
              <button
                type="button"
                onClick={() => handleAttackLeader()}
                disabled={busy}
                className="cw-btn-rose px-3 py-2 text-xs"
              >
                {t("hudDirectAttackBtn")}
              </button>
            )}
            {selectedHandIdx !== null && selectedHandCard && (
              <button
                type="button"
                onClick={() => handlePlayHand(selectedHandIdx)}
                disabled={!isMyTurn || busy || me.energy < selectedHandCard.cost}
                className="cw-btn-lime px-3.5 py-2 text-xs"
              >
                {t("hudPlaySelected")}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                cwAudio.playClick();
                setSelectedAttackerId(null);
                setSelectedHandIdx(null);
                onAction({ type: "end_turn" });
              }}
              disabled={!isMyTurn || busy}
              className={`cw-end-turn-btn text-xs ${
                isMyTurn &&
                !busy &&
                !me.field.some((u) => u.canAttack && u.attacksRemaining > 0) &&
                !me.hand.some((cid) => (CARD_BY_ID.get(cid)?.cost ?? 99) <= me.energy)
                  ? "cw-end-turn-btn-ready"
                  : ""
              }`}
            >
              {t("hudEndTurn")}
            </button>
          </div>
        </div>

        {/* PLAYER FIELD (5 Slots — Responsive Drop Deployment Zone + Tap/Drag Ready Units) */}
        <div
          onDragOver={(e) => {
            if (isMyTurn && isDraggingDeployable) {
              e.preventDefault();
              setOverTarget("player-field");
            }
          }}
          onDragLeave={() => setOverTarget(null)}
          onDrop={handleDropOnPlayerField}
          className={`cw-field-grid grid min-h-[146px] grid-cols-5 place-items-center gap-2 rounded-xl border border-white/15 bg-black/15 p-2 transition ${
            overTarget === "player-field"
              ? "cw-drop-zone-over"
              : isDraggingDeployable && isMyTurn
                ? "cw-drop-zone-active"
                : ""
          }`}
        >
          {Array.from({ length: 5 }).map((_, slotIdx) => {
            const unit = me.field[slotIdx];
            if (!unit) {
              return (
                <div
                  key={`me-empty-${slotIdx}`}
                  onClick={() => {
                    if (selectedHandIdx !== null && selectedHandCard) {
                      handlePlayHand(selectedHandIdx);
                    }
                  }}
                  className={`cw-field-slot-empty flex aspect-[5/7] w-[84px] items-center justify-center rounded-lg border border-dashed border-sky-200/30 bg-white/[0.04] text-center text-[10px] font-bold text-sky-100/60 sm:w-[100px] ${
                    selectedHandIdx !== null || isDraggingDeployable
                      ? "cw-drop-zone-active cursor-pointer"
                      : ""
                  }`}
                >
                  {isDraggingDeployable || selectedHandIdx !== null ? t("dropSlotLabel") : ""}
                </div>
              );
            }
            const card = CARD_BY_ID.get(unit.cardId);
            if (!card) return null;
            const readyToStrike = isMyTurn && unit.canAttack && unit.attacksRemaining > 0;
            return (
              <div
                key={unit.instanceId}
                draggable={readyToStrike && !busy}
                onDragStart={() => {
                  if (readyToStrike) {
                    setDragPayload({ kind: "attacker", instanceId: unit.instanceId });
                    setSelectedAttackerId(unit.instanceId);
                  }
                }}
                onDragEnd={() => {
                  setDragPayload(null);
                  setOverTarget(null);
                }}
                className={`flex w-full justify-center ${
                  lungingId === unit.instanceId ? "cw-anim-lunge-up" : ""
                } ${deployedId === unit.instanceId ? "cw-anim-deploy" : ""} ${
                  hitFlashId === unit.instanceId ? "cw-anim-hit-flash" : ""
                } ${buffFlashId === unit.instanceId ? "cw-anim-buff-aura" : ""}`}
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

        {/* BOTTOM HUD — Symbols + Energy Wheel + Energy Bank | Player Profile Card, HP & Hand | SP Deck + Deck + Graveyard */}
        <div className="mt-3 grid grid-cols-1 items-end gap-3 lg:grid-cols-[178px_minmax(0,1fr)_224px]">
          {/* Left: 4 Official Card Warriors Symbol Icons + Energy Bank + Golden Energy Wheel */}
          <div className="flex min-w-0 flex-row items-center justify-between gap-2 lg:flex-col lg:items-stretch">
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

            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="cw-energy-wheel shrink-0">
                <span className="text-xl font-black leading-none sm:text-2xl">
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
                className={`cw-bank-diamond flex h-12 w-14 flex-col items-center justify-center p-1 sm:h-14 sm:w-16 ${
                  isMyTurn && !busy && !me.bankUsed && me.bankEnergy > 0 ? "cw-bank-ready" : ""
                }`}
              >
                <span className="text-lg font-black leading-none sm:text-xl">{me.bankEnergy}</span>
                <span className="text-[9px] font-black uppercase">{t("hudBank")}</span>
              </button>
            </div>
          </div>

          {/* Center: Player HP + Official Profile Card + Swipeable/Draggable Hand */}
          <div className="flex min-w-0 flex-col items-center gap-2">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <div className="cw-hp-hex px-5 py-1 text-sm sm:px-6 sm:text-base">{me.hp}</div>
              <span className="text-xs font-black uppercase tracking-wide text-white">
                {me.username}
              </span>
              <BoardProfileCardPreview player={me} isOpponent={false} onZoom={setZoomProfileCard} />
            </div>

            <div className="flex w-full max-w-full items-end justify-start gap-2 overflow-x-auto px-2 pb-1 pt-3 sm:justify-center">
              {me.hand.map((cardId, idx) => {
                const card = CARD_BY_ID.get(cardId);
                if (!card) return null;
                const affordable = isMyTurn && me.energy >= card.cost;
                const isSelected = selectedHandIdx === idx;
                return (
                  <div
                    key={`hand-${idx}-${cardId}`}
                    draggable={affordable && !busy}
                    onDragStart={() => {
                      if (affordable) {
                        setDragPayload({ kind: "hand", handIndex: idx, cardType: card.type });
                        setInspectedCard(card);
                      }
                    }}
                    onDragEnd={() => {
                      setDragPayload(null);
                      setOverTarget(null);
                    }}
                    className="w-[96px] shrink-0"
                  >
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

          {/* Right: Draggable SP Deck Fan + Main Deck + Graveyard + Utility Buttons */}
          <div className="flex min-w-0 flex-col items-stretch gap-2 lg:items-end">
            <div className="flex w-full items-center justify-start gap-1 overflow-x-auto pb-0.5 lg:justify-end">
              {me.spDeck.map((spId, idx) => {
                const spCard = CARD_BY_ID.get(spId);
                if (!spCard) return null;
                const canSp = isMyTurn && !busy && canSummonSpCard(me, spCard);
                return (
                  <div
                    key={`sp-${idx}-${spId}`}
                    draggable={canSp}
                    onDragStart={() => {
                      if (canSp) {
                        setDragPayload({ kind: "sp", spIndex: idx });
                        setInspectedCard(spCard);
                      }
                    }}
                    onDragEnd={() => {
                      setDragPayload(null);
                      setOverTarget(null);
                    }}
                    className="shrink-0"
                  >
                    <CwCardVisual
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
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-col lg:items-end">
              <div className="flex items-center gap-2">
                <div className="relative h-12 w-9 overflow-hidden rounded border border-amber-300/70 bg-slate-950 shadow sm:h-14 sm:w-10">
                  <img src={sleeveUrl(me.sleeve)} alt="" className="h-full w-full object-cover" />
                  <span className="absolute bottom-0 right-0 rounded-tl bg-slate-950/90 px-1 text-[10px] font-black text-amber-300">
                    {me.deck.length}
                  </span>
                </div>
                <div className="cw-graveyard-slot flex h-12 w-9 flex-col items-center justify-center text-xs font-black text-lime-950 sm:h-14 sm:w-10">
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
                  : battle.winReason === "ragequit"
                    ? t("hudWinRagequit")
                    : battle.winReason === "timeout"
                      ? t("hudWinTimeout")
                      : battle.winReason === "forfeit"
                        ? t("hudWinForfeit")
                        : t("hudWinHpZero")}
              </p>
              {onExit && (
                <button
                  type="button"
                  onClick={onExit}
                  className="cw-btn-gold mt-5 px-6 py-2.5 text-sm"
                >
                  {t("hudReturnLobby")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* TRANSLATED OFFICIAL ORANGE/SLATE CARD DETAIL INSPECTOR WITH COLORED SYMBOL PILLS & BATTLE LOG */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {inspectedCard && localizedInspected && (
          <div className="cw-inspector-panel flex flex-col gap-3 p-3 sm:flex-row">
            <div className="flex justify-center sm:block">
              <CwCardVisual card={inspectedCard} size="sm" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="rounded-full bg-[#ff7b1c] px-3 py-1 text-center font-black text-slate-950">
                <div className="truncate text-sm">{localizedInspected.name}</div>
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
                {localizedInspected.abilities.map((ab) => (
                  <span key={ab} className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">
                    {ab}
                  </span>
                ))}
              </div>

              {/* SP Summon Colored Symbol Pills Guide */}
              {localizedInspected.spSummonPills.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200">
                  <span>{t("spSummonGuideLabel")}</span>
                  {localizedInspected.spSummonPills.map((pill, idx) => (
                    <CwSymbolPill key={`sp-pill-${idx}`} pill={pill} size="sm" />
                  ))}
                  <span className="text-amber-300">
                    {t("spSummonCostHint", { cost: inspectedCard.cost })}
                  </span>
                </div>
              )}

              <div className="mt-2 space-y-1.5 text-xs text-slate-200">
                {localizedInspected.effects.length > 0 ? (
                  localizedInspected.effects.map((eff, i) => (
                    <div
                      key={`${inspectedCard.id}-eff-${i}`}
                      className="space-y-1 rounded bg-white/5 p-2"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        {eff.trigger && (
                          <span className="rounded bg-orange-500/85 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                            {eff.trigger}
                          </span>
                        )}
                        {eff.symbolPills.map((pill, pIdx) => (
                          <CwSymbolPill key={`eff-pill-${i}-${pIdx}`} pill={pill} size="sm" />
                        ))}
                        {eff.requirements && (
                          <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                            {eff.requirements}
                          </span>
                        )}
                      </div>
                      <p className="leading-snug text-slate-100">{eff.description}</p>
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
              {battle.events.toReversed().map((ev) => (
                <div key={ev.seq} className="border-b border-white/5 pb-1">
                  {ev.summary}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Official DBFR Profile Card Zoom Modal */}
      {zoomProfileCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          onClick={() => setZoomProfileCard(null)}
        >
          <div
            className="cw-panel-accent max-w-2xl space-y-3 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="cw-comic-title text-lg text-amber-300">
                {t("profileCardModalTitle", { name: zoomProfileCard.username })}
              </h3>
              <button
                type="button"
                onClick={() => setZoomProfileCard(null)}
                className="cw-btn-ghost px-3 py-1 text-xs"
              >
                {t("close")}
              </button>
            </div>
            <img
              src={zoomProfileCard.url}
              alt=""
              className="w-full rounded-xl border border-amber-400/40 shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
