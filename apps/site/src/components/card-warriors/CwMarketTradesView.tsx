// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CARD_BY_ID, CARD_LIST } from "@/lib/card-warriors/catalog";
import { PACK_DEFINITIONS } from "@/lib/card-warriors/packs";
import type { MarketListing, OwnedCardRecord, PackId, TradeOffer } from "@/lib/card-warriors/types";
import { CwCardVisual } from "./CwCardVisual";

interface KnownMember {
  userId: string;
  username: string;
  avatar: string | null;
  uniqueCards: number;
  rankPoints: number;
}

interface CwMarketTradesViewProps {
  authenticated: boolean;
  myUserId: string | null;
  inventory: OwnedCardRecord[];
  sealedPacks: Record<PackId, { quantity: number; lockedQuantity: number }>;
  listings: MarketListing[];
  trades: TradeOffer[];
  members: KnownMember[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function CwMarketTradesView({
  authenticated,
  myUserId,
  inventory,
  sealedPacks,
  listings,
  trades,
  members,
  onRefresh,
  onNotify,
}: CwMarketTradesViewProps) {
  const t = useTranslations("cardWarriors");
  const [tab, setTab] = useState<"market" | "trades">("market");
  const [busy, setBusy] = useState(false);

  // Market sell form
  const [sellKind, setSellKind] = useState<"card" | "pack">("card");
  const [sellCardId, setSellCardId] = useState<number>(inventory[0]?.cardId ?? CARD_LIST[0]!.id);
  const [sellPackId, setSellPackId] = useState<PackId>("standard");
  const [sellQty, setSellQty] = useState<number>(1);
  const [sellPrice, setSellPrice] = useState<number>(150);

  // Direct Trade form
  const [recipientId, setRecipientId] = useState<string>(members[0]?.userId ?? "");
  const [offerCardId, setOfferCardId] = useState<number>(0);
  const [offerPackId, setOfferPackId] = useState<string>("");
  const [offerZeni, setOfferZeni] = useState<number>(0);
  const [reqCardId, setReqCardId] = useState<number>(0);
  const [reqPackId, setReqPackId] = useState<string>("");
  const [reqZeni, setReqZeni] = useState<number>(0);
  const [tradeNote, setTradeNote] = useState<string>("");

  const availableCards = inventory.filter((c) => c.quantity - c.lockedQuantity > 0);
  const availablePacks = PACK_DEFINITIONS.filter((p) => {
    const e = sealedPacks[p.id];
    return e && e.quantity - e.lockedQuantity > 0;
  });

  const handleCreateListing = async () => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/card-warriors/market", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "list",
          itemKind: sellKind,
          cardId: sellKind === "card" ? sellCardId : undefined,
          packId: sellKind === "pack" ? sellPackId : undefined,
          quantity: sellQty,
          priceZeni: sellPrice,
        }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        onNotify(t("errMarketListFailed"), true);
        return;
      }
      onNotify(t("marketListedSuccess"));
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleMarketAction = async (action: "buy" | "cancel", listingId: string) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/card-warriors/market", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, listingId }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        onNotify(
          data.error === "insufficient_zeni"
            ? t("errInsufficientZeni")
            : t("errMarketActionFailed"),
          true,
        );
        return;
      }
      onNotify(action === "buy" ? t("marketBoughtSuccess") : t("marketCancelledSuccess"));
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleProposeTrade = async () => {
    if (!authenticated || !recipientId) {
      onNotify(t("errSelectTradePartner"), true);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/card-warriors/trades", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "propose",
          recipientUserId: recipientId,
          offered: {
            cards: offerCardId > 0 ? [{ cardId: offerCardId, quantity: 1 }] : [],
            packs: offerPackId ? [{ packId: offerPackId as PackId, quantity: 1 }] : [],
            zeni: offerZeni,
          },
          requested: {
            cards: reqCardId > 0 ? [{ cardId: reqCardId, quantity: 1 }] : [],
            packs: reqPackId ? [{ packId: reqPackId as PackId, quantity: 1 }] : [],
            zeni: reqZeni,
          },
          note: tradeNote,
        }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        onNotify(t("errTradeFailed"), true);
        return;
      }
      onNotify(t("tradeSentSuccess"));
      setTradeNote("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleTradeAction = async (tradeId: string, action: "accept" | "decline" | "cancel") => {
    setBusy(true);
    try {
      const res = await fetch("/api/card-warriors/trades", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, tradeId }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        onNotify(t("errTradeFailed"), true);
        return;
      }
      onNotify(t("tradeUpdatedSuccess"));
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex gap-2 rounded-xl border border-white/15 bg-slate-900/85 p-3">
        <button
          type="button"
          onClick={() => setTab("market")}
          className={`rounded-lg px-4 py-2 text-xs font-black uppercase ${
            tab === "market"
              ? "bg-amber-400 text-slate-950"
              : "bg-white/10 text-slate-200 hover:bg-white/20"
          }`}
        >
          {t("tabPublicMarket", { count: listings.length })}
        </button>
        <button
          type="button"
          onClick={() => setTab("trades")}
          className={`rounded-lg px-4 py-2 text-xs font-black uppercase ${
            tab === "trades"
              ? "bg-amber-400 text-slate-950"
              : "bg-white/10 text-slate-200 hover:bg-white/20"
          }`}
        >
          {t("tabDirectTrades", { count: trades.filter((tr) => tr.status === "pending").length })}
        </button>
      </div>

      {tab === "market" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
          {/* Sell Form */}
          <div className="space-y-3 rounded-2xl border border-amber-400/40 bg-slate-900/90 p-4">
            <h3 className="cw-comic-title text-xl text-amber-300">{t("marketSellTitle")}</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSellKind("card")}
                className={`rounded-lg py-1.5 text-xs font-black uppercase ${
                  sellKind === "card" ? "bg-amber-400 text-slate-950" : "bg-white/10 text-slate-300"
                }`}
              >
                {t("kindCard")}
              </button>
              <button
                type="button"
                onClick={() => setSellKind("pack")}
                className={`rounded-lg py-1.5 text-xs font-black uppercase ${
                  sellKind === "pack" ? "bg-amber-400 text-slate-950" : "bg-white/10 text-slate-300"
                }`}
              >
                {t("kindPack")}
              </button>
            </div>

            {sellKind === "card" ? (
              <select
                value={sellCardId}
                onChange={(e) => setSellCardId(Number(e.target.value))}
                className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {availableCards.map((rec) => {
                  const c = CARD_BY_ID.get(rec.cardId);
                  if (!c) return null;
                  return (
                    <option key={rec.cardId} value={rec.cardId}>
                      {`${c.name} (${rec.quantity - rec.lockedQuantity})`}
                    </option>
                  );
                })}
              </select>
            ) : (
              <select
                value={sellPackId}
                onChange={(e) => setSellPackId(e.target.value as PackId)}
                className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {availablePacks.map((p) => (
                  <option key={p.id} value={p.id}>
                    {`${t(`packs.${p.id}.name`)} (${(sealedPacks[p.id]?.quantity ?? 0) - (sealedPacks[p.id]?.lockedQuantity ?? 0)})`}
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] font-bold text-slate-300">
                {t("quantityLabel")}
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={sellQty}
                  onChange={(e) => setSellQty(Math.max(1, Number(e.target.value)))}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              <label className="text-[11px] font-bold text-slate-300">
                {t("priceZeniLabel")}
                <input
                  type="number"
                  min={10}
                  max={500000}
                  value={sellPrice}
                  onChange={(e) => setSellPrice(Math.max(10, Number(e.target.value)))}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                />
              </label>
            </div>

            <button
              type="button"
              disabled={busy || !authenticated}
              onClick={handleCreateListing}
              className="w-full rounded-xl bg-amber-400 py-2.5 text-xs font-black uppercase text-slate-950 hover:bg-amber-300 disabled:opacity-40"
            >
              {t("btnPostListing")}
            </button>
          </div>

          {/* Active Listings */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {listings.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-white/10 bg-slate-900/70 p-8 text-center text-sm text-slate-400">
                {t("marketEmpty")}
              </div>
            ) : (
              listings.map((item) => {
                const card = item.cardId ? CARD_BY_ID.get(item.cardId) : null;
                const isMine = item.sellerId === myUserId;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/15 bg-slate-900/90 p-3"
                  >
                    <div className="flex gap-3">
                      {card ? (
                        <CwCardVisual card={card} size="xs" />
                      ) : (
                        <div className="flex h-[104px] w-[74px] shrink-0 items-center justify-center rounded-lg border-2 border-amber-400/70 bg-gradient-to-br from-amber-500/30 to-slate-950 text-center text-[10px] font-black uppercase text-amber-300">
                          {item.packId ? t(`packs.${item.packId}.name`) : t("kindPack")}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-black text-white">
                          {card ? card.name : item.packId ? t(`packs.${item.packId}.name`) : ""}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {t("sellerBy", { name: item.sellerName })}
                        </div>
                        <div className="mt-1 text-xs font-bold text-sky-300">
                          {t("qtyBadge", { count: item.quantity })}
                        </div>
                        <div className="mt-2 text-base font-black text-amber-300">
                          {t("zeniAmount", { amount: item.priceZeni })}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3">
                      {isMine ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleMarketAction("cancel", item.id)}
                          className="w-full rounded-lg border border-rose-400/40 bg-rose-950/60 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-900"
                        >
                          {t("btnCancelListing")}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy || !authenticated}
                          onClick={() => handleMarketAction("buy", item.id)}
                          className="w-full rounded-lg bg-lime-400 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-lime-300 disabled:opacity-40"
                        >
                          {t("btnBuyNow")}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
          {/* Propose P2P Trade */}
          <div className="space-y-3 rounded-2xl border border-sky-400/40 bg-slate-900/90 p-4">
            <h3 className="cw-comic-title text-xl text-sky-300">{t("tradeProposeTitle")}</h3>

            <label className="block text-[11px] font-bold text-slate-300">
              {t("tradePartnerLabel")}
              <select
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="">{t("selectMemberOption")}</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {`${m.username} (${m.uniqueCards})`}
                  </option>
                ))}
              </select>
            </label>

            <div className="rounded-xl border border-emerald-400/25 bg-slate-950/80 p-3 space-y-2">
              <div className="text-xs font-black uppercase text-emerald-300">
                {t("tradeYouOffer")}
              </div>
              <select
                value={offerCardId}
                onChange={(e) => setOfferCardId(Number(e.target.value))}
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                <option value={0}>{t("noneOption")}</option>
                {availableCards.map((rec) => {
                  const c = CARD_BY_ID.get(rec.cardId);
                  return c ? (
                    <option key={rec.cardId} value={rec.cardId}>
                      {`${c.name} (${rec.quantity - rec.lockedQuantity})`}
                    </option>
                  ) : null;
                })}
              </select>
              <select
                value={offerPackId}
                onChange={(e) => setOfferPackId(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                <option value="">{t("noPackOption")}</option>
                {availablePacks.map((p) => (
                  <option key={p.id} value={p.id}>
                    {t(`packs.${p.id}.name`)}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                value={offerZeni}
                onChange={(e) => setOfferZeni(Math.max(0, Number(e.target.value)))}
                placeholder={t("zeniOfferPlaceholder")}
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              />
            </div>

            <div className="rounded-xl border border-amber-400/25 bg-slate-950/80 p-3 space-y-2">
              <div className="text-xs font-black uppercase text-amber-300">
                {t("tradeYouRequest")}
              </div>
              <select
                value={reqCardId}
                onChange={(e) => setReqCardId(Number(e.target.value))}
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                <option value={0}>{t("noneOption")}</option>
                {CARD_LIST.slice(0, 200).map((c) => (
                  <option key={c.id} value={c.id}>
                    {`${c.name} (${c.set})`}
                  </option>
                ))}
              </select>
              <select
                value={reqPackId}
                onChange={(e) => setReqPackId(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                <option value="">{t("noPackOption")}</option>
                {PACK_DEFINITIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {t(`packs.${p.id}.name`)}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                value={reqZeni}
                onChange={(e) => setReqZeni(Math.max(0, Number(e.target.value)))}
                placeholder={t("zeniRequestPlaceholder")}
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              />
            </div>

            <input
              type="text"
              value={tradeNote}
              onChange={(e) => setTradeNote(e.target.value)}
              placeholder={t("tradeNotePlaceholder")}
              className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            />

            <button
              type="button"
              disabled={busy || !authenticated || !recipientId}
              onClick={handleProposeTrade}
              className="w-full rounded-xl bg-sky-400 py-2.5 text-xs font-black uppercase text-slate-950 hover:bg-sky-300 disabled:opacity-40"
            >
              {t("btnSendTrade")}
            </button>
          </div>

          {/* Active & Historical Trades List */}
          <div className="space-y-3">
            {trades.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-8 text-center text-sm text-slate-400">
                {t("tradesEmpty")}
              </div>
            ) : (
              trades.map((tr) => {
                const isIncoming = tr.recipientId === myUserId;
                return (
                  <div
                    key={tr.id}
                    className="rounded-2xl border border-white/15 bg-slate-900/90 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-black text-white">
                        {`${tr.proposerName} -> ${tr.recipientName}`}
                      </span>
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-black uppercase text-amber-300">
                        {t(`tradeStatus.${tr.status}`)}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-slate-950/75 p-2.5 text-xs">
                        <div className="font-black text-emerald-300">{t("tradeOfferedBox")}</div>
                        {tr.offered.cards.map((c) => (
                          <div key={`oc-${c.cardId}`} className="text-slate-200">
                            {t("itemWithQty", {
                              name: CARD_BY_ID.get(c.cardId)?.name ?? String(c.cardId),
                              count: c.quantity,
                            })}
                          </div>
                        ))}
                        {tr.offered.packs.map((p) => (
                          <div key={`op-${p.packId}`} className="text-amber-200">
                            {t("itemWithQty", {
                              name: t(`packs.${p.packId}.name`),
                              count: p.quantity,
                            })}
                          </div>
                        ))}
                        {tr.offered.zeni > 0 && (
                          <div className="font-bold text-amber-300">
                            {t("zeniAmount", { amount: tr.offered.zeni })}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl bg-slate-950/75 p-2.5 text-xs">
                        <div className="font-black text-amber-300">{t("tradeRequestedBox")}</div>
                        {tr.requested.cards.map((c) => (
                          <div key={`rc-${c.cardId}`} className="text-slate-200">
                            {t("itemWithQty", {
                              name: CARD_BY_ID.get(c.cardId)?.name ?? String(c.cardId),
                              count: c.quantity,
                            })}
                          </div>
                        ))}
                        {tr.requested.packs.map((p) => (
                          <div key={`rp-${p.packId}`} className="text-amber-200">
                            {t("itemWithQty", {
                              name: t(`packs.${p.packId}.name`),
                              count: p.quantity,
                            })}
                          </div>
                        ))}
                        {tr.requested.zeni > 0 && (
                          <div className="font-bold text-amber-300">
                            {t("zeniAmount", { amount: tr.requested.zeni })}
                          </div>
                        )}
                      </div>
                    </div>

                    {tr.note && <p className="mt-2 text-xs italic text-slate-400">{tr.note}</p>}

                    {tr.status === "pending" && (
                      <div className="mt-3 flex gap-2">
                        {isIncoming ? (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTradeAction(tr.id, "accept")}
                              className="rounded-lg bg-emerald-400 px-4 py-1.5 text-xs font-black uppercase text-slate-950"
                            >
                              {t("btnAcceptTrade")}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTradeAction(tr.id, "decline")}
                              className="rounded-lg bg-rose-500/20 px-4 py-1.5 text-xs font-bold text-rose-200"
                            >
                              {t("btnDeclineTrade")}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleTradeAction(tr.id, "cancel")}
                            className="rounded-lg bg-white/10 px-4 py-1.5 text-xs font-bold text-slate-200"
                          >
                            {t("btnCancelTrade")}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
