// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import {
  analyzeDeckSynergy,
  autoBuildDeckFromCollection,
  CARD_BY_ID,
  CARD_LIST,
  CARD_SETS,
  CARD_SLEEVES,
  countPlayableMainCopies,
  MAIN_DECK_SIZE,
  MAX_COPIES_PER_CARD,
  MAX_SP_DECK_SIZE,
  rarityMeta,
  sleeveUrl,
  symbolIconUrl,
  validateDeck,
  type DeckArchetype,
} from "@/lib/card-warriors/catalog";
import { getCraftCost, getRecycleYield } from "@/lib/card-warriors/economy-extras";
import { localizeCardForDisplay, translateCardName } from "@/lib/card-warriors/translate-fr";
import type {
  CardCirculationSummary,
  CardPriceStats,
  CwCard,
  CwDeck,
  OwnedCardRecord,
} from "@/lib/card-warriors/types";
import { CwCardVisual } from "./CwCardVisual";
import { CwSymbolPill } from "./CwSymbolPill";

interface CwCollectionDeckViewProps {
  authenticated: boolean;
  kiShards: number;
  inventory: OwnedCardRecord[];
  decks: CwDeck[];
  circulation: Record<number, { ownerCount: number; totalCopies: number }>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
  onGoToShop?: () => void;
}

const POCKETS_PER_LEAF = 12;
const CARDS_PER_SPREAD = POCKETS_PER_LEAF * 2;
const SYM_KEYS: readonly ("Blue" | "Purple" | "Green" | "Yellow")[] = [
  "Blue",
  "Purple",
  "Green",
  "Yellow",
];

