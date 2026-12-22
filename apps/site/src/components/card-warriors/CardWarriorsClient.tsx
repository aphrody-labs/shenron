// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { computeCardWarriorsAchievements } from "@/lib/card-warriors/achievements";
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
  buildStarterGrant,
  CARD_LIST,
  cardThumbUrl,
  countPlayableMainCopies,
  MAIN_DECK_SIZE,
} from "@/lib/card-warriors/catalog";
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
import type {
  AiCampaignLevel,
  BattleAction,
  BattleState,
  CwDeck,
  CwProfileSummary,
  DynamicPackQuote,
  LeaderboardEntry,
  MarketListing,
  OwnedCardRecord,
  PackId,
  SeasonInfo,
  TradeOffer,
  WagerConfig,
  ZeniMarketIndex,
} from "@/lib/card-warriors/types";
import { CwBattleArena } from "./CwBattleArena";
import { CwBoosterShopView } from "./CwBoosterShopView";
import { CwCollectionDeckView } from "./CwCollectionDeckView";
import { CwMarketTradesView } from "./CwMarketTradesView";
import { CwPvpLobbyAndMatch } from "./CwPvpLobbyAndMatch";

type HubTab = "battle" | "pvp" | "collection" | "shop" | "market";
type BattleSubMode = "campaign" | "training";

