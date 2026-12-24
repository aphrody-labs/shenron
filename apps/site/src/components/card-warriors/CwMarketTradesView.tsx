// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import { CARD_BY_ID, getAllCatalogCards, rarityMeta } from "@/lib/card-warriors/catalog";
import { PACK_DEFINITIONS } from "@/lib/card-warriors/packs";
import { translateCardName } from "@/lib/card-warriors/translate-fr";
import type {
  CwCard,
  MarketListing,
  OwnedCardRecord,
  PackId,
  TradeOffer,
} from "@/lib/card-warriors/types";
import { CwCardOwnersModal } from "./CwCardOwnersModal";
import { CwCardVisual } from "./CwCardVisual";
import { CwPlayerSearchPicker } from "./CwPlayerSearchPicker";

interface KnownMember {
  userId: string;
  discordId?: string | null;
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
  /** Card whose holders/price panel should open immediately (coming from the Collection). */
  focusCardId?: number | null;
  onFocusConsumed?: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

function VisualCardPicker({
  cards,
  selectedCardId,
  qtyById,
  searchPlaceholder,
  emptyLabel,
  onSelect,
}: {
  cards: CwCard[];
  selectedCardId: number;
  qtyById?: Map<number, number>;
  searchPlaceholder: string;
  emptyLabel: string;
  onSelect: (cardId: number) => void;
}) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [rarity, setRarity] = useState("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards
      .filter((c) => {
        if (rarity !== "all" && String(c.rarity) !== rarity) return false;
        if (q) {
          const fr = translateCardName(c.name, locale);
          if (!`${c.name} ${fr} ${c.set}`.toLowerCase().includes(q)) return false;
        }
        return true;
      })
      .slice(0, 60);
  }, [cards, query, rarity, locale]);

  return (
    <div className="space-y-2 rounded-xl border border-white/15 bg-slate-950/90 p-2.5">
      <div className="flex gap-1.5">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholder}
          className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-400"
        />
        <select
          value={rarity}
          onChange={(e) => setRarity(e.target.value)}
          className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
        >
          <option value="all">{t("filterAllRarities")}</option>
          <option value="5">{t("rarity.5")}</option>
          <option value="4">{t("rarity.4")}</option>
          <option value="3">{t("rarity.3")}</option>
          <option value="2">{t("rarity.2")}</option>
          <option value="1">{t("rarity.1")}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="py-4 text-center text-xs text-slate-400">{emptyLabel}</p>
      ) : (
        <div className="grid max-h-56 grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-4">
          {filtered.map((card) => {
            const isSel = selectedCardId === card.id;
            const availQty = qtyById?.get(card.id);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  cwAudio.playCard();
                  onSelect(isSel ? 0 : card.id);
                }}
                className={`flex flex-col items-center rounded-lg border p-1 transition ${
                  isSel
                    ? "border-amber-400 bg-amber-400/20 ring-2 ring-amber-400/70"
                    : "border-white/10 bg-slate-900/75 hover:border-amber-400/50"
                }`}
              >
                <CwCardVisual
                  card={card}
                  size="xs"
                  badgeText={
                    typeof availQty === "number" ? t("qtyBadge", { count: availQty }) : null
                  }
                />
                <span className="mt-1 w-full truncate text-center text-[9px] font-bold text-slate-100">
                  {translateCardName(card.name, locale)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CwMarketTradesView({
  authenticated,
  myUserId,
  inventory,
  sealedPacks,
  listings,
  trades,
  members,
  focusCardId = null,
  onFocusConsumed,
  onRefresh,
  onNotify,
}: CwMarketTradesViewProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [ownersCard, setOwnersCard] = useState<CwCard | null>(null);
  const [wishlist, setWishlist] = useState<{ cardId: number; maxPriceZeni: number }[]>([]);
  const [wishCardId, setWishCardId] = useState("");
  const [wishMaxPrice, setWishMaxPrice] = useState("50000");

  useEffect(() => {
    if (!authenticated) return;
    void fetch("/api/card-warriors/wishlist", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { ok?: boolean; wishlist?: { cardId: number; maxPriceZeni: number }[] }) => {
        if (d.ok && Array.isArray(d.wishlist)) setWishlist(d.wishlist);
      })
      .catch(() => {});
  }, [authenticated]);

  const wishlistMap = useMemo(() => {
    const m = new Map<number, number>();
    for (const w of wishlist) m.set(w.cardId, w.maxPriceZeni);
    return m;
  }, [wishlist]);

  const handleAddWishlist = async () => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    const cid = Math.trunc(Number(wishCardId) || 0);
    if (!cid || !CARD_BY_ID.has(cid)) {
      onNotify(t("wishlist.invalidCardToast"), true);
      return;
    }
    const r = await fetch("/api/card-warriors/wishlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ cardId: cid, maxPriceZeni: Number(wishMaxPrice) || 50_000 }),
    });
    const d = (await r.json()) as {
      ok?: boolean;
      wishlist?: { cardId: number; maxPriceZeni: number }[];
    };
    if (d.ok && Array.isArray(d.wishlist)) {
      setWishlist(d.wishlist);
      setWishCardId("");
      onNotify(t("wishlist.addedToast"));
    }
  };

  const handleRemoveWishlist = async (cardId: number) => {
    const r = await fetch(`/api/card-warriors/wishlist?cardId=${encodeURIComponent(cardId)}`, {
      method: "DELETE",
    });
    const d = (await r.json()) as {
      ok?: boolean;
      wishlist?: { cardId: number; maxPriceZeni: number }[];
    };
    if (d.ok && Array.isArray(d.wishlist)) setWishlist(d.wishlist);
  };

  useEffect(() => {
    if (focusCardId === null) return;
    const found = CARD_BY_ID.get(focusCardId);
    if (found) setOwnersCard(found);
    onFocusConsumed?.();
  }, [focusCardId, onFocusConsumed]);
  const [tab, setTab] = useState<"market" | "auctions" | "trades">("market");
  const [busy, setBusy] = useState(false);
  const [bidAmounts, setBidAmounts] = useState<Record<string, number>>({});
  const [auctionDuration, setAuctionDuration] = useState<number>(24);

  // Market sell form
  const [sellKind, setSellKind] = useState<"card" | "pack">("card");
  const [sellCardId, setSellCardId] = useState<number>(inventory[0]?.cardId ?? 0);
  const [sellPackId, setSellPackId] = useState<PackId>("standard");
  const [sellQty, setSellQty] = useState<number>(1);
  const [sellPrice, setSellPrice] = useState<number>(15_000);

  // Direct Trade form
  const [recipientId, setRecipientId] = useState<string>(members[0]?.userId ?? "");
  const [offerCardId, setOfferCardId] = useState<number>(0);
  const [offerPackId, setOfferPackId] = useState<string>("");
  const [offerZeni, setOfferZeni] = useState<number>(0);
  const [reqCardId, setReqCardId] = useState<number>(0);
  const [reqPackId, setReqPackId] = useState<string>("");
  const [reqZeni, setReqZeni] = useState<number>(0);
  const [tradeNote, setTradeNote] = useState<string>("");

  const availableCards = useMemo(
    () => inventory.filter((c) => c.quantity - c.lockedQuantity > 0),
    [inventory],
  );
  const availableCardQtyMap = useMemo(() => {
    const m = new Map<number, number>();
    for (const r of availableCards) m.set(r.cardId, r.quantity - r.lockedQuantity);
    return m;
  }, [availableCards]);

  const availableCardObjects = useMemo(
    () =>
      availableCards
        .map((r) => CARD_BY_ID.get(r.cardId))
        .filter((c): c is CwCard => Boolean(c))
        .toSorted((a, b) => b.rarity - a.rarity || a.cost - b.cost),
    [availableCards],
  );

  const allCatalogSorted = useMemo(
    () =>
      getAllCatalogCards()
        .filter((c) => c.type !== "Support")
        .toSorted((a, b) => b.rarity - a.rarity || a.cost - b.cost),
    [],
  );

  const availablePacks = PACK_DEFINITIONS.filter((p) => {
    const e = sealedPacks[p.id];
    return e && e.quantity - e.lockedQuantity > 0;
  });

  const selectedSellCard = sellCardId > 0 ? (CARD_BY_ID.get(sellCardId) ?? null) : null;
  const selectedOfferCard = offerCardId > 0 ? (CARD_BY_ID.get(offerCardId) ?? null) : null;
  const selectedReqCard = reqCardId > 0 ? (CARD_BY_ID.get(reqCardId) ?? null) : null;

  const handleCreateListing = async (asAuction = false) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    if (sellKind === "card" && sellCardId <= 0) {
      onNotify(t("errMarketSelectCard"), true);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/card-warriors/market", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: asAuction ? "create_auction" : "list",
          itemKind: sellKind,
          cardId: sellKind === "card" ? sellCardId : undefined,
          packId: sellKind === "pack" ? sellPackId : undefined,
          quantity: sellQty,
          priceZeni: sellPrice,
          durationHours: auctionDuration,
        }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        onNotify(t("errMarketListFailed"), true);
        return;
      }
      cwAudio.playHealBuff();
      onNotify(asAuction ? t("auctionCreatedSuccess") : t("marketListedSuccess"));
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handlePlaceBid = async (listingId: string, minBid: number) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    const bidZeni = Math.max(minBid, bidAmounts[listingId] ?? minBid);
    setBusy(true);
    try {
      const res = await fetch("/api/card-warriors/market", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "bid", listingId, bidZeni }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!data.ok) {
        onNotify(
          data.error === "insufficient_zeni" ? t("errInsufficientZeni") : t("auctionBidFailed"),
          true,
        );
        return;
      }
      cwAudio.playBankRelease();
      onNotify(t("auctionBidSuccess", { amount: bidZeni.toLocaleString(locale) }));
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
      if (action === "buy") cwAudio.playLegendaryPull();
      else cwAudio.playClick();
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
      cwAudio.playHealBuff();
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
      if (action === "accept") cwAudio.playLegendaryPull();
      else cwAudio.playClick();
      onNotify(t("tradeUpdatedSuccess"));
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const fixedListings = listings.filter((l) => l.listingType !== "auction");
  const auctionListings = listings.filter((l) => l.listingType === "auction");
  const wishlistMatchCount = useMemo(
    () =>
      fixedListings.filter((l) => {
        if (!l.cardId) return false;
        const cap = wishlistMap.get(l.cardId);
        return cap !== undefined && l.priceZeni <= cap;
      }).length,
    [fixedListings, wishlistMap],
  );
  const suggestedPrice = useMemo(() => {
    if (sellKind === "pack") return 15_000;
    const card = CARD_BY_ID.get(sellCardId);
    const activePrices = fixedListings
      .filter((l) => l.cardId === sellCardId && l.quantity > 0)
      .map((l) => Math.round(l.priceZeni / Math.max(1, l.quantity)))
      .toSorted((a, b) => a - b);
    if (activePrices.length > 0) {
      return activePrices[Math.floor(activePrices.length / 2)]!;
    }
    const r = card?.rarity ?? 1;
    if (r >= 5) return 250_000;
    if (r === 4) return 85_000;
    if (r === 3) return 30_000;
    if (r === 2) return 12_000;
    return 5_000;
  }, [fixedListings, sellCardId, sellKind]);

  return (
    <div className="space-y-4">
      <CwCardOwnersModal card={ownersCard} onClose={() => setOwnersCard(null)} />
      {/* Sub-tabs: Public Market / 24h Auctions / Direct P2P Trades */}
      <div className="cw-panel-card flex flex-wrap gap-2 p-3">
        <button
          type="button"
          onClick={() => {
            cwAudio.playClick();
            setTab("market");
          }}
          className={`px-4 py-2 text-xs ${tab === "market" ? "cw-btn-gold" : "cw-btn-ghost"}`}
        >
          {t("tabPublicMarket", { count: fixedListings.length })}
          {wishlistMatchCount > 0 && (
            <span className="ml-1.5 rounded-full bg-emerald-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
              {wishlistMatchCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            cwAudio.playClick();
            setTab("auctions");
          }}
          className={`px-4 py-2 text-xs ${tab === "auctions" ? "cw-btn-rose" : "cw-btn-ghost"}`}
        >
          {t("tabAuctions24h", { count: auctionListings.length })}
        </button>
        <button
          type="button"
          onClick={() => {
            cwAudio.playClick();
            setTab("trades");
          }}
          className={`px-4 py-2 text-xs ${tab === "trades" ? "cw-btn-sky" : "cw-btn-ghost"}`}
        >
          {t("tabDirectTrades", { count: trades.filter((tr) => tr.status === "pending").length })}
        </button>
      </div>

      {tab === "market" || tab === "auctions" ? (
        <div className="space-y-3">
          {/* Market Wishlist & Target-Price Alert Bar */}
          {authenticated && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/25 px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-black uppercase text-emerald-300">{t("wishlist.title")}</span>
                {wishlist.map((w) => {
                  const wc = CARD_BY_ID.get(w.cardId);
                  return (
                    <button
                      key={`w-${w.cardId}`}
                      type="button"
                      onClick={() => void handleRemoveWishlist(w.cardId)}
                      className="rounded-full border border-emerald-400/50 bg-slate-950/85 px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:border-rose-400 hover:text-rose-200"
                    >
                      {t("wishlist.chipLabel", {
                        name: wc ? translateCardName(wc.name, locale) : `#${w.cardId}`,
                        price: w.maxPriceZeni.toLocaleString(locale),
                      })}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="number"
                  value={wishCardId}
                  onChange={(e) => setWishCardId(e.target.value)}
                  placeholder={t("wishlist.cardIdPlaceholder")}
                  className="w-24 rounded border border-white/15 bg-slate-950 px-2 py-1 text-[11px] text-white"
                />
                <input
                  type="number"
                  value={wishMaxPrice}
                  onChange={(e) => setWishMaxPrice(e.target.value)}
                  placeholder={t("wishlist.maxPricePlaceholder")}
                  className="w-24 rounded border border-white/15 bg-slate-950 px-2 py-1 text-[11px] text-white"
                />
                <button
                  type="button"
                  onClick={() => void handleAddWishlist()}
                  className="cw-btn-lime px-2.5 py-1 text-[10px]"
                >
                  {t("wishlist.addBtn")}
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col items-start gap-4 lg:flex-row">
            {/* Sell / Auction Form with Visual Card Gallery */}
            <div className="cw-panel-accent w-full shrink-0 space-y-3 p-4 lg:w-[410px]">
              <h3 className="cw-comic-title text-xl text-amber-300">
                {tab === "auctions" ? t("auctionCreateTitle") : t("marketSellTitle")}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    cwAudio.playClick();
                    setSellKind("card");
                  }}
                  className={`py-1.5 text-xs ${sellKind === "card" ? "cw-btn-gold" : "cw-btn-ghost"}`}
                >
                  {t("kindCard")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cwAudio.playClick();
                    setSellKind("pack");
                  }}
                  className={`py-1.5 text-xs ${sellKind === "pack" ? "cw-btn-gold" : "cw-btn-ghost"}`}
                >
                  {t("kindPack")}
                </button>
              </div>

              {sellKind === "card" ? (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-slate-300">
                    {t("marketPickCardHint", { count: availableCardObjects.length })}
                  </div>
                  <VisualCardPicker
                    cards={authenticated ? availableCardObjects : allCatalogSorted}
                    selectedCardId={sellCardId}
                    qtyById={authenticated ? availableCardQtyMap : undefined}
                    searchPlaceholder={t("searchCardPlaceholder")}
                    emptyLabel={t("marketNoSellableCards")}
                    onSelect={(cid) => setSellCardId(cid)}
                  />
                  {selectedSellCard && (
                    <div className="flex items-center gap-3 rounded-xl border border-amber-400/50 bg-amber-950/35 p-2.5">
                      <CwCardVisual card={selectedSellCard} size="xs" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-black text-amber-200">
                          {translateCardName(selectedSellCard.name, locale)}
                        </div>
                        <div className="mt-0.5 text-[10px] font-bold text-slate-300">
                          {`${t(`rarity.${selectedSellCard.rarity}`)} · ${selectedSellCard.set}`}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <select
                  value={sellPackId}
                  onChange={(e) => setSellPackId(e.target.value as PackId)}
                  className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  {availablePacks.length === 0 ? (
                    <option value="">{t("noPackOption")}</option>
                  ) : (
                    availablePacks.map((p) => (
                      <option key={p.id} value={p.id}>
                        {`${t(`packs.${p.id}.name`)} (${(sealedPacks[p.id]?.quantity ?? 0) - (sealedPacks[p.id]?.lockedQuantity ?? 0)})`}
                      </option>
                    ))
                  )}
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
                    min={100}
                    max={500000}
                    step={500}
                    value={sellPrice}
                    onChange={(e) => setSellPrice(Math.max(100, Number(e.target.value)))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      cwAudio.playClick();
                      setSellPrice(suggestedPrice);
                    }}
                    className="mt-1 w-full rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-black text-amber-200 hover:bg-amber-500/25"
                  >
                    {t("btnSuggestedPrice", { price: suggestedPrice.toLocaleString(locale) })}
                  </button>
                </label>
              </div>

              {tab === "auctions" && (
                <label className="block text-[11px] font-bold text-slate-300">
                  {t("auctionDurationLabel")}
                  <select
                    value={auctionDuration}
                    onChange={(e) => setAuctionDuration(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value={6}>{t("auctionHours", { hours: 6 })}</option>
                    <option value={12}>{t("auctionHours", { hours: 12 })}</option>
                    <option value={24}>{t("auctionHours", { hours: 24 })}</option>
                    <option value={48}>{t("auctionHours", { hours: 48 })}</option>
                  </select>
                </label>
              )}

              <button
                type="button"
                disabled={busy || !authenticated || (sellKind === "card" && sellCardId <= 0)}
                onClick={() => handleCreateListing(tab === "auctions")}
                className={`w-full py-2.5 text-xs ${tab === "auctions" ? "cw-btn-rose" : "cw-btn-gold"}`}
              >
                {tab === "auctions" ? t("btnStartAuction") : t("btnPostListing")}
              </button>
            </div>

            {/* Active Market Listings OR 24h Auctions */}
            <div className="grid w-full min-w-0 flex-1 grid-cols-1 content-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(tab === "auctions" ? auctionListings : fixedListings).length === 0 ? (
                <div className="cw-panel-card col-span-full p-8 text-center text-sm text-slate-300">
                  {tab === "auctions" ? t("auctionEmpty") : t("marketEmpty")}
                </div>
              ) : (
                (tab === "auctions" ? auctionListings : fixedListings).map((item) => {
                  const card = item.cardId ? CARD_BY_ID.get(item.cardId) : null;
                  const isMine = item.sellerId === myUserId;
                  const isAuction = item.listingType === "auction";
                  const minNextBid =
                    item.highestBidZeni > 0
                      ? Math.max(
                          item.highestBidZeni + 500,
                          Math.ceil((item.highestBidZeni * 1.1) / 100) * 100,
                        )
                      : item.priceZeni;
                  const remHours = item.auctionEndsAt
                    ? Math.max(
                        0,
                        Math.ceil(
                          (new Date(item.auctionEndsAt).getTime() - Date.now()) / 3_600_000,
                        ),
                      )
                    : 0;
                  return (
                    <div key={item.id} className="cw-panel-card flex flex-col justify-between p-3">
                      <div className="flex gap-3">
                        {card ? (
                          <CwCardVisual card={card} size="sm" onClick={() => setOwnersCard(card)} />
                        ) : (
                          <div className="flex h-[128px] w-[90px] shrink-0 items-center justify-center rounded-lg border-2 border-amber-400/70 bg-gradient-to-br from-amber-500/30 to-slate-950 p-2 text-center text-[10px] font-black uppercase text-amber-300">
                            {item.packId ? t(`packs.${item.packId}.name`) : t("kindPack")}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-black text-white">
                            {card
                              ? translateCardName(card.name, locale)
                              : item.packId
                                ? t(`packs.${item.packId}.name`)
                                : ""}
                          </div>
                          {card && (
                            <span
                              className="mt-1 inline-block rounded px-1.5 py-0.5 text-[9px] font-black text-slate-950"
                              style={{ backgroundColor: rarityMeta(card.rarity).color }}
                            >
                              {t(`rarity.${card.rarity}`)}
                            </span>
                          )}
                          {card &&
                            wishlistMap.has(card.id) &&
                            item.priceZeni <= (wishlistMap.get(card.id) ?? 0) && (
                              <span className="ml-1 mt-1 inline-block rounded bg-emerald-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
                                {t("wishlist.alertBadge")}
                              </span>
                            )}
                          <div className="mt-1 text-[11px] text-slate-400">
                            {t("sellerBy", { name: item.sellerName })}
                          </div>
                          {card && (
                            <button
                              type="button"
                              onClick={() => setOwnersCard(card)}
                              className="mt-1 rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-black text-sky-200 hover:bg-sky-500/35"
                            >
                              {t("marketOwnersBtn")}
                            </button>
                          )}
                          <div className="mt-1 text-xs font-bold text-sky-300">
                            {t("qtyBadge", { count: item.quantity })}
                          </div>
                          {isAuction ? (
                            <div className="mt-1.5 space-y-0.5">
                              <div className="text-sm font-black text-rose-300">
                                {t("zeniAmount", {
                                  amount: (item.highestBidZeni || item.priceZeni).toLocaleString(
                                    locale,
                                  ),
                                })}
                              </div>
                              <div className="text-[10px] font-bold text-slate-300">
                                {t("auctionMetaLine", {
                                  bids: item.bidCount,
                                  hours: remHours,
                                })}
                              </div>
                            </div>
                          ) : (
                            <div className="mt-2 text-base font-black text-amber-300">
                              {t("zeniAmount", { amount: item.priceZeni.toLocaleString(locale) })}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-3">
                        {isMine ? (
                          <button
                            type="button"
                            disabled={busy || (isAuction && item.bidCount > 0)}
                            onClick={() => handleMarketAction("cancel", item.id)}
                            className="cw-btn-rose w-full py-1.5 text-xs"
                          >
                            {t("btnCancelListing")}
                          </button>
                        ) : isAuction ? (
                          <div className="flex gap-1.5">
                            <input
                              type="number"
                              min={minNextBid}
                              step={500}
                              value={bidAmounts[item.id] ?? minNextBid}
                              onChange={(e) =>
                                setBidAmounts((prev) => ({
                                  ...prev,
                                  [item.id]: Number(e.target.value),
                                }))
                              }
                              className="w-24 rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-xs font-bold text-white"
                            />
                            <button
                              type="button"
                              disabled={busy || !authenticated}
                              onClick={() => handlePlaceBid(item.id, minNextBid)}
                              className="cw-btn-gold flex-1 py-1.5 text-xs"
                            >
                              {t("btnPlaceBid")}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || !authenticated}
                            onClick={() => handleMarketAction("buy", item.id)}
                            className="cw-btn-lime w-full py-1.5 text-xs"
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
        </div>
      ) : (
        <div className="flex flex-col items-start gap-4 xl:flex-row">
          {/* Propose P2P Trade with Visual Card Pickers */}
          <div className="cw-panel-accent w-full shrink-0 space-y-3 p-4 xl:w-[440px]">
            <h3 className="cw-comic-title text-xl text-sky-300">{t("tradeProposeTitle")}</h3>

            <div className="space-y-1 text-[11px] font-bold text-slate-300">
              <span>{t("tradePartnerLabel")}</span>
              <CwPlayerSearchPicker
                value={recipientId}
                onChange={(uid) => setRecipientId(uid)}
                initialMembers={members}
                excludeUserId={myUserId}
                placeholder={t("playerSearch.placeholder")}
                showCardCount
              />
            </div>

            {/* Visual Preview Summary of Offer vs Request */}
            {(selectedOfferCard || selectedReqCard) && (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-amber-400/40 bg-slate-950/90 p-2.5 text-center">
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] font-black uppercase text-emerald-300">
                    {t("tradeYouOffer")}
                  </span>
                  {selectedOfferCard ? (
                    <>
                      <CwCardVisual card={selectedOfferCard} size="xs" />
                      <span className="max-w-full truncate text-[10px] font-bold text-white">
                        {translateCardName(selectedOfferCard.name, locale)}
                      </span>
                    </>
                  ) : (
                    <span className="py-5 text-[10px] text-slate-500">{t("noneOption")}</span>
                  )}
                </div>
                <div className="flex flex-col items-center gap-1 border-l border-white/10 pl-2">
                  <span className="text-[10px] font-black uppercase text-amber-300">
                    {t("tradeYouRequest")}
                  </span>
                  {selectedReqCard ? (
                    <>
                      <CwCardVisual card={selectedReqCard} size="xs" />
                      <span className="max-w-full truncate text-[10px] font-bold text-white">
                        {translateCardName(selectedReqCard.name, locale)}
                      </span>
                    </>
                  ) : (
                    <span className="py-5 text-[10px] text-slate-500">{t("noneOption")}</span>
                  )}
                </div>
              </div>
            )}

            {/* What You Offer (Visual Owned Cards + Pack + Zeni) */}
            <div className="space-y-2 rounded-xl border border-emerald-400/30 bg-slate-950/80 p-3">
              <div className="text-xs font-black uppercase text-emerald-300">
                {t("tradeYouOffer")}
              </div>
              <VisualCardPicker
                cards={authenticated ? availableCardObjects : allCatalogSorted}
                selectedCardId={offerCardId}
                qtyById={authenticated ? availableCardQtyMap : undefined}
                searchPlaceholder={t("searchCardPlaceholder")}
                emptyLabel={t("marketNoSellableCards")}
                onSelect={(cid) => setOfferCardId(cid)}
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={offerPackId}
                  onChange={(e) => setOfferPackId(e.target.value)}
                  className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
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
                  step={500}
                  value={offerZeni}
                  onChange={(e) => setOfferZeni(Math.max(0, Number(e.target.value)))}
                  placeholder={t("zeniOfferPlaceholder")}
                  className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            {/* What You Request (Visual Full Catalog + Pack + Zeni) */}
            <div className="space-y-2 rounded-xl border border-amber-400/30 bg-slate-950/80 p-3">
              <div className="text-xs font-black uppercase text-amber-300">
                {t("tradeYouRequest")}
              </div>
              <VisualCardPicker
                cards={allCatalogSorted}
                selectedCardId={reqCardId}
                searchPlaceholder={t("searchCardPlaceholder")}
                emptyLabel={t("marketNoSellableCards")}
                onSelect={(cid) => setReqCardId(cid)}
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={reqPackId}
                  onChange={(e) => setReqPackId(e.target.value)}
                  className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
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
                  step={500}
                  value={reqZeni}
                  onChange={(e) => setReqZeni(Math.max(0, Number(e.target.value)))}
                  placeholder={t("zeniRequestPlaceholder")}
                  className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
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
              className="cw-btn-sky w-full py-2.5 text-xs"
            >
              {t("btnSendTrade")}
            </button>
          </div>

          {/* Active & Historical Trades List with Card Visuals */}
          <div className="w-full min-w-0 flex-1 space-y-3">
            {trades.length === 0 ? (
              <div className="cw-panel-card p-8 text-center text-sm text-slate-300">
                {t("tradesEmpty")}
              </div>
            ) : (
              trades.map((tr) => {
                const isIncoming = tr.recipientId === myUserId;
                return (
                  <div key={tr.id} className="cw-panel-card p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-black text-white">
                        {`${tr.proposerName} -> ${tr.recipientName}`}
                      </span>
                      <span className="cw-badge-gold px-2 py-0.5 text-[11px] uppercase">
                        {t(`tradeStatus.${tr.status}`)}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-2 rounded-xl bg-slate-950/75 p-2.5 text-xs">
                        <div className="font-black text-emerald-300">{t("tradeOfferedBox")}</div>
                        <div className="flex flex-wrap gap-2">
                          {tr.offered.cards.map((c) => {
                            const cardObj = CARD_BY_ID.get(c.cardId);
                            return cardObj ? (
                              <div key={`oc-${c.cardId}`} className="flex items-center gap-2">
                                <CwCardVisual
                                  card={cardObj}
                                  size="xs"
                                  badgeText={t("qtyBadge", { count: c.quantity })}
                                />
                                <span className="text-slate-100">
                                  {translateCardName(cardObj.name, locale)}
                                </span>
                              </div>
                            ) : null;
                          })}
                        </div>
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
                            {t("zeniAmount", { amount: tr.offered.zeni.toLocaleString(locale) })}
                          </div>
                        )}
                      </div>

                      <div className="space-y-2 rounded-xl bg-slate-950/75 p-2.5 text-xs">
                        <div className="font-black text-amber-300">{t("tradeRequestedBox")}</div>
                        <div className="flex flex-wrap gap-2">
                          {tr.requested.cards.map((c) => {
                            const cardObj = CARD_BY_ID.get(c.cardId);
                            return cardObj ? (
                              <div key={`rc-${c.cardId}`} className="flex items-center gap-2">
                                <CwCardVisual
                                  card={cardObj}
                                  size="xs"
                                  badgeText={t("qtyBadge", { count: c.quantity })}
                                />
                                <span className="text-slate-100">
                                  {translateCardName(cardObj.name, locale)}
                                </span>
                              </div>
                            ) : null;
                          })}
                        </div>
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
                            {t("zeniAmount", { amount: tr.requested.zeni.toLocaleString(locale) })}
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
                              className="cw-btn-lime px-4 py-1.5 text-xs"
                            >
                              {t("btnAcceptTrade")}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTradeAction(tr.id, "decline")}
                              className="cw-btn-rose px-4 py-1.5 text-xs"
                            >
                              {t("btnDeclineTrade")}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleTradeAction(tr.id, "cancel")}
                            className="cw-btn-ghost px-4 py-1.5 text-xs"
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
