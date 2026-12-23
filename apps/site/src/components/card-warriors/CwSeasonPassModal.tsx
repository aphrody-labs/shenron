// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import { CwPlayerSearchPicker, type PlayerPickerOption } from "./CwPlayerSearchPicker";

interface CwSeasonPassModalProps {
  open: boolean;
  onClose: () => void;
  authenticated: boolean;
  myUserId: string | null;
  zeni: number;
  members: PlayerPickerOption[];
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
  const trackScrollRef = useRef<HTMLDivElement | null>(null);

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

  const scrollToCurrentTier = useCallback(() => {
    const el = trackScrollRef.current;
    if (!el || !pass) return;
    const colWidth = 158;
    const targetLeft = Math.max(0, (pass.tier - 2) * colWidth);
    el.scrollTo({ left: targetLeft, behavior: "smooth" });
  }, [pass]);

  useEffect(() => {
    if (open && pass) {
      const timer = setTimeout(scrollToCurrentTier, 120);
      return () => clearTimeout(timer);
    }
  }, [open, pass, scrollToCurrentTier]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft") {
        trackScrollRef.current?.scrollBy({ left: -320, behavior: "smooth" });
      } else if (e.key === "ArrowRight") {
        trackScrollRef.current?.scrollBy({ left: 320, behavior: "smooth" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  const formatReward = (rew: SeasonPassReward) => {
    if (rew.kind === "zeni") {
      return t("pass.rewardZeni", { amount: rew.amount.toLocaleString(locale) });
    }
    if (rew.kind === "shards") {
      return t("pass.rewardShards", { amount: rew.amount.toLocaleString(locale) });
    }
    return t("pass.rewardPack", { qty: rew.qty, pack: t(`packs.${rew.packId}.name`) });
  };

  const rewardKindTag = (rew: SeasonPassReward) => {
    if (rew.kind === "pack") {
      return rew.packId === "god_pack" ? t("pass.tagGodPack") : t("pass.tagPack");
    }
    return rew.kind === "zeni" ? t("pass.tagZeni") : t("pass.tagShards");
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

  const xpProgress = pass ? pass.xp % SEASON_PASS_XP_PER_TIER : 0;
  const overallPct = pass ? Math.min(100, Math.round((pass.tier / pass.maxTier) * 100)) : 0;
  const leagueReward = pass ? LEAGUE_CHEST_REWARDS[pass.leagueKey] : null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/88 p-2.5 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="cw-panel-accent cw-modal-pop flex max-h-[92dvh] w-full max-w-6xl flex-col gap-3 overflow-hidden p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/35 pb-2.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="cw-badge-gold px-2.5 py-0.5 text-[10px] uppercase">
                {t("pass.seasonBadge", { id: pass?.seasonId ?? "" })}
              </span>
              {pass && (
                <span className="rounded-full border border-sky-400/40 bg-sky-950/50 px-2 py-0.5 text-[10px] font-black text-sky-200">
                  {t("pass.tierLabel", { tier: pass.tier, max: pass.maxTier })}
                </span>
              )}
            </div>
            <h2 className="cw-comic-title mt-1 text-2xl text-amber-300">{t("pass.title")}</h2>
          </div>
          <div className="flex items-center gap-2">
            {pass && (
              <button
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  scrollToCurrentTier();
                }}
                className="cw-btn-sky px-3 py-1.5 text-[11px]"
              >
                {t("pass.jumpCurrentBtn")}
              </button>
            )}
            <button type="button" onClick={onClose} className="cw-btn-ghost px-3 py-1.5 text-xs">
              {t("close")}
            </button>
          </div>
        </div>

        {!authenticated ? (
          <p className="py-10 text-center text-sm font-bold text-slate-300">
            {t("errSignInRequired")}
          </p>
        ) : loading && !pass ? (
          <p className="py-10 text-center text-xs font-bold text-slate-300">{t("loading")}</p>
        ) : pass ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            {/* Top 3 Control Cards: Status/Buy | Gift w/ Text+Discord Search | Monthly League Chest */}
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
              <div className="space-y-2 rounded-xl border border-amber-400/45 bg-slate-950/85 p-3">
                <div className="flex items-center justify-between text-xs font-black">
                  <span className="text-amber-300">{`${overallPct}%`}</span>
                  <span className="text-sky-300">
                    {t("pass.xpLabel", { cur: xpProgress, max: SEASON_PASS_XP_PER_TIER })}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full border border-white/15 bg-slate-900">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-fuchsia-500 transition-all"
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

              <div className="space-y-2 rounded-xl border border-fuchsia-400/45 bg-fuchsia-950/25 p-3">
                <div className="text-xs font-black uppercase text-fuchsia-200">
                  {t("pass.giftTitle")}
                </div>
                <CwPlayerSearchPicker
                  value={giftTargetId}
                  onChange={(uid) => setGiftTargetId(uid)}
                  initialMembers={members}
                  excludeUserId={myUserId}
                  placeholder={t("playerSearch.placeholder")}
                  disabled={busy}
                />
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

              {leagueReward && (
                <div className="space-y-2 rounded-xl border border-sky-400/45 bg-sky-950/25 p-3">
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

            {/* Horizontal 30-Tier Battle Pass Track */}
            <div className="relative rounded-2xl border border-amber-400/35 bg-gradient-to-b from-slate-950/95 via-slate-900/85 to-slate-950/95 p-3">
              <div className="mb-2 flex items-center justify-between gap-2 text-[10px] font-bold text-slate-400">
                <span>{t("pass.horizontalHint")}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      cwAudio.playClick();
                      trackScrollRef.current?.scrollBy({ left: -340, behavior: "smooth" });
                    }}
                    aria-label={t("hudScrollLeft")}
                    className="cw-btn-ghost px-2.5 py-1 text-xs"
                  >
                    {"<"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      cwAudio.playClick();
                      trackScrollRef.current?.scrollBy({ left: 340, behavior: "smooth" });
                    }}
                    aria-label={t("hudScrollRight")}
                    className="cw-btn-ghost px-2.5 py-1 text-xs"
                  >
                    {">"}
                  </button>
                </div>
              </div>

              <div className="flex items-stretch gap-2">
                {/* Sticky left track labels */}
                <div className="hidden w-20 shrink-0 grid-rows-[116px_44px_126px] gap-2 sm:grid">
                  <div className="flex items-center justify-center rounded-xl border border-sky-400/40 bg-sky-950/40 text-center text-[10px] font-black uppercase text-sky-200">
                    {t("pass.freeTrack")}
                  </div>
                  <div className="flex items-center justify-center text-[10px] font-black uppercase text-amber-300">
                    {t("pass.tierColumnLabel")}
                  </div>
                  <div className="flex items-center justify-center rounded-xl border border-amber-400/50 bg-amber-950/35 text-center text-[10px] font-black uppercase text-amber-200">
                    {t("pass.premiumTrack")}
                  </div>
                </div>

                {/* Horizontally scrolling tiers 1..30 */}
                <div
                  ref={trackScrollRef}
                  className="cw-pass-track-scroll flex min-w-0 flex-1 overflow-x-auto pb-2"
                >
                  <div className="flex items-stretch gap-2.5 pr-4">
                    {SEASON_PASS_TIERS.map((td) => {
                      const unlocked = pass.tier >= td.tier;
                      const isCurrent = pass.tier === td.tier;
                      const isMilestone = td.tier % 5 === 0 || td.tier === pass.maxTier;
                      const isGodPack =
                        td.premium.kind === "pack" && td.premium.packId === "god_pack";
                      const freeClaimed = pass.claimedFree.includes(td.tier);
                      const premClaimed = pass.claimedPremium.includes(td.tier);
                      const railFilled = pass.tier > td.tier;

                      return (
                        <div
                          key={td.tier}
                          className={`cw-pass-tier-col ${isCurrent ? "cw-pass-tier-current" : ""}`}
                        >
                          {/* Top Row: FREE REWARD */}
                          <button
                            type="button"
                            disabled={busy || !unlocked || freeClaimed}
                            onClick={() => void handleClaim("free", td.tier)}
                            className={`cw-pass-reward-card ${
                              freeClaimed
                                ? "cw-pass-reward-claimed"
                                : unlocked
                                  ? "cw-pass-reward-free-ready"
                                  : "cw-pass-reward-locked"
                            }`}
                          >
                            <span className="text-[9px] font-black uppercase text-sky-300">
                              {rewardKindTag(td.free)}
                            </span>
                            <span className="mt-1 line-clamp-2 text-[11px] font-black leading-tight text-white">
                              {formatReward(td.free)}
                            </span>
                            <span className="mt-auto pt-1 text-[9px] font-black uppercase">
                              {freeClaimed
                                ? t("pass.claimedTag")
                                : unlocked
                                  ? t("pass.claimTag")
                                  : t("pass.lockedTag")}
                            </span>
                          </button>

                          {/* Middle Row: Horizontal Progress Spine & Tier Node */}
                          <div className="relative flex h-[44px] items-center justify-center">
                            <div
                              className={`cw-pass-rail ${railFilled ? "cw-pass-rail-filled" : ""}`}
                              aria-hidden="true"
                            />
                            <div
                              className={`cw-pass-node ${
                                isCurrent
                                  ? "cw-pass-node-current"
                                  : unlocked
                                    ? "cw-pass-node-unlocked"
                                    : ""
                              } ${isMilestone ? "cw-pass-node-milestone" : ""}`}
                            >
                              {td.tier}
                            </div>
                          </div>

                          {/* Bottom Row: PREMIUM REWARD */}
                          <button
                            type="button"
                            disabled={busy || !unlocked || !pass.premiumUnlocked || premClaimed}
                            onClick={() => void handleClaim("premium", td.tier)}
                            className={`cw-pass-reward-card ${
                              isGodPack ? "cw-pass-reward-god" : ""
                            } ${
                              premClaimed
                                ? "cw-pass-reward-claimed"
                                : unlocked && pass.premiumUnlocked
                                  ? "cw-pass-reward-prem-ready"
                                  : "cw-pass-reward-prem-locked"
                            }`}
                          >
                            <span className="text-[9px] font-black uppercase text-amber-300">
                              {rewardKindTag(td.premium)}
                            </span>
                            <span className="mt-1 line-clamp-2 text-[11px] font-black leading-tight text-amber-50">
                              {formatReward(td.premium)}
                            </span>
                            <span className="mt-auto pt-1 text-[9px] font-black uppercase">
                              {premClaimed
                                ? t("pass.claimedTag")
                                : unlocked && pass.premiumUnlocked
                                  ? t("pass.claimTag")
                                  : t("pass.lockedTag")}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
