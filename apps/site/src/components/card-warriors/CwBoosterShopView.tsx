// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { PACK_BY_ID } from "@/lib/card-warriors/packs";
import type { CwCard, DynamicPackQuote, PackDefinition, PackId } from "@/lib/card-warriors/types";
import { CwBoosterOpeningModal } from "./CwBoosterOpeningModal";

interface CwBoosterShopViewProps {
  authenticated: boolean;
  zeni: number;
  quotes: DynamicPackQuote[];
  sealedPacks: Record<PackId, { quantity: number; lockedQuantity: number }>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

function PriceSparkline({ history, color }: { history: number[]; color: string }) {
  if (history.length < 2) return null;
  const min = Math.min(...history);
  const max = Math.max(...history);
  const span = Math.max(1, max - min);
  const points = history
    .map((val, idx) => {
      const x = (idx / (history.length - 1)) * 100;
      const y = 26 - ((val - min) / span) * 22;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox="0 0 100 28" className="h-7 w-24 overflow-visible">
      <polyline fill="none" stroke={color} strokeWidth="2.2" points={points} />
    </svg>
  );
}

export function CwBoosterShopView({
  authenticated,
  zeni,
  quotes,
  sealedPacks,
  onRefresh,
  onNotify,
}: CwBoosterShopViewProps) {
  const t = useTranslations("cardWarriors");
  const [busyPackId, setBusyPackId] = useState<string | null>(null);
  const [openingSession, setOpeningSession] = useState<{
    pack: PackDefinition;
    pulls: { card: CwCard; isNew: boolean }[];
  } | null>(null);

  const handleBuy = async (quote: DynamicPackQuote, openImmediately: boolean) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    setBusyPackId(`${quote.id}:${openImmediately ? "open" : "keep"}`);
    try {
      const res = await fetch("/api/card-warriors/packs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "buy",
          packId: quote.id,
          quantity: 1,
          openImmediately,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        pulledCards?: { card: CwCard; isNew: boolean }[];
      };
      if (!data.ok) {
        onNotify(
          data.error === "insufficient_zeni" ? t("errInsufficientZeni") : t("errPackActionFailed"),
          true,
        );
        return;
      }
      if (openImmediately && data.pulledCards) {
        setOpeningSession({ pack: quote.definition, pulls: data.pulledCards });
      } else {
        onNotify(t("packStoredSealedSuccess"));
      }
      await onRefresh();
    } finally {
      setBusyPackId(null);
    }
  };

  const handleOpenSealed = async (packId: PackId) => {
    const def = PACK_BY_ID.get(packId);
    if (!def) return;
    setBusyPackId(`sealed:${packId}`);
    try {
      const res = await fetch("/api/card-warriors/packs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "open_sealed", packId }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        pulledCards?: { card: CwCard; isNew: boolean }[];
      };
      if (!data.ok || !data.pulledCards) {
        onNotify(t("errPackActionFailed"), true);
        return;
      }
      setOpeningSession({ pack: def, pulls: data.pulledCards });
      await onRefresh();
    } finally {
      setBusyPackId(null);
    }
  };

  const ownedSealedList = quotes.filter((q) => {
    const entry = sealedPacks[q.id];
    return entry && entry.quantity - entry.lockedQuantity > 0;
  });

  return (
    <div className="space-y-5">
      {/* Sealed Packs Inventory Banner */}
      {authenticated && ownedSealedList.length > 0 && (
        <div className="rounded-2xl border-2 border-lime-400/50 bg-slate-900/90 p-4">
          <h3 className="cw-comic-title text-xl text-lime-300">{t("sealedInventoryTitle")}</h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ownedSealedList.map((q) => {
              const avail =
                (sealedPacks[q.id]?.quantity ?? 0) - (sealedPacks[q.id]?.lockedQuantity ?? 0);
              return (
                <div
                  key={`sealed-${q.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-slate-950/80 p-3"
                >
                  <div>
                    <div className="text-xs font-black text-white">{t(`packs.${q.id}.name`)}</div>
                    <div className="text-[11px] font-bold text-lime-300">
                      {t("sealedAvailableCount", { count: avail })}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyPackId !== null}
                    onClick={() => handleOpenSealed(q.id)}
                    className="rounded-lg bg-lime-400 px-3 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-lime-300 disabled:opacity-40"
                  >
                    {t("btnOpenNow")}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Dynamic Market Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-slate-900/85 p-4">
        <div>
          <h2 className="cw-comic-title text-2xl text-amber-300">{t("shopDynamicTitle")}</h2>
          <p className="text-xs text-slate-300">{t("shopDynamicSubtitle")}</p>
        </div>
        <div className="rounded-xl border border-amber-400/50 bg-slate-950 px-4 py-2 text-right">
          <div className="text-[10px] font-bold uppercase text-slate-400">{t("yourZeniLabel")}</div>
          <div className="text-lg font-black text-amber-300">
            {t("zeniAmount", { amount: zeni })}
          </div>
        </div>
      </div>

      {/* Packs Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {quotes.map((quote) => {
          const def = quote.definition;
          const rates = def.standardRates;
          const guar = def.guaranteedLastRates;
          const deltaLabel = quote.deltaPct > 0 ? `+${quote.deltaPct}%` : `${quote.deltaPct}%`;

          return (
            <div
              key={quote.id}
              className="flex flex-col justify-between rounded-2xl border-2 border-white/15 bg-slate-900/90 p-4 shadow-xl"
              style={{ borderTopColor: def.accentColor, borderTopWidth: 4 }}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-black text-slate-950"
                        style={{ backgroundColor: def.accentColor }}
                      >
                        {def.code}
                      </span>
                      {quote.flashDiscount && (
                        <span className="rounded bg-rose-500 px-2 py-0.5 text-[10px] font-black uppercase text-white">
                          {t("flashPromoBadge")}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-lg font-black text-white">
                      {t(`packs.${quote.id}.name`)}
                    </h3>
                    <p className="text-xs text-slate-300">{t(`packs.${quote.id}.desc`)}</p>
                  </div>

                  <PriceSparkline history={quote.history} color={def.accentColor} />
                </div>

                {/* Live Variable Price */}
                <div className="mt-3 flex items-baseline justify-between rounded-xl bg-slate-950/85 px-3 py-2">
                  <div>
                    <span className="text-xl font-black text-amber-300">
                      {t("zeniAmount", { amount: quote.currentPrice })}
                    </span>
                    <span className="ml-2 text-xs text-slate-400 line-through">
                      {quote.currentPrice !== quote.basePrice
                        ? t("zeniAmount", { amount: quote.basePrice })
                        : ""}
                    </span>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-black ${
                      quote.deltaPct < 0
                        ? "bg-emerald-500/20 text-emerald-300"
                        : quote.deltaPct > 0
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {deltaLabel}
                  </span>
                </div>

                {/* Authentic Card Warriors Drop Rates Table */}
                <div className="mt-3 space-y-1.5 rounded-xl border border-white/10 bg-slate-950/60 p-2.5 text-[11px]">
                  <div className="font-black uppercase text-slate-300">
                    {t("dropRatesStandard", { count: def.cardsPerPack })}
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-center font-bold">
                    <span className="rounded bg-slate-800 py-0.5 text-[#a6a3cf]">{`${rates.normal}%`}</span>
                    <span className="rounded bg-slate-800 py-0.5 text-[#e5a076]">{`${rates.rare}%`}</span>
                    <span className="rounded bg-slate-800 py-0.5 text-[#9ee8ff]">{`${rates.superRare}%`}</span>
                    <span className="rounded bg-slate-800 py-0.5 text-[#f2d63a]">{`${rates.legendary}%`}</span>
                  </div>
                  {guar && (
                    <>
                      <div className="pt-1 font-black uppercase text-amber-300">
                        {t("dropRatesGuaranteedSlot", { slot: def.cardsPerPack })}
                      </div>
                      <div className="grid grid-cols-4 gap-1 text-center font-bold">
                        <span className="rounded bg-slate-800/70 py-0.5 text-slate-500">{`${guar.normal}%`}</span>
                        <span className="rounded bg-slate-800 py-0.5 text-[#e5a076]">{`${guar.rare}%`}</span>
                        <span className="rounded bg-slate-800 py-0.5 text-[#9ee8ff]">{`${guar.superRare}%`}</span>
                        <span className="rounded bg-slate-800 py-0.5 text-[#f2d63a]">{`${guar.legendary}%`}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Buy & Open vs Buy Sealed */}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busyPackId !== null}
                  onClick={() => handleBuy(quote, true)}
                  className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-300 disabled:opacity-40"
                >
                  {t("btnBuyAndOpen")}
                </button>
                <button
                  type="button"
                  disabled={busyPackId !== null}
                  onClick={() => handleBuy(quote, false)}
                  className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold uppercase text-white hover:bg-white/20 disabled:opacity-40"
                >
                  {t("btnBuySealed")}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {openingSession && (
        <CwBoosterOpeningModal
          pack={openingSession.pack}
          pulls={openingSession.pulls}
          onClose={() => setOpeningSession(null)}
        />
      )}
    </div>
  );
}
