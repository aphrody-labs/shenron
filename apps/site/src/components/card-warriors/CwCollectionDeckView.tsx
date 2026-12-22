// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  CARD_BY_ID,
  CARD_LIST,
  CARD_SETS,
  CARD_SLEEVES,
  MAIN_DECK_SIZE,
  MAX_COPIES_PER_CARD,
  MAX_SP_DECK_SIZE,
  rarityMeta,
  sleeveUrl,
  validateDeck,
} from "@/lib/card-warriors/catalog";
import { localizeCardForDisplay, translateCardName } from "@/lib/card-warriors/translate-fr";
import type {
  CardCirculationSummary,
  CwCard,
  CwDeck,
  OwnedCardRecord,
} from "@/lib/card-warriors/types";
import { CwCardVisual } from "./CwCardVisual";

interface CwCollectionDeckViewProps {
  authenticated: boolean;
  inventory: OwnedCardRecord[];
  decks: CwDeck[];
  circulation: Record<number, { ownerCount: number; totalCopies: number }>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function CwCollectionDeckView({
  authenticated,
  inventory,
  decks,
  circulation,
  onRefresh,
  onNotify,
}: CwCollectionDeckViewProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [subMode, setSubMode] = useState<"collection" | "deckbuilder">("collection");
  const [search, setSearch] = useState("");
  const [filterOwnedOnly, setFilterOwnedOnly] = useState(false);
  const [filterRarity, setFilterRarity] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterIcon, setFilterIcon] = useState<string>("all");
  const [filterSet, setFilterSet] = useState<string>("all");
  const [page, setPage] = useState(0);

