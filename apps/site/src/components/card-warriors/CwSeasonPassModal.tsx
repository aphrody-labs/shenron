// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import type { SeasonPassView } from "@/lib/card-warriors/db-pass";
import {
  LEAGUE_CHEST_REWARDS,
  SEASON_PASS_PRICE_ZENI,
  SEASON_PASS_TIERS,
  SEASON_PASS_XP_PER_TIER,
  type SeasonPassReward,
} from "@/lib/card-warriors/season-pass";

interface MemberOption {
  userId: string;
  username: string;
  avatar: string | null;
}

interface CwSeasonPassModalProps {
  open: boolean;
  onClose: () => void;
  authenticated: boolean;
  myUserId: string | null;
  zeni: number;
  members: MemberOption[];
  onRefreshGlobal: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function CwSeasonPassModal({
  open,
  onClose,
  authenticated,
  myUserId,
  zeni,
  members,
  onRefreshGlobal,
  onNotify,
}: CwSeasonPassModalProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [pass, setPass] = useState<SeasonPassView | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [giftTargetId, setGiftTargetId] = useState("");

  const loadPass = useCallback(async () => {
    if (!authenticated) return;
    setLoading(true);
    try {
      const r = await fetch("/api/card-warriors/season-pass", { cache: "no-store" });
      const d = (await r.json()) as { ok?: boolean; pass?: SeasonPassView };
      if (d.ok && d.pass) setPass(d.pass);
    } finally {
      setLoading(false);
    }
  }, [authenticated]);

  useEffect(() => {
    if (open) void loadPass();
  }, [open, loadPass]);

  if (!open) return null;

  const formatReward = (rew: SeasonPassReward) => {
    if (rew.kind === "zeni")
      return t("pass.rewardZeni", { amount: rew.amount.toLocaleString(locale) });
    if (rew.kind === "shards") {
      return t("pass.rewardShards", { amount: rew.amount.toLocaleString(locale) });
    }
    return t("pass.rewardPack", { qty: rew.qty, pack: t(`packs.${rew.packId}.name`) });
  };

  const handleBuyOrGift = async (isGift: boolean) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    if (isGift && !giftTargetId) {
      onNotify(t("pass.pickRecipientErr"), true);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/card-warriors/season-pass", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          isGift ? { action: "gift", recipientUserId: giftTargetId } : { action: "buy" },
        ),
      });
      const d = (await r.json()) as {
        ok?: boolean;
        recipientName?: string;
        gifted?: boolean;
        error?: string;
      };
      if (!d.ok) {
        onNotify(
          d.error === "insufficient_zeni"
            ? t("errInsufficientZeni")
            : d.error === "recipient_already_has_pass"
              ? t("pass.errRecipientHasPass")
              : t("pass.errActionFailed"),
          true,
        );
        return;
      }
      cwAudio.playSignatureR5();
      onNotify(
        d.gifted
          ? t("pass.giftedToast", { name: d.recipientName ?? "" })
          : t("pass.purchasedToast"),
      );
      setGiftTargetId("");
      await loadPass();
      await onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  const handleClaim = async (track: "free" | "premium", tier: number) => {
    setBusy(true);
    try {
      const r = await fetch("/api/card-warriors/season-pass", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "claim", track, tier }),
      });
      const d = (await r.json()) as { ok?: boolean; reward?: SeasonPassReward };
      if (!d.ok || !d.reward) {
        onNotify(t("pass.errActionFailed"), true);
        return;
      }
      cwAudio.playLegendaryPull();
      onNotify(t("pass.claimedToast", { reward: formatReward(d.reward) }));
      await loadPass();
      await onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  const handleClaimLeague = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/card-warriors/season-pass", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "claim_league" }),
      });
      const d = (await r.json()) as { ok?: boolean };
      if (!d.ok) {
        onNotify(t("pass.leagueAlreadyClaimed"), true);
        return;
      }
      cwAudio.playVictory();
      onNotify(t("pass.leagueClaimedToast"));
      await loadPass();
      await onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  const giftableMembers = members.filter((m) => m.userId !== myUserId);
  const xpProgress = pass ? pass.xp % SEASON_PASS_XP_PER_TIER : 0;
  const leagueReward = pass ? LEAGUE_CHEST_REWARDS[pass.leagueKey] : null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="cw-panel-accent cw-modal-pop flex max-h-[90dvh] w-full max-w-4xl flex-col gap-3 p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/35 pb-2.5">
          <div>
            <span className="cw-badge-gold px-2.5 py-0.5 text-[10px] uppercase">
              {t("pass.seasonBadge", { id: pass?.seasonId ?? "" })}
            </span>
            <h2 className="cw-comic-title mt-1 text-2xl text-amber-300">{t("pass.title")}</h2>
          </div>
          <button type="button" onClick={onClose} className="cw-btn-ghost px-3 py-1.5 text-xs">
            {t("close")}
          </button>
        </div>

        {!authenticated ? (
          <p className="py-8 text-center text-sm font-bold text-slate-300">
            {t("errSignInRequired")}
          </p>
        ) : loading && !pass ? (
          <p className="py-8 text-center text-xs font-bold text-slate-300">{t("loading")}</p>
        ) : pass ? (
          <>
            {/* Status + Buy + Gift + Monthly League Chest */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-amber-400/40 bg-slate-950/80 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-black">
                  <span className="text-amber-300">
                    {t("pass.tierLabel", { tier: pass.tier, max: pass.maxTier })}
                  </span>
                  <span className="text-sky-300">
                    {t("pass.xpLabel", { cur: xpProgress, max: SEASON_PASS_XP_PER_TIER })}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full border border-white/15 bg-slate-900">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-fuchsia-500 transition-all"
                    style={{
                      width: `${Math.round((xpProgress / SEASON_PASS_XP_PER_TIER) * 100)}%`,
                    }}
                  />
                </div>
                {pass.premiumUnlocked ? (
                  <div className="text-[11px] font-black text-lime-300">
                    {pass.giftedByName
                      ? t("pass.giftedStatus", { name: pass.giftedByName })
                      : t("pass.premiumActive")}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy || zeni < SEASON_PASS_PRICE_ZENI}
                    onClick={() => void handleBuyOrGift(false)}
                    className="cw-btn-gold w-full py-2 text-xs"
                  >
                    {t("pass.buyBtn", {
                      price: SEASON_PASS_PRICE_ZENI.toLocaleString(locale),
                    })}
                  </button>
                )}
              </div>

              {/* Gift Season Pass to another member */}
              <div className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-950/25 p-3 space-y-2">
                <div className="text-xs font-black uppercase text-fuchsia-200">
                  {t("pass.giftTitle")}
                </div>
                <select
                  value={giftTargetId}
                  onChange={(e) => setGiftTargetId(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">{t("pass.giftPlaceholder")}</option>
                  {giftableMembers.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.username}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy || !giftTargetId || zeni < SEASON_PASS_PRICE_ZENI}
                  onClick={() => void handleBuyOrGift(true)}
                  className="cw-btn-rose w-full py-1.5 text-xs"
                >
                  {t("pass.giftBtn", {
                    price: SEASON_PASS_PRICE_ZENI.toLocaleString(locale),
                  })}
                </button>
              </div>

              {/* Monthly League Chest */}
              {leagueReward && (
                <div className="rounded-xl border border-sky-400/40 bg-sky-950/25 p-3 space-y-2">
                  <div className="text-xs font-black uppercase text-sky-200">
                    {t("pass.leagueChestTitle")}
                  </div>
                  <div className="text-[11px] font-bold text-slate-200">
                    {`${t(`leagues.${pass.leagueKey}`)} — ${leagueReward.packQty}× ${t(`packs.${leagueReward.packId}.name`)}`}
                  </div>
                  <button
                    type="button"
                    disabled={busy || pass.leagueChestClaimed}
                    onClick={() => void handleClaimLeague()}
                    className={
                      pass.leagueChestClaimed
                        ? "cw-btn-ghost w-full py-1.5 text-xs"
                        : "cw-btn-sky w-full py-1.5 text-xs"
                    }
                  >
                    {pass.leagueChestClaimed
                      ? t("pass.leagueClaimedBtn")
                      : t("pass.leagueClaimBtn")}
                  </button>
                </div>
              )}
            </div>

            {/* 30-Tier Dual Track (Free vs Premium) */}
            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              {SEASON_PASS_TIERS.map((td) => {
                const unlocked = pass.tier >= td.tier;
                const freeClaimed = pass.claimedFree.includes(td.tier);
                const premClaimed = pass.claimedPremium.includes(td.tier);
                return (
                  <div
                    key={td.tier}
                    className={`grid grid-cols-[54px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 rounded-xl border p-2 text-xs ${
                      unlocked
                        ? "border-amber-400/50 bg-slate-900/90"
                        : "border-white/10 bg-slate-950/65 opacity-75"
                    }`}
                  >
                    <div className="text-center font-black text-amber-300">{`#${td.tier}`}</div>
                    <button
                      type="button"
                      disabled={busy || !unlocked || freeClaimed}
                      onClick={() => void handleClaim("free", td.tier)}
                      className={`flex flex-col items-start rounded-lg border px-2.5 py-1.5 text-left transition ${
                        freeClaimed
                          ? "border-emerald-400/40 bg-emerald-950/40 text-emerald-300"
                          : unlocked
                            ? "border-sky-400/70 bg-sky-500/20 text-white hover:bg-sky-500/35"
                            : "border-white/10 bg-white/5 text-slate-300"
                      }`}
                    >
                      <span className="text-[9px] font-black uppercase text-sky-300">
                        {t("pass.freeTrack")}
                      </span>
                      <span className="font-bold leading-tight">{formatReward(td.free)}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy || !unlocked || !pass.premiumUnlocked || premClaimed}
                      onClick={() => void handleClaim("premium", td.tier)}
                      className={`flex flex-col items-start rounded-lg border px-2.5 py-1.5 text-left transition ${
                        premClaimed
                          ? "border-emerald-400/40 bg-emerald-950/40 text-emerald-300"
                          : unlocked && pass.premiumUnlocked
                            ? "border-amber-400 bg-amber-500/25 text-amber-100 hover:bg-amber-500/40"
                            : "border-fuchsia-400/30 bg-fuchsia-950/20 text-fuchsia-200/80"
                      }`}
                    >
                      <span className="text-[9px] font-black uppercase text-amber-300">
                        {t("pass.premiumTrack")}
                      </span>
                      <span className="font-bold leading-tight">{formatReward(td.premium)}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
