// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  computeCardWarriorsAchievements,
  type AchievementCategory,
} from "@/lib/card-warriors/achievements";
import { PERK_BY_ACHIEVEMENT_ID } from "@/lib/card-warriors/perks";
import { cwAudio } from "@/lib/card-warriors/audio";
import {
  AI_CAMPAIGN_LEVELS,
  buildCampaignLevelDeck,
  buildTrainingTierDeck,
  getCampaignLevel,
  getTrainingTier,
  TRAINING_TIERS,
  type TrainingTierConfig,
} from "@/lib/card-warriors/campaign";
import {
  applyCardOverrides,
  buildStarterGrant,
  CARD_BY_ID,
  CARD_LIST,
  cardThumbUrl,
  countPlayableMainCopies,
  getOfficialProfileCardUrl,
  MAIN_DECK_SIZE,
  registerCustomCards,
  validateDeck,
} from "@/lib/card-warriors/catalog";
import type { CwGameSettings } from "@/lib/card-warriors/game-settings";
import { applyGameSettingsRuntime } from "@/lib/card-warriors/game-settings-runtime";
import {
  localizeBattleEventSummary,
  pickCampaignArenaHazard,
} from "@/lib/card-warriors/battle-log-i18n";
import {
  buildDailyPuzzleBattle,
  currentPuzzleDateKey,
  getDailyPuzzle,
} from "@/lib/card-warriors/daily-puzzle";
import { buildDailyMissionsState, type PromoRedeemGrant } from "@/lib/card-warriors/economy-extras";
import { translateCardName } from "@/lib/card-warriors/translate-fr";
import {
  applyBattleAction,
  chooseNextAiAction,
  createBattleState,
  type AiDifficultyTier,
} from "@/lib/card-warriors/engine";
import {
  computeAllPackQuotes,
  computeZeniMarketIndex,
  getCurrentSeasonInfo,
} from "@/lib/card-warriors/packs";
import { applyAdminCheat } from "@/lib/card-warriors/pvp-guard";
import type {
  ActiveSoloSave,
  AdminCheatCommand,
  AiCampaignLevel,
  BattleAction,
  BattleState,
  CardOverrideRecord,
  CwCard,
  CwDeck,
  CwProfileSummary,
  DailyMissionsState,
  DynamicPackQuote,
  LeaderboardEntry,
  MarketListing,
  MatchHistoryEntry,
  OwnedCardRecord,
  PackId,
  SeasonInfo,
  TenkaichiTournamentView,
  TradeOffer,
  WagerConfig,
  ZeniMarketIndex,
} from "@/lib/card-warriors/types";
import { CwBattleArena } from "./CwBattleArena";
import { CwBoosterShopView } from "./CwBoosterShopView";
import { CwCampaignMap } from "./CwCampaignMap";
import { CwCollectionDeckView } from "./CwCollectionDeckView";
import { CwDojoModal } from "./CwDojoModal";
import { CwDraftModal } from "./CwDraftModal";
import { CwExtrasModals } from "./CwExtrasModals";
import { getActiveWeeklyRule } from "@/lib/card-warriors/weekly-rules";
import { CwMarketTradesView } from "./CwMarketTradesView";
import { CwFirstStepsPanel, CwHowToPlayModal, type FirstStepItem } from "./CwOnboarding";
import { CwPvpLobbyAndMatch } from "./CwPvpLobbyAndMatch";
import { CwSeasonPassModal } from "./CwSeasonPassModal";
import { CwWorldBossModal } from "./CwWorldBossModal";

type HubTab = "battle" | "pvp" | "collection" | "shop" | "market";
type BattleSubMode = "campaign" | "training" | "puzzle";

interface StateResponse {
  ok: boolean;
  authenticated: boolean;
  isAdmin?: boolean;
  profile: CwProfileSummary | null;
  inventory: {
    cards: OwnedCardRecord[];
    packs: Record<PackId, { quantity: number; lockedQuantity: number }>;
  };
  decks: CwDeck[];
  customCards?: CwCard[];
  cardOverrides?: CardOverrideRecord[];
  settings?: CwGameSettings;
  season: SeasonInfo;
  quotes: DynamicPackQuote[];
  zeniIndex: ZeniMarketIndex;
  circulation: Record<number, { ownerCount: number; totalCopies: number }>;
  market: MarketListing[];
  trades: TradeOffer[];
  members: {
    userId: string;
    discordId?: string | null;
    username: string;
    avatar: string | null;
    uniqueCards: number;
    rankPoints: number;
  }[];
  openRooms: {
    code: string;
    hostName: string;
    hostAvatar: string | null;
    wager: WagerConfig;
    status: string;
    createdAt: string;
  }[];
  leaderboard: LeaderboardEntry[];
  missions: DailyMissionsState;
  tournament: TenkaichiTournamentView | null;
}

function HubTileIcon({ tab }: { tab: HubTab }) {
  switch (tab) {
    case "battle":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M14.5 2.5L21.5 9.5l-9.9 9.9-2.8-2.8L3 22l5.4-5.8-2.8-2.8L14.5 2.5z" />
        </svg>
      );
    case "pvp":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2L4 5v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V5l-8-3z" />
        </svg>
      );
    case "collection":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M4 3h13a2 2 0 012 2v14a2 2 0 01-2 2H4V3zm2 2v14h11V5H6zm15 2h1a1 1 0 011 1v11a2 2 0 01-2 2h-1V7z" />
        </svg>
      );
    case "shop":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z" />
        </svg>
      );
    case "market":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M3 17l6-6 4 4 8-8v5h2V3h-9v2h5l-6 6-4-4-7 7 1 3z" />
        </svg>
      );
  }
}

