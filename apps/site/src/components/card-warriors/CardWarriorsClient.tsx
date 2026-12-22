// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  computeCardWarriorsAchievements,
  type AchievementCategory,
} from "@/lib/card-warriors/achievements";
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
  buildStarterGrant,
  CARD_LIST,
  cardThumbUrl,
  countPlayableMainCopies,
  MAIN_DECK_SIZE,
} from "@/lib/card-warriors/catalog";
import { buildDailyMissionsState } from "@/lib/card-warriors/economy-extras";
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
  DailyMissionsState,
  DynamicPackQuote,
  LeaderboardEntry,
  MarketListing,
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

  const [tab, setTab] = useState<HubTab>(inviteParam || spectateParam ? "pvp" : "battle");
  const [battleSubMode, setBattleSubMode] = useState<BattleSubMode>("campaign");
  const [showAchievements, setShowAchievements] = useState(false);
  const [achCategory, setAchCategory] = useState<"all" | AchievementCategory>("all");
  const [claimingMissionId, setClaimingMissionId] = useState<string | null>(null);
  const [hubCardFailed, setHubCardFailed] = useState(false);
  const [state, setState] = useState<StateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  // Solo Battle state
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
    if (!levelDef.isTutorial && !meetsDeckMinRequirement) {
      notify(t("deckMinCardsBattleLock", { needed: MAIN_DECK_SIZE }), true);
      setTab("collection");
      return;
    }
    cwAudio.playClick();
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
    cwAudio.playClick();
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
  const customProfileCardSrc =
    profile?.discordId && /^\d{15,22}$/.test(profile.discordId)
      ? `/api/public/profile/${profile.discordId}/card.png`
      : null;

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

      {/* REDESIGNED HOME HUB (Hidden during active Solo Battle for Zero-Scroll PC immersion!) */}
      {!soloBattle && (
        <section className="cw-hero-v5 p-4 sm:p-5">
          <div className="cw-hub-speedlines" />

          <div className="relative z-10 grid grid-cols-1 items-center gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,360px)]">
            {/* Left: Official Dragon Ball Card Warriors Logo + Season/Badges Strip */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="cw-badge-lime px-3 py-0.5 text-[11px] uppercase tracking-wider shadow">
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
              </div>

              <div className="pt-1">
                <img
                  src="/images/card-warriors-logo.png"
                  alt=""
                  className="cw-logo-glow h-auto w-full max-w-[430px]"
                />
                <h1 className="sr-only">{t("heroTitle")}</h1>
              </div>

              <p className="max-w-2xl text-xs font-semibold text-amber-50/90 sm:text-sm">
                {t("heroSubtitle")}
              </p>
            </div>

            {/* Right: Uncropped Official Custom DBFR Profile Card + Live Wallet Strip */}
            <div className="cw-panel-accent space-y-2.5 p-3 backdrop-blur-sm">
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
          <div className="relative z-10 mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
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
                <div className="flex items-center gap-2 text-white">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-950/35 shadow-inner">
                    <HubTileIcon tab={nav.id} />
                  </span>
                  <div className="min-w-0">
                    <div className="cw-comic-title truncate text-sm text-white sm:text-base">
                      {t(`nav.${nav.id}.title`)}
                    </div>
                    <div className="truncate text-[10px] font-bold text-white/85">
                      {t(`nav.${nav.id}.sub`)}
                    </div>
                  </div>
                </div>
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
                      onClick={() => setSoloBattle(null)}
                      className="cw-btn-ghost px-3 py-1.5 text-xs"
                    >
                      {t("hudReturnLobby")}
                    </button>
                  </div>
                  <CwBattleArena
                    battle={soloBattle}
                    viewerIndex={0}
                    isTutorial={Boolean(activeLevel?.isTutorial)}
                    onAction={handleSoloAction}
                    onExit={() => setSoloBattle(null)}
                  />
                </div>
              ) : (
                <div className="space-y-4">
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
                    </div>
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
              tournament={state?.tournament ?? null}
              initialInviteCode={inviteParam}
              initialSpectateCode={spectateParam}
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
