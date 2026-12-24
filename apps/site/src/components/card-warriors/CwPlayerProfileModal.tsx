// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CARD_BY_ID, getOfficialProfileCardUrl, rarityMeta } from "@/lib/card-warriors/catalog";
import type { PublicPlayerProfileView } from "@/lib/card-warriors/db-players";
import { translateCardName } from "@/lib/card-warriors/translate-fr";
import { CwCardVisual } from "./CwCardVisual";

interface CwPlayerProfileModalProps {
  userId: string;
  onClose: () => void;
}

export function CwPlayerProfileModal({ userId, onClose }: CwPlayerProfileModalProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [data, setData] = useState<PublicPlayerProfileView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState("");
  const [rarityFilter, setRarityFilter] = useState("all");
  const [cardImgFailed, setCardImgFailed] = useState(false);
  const [h2h, setH2h] = useState<{ wins: number; losses: number; total: number } | null>(null);

  useEffect(() => {
    if (!data?.username) return;
    let active = true;
    fetch(`/api/card-warriors/history?opponentName=${encodeURIComponent(data.username)}`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ok?: boolean; h2h?: { wins: number; losses: number; total: number } } | null) => {
        if (active && d?.ok && d.h2h && d.h2h.total > 0) setH2h(d.h2h);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [data?.username]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    fetch(`/api/card-warriors/player/${encodeURIComponent(userId)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { ok?: boolean; profile?: PublicPlayerProfileView }) => {
        if (!active) return;
        if (d.ok && d.profile) {
          setData(d.profile);
        } else {
          setError(true);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const profileCardUrl = useMemo(
    () => (data ? getOfficialProfileCardUrl(data.discordId, data.userId) : null),
    [data],
  );

  const filteredCards = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.cards
      .map((rec) => ({ rec, card: CARD_BY_ID.get(rec.cardId) }))
      .filter((item): item is { rec: typeof item.rec; card: NonNullable<typeof item.card> } => {
        if (!item.card) return false;
        if (rarityFilter !== "all" && String(item.card.rarity) !== rarityFilter) return false;
        if (!q) return true;
        const locName = translateCardName(item.card.name, locale).toLowerCase();
        return (
          item.card.name.toLowerCase().includes(q) ||
          locName.includes(q) ||
          String(item.card.id).includes(q)
        );
      })
      .toSorted((a, b) => b.card.rarity - a.card.rarity || a.card.id - b.card.id);
  }, [data, search, rarityFilter, locale]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        className="cw-inspector-panel flex max-h-[92vh] w-full max-w-5xl flex-col gap-4 overflow-hidden p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
          <div className="min-w-0">
            <span className="cw-badge-gold px-2.5 py-0.5 text-[10px] uppercase">
              {t("playerModal.badge")}
            </span>
            <h3 className="cw-comic-title mt-1 truncate text-2xl text-amber-300">
              {data ? data.username : t("loading")}
            </h3>
            {h2h && (
              <span className="mt-1 inline-flex rounded-full border border-sky-400/50 bg-sky-950/50 px-2.5 py-0.5 text-[10px] font-black text-sky-200">
                {t("playerModal.h2hBadge", { wins: h2h.wins, losses: h2h.losses })}
              </span>
            )}
          </div>
          <button type="button" onClick={onClose} className="cw-btn-ghost px-3 py-1.5 text-xs">
            {t("close")}
          </button>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs font-bold text-slate-300">{t("loading")}</div>
        ) : error || !data ? (
          <div className="p-10 text-center text-xs font-bold text-rose-300">
            {t("playerModal.notFound")}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
            {/* Official Profile Card + Stats Grid */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
              {profileCardUrl && !cardImgFailed ? (
                <div className="overflow-hidden rounded-xl border-2 border-amber-400/50 bg-slate-950">
                  <img
                    src={profileCardUrl}
                    alt=""
                    onError={() => setCardImgFailed(true)}
                    className="h-auto w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-slate-950/90 p-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400 bg-slate-800 text-lg font-black text-amber-300">
                    {data.avatar ? (
                      <img src={data.avatar} alt="" className="h-full w-full object-cover" />
                    ) : (
                      data.username.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-lg font-black text-white">{data.username}</div>
                    <div className="text-xs font-bold text-amber-300">
                      {t(`leagues.${data.leagueKey}`)}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-slate-950/85 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    {t("lbColPoints")}
                  </div>
                  <div className="text-lg font-black text-amber-300">{data.rankPoints}</div>
                  <div className="text-[10px] font-bold text-amber-200/80">
                    {t(`leagues.${data.leagueKey}`)}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/85 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    {t("lbColWinsLosses")}
                  </div>
                  <div className="text-base font-black text-white">
                    {t("profileRecord", { wins: data.pvpWins, losses: data.pvpLosses })}
                  </div>
                  <div className="text-[10px] font-bold text-emerald-300">{`${data.winRate}%`}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/85 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    {t("playerModal.cardsOwned")}
                  </div>
                  <div className="text-lg font-black text-sky-300">{data.uniqueCards}</div>
                  <div className="text-[10px] font-bold text-slate-400">
                    {t("playerModal.totalCopies", { count: data.totalCopies })}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/85 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    {t("playerModal.badges")}
                  </div>
                  <div className="text-base font-black text-lime-300">
                    {`${data.unlockedBadgesCount}/${data.totalBadgesCount}`}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/85 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    {t("playerModal.campaignProgress")}
                  </div>
                  <div className="text-base font-black text-white">{`${data.aiLevelCleared}/100`}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950/85 p-2.5">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    {t("playerModal.activePerk")}
                  </div>
                  <div className="truncate text-xs font-black text-fuchsia-300">
                    {data.activeDeckPerkId
                      ? t(`perks.${data.activeDeckPerkId}.title`)
                      : t("playerModal.noPerk")}
                  </div>
                </div>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/75 p-2.5">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("playerModal.searchCardsPlaceholder")}
                className="min-w-[180px] flex-1 rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <div className="flex flex-wrap gap-1">
                {(["all", "5", "4", "3", "2", "1"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRarityFilter(r)}
                    className={`rounded-lg px-2 py-1 text-[10px] font-black ${
                      rarityFilter === r ? "cw-btn-gold" : "cw-btn-ghost"
                    }`}
                  >
                    {r === "all" ? t("filterAllRarities") : t(`rarity.${r}`)}
                  </button>
                ))}
              </div>
            </div>

            {/* Owned Cards Grid */}
            {filteredCards.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                {t("playerModal.noCardsMatch")}
              </p>
            ) : (
              <div className="grid grid-cols-3 place-items-center gap-2.5 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-8">
                {filteredCards.map(({ rec, card }) => {
                  const rm = rarityMeta(card.rarity);
                  return (
                    <div key={card.id} className="flex flex-col items-center gap-1">
                      <CwCardVisual
                        card={card}
                        size="sm"
                        badgeText={t("playerModal.qtyBadge", { count: rec.quantity })}
                      />
                      <span className="max-w-[92px] truncate text-[10px] font-bold text-white">
                        {translateCardName(card.name, locale)}
                      </span>
                      <span className="text-[9px] font-black" style={{ color: rm.color }}>
                        {t(`rarity.${card.rarity}`)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
