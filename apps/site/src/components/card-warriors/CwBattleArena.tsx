// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import {
  analyzeCardTactics,
  CARD_BY_ID,
  getOfficialProfileCardUrl,
  rarityMeta,
  sleeveUrl,
  symbolIconUrl,
  symbolMeta,
} from "@/lib/card-warriors/catalog";
import { canSummonSpCard, LEADER_TARGET_ID } from "@/lib/card-warriors/engine";
import {
  ARENA_HAZARDS,
  BATTLE_EMOTES,
  localizeBattleEventSummary,
  localizePendingTargetSummary,
  type BattleEmoteId,
} from "@/lib/card-warriors/battle-log-i18n";
import { computeFactionSynergies } from "@/lib/card-warriors/deck-extras";
import { localizeCardForDisplay } from "@/lib/card-warriors/translate-fr";
import type {
  AdminCheatCommand,
  ArenaBiomeId,
  BattleAction,
  BattlePlayerState,
  BattleState,
  BattleVfxKind,
  CwCard,
} from "@/lib/card-warriors/types";
import { CwAbilityPill } from "./CwAbilityPill";
import { CwAdminCheatDrawer } from "./CwAdminCheatDrawer";
import { CwArenaSettingsModal } from "./CwArenaSettingsModal";
import { CwCardVisual } from "./CwCardVisual";
import { CwSymbolPill } from "./CwSymbolPill";

interface CwBattleArenaProps {
  battle: BattleState;
  viewerIndex: 0 | 1;
  busy?: boolean;
  readOnly?: boolean;
  isAdmin?: boolean;
  isPvp?: boolean;
  isTutorial?: boolean;
  /** Daily 1-turn lethal puzzle mode. */
  isPuzzle?: boolean;
  puzzleTitle?: string;
  puzzleObjective?: string;
  onRetryPuzzle?: () => void;
  /** Active quick-reaction emote bubble displayed above a seat in PvP. */
  emoteBubble?: { id: string; seat: 0 | 1; emote: BattleEmoteId } | null;
  onSendEmote?: (emote: BattleEmoteId) => void;
  /** Dynamic board theme matched to the player's current map biome. */
  arenaTheme?: ArenaBiomeId;
  /** Shows contextual beginner hints (early campaign levels) even outside the tutorial. */
  coachHints?: boolean;
  /** Persisted card IDs this player has already encountered on the field. */
  seenCardIds?: number[];
  /** Called with newly encountered card IDs so they are saved in PostgreSQL. */
  onCardsSeen?: (cardIds: number[]) => void;
  turnDeadlineAt?: string | null;
  serverNow?: string | null;
  turnSeconds?: number;
  afkStrikes?: [number, number];
  afkStrikesToForfeit?: number;
  disconnected?: [boolean, boolean];
  disconnectSeconds?: number;
  timeoutClaimable?: boolean;
  onClaimTimeout?: () => void;
  onAdminCheat?: (cheat: AdminCheatCommand) => void;
  onAction: (action: BattleAction) => void;
  onRematch?: () => void;
  onNextLevel?: () => void;
  nextLevelLabel?: string;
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

function mapFieldToFiveSlots(
  field: BattlePlayerState["field"],
): (BattlePlayerState["field"][number] | null)[] {
  const slots: (BattlePlayerState["field"][number] | null)[] = [null, null, null, null, null];
  const unplaced: BattlePlayerState["field"] = [];
  for (const unit of field) {
    const idx = unit.slotIndex;
    if (typeof idx === "number" && idx >= 0 && idx < 5 && slots[idx] === null) {
      slots[idx] = unit;
    } else {
      unplaced.push(unit);
    }
  }
  for (const unit of unplaced) {
    const free = slots.findIndex((s) => s === null);
    if (free !== -1) slots[free] = unit;
  }
  return slots;
}

function BoardProfileCardPreview({
  player,
  isOpponent,
  hasGuard = false,
  attackable = false,
  healable = false,
  dragOver = false,
  onTargetClick,
  onDragOver,
  onDragLeave,
  onDrop,
  onZoom,
}: {
  player: BattlePlayerState;
  isOpponent: boolean;
  hasGuard?: boolean;
  attackable?: boolean;
  healable?: boolean;
  dragOver?: boolean;
  onTargetClick?: () => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: () => void;
  onDrop?: (e: React.DragEvent) => void;
  onZoom: (info: { username: string; url: string }) => void;
}) {
  const t = useTranslations("cardWarriors");
  const [imgFailed, setImgFailed] = useState(false);
  const cardUrl = useMemo(
    () => getOfficialProfileCardUrl(player.discordId, player.userId),
    [player.discordId, player.userId],
  );
  const hpPct = Math.max(
    0,
    Math.min(100, Math.round((player.hp / Math.max(1, player.maxHp)) * 100)),
  );
  const isInteractiveTarget = attackable || healable;

  return (
    <div
      role={isInteractiveTarget ? "button" : undefined}
      tabIndex={isInteractiveTarget ? 0 : undefined}
      onClick={isInteractiveTarget ? onTargetClick : undefined}
      onKeyDown={
        isInteractiveTarget
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onTargetClick?.();
              }
            }
          : undefined
      }
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`cw-leader-target-card ${
        isOpponent ? "cw-leader-target-enemy" : "cw-leader-target-ally"
      } ${attackable ? "cw-leader-target-attackable cursor-pointer" : ""} ${
        healable ? "cw-leader-target-healable cursor-pointer" : ""
      } ${dragOver ? "cw-drop-zone-over" : ""}`}
    >
      {/* Top: Uncropped Custom Profile Card (player) OR AI Avatar/Image + Name */}
      {cardUrl && !imgFailed ? (
        <button
          type="button"
          onClick={(e) => {
            if (isInteractiveTarget) return;
            e.stopPropagation();
            cwAudio.playClick();
            onZoom({ username: player.username, url: cardUrl });
          }}
          className="cw-custom-profile-card-frame block shrink-0 text-left"
          aria-label={t("profileCardInspectLabel", { name: player.username })}
        >
          <img src={cardUrl} alt="" width={1000} height={360} onError={() => setImgFailed(true)} />
        </button>
      ) : (
        <div className={`cw-board-scouter-card ${isOpponent ? "cw-board-scouter-card-enemy" : ""}`}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-amber-300/80 bg-slate-900 text-xs font-black text-amber-300 shadow">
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
          </div>
        </div>
      )}

      {/* Bottom (ATTACHED DIRECTLY UNDERNEATH): HP Bar + HP Hex Badge + Action Pill */}
      <div className="cw-leader-hp-dock">
        <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full border border-white/25 bg-slate-950/90">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isOpponent
                ? "bg-gradient-to-r from-rose-600 via-rose-400 to-amber-300"
                : "bg-gradient-to-r from-sky-500 via-cyan-400 to-lime-300"
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
        <div
          className={`cw-hp-hex shrink-0 px-3.5 py-0.5 text-xs sm:text-sm ${
            isOpponent ? "cw-hp-hex-enemy" : ""
          }`}
        >
          {player.hp}
        </div>
        {hasGuard && isOpponent && (
          <span className="rounded bg-sky-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
            {t("kwShort.guard")}
          </span>
        )}
        {attackable && (
          <span className="cw-leader-action-pill cw-leader-action-attack">
            {t("hudAttackLeaderBadge")}
          </span>
        )}
        {healable && (
          <span className="cw-leader-action-pill cw-leader-action-heal">
            {t("hudHealLeaderBadge")}
          </span>
        )}
      </div>
    </div>
  );
}

const VFX_CALLOUT_COLORS: Record<BattleVfxKind, { bg: string; text: string }> = {
  kamehameha: { bg: "linear-gradient(90deg, #1d4ed8, #38bdf8)", text: "#ffffff" },
  final_flash: { bg: "linear-gradient(90deg, #ca8a04, #fde047)", text: "#090d16" },
  supernova: { bg: "linear-gradient(90deg, #9f1239, #c026d3)", text: "#ffffff" },
  genkidama: { bg: "linear-gradient(90deg, #0284c7, #bae6fd)", text: "#041527" },
  pierce: { bg: "linear-gradient(90deg, #be123c, #fb7185)", text: "#ffffff" },
  regen: { bg: "linear-gradient(90deg, #059669, #4ade80)", text: "#042312" },
  shield_block: { bg: "linear-gradient(90deg, #0284c7, #67e8f9)", text: "#041527" },
  draw: { bg: "linear-gradient(90deg, #d97706, #fde047)", text: "#090d16" },
  destroy_ko: { bg: "linear-gradient(90deg, #7f1d1d, #ef4444)", text: "#ffffff" },
  return_bounce: { bg: "linear-gradient(90deg, #6d28d9, #c084fc)", text: "#ffffff" },
  freeze_lock: { bg: "linear-gradient(90deg, #1e3a8a, #60a5fa)", text: "#ffffff" },
  bank_surge: { bg: "linear-gradient(90deg, #4d7c0f, #bef264)", text: "#081703" },
  buff_power: { bg: "linear-gradient(90deg, #ea580c, #fde047)", text: "#090d16" },
  debuff_strip: { bg: "linear-gradient(90deg, #475569, #cbd5e1)", text: "#090d16" },
  sp_pillar: { bg: "linear-gradient(90deg, #c2410c, #facc15)", text: "#090d16" },
  ki_blast: { bg: "linear-gradient(90deg, #0284c7, #f59e0b)", text: "#ffffff" },
};

function classifyEventVisual(card: CwCard): BattleVfxKind {
  const blob = card.effects
    .map((e) => `${e.types.join(" ")} ${e.description}`)
    .join(" ")
    .toLowerCase();
  if (blob.includes("destroy") || blob.includes("defeat") || blob.includes("ko")) {
    return "destroy_ko";
  }
  if (blob.includes("return") || blob.includes("bounce")) return "return_bounce";
  if (blob.includes("cannot attack") || blob.includes("freeze") || blob.includes("lock")) {
    return "freeze_lock";
  }
  if (blob.includes("draw")) return "draw";
  if (blob.includes("recover") || blob.includes("heal") || blob.includes("restore")) {
    return "regen";
  }
  if (blob.includes("energy") || blob.includes("bank")) return "bank_surge";
  if (blob.includes("damage") || blob.includes("deal")) return "ki_blast";
  if (blob.includes("add attack") || blob.includes("add hit points") || blob.includes("increase")) {
    return "buff_power";
  }
  if (blob.includes("negate") || blob.includes("shield")) return "shield_block";
  return "sp_pillar";
}

function computeHandReadiness(
  card: CwCard,
  me: BattlePlayerState,
): { ready: boolean; label: string } | null {
  const reqBlob = card.effects.map((e) => `${e.requirements ?? ""} ${e.trigger ?? ""}`).join(" ");
  const surgeMatch = reqBlob.match(/\bsurge\s+(\d+)\b/i);
  if (surgeMatch) {
    const need = Math.max(1, Number(surgeMatch[1]));
    const have = me.energy;
    return { ready: have >= need, label: `${have}/${need}` };
  }
  const symMatch = reqBlob.match(/\b(Blue|Purple|Green|Yellow)\s+(\d+)\b/i);
  if (symMatch) {
    const raw = symMatch[1]!.toLowerCase();
    const key = (raw.charAt(0).toUpperCase() + raw.slice(1)) as keyof BattlePlayerState["symbols"];
    const need = Math.max(1, Number(symMatch[2]));
    const have = me.symbols[key] ?? 0;
    return { ready: have >= need, label: `${have}/${need}` };
  }
  return null;
}

