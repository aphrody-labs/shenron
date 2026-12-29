// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Award,
  Calendar,
  Crown,
  Gift,
  Hammer,
  Package,
  Shield,
  Sparkles,
  Store,
  Swords,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { COSMETIC_CATALOG, WEAPONS, WEAPON_ORDER } from "@/lib/ryoki-arena/catalog";
import {
  DISCORD_CROSS_MISSIONS,
  MONTHLY_LOGIN_REWARDS,
  PRESTIGE_MIN_LEVEL,
  SEASONAL_BUNDLES,
  SHARD_CRAFT_SLOT_COST,
  WEAPON_FORGE_MAX_LEVEL,
  WEEKLY_QUESTS_CATALOG,
  computeRankedTier,
  weaponForgeCost,
  weaponForgeDamageBonus,
} from "@/lib/ryoki-arena/systems-v10";
import type {
  ClanInfo,
  DailyBracketState,
  MarketListing,
  RyokiProfile,
} from "@/lib/ryoki-arena/types";

interface SocialClansMarketPanelProps {
  profile: RyokiProfile;
  onProfileUpdate: (profile: RyokiProfile) => void;
  onLaunchRanked: () => void;
  onClose: () => void;
}

export function SocialClansMarketPanel({
  profile,
  onProfileUpdate,
  onLaunchRanked,
  onClose,
}: SocialClansMarketPanelProps) {
  const t = useTranslations("ryokiArena");
  const v10 = profile.v10;
  const tier = computeRankedTier(v10?.eloRating ?? 1000);

  const [tab, setTab] = useState<"forge" | "calendar" | "clans" | "market" | "social">("forge");
  const [clans, setClans] = useState<ClanInfo[]>([]);
  const [market, setMarket] = useState<MarketListing[]>([]);
  const [bracket, setBracket] = useState<DailyBracketState | null>(null);
  const [clanTag, setClanTag] = useState("");
  const [clanName, setClanName] = useState("");
  const [clanColor, setClanColor] = useState("#f59e0b");
  const [sellItemId, setSellItemId] = useState("");
  const [sellPrice, setSellPrice] = useState(500);
  const [giftUser, setGiftUser] = useState("");
  const [giftItemId, setGiftItemId] = useState("aura_flame");
  const [friendName, setFriendName] = useState("");
  const [mentorName, setMentorName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/ryoki-arena/v10?scope=social")
      .then((r) => r.json())
      .then(
        (d: {
          clans?: ClanInfo[];
          market?: MarketListing[];
          bracket?: DailyBracketState;
        }) => {
          if (d.clans) setClans(d.clans);
          if (d.market) setMarket(d.market);
          if (d.bracket) setBracket(d.bracket);
        },
      )
      .catch(() => undefined);
  }, []);

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/ryoki-arena/v10", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        profile?: RyokiProfile;
        clans?: ClanInfo[];
        listings?: MarketListing[];
        bracket?: DailyBracketState;
      };
      if (!res.ok || !data.ok) {
        setNotice(data.error ?? t("errorGeneric"));
        return;
      }
      if (data.profile) onProfileUpdate(data.profile);
      if (data.clans) setClans(data.clans);
      if (data.listings) setMarket(data.listings);
      if (data.bracket) setBracket(data.bracket);
      if (data.message) setNotice(data.message);
    } catch {
      setNotice(t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  const ownedTradable = COSMETIC_CATALOG.filter(
    (c) => c.rarity !== "base" && profile.ownedCosmetics.includes(c.id),
  );
  const craftableLegendaries = COSMETIC_CATALOG.filter(
    (c) =>
      (c.rarity === "legendaire" || c.rarity === "ultra_rare") &&
      !profile.ownedCosmetics.includes(c.id),
  ).slice(0, 8);

  return (
    <div className="rounded-2xl border-2 border-sky-400/70 bg-slate-950/95 p-4 shadow-2xl sm:p-6">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-xl font-black uppercase">
            <Crown className="h-5 w-5 text-amber-300" />
            {t("v10SocialForgeTitle")}
          </h2>
          <p className="text-xs text-slate-300">
            {t("v10CurrenciesSummary", {
              zeni: profile.zeni,
              crystals: v10?.forgeCrystals ?? 0,
              shards: v10?.energyShards ?? 0,
              prestige: v10?.prestigeLevel ?? 0,
            })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/dragon-pixel/fighter/${encodeURIComponent(profile.username)}`}
            className="rounded-full border border-sky-400/60 bg-sky-950/60 px-3.5 py-1.5 text-xs font-black uppercase text-sky-200 hover:bg-sky-900"
          >
            {t("v10PublicProfileLink")}
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="ra-btn-pill ra-btn-silver px-4 py-1.5 text-xs"
          >
            {t("back")}
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="mb-4 flex flex-wrap gap-2">
        {(
          [
            { id: "forge", label: t("v10TabForgePrestige"), icon: <Hammer className="h-4 w-4" /> },
            {
              id: "calendar",
              label: t("v10TabCalendarQuests"),
              icon: <Calendar className="h-4 w-4" />,
            },
            { id: "clans", label: t("v10TabClansRanked"), icon: <Shield className="h-4 w-4" /> },
            { id: "market", label: t("v10TabMarketBundles"), icon: <Store className="h-4 w-4" /> },
            { id: "social", label: t("v10TabFriendsMentor"), icon: <Users className="h-4 w-4" /> },
          ] as const
        ).map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-black uppercase transition ${
              tab === tb.id
                ? "border-amber-300 bg-amber-400 text-slate-950"
                : "border-slate-800 bg-slate-900 text-slate-200 hover:border-sky-400"
            }`}
          >
            {tb.icon}
            <span>{tb.label}</span>
          </button>
        ))}
      </div>

      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-400/60 bg-emerald-950/50 px-3 py-2 text-xs font-bold text-emerald-200">
          {notice}
        </div>
      )}

      {/* TAB 1: WEAPON FORGE (+1..+10), SHARD CRATES, PASS BONUS CRATES & PRESTIGE (#61, #63, #66, #69) */}
      {tab === "forge" && (
        <div className="space-y-4">
          {/* Weapon Forge (#63) */}
          <div className="rounded-xl border border-amber-400/50 bg-slate-900/90 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-black uppercase text-amber-300">
                <Hammer className="h-4 w-4" />
                {t("v10ForgeTitle")}
              </span>
              <span className="text-xs font-bold text-cyan-300">
                {t("v10CrystalsCount", { count: v10?.forgeCrystals ?? 0 })}
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {WEAPON_ORDER.map((wId) => {
                const w = WEAPONS[wId];
                const lv = v10?.weaponForgeLevels?.[wId] ?? 0;
                const cost = weaponForgeCost(lv);
                const maxed = lv >= WEAPON_FORGE_MAX_LEVEL;
                return (
                  <div
                    key={wId}
                    className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-white">{w.shortName}</span>
                      <span className="rounded bg-amber-500/25 px-2 py-0.5 font-black text-amber-200">
                        {t("v10ForgeLevelTag", { lv })}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-emerald-300">
                      {t("v10ForgeDamageBonus", { bonus: weaponForgeDamageBonus(lv).toFixed(2) })}
                    </div>
                    <button
                      type="button"
                      disabled={busy || maxed}
                      onClick={() => void act({ action: "forge_weapon", weaponId: wId })}
                      className="mt-2.5 w-full rounded-lg border border-amber-400/60 bg-amber-950/60 py-1.5 text-[11px] font-black uppercase text-amber-200 hover:bg-amber-900 disabled:opacity-40"
                    >
                      {maxed
                        ? t("v10MaxedLabel")
                        : t("v10ForgeBtn", { zeni: cost.zeni, crystals: cost.crystals })}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Shard Crate & Legendary Crafting (#61) + Post-Tier-20 Bonus Crate (#66) + Prestige (#69) */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-purple-400/50 bg-slate-900/90 p-4 text-xs">
              <div className="flex items-center gap-1.5 text-sm font-black uppercase text-purple-300">
                <Package className="h-4 w-4" />
                {t("v10CrateTitle")}
              </div>
              <p className="mt-1 text-slate-300">{t("v10CrateDesc")}</p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void act({ action: "open_shard_crate" })}
                className="ra-btn-pill ra-btn-violet mt-3 w-full py-2 text-xs"
              >
                {t("v10OpenCrateBtn")}
              </button>
              <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-2">
                {craftableLegendaries.slice(0, 3).map((it) => (
                  <div key={it.id} className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-slate-200">{it.name}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void act({ action: "craft_shard_cosmetic", itemId: it.id })}
                      className="rounded border border-purple-400/60 bg-purple-950/60 px-2 py-0.5 text-[10px] font-black text-purple-200"
                    >
                      {t("v10ShardCraftCost", { cost: SHARD_CRAFT_SLOT_COST[it.slot] })}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-sky-400/50 bg-slate-900/90 p-4 text-xs">
              <div className="flex items-center gap-1.5 text-sm font-black uppercase text-sky-300">
                <Sparkles className="h-4 w-4" />
                {t("v10BonusCrateTitle")}
              </div>
              <p className="mt-1 text-slate-300">
                {t("v10BonusCrateDesc", {
                  claimed: v10?.bonusPassCratesClaimed ?? 0,
                  tier: profile.battlePass.tier,
                  max: profile.battlePass.maxTier,
                })}
              </p>
              <button
                type="button"
                disabled={busy || profile.battlePass.tier < profile.battlePass.maxTier}
                onClick={() => void act({ action: "claim_bonus_pass_crate" })}
                className="ra-btn-pill ra-btn-green mt-3 w-full py-2 text-xs disabled:opacity-40"
              >
                {t("v10ClaimBtn")}
              </button>
            </div>

            <div className="rounded-xl border border-rose-400/50 bg-slate-900/90 p-4 text-xs">
              <div className="flex items-center gap-1.5 text-sm font-black uppercase text-rose-300">
                <Award className="h-4 w-4" />
                {t("v10PrestigeTitle")}
              </div>
              <p className="mt-1 text-slate-300">
                {t("v10PrestigeDesc", {
                  minLevel: PRESTIGE_MIN_LEVEL,
                  prestige: v10?.prestigeLevel ?? 0,
                  bonus: (v10?.prestigeLevel ?? 0) * 10,
                })}
              </p>
              <button
                type="button"
                disabled={busy || profile.level < PRESTIGE_MIN_LEVEL}
                onClick={() => void act({ action: "prestige" })}
                className="ra-btn-pill ra-btn-gold mt-3 w-full py-2 text-xs disabled:opacity-40"
              >
                {t("v10PrestigeBtn")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 30-DAY MONTHLY CALENDAR, WEEKLY QUESTS & DISCORD CROSS-MISSIONS (#65, #67, #70) */}
      {tab === "calendar" && (
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-amber-400/50 bg-slate-900/90 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-black uppercase text-amber-300">
                {t("v10MonthlyTitle")}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void act({ action: "claim_monthly_day" })}
                className="ra-btn-pill ra-btn-green px-4 py-1.5 text-xs"
              >
                {t("v10MonthlyClaimBtn")}
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-6 lg:grid-cols-10">
              {MONTHLY_LOGIN_REWARDS.map((r) => {
                const claimed = v10?.monthlyLoginDays?.includes(r.day);
                return (
                  <div
                    key={r.day}
                    className={`rounded-lg border p-1.5 text-center ${
                      claimed
                        ? "border-emerald-400 bg-emerald-950/60 text-emerald-200"
                        : r.day === 28
                          ? "border-amber-400 bg-amber-950/50 text-amber-200"
                          : "border-slate-800 bg-slate-950 text-slate-300"
                    }`}
                  >
                    <div className="text-[10px] font-black">{t("v10DayNum", { day: r.day })}</div>
                    <div className="mt-0.5 truncate text-[9px]">{r.label}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Weekly Quests (#67) */}
            <div className="space-y-2 rounded-xl border border-sky-400/50 bg-slate-900/90 p-4">
              <div className="text-sm font-black uppercase text-sky-300">
                {t("v10WeeklyQuestsTitle")}
              </div>
              {WEEKLY_QUESTS_CATALOG.map((q) => {
                const prog = v10?.weeklyQuestProgress?.[q.metric] ?? 0;
                const claimed = v10?.weeklyQuestClaimed?.includes(q.id);
                return (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5"
                  >
                    <div>
                      <div className="font-black text-white">{q.title}</div>
                      <div className="text-[10px] text-amber-300">
                        {t("v10WeeklyQuestMeta", {
                          prog,
                          target: q.target,
                          zeni: q.rewardZeni,
                          crystals: q.rewardCrystals,
                        })}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || claimed || prog < q.target}
                      onClick={() => void act({ action: "claim_weekly_quest", questId: q.id })}
                      className="rounded-lg border border-emerald-400/60 bg-emerald-950/60 px-3 py-1 text-[10px] font-black uppercase text-emerald-200 disabled:opacity-40"
                    >
                      {claimed ? t("v10DoneTag") : t("v10ClaimBtn")}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Discord Cross-Missions (#70) */}
            <div className="space-y-2 rounded-xl border border-indigo-400/50 bg-slate-900/90 p-4">
              <div className="text-sm font-black uppercase text-indigo-300">
                {t("v10DiscordMissionsTitle")}
              </div>
              {DISCORD_CROSS_MISSIONS.map((m) => {
                const claimed = v10?.discordMissionsClaimed?.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5"
                  >
                    <div>
                      <div className="font-black text-white">{m.title}</div>
                      <div className="text-[10px] text-slate-400">{m.desc}</div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || claimed}
                      onClick={() => void act({ action: "claim_discord_mission", missionId: m.id })}
                      className="rounded-lg border border-indigo-400/60 bg-indigo-950/60 px-3 py-1 text-[10px] font-black uppercase text-indigo-200 disabled:opacity-40"
                    >
                      {claimed ? t("v10DoneTag") : t("v10ClaimBtn")}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RANKED PVP, CLANS, WEEKLY CLAN WARS & DAILY 8-PLAYER BRACKET (#71, #72, #73, #74) */}
      {tab === "clans" && (
        <div className="space-y-4 text-xs">
          {/* Ranked PvP Season (#71) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/60 bg-slate-900/90 p-4">
            <div>
              <div className="text-[10px] font-black uppercase text-amber-300">
                {t("v10RankedSeasonTitle")}
              </div>
              <div className="text-lg font-black uppercase" style={{ color: tier.color }}>
                {t("v10RankedBadge", { tier: tier.label, elo: v10?.eloRating ?? 1000 })}
              </div>
              <div className="text-[11px] text-slate-300">
                {t("v10RankedRecord", {
                  wins: v10?.rankedWins ?? 0,
                  losses: v10?.rankedLosses ?? 0,
                  placements: v10?.placementMatches ?? 0,
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={onLaunchRanked}
              className="ra-btn-pill ra-btn-gold inline-flex items-center gap-1.5 px-5 py-2 text-xs"
            >
              <Swords className="h-4 w-4" /> {t("v10LaunchRankedBtn")}
            </button>
          </div>

          {/* Daily 8-Player Bracket Tournament (#74) */}
          <div className="rounded-xl border border-purple-400/50 bg-slate-900/90 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm font-black uppercase text-purple-300">
                <Trophy className="h-4 w-4" />
                {t("v10DailyBracketTitle")}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void act({ action: "daily_bracket", roundsWon: 1 })}
                className="ra-btn-pill ra-btn-violet px-4 py-1.5 text-xs"
              >
                {t("v10DailyBracketJoinBtn")}
              </button>
            </div>
            {bracket && (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {bracket.matches.map((m) => (
                  <div
                    key={m.matchId}
                    className="rounded-lg border border-slate-800 bg-slate-950 p-2"
                  >
                    <div className="text-[10px] font-black uppercase text-amber-300">
                      {t("v10BracketRound", { round: m.round })}
                    </div>
                    <div className="font-bold text-white">
                      {t("v10BracketMatchup", { p1: m.p1, p2: m.p2 })}
                    </div>
                    {m.winner && (
                      <div className="text-[10px] font-black text-emerald-300">
                        {t("v10BracketWinner", { name: m.winner })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Clans & Weekly Clan Wars (#72, #73) */}
          <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
            <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="text-sm font-black uppercase text-sky-300">
                {t("v10ClanCreateTitle")}
              </div>
              <input
                type="text"
                maxLength={6}
                value={clanTag}
                onChange={(e) => setClanTag(e.target.value.toUpperCase())}
                placeholder={t("v10ClanTagPlaceholder")}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono uppercase text-amber-300"
              />
              <input
                type="text"
                maxLength={28}
                value={clanName}
                onChange={(e) => setClanName(e.target.value)}
                placeholder={t("v10ClanNamePlaceholder")}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
              />
              <label className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                <span>{t("v10ClanColorLabel")}</span>
                <input
                  type="color"
                  value={clanColor}
                  onChange={(e) => setClanColor(e.target.value)}
                  className="h-6 w-10 cursor-pointer rounded bg-transparent"
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void act({
                    action: "clan_create",
                    tag: clanTag,
                    name: clanName,
                    emblemColor: clanColor,
                  })
                }
                className="ra-btn-pill ra-btn-green w-full py-2 text-xs"
              >
                {t("v10ClanCreateBtn")}
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="text-sm font-black uppercase text-amber-300">
                {t("v10ClanWarsRankingTitle")}
              </div>
              {clans.length === 0 ? (
                <p className="text-slate-400">{t("v10NoClansYet")}</p>
              ) : (
                clans.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5"
                  >
                    <div>
                      <span className="font-black" style={{ color: c.emblemColor }}>
                        {`[${c.tag}] ${c.name}`}
                      </span>
                      <div className="text-[10px] text-slate-400">
                        {t("v10ClanStatsRow", {
                          level: c.level,
                          bank: c.bankZeni,
                          war: c.warScore,
                          members: c.members.length,
                        })}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void act({ action: "clan_join", clanId: c.id })}
                        className="rounded border border-sky-400/60 bg-sky-950/60 px-2.5 py-1 text-[10px] font-black uppercase text-sky-200"
                      >
                        {t("v10ClanJoinBtn")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void act({ action: "clan_donate", clanId: c.id, amount: 100 })
                        }
                        className="rounded border border-amber-400/60 bg-amber-950/60 px-2.5 py-1 text-[10px] font-black uppercase text-amber-200"
                      >
                        {t("v10ClanDonateBtn")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void act({ action: "clan_war", clanId: c.id, amount: 25 })}
                        className="rounded border border-rose-400/60 bg-rose-950/60 px-2.5 py-1 text-[10px] font-black uppercase text-rose-200"
                      >
                        {t("v10ClanWarBtn")}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SEASONAL BUNDLES, PLAYER MARKET & COSMETIC GIFTING (#62, #64, #68) */}
      {tab === "market" && (
        <div className="space-y-4 text-xs">
          {/* Seasonal Themed Bundles (#62) */}
          <div className="grid gap-3 sm:grid-cols-2">
            {SEASONAL_BUNDLES.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between rounded-xl border-2 bg-slate-900/90 p-3.5"
                style={{ borderColor: `${b.accentColor}88` }}
              >
                <div>
                  <div className="text-sm font-black uppercase" style={{ color: b.accentColor }}>
                    {b.title}
                  </div>
                  <p className="mt-1 text-slate-300">{b.desc}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void act({ action: "buy_bundle", bundleId: b.id })}
                  className="ra-btn-pill ra-btn-gold mt-3 w-full py-2 text-xs"
                >
                  {t("v10BuyBundleBtn", { price: b.bundlePrice, orig: b.originalPrice })}
                </button>
              </div>
            ))}
          </div>

          {/* Player Market (#64) + Gift to Friend (#68) */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="text-sm font-black uppercase text-amber-300">
                {t("v10MarketTitle")}
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={sellItemId}
                  onChange={(e) => setSellItemId(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                >
                  <option value="">{t("v10SelectItemOption")}</option>
                  {ownedTradable.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={100}
                  max={100000}
                  step={50}
                  value={sellPrice}
                  onChange={(e) => setSellPrice(Number(e.target.value) || 300)}
                  className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-bold text-amber-300"
                />
                <button
                  type="button"
                  disabled={busy || !sellItemId}
                  onClick={() =>
                    void act({ action: "market_create", itemId: sellItemId, priceZeni: sellPrice })
                  }
                  className="ra-btn-pill ra-btn-green px-3.5 py-1.5 text-xs disabled:opacity-40"
                >
                  {t("v10MarketSellBtn")}
                </button>
              </div>
              <div className="max-h-52 space-y-1.5 overflow-y-auto pt-1">
                {market.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2"
                  >
                    <div>
                      <div className="font-black text-white">{l.itemName}</div>
                      <div className="text-[10px] text-slate-400">
                        {t("v10MarketListingMeta", { seller: l.sellerName, price: l.priceZeni })}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void act({ action: "market_buy", listingId: l.id })}
                      className="rounded border border-amber-400/60 bg-amber-950/60 px-3 py-1 text-[10px] font-black uppercase text-amber-200"
                    >
                      {t("buy")}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="flex items-center gap-1.5 text-sm font-black uppercase text-pink-300">
                <Gift className="h-4 w-4" />
                {t("v10GiftTitle")}
              </div>
              <input
                type="text"
                value={giftUser}
                onChange={(e) => setGiftUser(e.target.value)}
                placeholder={t("v10GiftRecipientPlaceholder")}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
              />
              <select
                value={giftItemId}
                onChange={(e) => setGiftItemId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
              >
                {COSMETIC_CATALOG.filter((c) => c.rarity !== "base")
                  .slice(0, 45)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {t("v10GiftItemOpt", { name: c.name, price: c.price })}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={busy || !giftUser.trim()}
                onClick={() =>
                  void act({
                    action: "gift_cosmetic",
                    targetUsername: giftUser,
                    itemId: giftItemId,
                  })
                }
                className="ra-btn-pill ra-btn-violet w-full py-2 text-xs disabled:opacity-40"
              >
                {t("v10GiftSendBtn")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: FRIENDS, RIVALRIES & MENTORSHIP (#75, #77, #79) */}
      {tab === "social" && (
        <div className="grid gap-4 text-xs lg:grid-cols-3">
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/90 p-4">
            <div className="flex items-center gap-1.5 text-sm font-black uppercase text-sky-300">
              <UserPlus className="h-4 w-4" />
              {t("v10FriendsTitle")}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                placeholder={t("v10FriendPlaceholder")}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
              />
              <button
                type="button"
                disabled={busy || !friendName.trim()}
                onClick={() => {
                  void act({ action: "add_friend", username: friendName });
                  setFriendName("");
                }}
                className="ra-btn-pill ra-btn-green px-3 py-1.5 text-xs"
              >
                {t("v10AddBtn")}
              </button>
            </div>
            <div className="space-y-1.5">
              {(v10?.friends ?? []).map((f) => (
                <div
                  key={f}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5"
                >
                  <Link
                    href={`/dragon-pixel/fighter/${encodeURIComponent(f)}`}
                    className="font-black text-sky-300 hover:underline"
                  >
                    {f}
                  </Link>
                  <button
                    type="button"
                    onClick={() => void act({ action: "remove_friend", username: f })}
                    className="text-[10px] font-bold text-rose-400"
                  >
                    {t("v10RemoveBtn")}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/90 p-4">
            <div className="text-sm font-black uppercase text-amber-300">
              {t("v10RivalriesTitle")}
            </div>
            {(v10?.rivalries ?? []).length === 0 ? (
              <p className="text-slate-400">{t("v10NoRivalriesYet")}</p>
            ) : (
              (v10?.rivalries ?? []).map((r) => (
                <div
                  key={r.opponentName}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5"
                >
                  <span className="font-black text-white">{r.opponentName}</span>
                  <span className="font-bold text-emerald-300">
                    {t("v10RivalryRecord", { wins: r.wins, losses: r.losses })}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900/90 p-4">
            <div className="text-sm font-black uppercase text-emerald-300">
              {t("v10MentorTitle")}
            </div>
            <p className="text-slate-300">{t("v10MentorDesc")}</p>
            {v10?.mentorName ? (
              <div className="rounded-lg border border-emerald-400/50 bg-emerald-950/50 p-2.5 font-black text-emerald-200">
                {t("v10MentorLinked", { name: v10.mentorName })}
              </div>
            ) : (
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={mentorName}
                  onChange={(e) => setMentorName(e.target.value)}
                  placeholder={t("v10MentorPlaceholder")}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                />
                <button
                  type="button"
                  disabled={busy || !mentorName.trim()}
                  onClick={() => void act({ action: "set_mentor", mentorName })}
                  className="ra-btn-pill ra-btn-gold px-3 py-1.5 text-xs"
                >
                  {t("v10BindMentorBtn")}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