  // Owners inspector modal
  const [inspectCard, setInspectCard] = useState<CwCard | null>(null);
  const [ownersData, setOwnersData] = useState<CardCirculationSummary | null>(null);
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

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CARD_LIST.filter((c) => {
      if (filterOwnedOnly && (ownedQtyMap.get(c.id) ?? 0) <= 0) return false;
      if (filterRarity !== "all" && String(c.rarity) !== filterRarity) return false;
      if (filterType !== "all" && c.type !== filterType) return false;
      if (filterIcon !== "all" && (c.icon || "None") !== filterIcon) return false;
      if (filterSet !== "all" && c.set !== filterSet) return false;
      if (q) {
        const hay =
          `${c.name} ${c.subName} ${c.groups.join(" ")} ${c.effects.map((e) => e.description).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [search, filterOwnedOnly, filterRarity, filterType, filterIcon, filterSet, ownedQtyMap]);

  const pageSize = 36;
  const totalPages = Math.max(1, Math.ceil(filteredCards.length / pageSize));
  const pagedCards = filteredCards.slice(page * pageSize, (page + 1) * pageSize);

  const validation = useMemo(
    () => validateDeck(mainCards, spCards, authenticated ? ownedQtyMap : undefined),
    [mainCards, spCards, authenticated, ownedQtyMap],
  );

  const openOwnersInspector = async (card: CwCard) => {
    setInspectCard(card);
    setOwnersData(null);
    setLoadingOwners(true);
    try {
      const res = await fetch(`/api/card-warriors/owners/${card.id}`, { cache: "no-store" });
      const data = (await res.json()) as { ok: boolean } & CardCirculationSummary;
      if (data.ok) setOwnersData(data);
    } catch {
      // keep fallback
    } finally {
      setLoadingOwners(false);
    }
  };

  const loadDeckIntoEditor = (deck: CwDeck) => {
    setEditingDeckId(deck.id);
    setDeckName(deck.name);
    setMainCards([...deck.mainCards]);
    setSpCards([...deck.spCards]);
    setSleeve(deck.sleeve || "0000");
    setSubMode("deckbuilder");
  };

  const startNewDeck = () => {
    setEditingDeckId(undefined);
    setDeckName(t("newDeckDefaultName"));
    setMainCards([]);
    setSpCards([]);
    setSleeve("0000");
    setSubMode("deckbuilder");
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
      setSpCards((prev) => [...prev, card.id]);
    } else if (card.type === "Character" || card.type === "Event") {
      if (mainCards.length >= MAIN_DECK_SIZE) {
        onNotify(t("errMainDeckFull"), true);
        return;
      }
      setMainCards((prev) => [...prev, card.id]);
    }
  };

  const removeCardFromDeck = (cardId: number, isSp: boolean) => {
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
      onNotify(t("deckDeletedSuccess"));
      await onRefresh();
    }
  };

  const groupedMain = useMemo(() => {
    const m = new Map<number, number>();
    for (const id of mainCards) m.set(id, (m.get(id) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => {
      const ca = CARD_BY_ID.get(a[0]);
      const cb = CARD_BY_ID.get(b[0]);
      return (ca?.cost ?? 0) - (cb?.cost ?? 0) || a[0] - b[0];
    });
  }, [mainCards]);

  return (
    <div className="space-y-4">
      {/* Sub-navigation: Collection / Deck Builder */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-slate-900/85 p-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubMode("collection")}
            className={`rounded-lg px-4 py-2 text-xs font-black uppercase ${
              subMode === "collection"
                ? "bg-amber-400 text-slate-950"
                : "bg-white/10 text-slate-200 hover:bg-white/20"
            }`}
          >
            {t("tabCollectionCatalog", { total: CARD_LIST.length })}
          </button>
          <button
            type="button"
            onClick={() => setSubMode("deckbuilder")}
            className={`rounded-lg px-4 py-2 text-xs font-black uppercase ${
              subMode === "deckbuilder"
                ? "bg-amber-400 text-slate-950"
                : "bg-white/10 text-slate-200 hover:bg-white/20"
            }`}
          >
            {t("tabDeckBuilder")}
          </button>
        </div>

        <div className="text-xs font-bold text-slate-300">
          {t("collectionProgress", { owned: inventory.length, total: CARD_LIST.length })}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-slate-950/75 p-3 sm:grid-cols-3 lg:grid-cols-6">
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

      {/* Main Content Layout */}
      <div
        className={
          subMode === "deckbuilder" ? "grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]" : ""
        }
      >
        {/* Card Grid */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 place-items-center gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {pagedCards.map((card) => {
              const owned = ownedMap.get(card.id);
              const qty = owned?.quantity ?? 0;
              const circ = circulation[card.id];
              const inDeck = countInDeck(card.id);

              return (
                <div
                  key={card.id}
                  className="flex w-full flex-col items-center rounded-xl border border-white/10 bg-slate-900/70 p-2"
                >
                  <CwCardVisual
                    card={card}
                    size="md"
                    dimmed={authenticated && qty === 0}
                    badgeText={qty > 0 ? t("qtyBadge", { count: qty }) : null}
                    subBadgeText={
                      circ
                        ? t("ownersShort", { count: circ.ownerCount })
                        : t("ownersShort", { count: 0 })
                    }
                    onClick={() =>
                      subMode === "deckbuilder" ? addCardToDeck(card) : openOwnersInspector(card)
                    }
                  />
                  <div className="mt-1.5 w-full truncate text-center text-xs font-bold text-white">
                    {translateCardName(card.name, locale)}
                  </div>
                  <div className="mt-1 flex w-full items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => openOwnersInspector(card)}
                      className="flex-1 rounded bg-white/10 px-1.5 py-1 text-[10px] font-bold text-sky-300 hover:bg-white/20"
                    >
                      {t("btnInspectOwners")}
                    </button>
                    {subMode === "deckbuilder" && (
                      <button
                        type="button"
                        onClick={() => addCardToDeck(card)}
                        className="rounded bg-amber-400 px-2 py-1 text-[10px] font-black text-slate-950 hover:bg-amber-300"
                      >
                        {inDeck > 0 ? `+ (${inDeck})` : "+"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
            >
              {t("prevPage")}
            </button>
            <span className="text-xs font-bold text-slate-300">
              {`${page + 1} / ${totalPages}`}
            </span>
            <button
              type="button"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
            >
              {t("nextPage")}
            </button>
          </div>
        </div>

        {/* Right Sidebar: Deck Builder Panel */}
        {subMode === "deckbuilder" && (
          <div className="flex flex-col gap-3 rounded-2xl border-2 border-amber-400/50 bg-slate-900/95 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="cw-comic-title text-lg text-amber-300">{t("deckPanelTitle")}</h3>
              <button
                type="button"
                onClick={startNewDeck}
                className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/20"
              >
                {t("btnNewDeck")}
              </button>
            </div>

            {/* Saved Decks Switcher */}
            {decks.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {decks.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => loadDeckIntoEditor(d)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                      editingDeckId === d.id
                        ? "border-amber-400 bg-amber-400/20 text-amber-200"
                        : "border-white/15 bg-slate-950 text-slate-300"
                    }`}
                  >
                    {d.name}
                    {d.isActive ? ` *` : ""}
                  </button>
                ))}
              </div>
            )}

            <input
              type="text"
              value={deckName}
              onChange={(e) => setDeckName(e.target.value)}
              placeholder={t("deckNamePlaceholder")}
              className="rounded-lg border border-white/20 bg-slate-950 px-3 py-2 text-xs font-bold text-white"
            />

            {/* Sleeve Picker */}
            <div>
              <div className="mb-1 text-[11px] font-bold text-slate-300">
                {t("deckSleeveLabel")}
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {CARD_SLEEVES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSleeve(s)}
                    className={`h-11 w-8 shrink-0 overflow-hidden rounded border-2 ${
                      sleeve === s ? "border-amber-400 scale-105" : "border-white/15 opacity-70"
                    }`}
                  >
                    <img src={sleeveUrl(s)} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            {/* Energy Curve Mini Chart */}
            <div className="rounded-xl bg-slate-950/80 p-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-300">
                <span>{t("energyCurveLabel")}</span>
                <span className={validation.valid ? "text-emerald-400" : "text-amber-300"}>
                  {`${mainCards.length}/${MAIN_DECK_SIZE} | ${spCards.length}/${MAX_SP_DECK_SIZE}`}
                </span>
              </div>
              <div className="grid h-14 grid-cols-8 items-end gap-1">
                {validation.energyCurve.map((count, cost) => (
                  <div key={cost} className="flex flex-col items-center gap-0.5">
                    <div
                      className="w-full rounded-t bg-gradient-to-t from-amber-500 to-yellow-300"
                      style={{
                        height: `${Math.min(100, count * 14)}%`,
                        minHeight: count > 0 ? 4 : 1,
                      }}
                    />
                    <span className="text-[9px] font-bold text-slate-400">
                      {cost === 7 ? "7+" : String(cost)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* SP Deck List */}
            <div>
              <div className="mb-1 text-xs font-black text-amber-300">
                {t("spDeckHeading", { count: spCards.length, max: MAX_SP_DECK_SIZE })}
              </div>
              <div className="space-y-1">
                {spCards.map((cid, i) => {
                  const c = CARD_BY_ID.get(cid);
                  if (!c) return null;
                  return (
                    <div
                      key={`sp-item-${cid}-${i}`}
                      className="flex items-center justify-between rounded bg-slate-950/80 px-2 py-1 text-xs"
                    >
                      <span className="truncate font-bold text-amber-200">{`${c.cost} - ${c.name}`}</span>
                      <button
                        type="button"
                        onClick={() => removeCardFromDeck(cid, true)}
                        className="rounded bg-rose-500/20 px-1.5 text-xs font-black text-rose-300 hover:bg-rose-500/40"
                      >
                        {"-"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Main Deck List */}
            <div>
              <div className="mb-1 text-xs font-black text-sky-300">
                {t("mainDeckHeading", { count: mainCards.length, max: MAIN_DECK_SIZE })}
              </div>
              <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
                {groupedMain.map(([cid, count]) => {
                  const c = CARD_BY_ID.get(cid);
                  if (!c) return null;
                  return (
                    <div
                      key={`main-item-${cid}`}
                      className="flex items-center justify-between rounded bg-slate-950/80 px-2 py-1 text-xs"
                    >
                      <span className="truncate text-slate-100">{`${c.cost} - ${c.name} (${count})`}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => addCardToDeck(c)}
                          className="rounded bg-emerald-500/20 px-1.5 font-black text-emerald-300"
                        >
                          {"+"}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCardFromDeck(cid, false)}
                          className="rounded bg-rose-500/20 px-1.5 font-black text-rose-300"
                        >
                          {"-"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                disabled={savingDeck || !validation.valid}
                onClick={() => handleSaveDeck(true)}
                className="flex-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-300 disabled:opacity-40"
              >
                {t("btnSaveActiveDeck")}
              </button>
              {editingDeckId && decks.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteDeck(editingDeckId)}
                  className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs font-bold text-rose-300"
                >
                  {t("btnDeleteDeck")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Card Detail & Exact Owners Modal */}
      {inspectCard && (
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
                      {translateCardName(inspectCard.name, locale)}
                    </h3>
                    {inspectCard.subName && (
                      <p className="text-xs font-bold text-slate-300">{inspectCard.subName}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectCard(null)}
                    className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold text-white"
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
                  {localizeCardForDisplay(inspectCard, locale).abilities.map((ab) => (
                    <span key={ab} className="rounded bg-amber-400/20 px-2 py-0.5 text-amber-300">
                      {ab}
                    </span>
                  ))}
                </div>

                {/* Translated Card Effects */}
                <div className="space-y-1.5 text-xs">
                  {localizeCardForDisplay(inspectCard, locale).effects.length > 0 ? (
                    localizeCardForDisplay(inspectCard, locale).effects.map((e, i) => (
                      <div key={i} className="rounded-lg bg-white/5 p-2 text-slate-200">
                        {e.trigger && (
                          <span className="mr-1.5 rounded bg-orange-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                            {e.trigger}
                          </span>
                        )}
                        {e.requirements && (
                          <span className="mr-1.5 rounded bg-sky-500/30 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                            {e.requirements}
                          </span>
                        )}
                        <span>{e.description}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-400">{t("noSpecialEffect")}</p>
                  )}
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
                    <div className="mt-2 grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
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