interface StateResponse {
  ok: boolean;
  authenticated: boolean;
  profile: CwProfileSummary | null;
  inventory: {
    cards: OwnedCardRecord[];
    packs: Record<PackId, { quantity: number; lockedQuantity: number }>;
  };
  decks: CwDeck[];
  season: SeasonInfo;
  quotes: DynamicPackQuote[];
  zeniIndex: ZeniMarketIndex;
  circulation: Record<number, { ownerCount: number; totalCopies: number }>;
  market: MarketListing[];
  trades: TradeOffer[];
  members: {
    userId: string;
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
}

export function CardWarriorsClient() {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const inviteParam = searchParams.get("invite");

  const [tab, setTab] = useState<HubTab>(inviteParam ? "pvp" : "battle");
  const [battleSubMode, setBattleSubMode] = useState<BattleSubMode>("campaign");
  const [showAchievements, setShowAchievements] = useState(false);
  const [state, setState] = useState<StateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  // Solo Battle state (supports both 8-Level Campaign and 6-Tier Free Training)
  const [activeLevel, setActiveLevel] = useState<AiCampaignLevel | null>(AI_CAMPAIGN_LEVELS[0]!);
  const [activeTrainingTier, setActiveTrainingTier] = useState<TrainingTierConfig | null>(null);
  const [soloBattle, setSoloBattle] = useState<BattleState | null>(null);
  const [soloRecorded, setSoloRecorded] = useState(false);

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 4200);
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch("/api/card-warriors/state", { cache: "no-store" });
      const data = (await res.json()) as StateResponse;
      if (data.ok) setState(data);
    } catch {
      notify(t("errLoadState"), true);
    } finally {
      setLoading(false);
    }
  }, [notify, t]);

  useEffect(() => {
    void refreshState();
  }, [refreshState]);

  const activeAiDifficulty: AiDifficultyTier =
    activeTrainingTier?.aiDifficulty ?? activeLevel?.aiDifficulty ?? "easy";

  // AI turn runner for Campaign & 6-Tier Free Training
  useEffect(() => {
    if (!soloBattle || soloBattle.phase !== "main" || soloBattle.activePlayer !== 1) return;
    const delayMs =
      activeAiDifficulty === "goku_eogt" || activeAiDifficulty === "majin_buu" ? 560 : 680;
    const timer = setTimeout(() => {
      const nextAct = chooseNextAiAction(soloBattle, activeAiDifficulty);
      const res = applyBattleAction(soloBattle, 1, nextAct);
      if (res.ok) setSoloBattle(res.state);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [soloBattle, activeAiDifficulty]);

  // Award Zeni, XP, Campaign progress & Training Boss Kills when match finishes
  useEffect(() => {
    if (!soloBattle || soloBattle.phase !== "finished" || soloRecorded) return;
    setSoloRecorded(true);
    if (!state?.authenticated) return;
    const won = soloBattle.winner === 0;
    const payload = activeTrainingTier
      ? { trainingTier: activeTrainingTier.id, won }
      : { level: activeLevel?.level ?? 1, won };
    fetch("/api/card-warriors/solo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => r.json())
      .then((d: { ok: boolean; zeniReward?: number }) => {
        if (d.ok && d.zeniReward) {
          notify(t("soloRewardToast", { amount: d.zeniReward.toLocaleString(locale) }));
          void refreshState();
        }
      })
      .catch(() => {});
  }, [
    soloBattle,
    soloRecorded,
    state?.authenticated,
    activeLevel?.level,
    activeTrainingTier,
    locale,
    notify,
    refreshState,
    t,
  ]);

  const profile = state?.profile ?? null;
  const authenticated = Boolean(state?.authenticated);
  const clearedLevel = profile?.aiLevelCleared ?? 0;
  const defeatedBosses = profile?.defeatedBosses ?? [];

  const ownedQtyMap = useMemo(() => {
    const m = new Map<number, number>();
    for (const r of state?.inventory.cards ?? []) m.set(r.cardId, r.quantity);
    return m;
  }, [state?.inventory.cards]);

  const playableMainCopies = useMemo(
    () => countPlayableMainCopies(ownedQtyMap),
    [ownedQtyMap],
  );
  const activeDeck = useMemo(
    () => state?.decks.find((d) => d.isActive) ?? state?.decks[0] ?? null,
    [state?.decks],
  );
  const meetsDeckMinRequirement =
    !authenticated || (playableMainCopies >= MAIN_DECK_SIZE && (activeDeck?.mainCards.length ?? 0) === MAIN_DECK_SIZE);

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

  const startCampaignLevel = (levelNum: number) => {
    const levelDef = getCampaignLevel(levelNum);
    if (!levelDef.isTutorial && !meetsDeckMinRequirement) {
      notify(t("deckMinCardsBattleLock", { needed: MAIN_DECK_SIZE }), true);
      setTab("collection");
      return;
    }
    setActiveTrainingTier(null);
    setActiveLevel(levelDef);
    setSoloRecorded(false);
    const fallback = buildStarterGrant();
    const aiDeck = buildCampaignLevelDeck(levelDef);

    const match = createBattleState({
      id: `campaign-${levelDef.level}-${Date.now()}`,
      startingHp: levelDef.startingHp,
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
        userId: `ai-lvl-${levelDef.level}`,
        username: t(`campaign.${levelDef.key}.title`),
        avatar: cardThumbUrl(levelDef.bossCardId),
        mainCards: aiDeck.mainCards,
        spCards: aiDeck.spCards,
        sleeve: aiDeck.sleeve,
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
    const tier = getTrainingTier(tierId);
    setActiveLevel(null);
    setActiveTrainingTier(tier);
    setSoloRecorded(false);
    const fallback = buildStarterGrant();
    const aiDeck = buildTrainingTierDeck(tier);

    const match = createBattleState({
      id: `training-${tier.id}-${Date.now()}`,
      p0StartingHp: Math.min(30000, tier.startingHp),
      p1StartingHp: tier.startingHp,
      p1BonusEnergy: tier.bonusEnergyStart,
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

  const handleSoloAction = (action: BattleAction) => {
    if (!soloBattle) return;
    const res = applyBattleAction(soloBattle, 0, action);
    if (res.ok) {
      setSoloBattle(res.state);
    } else {
      notify(t("errBattleActionInvalid"), true);
    }
  };

  const fallbackSeason = state?.season ?? getCurrentSeasonInfo();
  const fallbackQuotes = state?.quotes ?? computeAllPackQuotes({});
  const fallbackZeniIndex = state?.zeniIndex ?? computeZeniMarketIndex(fallbackQuotes);

  return (
    <div className="cw-root space-y-5 pb-10">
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

      {/* RADIAL DRAGON BALL CARD WARRIORS HOME HUB */}
      <section className="cw-hub-hero p-4 sm:p-6">
        <div className="cw-hub-speedlines" />
        <div className="relative z-10 grid grid-cols-1 items-center gap-4 lg:grid-cols-[1fr_auto_330px] lg:gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="cw-badge-lime px-3 py-0.5 text-[11px] uppercase tracking-wider shadow">
                {t("heroBadge", { count: CARD_LIST.length })}
              </span>
              <span className="cw-badge-gold px-2.5 py-0.5 text-[11px] uppercase">
                {t("seasonBadge", { num: fallbackSeason.seasonNumber })}
              </span>
              <button
                type="button"
                onClick={() => setShowAchievements(true)}
                className="cw-btn-sky px-2.5 py-0.5 text-[11px]"
              >
                {t("achievementsPillBtn", {
                  unlocked: unlockedBadgesCount,
                  total: achievements.length,
                })}
              </button>
            </div>
            <h1 className="cw-comic-title mt-2 text-2xl text-white sm:text-5xl">
              {t("heroTitle")}
            </h1>
            <p className="mt-2 max-w-xl text-xs font-semibold text-amber-50/95 sm:text-sm">
              {t("heroSubtitle")}
            </p>
          </div>

          {/* Center Emblem */}
          <div className="hidden lg:flex">
            <div className="cw-hub-emblem">
              <span className="cw-comic-title text-2xl text-amber-300">{t("emblemShort")}</span>
            </div>
          </div>

          {/* Scouter Profile Panel */}
          <div className="cw-panel-accent p-3.5 backdrop-blur-sm sm:p-4">
            {authenticated && profile ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400 bg-slate-800 text-sm font-black text-amber-300">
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

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-white/5 px-2.5 py-1.5">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      {t("yourZeniLabel")}
                    </div>
                    <div className="font-black text-amber-300">
                      {t("zeniAmount", { amount: profile.zeni.toLocaleString(locale) })}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/5 px-2.5 py-1.5">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      {t("profileCollectionLabel")}
                    </div>
                    <div className="font-black text-sky-300">
                      {`${profile.uniqueCards} / ${CARD_LIST.length}`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                  <span>{t("profileRecord", { wins: profile.wins, losses: profile.losses })}</span>
                  <button
                    type="button"
                    onClick={() => setShowAchievements(true)}
                    className="font-black text-amber-300 underline decoration-amber-400/50 underline-offset-2 hover:text-amber-200"
                  >
                    {t("achievementsOpenLink", {
                      unlocked: unlockedBadgesCount,
                      total: achievements.length,
                    })}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-center">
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

        {/* Radial Wedge Navigation Bar */}
        <div className="relative z-10 mt-4 grid grid-cols-2 gap-2 sm:mt-5 sm:grid-cols-5 sm:gap-2.5">
          {(
            [
              { id: "battle", bg: "linear-gradient(135deg, #f97316, #b91c1c)" },
              { id: "pvp", bg: "linear-gradient(135deg, #e11d48, #6d28d9)" },
              { id: "collection", bg: "linear-gradient(135deg, #2563eb, #0f172a)" },
              { id: "shop", bg: "linear-gradient(135deg, #eab308, #c2410c)" },
              { id: "market", bg: "linear-gradient(135deg, #10b981, #0f766e)" },
            ] as const
          ).map((nav) => (
            <button
              key={nav.id}
              type="button"
              onClick={() => setTab(nav.id)}
              style={{ background: nav.bg }}
              className={`cw-nav-wedge px-3 py-2.5 text-left sm:py-3 ${
                tab === nav.id ? "cw-nav-wedge-active" : ""
              }`}
            >
              <div className="cw-comic-title text-sm text-white sm:text-lg">
                {t(`nav.${nav.id}.title`)}
              </div>
              <div className="mt-0.5 text-[10px] font-bold text-white/85">
                {t(`nav.${nav.id}.sub`)}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ACTIVE VIEW */}
      {loading && !state ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-12 text-center text-sm font-bold text-slate-300">
          {t("loading")}
        </div>
      ) : (
        <>
          {tab === "battle" && (
            <div className="space-y-4">
              {soloBattle ? (
                <CwBattleArena
                  battle={soloBattle}
                  viewerIndex={0}
                  isTutorial={Boolean(activeLevel?.isTutorial)}
                  onAction={handleSoloAction}
                  onExit={() => setSoloBattle(null)}
                />
              ) : (
                <div className="space-y-4">
                  {/* Battle Sub-mode Switcher: 8-Level Campaign vs 6-Tier Free Training */}
                  <div className="cw-panel-card flex flex-wrap items-center justify-between gap-2.5 p-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setBattleSubMode("campaign")}
                        className={`px-4 py-2 text-xs ${
                          battleSubMode === "campaign" ? "cw-btn-gold" : "cw-btn-ghost"
                        }`}
                      >
                        {t("battleTabCampaign")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBattleSubMode("training")}
                        className={`px-4 py-2 text-xs ${
                          battleSubMode === "training" ? "cw-btn-rose" : "cw-btn-ghost"
                        }`}
                      >
                        {t("battleTabTraining")}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAchievements(true)}
                      className="cw-btn-sky px-3.5 py-2 text-xs"
                    >
                      {t("achievementsPillBtn", {
                        unlocked: unlockedBadgesCount,
                        total: achievements.length,
                      })}
                    </button>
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

                  {battleSubMode === "campaign" ? (
                    <div className="space-y-4">
                      <div className="cw-panel-accent flex flex-wrap items-center justify-between gap-3 p-4">
                        <div>
                          <h2 className="cw-comic-title text-2xl text-amber-300">
                            {t("campaignTitle")}
                          </h2>
                          <p className="text-xs text-slate-300">{t("campaignSubtitle")}</p>
                        </div>
                        <span className="cw-badge-lime px-3 py-1 text-xs">
                          {t("campaignProgress", {
                            cleared: clearedLevel,
                            total: AI_CAMPAIGN_LEVELS.length,
                          })}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {AI_CAMPAIGN_LEVELS.map((lvl) => {
                          const unlocked = !authenticated || lvl.level <= clearedLevel + 1;
                          const cleared = lvl.level <= clearedLevel;
                          return (
                            <div
                              key={lvl.level}
                              className={`cw-panel-card flex flex-col justify-between p-4 ${
                                !unlocked ? "opacity-55 grayscale-[45%]" : ""
                              }`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={
                                      lvl.isTutorial
                                        ? "cw-badge-lime px-2 py-0.5 text-[10px] uppercase"
                                        : "cw-badge-gold px-2 py-0.5 text-[10px] uppercase"
                                    }
                                  >
                                    {lvl.isTutorial
                                      ? t("campaignTutorialBadge")
                                      : t("campaignLevelBadge", { level: lvl.level })}
                                  </span>
                                  {cleared && (
                                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">
                                      {t("campaignClearedBadge")}
                                    </span>
                                  )}
                                </div>

                                <div className="mt-3 flex items-center gap-3">
                                  <img
                                    src={cardThumbUrl(lvl.bossCardId)}
                                    alt=""
                                    className="h-16 w-12 shrink-0 rounded-md border border-amber-400/60 object-cover shadow"
                                  />
                                  <div className="min-w-0">
                                    <h3 className="cw-comic-title truncate text-lg text-white">
                                      {t(`campaign.${lvl.key}.title`)}
                                    </h3>
                                    <div className="text-[11px] font-bold text-amber-300">
                                      {t("campaignRewardHp", {
                                        zeni: lvl.rewardZeni.toLocaleString(locale),
                                        hp: lvl.startingHp.toLocaleString(locale),
                                      })}
                                    </div>
                                  </div>
                                </div>

                                <p className="mt-2 text-xs text-slate-300">
                                  {t(`campaign.${lvl.key}.desc`)}
                                </p>
                              </div>

                              <button
                                type="button"
                                disabled={!unlocked}
                                onClick={() => startCampaignLevel(lvl.level)}
                                className={`mt-4 w-full py-2 text-xs ${
                                  lvl.isTutorial ? "cw-btn-lime" : "cw-btn-gold"
                                }`}
                              >
                                {!unlocked
                                  ? t("campaignLockedBtn")
                                  : lvl.isTutorial
                                    ? t("btnStartTutorial")
                                    : t("btnStartSoloDuel")}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    /* 6-TIER FREE TRAINING ARENA: Facile -> Moyen -> Difficile -> Hardcore -> Majin Buu -> Goku EoGT */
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
              myUserId={profile?.userId ?? null}
              pvpCooldownUntil={profile?.pvpCooldownUntil ?? null}
              decks={state?.decks ?? []}
              inventory={state?.inventory.cards ?? []}
              openRooms={state?.openRooms ?? []}
              leaderboard={state?.leaderboard ?? []}
              initialInviteCode={inviteParam}
              onRefreshGlobal={refreshState}
              onNotify={notify}
            />
          )}

          {tab === "collection" && (
            <CwCollectionDeckView
              authenticated={authenticated}
              inventory={state?.inventory.cards ?? []}
              decks={state?.decks ?? []}
              circulation={state?.circulation ?? {}}
              onRefresh={refreshState}
              onNotify={notify}
              onGoToShop={() => setTab("shop")}
            />
          )}

          {tab === "shop" && (
            <CwBoosterShopView
              authenticated={authenticated}
              zeni={profile?.zeni ?? 0}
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
              onRefresh={refreshState}
              onNotify={notify}
            />
          )}
        </>
      )}

      {/* ACHIEVEMENT BADGES (BADGES DE SUCCÈS) MODAL */}
      {showAchievements && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:p-5"
          onClick={() => setShowAchievements(false)}
        >
          <div
            className="cw-panel-accent max-h-[90vh] w-full max-w-4xl overflow-y-auto p-4 sm:p-6"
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

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {achievements.map((badge) => {
                const pct = Math.min(100, Math.round((badge.progress / badge.target) * 100));
                return (
                  <div
                    key={badge.id}
                    className={`rounded-xl border-2 p-3 transition cw-ach-${badge.tier} ${
                      badge.unlocked ? "" : "opacity-60 grayscale-[55%]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={cardThumbUrl(badge.iconCardId)}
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
                          {t(`achievements.items.${badge.id}.title`)}
                        </h3>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                          {t(`achievements.items.${badge.id}.desc`)}
                        </p>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-950/90">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-lime-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