export function CwBattleArena({
  battle,
  viewerIndex,
  busy = false,
  readOnly = false,
  isAdmin = false,
  isPvp = false,
  isTutorial = false,
  isPuzzle = false,
  puzzleTitle,
  puzzleObjective,
  onRetryPuzzle,
  emoteBubble = null,
  onSendEmote,
  arenaTheme = "kame_house",
  coachHints = false,
  seenCardIds,
  onCardsSeen,
  turnDeadlineAt = null,
  serverNow = null,
  turnSeconds = 60,
  afkStrikes,
  afkStrikesToForfeit = 2,
  disconnected,
  disconnectSeconds = 35,
  timeoutClaimable = false,
  onClaimTimeout,
  onAdminCheat,
  onAction,
  onRematch,
  onNextLevel,
  nextLevelLabel,
  onExit,
}: CwBattleArenaProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const oppIndex: 0 | 1 = viewerIndex === 0 ? 1 : 0;
  const me = battle.players[viewerIndex];
  const opp = battle.players[oppIndex];
  const isMyTurn = !readOnly && battle.phase === "main" && battle.activePlayer === viewerIndex;

  const [selectedAttackerId, setSelectedAttackerId] = useState<string | null>(null);
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);
  const [selectedSpIdx, setSelectedSpIdx] = useState<number | null>(null);
  const [attackAllQueue, setAttackAllQueue] = useState<string[]>([]);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [overTarget, setOverTarget] = useState<string | null>(null);
  const [inspectedCard, setInspectedCard] = useState<CwCard | null>(null);
  const [mobileInspectOpen, setMobileInspectOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmEndTurnOpen, setConfirmEndTurnOpen] = useState(false);
  const [handOverflow, setHandOverflow] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });
  const handScrollRef = useRef<HTMLDivElement | null>(null);
  const [firstSeenEnabled, setFirstSeenEnabled] = useState(true);
  const [firstSeenQueue, setFirstSeenQueue] = useState<{ id: number; card: CwCard }[]>([]);
  const [firstSeenCountdown, setFirstSeenCountdown] = useState<number | null>(null);
  const [eventSpotlightQueue, setEventSpotlightQueue] = useState<
    { id: number; card: CwCard; isMe: boolean; vfx: BattleVfxKind }[]
  >([]);
  const [deployPillarId, setDeployPillarId] = useState<string | null>(null);
  const [healMotesId, setHealMotesId] = useState<number | null>(null);
  const [drawStreakId, setDrawStreakId] = useState<number | null>(null);
  const [emoteCooldown, setEmoteCooldown] = useState(false);
  const seenSetRef = useRef<Set<number>>(new Set(seenCardIds ?? []));
  const pendingSeenFlushRef = useRef<Set<number>>(new Set());
  const seenFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCardsSeenRef = useRef(onCardsSeen);
  onCardsSeenRef.current = onCardsSeen;
  const [zoomProfileCard, setZoomProfileCard] = useState<{ username: string; url: string } | null>(
    null,
  );
  const [replayOpen, setReplayOpen] = useState(false);
  const [replayStep, setReplayStep] = useState(0);
  const [focusMode, setFocusMode] = useState(false);
  const [wideBoard, setWideBoard] = useState(false);
  const [coachHidden, setCoachHidden] = useState(false);
  const [muted, setMuted] = useState(cwAudio.muted);
  const [bgmOn, setBgmOn] = useState(cwAudio.bgmEnabled);
  const [boardShake, setBoardShake] = useState(false);
  const [spFlash, setSpFlash] = useState(false);
  const [kiBeam, setKiBeam] = useState<{
    id: number;
    dir: "up" | "down";
    vfx: BattleVfxKind;
  } | null>(null);
  const [genkidamaId, setGenkidamaId] = useState<number | null>(null);
  const [impactShock, setImpactShock] = useState<{ id: number; vfx?: BattleVfxKind } | null>(null);
  const [effectCallout, setEffectCallout] = useState<{ id: number; vfx: BattleVfxKind } | null>(
    null,
  );
  const [deployedId, setDeployedId] = useState<string | null>(null);
  const [turnBanner, setTurnBanner] = useState<{ id: number; isMe: boolean; turn: number } | null>(
    null,
  );
  const [spBanner, setSpBanner] = useState<{ id: number; cardName: string } | null>(null);
  const [popup, setPopup] = useState<{ id: number; text: string; color: string } | null>(null);
  const [lungingId, setLungingId] = useState<string | null>(null);
  const [hitFlashId, setHitFlashId] = useState<string | null>(null);
  const [buffFlashId, setBuffFlashId] = useState<string | null>(null);
  const [healFlashId, setHealFlashId] = useState<string | null>(null);
  const [atkBuffFlashId, setAtkBuffFlashId] = useState<string | null>(null);
  const [oneShotBanner, setOneShotBanner] = useState<{ id: number; amount: number } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [autoSkipNotice, setAutoSkipNotice] = useState<"me" | "opp" | null>(null);
  const serverOffsetRef = useRef(0);
  const lastTickSecRef = useRef<number | null>(null);
  const prevStrikesRef = useRef<[number, number]>([0, 0]);
  const lastSeqRef = useRef(0);
  const lastBattleIdRef = useRef(battle.id);

  // Reset event cursor whenever a fresh match starts in the same component instance
  if (lastBattleIdRef.current !== battle.id) {
    lastBattleIdRef.current = battle.id;
    lastSeqRef.current = 0;
  }

  // Sync clock offset from server timestamp so the countdown ring has zero skew
  useEffect(() => {
    if (!serverNow) return;
    const ms = Date.parse(serverNow);
    if (Number.isFinite(ms)) {
      serverOffsetRef.current = ms - Date.now();
    }
  }, [serverNow]);

  // Surface a notice whenever the server auto-skips an AFK turn
  const resolvedStrikes: [number, number] = afkStrikes ?? battle.afkStrikes ?? [0, 0];
  useEffect(() => {
    const prev = prevStrikesRef.current;
    if (resolvedStrikes[viewerIndex] > prev[viewerIndex]) {
      setAutoSkipNotice("me");
      const timer = setTimeout(() => setAutoSkipNotice(null), 5000);
      prevStrikesRef.current = [resolvedStrikes[0], resolvedStrikes[1]];
      return () => clearTimeout(timer);
    }
    if (resolvedStrikes[oppIndex] > prev[oppIndex]) {
      setAutoSkipNotice("opp");
      const timer = setTimeout(() => setAutoSkipNotice(null), 5000);
      prevStrikesRef.current = [resolvedStrikes[0], resolvedStrikes[1]];
      return () => clearTimeout(timer);
    }
    prevStrikesRef.current = [resolvedStrikes[0], resolvedStrikes[1]];
  }, [resolvedStrikes[0], resolvedStrikes[1], viewerIndex, oppIndex]);

  // Sync persisted seen-cards list into memory ref whenever DB/state updates
  useEffect(() => {
    if (!seenCardIds) return;
    for (const id of seenCardIds) {
      if (id > 0) seenSetRef.current.add(id);
    }
  }, [seenCardIds]);

  // Load user preference for first-seen card popups
  useEffect(() => {
    try {
      if (localStorage.getItem("cw-first-seen-muted-v1") === "1") {
        setFirstSeenEnabled(false);
      }
    } catch {
      // ignore
    }
  }, []);

  // Cleanup pending seen-card flush timer on unmount
  useEffect(() => {
    return () => {
      if (seenFlushTimerRef.current) clearTimeout(seenFlushTimerRef.current);
      if (pendingSeenFlushRef.current.size > 0 && onCardsSeenRef.current) {
        onCardsSeenRef.current([...pendingSeenFlushRef.current]);
        pendingSeenFlushRef.current.clear();
      }
    };
  }, []);

  const recordCardSeen = (cardId: number) => {
    if (cardId <= 0) return;
    seenSetRef.current.add(cardId);
    pendingSeenFlushRef.current.add(cardId);
    if (seenFlushTimerRef.current) clearTimeout(seenFlushTimerRef.current);
    seenFlushTimerRef.current = setTimeout(() => {
      if (pendingSeenFlushRef.current.size === 0) return;
      const batch = [...pendingSeenFlushRef.current];
      pendingSeenFlushRef.current.clear();
      onCardsSeenRef.current?.(batch);
    }, 250);
  };

  // Auto-advance the center-screen Event Spotlight queue smoothly
  const activeEventSpotlight = eventSpotlightQueue[0] ?? null;
  useEffect(() => {
    if (!activeEventSpotlight) return;
    const timer = setTimeout(() => {
      setEventSpotlightQueue((q) => (q[0]?.id === activeEventSpotlight.id ? q.slice(1) : q));
    }, 2150);
    return () => clearTimeout(timer);
  }, [activeEventSpotlight]);

  // Wait until Event Spotlight finishes before presenting a First-Seen Card popup
  const activeFirstSeen = !activeEventSpotlight ? (firstSeenQueue[0] ?? null) : null;
  useEffect(() => {
    if (!activeFirstSeen || !isPvp) {
      setFirstSeenCountdown(null);
      return;
    }
    setFirstSeenCountdown(4);
    const interval = setInterval(() => {
      setFirstSeenCountdown((c) => {
        if (c === null || c <= 1) {
          setFirstSeenQueue((q) => (q[0]?.id === activeFirstSeen.id ? q.slice(1) : q));
          return null;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeFirstSeen, isPvp]);

  // Toggle first-seen popup preference
  const toggleFirstSeen = () => {
    cwAudio.playClick();
    setFirstSeenEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("cw-first-seen-muted-v1", next ? "0" : "1");
      } catch {
        // ignore
      }
      if (!next) setFirstSeenQueue([]);
      return next;
    });
  };

  // Stop synthesized Arena BGM cleanly when leaving the arena
  useEffect(() => {
    return () => {
      cwAudio.stopArenaBgm();
    };
  }, []);

  // Keep hand scroll arrows synced cleanly when cards are drawn, played, or viewport resizes
  const updateHandOverflow = () => {
    const el = handScrollRef.current;
    if (!el) {
      setHandOverflow({ left: false, right: false });
      return;
    }
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setHandOverflow({
      left: el.scrollLeft > 4,
      right: maxScroll - el.scrollLeft > 4,
    });
  };

  useEffect(() => {
    updateHandOverflow();
    const el = handScrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => updateHandOverflow());
    ro.observe(el);
    window.addEventListener("resize", updateHandOverflow);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateHandOverflow);
    };
  }, [me.hand.length, wideBoard, focusMode]);

  // Dismiss End-Turn confirmation modal automatically if turn ends or match finishes
  useEffect(() => {
    const hasPendingTarget =
      !readOnly && battle.phase === "main" && battle.pendingTarget?.player === viewerIndex;
    if (!isMyTurn || battle.phase !== "main" || hasPendingTarget) {
      setConfirmEndTurnOpen(false);
    }
  }, [battle.pendingTarget?.player, battle.phase, isMyTurn, readOnly, viewerIndex]);

  // Ergonomic keyboard shortcuts: Escape cancels selection / exits focus mode, B banks energy
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") {
        if (confirmEndTurnOpen) {
          setConfirmEndTurnOpen(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (activeFirstSeen) {
          setFirstSeenQueue((q) => q.slice(1));
        } else if (activeEventSpotlight) {
          setEventSpotlightQueue((q) => q.slice(1));
        } else if (mobileInspectOpen) {
          setMobileInspectOpen(false);
        } else if (zoomProfileCard) {
          setZoomProfileCard(null);
        } else if (replayOpen) {
          setReplayOpen(false);
        } else if (selectedAttackerId || selectedHandIdx !== null || selectedSpIdx !== null) {
          setSelectedAttackerId(null);
          setSelectedHandIdx(null);
          setSelectedSpIdx(null);
        } else if (focusMode) {
          setFocusMode(false);
        }
      } else if (
        (e.key === "b" || e.key === "B" || e.key === "r" || e.key === "R") &&
        isMyTurn &&
        !busy &&
        !battle.pendingTarget &&
        !me.bankUsed &&
        me.bankEnergy > 0
      ) {
        cwAudio.playBankRelease();
        onAction({ type: "release_bank" });
      } else if (/^[1-9]$/.test(e.key) && isMyTurn && !busy && !battle.pendingTarget) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < me.hand.length) {
          const cid = me.hand[idx]!;
          const card = CARD_BY_ID.get(cid);
          if (card) {
            setInspectedCard(card);
            if (me.energy >= card.cost) {
              setSelectedAttackerId(null);
              setSelectedSpIdx(null);
              setSelectedHandIdx((prev) => (prev === idx ? null : idx));
            }
          }
        }
      } else if (
        (e.key === " " || e.key === "Enter") &&
        isMyTurn &&
        !busy &&
        !battle.pendingTarget &&
        selectedAttackerId &&
        !oppHasGuard
      ) {
        e.preventDefault();
        handleAttackLeader(selectedAttackerId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeEventSpotlight,
    activeFirstSeen,
    battle.pendingTarget,
    busy,
    confirmEndTurnOpen,
    focusMode,
    isMyTurn,
    me.bankEnergy,
    me.bankUsed,
    mobileInspectOpen,
    onAction,
    replayOpen,
    selectedAttackerId,
    selectedHandIdx,
    selectedSpIdx,
    settingsOpen,
    zoomProfileCard,
  ]);

  // Live server-synced PvP turn countdown ring with urgent tick SFX (<= 10s)
  useEffect(() => {
    if (!turnDeadlineAt || battle.phase !== "main") {
      setSecondsLeft(null);
      lastTickSecRef.current = null;
      return;
    }
    const deadlineMs = new Date(turnDeadlineAt).getTime();
    const tick = () => {
      const serverClockNow = Date.now() + serverOffsetRef.current;
      const rem = Math.max(0, Math.ceil((deadlineMs - serverClockNow) / 1000));
      setSecondsLeft(rem);
      if (isMyTurn && rem > 0 && rem <= 10 && lastTickSecRef.current !== rem) {
        lastTickSecRef.current = rem;
        cwAudio.playTimerTick(rem <= 5);
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [turnDeadlineAt, battle.phase, isMyTurn]);

  // Trigger dedicated per-effect & signature character VFX + SFX (deduplicated per batch)
  useEffect(() => {
    const fresh = battle.events.filter((e) => e.seq > lastSeqRef.current);
    if (fresh.length === 0) return;
    // Skip replaying old animations/discovery popups when reconnecting mid-match in PvP
    if (lastSeqRef.current === 0 && isPvp && battle.turn > 1) {
      lastSeqRef.current = fresh[fresh.length - 1]!.seq;
      return;
    }
    lastSeqRef.current = fresh[fresh.length - 1]!.seq;
    const playedSfx = new Set<string>();
    const playOnce = (key: string, fn: () => void) => {
      if (playedSfx.has(key)) return;
      playedSfx.add(key);
      fn();
    };

    for (const ev of fresh) {
      const vfx = ev.vfx;
      if (ev.kind === "attack" || ev.kind === "direct_attack") {
        if (ev.kind === "direct_attack") playOnce("directAttack", () => cwAudio.playDirectAttack());
        else playOnce("attack", () => cwAudio.playAttack());
        setBoardShake(true);
        const beamVfx = vfx ?? "ki_blast";
        setKiBeam({ id: ev.seq, dir: ev.actor === viewerIndex ? "up" : "down", vfx: beamVfx });
        setImpactShock({ id: ev.seq, vfx: beamVfx });
        if (beamVfx === "genkidama") {
          setGenkidamaId(ev.seq);
          setTimeout(() => setGenkidamaId((cur) => (cur === ev.seq ? null : cur)), 860);
        }
        if (
          beamVfx === "kamehameha" ||
          beamVfx === "final_flash" ||
          beamVfx === "supernova" ||
          beamVfx === "genkidama"
        ) {
          setEffectCallout({ id: ev.seq, vfx: beamVfx });
          setTimeout(() => setEffectCallout((cur) => (cur?.id === ev.seq ? null : cur)), 950);
        }
        if (ev.sourceInstanceId) setLungingId(ev.sourceInstanceId);
        if (ev.targetInstanceId) setHitFlashId(ev.targetInstanceId);
        setTimeout(() => {
          setBoardShake(false);
          setLungingId(null);
          setHitFlashId(null);
          setKiBeam((cur) => (cur?.id === ev.seq ? null : cur));
          setImpactShock((cur) => (cur?.id === ev.seq ? null : cur));
        }, 540);
      } else if (ev.kind === "damage" && ev.amount) {
        setPopup({ id: ev.seq, text: `-${ev.amount}`, color: "#fb7185" });
        if (ev.targetInstanceId) {
          setHitFlashId(ev.targetInstanceId);
          setTimeout(() => setHitFlashId(null), 420);
        }
      } else if ((ev.kind === "heal" || ev.kind === "buff") && ev.amount) {
        playOnce("healBuff", () => cwAudio.playHealBuff());
        setPopup({
          id: ev.seq,
          text: `+${ev.amount}`,
          color: ev.kind === "heal" ? "#4ade80" : "#fde047",
        });
        const effVfx: BattleVfxKind = ev.kind === "heal" ? "regen" : "buff_power";
        setImpactShock({ id: ev.seq, vfx: effVfx });
        setEffectCallout({ id: ev.seq, vfx: effVfx });
        if (ev.kind === "heal") {
          setHealMotesId(ev.seq);
          setTimeout(() => setHealMotesId((cur) => (cur === ev.seq ? null : cur)), 820);
          if (ev.targetInstanceId) {
            setHealFlashId(ev.targetInstanceId);
            setTimeout(() => setHealFlashId(null), 780);
          }
        } else if (ev.targetInstanceId) {
          setAtkBuffFlashId(ev.targetInstanceId);
          setTimeout(() => setAtkBuffFlashId(null), 780);
        }
        if (ev.targetInstanceId) {
          setBuffFlashId(ev.targetInstanceId);
          setTimeout(() => setBuffFlashId(null), 620);
        }
        setTimeout(() => {
          setImpactShock((cur) => (cur?.id === ev.seq ? null : cur));
          setEffectCallout((cur) => (cur?.id === ev.seq ? null : cur));
        }, 780);
      } else if (ev.kind === "destroy") {
        playOnce("ko", () => cwAudio.playKo());
        if (ev.oneShot) {
          setBoardShake(true);
          setOneShotBanner({ id: ev.seq, amount: ev.amount ?? 0 });
          setTimeout(() => {
            setBoardShake(false);
            setOneShotBanner((cur) => (cur?.id === ev.seq ? null : cur));
          }, 980);
        }
        setImpactShock({ id: ev.seq, vfx: "destroy_ko" });
        setEffectCallout({ id: ev.seq, vfx: "destroy_ko" });
        setTimeout(() => {
          setImpactShock((cur) => (cur?.id === ev.seq ? null : cur));
          setEffectCallout((cur) => (cur?.id === ev.seq ? null : cur));
        }, 780);
      } else if (ev.kind === "effect" && vfx) {
        if (vfx === "draw") {
          playOnce("draw", () => cwAudio.playDraw());
          setDrawStreakId(ev.seq);
          setTimeout(() => setDrawStreakId((cur) => (cur === ev.seq ? null : cur)), 660);
        } else if (vfx === "shield_block") playOnce("shield", () => cwAudio.playShieldBlock());
        else if (vfx === "pierce") playOnce("pierce", () => cwAudio.playPierce());
        else if (vfx === "freeze_lock") playOnce("freeze", () => cwAudio.playFreezeLock());
        else if (vfx === "return_bounce") playOnce("bounce", () => cwAudio.playBounce());
        else if (vfx === "bank_surge") playOnce("bank", () => cwAudio.playBankRelease());
        else playOnce("healBuff", () => cwAudio.playHealBuff());

        setImpactShock({ id: ev.seq, vfx });
        setEffectCallout({ id: ev.seq, vfx });
        if (ev.targetInstanceId) {
          setHitFlashId(ev.targetInstanceId);
          setTimeout(() => setHitFlashId(null), 450);
        }
        setTimeout(() => {
          setImpactShock((cur) => (cur?.id === ev.seq ? null : cur));
          setEffectCallout((cur) => (cur?.id === ev.seq ? null : cur));
        }, 860);
      } else if (ev.kind === "summon_sp") {
        const spCard = ev.cardId ? CARD_BY_ID.get(ev.cardId) : null;
        if (spCard?.rarity === 5) playOnce("sigR5", () => cwAudio.playSignatureR5());
        else playOnce("spSummon", () => cwAudio.playSpSummon());
        setSpFlash(true);
        if (ev.sourceInstanceId) {
          setDeployedId(ev.sourceInstanceId);
          setDeployPillarId(ev.sourceInstanceId);
        }
        if (spCard) {
          setSpBanner({ id: ev.seq, cardName: localizeCardForDisplay(spCard, locale).name });
          if (!seenSetRef.current.has(spCard.id)) {
            recordCardSeen(spCard.id);
            if (firstSeenEnabled && !readOnly) {
              setFirstSeenQueue((q) => [...q, { id: ev.seq, card: spCard }]);
            }
          }
        }
        setTimeout(() => {
          setSpFlash(false);
          setDeployedId(null);
          setDeployPillarId(null);
          setSpBanner((cur) => (cur?.id === ev.seq ? null : cur));
        }, 1250);
      } else if (ev.kind === "bank_release") {
        playOnce("bank", () => cwAudio.playBankRelease());
        setSpFlash(true);
        setEffectCallout({ id: ev.seq, vfx: "bank_surge" });
        setTimeout(() => {
          setSpFlash(false);
          setEffectCallout((cur) => (cur?.id === ev.seq ? null : cur));
        }, 760);
      } else if (ev.kind === "event_cast") {
        playOnce("card", () => cwAudio.playCard());
        const evCard = ev.cardId ? CARD_BY_ID.get(ev.cardId) : null;
        if (evCard) {
          const evVfx = classifyEventVisual(evCard);
          setEventSpotlightQueue((q) => [
            ...q,
            { id: ev.seq, card: evCard, isMe: ev.actor === viewerIndex, vfx: evVfx },
          ]);
          setImpactShock({ id: ev.seq, vfx: evVfx });
          if (evVfx === "regen") {
            setHealMotesId(ev.seq);
            setTimeout(() => setHealMotesId((cur) => (cur === ev.seq ? null : cur)), 820);
          } else if (evVfx === "draw") {
            setDrawStreakId(ev.seq);
            setTimeout(() => setDrawStreakId((cur) => (cur === ev.seq ? null : cur)), 660);
          } else if (evVfx === "ki_blast" || evVfx === "destroy_ko") {
            setBoardShake(true);
            setTimeout(() => setBoardShake(false), 420);
          }
          setTimeout(() => {
            setImpactShock((cur) => (cur?.id === ev.seq ? null : cur));
          }, 820);
          if (!seenSetRef.current.has(evCard.id)) {
            recordCardSeen(evCard.id);
          }
        }
      } else if (ev.kind === "play_card") {
        const deployedCard = ev.cardId ? CARD_BY_ID.get(ev.cardId) : null;
        if (deployedCard?.rarity === 5) playOnce("sigR5", () => cwAudio.playSignatureR5());
        else playOnce("card", () => cwAudio.playCard());
        if (ev.sourceInstanceId) {
          setDeployedId(ev.sourceInstanceId);
          setDeployPillarId(ev.sourceInstanceId);
          setTimeout(() => {
            setDeployedId(null);
            setDeployPillarId(null);
          }, 560);
        }
        if (deployedCard && !seenSetRef.current.has(deployedCard.id)) {
          recordCardSeen(deployedCard.id);
          if (firstSeenEnabled && !readOnly) {
            setFirstSeenQueue((q) => [...q, { id: ev.seq, card: deployedCard }]);
          }
        }
      } else if (ev.kind === "turn_start") {
        const isMe = ev.actor === viewerIndex;
        playOnce("turnStart", () => cwAudio.playTurnStart(isMe));
        setTurnBanner({ id: ev.seq, isMe, turn: battle.turn });
        setTimeout(() => {
          setTurnBanner((cur) => (cur?.id === ev.seq ? null : cur));
        }, 1100);
      } else if (ev.kind === "victory") {
        if (battle.winner === viewerIndex) playOnce("victory", () => cwAudio.playVictory());
        else playOnce("defeat", () => cwAudio.playDefeat());
      }
    }
  }, [battle.events, battle.turn, battle.winner, locale, viewerIndex]);

  const activePendingTarget =
    !readOnly && battle.phase === "main" && battle.pendingTarget?.player === viewerIndex
      ? battle.pendingTarget
      : null;

  const oppSlots = useMemo(() => mapFieldToFiveSlots(opp.field), [opp.field]);
  const meSlots = useMemo(() => mapFieldToFiveSlots(me.field), [me.field]);
  const myFactionSynergies = useMemo(
    () =>
      computeFactionSynergies(
        [
          ...me.field.map((u) => u.cardId),
          ...me.hand.filter((id) => id > 0),
          ...me.graveyard.filter((id) => id > 0),
        ],
        3,
        5,
      ).slice(0, 2),
    [me.field, me.hand, me.graveyard],
  );

  const oppHasGuard = useMemo(
    () => opp.field.some((u) => u.abilities.includes("Guard")),
    [opp.field],
  );

  const readyLeaderAttackers = useMemo(
    () =>
      me.field.filter(
        (u) => u.canAttack && u.attacksRemaining > 0 && u.cannotAttackLeaderTurns === 0,
      ),
    [me.field],
  );

  // Actionable plays still available before ending the turn (triggers confirmation modal)
  const endTurnWarnings = useMemo(() => {
    if (!isMyTurn || battle.phase !== "main" || activePendingTarget) return [];
    const warnings: string[] = [];
    const playableHandCount = me.hand.filter((cid) => {
      const c = CARD_BY_ID.get(cid);
      if (!c) return false;
      if (c.cost > me.energy) return false;
      return c.type === "Event" || me.field.length < 5;
    }).length;
    if (me.energy > 0 && playableHandCount > 0) {
      warnings.push(t("hudEndTurnConfirmEnergy", { energy: me.energy, count: playableHandCount }));
    }
    const readySpCount =
      me.field.length < 5
        ? me.spDeck.filter((cid) => {
            const c = CARD_BY_ID.get(cid);
            return c && canSummonSpCard(me, c);
          }).length
        : 0;
    if (readySpCount > 0) {
      warnings.push(t("hudEndTurnConfirmSp", { count: readySpCount }));
    }
    const readyAttackersCount = me.field.filter(
      (u) => u.canAttack && u.attacksRemaining > 0,
    ).length;
    if (readyAttackersCount > 0) {
      warnings.push(t("hudEndTurnConfirmAttackers", { count: readyAttackersCount }));
    }
    const bankCouldUnlock =
      !me.bankUsed &&
      me.bankEnergy > 0 &&
      (me.hand.some((cid) => {
        const c = CARD_BY_ID.get(cid);
        if (!c) return false;
        const canFit = c.type === "Event" || me.field.length < 5;
        return canFit && c.cost > me.energy && c.cost <= me.energy + me.bankEnergy;
      }) ||
        (me.field.length < 5 &&
          me.spDeck.some((cid) => {
            const c = CARD_BY_ID.get(cid);
            return (
              c &&
              c.cost > me.energy &&
              c.cost <= me.energy + me.bankEnergy &&
              (!c.icon || me.symbols[c.icon] >= 1)
            );
          })));
    if (bankCouldUnlock) {
      warnings.push(t("hudEndTurnConfirmBank", { amount: me.bankEnergy }));
    }
    return warnings;
  }, [activePendingTarget, battle.phase, isMyTurn, me, t]);

  const executeEndTurn = () => {
    cwAudio.playClick();
    setConfirmEndTurnOpen(false);
    setSelectedAttackerId(null);
    setSelectedHandIdx(null);
    setSelectedSpIdx(null);
    onAction({ type: "end_turn" });
  };

  const handleEndTurnClick = () => {
    if (!isMyTurn || busy || activePendingTarget) return;
    if (endTurnWarnings.length > 0) {
      cwAudio.playClick();
      setConfirmEndTurnOpen(true);
      return;
    }
    executeEndTurn();
  };

  const scrollHandBy = (dir: -1 | 1) => {
    const el = handScrollRef.current;
    if (!el) return;
    cwAudio.playClick();
    el.scrollBy({ left: dir * 220, behavior: "smooth" });
  };

  // Sequential staggered "Attack All" dispatcher (safe for both Solo & PvP server sequence)
  useEffect(() => {
    if (attackAllQueue.length === 0) return;
    if (!isMyTurn || battle.phase !== "main" || activePendingTarget || oppHasGuard) {
      setAttackAllQueue([]);
      return;
    }
    if (busy) return;
    const [nextId, ...rest] = attackAllQueue;
    const stillReady = me.field.find(
      (u) =>
        u.instanceId === nextId &&
        u.canAttack &&
        u.attacksRemaining > 0 &&
        u.cannotAttackLeaderTurns === 0,
    );
    if (!stillReady) {
      setAttackAllQueue(rest);
      return;
    }
    const timer = setTimeout(() => {
      setAttackAllQueue(rest);
      onAction({ type: "attack_leader", attackerInstanceId: stillReady.instanceId });
    }, 240);
    return () => clearTimeout(timer);
  }, [
    activePendingTarget,
    attackAllQueue,
    battle.phase,
    busy,
    isMyTurn,
    me.field,
    onAction,
    oppHasGuard,
  ]);

  // Interactive Tutorial / Beginner Coach Step Computation
  const coachActive = (isTutorial || coachHints) && !readOnly;
  const tutorialStepKey = useMemo(() => {
    if (!coachActive || battle.phase === "finished") return null;
    if (!isMyTurn) return "tutWaitOpp";
    if (activePendingTarget) return "tutStepPickTarget";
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
  }, [coachActive, battle.phase, battle.turn, isMyTurn, me, oppHasGuard, activePendingTarget]);
  const coachFocus = coachHidden ? null : tutorialStepKey;
  const coachDeployPulse = coachFocus === "tutStep1Deploy" || coachFocus === "tutStepMoreCards";

  const selectedHandCard =
    selectedHandIdx !== null ? (CARD_BY_ID.get(me.hand[selectedHandIdx] ?? -1) ?? null) : null;
  const selectedSpCard =
    selectedSpIdx !== null ? (CARD_BY_ID.get(me.spDeck[selectedSpIdx] ?? -1) ?? null) : null;

  const localizedInspected = useMemo(
    () => (inspectedCard ? localizeCardForDisplay(inspectedCard, locale) : null),
    [inspectedCard, locale],
  );

  const handlePlayHand = (handIndex: number, targetInstanceId?: string, slotIndex?: number) => {
    if (!isMyTurn || busy || activePendingTarget) return;
    setSelectedHandIdx(null);
    setSelectedSpIdx(null);
    setSelectedAttackerId(null);
    setDragPayload(null);
    setOverTarget(null);
    onAction({ type: "play_hand", handIndex, targetInstanceId, slotIndex });
  };

  const handleSummonSp = (spIndex: number, slotIndex?: number) => {
    if (!isMyTurn || busy || activePendingTarget) return;
    setSelectedHandIdx(null);
    setSelectedSpIdx(null);
    setSelectedAttackerId(null);
    setDragPayload(null);
    setOverTarget(null);
    onAction({ type: "summon_sp", spIndex, slotIndex });
  };

  const handleUnitClick = (ownerIdx: 0 | 1, instanceId: string) => {
    const unit = battle.players[ownerIdx].field.find((u) => u.instanceId === instanceId);
    if (unit) {
      const card = CARD_BY_ID.get(unit.cardId);
      if (card) setInspectedCard(card);
    }

    if (!isMyTurn || busy) return;

    // Mandatory on-deployment target selection takes strict priority! (enemy OR friendly ally / leader)
    if (activePendingTarget) {
      const isAllySide =
        activePendingTarget.targetSide === "ally" ||
        activePendingTarget.targetSide === "ally_or_leader";
      const wantSide = isAllySide ? viewerIndex : oppIndex;
      if (ownerIdx === wantSide && activePendingTarget.validTargetIds.includes(instanceId)) {
        if (isAllySide) {
          cwAudio.playCard();
        } else {
          cwAudio.playAttack();
        }
        onAction({ type: "select_effect_target", targetInstanceId: instanceId });
      }
      return;
    }

    if (selectedHandIdx !== null && selectedHandCard?.type === "Event") {
      handlePlayHand(selectedHandIdx, instanceId);
      return;
    }

    if (ownerIdx === viewerIndex) {
      if (unit && unit.canAttack && unit.attacksRemaining > 0) {
        setSelectedHandIdx(null);
        setSelectedSpIdx(null);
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
    if (!isMyTurn || busy || activePendingTarget || !attackerId || oppHasGuard) return;
    setSelectedAttackerId(null);
    setDragPayload(null);
    setOverTarget(null);
    onAction({ type: "attack_leader", attackerInstanceId: attackerId });
  };

  const handleAttackAllLeader = () => {
    if (!isMyTurn || busy || activePendingTarget || oppHasGuard) return;
    const queue: string[] = [];
    for (const u of readyLeaderAttackers) {
      for (let i = 0; i < u.attacksRemaining; i++) {
        queue.push(u.instanceId);
      }
    }
    if (queue.length === 0) return;
    setSelectedAttackerId(null);
    setSelectedHandIdx(null);
    setSelectedSpIdx(null);
    const [first, ...rest] = queue;
    setAttackAllQueue(rest);
    onAction({ type: "attack_leader", attackerInstanceId: first! });
  };

  const handleDropOnPlayerUnit = (e: React.DragEvent, targetInstanceId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setOverTarget(null);
    if (!isMyTurn || busy || activePendingTarget || !dragPayload) return;
    if (dragPayload.kind === "hand" && dragPayload.cardType === "Event") {
      handlePlayHand(dragPayload.handIndex, targetInstanceId);
    }
  };

  const handleDropOnPlayerSlot = (e: React.DragEvent, slotIdx?: number) => {
    e.preventDefault();
    e.stopPropagation();
    setOverTarget(null);
    if (!isMyTurn || busy || activePendingTarget || !dragPayload) return;
    if (dragPayload.kind === "hand") {
      handlePlayHand(dragPayload.handIndex, undefined, slotIdx);
    } else if (dragPayload.kind === "sp") {
      handleSummonSp(dragPayload.spIndex, slotIdx);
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
    const next = !cwAudio.muted;
    cwAudio.updatePlayerPrefs({ muted: next });
    setMuted(next);
  };

  const toggleBgm = () => {
    const next = cwAudio.toggleArenaBgm();
    setBgmOn(next);
  };

  const isDraggingEvent = dragPayload?.kind === "hand" && dragPayload.cardType === "Event";
  const isSelectingEvent = selectedHandCard?.type === "Event";
  const isDraggingDeployable =
    (dragPayload?.kind === "hand" && dragPayload.cardType !== "Event") ||
    dragPayload?.kind === "sp";
  const isDraggingAttacker = dragPayload?.kind === "attacker";
  const activeAttacker = isDraggingAttacker ? dragPayload.instanceId : selectedAttackerId;

  const beamVfxClass =
    kiBeam?.vfx === "kamehameha"
      ? "cw-vfx-kamehameha"
      : kiBeam?.vfx === "final_flash"
        ? "cw-vfx-final-flash"
        : kiBeam?.vfx === "supernova"
          ? "cw-vfx-supernova"
          : "";

  const shockRingExtra =
    impactShock?.vfx === "pierce"
      ? "cw-vfx-ring-pierce"
      : impactShock?.vfx === "regen"
        ? "cw-vfx-ring-regen"
        : impactShock?.vfx === "shield_block"
          ? "cw-vfx-ring-shield"
          : impactShock?.vfx === "freeze_lock"
            ? "cw-vfx-ring-freeze"
            : impactShock?.vfx === "return_bounce"
              ? "cw-vfx-ring-bounce"
              : "";

  const inspectedTactics = useMemo(
    () => (inspectedCard ? analyzeCardTactics(inspectedCard) : null),
    [inspectedCard],
  );

  return (
    <div className={focusMode ? "cw-arena-focus-backdrop" : ""}>
      <div className="cw-arena-stage space-y-2">
        {focusMode && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-slate-950/90 px-3 py-1.5">
            <img
              src="/images/card-warriors-logo.png"
              alt=""
              className="h-7 w-auto object-contain"
            />
            <div className="flex items-center gap-2">
              <span className="hidden text-[11px] font-bold text-slate-300 sm:inline">
                {t("arenaShortcutsHint")}
              </span>
              <button
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setFocusMode(false);
                }}
                className="cw-btn-gold px-3 py-1 text-[11px]"
              >
                {t("hudExitFocusMode")}
              </button>
            </div>
          </div>
        )}
        {/* Spectator Mode Banner */}
        {readOnly && (
          <div className="cw-panel-accent flex items-center justify-between gap-2 px-4 py-2 text-xs">
            <span className="cw-badge-gold px-2.5 py-0.5 text-[10px] uppercase">
              {t("spectatorBadge")}
            </span>
            <span className="font-bold text-slate-200">{t("spectatorBannerDesc")}</span>
          </div>
        )}

        {/* Daily Lethal Puzzle Banner */}
        {isPuzzle && (
          <div className="cw-puzzle-banner flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="cw-badge-gold px-2 py-0.5 text-[10px] uppercase">
                  {t("puzzle.badge")}
                </span>
                <span className="text-xs font-black text-amber-200">
                  {puzzleTitle ?? t("puzzle.title")}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-100">
                {puzzleObjective ?? t("puzzle.objectiveFallback")}
              </p>
            </div>
            {onRetryPuzzle && (
              <button
                type="button"
                onClick={onRetryPuzzle}
                className="cw-btn-sky px-3 py-1.5 text-[11px]"
              >
                {t("puzzle.retryBtn")}
              </button>
            )}
          </div>
        )}

        {/* Disconnect & AFK Auto-Skip Notices */}
        {!readOnly && battle.phase === "main" && disconnected?.[oppIndex] && (
          <div className="cw-disconnect-banner">
            <span>{t("pvpOppDisconnectedBanner", { seconds: disconnectSeconds })}</span>
            {timeoutClaimable && !isMyTurn && onClaimTimeout && (
              <button
                type="button"
                onClick={onClaimTimeout}
                className="cw-btn-rose px-2.5 py-1 text-[10px]"
              >
                {t("btnClaimTimeoutWin")}
              </button>
            )}
          </div>
        )}
        {autoSkipNotice && (
          <div className="cw-autoskip-notice">
            <span>
              {autoSkipNotice === "me"
                ? t("pvpAutoSkipMeNotice", {
                    strikes: resolvedStrikes[viewerIndex],
                    max: afkStrikesToForfeit,
                  })
                : t("pvpAutoSkipOppNotice", {
                    strikes: resolvedStrikes[oppIndex],
                    max: afkStrikesToForfeit,
                  })}
            </span>
          </div>
        )}

        {/* Beginner Coach Banner (guided tutorial + early campaign levels) */}
        {coachActive && coachHidden && battle.phase !== "finished" && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setCoachHidden(false)}
              className="cw-btn-ghost px-2.5 py-1 text-[10px]"
            >
              {t("coachShow")}
            </button>
          </div>
        )}
        {tutorialStepKey &&
          !coachHidden &&
          (() => {
            const steps = [
              {
                id: "deploy",
                active:
                  tutorialStepKey === "tutStep1Deploy" || tutorialStepKey === "tutStepMoreCards",
                done: me.field.length > 0,
              },
              {
                id: "attack",
                active: tutorialStepKey === "tutStepAttack" || tutorialStepKey === "tutStepGuard",
                done: me.field.some((u) => !u.canAttack) || opp.hp < opp.maxHp,
              },
              { id: "sp", active: tutorialStepKey === "tutStepSp", done: me.spDeck.length < 5 },
              { id: "bank", active: tutorialStepKey === "tutStepBank", done: me.bankUsed },
              { id: "end", active: tutorialStepKey === "tutStepEndTurn", done: battle.turn > 1 },
            ];
            return (
              <div className="cw-tut-coach-bar space-y-2 px-3 py-2.5 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="cw-badge-lime px-2.5 py-0.5 text-[10px] uppercase">
                      {isTutorial ? t("tutorialBadge") : t("coachBadge")}
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {steps.map((st, idx) => (
                        <span
                          key={st.id}
                          className={`cw-tut-step-pill ${
                            st.active
                              ? "cw-tut-step-pill-active"
                              : st.done
                                ? "cw-tut-step-pill-done"
                                : ""
                          }`}
                        >
                          {`${idx + 1}. ${t(`tutChecklist.${st.id}`)}`}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCoachHidden(true)}
                    className="cw-btn-ghost px-2 py-0.5 text-[10px]"
                  >
                    {t("coachHide")}
                  </button>
                </div>
                <p className="text-xs font-black text-lime-100 sm:text-sm">
                  {t(`tutorial.${tutorialStepKey}`)}
                </p>
              </div>
            );
          })()}

        {/* ZERO-SCROLL PC 2-COLUMN ARENA STAGE (Board left + Optional Docked Inspector/Log right on xl+) */}
        <div
          className={`grid grid-cols-1 items-stretch gap-3 ${
            wideBoard ? "" : "xl:grid-cols-[minmax(0,1fr)_310px]"
          }`}
        >
          {/* MAIN SPLIT CRIMSON / COBALT TABLETOP ARENA */}
          <div
            data-arena-theme={arenaTheme}
            className={`cw-board cw-board-desktop-fit cw-board-mobile-fit p-1.5 sm:p-3 ${
              boardShake ? "cw-board-shake" : ""
            }`}
          >
            {spFlash && <div className="cw-sp-flash-overlay" />}
            {kiBeam && (
              <div
                key={`beam-${kiBeam.id}`}
                className={`${kiBeam.dir === "up" ? "cw-ki-beam-up" : "cw-ki-beam-down"} ${beamVfxClass}`}
              />
            )}
            {genkidamaId !== null && (
              <div key={`genki-${genkidamaId}`} className="cw-vfx-genkidama-orb" />
            )}
            {impactShock !== null && (
              <>
                <div
                  key={`shock-${impactShock.id}`}
                  className={`cw-impact-shockwave ${shockRingExtra}`}
                />
                {impactShock.vfx &&
                  impactShock.vfx !== "regen" &&
                  impactShock.vfx !== "buff_power" && (
                    <div
                      key={`slash-${impactShock.id}`}
                      className="cw-slash-streak"
                      aria-hidden="true"
                    />
                  )}
              </>
            )}
            {effectCallout && (
              <div
                key={`callout-${effectCallout.id}`}
                className="cw-effect-callout text-xs sm:text-sm"
                style={{
                  background: VFX_CALLOUT_COLORS[effectCallout.vfx].bg,
                  color: VFX_CALLOUT_COLORS[effectCallout.vfx].text,
                }}
              >
                {t(`vfx.${effectCallout.vfx}`)}
              </div>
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
                <div className="cw-comic-title text-xl text-white sm:text-2xl">
                  {spBanner.cardName}
                </div>
              </div>
            )}
            {oneShotBanner && (
              <div key={`os-${oneShotBanner.id}`} className="cw-oneshot-banner" aria-hidden="true">
                {t("vfxOneShotBanner")}
              </div>
            )}
            {popup && (
              <div key={popup.id} className="cw-damage-popup" style={{ color: popup.color }}>
                {popup.text}
              </div>
            )}
            {healMotesId !== null && (
              <div key={`hm-${healMotesId}`} className="pointer-events-none" aria-hidden="true">
                <span className="cw-heal-mote" style={{ left: "26%", animationDelay: "0ms" }} />
                <span className="cw-heal-mote" style={{ left: "42%", animationDelay: "90ms" }} />
                <span className="cw-heal-mote" style={{ left: "58%", animationDelay: "160ms" }} />
                <span className="cw-heal-mote" style={{ left: "73%", animationDelay: "60ms" }} />
              </div>
            )}
            {drawStreakId !== null && (
              <div key={`ds-${drawStreakId}`} className="cw-draw-streak" aria-hidden="true" />
            )}
            {emoteBubble && (
              <div
                key={`emote-${emoteBubble.id}`}
                className={`cw-emote-bubble ${
                  emoteBubble.seat === viewerIndex
                    ? "cw-emote-bubble-bottom"
                    : "cw-emote-bubble-top"
                }`}
              >
                {t(`emotes.${emoteBubble.emote}`)}
              </div>
            )}

            {/* FREE-ZONE EVENT CAST PORTAL (Events do NOT need any of the 5 character slots!) */}
            {isMyTurn && !busy && !activePendingTarget && (isDraggingEvent || isSelectingEvent) && (
              <div
                role="button"
                tabIndex={0}
                onDragOver={(e) => {
                  if (isDraggingEvent) {
                    e.preventDefault();
                    e.stopPropagation();
                    setOverTarget("event-portal");
                  }
                }}
                onDragLeave={() => setOverTarget(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setOverTarget(null);
                  if (dragPayload?.kind === "hand" && dragPayload.cardType === "Event") {
                    handlePlayHand(dragPayload.handIndex);
                  }
                }}
                onClick={() => {
                  if (selectedHandIdx !== null && isSelectingEvent) {
                    handlePlayHand(selectedHandIdx);
                  }
                }}
                onKeyDown={(e) => {
                  if (
                    (e.key === "Enter" || e.key === " ") &&
                    selectedHandIdx !== null &&
                    isSelectingEvent
                  ) {
                    handlePlayHand(selectedHandIdx);
                  }
                }}
                className={`cw-event-cast-dropzone text-[11px] sm:text-xs ${
                  overTarget === "event-portal" ? "cw-event-cast-dropzone-over" : ""
                }`}
              >
                {isDraggingEvent ? t("eventFreeCastZone") : t("eventFreeCastTap")}
              </div>
            )}

            {/* CENTER-SCREEN EVENT CARD SPOTLIGHT (shows both player & enemy Events + effects!) */}
            {activeEventSpotlight &&
              (() => {
                const evLocal = localizeCardForDisplay(activeEventSpotlight.card, locale);
                return (
                  <div
                    key={`evspot-${activeEventSpotlight.id}`}
                    className="cw-event-spotlight-overlay"
                    onClick={() =>
                      setEventSpotlightQueue((q) =>
                        q[0]?.id === activeEventSpotlight.id ? q.slice(1) : q,
                      )
                    }
                  >
                    <div
                      className={`cw-event-spotlight-card ${
                        activeEventSpotlight.isMe
                          ? "cw-event-spotlight-you"
                          : "cw-event-spotlight-opp"
                      }`}
                    >
                      <div className="cw-event-ring-burst" aria-hidden="true" />
                      <div className="relative z-10 flex flex-col gap-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                              activeEventSpotlight.isMe
                                ? "bg-sky-400 text-slate-950"
                                : "bg-rose-500 text-white"
                            }`}
                          >
                            {activeEventSpotlight.isMe
                              ? t("eventSpotlightYou")
                              : t("eventSpotlightOpp")}
                          </span>
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase"
                            style={{
                              background: VFX_CALLOUT_COLORS[activeEventSpotlight.vfx].bg,
                              color: VFX_CALLOUT_COLORS[activeEventSpotlight.vfx].text,
                            }}
                          >
                            {t("eventSpotlightCasting", {
                              fx: t(`vfx.${activeEventSpotlight.vfx}`),
                            })}
                          </span>
                        </div>

                        <div className="flex items-start gap-3">
                          <CwCardVisual card={activeEventSpotlight.card} size="md" />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="cw-comic-title text-base leading-tight text-amber-200 sm:text-lg">
                              {evLocal.name}
                            </div>
                            <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                              <span
                                className="rounded px-1.5 py-0.5 text-slate-950"
                                style={{
                                  backgroundColor: rarityMeta(activeEventSpotlight.card.rarity)
                                    .color,
                                }}
                              >
                                {t(`rarity.${activeEventSpotlight.card.rarity}`)}
                              </span>
                              <span className="rounded bg-white/10 px-1.5 py-0.5 text-amber-300">
                                {`${t("costShort")} ${activeEventSpotlight.card.cost}`}
                              </span>
                            </div>
                            <div className="max-h-36 space-y-1 overflow-y-auto text-[11px]">
                              {evLocal.effects.length > 0 ? (
                                evLocal.effects.map((eff, i) => (
                                  <div
                                    key={`evspot-eff-${i}`}
                                    className="space-y-1 rounded bg-white/10 p-1.5"
                                  >
                                    {eff.symbolPills.length > 0 && (
                                      <div className="flex flex-wrap gap-1">
                                        {eff.symbolPills.map((pill, pIdx) => (
                                          <CwSymbolPill
                                            key={`evspot-pill-${i}-${pIdx}`}
                                            pill={pill}
                                            size="sm"
                                          />
                                        ))}
                                      </div>
                                    )}
                                    <p className="font-semibold leading-snug text-slate-100">
                                      {eff.description}
                                    </p>
                                  </div>
                                ))
                              ) : (
                                <p className="text-slate-300">{t("noSpecialEffect")}</p>
                              )}
                            </div>
                            <div className="pt-0.5 text-right text-[10px] font-bold uppercase text-slate-400">
                              {t("eventSpotlightSkipHint")}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

            {/* TOP BAR — Opponent Zones + Prominent Custom Profile Card + Turn/Timer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5">
              <div className="flex items-center gap-1.5">
                <div className="cw-graveyard-slot flex h-10 w-8 flex-col items-center justify-center text-[10px] font-black text-lime-950">
                  <span>{opp.graveyard.length}</span>
                </div>
                <div className="relative h-10 w-8 overflow-hidden rounded border border-amber-300/70 bg-slate-950 shadow">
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

              {/* Opponent Unified Leader Target (HP attached directly underneath Profile Card / AI Image) */}
              <BoardProfileCardPreview
                player={opp}
                isOpponent
                hasGuard={oppHasGuard}
                attackable={Boolean(
                  isMyTurn && !activePendingTarget && activeAttacker && !oppHasGuard,
                )}
                dragOver={overTarget === "enemy-leader"}
                onTargetClick={() => handleAttackLeader()}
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
                onZoom={setZoomProfileCard}
              />

              {/* Turn + Arena Hazard + Circular Countdown Ring + AFK Strikes + Anti-Ragequit Timeout Claim */}
              <div className="flex flex-wrap items-center gap-1.5">
                {battle.arenaHazard && battle.arenaHazard !== "none" && (
                  <span
                    className="cw-hazard-pill"
                    style={{
                      borderColor:
                        ARENA_HAZARDS.find((h) => h.id === battle.arenaHazard)?.accent ?? "#38bdf8",
                    }}
                    title={t(`hazards.${battle.arenaHazard}.desc`)}
                  >
                    {t(`hazards.${battle.arenaHazard}.label`)}
                  </span>
                )}
                {myFactionSynergies.map((fx) => (
                  <span
                    key={`hud-fx-${fx.id}`}
                    className="hidden rounded-full border bg-slate-950/85 px-2 py-0.5 text-[9px] font-black uppercase sm:inline-flex"
                    style={{ borderColor: fx.color, color: fx.color }}
                  >
                    {`${t(`factions.${fx.id}`)} ×${fx.count}`}
                  </span>
                ))}
                <span className="rounded-lg border border-amber-400/50 bg-slate-950/80 px-2 py-1 text-[11px] font-black text-amber-300">
                  {t("hudTurn", { turn: battle.turn })}
                </span>
                {secondsLeft !== null &&
                  (() => {
                    const totalSec = Math.max(10, turnSeconds);
                    const ratio = Math.max(0, Math.min(1, secondsLeft / totalSec));
                    const r = 11;
                    const circ = 2 * Math.PI * r;
                    const offset = circ * (1 - ratio);
                    const urgent = secondsLeft <= 10;
                    const warn = !urgent && ratio <= 0.5;
                    const stroke = urgent ? "#fb7185" : warn ? "#fbbf24" : "#38bdf8";
                    return (
                      <span
                        className={`cw-turn-ring-wrap ${
                          urgent ? "cw-turn-ring-urgent" : warn ? "cw-turn-ring-warn" : ""
                        }`}
                      >
                        <svg
                          width="28"
                          height="28"
                          viewBox="0 0 28 28"
                          className="cw-turn-ring-svg"
                          aria-hidden="true"
                        >
                          <circle
                            cx="14"
                            cy="14"
                            r={r}
                            strokeWidth="3"
                            className="cw-turn-ring-track"
                          />
                          <circle
                            cx="14"
                            cy="14"
                            r={r}
                            strokeWidth="3"
                            stroke={stroke}
                            strokeDasharray={circ}
                            strokeDashoffset={offset}
                            className="cw-turn-ring-progress"
                          />
                        </svg>
                        <span className="cw-turn-ring-sec text-xs" style={{ color: stroke }}>
                          {t("hudTimerSeconds", { seconds: secondsLeft })}
                        </span>
                      </span>
                    );
                  })()}
                {(resolvedStrikes[viewerIndex] > 0 || resolvedStrikes[oppIndex] > 0) && (
                  <span className="cw-afk-badge">
                    {t("pvpAfkStrikeBadge", {
                      mine: resolvedStrikes[viewerIndex],
                      opp: resolvedStrikes[oppIndex],
                      max: afkStrikesToForfeit,
                    })}
                  </span>
                )}
                <span
                  className={`rounded-lg px-2 py-1 text-[11px] font-black uppercase ${
                    isMyTurn ? "bg-lime-400 text-slate-950" : "bg-rose-500 text-white"
                  }`}
                >
                  {isMyTurn ? t("hudYourTurn") : t("hudOpponentTurn")}
                </span>
                {timeoutClaimable && !isMyTurn && !readOnly && onClaimTimeout && (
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

            {/* OPPONENT FIELD (5 Explicit Positioned Slots 0..4) */}
            <div className="cw-field-grid grid grid-cols-5 place-items-center gap-2 rounded-xl border border-white/15 bg-black/15 p-1.5">
              {oppSlots.map((unit, slotIdx) => {
                if (!unit) {
                  return (
                    <div
                      key={`opp-empty-${slotIdx}`}
                      className="cw-field-slot-empty aspect-[5/7] w-[82px] rounded-lg border border-dashed border-white/20 bg-white/[0.03]"
                    />
                  );
                }
                const card = CARD_BY_ID.get(unit.cardId);
                if (!card) return null;
                const isAllySidePrompt = Boolean(
                  activePendingTarget &&
                  (activePendingTarget.targetSide === "ally" ||
                    activePendingTarget.targetSide === "ally_or_leader"),
                );
                const isMandatoryTarget = Boolean(
                  activePendingTarget &&
                  !isAllySidePrompt &&
                  activePendingTarget.validTargetIds.includes(unit.instanceId),
                );
                const isValidTarget =
                  isMandatoryTarget ||
                  (Boolean(activeAttacker) &&
                    !activePendingTarget &&
                    isMyTurn &&
                    (!oppHasGuard || unit.abilities.includes("Guard")));
                const activeAttackerUnit = activeAttacker
                  ? me.field.find((u) => u.instanceId === activeAttacker)
                  : undefined;
                const previewStrike =
                  activeAttackerUnit && !activePendingTarget && isValidTarget
                    ? activeAttackerUnit.attack +
                      (activeAttackerUnit.abilities.includes("Overpower") ? 1000 : 0)
                    : 0;
                const previewLabel =
                  previewStrike > 0
                    ? unit.shieldActive
                      ? t("previewShielded")
                      : previewStrike >= unit.hp
                        ? unit.hp >= unit.maxHp
                          ? t("previewOneShot")
                          : t("previewKo")
                        : `-${previewStrike}`
                    : null;
                return (
                  <div
                    key={unit.instanceId}
                    onDragOver={(e) => {
                      if (
                        !activePendingTarget &&
                        (isValidTarget ||
                          (isMyTurn &&
                            dragPayload?.kind === "hand" &&
                            dragPayload.cardType === "Event"))
                      ) {
                        e.preventDefault();
                        setOverTarget(unit.instanceId);
                      }
                    }}
                    onDragLeave={() => setOverTarget(null)}
                    onDrop={(e) => handleDropOnEnemyUnit(e, unit.instanceId)}
                    className={`relative flex w-full justify-center ${
                      coachFocus === "tutStepGuard" && unit.abilities.includes("Guard")
                        ? "cw-coach-glow"
                        : ""
                    } ${
                      lungingId === unit.instanceId ? "cw-anim-lunge-down" : ""
                    } ${deployedId === unit.instanceId ? "cw-anim-deploy" : ""} ${
                      hitFlashId === unit.instanceId ? "cw-anim-hit-flash" : ""
                    } ${buffFlashId === unit.instanceId ? "cw-anim-buff-aura" : ""} ${
                      healFlashId === unit.instanceId ? "cw-anim-heal-surge" : ""
                    } ${atkBuffFlashId === unit.instanceId ? "cw-anim-atk-surge" : ""} ${
                      isMandatoryTarget ? "cw-target-mandatory-unit" : ""
                    } ${
                      overTarget === unit.instanceId
                        ? "scale-105 rounded-lg ring-2 ring-amber-300"
                        : ""
                    }`}
                  >
                    {previewLabel && (
                      <span
                        className={`cw-damage-preview-pill ${
                          previewLabel === t("previewOneShot") || previewLabel === t("previewKo")
                            ? "cw-damage-preview-lethal"
                            : ""
                        }`}
                      >
                        {previewLabel}
                      </span>
                    )}
                    <CwCardVisual
                      card={card}
                      unit={unit}
                      size="sm"
                      guardTarget={isValidTarget}
                      badgeText={isMandatoryTarget ? t("hudTargetBadge") : null}
                      onClick={() => handleUnitClick(oppIndex, unit.instanceId)}
                      onMouseEnter={() => setInspectedCard(card)}
                    />
                    {deployPillarId === unit.instanceId && (
                      <div className="cw-deploy-pillar" aria-hidden="true" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* CENTER ACTION STRIP + MANDATORY TARGET PROMPT + ATTACK ALL + END TURN RING */}
            <div className="my-1 flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-100">
                {activePendingTarget && (
                  <span
                    className={`animate-pulse rounded-lg border-2 border-amber-300 px-3 py-1.5 text-white shadow-lg ${
                      activePendingTarget.targetSide === "ally" ||
                      activePendingTarget.targetSide === "ally_or_leader"
                        ? "bg-emerald-600 shadow-emerald-600/50"
                        : "bg-rose-600 shadow-rose-600/50"
                    }`}
                  >
                    {activePendingTarget.targetSide === "ally_or_leader"
                      ? t("hudMandatoryAllyOrLeaderPrompt", {
                          summary: localizePendingTargetSummary(
                            activePendingTarget.summary,
                            locale,
                          ),
                        })
                      : activePendingTarget.targetSide === "ally"
                        ? t("hudMandatoryAllyTargetPrompt", {
                            summary: localizePendingTargetSummary(
                              activePendingTarget.summary,
                              locale,
                            ),
                          })
                        : t("hudMandatoryTargetPrompt", {
                            summary: localizePendingTargetSummary(
                              activePendingTarget.summary,
                              locale,
                            ),
                          })}
                  </span>
                )}
                {!activePendingTarget && activeAttacker && (
                  <span className="rounded-lg bg-amber-400 px-3 py-1 text-slate-950">
                    {oppHasGuard ? t("hudMustAttackGuard") : t("hudChooseAttackTarget")}
                  </span>
                )}
                {!activePendingTarget && selectedHandCard && (
                  <span className="rounded-lg bg-sky-400 px-3 py-1 text-slate-950">
                    {selectedHandCard.type === "Event"
                      ? t("hudCastEventPrompt", {
                          name: localizeCardForDisplay(selectedHandCard, locale).name,
                        })
                      : t("hudChooseSlotPrompt", {
                          name: localizeCardForDisplay(selectedHandCard, locale).name,
                        })}
                  </span>
                )}
                {!activePendingTarget && selectedSpCard && (
                  <span className="rounded-lg bg-amber-400 px-3 py-1 text-slate-950">
                    {t("hudChooseSlotPrompt", {
                      name: localizeCardForDisplay(selectedSpCard, locale).name,
                    })}
                  </span>
                )}
                {!activePendingTarget &&
                  !activeAttacker &&
                  !selectedHandCard &&
                  !selectedSpCard &&
                  isMyTurn && (
                    <span className="hidden rounded-lg bg-slate-950/65 px-2.5 py-1 text-[11px] text-slate-200 sm:inline">
                      {t("dragDropHint")}
                    </span>
                  )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!activePendingTarget &&
                  !oppHasGuard &&
                  isMyTurn &&
                  readyLeaderAttackers.length >= 2 && (
                    <button
                      type="button"
                      onClick={handleAttackAllLeader}
                      disabled={busy || attackAllQueue.length > 0}
                      className="cw-btn-rose px-3 py-1.5 text-xs"
                    >
                      {t("hudAttackAllBtn", { count: readyLeaderAttackers.length })}
                    </button>
                  )}
                {!activePendingTarget && activeAttacker && !oppHasGuard && isMyTurn && (
                  <button
                    type="button"
                    onClick={() => handleAttackLeader()}
                    disabled={busy}
                    className="cw-btn-rose px-3 py-1.5 text-xs"
                  >
                    {t("hudDirectAttackBtn")}
                  </button>
                )}
                {!activePendingTarget && selectedHandIdx !== null && selectedHandCard && (
                  <button
                    type="button"
                    onClick={() => handlePlayHand(selectedHandIdx)}
                    disabled={!isMyTurn || busy || me.energy < selectedHandCard.cost}
                    className="cw-btn-lime px-3.5 py-1.5 text-xs"
                  >
                    {t("hudPlaySelected")}
                  </button>
                )}
                {!activePendingTarget && selectedSpIdx !== null && selectedSpCard && (
                  <button
                    type="button"
                    onClick={() => handleSummonSp(selectedSpIdx)}
                    disabled={!isMyTurn || busy || !canSummonSpCard(me, selectedSpCard)}
                    className="cw-btn-gold px-3.5 py-1.5 text-xs"
                  >
                    {t("hudSummonSpSelected")}
                  </button>
                )}
                {!readOnly && (
                  <div className="relative">
                    {coachFocus === "tutStepEndTurn" && (
                      <span className="cw-tut-pointer">{t("tutPointer.endTurn")}</span>
                    )}
                    <button
                      type="button"
                      onClick={handleEndTurnClick}
                      disabled={!isMyTurn || busy || Boolean(activePendingTarget)}
                      className={`cw-end-turn-btn text-xs ${coachFocus === "tutStepEndTurn" ? "cw-coach-glow" : ""} ${
                        isMyTurn && !busy && !activePendingTarget && endTurnWarnings.length === 0
                          ? "cw-end-turn-btn-ready"
                          : ""
                      }`}
                    >
                      {t("hudEndTurn")}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* PLAYER FIELD (5 Explicit Positioned Slots 0..4 — Drop or Tap Exact Column!) */}
            <div
              onDragOver={(e) => {
                if (isMyTurn && !activePendingTarget && (isDraggingDeployable || isDraggingEvent)) {
                  e.preventDefault();
                  setOverTarget("player-field");
                }
              }}
              onDragLeave={() => setOverTarget(null)}
              onDrop={(e) => handleDropOnPlayerSlot(e)}
              className={`cw-field-grid grid grid-cols-5 place-items-center gap-2 rounded-xl border border-white/15 bg-black/15 p-1.5 transition ${
                overTarget === "player-field"
                  ? "cw-drop-zone-over"
                  : isDraggingDeployable && isMyTurn && !activePendingTarget
                    ? "cw-drop-zone-active"
                    : ""
              }`}
            >
              {meSlots.map((unit, slotIdx) => {
                if (!unit) {
                  const canPlaceHere =
                    isMyTurn &&
                    !busy &&
                    !activePendingTarget &&
                    !isDraggingEvent &&
                    !isSelectingEvent &&
                    (isDraggingDeployable ||
                      (selectedHandIdx !== null && selectedHandCard?.type !== "Event") ||
                      selectedSpIdx !== null);
                  const isSlotHovered = overTarget === `player-slot-${slotIdx}`;
                  return (
                    <div
                      key={`me-empty-${slotIdx}`}
                      onDragOver={(e) => {
                        if (isMyTurn && !activePendingTarget && isDraggingDeployable) {
                          e.preventDefault();
                          e.stopPropagation();
                          setOverTarget(`player-slot-${slotIdx}`);
                        }
                      }}
                      onDragLeave={() => setOverTarget(null)}
                      onDrop={(e) => handleDropOnPlayerSlot(e, slotIdx)}
                      onClick={() => {
                        if (!canPlaceHere) return;
                        if (selectedHandIdx !== null && selectedHandCard) {
                          handlePlayHand(selectedHandIdx, undefined, slotIdx);
                        } else if (selectedSpIdx !== null) {
                          handleSummonSp(selectedSpIdx, slotIdx);
                        }
                      }}
                      className={`cw-field-slot-empty flex aspect-[5/7] w-[82px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-sky-200/30 bg-white/[0.04] text-center text-[10px] font-bold text-sky-100/60 transition ${
                        canPlaceHere
                          ? "cw-slot-selectable cursor-pointer"
                          : coachDeployPulse && isMyTurn && !busy
                            ? "cw-coach-slot"
                            : ""
                      } ${isSlotHovered ? "cw-slot-drop-hover" : ""}`}
                    >
                      {canPlaceHere && (
                        <>
                          {coachActive && !coachHidden && slotIdx === 2 && (
                            <span className="cw-tut-pointer">{t("tutPointer.placeHere")}</span>
                          )}
                          <span className="rounded bg-slate-950/75 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                            {`#${slotIdx + 1}`}
                          </span>
                          <span className="px-1 text-[9px] font-black text-amber-100">
                            {t("dropSlotLabel")}
                          </span>
                        </>
                      )}
                    </div>
                  );
                }
                const card = CARD_BY_ID.get(unit.cardId);
                if (!card) return null;
                const isMandatoryAllyTarget = Boolean(
                  activePendingTarget &&
                  (activePendingTarget.targetSide === "ally" ||
                    activePendingTarget.targetSide === "ally_or_leader") &&
                  activePendingTarget.validTargetIds.includes(unit.instanceId),
                );
                const isEventDragOverAlly = Boolean(
                  !activePendingTarget &&
                  isMyTurn &&
                  dragPayload?.kind === "hand" &&
                  dragPayload.cardType === "Event" &&
                  overTarget === unit.instanceId,
                );
                const readyToStrike =
                  isMyTurn && !activePendingTarget && unit.canAttack && unit.attacksRemaining > 0;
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
                    onDragOver={(e) => {
                      if (
                        !activePendingTarget &&
                        isMyTurn &&
                        dragPayload?.kind === "hand" &&
                        dragPayload.cardType === "Event"
                      ) {
                        e.preventDefault();
                        e.stopPropagation();
                        setOverTarget(unit.instanceId);
                      }
                    }}
                    onDragLeave={() => setOverTarget(null)}
                    onDrop={(e) => handleDropOnPlayerUnit(e, unit.instanceId)}
                    onDragEnd={() => {
                      setDragPayload(null);
                      setOverTarget(null);
                    }}
                    className={`relative flex w-full justify-center ${
                      readyToStrike &&
                      (coachFocus === "tutStepAttack" || coachFocus === "tutStepGuard")
                        ? "cw-coach-glow"
                        : ""
                    } ${
                      lungingId === unit.instanceId ? "cw-anim-lunge-up" : ""
                    } ${deployedId === unit.instanceId ? "cw-anim-deploy" : ""} ${
                      hitFlashId === unit.instanceId ? "cw-anim-hit-flash" : ""
                    } ${buffFlashId === unit.instanceId ? "cw-anim-buff-aura" : ""} ${
                      healFlashId === unit.instanceId ? "cw-anim-heal-surge" : ""
                    } ${atkBuffFlashId === unit.instanceId ? "cw-anim-atk-surge" : ""} ${
                      isMandatoryAllyTarget ? "cw-target-mandatory-ally" : ""
                    } ${
                      isEventDragOverAlly
                        ? "scale-105 rounded-lg ring-4 ring-lime-400 shadow-lg shadow-lime-400/50"
                        : ""
                    }`}
                  >
                    {readyToStrike && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={(e) => {
                          e.stopPropagation();
                          cwAudio.playClick();
                          handleUnitClick(viewerIndex, unit.instanceId);
                        }}
                        className={`cw-ready-attack-btn ${
                          selectedAttackerId === unit.instanceId ? "cw-ready-attack-btn-active" : ""
                        }`}
                      >
                        {unit.attacksRemaining >= 2
                          ? t("hudAttackBtnMulti", { count: unit.attacksRemaining })
                          : t("hudAttackBtn")}
                      </button>
                    )}
                    {readyToStrike &&
                      !selectedAttackerId &&
                      (coachFocus === "tutStepAttack" || coachFocus === "tutStepGuard") && (
                        <span className="cw-tut-pointer cw-tut-pointer-raised">
                          {t("tutPointer.attack")}
                        </span>
                      )}
                    <CwCardVisual
                      card={card}
                      unit={unit}
                      size="sm"
                      playable={readyToStrike || isMandatoryAllyTarget}
                      selected={selectedAttackerId === unit.instanceId}
                      badgeText={isMandatoryAllyTarget ? t("hudTargetAllyBadge") : null}
                      onClick={() => handleUnitClick(viewerIndex, unit.instanceId)}
                      onMouseEnter={() => setInspectedCard(card)}
                    />
                    {deployPillarId === unit.instanceId && (
                      <div className="cw-deploy-pillar" aria-hidden="true" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* BOTTOM HUD — Symbols + Energy | Player Custom Profile Card + Hand | SP + Deck + Controls */}
            <div className="mt-1.5 grid grid-cols-1 items-end gap-2 lg:grid-cols-[164px_minmax(0,1fr)_212px]">
              {/* Left: 4 Symbol Counters + Golden Energy Wheel + Energy Bank */}
              <div className="flex min-w-0 flex-row items-center justify-between gap-2 lg:flex-col lg:items-stretch">
                <div className="grid grid-cols-2 gap-1">
                  {SYMBOLS.map((symKey) => {
                    const sm = symbolMeta(symKey);
                    const iconSrc = symbolIconUrl(symKey);
                    return (
                      <div
                        key={symKey}
                        className="flex items-center gap-1 rounded-md border border-white/25 bg-slate-950/75 px-1.5 py-0.5 text-[11px] font-black"
                      >
                        {iconSrc ? (
                          <img
                            src={iconSrc}
                            alt=""
                            className="h-4 w-4 shrink-0 rounded border border-white/40 object-contain"
                          />
                        ) : (
                          <span
                            className="flex h-4 w-4 items-center justify-center rounded text-[10px] text-white"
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

                <div className="flex items-center gap-2">
                  <div className="cw-energy-wheel shrink-0">
                    <span className="text-lg font-black leading-none sm:text-xl">
                      {`${me.energy}/${me.maxEnergy}`}
                    </span>
                    <span className="mt-0.5 text-[8px] font-black uppercase tracking-wider">
                      {t("hudEnergy")}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={
                      !isMyTurn ||
                      busy ||
                      Boolean(activePendingTarget) ||
                      me.bankUsed ||
                      me.bankEnergy <= 0
                    }
                    onClick={() => onAction({ type: "release_bank" })}
                    className={`cw-bank-diamond ${coachFocus === "tutStepBank" ? "cw-coach-glow" : ""} flex h-12 w-14 flex-col items-center justify-center p-1 ${
                      isMyTurn && !busy && !activePendingTarget && !me.bankUsed && me.bankEnergy > 0
                        ? "cw-bank-ready"
                        : ""
                    }`}
                  >
                    <span className="text-lg font-black leading-none">{me.bankEnergy}</span>
                    <span className="text-[8px] font-black uppercase">{t("hudBank")}</span>
                  </button>
                </div>
              </div>

              {/* Center: Player Unified Leader Card (HP attached directly below Profile Card) + Hand */}
              <div className="flex min-w-0 flex-col items-center gap-1.5">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <BoardProfileCardPreview
                    player={me}
                    isOpponent={false}
                    healable={Boolean(
                      isMyTurn &&
                      activePendingTarget?.targetSide === "ally_or_leader" &&
                      activePendingTarget.validTargetIds.includes(LEADER_TARGET_ID),
                    )}
                    onTargetClick={() => {
                      if (
                        isMyTurn &&
                        activePendingTarget?.targetSide === "ally_or_leader" &&
                        activePendingTarget.validTargetIds.includes(LEADER_TARGET_ID)
                      ) {
                        cwAudio.playHealBuff();
                        onAction({
                          type: "select_effect_target",
                          targetInstanceId: LEADER_TARGET_ID,
                        });
                      }
                    }}
                    onZoom={setZoomProfileCard}
                  />
                  <span className="rounded-full border border-white/25 bg-slate-950/75 px-2 py-0.5 text-[10px] font-black text-amber-200">
                    {t("hudHandCount", { count: me.hand.length })}
                  </span>
                </div>

                <div className="relative w-full max-w-full">
                  {handOverflow.left && (
                    <button
                      type="button"
                      onClick={() => scrollHandBy(-1)}
                      aria-label={t("hudScrollLeft")}
                      className="cw-hand-scroll-btn cw-hand-scroll-btn-left"
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M15 18l-6-6 6-6" />
                      </svg>
                    </button>
                  )}
                  <div
                    ref={handScrollRef}
                    onScroll={updateHandOverflow}
                    className={`cw-hand-scroll-track w-full max-w-full overflow-x-auto px-1 pb-1 pt-2 ${
                      me.hand.length >= 8
                        ? "cw-hand-compact-8"
                        : me.hand.length >= 6
                          ? "cw-hand-compact-6"
                          : ""
                    }`}
                  >
                    <div className="mx-auto flex w-max min-w-0 items-end justify-start gap-1 sm:gap-1.5">
                      {me.hand.map((cardId, idx) => {
                        const card = CARD_BY_ID.get(cardId);
                        if (!card) return null;
                        const affordable =
                          isMyTurn && !activePendingTarget && me.energy >= card.cost;
                        const isSelected = selectedHandIdx === idx;
                        return (
                          <div
                            key={`hand-${idx}-${cardId}`}
                            draggable={affordable && !busy}
                            onDragStart={() => {
                              if (affordable) {
                                setDragPayload({
                                  kind: "hand",
                                  handIndex: idx,
                                  cardType: card.type,
                                });
                                setInspectedCard(card);
                              }
                            }}
                            onDragEnd={() => {
                              setDragPayload(null);
                              setOverTarget(null);
                            }}
                            onDoubleClick={() => {
                              if (!isMyTurn || !affordable || busy) return;
                              handlePlayHand(idx);
                            }}
                            className={`relative cw-hand-card-wrap w-[92px] shrink-0 ${
                              affordable && coachDeployPulse && selectedHandIdx === null
                                ? "cw-coach-glow"
                                : ""
                            }`}
                          >
                            {affordable &&
                              coachDeployPulse &&
                              selectedHandIdx === null &&
                              idx ===
                                me.hand.findIndex(
                                  (hid) => (CARD_BY_ID.get(hid)?.cost ?? 99) <= me.energy,
                                ) && (
                                <span className="cw-tut-pointer">{t("tutPointer.playCard")}</span>
                              )}
                            {(() => {
                              const readiness = computeHandReadiness(card, me);
                              if (!readiness) return null;
                              return (
                                <span
                                  className={`pointer-events-none absolute -top-2 right-0.5 z-20 rounded px-1 py-0.5 text-[8px] font-black uppercase shadow ${
                                    readiness.ready
                                      ? "bg-emerald-400 text-slate-950"
                                      : "bg-slate-800/95 text-amber-200 ring-1 ring-amber-400/50"
                                  }`}
                                >
                                  {readiness.ready ? t("handReadyOk") : readiness.label}
                                </span>
                              );
                            })()}
                            <CwCardVisual
                              card={card}
                              size="sm"
                              playable={affordable}
                              selected={isSelected}
                              dimmed={!readOnly && !affordable}
                              onMouseEnter={() => setInspectedCard(card)}
                              onClick={() => {
                                setInspectedCard(card);
                                if (!isMyTurn || !affordable) return;
                                if (isSelected) {
                                  handlePlayHand(idx);
                                } else {
                                  setSelectedAttackerId(null);
                                  setSelectedSpIdx(null);
                                  setSelectedHandIdx(idx);
                                }
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  {handOverflow.right && (
                    <button
                      type="button"
                      onClick={() => scrollHandBy(1)}
                      aria-label={t("hudScrollRight")}
                      className="cw-hand-scroll-btn cw-hand-scroll-btn-right"
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M9 18l6-6-6-6" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>

              {/* Right: SP Deck + Main Deck + Graveyard + Audio/BGM/Forfeit */}
              <div className="flex min-w-0 flex-col items-stretch gap-1.5 lg:items-end">
                <div className="flex w-full items-center justify-start gap-1 overflow-x-auto pb-0.5 lg:justify-end">
                  {me.spDeck.map((spId, idx) => {
                    const spCard = CARD_BY_ID.get(spId);
                    if (!spCard) return null;
                    const canSp =
                      isMyTurn && !busy && !activePendingTarget && canSummonSpCard(me, spCard);
                    const isSpSelected = selectedSpIdx === idx;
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
                        className={`relative shrink-0 ${
                          canSp ? "cw-sp-ready-halo" : ""
                        } ${canSp && coachFocus === "tutStepSp" ? "cw-coach-glow" : ""}`}
                      >
                        {canSp && coachFocus === "tutStepSp" && (
                          <span className="cw-tut-pointer">{t("tutPointer.spSummon")}</span>
                        )}
                        <CwCardVisual
                          card={spCard}
                          size="xs"
                          playable={canSp}
                          selected={isSpSelected}
                          dimmed={!readOnly && !canSp}
                          badgeText={t("spBadge")}
                          onMouseEnter={() => setInspectedCard(spCard)}
                          onClick={() => {
                            setInspectedCard(spCard);
                            if (!canSp) return;
                            if (isSpSelected) {
                              handleSummonSp(idx);
                            } else {
                              setSelectedAttackerId(null);
                              setSelectedHandIdx(null);
                              setSelectedSpIdx(idx);
                            }
                          }}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 lg:flex-col lg:items-end">
                  <div className="flex items-center gap-1.5">
                    <div className="relative h-11 w-8 overflow-hidden rounded border border-amber-300/70 bg-slate-950 shadow">
                      <img
                        src={sleeveUrl(me.sleeve)}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-0 right-0 rounded-tl bg-slate-950/90 px-1 text-[9px] font-black text-amber-300">
                        {me.deck.length}
                      </span>
                    </div>
                    <div className="cw-graveyard-slot flex h-11 w-8 flex-col items-center justify-center text-xs font-black text-lime-950">
                      <span>{me.graveyard.length}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-1">
                    {isAdmin && !readOnly && onAdminCheat && battle.phase === "main" && (
                      <CwAdminCheatDrawer busy={busy} onCheat={onAdminCheat} />
                    )}
                    <button
                      type="button"
                      disabled={!inspectedCard}
                      onClick={() => {
                        cwAudio.playClick();
                        setMobileInspectOpen(true);
                      }}
                      className="cw-btn-sky inline-flex px-2 py-1 text-[10px] sm:hidden"
                    >
                      {t("mobileInspectBtn")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        cwAudio.playClick();
                        setWideBoard((v) => !v);
                      }}
                      className={`hidden px-2 py-1 text-[10px] xl:inline-flex ${
                        wideBoard ? "cw-btn-lime" : "cw-btn-ghost"
                      }`}
                    >
                      {wideBoard ? t("hudShowSidebar") : t("hudWideBoard")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        cwAudio.playClick();
                        setFocusMode((v) => !v);
                      }}
                      className={`px-2 py-1 text-[10px] ${focusMode ? "cw-btn-gold" : "cw-btn-ghost"}`}
                    >
                      {focusMode ? t("hudExitFocusMode") : t("hudFocusMode")}
                    </button>
                    <button
                      type="button"
                      onClick={toggleFirstSeen}
                      className={`px-2 py-1 text-[10px] ${
                        firstSeenEnabled ? "cw-btn-lime" : "cw-btn-ghost"
                      }`}
                    >
                      {firstSeenEnabled ? t("firstSeenToggleOn") : t("firstSeenToggleOff")}
                    </button>
                    <button
                      type="button"
                      onClick={toggleBgm}
                      className={`px-2 py-1 text-[10px] ${bgmOn ? "cw-btn-sky" : "cw-btn-ghost"}`}
                    >
                      {bgmOn ? t("hudBgmOn") : t("hudBgmOff")}
                    </button>
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="cw-btn-ghost px-2 py-1 text-[10px]"
                    >
                      {muted ? t("hudSoundOff") : t("hudSoundOn")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        cwAudio.playClick();
                        setSettingsOpen(true);
                      }}
                      className="cw-btn-gold inline-flex items-center gap-1 px-2 py-1 text-[10px]"
                      aria-label={t("arenaSettings.btnLabel")}
                      title={t("arenaSettings.btnLabel")}
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="3" />
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                      </svg>
                    </button>
                    {isPvp && !readOnly && onSendEmote && (
                      <div className="flex flex-wrap justify-end gap-1 pt-0.5">
                        {BATTLE_EMOTES.map((em) => (
                          <button
                            key={em.id}
                            type="button"
                            disabled={emoteCooldown}
                            onClick={() => {
                              setEmoteCooldown(true);
                              onSendEmote(em.id);
                              setTimeout(() => setEmoteCooldown(false), 3000);
                            }}
                            style={{ borderColor: em.color }}
                            className="rounded-md border bg-slate-950/85 px-1.5 py-0.5 text-[9px] font-black text-white transition hover:brightness-125 disabled:opacity-40"
                          >
                            {t(`emotes.${em.id}`)}
                          </button>
                        ))}
                      </div>
                    )}
                    {battle.phase === "main" && !readOnly && (
                      <button
                        type="button"
                        onClick={() => onAction({ type: "forfeit" })}
                        className="cw-btn-rose px-2 py-1 text-[10px]"
                      >
                        {t("hudForfeit")}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* VICTORY / DEFEAT OVERLAY WITH REPLAY BUTTON */}
            {battle.phase === "finished" && (
              <div className="absolute inset-0 z-40 flex items-center justify-center overflow-hidden bg-slate-950/82 p-4 backdrop-blur-sm">
                {battle.winner === viewerIndex && (
                  <div className="cw-victory-rays" aria-hidden="true" />
                )}
                <div className="cw-modal-pop relative z-10 max-w-md rounded-2xl border-2 border-amber-400 bg-slate-900 p-6 text-center shadow-2xl">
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
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {battle.winner === viewerIndex && onNextLevel && (
                      <button
                        type="button"
                        onClick={onNextLevel}
                        className="cw-btn-lime px-5 py-2 text-xs"
                      >
                        {nextLevelLabel ?? t("btnNextLevel")}
                      </button>
                    )}
                    {onRematch && isPvp && (
                      <button
                        type="button"
                        onClick={onRematch}
                        className="cw-btn-lime px-5 py-2 text-xs"
                      >
                        {t("btnRematch")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setReplayStep(0);
                        setReplayOpen(true);
                      }}
                      className="cw-btn-sky px-4 py-2 text-xs"
                    >
                      {t("btnWatchReplay")}
                    </button>
                    {onExit && (
                      <button
                        type="button"
                        onClick={onExit}
                        className="cw-btn-gold px-5 py-2 text-xs"
                      >
                        {t("hudReturnLobby")}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* DOCKED SIDEBAR ON XL+ (Card Inspector with Colored Symbol Pills + Live Battle Feed) */}
          {!wideBoard && (
            <aside className="hidden flex-col gap-2.5 sm:flex xl:max-h-[calc(100dvh-108px)]">
              {/* Card Detail Inspector */}
              <div className="cw-inspector-panel flex flex-col gap-2.5 p-3">
                {inspectedCard && localizedInspected ? (
                  <>
                    <div className="flex items-start gap-2.5">
                      <CwCardVisual card={inspectedCard} size="xs" />
                      <div className="min-w-0 flex-1">
                        <div className="rounded-lg bg-[#ff7b1c] px-2.5 py-1 text-center font-black text-slate-950">
                          <div className="truncate text-xs">{localizedInspected.name}</div>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-bold">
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
                            <CwAbilityPill key={ab} ability={ab} size="xs" />
                          ))}
                        </div>
                      </div>
                    </div>

                    {localizedInspected.spSummonPills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200">
                        <span>{t("spSummonGuideLabel")}</span>
                        {localizedInspected.spSummonPills.map((pill, idx) => (
                          <CwSymbolPill key={`sp-pill-${idx}`} pill={pill} size="sm" />
                        ))}
                        <span className="text-amber-300">
                          {t("spSummonCostHint", { cost: inspectedCard.cost })}
                        </span>
                      </div>
                    )}

                    <div className="max-h-44 space-y-1.5 overflow-y-auto text-[11px] text-slate-200">
                      {localizedInspected.effects.length > 0 ? (
                        localizedInspected.effects.map((eff, i) => (
                          <div
                            key={`${inspectedCard.id}-eff-${i}`}
                            className="space-y-1 rounded bg-white/5 p-1.5"
                          >
                            <div className="flex flex-wrap items-center gap-1">
                              {eff.trigger && (
                                <span className="rounded bg-orange-500/90 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                                  {eff.trigger}
                                </span>
                              )}
                              {eff.symbolPills.map((pill, pIdx) => (
                                <CwSymbolPill key={`eff-pill-${i}-${pIdx}`} pill={pill} size="sm" />
                              ))}
                              {eff.requirements && (
                                <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[9px] font-bold text-sky-200">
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

                    {inspectedTactics && (
                      <div className="space-y-1 rounded-lg border border-emerald-400/35 bg-emerald-950/35 p-2 text-[10px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black uppercase text-emerald-300">
                            {t("tacticsStrengthLabel")}
                          </span>
                          <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-black text-amber-300">
                            {t("tacticsRatingBadge", { score: inspectedTactics.powerRating })}
                          </span>
                        </div>
                        <p className="font-semibold text-emerald-100">
                          {t(inspectedTactics.strengthKey)}
                        </p>
                        <div className="font-black uppercase text-sky-300">
                          {t("tacticsUtilityLabel")}
                        </div>
                        <p className="font-semibold text-sky-100">
                          {t(inspectedTactics.utilityKey)}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="py-4 text-center text-xs font-bold text-slate-400">
                    {t("inspectorEmptyHint")}
                  </p>
                )}
              </div>

              {/* Live Combat Feed */}
              <div className="cw-panel-card flex min-h-0 flex-1 flex-col p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-amber-300">
                    {t("hudBattleLogTitle")}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {battle.events.length}
                  </span>
                </div>
                <div className="max-h-52 flex-1 space-y-1 overflow-y-auto pr-1 text-[11px] text-slate-300 xl:max-h-none">
                  {battle.events.toReversed().map((ev) => (
                    <div key={ev.seq} className="border-b border-white/5 pb-1">
                      {localizeBattleEventSummary(ev, battle, locale)}
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          )}
        </div>

        {/* FIRST-TIME SEEN CARD SHOWCASE (saved per member in PostgreSQL) */}
        {activeFirstSeen &&
          (() => {
            const fsCard = activeFirstSeen.card;
            const fsLocal = localizeCardForDisplay(fsCard, locale);
            const fsTactics = analyzeCardTactics(fsCard);
            const dismiss = () =>
              setFirstSeenQueue((q) => (q[0]?.id === activeFirstSeen.id ? q.slice(1) : q));
            return (
              <div
                key={`firstseen-${activeFirstSeen.id}`}
                className="cw-first-seen-overlay"
                onClick={dismiss}
              >
                <div className="cw-first-seen-card space-y-3" onClick={(e) => e.stopPropagation()}>
                  <div className="cw-first-seen-shine" aria-hidden="true" />
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/35 pb-2">
                    <span className="cw-badge-lime px-2.5 py-0.5 text-[10px] uppercase">
                      {t("firstSeenBadge")}
                    </span>
                    <div className="flex items-center gap-2">
                      {firstSeenCountdown !== null && (
                        <span className="text-[10px] font-bold text-slate-300">
                          {t("firstSeenAutoClose", { seconds: firstSeenCountdown })}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={dismiss}
                        className="cw-btn-gold px-3 py-1 text-[11px]"
                      >
                        {t("firstSeenDismiss")}
                      </button>
                    </div>
                  </div>

                  <div className="relative z-10 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                    <CwCardVisual card={fsCard} size="md" />
                    <div className="w-full min-w-0 flex-1 space-y-2">
                      <div className="rounded-lg bg-[#ff7b1c] px-2.5 py-1 text-center font-black text-slate-950">
                        <div className="text-sm leading-tight">{fsLocal.name}</div>
                      </div>
                      <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                        <span className="rounded bg-slate-950 px-1.5 py-0.5 text-slate-200">
                          {`#${fsCard.id}`}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-slate-950"
                          style={{ backgroundColor: rarityMeta(fsCard.rarity).color }}
                        >
                          {t(`rarity.${fsCard.rarity}`)}
                        </span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-amber-300">
                          {`${t("costShort")} ${fsCard.cost}`}
                        </span>
                        {typeof fsCard.attack === "number" && (
                          <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-rose-200">
                            {`${t("statAtkLabel")} ${fsCard.attack}`}
                          </span>
                        )}
                        {typeof fsCard.hp === "number" && (
                          <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-emerald-200">
                            {`${t("statHpLabel")} ${fsCard.hp}`}
                          </span>
                        )}
                        {fsCard.abilities.map((ab) => (
                          <CwAbilityPill key={`fs-ab-${ab}`} ability={ab} size="xs" />
                        ))}
                      </div>

                      <div className="max-h-40 space-y-1.5 overflow-y-auto text-[11px] text-slate-200">
                        {fsLocal.effects.length > 0 ? (
                          fsLocal.effects.map((eff, i) => (
                            <div key={`fs-eff-${i}`} className="space-y-1 rounded bg-white/5 p-1.5">
                              <div className="flex flex-wrap items-center gap-1">
                                {eff.trigger && (
                                  <span className="rounded bg-orange-500/90 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                                    {eff.trigger}
                                  </span>
                                )}
                                {eff.symbolPills.map((pill, pIdx) => (
                                  <CwSymbolPill
                                    key={`fs-pill-${i}-${pIdx}`}
                                    pill={pill}
                                    size="sm"
                                  />
                                ))}
                                {eff.requirements && (
                                  <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[9px] font-bold text-sky-200">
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

                      <div className="rounded-lg border border-emerald-400/35 bg-emerald-950/35 p-2 text-[10px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black uppercase text-emerald-300">
                            {t("tacticsStrengthLabel")}
                          </span>
                          <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-black text-amber-300">
                            {t("tacticsRatingBadge", { score: fsTactics.powerRating })}
                          </span>
                        </div>
                        <p className="font-semibold text-emerald-100">{t(fsTactics.strengthKey)}</p>
                      </div>

                      <p className="text-[10px] font-bold text-sky-300/90">
                        {t("firstSeenSavedHint")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

        {/* End-Turn Confirmation Modal when player still has usable energy or actions */}
        {confirmEndTurnOpen && endTurnWarnings.length > 0 && (
          <div className="cw-end-turn-confirm-overlay" onClick={() => setConfirmEndTurnOpen(false)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t("hudEndTurnConfirmTitle")}
              className="cw-end-turn-confirm-card cw-modal-pop space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="cw-comic-title text-lg text-amber-300">
                {t("hudEndTurnConfirmTitle")}
              </h3>
              <ul className="space-y-1.5 text-xs font-bold text-slate-100">
                {endTurnWarnings.map((msg, idx) => (
                  <li
                    key={`etw-${idx}`}
                    className="rounded-lg border border-amber-400/35 bg-amber-950/35 px-3 py-2"
                  >
                    {msg}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    cwAudio.playClick();
                    setConfirmEndTurnOpen(false);
                  }}
                  className="cw-btn-ghost px-4 py-2 text-xs"
                >
                  {t("hudEndTurnConfirmCancel")}
                </button>
                <button
                  type="button"
                  onClick={executeEndTurn}
                  disabled={!isMyTurn || busy || Boolean(activePendingTarget)}
                  className="cw-btn-rose px-4 py-2 text-xs"
                >
                  {t("hudEndTurnConfirmProceed")}
                </button>
              </div>
            </div>
          </div>
        )}

        <CwArenaSettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          isAdmin={isAdmin}
          muted={muted}
          onToggleMute={toggleMute}
          bgmOn={bgmOn}
          onToggleBgm={toggleBgm}
          firstSeenEnabled={firstSeenEnabled}
          onToggleFirstSeen={toggleFirstSeen}
          focusMode={focusMode}
          onToggleFocusMode={() => {
            cwAudio.playClick();
            setFocusMode((v) => !v);
          }}
          wideBoard={wideBoard}
          onToggleWideBoard={() => {
            cwAudio.playClick();
            setWideBoard((v) => !v);
          }}
        />

        {/* Mobile Card Quick-Inspect Bottom Sheet (phone parity with desktop inspector) */}
        {mobileInspectOpen && inspectedCard && localizedInspected && (
          <div
            className="fixed inset-0 z-[65] bg-slate-950/75 sm:hidden"
            onClick={() => setMobileInspectOpen(false)}
          >
            <div
              className="cw-mobile-inspect-sheet cw-modal-pop space-y-2.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2">
                <h3 className="cw-comic-title text-base text-amber-300">
                  {t("mobileInspectSheetTitle")}
                </h3>
                <button
                  type="button"
                  onClick={() => setMobileInspectOpen(false)}
                  className="cw-btn-ghost px-3 py-1 text-[11px]"
                >
                  {t("close")}
                </button>
              </div>

              <div className="flex items-start gap-2.5">
                <CwCardVisual card={inspectedCard} size="sm" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="rounded-lg bg-[#ff7b1c] px-2.5 py-1 text-center font-black text-slate-950">
                    <div className="text-xs leading-tight">{localizedInspected.name}</div>
                  </div>
                  <div className="flex flex-wrap gap-1 text-[10px] font-bold">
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
                      <CwAbilityPill key={ab} ability={ab} size="xs" />
                    ))}
                  </div>
                </div>
              </div>

              {localizedInspected.spSummonPills.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200">
                  <span>{t("spSummonGuideLabel")}</span>
                  {localizedInspected.spSummonPills.map((pill, idx) => (
                    <CwSymbolPill key={`msp-pill-${idx}`} pill={pill} size="sm" />
                  ))}
                  <span className="text-amber-300">
                    {t("spSummonCostHint", { cost: inspectedCard.cost })}
                  </span>
                </div>
              )}

              <div className="space-y-1.5 text-[11px] text-slate-200">
                {localizedInspected.effects.length > 0 ? (
                  localizedInspected.effects.map((eff, i) => (
                    <div
                      key={`m-${inspectedCard.id}-eff-${i}`}
                      className="space-y-1 rounded bg-white/5 p-2"
                    >
                      <div className="flex flex-wrap items-center gap-1">
                        {eff.trigger && (
                          <span className="rounded bg-orange-500/90 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                            {eff.trigger}
                          </span>
                        )}
                        {eff.symbolPills.map((pill, pIdx) => (
                          <CwSymbolPill key={`meff-pill-${i}-${pIdx}`} pill={pill} size="sm" />
                        ))}
                        {eff.requirements && (
                          <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[9px] font-bold text-sky-200">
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

              {inspectedTactics && (
                <div className="space-y-1 rounded-lg border border-emerald-400/35 bg-emerald-950/35 p-2 text-[10px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black uppercase text-emerald-300">
                      {t("tacticsStrengthLabel")}
                    </span>
                    <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-black text-amber-300">
                      {t("tacticsRatingBadge", { score: inspectedTactics.powerRating })}
                    </span>
                  </div>
                  <p className="font-semibold text-emerald-100">
                    {t(inspectedTactics.strengthKey)}
                  </p>
                  <div className="font-black uppercase text-sky-300">
                    {t("tacticsUtilityLabel")}
                  </div>
                  <p className="font-semibold text-sky-100">{t(inspectedTactics.utilityKey)}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Official DBFR Custom Profile Card Full-Size Lightbox */}
        {zoomProfileCard && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
            onClick={() => setZoomProfileCard(null)}
          >
            <div
              className="cw-panel-accent cw-modal-pop max-w-2xl space-y-3 p-4"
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
                width={1000}
                height={360}
                className="aspect-[1000/360] w-full rounded-xl border border-amber-400/40 object-cover shadow-2xl"
              />
            </div>
          </div>
        )}

        {/* Step-by-Step Match Replay Modal */}
        {replayOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm"
            onClick={() => setReplayOpen(false)}
          >
            <div
              className="cw-panel-accent cw-modal-pop flex max-h-[85vh] w-full max-w-2xl flex-col gap-3 p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
                <h3 className="cw-comic-title text-xl text-amber-300">{t("replayModalTitle")}</h3>
                <button
                  type="button"
                  onClick={() => setReplayOpen(false)}
                  className="cw-btn-ghost px-3 py-1 text-xs"
                >
                  {t("close")}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={replayStep <= 0}
                  onClick={() => setReplayStep((s) => Math.max(0, s - 1))}
                  className="cw-btn-ghost px-3 py-1.5 text-xs"
                >
                  {t("prevPage")}
                </button>
                <span className="text-xs font-black text-amber-300">
                  {`${Math.min(battle.events.length, replayStep + 1)} / ${Math.max(1, battle.events.length)}`}
                </span>
                <button
                  type="button"
                  disabled={replayStep >= battle.events.length - 1}
                  onClick={() => setReplayStep((s) => Math.min(battle.events.length - 1, s + 1))}
                  className="cw-btn-gold px-3 py-1.5 text-xs"
                >
                  {t("nextPage")}
                </button>
              </div>

              <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
                {battle.events.slice(0, replayStep + 1).map((ev, i) => {
                  const isCur = i === replayStep;
                  const cardObj = ev.cardId ? CARD_BY_ID.get(ev.cardId) : null;
                  return (
                    <div
                      key={ev.seq}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                        isCur
                          ? "border-amber-400 bg-amber-400/15 text-white"
                          : "border-white/10 bg-slate-950/70 text-slate-300"
                      }`}
                    >
                      <span className="font-black text-amber-300">{`#${i + 1}`}</span>
                      {cardObj && <CwCardVisual card={cardObj} size="xs" />}
                      <span className="flex-1 font-bold">
                        {localizeBattleEventSummary(ev, battle, locale)}
                      </span>
                      {ev.vfx && (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-black text-sky-300">
                          {t(`vfx.${ev.vfx}`)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
