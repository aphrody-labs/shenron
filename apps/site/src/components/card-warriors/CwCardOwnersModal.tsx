// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { rarityMeta } from "@/lib/card-warriors/catalog";
import { localizeCardForDisplay } from "@/lib/card-warriors/translate-fr";
import type { CardCirculationSummary, CardPriceStats, CwCard } from "@/lib/card-warriors/types";
import { CwCardVisual } from "./CwCardVisual";

interface CwCardOwnersModalProps {
  card: CwCard | null;
  onClose: () => void;
}

/**
 * Market-only panel: who owns a card (exact members + copies) and its recent sale prices.
 * Owners are intentionally NOT shown in the Collection card window to keep it compact.
 */
export function CwCardOwnersModal({ card, onClose }: CwCardOwnersModalProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [owners, setOwners] = useState<CardCirculationSummary | null>(null);
  const [priceStats, setPriceStats] = useState<CardPriceStats | null>(null);
  const [loading, setLoading] = useState(false);
  const cardId = card?.id ?? null;

  useEffect(() => {
    if (cardId === null) return;
    let cancelled = false;
    setOwners(null);
    setPriceStats(null);
    setLoading(true);
    fetch(`/api/card-warriors/owners/${cardId}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { ok: boolean; priceStats?: CardPriceStats } & CardCirculationSummary) => {
        if (cancelled || !data.ok) return;
        setOwners(data);
        setPriceStats(data.priceStats ?? null);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cardId]);

  useEffect(() => {
    if (cardId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cardId, onClose]);

  if (!card) return null;
  const localized = localizeCardForDisplay(card, locale);

  return (
    <div
      className="fixed inset-0 z-[72] flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="cw-panel-accent flex max-h-[86vh] w-full max-w-2xl flex-col gap-3 overflow-hidden p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <CwCardVisual card={card} size="sm" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="cw-comic-title truncate text-xl text-amber-300">{localized.name}</h3>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span
                className="rounded px-2 py-0.5 text-slate-950"
                style={{ backgroundColor: rarityMeta(card.rarity).color }}
              >
                {t(`rarity.${card.rarity}`)}
              </span>
              <span className="rounded bg-white/10 px-2 py-0.5 text-sky-300">
                {t("ownersSummaryLine", {
                  owners: owners?.ownerCount ?? 0,
                  copies: owners?.totalCopies ?? 0,
                })}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-400/35 bg-slate-950/90 px-2.5 py-1.5 text-[11px]">
              <span className="font-black uppercase text-sky-300">{t("priceHistoryTitle")}</span>
              <span className="font-bold text-amber-300">
                {priceStats && priceStats.salesCount > 0
                  ? t("priceHistoryAvg", {
                      avg: priceStats.avgPrice.toLocaleString(locale),
                      count: priceStats.salesCount,
                    })
                  : t("priceHistoryNone")}
              </span>
            </div>
            {priceStats &&
              priceStats.recentPrices.length >= 2 &&
              (() => {
                const pts = priceStats.recentPrices;
                const min = Math.min(...pts);
                const max = Math.max(...pts);
                const span = Math.max(1, max - min);
                const path = pts
                  .map((p, i) => {
                    const x = Math.round((i / (pts.length - 1)) * 220);
                    const y = Math.round(30 - ((p - min) / span) * 24);
                    return `${i === 0 ? "M" : "L"}${x},${y}`;
                  })
                  .join(" ");
                return (
                  <div className="rounded-lg border border-white/10 bg-slate-950/90 px-2.5 py-1.5">
                    <svg viewBox="0 0 220 34" className="h-8 w-full" aria-hidden="true">
                      <path
                        d={path}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                );
              })()}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cw-btn-ghost shrink-0 px-2.5 py-1 text-xs"
          >
            {t("close")}
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-amber-400/35 bg-slate-950/90 p-3">
          <div className="mb-2 text-xs font-black uppercase text-amber-300">
            {t("ownersSectionTitle")}
          </div>
          {loading ? (
            <p className="text-xs text-slate-400">{t("loading")}</p>
          ) : owners && owners.owners.length > 0 ? (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {owners.owners.map((owner) => (
                <div
                  key={owner.userId}
                  className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800 text-[10px] font-black text-amber-300">
                      {owner.avatar ? (
                        <img src={owner.avatar} alt="" className="h-full w-full object-cover" />
                      ) : (
                        owner.username.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <span className="truncate font-bold text-white">{owner.username}</span>
                  </div>
                  <span className="ml-2 shrink-0 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                    {t("qtyBadge", { count: owner.quantity })}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">{t("ownersNoneYet")}</p>
          )}
        </div>
      </div>
    </div>
  );
}