export function CwCollectionDeckView({
  authenticated,
  kiShards,
  inventory,
  decks,
  circulation,
  onRefresh,
  onNotify,
  onGoToShop,
}: CwCollectionDeckViewProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [subMode, setSubMode] = useState<"collection" | "deckbuilder" | "forge">("collection");
  const [viewLayout, setViewLayout] = useState<"binder" | "grid">("binder");
  const [turnDir, setTurnDir] = useState<"next" | "prev">("next");
  const [search, setSearch] = useState("");
  const [filterOwnedOnly, setFilterOwnedOnly] = useState(false);
  const [filterRarity, setFilterRarity] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterIcon, setFilterIcon] = useState<string>("all");
  const [filterSet, setFilterSet] = useState<string>("all");
  const [page, setPage] = useState(0);
  const [forgeBusy, setForgeBusy] = useState(false);

  // Owners + Price History Detail modal
  const [inspectCard, setInspectCard] = useState<CwCard | null>(null);
  const [ownersData, setOwnersData] = useState<CardCirculationSummary | null>(null);
  const [priceStats, setPriceStats] = useState<CardPriceStats | null>(null);
  const [loadingOwners, setLoadingOwners] = useState(false);

  // Deck builder state
  const activeInitial = decks.find((d) => d.isActive) ?? decks[0];
  const [editingDeckId, setEditingDeckId] = useState<string | undefined>(activeInitial?.id);
  const [deckName, setDeckName] = useState<string>(activeInitial?.name ?? "");
  const [mainCards, setMainCards] = useState<number[]>(activeInitial?.mainCards ?? []);
  const [spCards, setSpCards] = useState<number[]>(activeInitial?.spCards ?? []);
  const [sleeve, setSleeve] = useState<string>(activeInitial?.sleeve ?? "0000");
  const [savingDeck, setSavingDeck] = useState(false);

  const ownedMap = useMemo(() => {
    const m = new Map<number, OwnedCardRecord>();
    for (const r of inventory) m.set(r.cardId, r);
    return m;
  }, [inventory]);

  const ownedQtyMap = useMemo(() => {
    const m = new Map<number, number>();
    for (const r of inventory) m.set(r.cardId, r.quantity);
    return m;
  }, [inventory]);

  const playableMainCopies = useMemo(
    () => countPlayableMainCopies(ownedQtyMap),
    [ownedQtyMap],
  );
  const meetsMinCards = !authenticated || playableMainCopies >= MAIN_DECK_SIZE;

  const surplusSummary = useMemo(() => {
    let cards = 0;
    let shards = 0;
    for (const r of inventory) {
      const avail = Math.max(0, r.quantity - r.lockedQuantity);
      if (avail > 3) {
        const extra = avail - 3;
        const c = CARD_BY_ID.get(r.cardId);
        if (c) {
          cards += extra;
          shards += getRecycleYield(c.rarity) * extra;
        }
      }
    }
    return { cards, shards };
  }, [inventory]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CARD_LIST.filter((c) => {
      if (subMode === "forge" && c.type === "Support") return false;
      if (filterOwnedOnly && (ownedQtyMap.get(c.id) ?? 0) <= 0) return false;
      if (filterRarity !== "all" && String(c.rarity) !== filterRarity) return false;
      if (filterType !== "all" && c.type !== filterType) return false;
      if (filterIcon !== "all" && (c.icon || "None") !== filterIcon) return false;
      if (filterSet !== "all" && c.set !== filterSet) return false;
      if (q) {
        const frName = translateCardName(c.name, locale);
        const hay =
          `${c.name} ${frName} ${c.subName} ${c.groups.join(" ")} ${c.effects.map((e) => e.description).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    search,
    filterOwnedOnly,
    filterRarity,
    filterType,
    filterIcon,
    filterSet,
    ownedQtyMap,
    locale,
    subMode,
  ]);

  const pageSize = subMode === "forge" ? 24 : viewLayout === "binder" ? CARDS_PER_SPREAD : 36;
  const totalPages = Math.max(1, Math.ceil(filteredCards.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pagedCards = filteredCards.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const leftLeafCards = pagedCards.slice(0, POCKETS_PER_LEAF);
  const rightLeafCards = pagedCards.slice(POCKETS_PER_LEAF, CARDS_PER_SPREAD);

  const validation = useMemo(
    () => validateDeck(mainCards, spCards, authenticated ? ownedQtyMap : undefined),
    [mainCards, spCards, authenticated, ownedQtyMap],
  );
  const synergy = useMemo(() => analyzeDeckSynergy(mainCards, spCards), [mainCards, spCards]);

  const goPage = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(totalPages - 1, nextIdx));
    cwAudio.playClick();
    setTurnDir(clamped >= safePage ? "next" : "prev");
    setPage(clamped);
  };

  const openOwnersInspector = async (card: CwCard) => {
    setInspectCard(card);
    setOwnersData(null);
    setPriceStats(null);
    setLoadingOwners(true);
    try {
      const res = await fetch(`/api/card-warriors/owners/${card.id}`, { cache: "no-store" });
      const data = (await res.json()) as {
        ok: boolean;
        priceStats?: CardPriceStats;
      } & CardCirculationSummary;
      if (data.ok) {
        setOwnersData(data);
        if (data.priceStats) setPriceStats(data.priceStats);
      }
    } catch {
      // keep fallback
    } finally {
      setLoadingOwners(false);
    }
  };

  const loadDeckIntoEditor = (deck: CwDeck) => {
    cwAudio.playClick();
    setEditingDeckId(deck.id);
    setDeckName(deck.name);
    setMainCards([...deck.mainCards]);
    setSpCards([...deck.spCards]);
    setSleeve(deck.sleeve || "0000");
    setSubMode("deckbuilder");
  };

  const startNewDeck = () => {
    cwAudio.playClick();
    setEditingDeckId(undefined);
    setDeckName(t("newDeckDefaultName"));
    setMainCards([]);
    setSpCards([]);
    setSleeve("0000");
    setSubMode("deckbuilder");
  };

  const handleAutoBuildDeck = (archetype: DeckArchetype = "balanced") => {
    if (!meetsMinCards) {
      onNotify(
        t("deckMinCardsToast", { have: playableMainCopies, needed: MAIN_DECK_SIZE }),
        true,
      );
      return;
    }
    const pool = authenticated
      ? ownedQtyMap
      : new Map<number, number>(CARD_LIST.map((c) => [c.id, 3]));
    const built = autoBuildDeckFromCollection(pool, archetype);
    if (!built.ok) {
      onNotify(
        t("deckMinCardsToast", { have: built.ownedMainCount, needed: built.required }),
        true,
      );
      return;
    }
    cwAudio.playSpSummon();
    setMainCards(built.mainCards);
    setSpCards(built.spCards);
    if (!deckName.trim()) {
      setDeckName(t("autoDeckDefaultName"));
    }
    setSubMode("deckbuilder");
    onNotify(t("autoDeckSuccess"));
  };

  const countInDeck = (cardId: number): number =>
    mainCards.filter((id) => id === cardId).length + spCards.filter((id) => id === cardId).length;

  const addCardToDeck = (card: CwCard) => {
    const owned = ownedQtyMap.get(card.id) ?? 0;
    const current = countInDeck(card.id);
    if (authenticated && current >= owned) {
      onNotify(t("errNotEnoughCopies"), true);
      return;
    }
    if (current >= MAX_COPIES_PER_CARD) {
      onNotify(t("errMaxCopies"), true);
      return;
    }
    if (card.type === "Special") {
      if (spCards.length >= MAX_SP_DECK_SIZE) {
        onNotify(t("errSpDeckFull"), true);
        return;
      }
      cwAudio.playCard();
      setSpCards((prev) => [...prev, card.id]);
    } else if (card.type === "Character" || card.type === "Event") {
      if (mainCards.length >= MAIN_DECK_SIZE) {
        onNotify(t("errMainDeckFull"), true);
        return;
      }
      cwAudio.playCard();
      setMainCards((prev) => [...prev, card.id]);
    }
  };

  const removeCardFromDeck = (cardId: number, isSp: boolean) => {
    cwAudio.playClick();
    if (isSp) {
      setSpCards((prev) => {
        const idx = prev.lastIndexOf(cardId);
        if (idx === -1) return prev;
        const copy = [...prev];
        copy.splice(idx, 1);
        return copy;
      });
    } else {
      setMainCards((prev) => {
        const idx = prev.lastIndexOf(cardId);
        if (idx === -1) return prev;
        const copy = [...prev];
        copy.splice(idx, 1);
        return copy;
      });
    }
  };

  const handleSaveDeck = async (setActive: boolean) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    if (!meetsMinCards) {
      onNotify(
        t("deckMinCardsToast", { have: playableMainCopies, needed: MAIN_DECK_SIZE }),
        true,
      );
      return;
    }
    setSavingDeck(true);
    try {
      const res = await fetch("/api/card-warriors/decks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          deckId: editingDeckId,
          name: deckName || t("newDeckDefaultName"),
          mainCards,
          spCards,
          sleeve,
          setActive,
        }),
      });
      const data = (await res.json()) as { ok: boolean; deck?: CwDeck; error?: string };
      if (!data.ok) {
        onNotify(t("errDeckSaveFailed"), true);
        return;
      }
      cwAudio.playHealBuff();
      if (data.deck) setEditingDeckId(data.deck.id);
      onNotify(t("deckSavedSuccess"));
      await onRefresh();
    } finally {
      setSavingDeck(false);
    }
  };

  const handleDeleteDeck = async (id: string) => {
    const res = await fetch(`/api/card-warriors/decks?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      cwAudio.playClick();
      onNotify(t("deckDeletedSuccess"));
      await onRefresh();
    }
  };

  const handleForgeAction = async (
    action: "recycle" | "recycle_surplus" | "craft",
    cardId?: number,
  ) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    setForgeBusy(true);
    try {
      const res = await fetch("/api/card-warriors/forge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, cardId, quantity: 1 }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        shardsEarned?: number;
        shardsSpent?: number;
        error?: string;
      };
      if (!data.ok) {
        onNotify(
          data.error === "insufficient_shards"
            ? t("forgeErrNoShards")
            : data.error === "no_surplus_cards"
              ? t("forgeErrNoSurplus")
              : t("forgeErrGeneric"),
          true,
        );
        return;
      }
      if (action === "craft") {
        cwAudio.playLegendaryPull();
        onNotify(t("forgeCraftSuccess", { spent: (data.shardsSpent ?? 0).toLocaleString(locale) }));
      } else {
        cwAudio.playBankRelease();
        onNotify(
          t("forgeRecycleSuccess", { earned: (data.shardsEarned ?? 0).toLocaleString(locale) }),
        );
      }
      await onRefresh();
    } finally {
      setForgeBusy(false);
    }
  };

  const groupedMain = useMemo(() => {
    const m = new Map<number, number>();
    for (const id of mainCards) m.set(id, (m.get(id) ?? 0) + 1);
    return [...m.entries()].toSorted((a, b) => {
      const ca = CARD_BY_ID.get(a[0]);
      const cb = CARD_BY_ID.get(b[0]);
      return (ca?.cost ?? 0) - (cb?.cost ?? 0) || a[0] - b[0];
    });
  }, [mainCards]);

  const inspectedLocalized = useMemo(
    () => (inspectCard ? localizeCardForDisplay(inspectCard, locale) : null),
    [inspectCard, locale],
  );

  const renderPocketCard = (card: CwCard) => {
    const owned = ownedMap.get(card.id);
    const qty = owned?.quantity ?? 0;
    const circ = circulation[card.id];
    const inDeck = countInDeck(card.id);

    return (
      <div key={card.id} className="cw-binder-pocket flex flex-col">
        <div className="relative w-full">
          <CwCardVisual
            card={card}
            size="sm"
            dimmed={authenticated && qty === 0}
            badgeText={qty > 0 ? t("qtyBadge", { count: qty }) : null}
            subBadgeText={
              circ ? t("ownersShort", { count: circ.ownerCount }) : t("ownersShort", { count: 0 })
            }
            onClick={() =>
              subMode === "deckbuilder" ? addCardToDeck(card) : openOwnersInspector(card)
            }
          />
          {subMode === "deckbuilder" && inDeck > 0 && (
            <span className="absolute right-1 top-1 z-20 rounded-full border border-slate-950 bg-lime-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950 shadow">
              {inDeck}
            </span>
          )}
        </div>
        <div className="mt-1 flex items-center gap-1">
          <button
            type="button"
            onClick={() => openOwnersInspector(card)}
            className="min-w-0 flex-1 truncate rounded bg-white/10 px-1 py-0.5 text-left text-[9px] font-bold text-slate-100 hover:bg-white/20"
            title={translateCardName(card.name, locale)}
          >
            {translateCardName(card.name, locale)}
          </button>
          {subMode === "deckbuilder" && (
            <button
              type="button"
              onClick={() => addCardToDeck(card)}
              className="shrink-0 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950 hover:bg-amber-300"
            >
              {"+"}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-2.5">
      {/* Top Mode & Layout Controls */}
      <div className="cw-panel-card flex flex-wrap items-center justify-between gap-2 p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              cwAudio.playClick();
              setSubMode("collection");
            }}
            className={`px-3.5 py-1.5 text-xs ${
              subMode === "collection" ? "cw-btn-gold" : "cw-btn-ghost"
            }`}
          >
            {t("tabCollectionCatalog", { total: CARD_LIST.length })}
          </button>
          <button
            type="button"
            onClick={() => {
              cwAudio.playClick();
              setSubMode("deckbuilder");
            }}
            className={`px-3.5 py-1.5 text-xs ${
              subMode === "deckbuilder" ? "cw-btn-lime" : "cw-btn-ghost"
            }`}
          >
            {t("tabDeckBuilder")}
          </button>
          <button
            type="button"
            onClick={() => {
              cwAudio.playClick();
              setSubMode("forge");
              setPage(0);
            }}
            className={`px-3.5 py-1.5 text-xs ${
              subMode === "forge" ? "cw-btn-sky" : "cw-btn-ghost"
            }`}
          >
            {t("tabCapsuleForge", { shards: kiShards.toLocaleString(locale) })}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subMode !== "forge" && (
            <div className="flex rounded-lg border border-white/15 bg-slate-950/90 p-0.5">
              <button
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setViewLayout("binder");
                  setPage(0);
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-black uppercase ${
                  viewLayout === "binder" ? "bg-amber-400 text-slate-950" : "text-slate-300"
                }`}
              >
                {t("viewBinderBook")}
              </button>
              <button
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setViewLayout("grid");
                  setPage(0);
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-black uppercase ${
                  viewLayout === "grid" ? "bg-amber-400 text-slate-950" : "text-slate-300"
                }`}
              >
                {t("viewGridCompact")}
              </button>
            </div>
          )}
          <span className="cw-badge-gold px-2.5 py-1 text-[11px]">
            {t("collectionProgress", { owned: inventory.length, total: CARD_LIST.length })}
          </span>
        </div>
      </div>

      {/* Minimum 25 Cards Warning Banner */}
      {authenticated && !meetsMinCards && subMode !== "forge" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-amber-400/75 bg-amber-950/45 px-4 py-2.5">
          <div>
            <div className="text-xs font-black uppercase text-amber-300">
              {t("deckMinCardsTitle")}
            </div>
            <p className="text-xs text-amber-100/90">
              {t("deckMinCardsDesc", { have: playableMainCopies, needed: MAIN_DECK_SIZE })}
            </p>
          </div>
          {onGoToShop && (
            <button
              type="button"
              onClick={onGoToShop}
              className="cw-btn-gold px-3.5 py-1.5 text-xs"
            >
              {t("btnOpenBoostersCta")}
            </button>
          )}
        </div>
      )}

      {/* Compact Filters Bar */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-slate-950/75 p-2 sm:grid-cols-3 lg:grid-cols-6">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          placeholder={t("searchCardPlaceholder")}
          className="col-span-2 rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-400 sm:col-span-1"
        />
        <select
          value={filterRarity}
          onChange={(e) => {
            setFilterRarity(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
        >
          <option value="all">{t("filterAllRarities")}</option>
          <option value="1">{t("rarity.1")}</option>
          <option value="2">{t("rarity.2")}</option>
          <option value="3">{t("rarity.3")}</option>
          <option value="4">{t("rarity.4")}</option>
        </select>
        <select
          value={filterType}
          onChange={(e) => {
            setFilterType(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
        >
          <option value="all">{t("filterAllTypes")}</option>
          <option value="Character">{t("cardType.Character")}</option>
          <option value="Event">{t("cardType.Event")}</option>
          <option value="Special">{t("cardType.Special")}</option>
        </select>
        <select
          value={filterIcon}
          onChange={(e) => {
            setFilterIcon(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
        >
          <option value="all">{t("filterAllSymbols")}</option>
          <option value="Blue">{t("symbol.Blue")}</option>
          <option value="Purple">{t("symbol.Purple")}</option>
          <option value="Green">{t("symbol.Green")}</option>
          <option value="Yellow">{t("symbol.Yellow")}</option>
        </select>
        <select
          value={filterSet}
          onChange={(e) => {
            setFilterSet(e.target.value);
            setPage(0);
          }}
          className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
        >
          <option value="all">{t("filterAllSets")}</option>
          {CARD_SETS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setFilterOwnedOnly((v) => !v);
            setPage(0);
          }}
          className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${
            filterOwnedOnly
              ? "border-amber-400 bg-amber-400/20 text-amber-300"
              : "border-white/15 bg-slate-900 text-slate-300"
          }`}
        >
          {t("filterOwnedOnly")}
        </button>
      </div>

      {/* CAPSULE CORP KI-SHARD FORGE VIEW (Demanding Recycling & Target Crafting Economy) */}
      {subMode === "forge" ? (
        <div className="space-y-3">
          <div className="cw-panel-accent flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="space-y-1">
              <h3 className="cw-comic-title text-2xl text-sky-300">{t("forgeTitle")}</h3>
              <p className="text-xs text-slate-300">{t("forgeSubtitle")}</p>
              <div className="flex flex-wrap gap-2 pt-1 text-[10px] font-bold text-amber-200">
                <span className="rounded bg-slate-950/90 px-2 py-0.5">
                  {t("forgeRateLine", {
                    rarity: t("rarity.1"),
                    recycle: getRecycleYield(1),
                    craft: getCraftCost(1),
                  })}
                </span>
                <span className="rounded bg-slate-950/90 px-2 py-0.5">
                  {t("forgeRateLine", {
                    rarity: t("rarity.2"),
                    recycle: getRecycleYield(2),
                    craft: getCraftCost(2),
                  })}
                </span>
                <span className="rounded bg-slate-950/90 px-2 py-0.5">
                  {t("forgeRateLine", {
                    rarity: t("rarity.3"),
                    recycle: getRecycleYield(3),
                    craft: getCraftCost(3).toLocaleString(locale),
                  })}
                </span>
                <span className="rounded bg-slate-950/90 px-2 py-0.5">
                  {t("forgeRateLine", {
                    rarity: t("rarity.4"),
                    recycle: getRecycleYield(4),
                    craft: getCraftCost(4).toLocaleString(locale),
                  })}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl border border-sky-400/50 bg-slate-950 px-4 py-2 text-right">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  {t("forgeBalanceLabel")}
                </div>
                <div className="text-xl font-black text-sky-300">
                  {t("kiShardsAmount", { amount: kiShards.toLocaleString(locale) })}
                </div>
              </div>
              <button
                type="button"
                disabled={forgeBusy || !authenticated || surplusSummary.cards <= 0}
                onClick={() => handleForgeAction("recycle_surplus")}
                className="cw-btn-lime px-4 py-2.5 text-xs"
              >
                {t("forgeBtnRecycleSurplus", {
                  count: surplusSummary.cards,
                  shards: surplusSummary.shards.toLocaleString(locale),
                })}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {pagedCards.map((card) => {
              const rec = ownedMap.get(card.id);
              const avail = rec ? Math.max(0, rec.quantity - rec.lockedQuantity) : 0;
              const yieldAmt = getRecycleYield(card.rarity);
              const craftCost = getCraftCost(card.rarity);
              const canCraft = authenticated && kiShards >= craftCost;
              const pct = Math.min(100, Math.round((kiShards / craftCost) * 100));

              return (
                <div
                  key={`forge-${card.id}`}
                  className="cw-panel-card flex flex-col justify-between p-2.5"
                >
                  <div className="flex flex-col items-center">
                    <CwCardVisual
                      card={card}
                      size="sm"
                      dimmed={authenticated && avail === 0}
                      badgeText={avail > 0 ? t("qtyBadge", { count: avail }) : null}
                      onClick={() => openOwnersInspector(card)}
                    />
                    <div className="mt-1.5 w-full truncate text-center text-[11px] font-bold text-white">
                      {translateCardName(card.name, locale)}
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-950">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-2 space-y-1">
                    <button
                      type="button"
                      disabled={forgeBusy || !canCraft}
                      onClick={() => handleForgeAction("craft", card.id)}
                      className="cw-btn-gold w-full py-1 text-[10px]"
                    >
                      {t("forgeBtnCraft", { cost: craftCost.toLocaleString(locale) })}
                    </button>
                    <button
                      type="button"
                      disabled={forgeBusy || !authenticated || avail <= 0}
                      onClick={() => handleForgeAction("recycle", card.id)}
                      className="cw-btn-ghost w-full py-1 text-[10px]"
                    >
                      {t("forgeBtnRecycleOne", { yield: yieldAmt })}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              disabled={safePage <= 0}
              onClick={() => goPage(safePage - 1)}
              className="cw-btn-ghost px-3 py-1.5 text-xs"
            >
              {t("prevPage")}
            </button>
            <span className="text-xs font-bold text-slate-300">
              {`${safePage + 1} / ${totalPages}`}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => goPage(safePage + 1)}
              className="cw-btn-gold px-3 py-1.5 text-xs"
            >
              {t("nextPage")}
            </button>
          </div>
        </div>
      ) : (
        /* COLLECTION BINDER OR SPLIT DECK COMPOSITION STUDIO */
        <div
          className={
            subMode === "deckbuilder"
              ? "grid grid-cols-1 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_320px]"
              : ""
          }
        >
          {/* Left: 24-Pocket Open Collector Book Binder OR Compact Grid */}
          {viewLayout === "binder" ? (
            <div className="cw-binder-cover p-2.5 sm:p-3.5">
              {/* Binder Header Strip */}
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/20 pb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFilterSet("all");
                      setPage(0);
                    }}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-black uppercase ${
                      filterSet === "all"
                        ? "bg-amber-400 text-slate-950"
                        : "bg-white/10 text-slate-300 hover:bg-white/20"
                    }`}
                  >
                    {t("filterAllSets")}
                  </button>
                  {CARD_SETS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setFilterSet(s);
                        setPage(0);
                      }}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-black uppercase ${
                        filterSet === s
                          ? "bg-amber-400 text-slate-950"
                          : "bg-white/10 text-slate-300 hover:bg-white/20"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>

                <div className="text-xs font-black text-amber-300">
                  {t("binderSpreadIndicator", {
                    left: safePage * 2 + 1,
                    right: safePage * 2 + 2,
                    total: totalPages * 2,
                  })}
                </div>
              </div>

              {/* Double-Page Open Spread (24 Full-Bleed Pockets) */}
              <div
                key={`spread-${safePage}`}
                className={`grid grid-cols-1 overflow-hidden rounded-2xl border border-amber-400/25 lg:grid-cols-[1fr_24px_1fr] ${
                  turnDir === "next" ? "cw-binder-spread-next" : "cw-binder-spread-prev"
                }`}
              >
                <div className="cw-binder-leaf-left p-2 sm:p-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-amber-200/70">
                    <span>{t("binderBookTitle")}</span>
                    <span>{safePage * 2 + 1}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                    {Array.from({ length: POCKETS_PER_LEAF }).map((_, idx) => {
                      const card = leftLeafCards[idx];
                      if (!card) {
                        return (
                          <div
                            key={`empty-l-${idx}`}
                            className="cw-binder-pocket flex aspect-[5/7] items-center justify-center opacity-25"
                          />
                        );
                      }
                      return renderPocketCard(card);
                    })}
                  </div>
                </div>

                <div className="cw-binder-spine hidden flex-col items-center justify-around py-8 lg:flex">
                  <div className="cw-binder-ring" />
                  <div className="cw-binder-ring" />
                  <div className="cw-binder-ring" />
                  <div className="cw-binder-ring" />
                </div>

                <div className="cw-binder-leaf-right border-t border-amber-400/20 p-2 sm:p-2.5 lg:border-t-0">
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-amber-200/70">
                    <span>{t("binderChapterCount", { count: filteredCards.length })}</span>
                    <span>{safePage * 2 + 2}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                    {Array.from({ length: POCKETS_PER_LEAF }).map((_, idx) => {
                      const card = rightLeafCards[idx];
                      if (!card) {
                        return (
                          <div
                            key={`empty-r-${idx}`}
                            className="cw-binder-pocket flex aspect-[5/7] items-center justify-center opacity-25"
                          />
                        );
                      }
                      return renderPocketCard(card);
                    })}
                  </div>
                </div>
              </div>

              {/* Binder Page-Turn Footer */}
              <div className="mt-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={safePage <= 0}
                  onClick={() => goPage(safePage - 1)}
                  className="cw-btn-ghost px-4 py-1.5 text-xs"
                >
                  {t("prevPage")}
                </button>
                <span className="text-xs font-black text-amber-200">
                  {`${safePage + 1} / ${totalPages}`}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => goPage(safePage + 1)}
                  className="cw-btn-gold px-4 py-1.5 text-xs"
                >
                  {t("nextPage")}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                {pagedCards.map((card) => renderPocketCard(card))}
              </div>
              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={safePage <= 0}
                  onClick={() => goPage(safePage - 1)}
                  className="cw-btn-ghost px-3 py-1.5 text-xs"
                >
                  {t("prevPage")}
                </button>
                <span className="text-xs font-bold text-slate-300">
                  {`${safePage + 1} / ${totalPages}`}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => goPage(safePage + 1)}
                  className="cw-btn-gold px-3 py-1.5 text-xs"
                >
                  {t("nextPage")}
                </button>
              </div>
            </div>
          )}

          {/* Right Docked Studio de Composition de Deck (Synergy Analytics + 4 Auto Presets + Visual Deck List) */}
          {subMode === "deckbuilder" && (
            <aside className="cw-panel-accent space-y-2.5 p-3">
              <div className="flex items-center justify-between gap-1.5">
                <h3 className="cw-comic-title text-lg text-amber-300">{t("deckPanelTitle")}</h3>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={startNewDeck}
                    className="cw-btn-ghost px-2 py-1 text-[10px]"
                  >
                    {t("btnNewDeck")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      cwAudio.playClick();
                      setMainCards([]);
                      setSpCards([]);
                    }}
                    className="cw-btn-rose px-2 py-1 text-[10px]"
                  >
                    {t("btnClearDeck")}
                  </button>
                </div>
              </div>

              {/* Saved Decks Pills */}
              {decks.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {decks.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => loadDeckIntoEditor(d)}
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                        editingDeckId === d.id
                          ? "border-amber-400 bg-amber-400/25 text-amber-200"
                          : "border-white/15 bg-slate-950 text-slate-300"
                      }`}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
              )}

              {/* Deck Name + 4 Archetype Auto-Builders */}
              <input
                type="text"
                value={deckName}
                onChange={(e) => setDeckName(e.target.value)}
                placeholder={t("deckNamePlaceholder")}
                className="w-full rounded-lg border border-white/20 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white"
              />

              <div className="space-y-1">
                <div className="text-[10px] font-black uppercase text-sky-300">
                  {t("deckAutoPresetsTitle")}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {(["balanced", "aggro", "guard", "sp_synergy"] as const).map((arch) => (
                    <button
                      key={arch}
                      type="button"
                      onClick={() => handleAutoBuildDeck(arch)}
                      className="cw-btn-sky py-1 text-[10px]"
                    >
                      {t(`deckArchetype.${arch}`)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Deck Synergy Analytics (Symbols, Keywords, Average Cost & SP Readiness) */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/90 p-2.5">
                <div className="flex items-center justify-between text-[10px] font-black">
                  <span className={validation.valid ? "text-emerald-400" : "text-amber-300"}>
                    {`${mainCards.length}/${MAIN_DECK_SIZE} | ${spCards.length}/${MAX_SP_DECK_SIZE}`}
                  </span>
                  <span className="text-sky-300">
                    {t("deckAvgCost", { cost: synergy.avgCost })}
                  </span>
                </div>

                {/* Symbol Breakdown */}
                <div className="grid grid-cols-4 gap-1">
                  {SYM_KEYS.map((sk) => {
                    const iconSrc = symbolIconUrl(sk);
                    return (
                      <div
                        key={sk}
                        className="flex items-center justify-center gap-1 rounded bg-white/5 py-0.5 text-[10px] font-black text-white"
                      >
                        {iconSrc && <img src={iconSrc} alt="" className="h-3.5 w-3.5 rounded" />}
                        <span>{synergy.symbols[sk]}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Mini Energy Curve */}
                <div className="grid h-10 grid-cols-8 items-end gap-1">
                  {validation.energyCurve.map((count, cost) => (
                    <div key={cost} className="flex flex-col items-center">
                      <div
                        className="w-full rounded-t bg-gradient-to-t from-amber-500 to-yellow-300"
                        style={{
                          height: `${Math.min(26, Math.max(count > 0 ? 4 : 1, count * 4))}px`,
                        }}
                      />
                      <span className="text-[8px] font-bold text-slate-400">
                        {cost === 7 ? "7+" : String(cost)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Keyword & SP Synergy Counters */}
                <div className="flex flex-wrap gap-1 text-[9px] font-bold text-slate-300">
                  <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-200">
                    {`${t("kwShort.guard")} ${synergy.guards}`}
                  </span>
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-200">
                    {`${t("kwShort.swift")} ${synergy.swifts}`}
                  </span>
                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-200">
                    {`${t("kwShort.pierce")} ${synergy.piercers}`}
                  </span>
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-200">
                    {t("deckSpReadyCount", { ready: synergy.spReadyCount, total: spCards.length })}
                  </span>
                </div>
              </div>

              {/* Sleeve Strip */}
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {CARD_SLEEVES.slice(0, 8).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSleeve(s)}
                    className={`h-8 w-6 shrink-0 overflow-hidden rounded border-2 ${
                      sleeve === s ? "scale-105 border-amber-400" : "border-white/15 opacity-70"
                    }`}
                  >
                    <img src={sleeveUrl(s)} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>

              {/* SP Cards Compact List */}
              {spCards.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-black text-amber-300">
                    {t("spDeckHeading", { count: spCards.length, max: MAX_SP_DECK_SIZE })}
                  </div>
                  {spCards.map((cid, i) => {
                    const c = CARD_BY_ID.get(cid);
                    if (!c) return null;
                    return (
                      <div
                        key={`sp-row-${cid}-${i}`}
                        className="flex items-center justify-between gap-1.5 rounded bg-amber-950/40 px-2 py-1 text-[11px]"
                      >
                        <span className="font-black text-amber-300">{c.cost}</span>
                        <span className="min-w-0 flex-1 truncate text-amber-100">
                          {translateCardName(c.name, locale)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCardFromDeck(cid, true)}
                          className="rounded bg-rose-500/30 px-1.5 font-black text-rose-200"
                        >
                          {"-"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Main Deck Compact Scrollable List */}
              <div className="space-y-1">
                <div className="text-[10px] font-black text-sky-300">
                  {t("mainDeckHeading", { count: mainCards.length, max: MAIN_DECK_SIZE })}
                </div>
                <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                  {groupedMain.map(([cid, count]) => {
                    const c = CARD_BY_ID.get(cid);
                    if (!c) return null;
                    return (
                      <div
                        key={`main-row-${cid}`}
                        className="flex items-center justify-between gap-1.5 rounded bg-slate-950/85 px-2 py-1 text-[11px]"
                      >
                        <span className="font-black text-amber-300">{c.cost}</span>
                        <span className="min-w-0 flex-1 truncate text-slate-100">
                          {translateCardName(c.name, locale)}
                        </span>
                        <span className="font-black text-lime-300">{`(${count})`}</span>
                        <button
                          type="button"
                          onClick={() => addCardToDeck(c)}
                          className="rounded bg-emerald-500/25 px-1 font-black text-emerald-300"
                        >
                          {"+"}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCardFromDeck(cid, false)}
                          className="rounded bg-rose-500/25 px-1 font-black text-rose-300"
                        >
                          {"-"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-1.5 pt-1">
                <button
                  type="button"
                  disabled={savingDeck || !validation.valid || !meetsMinCards}
                  onClick={() => handleSaveDeck(true)}
                  className="cw-btn-gold flex-1 py-2 text-xs"
                >
                  {t("btnSaveActiveDeck")}
                </button>
                {editingDeckId && decks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteDeck(editingDeckId)}
                    className="cw-btn-rose px-2.5 py-2 text-xs"
                  >
                    {t("btnDeleteDeck")}
                  </button>
                )}
              </div>
            </aside>
          )}
        </div>
      )}

      {/* Card Detail, Colored Symbol Pills, Sale Price History & Exact Owners Modal */}
      {inspectCard && inspectedLocalized && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          onClick={() => setInspectCard(null)}
        >
          <div
            className="cw-inspector-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col gap-4 sm:flex-row">
              <div className="flex shrink-0 flex-col items-center">
                <CwCardVisual card={inspectCard} size="lg" highRes />
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="cw-comic-title text-2xl text-amber-300">
                      {inspectedLocalized.name}
                    </h3>
                    {inspectCard.subName && (
                      <p className="text-xs font-bold text-slate-300">{inspectCard.subName}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectCard(null)}
                    className="cw-btn-ghost px-2.5 py-1 text-xs"
                  >
                    {t("close")}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                  <span
                    className="rounded px-2 py-0.5 text-slate-950"
                    style={{ backgroundColor: rarityMeta(inspectCard.rarity).color }}
                  >
                    {t(`rarity.${inspectCard.rarity}`)}
                  </span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-white">
                    {t(`cardType.${inspectCard.type}`)}
                  </span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-amber-300">
                    {`${t("costShort")} ${inspectCard.cost}`}
                  </span>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-sky-300">
                    {`${t("setShort")} ${inspectCard.set}`}
                  </span>
                  {inspectedLocalized.abilities.map((ab) => (
                    <span key={ab} className="rounded bg-amber-400/20 px-2 py-0.5 text-amber-300">
                      {ab}
                    </span>
                  ))}
                </div>

                {inspectedLocalized.spSummonPills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200">
                    <span>{t("spSummonGuideLabel")}</span>
                    {inspectedLocalized.spSummonPills.map((pill, pIdx) => (
                      <CwSymbolPill key={`modal-sp-${pIdx}`} pill={pill} size="md" />
                    ))}
                    <span className="text-amber-300">
                      {t("spSummonCostHint", { cost: inspectCard.cost })}
                    </span>
                  </div>
                )}

                <div className="space-y-1.5 text-xs">
                  {inspectedLocalized.effects.length > 0 ? (
                    inspectedLocalized.effects.map((e, i) => (
                      <div key={i} className="space-y-1 rounded-lg bg-white/5 p-2.5 text-slate-200">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {e.trigger && (
                            <span className="rounded bg-orange-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                              {e.trigger}
                            </span>
                          )}
                          {e.symbolPills.map((pill, pIdx) => (
                            <CwSymbolPill key={`modal-eff-${i}-${pIdx}`} pill={pill} size="sm" />
                          ))}
                          {e.requirements && (
                            <span className="rounded bg-sky-500/30 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                              {e.requirements}
                            </span>
                          )}
                        </div>
                        <p className="leading-snug text-slate-100">{e.description}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-400">{t("noSpecialEffect")}</p>
                  )}
                </div>

                {/* Market Sale Price History Box */}
                <div className="rounded-xl border border-sky-400/35 bg-slate-950/90 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black uppercase text-sky-300">
                      {t("priceHistoryTitle")}
                    </span>
                    <span className="font-bold text-amber-300">
                      {priceStats && priceStats.salesCount > 0
                        ? t("priceHistoryAvg", {
                            avg: priceStats.avgPrice.toLocaleString(locale),
                            count: priceStats.salesCount,
                          })
                        : t("priceHistoryNone")}
                    </span>
                  </div>
                </div>

                {/* Exact Owners & Circulation Section */}
                <div className="rounded-xl border border-amber-400/35 bg-slate-950/90 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase text-amber-300">
                      {t("ownersSectionTitle")}
                    </span>
                    <span className="text-xs font-bold text-sky-300">
                      {t("ownersSummaryLine", {
                        owners:
                          ownersData?.ownerCount ?? circulation[inspectCard.id]?.ownerCount ?? 0,
                        copies:
                          ownersData?.totalCopies ?? circulation[inspectCard.id]?.totalCopies ?? 0,
                      })}
                    </span>
                  </div>

                  {loadingOwners ? (
                    <p className="mt-2 text-xs text-slate-400">{t("loading")}</p>
                  ) : ownersData && ownersData.owners.length > 0 ? (
                    <div className="mt-2 grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                      {ownersData.owners.map((owner) => (
                        <div
                          key={owner.userId}
                          className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800 text-[10px] font-black text-amber-300">
                              {owner.avatar ? (
                                <img
                                  src={owner.avatar}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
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
                    <p className="mt-2 text-xs text-slate-400">{t("ownersNoneYet")}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
