// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  AI_CAMPAIGN_LEVELS,
  buildCampaignLevelDeck,
  getCampaignLevel,
} from "@/lib/card-warriors/campaign";
import { buildStarterGrant, CARD_LIST, cardThumbUrl } from "@/lib/card-warriors/catalog";
import {
  applyBattleAction,
  chooseNextAiAction,
  createBattleState,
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
  const [state, setState] = useState<StateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  // Progressive Campaign AI battle state (Levels 1..8, Level 1 = Guided Tutorial)
  const [activeLevel, setActiveLevel] = useState<AiCampaignLevel>(AI_CAMPAIGN_LEVELS[0]!);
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

  // AI turn runner for Progressive Campaign Battle
  useEffect(() => {
    if (!soloBattle || soloBattle.phase !== "main" || soloBattle.activePlayer !== 1) return;
    const timer = setTimeout(() => {
      const nextAct = chooseNextAiAction(soloBattle, activeLevel.aiDifficulty);
      const res = applyBattleAction(soloBattle, 1, nextAct);
      if (res.ok) setSoloBattle(res.state);
    }, 680);
    return () => clearTimeout(timer);
  }, [soloBattle, activeLevel.aiDifficulty]);

  // Award Campaign Zeni, XP & unlock next level when match finishes
  useEffect(() => {
    if (!soloBattle || soloBattle.phase !== "finished" || soloRecorded) return;
    setSoloRecorded(true);
    if (!state?.authenticated) return;
    const won = soloBattle.winner === 0;
    fetch("/api/card-warriors/solo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ level: activeLevel.level, won }),
    })
      .then((r) => r.json())
      .then((d: { ok: boolean; zeniReward?: number }) => {
        if (d.ok && d.zeniReward) {
          notify(t("soloRewardToast", { amount: d.zeniReward.toLocaleString(locale) }));
          void refreshState();
        }
      })
      .catch(() => {});
  }, [soloBattle, soloRecorded, state?.authenticated, activeLevel.level, notify, refreshState, t]);

  const startCampaignLevel = (levelNum: number) => {
    const levelDef = getCampaignLevel(levelNum);
    setActiveLevel(levelDef);
    setSoloRecorded(false);
    const activeDeck = state?.decks.find((d) => d.isActive) ?? state?.decks[0] ?? null;
    const fallback = buildStarterGrant();
    const aiDeck = buildCampaignLevelDeck(levelDef);

    const match = createBattleState({
      id: `campaign-${levelDef.level}-${Date.now()}`,
      startingHp: levelDef.startingHp,
      p0: {
        userId: state?.profile?.userId ?? "guest",
        username: state?.profile?.username ?? t("guestWarriorName"),
        avatar: state?.profile?.avatar ?? null,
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

  const handleSoloAction = (action: BattleAction) => {
    if (!soloBattle) return;
    const res = applyBattleAction(soloBattle, 0, action);
    if (res.ok) {
      setSoloBattle(res.state);
    } else {
      notify(t("errBattleActionInvalid"), true);
    }
  };

  const profile = state?.profile ?? null;
  const authenticated = Boolean(state?.authenticated);
  const clearedLevel = profile?.aiLevelCleared ?? 0;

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
      <section className="cw-hub-hero p-5 sm:p-6">
        <div className="cw-hub-speedlines" />
        <div className="relative z-10 grid grid-cols-1 items-center gap-5 lg:grid-cols-[1fr_auto_330px]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="cw-badge-lime px-3 py-0.5 text-[11px] uppercase tracking-wider shadow">
                {t("heroBadge", { count: CARD_LIST.length })}
              </span>
              <span className="cw-badge-gold px-2.5 py-0.5 text-[11px] uppercase">
                {t("seasonBadge", { num: fallbackSeason.seasonNumber })}
              </span>
            </div>
            <h1 className="cw-comic-title mt-2 text-3xl text-white sm:text-5xl">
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
          <div className="cw-panel-accent p-4 backdrop-blur-sm">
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
                  <span>{t("profilePacksOpened", { count: profile.packsOpened })}</span>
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
        <div className="relative z-10 mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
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
              className={`cw-nav-wedge px-3 py-3 text-left ${
                tab === nav.id ? "cw-nav-wedge-active" : ""
              }`}
            >
              <div className="cw-comic-title text-base text-white sm:text-lg">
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
                  isTutorial={activeLevel.isTutorial}
                  onAction={handleSoloAction}
                  onExit={() => setSoloBattle(null)}
                />
              ) : (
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
    </div>
  );
}