export function CardWarriorsClient() {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const inviteParam = searchParams.get("invite");
  const spectateParam = searchParams.get("spectate");
  const replayParam = searchParams.get("replay");
  const tabParam = searchParams.get("tab");

  const [tab, setTab] = useState<HubTab>(() => {
    if (inviteParam || spectateParam || tabParam === "pvp") return "pvp";
    if (tabParam === "collection" || tabParam === "shop" || tabParam === "market") return tabParam;
    return "battle";
  });
  const [battleSubMode, setBattleSubMode] = useState<BattleSubMode>("campaign");
  const [showAchievements, setShowAchievements] = useState(false);
  const [selectedAchId, setSelectedAchId] = useState<string | null>(null);
  const [achCategory, setAchCategory] = useState<"all" | AchievementCategory>("all");
  const [claimingMissionId, setClaimingMissionId] = useState<string | null>(null);
  const [hubCardFailed, setHubCardFailed] = useState(false);
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [redeemingPromo, setRedeemingPromo] = useState(false);
  const [promoGrant, setPromoGrant] = useState<PromoRedeemGrant | null>(null);
  const [switchingDeck, setSwitchingDeck] = useState(false);
  const [howToOpen, setHowToOpen] = useState(false);
  const [firstStepsHidden, setFirstStepsHidden] = useState(false);
  const [visitedTabs, setVisitedTabs] = useState<string[]>([]);
  const [marketFocusCardId, setMarketFocusCardId] = useState<number | null>(null);
  const [quickQueueMode, setQuickQueueMode] = useState<"ranked" | "casual" | null>(null);
  const consumeQuickQueue = useCallback(() => setQuickQueueMode(null), []);
  const [state, setState] = useState<StateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  // Solo Battle state
  const [activeLevel, setActiveLevel] = useState<AiCampaignLevel | null>(AI_CAMPAIGN_LEVELS[0]!);
  const [activeTrainingTier, setActiveTrainingTier] = useState<TrainingTierConfig | null>(null);
  const [soloBattle, setSoloBattle] = useState<BattleState | null>(null);
  const [soloRecorded, setSoloRecorded] = useState(false);
  const [localClearedLevel, setLocalClearedLevel] = useState(0);
  const [localSeenCardIds, setLocalSeenCardIds] = useState<number[]>([]);
  const [isPuzzleActive, setIsPuzzleActive] = useState(false);
  const [isDeckTestActive, setIsDeckTestActive] = useState(false);
  const [seasonPassOpen, setSeasonPassOpen] = useState(false);
  const [worldBossOpen, setWorldBossOpen] = useState(false);
  const [dojoOpen, setDojoOpen] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [extrasModal, setExtrasModal] = useState<
    | null
    | "login_streak"
    | "patch_notes"
    | "community_decks"
    | "cosmetics"
    | "boss_rush"
    | "mini_lessons"
  >(null);
  const weeklyRule = useMemo(() => getActiveWeeklyRule(), []);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyEntries, setHistoryEntries] = useState<MatchHistoryEntry[]>([]);
  const [historyReplay, setHistoryReplay] = useState<MatchHistoryEntry | null>(null);
  const [historyReplayStep, setHistoryReplayStep] = useState(0);
  const [dismissedSaveAt, setDismissedSaveAt] = useState<string | null>(null);
  const [localSoloSave, setLocalSoloSave] = useState<ActiveSoloSave | null>(null);
  const soloSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soloTokensByBattleRef = useRef<
    Map<string, { token: string | null; promise: Promise<string | null> | null }>
  >(new Map());
  const finishedBattleIdsRef = useRef<Set<string>>(new Set());
  const soloCheatedRef = useRef(false);
  const aiTurnActionsRef = useRef<{ turn: number; count: number }>({ turn: 0, count: 0 });

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 4200);
  }, []);

  const requestSoloStartToken = useCallback(
    (
      payload: { level?: number; trainingTier?: string },
      battleId: string,
    ): Promise<string | null> => {
      return (async () => {
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            const r = await fetch("/api/card-warriors/solo", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ action: "start", ...payload }),
            });
            if (!r.ok) {
              await new Promise((res) => setTimeout(res, 250 * (attempt + 1)));
              continue;
            }
            const d = (await r.json()) as { ok: boolean; token?: string };
            if (d.ok && d.token) {
              const prev = soloTokensByBattleRef.current.get(battleId);
              soloTokensByBattleRef.current.set(battleId, {
                token: d.token,
                promise: prev?.promise ?? null,
              });
              return d.token;
            }
          } catch {
            await new Promise((res) => setTimeout(res, 250 * (attempt + 1)));
          }
        }
        return null;
      })();
    },
    [],
  );

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch("/api/card-warriors/state", { cache: "no-store" });
      const data = (await res.json()) as StateResponse;
      if (data.ok) {
        if (Array.isArray(data.cardOverrides)) {
          applyCardOverrides(data.cardOverrides);
        }
        if (Array.isArray(data.customCards)) {
          registerCustomCards(data.customCards);
        }
        if (data.settings) {
          applyGameSettingsRuntime(data.settings);
          cwAudio.configureFromSettings(data.settings.audio);
        }
        setState(data);
        if (data.profile?.seenCardIds) {
          const incoming = data.profile.seenCardIds;
          setLocalSeenCardIds((prev) => [...new Set([...prev, ...incoming])]);
        }
        if (data.profile?.aiLevelCleared) {
          const serverCleared = data.profile.aiLevelCleared;
          setLocalClearedLevel((prev) => Math.max(prev, serverCleared));
        }
      }
    } catch {
      notify(t("errLoadState"), true);
    } finally {
      setLoading(false);
    }
  }, [notify, t]);

  useEffect(() => {
    void refreshState();
  }, [refreshState]);

  // Beginner onboarding persistence (first-visit walkthrough, checklist, visited sections)
  useEffect(() => {
    try {
      if (localStorage.getItem("cw-colorblind-v1") === "1") {
        document.documentElement.dataset.cwColorblind = "1";
      }
      if (localStorage.getItem("cw-lowfx-v1") === "1") {
        document.documentElement.dataset.cwLowfx = "1";
      }
      if (!localStorage.getItem("cw-howto-seen-v1") && !inviteParam && !spectateParam) {
        setHowToOpen(true);
      }
      setFirstStepsHidden(localStorage.getItem("cw-first-steps-hidden-v1") === "1");
      const rawSeen = localStorage.getItem("cw-seen-cards-v1");
      if (rawSeen) {
        const parsedSeen = JSON.parse(rawSeen) as unknown;
        if (Array.isArray(parsedSeen)) {
          const ids = parsedSeen
            .map((x) => Math.trunc(Number(x)))
            .filter((x) => Number.isFinite(x) && x > 0);
          if (ids.length > 0) setLocalSeenCardIds((prev) => [...new Set([...prev, ...ids])]);
        }
      }
      const rawSoloSave = localStorage.getItem("cw-active-solo-v1");
      if (rawSoloSave) {
        const parsedSave = JSON.parse(rawSoloSave) as ActiveSoloSave;
        if (parsedSave?.battle?.phase === "main") {
          setLocalSoloSave(parsedSave);
        }
      }
      const raw = localStorage.getItem("cw-visited-tabs-v1");
      if (raw) {
        const stored = JSON.parse(raw) as unknown;
        if (Array.isArray(stored)) {
          setVisitedTabs((prev) => [
            ...new Set([...prev, ...stored.filter((x): x is string => typeof x === "string")]),
          ]);
        }
      }
    } catch {
      // storage unavailable (private mode): onboarding simply restarts next visit
    }
  }, [inviteParam, spectateParam]);

  useEffect(() => {
    if (!replayParam) return;
    let active = true;
    void fetch(`/api/card-warriors/history?replayId=${encodeURIComponent(replayParam)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((d: { ok?: boolean; entry?: MatchHistoryEntry }) => {
        if (!active || !d.ok || !d.entry) return;
        setHistoryReplay(d.entry);
        setHistoryReplayStep(0);
        setHistoryOpen(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [replayParam]);

  useEffect(() => {
    setVisitedTabs((prev) => {
      if (prev.includes(tab)) return prev;
      const next = [...prev, tab];
      try {
        localStorage.setItem("cw-visited-tabs-v1", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, [tab]);

  const closeHowTo = useCallback(() => {
    setHowToOpen(false);
    try {
      localStorage.setItem("cw-howto-seen-v1", "1");
    } catch {
      // ignore
    }
  }, []);

  const dismissFirstSteps = useCallback(() => {
    setFirstStepsHidden(true);
    try {
      localStorage.setItem("cw-first-steps-hidden-v1", "1");
    } catch {
      // ignore
    }
  }, []);

  const consumeMarketFocus = useCallback(() => setMarketFocusCardId(null), []);

  const activeAiDifficulty: AiDifficultyTier =
    activeTrainingTier?.aiDifficulty ?? activeLevel?.aiDifficulty ?? "easy";

  useEffect(() => {
    if (
      !soloBattle ||
      isPuzzleActive ||
      soloBattle.phase !== "main" ||
      soloBattle.activePlayer !== 1
    ) {
      if (soloBattle && soloBattle.activePlayer === 0) {
        aiTurnActionsRef.current = { turn: soloBattle.turn, count: 0 };
      }
      return;
    }
    const delayMs =
      activeAiDifficulty === "goku_eogt" || activeAiDifficulty === "majin_buu" ? 560 : 680;
    const timer = setTimeout(() => {
      // Anti-loop safety brake: never let AI fire infinite actions/SFX in a single turn
      if (aiTurnActionsRef.current.turn !== soloBattle.turn) {
        aiTurnActionsRef.current = { turn: soloBattle.turn, count: 0 };
      }
      aiTurnActionsRef.current.count += 1;
      const candidate =
        aiTurnActionsRef.current.count > 20
          ? ({ type: "end_turn" } as BattleAction)
          : chooseNextAiAction(soloBattle, activeAiDifficulty);
      const res = applyBattleAction(soloBattle, 1, candidate);
      if (res.ok) {
        setSoloBattle(res.state);
        return;
      }
      // Anti-freeze fallback: if an action fails on the AI's turn, clear stale target or end turn
      if (soloBattle.pendingTarget?.validTargetIds[0]) {
        const fixTarget = applyBattleAction(soloBattle, 1, {
          type: "select_effect_target",
          targetInstanceId: soloBattle.pendingTarget.validTargetIds[0],
        });
        if (fixTarget.ok) {
          setSoloBattle(fixTarget.state);
          return;
        }
      }
      const forcedEnd = applyBattleAction(soloBattle, 1, { type: "end_turn" });
      if (forcedEnd.ok) {
        setSoloBattle(forcedEnd.state);
      } else {
        setSoloBattle({
          ...soloBattle,
          pendingTarget: null,
          pendingTargetQueue: [],
          activePlayer: 0,
        });
      }
    }, delayMs);
    return () => clearTimeout(timer);
  }, [soloBattle, activeAiDifficulty]);

  // Auto-save active Solo battle state so reloads or switching phones never lose an ongoing match
  useEffect(() => {
    if (!soloBattle || isPuzzleActive || isDeckTestActive || soloBattle.phase !== "main") return;
    const tokenEntry = soloTokensByBattleRef.current.get(soloBattle.id);
    const payload: ActiveSoloSave = {
      battle: soloBattle,
      level: activeLevel?.level ?? null,
      trainingTier: activeTrainingTier?.id ?? null,
      token: tokenEntry?.token ?? null,
      cheated: soloCheatedRef.current,
      savedAt: new Date().toISOString(),
    };
    setLocalSoloSave(payload);
    try {
      localStorage.setItem("cw-active-solo-v1", JSON.stringify(payload));
    } catch {
      // ignore storage quota
    }
    if (!state?.authenticated) return;
    if (soloSaveTimerRef.current) clearTimeout(soloSaveTimerRef.current);
    soloSaveTimerRef.current = setTimeout(() => {
      void fetch("/api/card-warriors/solo-save", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ save: payload }),
      }).catch(() => {});
    }, 700);
    return () => {
      if (soloSaveTimerRef.current) clearTimeout(soloSaveTimerRef.current);
    };
  }, [soloBattle, isPuzzleActive, activeLevel, activeTrainingTier, state?.authenticated]);

  useEffect(() => {
    if (!soloBattle || soloBattle.phase !== "finished" || soloRecorded) return;
    setSoloRecorded(true);
    const won = soloBattle.winner === 0;

    if (isPuzzleActive) {
      if (won && state?.authenticated) {
        fetch("/api/card-warriors/puzzle", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ dateKey: currentPuzzleDateKey(), won: true }),
        })
          .then((r) => r.json())
          .then(
            (d: { ok?: boolean; zeniReward?: number; shardsReward?: number; error?: string }) => {
              if (d.ok) {
                cwAudio.playVictory();
                notify(
                  t("puzzle.rewardToast", {
                    zeni: (d.zeniReward ?? 0).toLocaleString(locale),
                    shards: d.shardsReward ?? 0,
                  }),
                );
                void refreshState();
              } else if (d.error === "already_claimed") {
                notify(t("puzzle.alreadyDoneToast"));
              }
            },
          )
          .catch(() => {});
      }
      return;
    }

    // Clear pending debounced auto-save so a late timer never restores a finished match
    if (soloSaveTimerRef.current) {
      clearTimeout(soloSaveTimerRef.current);
      soloSaveTimerRef.current = null;
    }

    // Clear local/saved in-progress match snapshot as battle finished
    setLocalSoloSave(null);
    try {
      localStorage.removeItem("cw-active-solo-v1");
    } catch {
      // ignore
    }

    // Optimistically unlock the next campaign stage immediately on victory so returning
    // or clicking "Next Level" never sees a stale locked state while the API settles.
    if (won && activeLevel && !soloCheatedRef.current) {
      setLocalClearedLevel((prev) => Math.max(prev, activeLevel.level));
    }
    if (!state?.authenticated) return;

    const finishingBattleId = soloBattle.id;
    if (finishedBattleIdsRef.current.has(finishingBattleId)) return;
    finishedBattleIdsRef.current.add(finishingBattleId);

    if (soloCheatedRef.current) {
      soloTokensByBattleRef.current.delete(finishingBattleId);
      notify(t("adminCheat.soloNoRewardToast"));
      return;
    }

    // Snapshot battle metadata synchronously so clicking "Next Level" immediately never
    // corrupts or cancels the save request for the match that just finished.
    const oppLabel = activeTrainingTier
      ? t(`training.tiers.${activeTrainingTier.id}.title`)
      : activeLevel
        ? t(`campaign.${activeLevel.key}.title`)
        : undefined;
    const currentDeck = state?.decks.find((d) => d.isActive) ?? state?.decks[0] ?? null;
    const finishTurns = soloBattle.turn;
    const finishEvents = soloBattle.events.slice(-140);
    const finishFallbackLevel = activeLevel?.level ?? null;
    const finishFallbackTier = activeTrainingTier?.id ?? null;

    void (async () => {
      const slot = soloTokensByBattleRef.current.get(finishingBattleId);
      let token = slot?.token ?? null;
      if (!token && slot?.promise) {
        token = await slot.promise;
      }
      // Recover gracefully for resumed saves created before the start token arrived
      if (!token && (finishFallbackLevel || finishFallbackTier)) {
        token = await requestSoloStartToken(
          finishFallbackTier
            ? { trainingTier: finishFallbackTier }
            : { level: finishFallbackLevel! },
          finishingBattleId,
        );
      }
      soloTokensByBattleRef.current.delete(finishingBattleId);
      if (!token) {
        notify(t("soloSaveTokenMissingToast"), true);
        return;
      }
      let lastErrDetail = "";
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const r = await fetch("/api/card-warriors/solo", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              action: "finish",
              token,
              won,
              opponentName: oppLabel,
              deckName: currentDeck?.name ?? undefined,
              turns: finishTurns,
              events: finishEvents,
            }),
          });
          const d = (await r.json()) as {
            ok: boolean;
            zeniReward?: number;
            levelCleared?: number;
            dailyCapReached?: boolean;
            rewardsSkippedBySpeed?: boolean;
            error?: string;
            detail?: string;
          };
          if (d.ok) {
            if (typeof d.levelCleared === "number" && d.levelCleared > 0) {
              setLocalClearedLevel((prev) => Math.max(prev, d.levelCleared!));
            }
            if (d.rewardsSkippedBySpeed) {
              notify(t("soloSavedProgressNoRewardToast"));
            } else if (d.dailyCapReached) {
              notify(t("soloDailyCapToast"));
            } else if (d.zeniReward) {
              notify(t("soloRewardToast", { amount: d.zeniReward.toLocaleString(locale) }));
            }
            void refreshState();
            return;
          }
          if (d.error === "solo_token_already_used") return;
          if (d.error === "match_too_short") {
            notify(t("soloTooShortToast"), true);
            return;
          }
          lastErrDetail = d.detail || d.error || `HTTP ${r.status}`;
          if (r.status >= 400 && r.status < 500) break;
        } catch (err) {
          lastErrDetail = err instanceof Error ? err.message : "network";
        }
        await new Promise((res) => setTimeout(res, 350));
      }
      notify(
        lastErrDetail
          ? `${t("soloSaveFailedToast")} (${lastErrDetail.slice(0, 80)})`
          : t("soloSaveFailedToast"),
        true,
      );
    })();
  }, [
    soloBattle,
    soloRecorded,
    isPuzzleActive,
    activeLevel,
    activeTrainingTier,
    requestSoloStartToken,
    state?.decks,
    state?.authenticated,
    locale,
    notify,
    refreshState,
    t,
  ]);

  const profile = state?.profile ?? null;
  const authenticated = Boolean(state?.authenticated);
  const clearedLevel = Math.max(profile?.aiLevelCleared ?? 0, localClearedLevel);
  const mergedSeenCardIds = useMemo(
    () => [...new Set([...(profile?.seenCardIds ?? []), ...localSeenCardIds])],
    [profile?.seenCardIds, localSeenCardIds],
  );
  const handleCardsSeen = useCallback(
    (cardIds: number[]) => {
      const clean = [
        ...new Set(
          cardIds.map((x) => Math.trunc(Number(x))).filter((x) => Number.isFinite(x) && x > 0),
        ),
      ];
      if (clean.length === 0) return;
      setLocalSeenCardIds((prev) => {
        const next = [...new Set([...prev, ...clean])];
        try {
          localStorage.setItem("cw-seen-cards-v1", JSON.stringify(next.slice(-600)));
        } catch {
          // ignore
        }
        return next;
      });
      if (!authenticated) return;
      fetch("/api/card-warriors/seen", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cardIds: clean }),
      })
        .then((r) => r.json())
        .then((d: { ok?: boolean; seenCardIds?: number[] }) => {
          if (d.ok && Array.isArray(d.seenCardIds)) {
            setLocalSeenCardIds((prev) => [...new Set([...prev, ...d.seenCardIds!])]);
          }
        })
        .catch(() => {});
    },
    [authenticated],
  );
  const defeatedBosses = useMemo(() => profile?.defeatedBosses ?? [], [profile?.defeatedBosses]);
  const missionsState = state?.missions ?? buildDailyMissionsState(null);

  const ownedQtyMap = useMemo(() => {
    const m = new Map<number, number>();
    for (const r of state?.inventory.cards ?? []) m.set(r.cardId, r.quantity);
    return m;
  }, [state?.inventory.cards]);

  const playableMainCopies = useMemo(() => countPlayableMainCopies(ownedQtyMap), [ownedQtyMap]);
  const activeDeck = useMemo(
    () => state?.decks.find((d) => d.isActive) ?? state?.decks[0] ?? null,
    [state?.decks],
  );

  // Background artwork preloading for active deck & current seasonal booster covers
  useEffect(() => {
    if (typeof window === "undefined") return;
    const ids = new Set<number>();
    if (activeDeck) {
      for (const id of activeDeck.mainCards) ids.add(id);
      for (const id of activeDeck.spCards) ids.add(id);
    }
    for (const q of state?.quotes ?? []) {
      if (q.availableThisSeason) {
        for (const id of q.definition.coverCardIds) ids.add(id);
      }
    }
    const urls = [...ids].slice(0, 48).map((id) => cardThumbUrl(id));
    for (const url of urls) {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
    }
  }, [activeDeck, state?.quotes]);
  const meetsDeckMinRequirement =
    !authenticated ||
    (playableMainCopies >= MAIN_DECK_SIZE &&
      (activeDeck?.mainCards.length ?? 0) === MAIN_DECK_SIZE);

  const achievements = useMemo(
    () =>
      computeCardWarriorsAchievements({
        profile,
        inventory: state?.inventory.cards ?? [],
        decks: state?.decks ?? [],
        defeatedBosses,
      }),
    [profile, state?.inventory.cards, state?.decks, defeatedBosses],
  );
  const unlockedBadgesCount = useMemo(
    () => achievements.filter((a) => a.unlocked).length,
    [achievements],
  );
  const unlockedPerkIds = useMemo(() => {
    const out = new Set<string>();
    for (const a of achievements) {
      if (!a.unlocked) continue;
      const perk = PERK_BY_ACHIEVEMENT_ID.get(a.id);
      if (perk) out.add(perk.id);
    }
    return out;
  }, [achievements]);
  const filteredAchievements = useMemo(
    () =>
      achCategory === "all" ? achievements : achievements.filter((a) => a.category === achCategory),
    [achievements, achCategory],
  );

  const handleClaimMission = async (missionId: string) => {
    if (!authenticated) {
      onNotifySafe(t("errSignInRequired"), true);
      return;
    }
    setClaimingMissionId(missionId);
    try {
      const res = await fetch("/api/card-warriors/missions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ missionId }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        zeniReward?: number;
        shardsReward?: number;
      };
      if (data.ok) {
        cwAudio.playLegendaryPull();
        notify(
          t("missionClaimedToast", {
            zeni: (data.zeniReward ?? 0).toLocaleString(locale),
            shards: data.shardsReward ?? 0,
          }),
        );
        await refreshState();
      }
    } finally {
      setClaimingMissionId(null);
    }
  };

  const onNotifySafe = notify;

  const startCampaignLevel = (levelNum: number) => {
    const levelDef = getCampaignLevel(levelNum);
    const aiOv = state?.settings?.aiOverrides?.[String(levelDef.level)];
    const effectiveLevel = aiOv
      ? {
          ...levelDef,
          aiDifficulty: aiOv.difficulty ?? levelDef.aiDifficulty,
          startingHp: aiOv.hp ?? levelDef.startingHp,
          rewardZeni: aiOv.rewardZeni ?? levelDef.rewardZeni,
        }
      : levelDef;
    if (!effectiveLevel.isTutorial && !meetsDeckMinRequirement) {
      notify(t("deckMinCardsBattleLock", { needed: MAIN_DECK_SIZE }), true);
      setTab("collection");
      return;
    }
    cwAudio.playClick();
    if (soloSaveTimerRef.current) {
      clearTimeout(soloSaveTimerRef.current);
      soloSaveTimerRef.current = null;
    }
    setIsPuzzleActive(false);
    setActiveTrainingTier(null);
    setActiveLevel(effectiveLevel);
    setSoloRecorded(false);
    soloCheatedRef.current = false;
    const battleId = `campaign-${effectiveLevel.level}-${Date.now()}`;
    if (authenticated) {
      const p = requestSoloStartToken({ level: effectiveLevel.level }, battleId);
      soloTokensByBattleRef.current.set(battleId, { token: null, promise: p });
    }
    const fallback = buildStarterGrant();
    const builtAiDeck = buildCampaignLevelDeck(effectiveLevel);
    const aiMain = aiOv?.mainCards?.length === 25 ? aiOv.mainCards : builtAiDeck.mainCards;
    const aiSp = aiOv?.spCards?.length ? aiOv.spCards : builtAiDeck.spCards;

    const match = createBattleState({
      id: battleId,
      arenaHazard: pickCampaignArenaHazard(effectiveLevel.level),
      p0StartingHp: effectiveLevel.playerStartingHp ?? levelDef.startingHp,
      p1StartingHp: effectiveLevel.startingHp,
      p0LevelHpBonus: effectiveLevel.isTutorial ? 0 : (profile?.levelHpBonus ?? 0),
      p0BonusEnergy: effectiveLevel.playerBonusEnergy ?? 0,
      p0Perk:
        activeDeck && !effectiveLevel.isTutorial
          ? { perkId: activeDeck.perkId ?? null, perkCardId: activeDeck.perkCardId ?? null }
          : undefined,
      p0: {
        userId: profile?.userId ?? "guest",
        discordId: profile?.discordId ?? null,
        username: profile?.username ?? t("guestWarriorName"),
        avatar: profile?.avatar ?? null,
        // The guided tutorial always uses the official starter deck so every coached step is predictable
        mainCards:
          activeDeck && !effectiveLevel.isTutorial ? activeDeck.mainCards : fallback.mainCards,
        spCards: activeDeck && !effectiveLevel.isTutorial ? activeDeck.spCards : fallback.spCards,
        sleeve: activeDeck?.sleeve ?? "0000",
      },
      p1: {
        userId: `ai-lvl-${effectiveLevel.level}`,
        username: aiOv?.name ?? t(`campaign.${effectiveLevel.key}.title`),
        avatar: aiOv?.imageUrl ?? cardThumbUrl(effectiveLevel.bossCardId),
        mainCards: aiMain,
        spCards: aiSp,
        sleeve: builtAiDeck.sleeve,
      },
    });
    setSoloBattle(match);
  };

  const startTrainingMatch = (tierId: string) => {
    if (!meetsDeckMinRequirement) {
      notify(t("deckMinCardsBattleLock", { needed: MAIN_DECK_SIZE }), true);
      setTab("collection");
      return;
    }
    cwAudio.playClick();
    if (soloSaveTimerRef.current) {
      clearTimeout(soloSaveTimerRef.current);
      soloSaveTimerRef.current = null;
    }
    const tier = getTrainingTier(tierId);
    setIsPuzzleActive(false);
    setActiveLevel(null);
    setActiveTrainingTier(tier);
    setSoloRecorded(false);
    soloCheatedRef.current = false;
    const battleId = `training-${tier.id}-${Date.now()}`;
    if (authenticated) {
      const p = requestSoloStartToken({ trainingTier: tier.id }, battleId);
      soloTokensByBattleRef.current.set(battleId, { token: null, promise: p });
    }
    const fallback = buildStarterGrant();
    const aiDeck = buildTrainingTierDeck(tier);

    const match = createBattleState({
      id: battleId,
      p0StartingHp: Math.min(30000, tier.startingHp),
      p1StartingHp: tier.startingHp,
      p0LevelHpBonus: profile?.levelHpBonus ?? 0,
      p1BonusEnergy: tier.bonusEnergyStart,
      p0Perk: activeDeck
        ? { perkId: activeDeck.perkId ?? null, perkCardId: activeDeck.perkCardId ?? null }
        : undefined,
      p0: {
        userId: profile?.userId ?? "guest",
        discordId: profile?.discordId ?? null,
        username: profile?.username ?? t("guestWarriorName"),
        avatar: profile?.avatar ?? null,
        mainCards: activeDeck ? activeDeck.mainCards : fallback.mainCards,
        spCards: activeDeck ? activeDeck.spCards : fallback.spCards,
        sleeve: activeDeck?.sleeve ?? "0000",
      },
      p1: {
        userId: `ai-train-${tier.id}`,
        username: t(`training.tiers.${tier.id}.title`),
        avatar: cardThumbUrl(tier.bossCardId),
        mainCards: aiDeck.mainCards,
        spCards: aiDeck.spCards,
        sleeve: aiDeck.sleeve,
      },
    });
    setSoloBattle(match);
  };

  const startDailyPuzzle = () => {
    cwAudio.playClick();
    const puzzle = getDailyPuzzle(currentPuzzleDateKey());
    setIsPuzzleActive(true);
    setActiveLevel(null);
    setActiveTrainingTier(null);
    setSoloRecorded(false);
    soloCheatedRef.current = false;
    const match = buildDailyPuzzleBattle(
      puzzle,
      {
        userId: profile?.userId ?? "guest",
        discordId: profile?.discordId ?? null,
        username: profile?.username ?? t("guestWarriorName"),
        avatar: profile?.avatar ?? null,
      },
      t(`puzzle.items.${puzzle.key}.enemy`),
    );
    setSoloBattle(match);
  };

  const startDraftBattle = (draftDeck: { mainCards: number[]; spCards: number[] }) => {
    cwAudio.playSpSummon();
    setIsPuzzleActive(true); // Skip solo campaign persistence for free sealed draft runs
    setActiveLevel(null);
    setActiveTrainingTier(null);
    setSoloRecorded(true);
    soloCheatedRef.current = true;
    const aiTier = getTrainingTier("hard");
    const aiDeck = buildTrainingTierDeck(aiTier);
    const match = createBattleState({
      id: `draft-${Date.now()}`,
      p0StartingHp: 30000,
      p1StartingHp: 25000,
      p0: {
        userId: profile?.userId ?? "guest",
        discordId: profile?.discordId ?? null,
        username: profile?.username ?? t("guestWarriorName"),
        avatar: profile?.avatar ?? null,
        mainCards: draftDeck.mainCards,
        spCards: draftDeck.spCards,
        sleeve: "0000",
      },
      p1: {
        userId: "ai-draft",
        username: t("draft.aiName"),
        avatar: cardThumbUrl(aiTier.bossCardId),
        mainCards: aiDeck.mainCards,
        spCards: aiDeck.spCards,
        sleeve: aiDeck.sleeve,
      },
    });
    setSoloBattle(match);
    setTab("battle");
  };

  const resumableSoloSave = useMemo(() => {
    const candidate = profile?.activeSoloSave ?? localSoloSave;
    if (!candidate || candidate.battle?.phase !== "main") return null;
    if (dismissedSaveAt && candidate.savedAt === dismissedSaveAt) return null;
    return candidate;
  }, [profile?.activeSoloSave, localSoloSave, dismissedSaveAt]);

  const handleResumeSoloSave = () => {
    if (!resumableSoloSave) return;
    cwAudio.playClick();
    setIsPuzzleActive(false);
    setActiveLevel(resumableSoloSave.level ? getCampaignLevel(resumableSoloSave.level) : null);
    setActiveTrainingTier(
      resumableSoloSave.trainingTier ? getTrainingTier(resumableSoloSave.trainingTier) : null,
    );
    soloTokensByBattleRef.current.set(resumableSoloSave.battle.id, {
      token: resumableSoloSave.token ?? null,
      promise: null,
    });
    soloCheatedRef.current = Boolean(resumableSoloSave.cheated);
    setSoloRecorded(false);
    setSoloBattle(resumableSoloSave.battle);
  };

  const handleDiscardSoloSave = () => {
    if (resumableSoloSave) setDismissedSaveAt(resumableSoloSave.savedAt);
    setLocalSoloSave(null);
    try {
      localStorage.removeItem("cw-active-solo-v1");
    } catch {
      // ignore
    }
    if (authenticated) {
      void fetch("/api/card-warriors/solo-save", { method: "DELETE" }).catch(() => {});
    }
  };

  const handleOpenHistory = async () => {
    if (!authenticated) {
      notify(t("errSignInRequired"), true);
      return;
    }
    cwAudio.playClick();
    setHistoryOpen(true);
    setHistoryLoading(true);
    try {
      const r = await fetch("/api/card-warriors/history", { cache: "no-store" });
      const d = (await r.json()) as { ok?: boolean; history?: MatchHistoryEntry[] };
      if (d.ok && Array.isArray(d.history)) setHistoryEntries(d.history);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleClaimSeenMilestone = async (count: number) => {
    if (!authenticated) {
      notify(t("errSignInRequired"), true);
      return;
    }
    try {
      const r = await fetch("/api/card-warriors/seen", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "claim_milestone", milestoneCount: count }),
      });
      const d = (await r.json()) as {
        ok?: boolean;
        zeniReward?: number;
        shardsReward?: number;
        error?: string;
      };
      if (d.ok) {
        cwAudio.playLegendaryPull();
        notify(
          t("bestiary.milestoneClaimedToast", {
            zeni: (d.zeniReward ?? 0).toLocaleString(locale),
            shards: d.shardsReward ?? 0,
          }),
        );
        await refreshState();
      } else {
        notify(t("bestiary.milestoneErrToast"), true);
      }
    } catch {
      notify(t("bestiary.milestoneErrToast"), true);
    }
  };

  const handleSoloAction = (action: BattleAction) => {
    if (!soloBattle) return;
    const res = applyBattleAction(soloBattle, 0, action);
    if (res.ok) {
      setSoloBattle(res.state);
    } else {
      notify(t("errBattleActionInvalid"), true);
    }
  };

  const handleSoloAdminCheat = (cheat: AdminCheatCommand) => {
    if (!soloBattle || !state?.isAdmin) return;
    const res = applyAdminCheat(soloBattle, 0, cheat);
    if (res.ok) {
      soloCheatedRef.current = true;
      setSoloBattle(res.state);
    } else {
      notify(t("adminCheat.errFailed"), true);
    }
  };

  const fallbackSeason = state?.season ?? getCurrentSeasonInfo();
  const fallbackQuotes = state?.quotes ?? computeAllPackQuotes({});
  const fallbackZeniIndex = state?.zeniIndex ?? computeZeniMarketIndex(fallbackQuotes);
  const customProfileCardSrc = useMemo(
    () => getOfficialProfileCardUrl(profile?.discordId, profile?.userId),
    [profile?.discordId, profile?.userId],
  );

  const handleRedeemPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticated) {
      notify(t("errSignInRequired"), true);
      return;
    }
    const clean = promoCodeInput.trim();
    if (!clean) return;
    setRedeemingPromo(true);
    try {
      const res = await fetch("/api/card-warriors/redeem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: clean }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        grant?: PromoRedeemGrant;
      };
      if (!data.ok || !data.grant) {
        const errKey =
          data.error === "already_redeemed"
            ? "promoErrAlreadyRedeemed"
            : data.error === "code_expired"
              ? "promoErrExpired"
              : data.error === "code_exhausted"
                ? "promoErrExhausted"
                : data.error === "code_inactive"
                  ? "promoErrInactive"
                  : "promoErrNotFound";
        notify(t(errKey), true);
        return;
      }
      cwAudio.playVictory();
      setPromoCodeInput("");
      setPromoGrant(data.grant);
      await refreshState();
    } finally {
      setRedeemingPromo(false);
    }
  };

  const handleQuickSwitchDeck = async (deckId: string) => {
    const target = state?.decks.find((d) => d.id === deckId);
    if (!target || !authenticated) return;
    setSwitchingDeck(true);
    try {
      const res = await fetch("/api/card-warriors/decks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          deckId: target.id,
          name: target.name,
          mainCards: target.mainCards,
          spCards: target.spCards,
          sleeve: target.sleeve,
          setActive: true,
        }),
      });
      if (res.ok) {
        cwAudio.playCard();
        notify(t("deckActivatedSuccess", { name: target.name }));
        await refreshState();
      }
    } finally {
      setSwitchingDeck(false);
    }
  };

  const startTutorialFromGuide = () => {
    closeHowTo();
    setBattleSubMode("campaign");
    setTab("battle");
    startCampaignLevel(1);
  };

  const firstSteps: FirstStepItem[] = authenticated
    ? [
        { id: "tutorial", done: clearedLevel >= 1, onAction: startTutorialFromGuide },
        {
          id: "deck",
          done: visitedTabs.includes("collection"),
          onAction: () => setTab("collection"),
        },
        { id: "booster", done: (profile?.packsOpened ?? 0) >= 1, onAction: () => setTab("shop") },
        {
          id: "duel",
          done: clearedLevel >= 2,
          onAction: () => {
            if (clearedLevel < 1) {
              startTutorialFromGuide();
              return;
            }
            setBattleSubMode("campaign");
            setTab("battle");
            startCampaignLevel(2);
          },
        },
        { id: "market", done: visitedTabs.includes("market"), onAction: () => setTab("market") },
        { id: "pvp", done: visitedTabs.includes("pvp"), onAction: () => setTab("pvp") },
      ]
    : [
        { id: "tutorial", done: false, onAction: startTutorialFromGuide },
        { id: "signin", done: false, href: "/signin?callbackURL=%2Fcard-warriors" },
      ];

  return (
    <div className="cw-root space-y-4 pb-10">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl border-2 px-4 py-3 text-xs font-black shadow-2xl ${
            toast.isError
              ? "border-rose-400 bg-rose-950 text-rose-100"
              : "border-lime-400 bg-slate-900 text-lime-200"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Live Flash Event Banner configured from Admin Dashboard */}
      {!soloBattle && state?.settings?.flashEvent?.enabled && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-400/75 bg-gradient-to-r from-amber-950/90 via-rose-950/85 to-slate-950/90 px-4 py-2.5 shadow-lg">
          <div className="flex flex-wrap items-center gap-2 text-xs font-black text-white">
            <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] uppercase text-slate-950">
              {t("flashEvent.badge")}
            </span>
            <span>{state.settings.flashEvent.label || t("flashEvent.badge")}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black uppercase">
            {state.settings.flashEvent.zeniMultiplier > 1 && (
              <span className="rounded bg-lime-400/20 px-2 py-0.5 text-lime-200">
                {t("flashEvent.zeniBonus", { mult: state.settings.flashEvent.zeniMultiplier })}
              </span>
            )}
            {state.settings.flashEvent.passXpMultiplier > 1 && (
              <span className="rounded bg-fuchsia-400/20 px-2 py-0.5 text-fuchsia-200">
                {t("flashEvent.passBonus", { mult: state.settings.flashEvent.passXpMultiplier })}
              </span>
            )}
            {state.settings.flashEvent.packDiscountPercent > 0 && (
              <span className="rounded bg-sky-400/20 px-2 py-0.5 text-sky-200">
                {t("flashEvent.packDiscount", {
                  pct: state.settings.flashEvent.packDiscountPercent,
                })}
              </span>
            )}
          </div>
        </div>
      )}

      {/* REDESIGNED HOME HUB (Hidden during active Solo Battle for Zero-Scroll PC immersion!) */}
      {!soloBattle && (
        <section className="cw-hero-v5 p-3.5 sm:p-4">
          <div className="cw-hub-speedlines" />

          <div className="relative z-10 grid grid-cols-1 items-center gap-3.5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,350px)]">
            {/* Left: Compact Official Logo + Season/Badges Strip + Promo Code Input */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="cw-badge-lime px-2.5 py-0.5 text-[11px] uppercase tracking-wider shadow">
                  {t("heroBadge", { count: CARD_LIST.length })}
                </span>
                <span className="cw-badge-gold px-2.5 py-0.5 text-[11px] uppercase">
                  {t("seasonBadge", { num: fallbackSeason.seasonNumber })}
                </span>
                <span className="rounded-full border border-sky-400/50 bg-sky-950/80 px-2.5 py-0.5 text-[11px] font-black text-sky-300">
                  {t("kiShardsAmount", { amount: (profile?.kiShards ?? 0).toLocaleString(locale) })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    cwAudio.playClick();
                    setShowAchievements(true);
                  }}
                  className="cw-btn-sky px-3 py-0.5 text-[11px]"
                >
                  {t("achievementsPillBtn", {
                    unlocked: unlockedBadgesCount,
                    total: achievements.length,
                  })}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cwAudio.playClick();
                    setDojoOpen(true);
                  }}
                  className="cw-btn-gold px-3 py-0.5 text-[11px]"
                >
                  {t("dojos.hubBtn")}
                </button>
                <span
                  className="rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase"
                  style={{
                    borderColor: weeklyRule.rule.accentColor,
                    color: weeklyRule.rule.accentColor,
                  }}
                  title={t(`weeklyRules.${weeklyRule.rule.id}.desc`)}
                >
                  {t(`weeklyRules.${weeklyRule.rule.id}.badge`)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    cwAudio.playClick();
                    setHowToOpen(true);
                  }}
                  className="cw-btn-lime px-3 py-0.5 text-[11px]"
                >
                  {t("howto.btnOpen")}
                </button>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                <img
                  src="/images/card-warriors-logo.png"
                  alt=""
                  className="cw-logo-glow h-auto max-h-[82px] w-auto max-w-[240px] object-contain sm:max-h-[96px] sm:max-w-[270px]"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <h1 className="sr-only">{t("heroTitle")}</h1>
                  <p className="text-xs font-semibold leading-snug text-amber-50/90">
                    {t("heroSubtitle")}
                  </p>
                  {/* Gift / Promo Code Redeem Form directly in Game Menu */}
                  <form onSubmit={handleRedeemPromo} className="flex max-w-sm items-center gap-1.5">
                    <input
                      type="text"
                      value={promoCodeInput}
                      onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                      placeholder={t("promoCodePlaceholder")}
                      maxLength={32}
                      className="min-w-0 flex-1 rounded-lg border border-amber-400/45 bg-slate-950/90 px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider text-white placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400"
                    />
                    <button
                      type="submit"
                      disabled={redeemingPromo || !promoCodeInput.trim()}
                      className="cw-btn-gold shrink-0 px-3 py-1.5 text-[11px]"
                    >
                      {t("promoCodeBtnRedeem")}
                    </button>
                  </form>
                </div>
              </div>
            </div>

            {/* Right: Uncropped Official Custom DBFR Profile Card (/api/profile-card) + Live Wallet Strip */}
            <div className="cw-panel-accent space-y-2 p-2.5 backdrop-blur-sm">
              {authenticated && profile ? (
                <>
                  {customProfileCardSrc && !hubCardFailed ? (
                    <Link
                      href="/profile"
                      className="cw-custom-profile-card-frame block !w-full"
                      aria-label={t("profileCardInspectLabel", { name: profile.username })}
                    >
                      <img
                        src={customProfileCardSrc}
                        alt=""
                        width={1000}
                        height={360}
                        onError={() => setHubCardFailed(true)}
                      />
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400 bg-slate-800 text-sm font-black text-amber-300">
                        {profile.avatar ? (
                          <img src={profile.avatar} alt="" className="h-full w-full object-cover" />
                        ) : (
                          profile.username.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-black uppercase text-white">
                          {profile.username}
                        </div>
                        <div className="text-[11px] font-bold text-amber-300">
                          {`${t(`leagues.${profile.leagueKey}`)} — ${t("profileLevelRank", {
                            level: profile.battleLevel,
                            rank: profile.rankPoints,
                          })}`}
                        </div>
                      </div>
                    </div>
                  )}

                  {(profile.siteLevel ?? 0) > 0 && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-400/35 bg-sky-950/55 px-2.5 py-1 text-[10px] font-black text-sky-200">
                      <span>
                        {t("profileLevelHpBadge", {
                          level: profile.siteLevel ?? 0,
                          hp: (profile.levelHpBonus ?? 0).toLocaleString(locale),
                        })}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
                    <div className="rounded-lg bg-white/5 px-2 py-1.5">
                      <div className="text-[9px] font-bold uppercase text-slate-400">
                        {t("yourZeniLabel")}
                      </div>
                      <div className="truncate font-black text-amber-300">
                        {profile.zeni.toLocaleString(locale)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white/5 px-2 py-1.5">
                      <div className="text-[9px] font-bold uppercase text-slate-400">
                        {t("profileCollectionLabel")}
                      </div>
                      <div className="font-black text-sky-300">
                        {`${profile.uniqueCards}/${CARD_LIST.length}`}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white/5 px-2 py-1.5">
                      <div className="text-[9px] font-bold uppercase text-slate-400">
                        {t("forgeBalanceLabel")}
                      </div>
                      <div className="font-black text-lime-300">
                        {profile.kiShards.toLocaleString(locale)}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-2.5 p-1 text-center">
                  <div className="text-sm font-black text-amber-300">{t("signInCardTitle")}</div>
                  <p className="text-xs text-slate-300">{t("signInCardDesc")}</p>
                  <Link
                    href="/signin?callbackURL=%2Fcard-warriors"
                    className="cw-btn-gold w-full px-4 py-2 text-xs"
                  >
                    {t("btnSignInToPlay")}
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* GLOSSY ARCADE NAVIGATION TILES */}
          <div className="cw-hub-nav-grid relative z-10 mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {(
              [
                {
                  id: "battle",
                  bg: "linear-gradient(145deg, #ff7b1c 0%, #dc2626 55%, #7f1d1d 100%)",
                },
                { id: "pvp", bg: "linear-gradient(145deg, #f43f5e 0%, #9333ea 58%, #4c1d95 100%)" },
                {
                  id: "collection",
                  bg: "linear-gradient(145deg, #38bdf8 0%, #2563eb 58%, #1e1b4b 100%)",
                },
                {
                  id: "shop",
                  bg: "linear-gradient(145deg, #facc15 0%, #ea580c 60%, #7c2d12 100%)",
                },
                {
                  id: "market",
                  bg: "linear-gradient(145deg, #34d399 0%, #0d9488 58%, #134e4a 100%)",
                },
              ] as const
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setTab(nav.id);
                }}
                style={{ background: nav.bg }}
                className={`cw-arcade-tile px-3.5 py-3 text-left ${
                  tab === nav.id ? "cw-arcade-tile-active" : ""
                }`}
              >
                <div className="flex items-center gap-2.5 text-white">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-950/35 shadow-inner">
                    <HubTileIcon tab={nav.id} />
                  </span>
                  <div className="min-w-0">
                    <div className="cw-menu-btn-title truncate text-xs uppercase text-white sm:text-sm">
                      {t(`nav.${nav.id}.title`)}
                    </div>
                    <div className="cw-menu-btn-sub truncate text-[10px] text-white/85">
                      {t(`nav.${nav.id}.sub`)}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* QUICK MATCHMAKING BAR (Direct one-click entry from Hub) */}
          <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/45 bg-gradient-to-r from-rose-950/75 via-slate-950/90 to-sky-950/75 px-3 py-2">
            <div className="min-w-0">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                {t("hubQuickMmTitle")}
              </div>
              <div className="truncate text-[10px] text-slate-300">{t("hubQuickMmSubtitle")}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setSeasonPassOpen(true);
                }}
                className="cw-btn-gold px-3 py-1.5 text-[11px]"
              >
                {t("pass.hubBtn")}
              </button>
              <button
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setWorldBossOpen(true);
                }}
                className="cw-btn-rose px-3 py-1.5 text-[11px]"
              >
                {t("raid.hubBtn")}
              </button>
              <button
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setDraftOpen(true);
                }}
                className="cw-btn-lime px-3 py-1.5 text-[11px]"
              >
                {t("draft.hubBtn")}
              </button>
              <button
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setTab("pvp");
                  setQuickQueueMode("ranked");
                }}
                className="cw-btn-gold px-3 py-1.5 text-[11px]"
              >
                {t("mmRankedBtn")}
              </button>
              <button
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setTab("pvp");
                  setQuickQueueMode("casual");
                }}
                className="cw-btn-sky px-3 py-1.5 text-[11px]"
              >
                {t("mmCasualBtn")}
              </button>
            </div>
          </div>

          {/* v32 COMMUNITY, EVENTS & ACCESSIBILITY SHORTCUT STRIP */}
          <div className="relative z-10 mt-2 flex flex-wrap gap-1.5">
            {(
              [
                { id: "login_streak", cls: "cw-btn-lime" },
                { id: "boss_rush", cls: "cw-btn-rose" },
                { id: "community_decks", cls: "cw-btn-sky" },
                { id: "cosmetics", cls: "cw-btn-gold" },
                { id: "patch_notes", cls: "cw-btn-ghost" },
                { id: "mini_lessons", cls: "cw-btn-ghost" },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setExtrasModal(btn.id);
                }}
                className={`${btn.cls} px-2.5 py-1 text-[10px]`}
              >
                {t(`extras.titles.${btn.id}`)}
              </button>
            ))}
          </div>

          {/* DAILY MISSIONS INTERACTIVE STRIP (3 Objectives / Day) */}
          <div className="relative z-10 mt-3 grid grid-cols-1 gap-2 rounded-xl border border-white/15 bg-slate-950/70 p-2.5 md:grid-cols-3">
            {missionsState.missions.map((m) => {
              const ready = !m.claimed && m.progress >= m.target;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/90 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-black text-white">
                      {t(`dailyMissions.${m.id}`)}
                    </div>
                    <div className="mt-0.5 text-[10px] font-bold text-amber-300">
                      {t("dailyMissionRewardLine", {
                        progress: m.progress,
                        target: m.target,
                        zeni: m.rewardZeni.toLocaleString(locale),
                        shards: m.rewardShards,
                      })}
                    </div>
                  </div>
                  {m.claimed ? (
                    <span className="rounded bg-emerald-500/20 px-2 py-1 text-[10px] font-black text-emerald-300">
                      {t("campaignClearedBadge")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!authenticated || !ready || claimingMissionId !== null}
                      onClick={() => handleClaimMission(m.id)}
                      className={`px-2.5 py-1 text-[10px] ${ready ? "cw-btn-lime" : "cw-btn-ghost"}`}
                    >
                      {t("btnClaimMission")}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* GUIDED FIRST STEPS CHECKLIST (auto-hides once every step is done) */}
      {!soloBattle && state && !firstStepsHidden && firstSteps.some((s) => !s.done) && (
        <CwFirstStepsPanel
          steps={firstSteps}
          onDismiss={dismissFirstSteps}
          onOpenHowTo={() => setHowToOpen(true)}
        />
      )}

      {/* ACTIVE VIEW */}
      {loading && !state ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-12 text-center text-sm font-bold text-slate-300">
          {t("loading")}
        </div>
      ) : (
        <>
          {tab === "battle" && (
            <div className="space-y-3">
              {soloBattle ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <img
                      src="/images/card-warriors-logo.png"
                      alt=""
                      className="cw-logo-glow h-9 w-auto"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsPuzzleActive(false);
                        setSoloBattle(null);
                      }}
                      className="cw-btn-ghost px-3 py-1.5 text-xs"
                    >
                      {t("hudReturnLobby")}
                    </button>
                  </div>
                  <CwBattleArena
                    battle={soloBattle}
                    viewerIndex={0}
                    isAdmin={Boolean(state?.isAdmin)}
                    isTutorial={Boolean(activeLevel?.isTutorial)}
                    isPuzzle={isPuzzleActive}
                    puzzleTitle={
                      isPuzzleActive
                        ? t(`puzzle.items.${getDailyPuzzle(currentPuzzleDateKey()).key}.title`)
                        : undefined
                    }
                    puzzleObjective={
                      isPuzzleActive
                        ? t(`puzzle.items.${getDailyPuzzle(currentPuzzleDateKey()).key}.objective`)
                        : undefined
                    }
                    onRetryPuzzle={isPuzzleActive ? startDailyPuzzle : undefined}
                    arenaTheme={
                      isPuzzleActive
                        ? "sacred_kai"
                        : (activeTrainingTier?.biome ?? activeLevel?.biome ?? "kame_house")
                    }
                    coachHints={!isPuzzleActive && !activeTrainingTier && clearedLevel < 3}
                    seenCardIds={mergedSeenCardIds}
                    onCardsSeen={handleCardsSeen}
                    onAdminCheat={state?.isAdmin ? handleSoloAdminCheat : undefined}
                    onAction={handleSoloAction}
                    onNextLevel={
                      !isPuzzleActive &&
                      activeLevel &&
                      activeLevel.level < AI_CAMPAIGN_LEVELS.length
                        ? () => startCampaignLevel(activeLevel.level + 1)
                        : undefined
                    }
                    nextLevelLabel={
                      !isPuzzleActive &&
                      activeLevel &&
                      activeLevel.level < AI_CAMPAIGN_LEVELS.length
                        ? t("btnNextLevelNum", { level: activeLevel.level + 1 })
                        : undefined
                    }
                    onExit={() => {
                      setIsPuzzleActive(false);
                      setSoloBattle(null);
                    }}
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Resume Ongoing Solo Match Banner */}
                  {resumableSoloSave && (
                    <div className="cw-panel-accent flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <div className="text-xs font-black uppercase text-amber-300">
                          {t("resumeSolo.title")}
                        </div>
                        <p className="text-xs text-slate-200">
                          {t("resumeSolo.desc", { turn: resumableSoloSave.battle.turn })}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleResumeSoloSave}
                          className="cw-btn-lime px-4 py-1.5 text-xs"
                        >
                          {t("resumeSolo.resumeBtn")}
                        </button>
                        <button
                          type="button"
                          onClick={handleDiscardSoloSave}
                          className="cw-btn-ghost px-3 py-1.5 text-xs"
                        >
                          {t("resumeSolo.discardBtn")}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Battle Sub-mode Switcher */}
                  <div className="cw-panel-card flex flex-wrap items-center justify-between gap-2.5 p-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          cwAudio.playClick();
                          setBattleSubMode("campaign");
                        }}
                        className={`px-4 py-2 text-xs ${
                          battleSubMode === "campaign" ? "cw-btn-gold" : "cw-btn-ghost"
                        }`}
                      >
                        {t("battleTabCampaign")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          cwAudio.playClick();
                          setBattleSubMode("training");
                        }}
                        className={`px-4 py-2 text-xs ${
                          battleSubMode === "training" ? "cw-btn-rose" : "cw-btn-ghost"
                        }`}
                      >
                        {t("battleTabTraining")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          cwAudio.playClick();
                          setBattleSubMode("puzzle");
                        }}
                        className={`px-4 py-2 text-xs ${
                          battleSubMode === "puzzle" ? "cw-btn-sky" : "cw-btn-ghost"
                        }`}
                      >
                        {t("puzzle.tabBtn")}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {authenticated && (
                        <button
                          type="button"
                          onClick={() => void handleOpenHistory()}
                          className="cw-btn-ghost px-3 py-2 text-xs"
                        >
                          {t("history.btnOpen")}
                        </button>
                      )}
                      {authenticated && (state?.decks.length ?? 0) > 0 && (
                        <div className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/85 px-2.5 py-1 text-xs">
                          <span className="text-[10px] font-black uppercase text-slate-400">
                            {t("quickDeckLabel")}
                          </span>
                          <select
                            disabled={switchingDeck}
                            value={activeDeck?.id ?? ""}
                            onChange={(e) => void handleQuickSwitchDeck(e.target.value)}
                            className="bg-transparent text-xs font-bold text-amber-300 outline-none"
                          >
                            {(state?.decks ?? []).map((d) => {
                              const ok = validateDeck(d.mainCards, d.spCards, ownedQtyMap).valid;
                              return (
                                <option key={d.id} value={d.id} className="bg-slate-900 text-white">
                                  {`${d.name} (${d.mainCards.length}/${MAIN_DECK_SIZE}${ok ? " ✓" : " !"})`}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          cwAudio.playClick();
                          setShowAchievements(true);
                        }}
                        className="cw-btn-sky px-3.5 py-2 text-xs"
                      >
                        {t("achievementsPillBtn", {
                          unlocked: unlockedBadgesCount,
                          total: achievements.length,
                        })}
                      </button>
                    </div>
                  </div>

                  {/* Minimum 25-Card Deck Requirement Gate Notice */}
                  {authenticated && !meetsDeckMinRequirement && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-amber-400/75 bg-amber-950/45 px-4 py-3">
                      <div>
                        <div className="text-xs font-black uppercase text-amber-300">
                          {t("deckMinCardsTitle")}
                        </div>
                        <p className="text-xs text-amber-100/90">
                          {t("deckMinCardsBattleHint", {
                            have: playableMainCopies,
                            needed: MAIN_DECK_SIZE,
                          })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab("collection")}
                        className="cw-btn-gold px-3.5 py-1.5 text-xs"
                      >
                        {t("btnGoDeckBuilder")}
                      </button>
                    </div>
                  )}

                  {battleSubMode === "puzzle" ? (
                    (() => {
                      const pz = getDailyPuzzle(currentPuzzleDateKey());
                      const doneToday = Boolean(profile?.puzzleCompletedToday);
                      return (
                        <div className="cw-panel-accent space-y-4 p-5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <span className="cw-badge-gold px-2.5 py-0.5 text-[10px] uppercase">
                                {t("puzzle.badge")}
                              </span>
                              <h2 className="cw-comic-title mt-1 text-2xl text-amber-300">
                                {t(`puzzle.items.${pz.key}.title`)}
                              </h2>
                              <p className="mt-1 text-xs text-slate-200">
                                {t(`puzzle.items.${pz.key}.objective`)}
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-black ${
                                doneToday
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "bg-amber-400/20 text-amber-300"
                              }`}
                            >
                              {doneToday ? t("puzzle.statusDone") : t("puzzle.statusReady")}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/70 p-3 text-xs font-bold">
                            <span className="text-amber-300">
                              {t("puzzle.rewardLabel", {
                                zeni: pz.rewardZeni.toLocaleString(locale),
                                shards: pz.rewardShards,
                              })}
                            </span>
                            <button
                              type="button"
                              onClick={startDailyPuzzle}
                              className="cw-btn-lime px-5 py-2 text-xs"
                            >
                              {doneToday ? t("puzzle.playAgainBtn") : t("puzzle.startBtn")}
                            </button>
                          </div>
                        </div>
                      );
                    })()
                  ) : battleSubMode === "campaign" ? (
                    <CwCampaignMap
                      levels={AI_CAMPAIGN_LEVELS}
                      clearedLevel={clearedLevel}
                      authenticated={authenticated}
                      onStartLevel={startCampaignLevel}
                    />
                  ) : (
                    <div className="space-y-4">
                      <div className="cw-panel-accent flex flex-wrap items-center justify-between gap-3 p-4">
                        <div>
                          <h2 className="cw-comic-title text-2xl text-amber-300">
                            {t("training.title")}
                          </h2>
                          <p className="text-xs text-slate-300">{t("training.subtitle")}</p>
                        </div>
                        <span className="cw-badge-gold px-3 py-1 text-xs uppercase">
                          {t("training.tierCountBadge", { count: TRAINING_TIERS.length })}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {TRAINING_TIERS.map((tier) => {
                          const isDefeated = defeatedBosses.includes(tier.id);
                          const isUltimate = tier.id === "goku_eogt";
                          const isMajin = tier.id === "majin_buu";
                          const frameClass = isUltimate
                            ? "cw-ach-legendary"
                            : isMajin
                              ? "cw-ach-gold"
                              : "";
                          return (
                            <div
                              key={tier.id}
                              className={`cw-panel-card flex flex-col justify-between p-4 ${frameClass}`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={
                                      isUltimate
                                        ? "cw-badge-lime px-2.5 py-0.5 text-[10px] uppercase"
                                        : isMajin
                                          ? "cw-badge-gold px-2.5 py-0.5 text-[10px] uppercase"
                                          : "rounded bg-white/10 px-2 py-0.5 text-[10px] font-black uppercase text-sky-300"
                                    }
                                  >
                                    {t(`training.tiers.${tier.id}.badge`)}
                                  </span>
                                  {isDefeated && (
                                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                                      {t("campaignClearedBadge")}
                                    </span>
                                  )}
                                </div>

                                <div className="mt-3 flex items-center gap-3">
                                  <img
                                    src={cardThumbUrl(tier.bossCardId)}
                                    alt=""
                                    className="h-20 w-14 shrink-0 rounded-md border-2 border-amber-400/70 object-cover shadow-lg"
                                  />
                                  <div className="min-w-0">
                                    <h3 className="cw-comic-title text-xl text-white">
                                      {t(`training.tiers.${tier.id}.title`)}
                                    </h3>
                                    <div className="mt-0.5 text-[11px] font-bold text-amber-300">
                                      {t("campaignRewardHp", {
                                        zeni: tier.rewardZeni.toLocaleString(locale),
                                        hp: tier.startingHp.toLocaleString(locale),
                                      })}
                                    </div>
                                    {tier.bonusEnergyStart > 0 && (
                                      <div className="mt-0.5 text-[10px] font-black text-rose-300">
                                        {t("training.bonusEnergyTag", {
                                          bonus: tier.bonusEnergyStart,
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <p className="mt-2.5 text-xs text-slate-200">
                                  {t(`training.tiers.${tier.id}.desc`)}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() => startTrainingMatch(tier.id)}
                                className={`mt-4 w-full py-2.5 text-xs ${
                                  isUltimate
                                    ? "cw-btn-rose"
                                    : isMajin
                                      ? "cw-btn-gold"
                                      : "cw-btn-lime"
                                }`}
                              >
                                {t("training.btnStartTier")}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === "pvp" && (
            <CwPvpLobbyAndMatch
              authenticated={authenticated}
              isAdmin={Boolean(state?.isAdmin)}
              myUserId={profile?.userId ?? null}
              pvpCooldownUntil={profile?.pvpCooldownUntil ?? null}
              afkStrikesToForfeit={state?.settings?.battle.afkStrikesToForfeit ?? 2}
              seenCardIds={mergedSeenCardIds}
              onCardsSeen={handleCardsSeen}
              decks={state?.decks ?? []}
              inventory={state?.inventory.cards ?? []}
              openRooms={state?.openRooms ?? []}
              leaderboard={state?.leaderboard ?? []}
              tournament={state?.tournament ?? null}
              initialInviteCode={inviteParam}
              initialSpectateCode={spectateParam}
              quickQueueMode={quickQueueMode}
              onConsumeQuickQueue={consumeQuickQueue}
              onOpenCollection={() => setTab("collection")}
              onRefreshGlobal={refreshState}
              onNotify={notify}
            />
          )}

          {tab === "collection" && (
            <CwCollectionDeckView
              authenticated={authenticated}
              kiShards={profile?.kiShards ?? 0}
              inventory={state?.inventory.cards ?? []}
              decks={state?.decks ?? []}
              customCards={state?.customCards ?? []}
              circulation={state?.circulation ?? {}}
              unlockedPerkIds={unlockedPerkIds}
              seenCardIds={mergedSeenCardIds}
              foilCardIds={profile?.foilCardIds ?? []}
              claimedSeenMilestones={profile?.claimedSeenMilestones ?? []}
              onClaimSeenMilestone={handleClaimSeenMilestone}
              onRefresh={refreshState}
              onNotify={notify}
              onGoToShop={() => setTab("shop")}
              onViewOnMarket={(cardId) => {
                setMarketFocusCardId(cardId);
                setTab("market");
              }}
              onTestDeck={(testMain, testSp, testName) => {
                const botLevel = AI_CAMPAIGN_LEVELS[4] ?? AI_CAMPAIGN_LEVELS[0]!;
                const botDeck = buildCampaignLevelDeck(botLevel);
                const match = createBattleState({
                  id: `deck-test-${Date.now()}`,
                  p0StartingHp: botLevel.startingHp,
                  p1StartingHp: botLevel.startingHp,
                  p0: {
                    userId: profile?.userId ?? "guest-test",
                    discordId: profile?.discordId ?? null,
                    username: `${profile?.username ?? t("guestWarriorName")} — ${testName}`,
                    avatar: profile?.avatar ?? null,
                    mainCards: testMain,
                    spCards: testSp,
                    sleeve: "0000",
                  },
                  p1: {
                    userId: "ai-bot-test",
                    username: t(`campaign.${botLevel.key}.title`),
                    avatar: cardThumbUrl(botLevel.bossCardId),
                    mainCards: botDeck.mainCards,
                    spCards: botDeck.spCards,
                    sleeve: botDeck.sleeve,
                  },
                });
                cwAudio.playSpSummon();
                setIsPuzzleActive(false);
                setIsDeckTestActive(true);
                setActiveTrainingTier(null);
                setActiveLevel(null);
                setSoloRecorded(true);
                setSoloBattle(match);
                setTab("battle");
                notify(t("deckStrategy.testStartedToast"));
              }}
            />
          )}

          {tab === "shop" && (
            <CwBoosterShopView
              authenticated={authenticated}
              zeni={profile?.zeni ?? 0}
              boosterTickets={profile?.boosterTickets ?? 0}
              pityState={profile?.pityState ?? {}}
              season={fallbackSeason}
              zeniIndex={fallbackZeniIndex}
              quotes={fallbackQuotes}
              inventory={state?.inventory.cards ?? []}
              sealedPacks={
                state?.inventory.packs ??
                ({} as Record<PackId, { quantity: number; lockedQuantity: number }>)
              }
              onRefresh={refreshState}
              onNotify={notify}
            />
          )}

          {tab === "market" && (
            <CwMarketTradesView
              authenticated={authenticated}
              myUserId={profile?.userId ?? null}
              inventory={state?.inventory.cards ?? []}
              sealedPacks={
                state?.inventory.packs ??
                ({} as Record<PackId, { quantity: number; lockedQuantity: number }>)
              }
              listings={state?.market ?? []}
              trades={state?.trades ?? []}
              members={state?.members ?? []}
              focusCardId={marketFocusCardId}
              onFocusConsumed={consumeMarketFocus}
              onRefresh={refreshState}
              onNotify={notify}
            />
          )}
        </>
      )}

      {/* First-visit "How to play" walkthrough (re-openable from the hub) */}
      <CwHowToPlayModal
        open={howToOpen}
        onClose={closeHowTo}
        onStartTutorial={startTutorialFromGuide}
      />

      {/* 50-BADGE CATEGORIZED ACHIEVEMENTS MODAL */}
      {showAchievements && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:p-5"
          onClick={() => setShowAchievements(false)}
        >
          <div
            className="cw-panel-accent flex max-h-[90vh] w-full max-w-5xl flex-col p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/25 pb-3">
              <div>
                <h2 className="cw-comic-title text-2xl text-amber-300">
                  {t("achievements.title")}
                </h2>
                <p className="text-xs text-slate-300">
                  {t("achievements.subtitle", {
                    unlocked: unlockedBadgesCount,
                    total: achievements.length,
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAchievements(false)}
                className="cw-btn-ghost px-3 py-1.5 text-xs"
              >
                {t("close")}
              </button>
            </div>

            {/* Category Filter Strip */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(["all", "combat", "bosses", "collection", "economy", "decks", "pvp"] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      cwAudio.playClick();
                      setAchCategory(cat);
                    }}
                    className={`px-3 py-1 text-[11px] ${
                      achCategory === cat ? "cw-btn-gold" : "cw-btn-ghost"
                    }`}
                  >
                    {t(`achievements.categories.${cat}`)}
                  </button>
                ),
              )}
            </div>

            <div className="mt-4 grid flex-1 grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {filteredAchievements.map((badge) => {
                const pct = Math.min(100, Math.round((badge.progress / badge.target) * 100));
                const perkDef = PERK_BY_ACHIEVEMENT_ID.get(badge.id);
                return (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={() => {
                      cwAudio.playClick();
                      setSelectedAchId(badge.id);
                    }}
                    className={`cursor-pointer rounded-xl border-2 p-3 text-left transition hover:scale-[1.01] hover:border-amber-300 cw-ach-${badge.tier} ${
                      badge.unlocked ? "" : "opacity-75 grayscale-[40%] hover:opacity-100"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={
                          state?.settings?.achievementOverrides?.[badge.id]?.iconUrl ??
                          cardThumbUrl(badge.iconCardId)
                        }
                        alt=""
                        className="h-14 w-10 shrink-0 rounded border border-amber-300/70 object-cover shadow"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-300">
                            {t(`achievements.tiers.${badge.tier}`)}
                          </span>
                          <span
                            className={`text-[10px] font-black uppercase ${
                              badge.unlocked ? "text-lime-300" : "text-slate-400"
                            }`}
                          >
                            {badge.unlocked
                              ? t("achievements.unlockedLabel")
                              : `${badge.progress}/${badge.target}`}
                          </span>
                        </div>
                        <h3 className="mt-1 truncate text-xs font-black text-white">
                          {state?.settings?.achievementOverrides?.[badge.id]?.title ??
                            t(`achievements.items.${badge.id}.title`)}
                        </h3>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                          {state?.settings?.achievementOverrides?.[badge.id]?.desc ??
                            t(`achievements.items.${badge.id}.desc`)}
                        </p>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-950/90">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-lime-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {perkDef && (
                          <div className="mt-2 flex items-center justify-between gap-1.5 rounded-lg border border-fuchsia-400/45 bg-fuchsia-950/35 px-2 py-1 text-[10px] font-bold text-fuchsia-200">
                            <span className="truncate">
                              {t("achievements.unlocksPerkTag", {
                                perk: t(`perks.${perkDef.id}.title`),
                              })}
                            </span>
                            <span className="shrink-0 text-[9px] font-black uppercase text-amber-300">
                              {t("achievements.perkInspectHint")}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ACHIEVEMENT & DECK PERK DETAIL EXPLAINER MODAL */}
      {showAchievements &&
        selectedAchId &&
        (() => {
          const badge = achievements.find((a) => a.id === selectedAchId);
          if (!badge) return null;
          const perkDef = PERK_BY_ACHIEVEMENT_ID.get(badge.id);
          const pct = Math.min(100, Math.round((badge.progress / badge.target) * 100));
          const statChips: string[] = [];
          if (perkDef) {
            if (perkDef.bonusHp) {
              statChips.push(
                t("achievements.perkStatHp", { amount: perkDef.bonusHp.toLocaleString(locale) }),
              );
            }
            if (perkDef.bonusEnergy) {
              statChips.push(t("achievements.perkStatEnergy", { amount: perkDef.bonusEnergy }));
            }
            if (perkDef.bonusBank) {
              statChips.push(t("achievements.perkStatBank", { amount: perkDef.bonusBank }));
            }
            if (perkDef.bonusOpeningDraw) {
              statChips.push(t("achievements.perkStatDraw", { amount: perkDef.bonusOpeningDraw }));
            }
            if (perkDef.firstUnitAtkBonus) {
              statChips.push(
                t("achievements.perkStatFirstAtk", {
                  amount: perkDef.firstUnitAtkBonus.toLocaleString(locale),
                }),
              );
            }
            if (perkDef.firstGuardHpBonus) {
              statChips.push(
                t("achievements.perkStatGuardHp", {
                  amount: perkDef.firstGuardHpBonus.toLocaleString(locale),
                }),
              );
            }
            if (perkDef.firstUnitShield) {
              statChips.push(t("achievements.perkStatShield"));
            }
            if (perkDef.requiresChosenCard) {
              statChips.push(t("achievements.perkStatChooseCard"));
            }
            if (perkDef.bonusSymbols) {
              const syms = Object.entries(perkDef.bonusSymbols)
                .filter(([, n]) => (n ?? 0) > 0)
                .map(([sym, n]) => `+${n} ${t(`symbol.${sym}`)}`)
                .join(" · ");
              if (syms) statChips.push(syms);
            }
          }
          return (
            <div
              className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm"
              onClick={() => setSelectedAchId(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                className={`cw-panel-accent cw-modal-pop w-full max-w-lg space-y-4 p-5 cw-ach-${badge.tier}`}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        state?.settings?.achievementOverrides?.[badge.id]?.iconUrl ??
                        cardThumbUrl(badge.iconCardId)
                      }
                      alt=""
                      className="h-20 w-14 shrink-0 rounded-lg border-2 border-amber-300 object-cover shadow-lg"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-950 px-2 py-0.5 text-[10px] font-black uppercase text-amber-300">
                          {t(`achievements.tiers.${badge.tier}`)}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                            badge.unlocked
                              ? "bg-lime-400 text-slate-950"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          {badge.unlocked
                            ? t("achievements.unlockedLabel")
                            : `${badge.progress} / ${badge.target}`}
                        </span>
                      </div>
                      <h3 className="cw-comic-title text-xl text-white">
                        {state?.settings?.achievementOverrides?.[badge.id]?.title ??
                          t(`achievements.items.${badge.id}.title`)}
                      </h3>
                      <p className="text-xs text-slate-200">
                        {state?.settings?.achievementOverrides?.[badge.id]?.desc ??
                          t(`achievements.items.${badge.id}.desc`)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedAchId(null)}
                    className="cw-btn-ghost shrink-0 px-2.5 py-1 text-xs"
                  >
                    {t("close")}
                  </button>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-950">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-lime-400 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {perkDef ? (
                  <div className="space-y-2.5 rounded-xl border-2 border-fuchsia-400/50 bg-fuchsia-950/35 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-fuchsia-200">
                        {t("achievements.perkDetailHeading")}
                      </span>
                      <span className="rounded bg-slate-950/80 px-2 py-0.5 text-[9px] font-black uppercase text-amber-300">
                        {t("perkOneMaxBadge")}
                      </span>
                    </div>
                    <div className="text-base font-black text-amber-300">
                      {t(`perks.${perkDef.id}.title`)}
                    </div>
                    <p className="text-xs leading-relaxed text-white">
                      {t(`perks.${perkDef.id}.desc`)}
                    </p>
                    {statChips.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {statChips.map((chip, idx) => (
                          <span
                            key={`pstat-${idx}`}
                            className="rounded-full border border-amber-400/50 bg-slate-950/85 px-2.5 py-0.5 text-[11px] font-black text-amber-200"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-[11px] text-fuchsia-100/85">
                      {badge.unlocked
                        ? t("achievements.perkHowToEquipUnlocked")
                        : t("achievements.perkHowToEquipLocked")}
                    </p>
                    {badge.unlocked && (
                      <button
                        type="button"
                        onClick={() => {
                          cwAudio.playClick();
                          setSelectedAchId(null);
                          setShowAchievements(false);
                          setTab("collection");
                        }}
                        className="cw-btn-lime w-full py-2 text-xs"
                      >
                        {t("achievements.perkEquipCta")}
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-300">{t("achievements.noPerkForBadge")}</p>
                )}
              </div>
            </div>
          );
        })()}
      {/* Gift / Promo Code Reward Celebration Modal */}
      {promoGrant && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm"
          onClick={() => setPromoGrant(null)}
        >
          <div
            className="cw-panel-accent w-full max-w-lg space-y-4 p-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cw-badge-lime mx-auto inline-block px-3 py-0.5 text-[11px] uppercase">
              {promoGrant.code}
            </div>
            <h3 className="cw-menu-btn-title text-2xl uppercase text-amber-300">
              {t("promoGrantModalTitle")}
            </h3>
            {promoGrant.description && (
              <p className="text-xs font-semibold text-slate-300">{promoGrant.description}</p>
            )}

            <div className="flex flex-wrap justify-center gap-2 text-xs font-black">
              {promoGrant.rewardZeni > 0 && (
                <span className="rounded-lg border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-amber-300">
                  {`+${t("zeniAmount", { amount: promoGrant.rewardZeni.toLocaleString(locale) })}`}
                </span>
              )}
              {promoGrant.rewardShards > 0 && (
                <span className="rounded-lg border border-sky-400/50 bg-sky-500/20 px-3 py-1.5 text-sky-200">
                  {`+${t("kiShardsAmount", { amount: promoGrant.rewardShards.toLocaleString(locale) })}`}
                </span>
              )}
              {promoGrant.rewardPackId && promoGrant.rewardPackQty > 0 && (
                <span className="rounded-lg border border-purple-400/50 bg-purple-500/20 px-3 py-1.5 text-purple-200">
                  {`+${promoGrant.rewardPackQty}× ${t(`packs.${promoGrant.rewardPackId}.name`)}`}
                </span>
              )}
            </div>

            {promoGrant.grantedCardIds.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {promoGrant.grantedCardIds.map((cid, idx) => {
                  const c = CARD_BY_ID.get(cid);
                  return (
                    <div key={`${cid}-${idx}`} className="flex flex-col items-center gap-1">
                      <img
                        src={cardThumbUrl(cid)}
                        alt=""
                        className="h-24 w-16 rounded-lg border-2 border-amber-400 object-cover shadow-lg"
                      />
                      {c && (
                        <span className="max-w-[72px] truncate text-[10px] font-bold text-slate-200">
                          {translateCardName(c.name, locale)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setPromoGrant(null)}
              className="cw-btn-gold w-full py-2 text-xs"
            >
              {t("close")}
            </button>
          </div>
        </div>
      )}
      {/* MATCH HISTORY & FRENCH REPLAY MODAL */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm"
          onClick={() => {
            setHistoryOpen(false);
            setHistoryReplay(null);
          }}
        >
          <div
            className="cw-panel-accent cw-modal-pop flex max-h-[86vh] w-full max-w-3xl flex-col gap-3 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
              <h3 className="cw-comic-title text-xl text-amber-300">
                {historyReplay ? t("history.replayTitle") : t("history.title")}
              </h3>
              <div className="flex items-center gap-2">
                {historyReplay && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/card-warriors?replay=${encodeURIComponent(historyReplay.id)}`;
                        void navigator.clipboard
                          ?.writeText(url)
                          .then(() => notify(t("history.replayLinkCopied")))
                          .catch(() => notify(url));
                      }}
                      className="cw-btn-sky px-3 py-1 text-xs"
                    >
                      {t("history.copyReplayLinkBtn")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryReplay(null)}
                      className="cw-btn-ghost px-3 py-1 text-xs"
                    >
                      {t("history.backBtn")}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setHistoryOpen(false);
                    setHistoryReplay(null);
                  }}
                  className="cw-btn-ghost px-3 py-1 text-xs"
                >
                  {t("close")}
                </button>
              </div>
            </div>

            {historyReplay ? (
              <div className="flex min-h-0 flex-1 flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={historyReplayStep <= 0}
                    onClick={() => setHistoryReplayStep((s) => Math.max(0, s - 1))}
                    className="cw-btn-ghost px-3 py-1 text-xs"
                  >
                    {t("prevPage")}
                  </button>
                  <span className="text-xs font-black text-amber-300">
                    {`${Math.min(historyReplay.events.length, historyReplayStep + 1)} / ${Math.max(1, historyReplay.events.length)}`}
                  </span>
                  <button
                    type="button"
                    disabled={historyReplayStep >= historyReplay.events.length - 1}
                    onClick={() =>
                      setHistoryReplayStep((s) =>
                        Math.min(Math.max(0, historyReplay.events.length - 1), s + 1),
                      )
                    }
                    className="cw-btn-gold px-3 py-1 text-xs"
                  >
                    {t("nextPage")}
                  </button>
                </div>
                <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
                  {historyReplay.events.slice(0, historyReplayStep + 1).map((ev, idx) => (
                    <div
                      key={`${historyReplay.id}-${ev.seq}-${idx}`}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs ${
                        idx === historyReplayStep
                          ? "border-amber-400 bg-amber-400/15 text-white"
                          : "border-white/10 bg-slate-950/75 text-slate-300"
                      }`}
                    >
                      <span className="font-black text-amber-300">{`#${idx + 1}`}</span>
                      <span className="flex-1 font-semibold">
                        {localizeBattleEventSummary(ev, null, locale)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : historyLoading ? (
              <p className="py-8 text-center text-xs font-bold text-slate-300">
                {t("history.loading")}
              </p>
            ) : historyEntries.length === 0 ? (
              <p className="py-8 text-center text-xs font-bold text-slate-400">
                {t("history.empty")}
              </p>
            ) : (
              <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                {historyEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/12 bg-slate-950/80 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                            entry.result === "win"
                              ? "bg-emerald-500/25 text-emerald-300"
                              : "bg-rose-500/25 text-rose-300"
                          }`}
                        >
                          {entry.result === "win" ? t("history.win") : t("history.loss")}
                        </span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                          {t(`history.modes.${entry.mode}`)}
                        </span>
                        <span className="truncate font-black text-white">{entry.opponentName}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                        <span>{t("history.turns", { turns: entry.turns })}</span>
                        {entry.zeniReward > 0 && (
                          <span className="text-amber-300">
                            {t("history.zeniGain", {
                              amount: entry.zeniReward.toLocaleString(locale),
                            })}
                          </span>
                        )}
                        {entry.deckName && <span>{entry.deckName}</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={entry.events.length === 0}
                      onClick={() => {
                        setHistoryReplay(entry);
                        setHistoryReplayStep(0);
                      }}
                      className="cw-btn-sky px-3 py-1 text-[11px]"
                    >
                      {t("history.watchBtn")}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <CwSeasonPassModal
        open={seasonPassOpen}
        onClose={() => setSeasonPassOpen(false)}
        authenticated={authenticated}
        myUserId={profile?.userId ?? null}
        zeni={profile?.zeni ?? 0}
        members={state?.members ?? []}
        onRefreshGlobal={refreshState}
        onNotify={notify}
      />

      <CwWorldBossModal
        open={worldBossOpen}
        onClose={() => setWorldBossOpen(false)}
        authenticated={authenticated}
        onRefreshGlobal={refreshState}
        onNotify={notify}
      />

      <CwDojoModal
        open={dojoOpen}
        onClose={() => setDojoOpen(false)}
        authenticated={authenticated}
        onRefreshGlobal={refreshState}
        onNotify={notify}
      />

      <CwDraftModal
        open={draftOpen}
        onClose={() => setDraftOpen(false)}
        onLaunchDraft={startDraftBattle}
      />

      <CwExtrasModals
        openKind={extrasModal}
        authenticated={authenticated}
        onClose={() => setExtrasModal(null)}
        onRefreshGlobal={refreshState}
        onNotify={notify}
      />
    </div>
  );
}
