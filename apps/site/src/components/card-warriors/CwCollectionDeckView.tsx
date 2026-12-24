// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import {
  analyzeCardTactics,
  analyzeDeckSynergy,
  autoBuildDeckFromCollection,
  CARD_BY_ID,
  CARD_LIST,
  CARD_SETS,
  CARD_SLEEVES,
  cardNumberInfo,
  countPlayableMainCopies,
  getAllCatalogCards,
  MAIN_DECK_SIZE,
  MAX_COPIES_PER_CARD,
  MAX_SP_DECK_SIZE,
  rarityMeta,
  sleeveUrl,
  symbolIconUrl,
  validateDeck,
  type DeckArchetype,
} from "@/lib/card-warriors/catalog";
import { SEEN_MILESTONES } from "@/lib/card-warriors/battle-log-i18n";
import {
  computeFactionSynergies,
  decodeDeckCode,
  encodeDeckCode,
} from "@/lib/card-warriors/deck-extras";
import {
  ALL_TACTICAL_ROLES,
  analyzeDeckSpDiagnostics,
  ARCHETYPE_BLUEPRINTS,
  buildStrategicFactionDeck,
  detectCardRoles,
  scoreCardSynergyWithDeck,
  TEAM_STYLE_PRESETS,
  type TacticalRole,
  type TeamStyleId,
} from "@/lib/card-warriors/deck-strategy";
import { SET_ALBUMS } from "@/lib/card-warriors/albums";
import { getCraftCost, getRecycleYield } from "@/lib/card-warriors/economy-extras";
import { DECK_PERKS, PERK_BY_ID } from "@/lib/card-warriors/perks";
import { localizeCardForDisplay, translateCardName } from "@/lib/card-warriors/translate-fr";
import type { CardPriceStats, CwCard, CwDeck, OwnedCardRecord } from "@/lib/card-warriors/types";
import { CwCardQuickInspect } from "./CwCardQuickInspect";
import { CwAbilityPill } from "./CwAbilityPill";
import { CwCardVisual } from "./CwCardVisual";
import { CwInfoGuideModal } from "./CwInfoGuideModal";
import { CwSymbolPill } from "./CwSymbolPill";

interface CwCollectionDeckViewProps {
  authenticated: boolean;
  kiShards: number;
  inventory: OwnedCardRecord[];
  decks: CwDeck[];
  customCards?: CwCard[];
  circulation: Record<number, { ownerCount: number; totalCopies: number }>;
  unlockedPerkIds?: Set<string>;
  seenCardIds?: number[];
  foilCardIds?: number[];
  claimedSeenMilestones?: number[];
  onClaimSeenMilestone?: (count: number) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
  onGoToShop?: () => void;
  /** Opens the Market tab on the owners/price panel of a given card (owners are market-only). */
  onViewOnMarket?: (cardId: number) => void;
  /** Launches a zero-stakes quick bot test battle (3 turns) with the current draft deck. */
  onTestDeck?: (mainCards: number[], spCards: number[], name: string) => void;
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
  customCards = [],
  circulation,
  unlockedPerkIds,
  seenCardIds = [],
  foilCardIds = [],
  claimedSeenMilestones = [],
  onClaimSeenMilestone,
  onRefresh,
  onNotify,
  onGoToShop,
  onViewOnMarket,
  onTestDeck,
}: CwCollectionDeckViewProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [subMode, setSubMode] = useState<"collection" | "deckbuilder" | "forge">("collection");
  const [viewLayout, setViewLayout] = useState<"binder" | "grid">("binder");
  const [turnDir, setTurnDir] = useState<"next" | "prev">("next");
  const [search, setSearch] = useState("");
  const [filterOwnedOnly, setFilterOwnedOnly] = useState(false);
  const [filterSeenMode, setFilterSeenMode] = useState<"all" | "seen" | "unseen">("all");
  const [filterRarity, setFilterRarity] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterIcon, setFilterIcon] = useState<string>("all");
  const [filterSet, setFilterSet] = useState<string>("all");
  const [roleFilter, setRoleFilter] = useState<"all" | TacticalRole>("all");
  const [synergyOnly, setSynergyOnly] = useState(false);
  const [foilOnly, setFoilOnly] = useState(false);
  const [pinnedIds, setPinnedIds] = useState<number[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem("cw-pinned-cards-v1");
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is number => typeof x === "number") : [];
    } catch {
      return [];
    }
  });
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareA, setCompareA] = useState<string>(decks[0]?.id ?? "");
  const [compareB, setCompareB] = useState<string>(decks[1]?.id ?? decks[0]?.id ?? "");
  const [styleBusyId, setStyleBusyId] = useState<TeamStyleId | null>(null);
  const [sideDeckMap, setSideDeckMap] = useState<Record<string, number[]>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = localStorage.getItem("cw-side-decks-v1");
      return raw ? (JSON.parse(raw) as Record<string, number[]>) : {};
    } catch {
      return {};
    }
  });

  const togglePinCard = (cardId: number) => {
    setPinnedIds((prev) => {
      const next = prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [cardId, ...prev];
      try {
        localStorage.setItem("cw-pinned-cards-v1", JSON.stringify(next.slice(0, 60)));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);
  const [quickFilter, setQuickFilter] = useState<
    "none" | "guard" | "swift" | "pierce" | "low_cost" | "exclusive" | "suprematique"
  >("none");
  const [simulatedHands, setSimulatedHands] = useState<number[][] | null>(null);
  const [page, setPage] = useState(0);
  const [forgeBusy, setForgeBusy] = useState(false);
  const [forgeSortMode, setForgeSortMode] = useState<"duplicates" | "catalog">("duplicates");
  const [forgeOnlyRecyclable, setForgeOnlyRecyclable] = useState(false);
  const [claimedAlbums, setClaimedAlbums] = useState<string[]>([]);
  const [albumBusy, setAlbumBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    fetch("/api/card-warriors/albums", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ok?: boolean; claimedIds?: string[] } | null) => {
        if (active && d?.ok && Array.isArray(d.claimedIds)) setClaimedAlbums(d.claimedIds);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authenticated]);

  const handleClaimAlbum = async (albumId: string) => {
    setAlbumBusy(albumId);
    try {
      const r = await fetch("/api/card-warriors/albums", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ albumId }),
      });
      const d = (await r.json()) as { ok?: boolean; zeni?: number; shards?: number };
      if (!d.ok) {
        onNotify(t("albums.errToast"), true);
        return;
      }
      cwAudio.playVictory();
      setClaimedAlbums((prev) => [...new Set([...prev, albumId])]);
      onNotify(
        t("albums.claimedToast", {
          zeni: (d.zeni ?? 0).toLocaleString(locale),
          shards: (d.shards ?? 0).toLocaleString(locale),
        }),
      );
      await onRefresh();
    } finally {
      setAlbumBusy(null);
    }
  };

  const handleFuse = async (fromRarity: 1 | 2 | 3) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    setForgeBusy(true);
    try {
      const r = await fetch("/api/card-warriors/forge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "fuse", fromRarity }),
      });
      const d = (await r.json()) as { ok?: boolean; cardId?: number; error?: string };
      if (!d.ok || !d.cardId) {
        onNotify(
          d.error === "insufficient_surplus_for_fusion"
            ? t("fusion.errNeed5")
            : t("forgeErrGeneric"),
          true,
        );
        return;
      }
      const rewardCard = CARD_BY_ID.get(d.cardId);
      cwAudio.playLegendaryPull();
      onNotify(
        t("fusion.successToast", {
          card: rewardCard ? translateCardName(rewardCard.name, locale) : `#${d.cardId}`,
        }),
      );
      await onRefresh();
    } finally {
      setForgeBusy(false);
    }
  };

  // Owners + Price History Detail modal
  const [inspectCard, setInspectCard] = useState<CwCard | null>(null);
  const [priceStats, setPriceStats] = useState<CardPriceStats | null>(null);
  const [hoverCard, setHoverCard] = useState<CwCard | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [inspectDeck, setInspectDeck] = useState<CwDeck | null>(null);
  const [deckStatsHistory, setDeckStatsHistory] = useState<
    { deckName: string | null; result: string }[]
  >([]);
  const foilSet = useMemo(() => new Set(foilCardIds), [foilCardIds]);

  useEffect(() => {
    if (!inspectDeck || !authenticated) return;
    let active = true;
    void fetch("/api/card-warriors/history", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { ok?: boolean; entries?: { deckName?: string | null; result: string }[] }) => {
        if (!active || !d.ok || !Array.isArray(d.entries)) return;
        setDeckStatsHistory(
          d.entries.map((e) => ({ deckName: e.deckName ?? null, result: e.result })),
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [inspectDeck, authenticated]);

  // Deck builder state
  const activeInitial = decks.find((d) => d.isActive) ?? decks[0];
  const [editingDeckId, setEditingDeckId] = useState<string | undefined>(activeInitial?.id);
  const [importCodeText, setImportCodeText] = useState("");
  const [deckName, setDeckName] = useState<string>(activeInitial?.name ?? "");
  const [mainCards, setMainCards] = useState<number[]>(activeInitial?.mainCards ?? []);
  const [spCards, setSpCards] = useState<number[]>(activeInitial?.spCards ?? []);
  const [sleeve, setSleeve] = useState<string>(activeInitial?.sleeve ?? "0000");
  const [perkId, setPerkId] = useState<string>(activeInitial?.perkId ?? "");
  const [perkCardId, setPerkCardId] = useState<number>(activeInitial?.perkCardId ?? 0);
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

  const playableMainCopies = useMemo(() => countPlayableMainCopies(ownedQtyMap), [ownedQtyMap]);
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

  const catalogCards = useMemo(() => {
    const base = getAllCatalogCards();
    return customCards.length > 0 && base.length === CARD_LIST.length
      ? [...base, ...customCards]
      : base;
  }, [customCards]);

  const seenSet = useMemo(() => new Set(seenCardIds), [seenCardIds]);
  const seenCount = useMemo(
    () => catalogCards.filter((c) => seenSet.has(c.id)).length,
    [catalogCards, seenSet],
  );

  const supremeCards = useMemo(() => catalogCards.filter((c) => c.rarity === 5), [catalogCards]);
  const supremeOwned = useMemo(
    () => supremeCards.filter((c) => (ownedQtyMap.get(c.id) ?? 0) > 0).length,
    [supremeCards, ownedQtyMap],
  );

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = catalogCards.filter((c) => {
      if (subMode === "forge" && c.type === "Support") return false;
      if (subMode === "forge" && forgeOnlyRecyclable) {
        const rec = ownedMap.get(c.id);
        const avail = rec ? Math.max(0, rec.quantity - rec.lockedQuantity) : 0;
        if (avail <= 3) return false;
      }
      if (filterOwnedOnly && (ownedQtyMap.get(c.id) ?? 0) <= 0) return false;
      if (filterSeenMode === "seen" && !seenSet.has(c.id)) return false;
      if (filterSeenMode === "unseen" && seenSet.has(c.id)) return false;
      if (filterRarity !== "all" && String(c.rarity) !== filterRarity) return false;
      if (filterType !== "all" && c.type !== filterType) return false;
      if (filterIcon !== "all" && (c.icon || "None") !== filterIcon) return false;
      if (filterSet !== "all" && c.set !== filterSet) return false;
      if (quickFilter === "guard" && !c.abilities.includes("Guard")) return false;
      if (
        quickFilter === "swift" &&
        !c.abilities.includes("Swift") &&
        !c.abilities.includes("Rush")
      ) {
        return false;
      }
      if (quickFilter === "pierce" && !c.abilities.includes("Piercing Strike")) return false;
      if (quickFilter === "low_cost" && (c.cost < 1 || c.cost > 3)) return false;
      if (quickFilter === "exclusive" && !c.isExclusive) return false;
      if (quickFilter === "suprematique" && c.rarity !== 5) return false;
      if (foilOnly && !foilSet.has(c.id)) return false;
      if (roleFilter !== "all" && !detectCardRoles(c).includes(roleFilter)) return false;
      if (
        synergyOnly &&
        subMode === "deckbuilder" &&
        mainCards.length + spCards.length > 0 &&
        scoreCardSynergyWithDeck(c, mainCards, spCards) <= 0
      ) {
        return false;
      }
      if (q) {
        const frName = translateCardName(c.name, locale);
        const hay =
          `${c.name} ${frName} ${c.subName} ${c.groups.join(" ")} ${c.effects.map((e) => e.description).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (subMode === "forge" && forgeSortMode === "duplicates") {
      return list.toSorted((a, b) => {
        const ra = ownedMap.get(a.id);
        const rb = ownedMap.get(b.id);
        const availA = ra ? Math.max(0, ra.quantity - ra.lockedQuantity) : 0;
        const availB = rb ? Math.max(0, rb.quantity - rb.lockedQuantity) : 0;
        const surplusA = Math.max(0, availA - 3);
        const surplusB = Math.max(0, availB - 3);
        if (surplusB !== surplusA) return surplusB - surplusA;
        const hasA = availA > 0 ? 1 : 0;
        const hasB = availB > 0 ? 1 : 0;
        if (hasB !== hasA) return hasB - hasA;
        if (availB !== availA) return availB - availA;
        if (b.rarity !== a.rarity) return b.rarity - a.rarity;
        return a.id - b.id;
      });
    }
    if (pinnedSet.size > 0 || (synergyOnly && subMode === "deckbuilder")) {
      return list.toSorted((a, b) => {
        const pa = pinnedSet.has(a.id) ? 1 : 0;
        const pb = pinnedSet.has(b.id) ? 1 : 0;
        if (pb !== pa) return pb - pa;
        if (synergyOnly && subMode === "deckbuilder") {
          return (
            scoreCardSynergyWithDeck(b, mainCards, spCards) -
            scoreCardSynergyWithDeck(a, mainCards, spCards)
          );
        }
        return 0;
      });
    }
    return list;
  }, [
    search,
    filterOwnedOnly,
    filterSeenMode,
    seenSet,
    filterRarity,
    filterType,
    filterIcon,
    filterSet,
    quickFilter,
    foilOnly,
    foilSet,
    roleFilter,
    synergyOnly,
    mainCards,
    spCards,
    pinnedSet,
    ownedQtyMap,
    ownedMap,
    forgeOnlyRecyclable,
    forgeSortMode,
    locale,
    subMode,
    catalogCards,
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

  // Keyboard page-turn shortcuts (ArrowLeft / ArrowRight / PageUp / PageDown) & Escape close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (e.key === "Escape") {
        if (inspectCard) setInspectCard(null);
        else if (inspectDeck) setInspectDeck(null);
        else if (guideOpen) setGuideOpen(false);
        return;
      }
      if (inspectCard || inspectDeck || guideOpen) return;
      if (e.key === "ArrowLeft" || e.key === "PageUp") {
        if (safePage > 0) {
          e.preventDefault();
          cwAudio.playClick();
          setTurnDir("prev");
          setPage(safePage - 1);
        }
      } else if (e.key === "ArrowRight" || e.key === "PageDown") {
        if (safePage < totalPages - 1) {
          e.preventDefault();
          cwAudio.playClick();
          setTurnDir("next");
          setPage(safePage + 1);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [guideOpen, inspectCard, inspectDeck, safePage, totalPages]);

  const openCardInspector = async (card: CwCard) => {
    setInspectCard(card);
    setPriceStats(null);
    try {
      const res = await fetch(`/api/card-warriors/owners/${card.id}`, { cache: "no-store" });
      const data = (await res.json()) as { ok: boolean; priceStats?: CardPriceStats };
      if (data.ok && data.priceStats) setPriceStats(data.priceStats);
    } catch {
      // price history is optional; keep the compact modal usable
    }
  };

  const loadDeckIntoEditor = (deck: CwDeck) => {
    cwAudio.playClick();
    setEditingDeckId(deck.id);
    setDeckName(deck.name);
    setMainCards([...deck.mainCards]);
    setSpCards([...deck.spCards]);
    setSleeve(deck.sleeve || "0000");
    setPerkId(deck.perkId ?? "");
    setPerkCardId(deck.perkCardId ?? 0);
    setSubMode("deckbuilder");
  };

  const startNewDeck = () => {
    cwAudio.playClick();
    setEditingDeckId(undefined);
    setDeckName(t("newDeckDefaultName"));
    setMainCards([]);
    setSpCards([]);
    setSleeve("0000");
    setPerkId("");
    setPerkCardId(0);
    setSubMode("deckbuilder");
  };

  const handleAutoBuildDeck = (archetype: DeckArchetype = "balanced") => {
    if (!meetsMinCards) {
      onNotify(t("deckMinCardsToast", { have: playableMainCopies, needed: MAIN_DECK_SIZE }), true);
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

  const handleSaveDeck = async (setActive: boolean, forceNew = false) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    if (!meetsMinCards) {
      onNotify(t("deckMinCardsToast", { have: playableMainCopies, needed: MAIN_DECK_SIZE }), true);
      return;
    }
    setSavingDeck(true);
    try {
      const res = await fetch("/api/card-warriors/decks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          deckId: forceNew ? undefined : editingDeckId,
          name: deckName.trim() || t("newDeckDefaultName"),
          mainCards,
          spCards,
          sleeve,
          perkId: perkId || null,
          perkCardId:
            perkId && PERK_BY_ID.get(perkId)?.requiresChosenCard && perkCardId > 0
              ? perkCardId
              : null,
          setActive,
        }),
      });
      const data = (await res.json()) as { ok: boolean; deck?: CwDeck; error?: string };
      if (!data.ok) {
        onNotify(
          data.error === "perk_locked"
            ? t("perkErrLocked")
            : data.error === "perk_card_not_in_deck"
              ? t("perkErrPickCard")
              : t("errDeckSaveFailed"),
          true,
        );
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

  const handleActivateDeck = async (deck: CwDeck) => {
    if (!authenticated) return;
    setSavingDeck(true);
    try {
      const res = await fetch("/api/card-warriors/decks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          deckId: deck.id,
          name: deck.name,
          mainCards: deck.mainCards,
          spCards: deck.spCards,
          sleeve: deck.sleeve,
          perkId: deck.perkId ?? null,
          perkCardId: deck.perkCardId ?? null,
          setActive: true,
        }),
      });
      const data = (await res.json()) as { ok: boolean };
      if (data.ok) {
        cwAudio.playCard();
        onNotify(t("deckActivatedSuccess", { name: deck.name }));
        await onRefresh();
      }
    } finally {
      setSavingDeck(false);
    }
  };

  const handleDuplicateDeck = (deck: CwDeck) => {
    cwAudio.playClick();
    setEditingDeckId(undefined);
    setDeckName(`${deck.name} (2)`);
    setMainCards([...deck.mainCards]);
    setSpCards([...deck.spCards]);
    setSleeve(deck.sleeve || "0000");
    setSubMode("deckbuilder");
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
  const inspectedTactics = useMemo(
    () => (inspectCard ? analyzeCardTactics(inspectCard) : null),
    [inspectCard],
  );

  const renderPocketCard = (card: CwCard) => {
    const owned = ownedMap.get(card.id);
    const qty = owned?.quantity ?? 0;
    const circ = circulation[card.id];
    const inDeck = countInDeck(card.id);

    return (
      <div
        key={card.id}
        className={`cw-binder-pocket flex flex-col ${card.rarity === 5 ? "cw-binder-pocket-sup" : ""}`}
        onMouseEnter={() => setHoverCard(card)}
        onMouseLeave={() => setHoverCard(null)}
      >
        <div className="relative w-full">
          <CwCardVisual
            card={card}
            size="sm"
            foil={qty > 0 && foilSet.has(card.id)}
            dimmed={authenticated && qty === 0}
            badgeText={qty > 0 ? t("qtyBadge", { count: qty }) : null}
            subBadgeText={
              circ ? t("ownersShort", { count: circ.ownerCount }) : t("ownersShort", { count: 0 })
            }
            onClick={() =>
              subMode === "deckbuilder" ? addCardToDeck(card) : openCardInspector(card)
            }
          />
          {subMode === "deckbuilder" && inDeck > 0 && (
            <span className="absolute right-1 top-1 z-20 rounded-full border border-slate-950 bg-lime-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950 shadow">
              {`${inDeck}/${card.type === "Special" ? 1 : MAX_COPIES_PER_CARD}`}
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              cwAudio.playClick();
              togglePinCard(card.id);
            }}
            aria-label={t("deckStrategy.pinToggleAria")}
            className={`absolute bottom-1 left-1 z-20 rounded-full px-1.5 py-0.5 text-[9px] font-black transition ${
              pinnedSet.has(card.id)
                ? "bg-amber-400 text-slate-950 shadow"
                : "bg-slate-950/75 text-slate-300 opacity-75 hover:opacity-100"
            }`}
          >
            {pinnedSet.has(card.id) ? t("deckStrategy.pinnedShort") : t("deckStrategy.pinShort")}
          </button>
        </div>
        <div className="mt-0.5 text-center text-[8px] font-black tracking-wide text-amber-200/80">
          {cardNumberInfo(card).label}
        </div>
        <div className="mt-1 flex items-center gap-1">
          <button
            type="button"
            onClick={() => openCardInspector(card)}
            className="min-w-0 flex-1 truncate rounded bg-white/10 px-1 py-0.5 text-left text-[9px] font-bold text-slate-100 hover:bg-white/20"
            title={translateCardName(card.name, locale)}
          >
            {translateCardName(card.name, locale)}
          </button>
          {subMode === "deckbuilder" && inDeck > 0 && (
            <button
              type="button"
              onClick={() => removeCardFromDeck(card.id, card.type === "Special")}
              aria-label={t("deckQuickRemoveAria")}
              className="shrink-0 rounded bg-rose-500/85 px-1.5 py-0.5 text-[10px] font-black text-white hover:bg-rose-400"
            >
              {"-"}
            </button>
          )}
          {subMode === "deckbuilder" && (
            <button
              type="button"
              onClick={() => addCardToDeck(card)}
              aria-label={t("deckQuickAddAria")}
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
            {t("tabCollectionCatalog", { total: catalogCards.length })}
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
          <button
            type="button"
            onClick={() => {
              cwAudio.playClick();
              setGuideOpen(true);
            }}
            className="cw-btn-sky px-3 py-1.5 text-[11px]"
          >
            {t("btnGuideInfo")}
          </button>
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

      {/* Saved Multi-Decks Manager & Live Verification Strip */}
      {authenticated && subMode !== "forge" && (
        <div className="cw-panel-card space-y-2.5 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="cw-menu-btn-title text-sm uppercase text-amber-300">
                {t("savedDecksTitle", { count: decks.length })}
              </h3>
              <p className="text-[11px] text-slate-400">{t("savedDecksSubtitle")}</p>
            </div>
            <button
              type="button"
              onClick={startNewDeck}
              className="cw-btn-gold px-3 py-1.5 text-[11px]"
            >
              {t("btnCreateNewDeck")}
            </button>
          </div>

          {/* Share Code Import Bar (CW1-...) */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-950/20 px-3 py-2">
            <input
              type="text"
              value={importCodeText}
              onChange={(e) => setImportCodeText(e.target.value)}
              placeholder={t("deckCode.importPlaceholder")}
              className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => {
                const decoded = decodeDeckCode(importCodeText);
                if (!decoded) {
                  onNotify(t("deckCode.invalidToast"), true);
                  return;
                }
                cwAudio.playCard();
                setEditingDeckId(undefined);
                setMainCards(decoded.mainCards);
                setSpCards(decoded.spCards);
                setSleeve(decoded.sleeve);
                setSubMode("deckbuilder");
                setImportCodeText("");
                const missing = decoded.mainCards.filter(
                  (id) => (ownedQtyMap.get(id) ?? 0) <= 0,
                ).length;
                onNotify(
                  missing > 0
                    ? t("deckCode.importedMissingToast", { count: missing })
                    : t("deckCode.importedOkToast"),
                );
              }}
              className="cw-btn-sky px-3 py-1.5 text-[11px]"
            >
              {t("deckCode.importBtn")}
            </button>
          </div>

          {decks.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
              {decks.map((d) => {
                const check = validateDeck(d.mainCards, d.spCards, ownedQtyMap);
                const syn = analyzeDeckSynergy(d.mainCards, d.spCards);
                return (
                  <div
                    key={d.id}
                    className={`flex flex-col justify-between gap-2 rounded-xl border p-2.5 ${
                      d.isActive
                        ? "border-lime-400/75 bg-lime-950/20"
                        : "border-white/15 bg-slate-950/75"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <img
                          src={sleeveUrl(d.sleeve || "0000")}
                          alt=""
                          className="h-11 w-8 shrink-0 rounded border border-amber-400/50 object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-black text-white">{d.name}</span>
                            {d.isActive && (
                              <span className="rounded bg-lime-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
                                {t("deckActiveTag")}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-bold">
                            <span
                              className={`rounded px-1.5 py-0.5 ${
                                check.valid
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "bg-rose-500/25 text-rose-200"
                              }`}
                            >
                              {check.valid
                                ? t("deckVerifiedOk")
                                : t("deckVerifiedIssues", { count: check.errors.length })}
                            </span>
                            <span className="text-slate-300">
                              {`${d.mainCards.length}/${MAIN_DECK_SIZE} | ${d.spCards.length}/${MAX_SP_DECK_SIZE}`}
                            </span>
                            <span className="text-sky-300">
                              {t("deckAvgCost", { cost: syn.avgCost })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold text-slate-300">
                      <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-200">
                        {`${t("kwShort.guard")} ${syn.guards}`}
                      </span>
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-200">
                        {`${t("kwShort.swift")} ${syn.swifts}`}
                      </span>
                      <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-200">
                        {`${t("kwShort.pierce")} ${syn.piercers}`}
                      </span>
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-200">
                        {t("deckSpReadyCount", {
                          ready: syn.spReadyCount,
                          total: d.spCards.length,
                        })}
                      </span>
                      {computeFactionSynergies([...d.mainCards, ...d.spCards])
                        .slice(0, 2)
                        .map((fx) => (
                          <span
                            key={`${d.id}-fx-${fx.id}`}
                            style={{ borderColor: fx.color, color: fx.color }}
                            className="rounded border bg-slate-950/80 px-1.5 py-0.5 font-black uppercase"
                          >
                            {`${t(`factions.${fx.id}`)} ×${fx.count}`}
                          </span>
                        ))}
                    </div>

                    <div className="flex flex-wrap gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          cwAudio.playClick();
                          setInspectDeck(d);
                        }}
                        className="cw-btn-sky flex-1 px-2 py-1 text-[10px]"
                      >
                        {t("btnInspectDeckStats")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const shareCode = encodeDeckCode({
                            mainCards: d.mainCards,
                            spCards: d.spCards,
                            sleeve: d.sleeve,
                          });
                          void navigator.clipboard?.writeText(shareCode).catch(() => {});
                          cwAudio.playClick();
                          onNotify(t("deckCode.copiedToast"));
                        }}
                        className="cw-btn-ghost px-2 py-1 text-[10px]"
                      >
                        {t("deckCode.copyBtn")}
                      </button>
                      <button
                        type="button"
                        onClick={() => loadDeckIntoEditor(d)}
                        className="cw-btn-ghost px-2 py-1 text-[10px]"
                      >
                        {t("btnEditDeck")}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateDeck(d)}
                        className="cw-btn-ghost px-2 py-1 text-[10px]"
                      >
                        {t("btnDuplicateDeck")}
                      </button>
                      {!d.isActive && check.valid && (
                        <button
                          type="button"
                          disabled={savingDeck}
                          onClick={() => handleActivateDeck(d)}
                          className="cw-btn-lime px-2 py-1 text-[10px]"
                        >
                          {t("btnActivateDeck")}
                        </button>
                      )}
                      {decks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDeck(d.id)}
                          className="cw-btn-rose px-2 py-1 text-[10px]"
                        >
                          {t("btnDeleteDeck")}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400">{t("savedDecksEmpty")}</p>
          )}
        </div>
      )}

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
          <option value="5">{t("rarity.5")}</option>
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
        <button
          type="button"
          onClick={() => {
            cwAudio.playClick();
            setFilterSeenMode((prev) =>
              prev === "all" ? "seen" : prev === "seen" ? "unseen" : "all",
            );
            setPage(0);
          }}
          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-black transition ${
            filterSeenMode !== "all"
              ? "border-sky-400 bg-sky-400/20 text-sky-200"
              : "border-white/15 bg-slate-900 text-slate-300"
          }`}
        >
          {filterSeenMode === "seen"
            ? t("bestiary.filterSeen")
            : filterSeenMode === "unseen"
              ? t("bestiary.filterUnseen")
              : t("bestiary.filterAll")}
        </button>
      </div>

      {/* Tactical Roles + Foil + Synergy Filter Strip */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-slate-950/60 px-2.5 py-1.5">
        <span className="text-[10px] font-black uppercase text-amber-300">
          {t("deckStrategy.rolesTitle")}
        </span>
        {ALL_TACTICAL_ROLES.map((rk) => (
          <button
            key={rk}
            type="button"
            onClick={() => {
              cwAudio.playClick();
              setRoleFilter((prev) => (prev === rk ? "all" : rk));
              setPage(0);
            }}
            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold transition ${
              roleFilter === rk
                ? "border-sky-400 bg-sky-400/25 text-sky-200"
                : "border-white/15 bg-slate-900 text-slate-300 hover:border-white/35"
            }`}
          >
            {t(`deckStrategy.roles.${rk}`)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            cwAudio.playClick();
            setFoilOnly((v) => !v);
            setPage(0);
          }}
          className={`rounded-full border px-2 py-0.5 text-[10px] font-black transition ${
            foilOnly
              ? "border-fuchsia-400 bg-fuchsia-400/25 text-fuchsia-200"
              : "border-white/15 bg-slate-900 text-slate-300"
          }`}
        >
          {t("deckStrategy.foilOnlyBtn")}
        </button>
        {subMode === "deckbuilder" && (
          <button
            type="button"
            onClick={() => {
              cwAudio.playClick();
              setSynergyOnly((v) => !v);
              setPage(0);
            }}
            className={`rounded-full border px-2 py-0.5 text-[10px] font-black transition ${
              synergyOnly
                ? "border-lime-400 bg-lime-400/25 text-lime-200"
                : "border-white/15 bg-slate-900 text-slate-300"
            }`}
          >
            {t("deckStrategy.synergyOnlyBtn")}
          </button>
        )}
        {decks.length >= 2 && (
          <button
            type="button"
            onClick={() => {
              cwAudio.playClick();
              setCompareA(decks[0]?.id ?? "");
              setCompareB(decks[1]?.id ?? "");
              setCompareOpen(true);
            }}
            className="ml-auto rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-black text-amber-200 hover:bg-amber-500/25"
          >
            {t("deckStrategy.compareBtn")}
          </button>
        )}
      </div>

      {/* Bestiary / Seen Cards Encyclopedia Strip + Claimable Milestones */}
      {subMode === "collection" && (
        <div className="cw-bestiary-strip flex flex-wrap items-center justify-between gap-2.5 px-3 py-2">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-black text-sky-200">
              <span>{t("bestiary.title")}</span>
              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[11px] text-amber-300">
                {t("bestiary.progress", { seen: seenCount, total: catalogCards.length })}
              </span>
            </div>
            <div className="h-2 w-full max-w-sm overflow-hidden rounded-full border border-white/15 bg-slate-950">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300 transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.round((seenCount / Math.max(1, catalogCards.length)) * 100))}%`,
                }}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SEEN_MILESTONES.map((ms) => {
              const reached = seenCount >= ms.count;
              const claimed = claimedSeenMilestones.includes(ms.count);
              return (
                <button
                  key={`ms-${ms.count}`}
                  type="button"
                  disabled={!authenticated || !reached || claimed || !onClaimSeenMilestone}
                  onClick={() => onClaimSeenMilestone?.(ms.count)}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-black transition ${
                    claimed
                      ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-300"
                      : reached
                        ? "cw-btn-gold"
                        : "border-white/15 bg-slate-950/70 text-slate-400"
                  }`}
                >
                  {claimed
                    ? t("bestiary.milestoneClaimed", { count: ms.count })
                    : t("bestiary.milestoneBtn", {
                        count: ms.count,
                        zeni: ms.zeni.toLocaleString(locale),
                      })}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5 px-0.5">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
          {t("quickFiltersLabel")}
        </span>
        {(["guard", "swift", "pierce", "low_cost", "exclusive", "suprematique"] as const).map(
          (chip) => {
            const active = quickFilter === chip;
            return (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setQuickFilter((prev) => (prev === chip ? "none" : chip));
                  setPage(0);
                }}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-black uppercase transition ${
                  active
                    ? chip === "suprematique"
                      ? "border-fuchsia-400 bg-fuchsia-500/30 text-fuchsia-200 shadow shadow-fuchsia-500/30"
                      : "border-amber-400 bg-amber-400/25 text-amber-200"
                    : "border-white/15 bg-slate-900/90 text-slate-300 hover:border-amber-400/50"
                }`}
              >
                {t(`quickFilterChips.${chip}`)}
              </button>
            );
          },
        )}
        {quickFilter !== "none" && (
          <button
            type="button"
            onClick={() => {
              setQuickFilter("none");
              setPage(0);
            }}
            className="rounded-full border border-white/15 bg-slate-950 px-2 py-0.5 text-[10px] font-bold text-slate-400 hover:text-white"
          >
            {t("quickFilterReset")}
          </button>
        )}
      </div>

      {/* SUPRÊMATIQUE SHOWCASE — dedicated 5-star vitrine above the binder */}
      {subMode !== "forge" && supremeCards.length > 0 && (
        <div className="cw-supreme-vitrine space-y-2 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="cw-menu-btn-title text-sm uppercase text-fuchsia-100">
                {t("supremeVitrineTitle")}
              </h3>
              <p className="text-[11px] text-fuchsia-100/80">{t("supremeVitrineSubtitle")}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-fuchsia-300/60 bg-fuchsia-950/70 px-2.5 py-0.5 text-[11px] font-black text-fuchsia-100">
                {t("supremeVitrineCount", { owned: supremeOwned, total: supremeCards.length })}
              </span>
              <button
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setFilterRarity(filterRarity === "5" ? "all" : "5");
                  setPage(0);
                }}
                className={`px-2.5 py-1 text-[10px] ${
                  filterRarity === "5" ? "cw-btn-gold" : "cw-btn-ghost"
                }`}
              >
                {filterRarity === "5" ? t("quickFilterReset") : t("supremeVitrineFilterBtn")}
              </button>
            </div>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {supremeCards.map((card) => {
              const qty = ownedQtyMap.get(card.id) ?? 0;
              return (
                <div
                  key={`sup-${card.id}`}
                  className="shrink-0"
                  onMouseEnter={() => setHoverCard(card)}
                  onMouseLeave={() => setHoverCard(null)}
                >
                  <CwCardVisual
                    card={card}
                    size="sm"
                    dimmed={authenticated && qty === 0}
                    badgeText={qty > 0 ? t("qtyBadge", { count: qty }) : null}
                    onClick={() => openCardInspector(card)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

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
                <span className="rounded border border-fuchsia-400/50 bg-fuchsia-950/50 px-2 py-0.5 text-fuchsia-200">
                  {t("forgeRateLine", {
                    rarity: t("rarity.5"),
                    recycle: getRecycleYield(5).toLocaleString(locale),
                    craft: getCraftCost(5).toLocaleString(locale),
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

          {/* Set Completion Albums Strip (#10) */}
          {authenticated && (
            <div className="cw-panel-card grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 lg:grid-cols-5">
              {SET_ALBUMS.map((alb) => {
                const cardsInAlbum = catalogCards.filter(alb.match);
                const ownedInAlbum = cardsInAlbum.filter(
                  (c) => (ownedQtyMap.get(c.id) ?? 0) > 0,
                ).length;
                const totalInAlbum = cardsInAlbum.length;
                const complete = totalInAlbum > 0 && ownedInAlbum >= totalInAlbum;
                const claimed = claimedAlbums.includes(alb.id);
                const pct = totalInAlbum > 0 ? Math.round((ownedInAlbum / totalInAlbum) * 100) : 0;
                return (
                  <div
                    key={alb.id}
                    className={`flex flex-col justify-between gap-1.5 rounded-xl border p-2 text-xs ${
                      claimed
                        ? "border-emerald-400/45 bg-emerald-950/25"
                        : complete
                          ? "border-amber-400 bg-amber-950/30"
                          : "border-white/10 bg-slate-950/75"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-black">
                      <span className="truncate text-white">{t(`albums.items.${alb.id}`)}</span>
                      <span className="text-amber-300">{`${ownedInAlbum}/${totalInAlbum}`}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-900">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {claimed ? (
                      <span className="text-[10px] font-black uppercase text-emerald-300">
                        {t("albums.claimedTag")}
                      </span>
                    ) : complete ? (
                      <button
                        type="button"
                        disabled={albumBusy !== null}
                        onClick={() => void handleClaimAlbum(alb.id)}
                        className="cw-btn-gold w-full py-1 text-[10px]"
                      >
                        {t("albums.claimBtn")}
                      </button>
                    ) : (
                      <span className="text-[9px] font-bold text-slate-400">
                        {t("albums.rewardHint", {
                          zeni: alb.rewardZeni.toLocaleString(locale),
                          shards: alb.rewardShards,
                        })}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Capsule Corp Fusion Contracts (#11): sacrifice 5 surplus copies -> 1 higher rarity */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-fuchsia-400/40 bg-fuchsia-950/25 px-3 py-2.5">
            <div className="text-xs font-bold text-fuchsia-100">{t("fusion.desc")}</div>
            <div className="flex flex-wrap gap-1.5">
              {([1, 2, 3] as const).map((r) => (
                <button
                  key={`fuse-${r}`}
                  type="button"
                  disabled={forgeBusy || !authenticated}
                  onClick={() => void handleFuse(r)}
                  className="cw-btn-sky px-3 py-1.5 text-[10px]"
                >
                  {t("fusion.btn", {
                    from: t(`rarity.${r}`),
                    to: t(`rarity.${r + 1}`),
                  })}
                </button>
              ))}
            </div>
          </div>

          {/* Forge Priority Sorting & Recyclable Duplicates Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-lime-400/35 bg-lime-950/20 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  cwAudio.playClick();
                  setForgeOnlyRecyclable((v) => !v);
                  setPage(0);
                }}
                className={
                  forgeOnlyRecyclable
                    ? "cw-btn-lime px-3 py-1.5 text-[11px]"
                    : "cw-btn-ghost px-3 py-1.5 text-[11px]"
                }
              >
                {t("forgeFilterSurplusOnly", { count: surplusSummary.cards })}
              </button>
              <select
                value={forgeSortMode}
                onChange={(e) => {
                  setForgeSortMode(e.target.value === "catalog" ? "catalog" : "duplicates");
                  setPage(0);
                }}
                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-[11px] font-bold text-white"
              >
                <option value="duplicates">{t("forgeSortDuplicates")}</option>
                <option value="catalog">{t("forgeSortCatalog")}</option>
              </select>
            </div>
            <span className="text-[11px] font-bold text-slate-300">{t("binderKeyboardHint")}</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {pagedCards.map((card) => {
              const rec = ownedMap.get(card.id);
              const avail = rec ? Math.max(0, rec.quantity - rec.lockedQuantity) : 0;
              const surplus = Math.max(0, avail - 3);
              const yieldAmt = getRecycleYield(card.rarity);
              const craftCost = getCraftCost(card.rarity);
              const canCraft = authenticated && kiShards >= craftCost;
              const pct = Math.min(100, Math.round((kiShards / craftCost) * 100));

              return (
                <div
                  key={`forge-${card.id}`}
                  className={`cw-panel-card flex flex-col justify-between p-2.5 ${
                    surplus > 0 ? "ring-2 ring-lime-400/75" : ""
                  }`}
                >
                  <div className="flex flex-col items-center">
                    <CwCardVisual
                      card={card}
                      size="sm"
                      dimmed={authenticated && avail === 0}
                      badgeText={avail > 0 ? t("qtyBadge", { count: avail }) : null}
                      subBadgeText={surplus > 0 ? t("forgeSurplusBadge", { count: surplus }) : null}
                      onClick={() => openCardInspector(card)}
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

                <div className="flex flex-wrap items-center gap-2 text-xs font-black text-amber-300">
                  <span className="hidden rounded border border-white/15 bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-slate-300 sm:inline">
                    {t("binderKeyboardHint")}
                  </span>
                  <span>
                    {t("binderSpreadIndicator", {
                      left: safePage * 2 + 1,
                      right: safePage * 2 + 2,
                      total: totalPages * 2,
                    })}
                  </span>
                </div>
              </div>

              {/* Double-Page Open Spread (24 Full-Bleed Pockets) with Side Page-Turn Buttons */}
              <div className="relative">
                <button
                  type="button"
                  disabled={safePage <= 0}
                  onClick={() => goPage(safePage - 1)}
                  aria-label={t("prevPage")}
                  className="cw-binder-side-nav cw-binder-side-nav-left"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M15 18l-6-6 6-6" />
                  </svg>
                </button>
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
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => goPage(safePage + 1)}
                  aria-label={t("nextPage")}
                  className="cw-binder-side-nav cw-binder-side-nav-right"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </button>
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

              {/* Strategic Faction Style Vignettes (Saiyan, Majin, Namek, Frieza, Android, Earthling, Fusion, Hybrid) */}
              <div className="space-y-1.5 rounded-xl border border-amber-400/30 bg-slate-950/75 p-2">
                <div className="text-[10px] font-black uppercase text-amber-300">
                  {t("deckStrategy.vignettesTitle")}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {TEAM_STYLE_PRESETS.map((st) => {
                    const active = styleBusyId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          cwAudio.playCard();
                          setStyleBusyId(st.id);
                          const res = buildStrategicFactionDeck(ownedQtyMap, st.id);
                          setMainCards(res.mainCards);
                          setSpCards(res.spCards);
                          setDeckName(t(`deckStrategy.styles.${st.id}`));
                          onNotify(
                            t("deckStrategy.builtToast", {
                              style: t(`deckStrategy.styles.${st.id}`),
                              synergy: res.styleMatchesCount,
                              avg: res.report.avgCost,
                            }),
                          );
                        }}
                        style={{
                          background: st.accentBg,
                          borderColor: active ? st.color : "rgba(255,255,255,0.16)",
                        }}
                        className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[10px] font-black text-white transition hover:scale-[1.02]"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: st.color }}
                        />
                        <span className="truncate">{t(`deckStrategy.styles.${st.id}`)}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      cwAudio.playCard();
                      const res = buildStrategicFactionDeck(
                        ownedQtyMap,
                        styleBusyId ?? "saiyan",
                        mainCards,
                        spCards,
                      );
                      setMainCards(res.mainCards);
                      setSpCards(res.spCards);
                      onNotify(t("deckStrategy.completedToast"));
                    }}
                    className="cw-btn-lime flex-1 py-1 text-[10px]"
                  >
                    {t("deckStrategy.completeBtn")}
                  </button>
                  <button
                    type="button"
                    disabled={mainCards.length < 10}
                    onClick={() => {
                      cwAudio.playClick();
                      onNotify(
                        t("deckStrategy.blueprintHint", {
                          cost: buildStrategicFactionDeck(
                            ownedQtyMap,
                            styleBusyId ?? "saiyan",
                            [],
                            [],
                            true,
                          ).missingShards.toLocaleString(locale),
                        }),
                      );
                    }}
                    className="cw-btn-ghost px-2 py-1 text-[10px]"
                  >
                    {t("deckStrategy.costHintBtn")}
                  </button>
                </div>
              </div>

              {/* Archetype Blueprints with Owned X/25 + Shard Cost */}
              <div className="grid grid-cols-2 gap-1">
                {ARCHETYPE_BLUEPRINTS.map((bp) => {
                  const preview = buildStrategicFactionDeck(ownedQtyMap, bp.styleId, [], [], true);
                  const ownedCnt = preview.mainCards.filter(
                    (id) => (ownedQtyMap.get(id) ?? 0) > 0,
                  ).length;
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => {
                        const res = buildStrategicFactionDeck(ownedQtyMap, bp.styleId);
                        setMainCards(res.mainCards);
                        setSpCards(res.spCards);
                        setDeckName(t(`deckStrategy.blueprints.${bp.id}`));
                      }}
                      className="rounded-lg border border-white/10 bg-slate-950/70 px-2 py-1 text-left text-[9px] font-bold text-slate-200 hover:border-amber-400/50"
                    >
                      <div className="truncate font-black text-amber-200">
                        {t(`deckStrategy.blueprints.${bp.id}`)}
                      </div>
                      <div className="text-slate-400">
                        {t("deckStrategy.blueprintOwnedMeta", {
                          owned: ownedCnt,
                          shards: preview.missingShards.toLocaleString(locale),
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Live SP Reachability Diagnostics & Dead-Effect Warnings */}
              {(() => {
                const diag = analyzeDeckSpDiagnostics(mainCards, spCards);
                if (diag.spItems.length === 0 && diag.warnings.length === 0) return null;
                return (
                  <div className="space-y-1.5 rounded-xl border border-sky-400/25 bg-slate-950/85 p-2 text-[10px]">
                    <div className="font-black uppercase text-sky-300">
                      {t("deckStrategy.diagTitle")}
                    </div>
                    {diag.spItems.map((si) => {
                      const sc = CARD_BY_ID.get(si.cardId);
                      return (
                        <div key={si.cardId} className="flex items-center justify-between gap-1">
                          <span className="truncate font-bold text-slate-200">
                            {sc ? translateCardName(sc.name, locale) : `#${si.cardId}`}
                          </span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black ${
                              si.level === "easy"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : si.level === "medium"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-rose-500/25 text-rose-300"
                            }`}
                          >
                            {t(`deckStrategy.spLevel.${si.level}`, {
                              have: si.colorHave,
                              need: si.colorNeed,
                            })}
                          </span>
                        </div>
                      );
                    })}
                    {diag.warnings.map((w) => (
                      <div
                        key={w}
                        className="rounded bg-rose-950/70 px-2 py-0.5 text-[9px] font-bold text-rose-200"
                      >
                        {t(`deckStrategy.warnings.${w}`)}
                      </div>
                    ))}
                  </div>
                );
              })()}

              {/* Side Deck (5 slots for future Bo3 prep) */}
              <div className="space-y-1 rounded-xl border border-white/10 bg-slate-950/75 p-2">
                <div className="flex items-center justify-between text-[10px] font-black text-slate-300">
                  <span>{t("deckStrategy.sideDeckTitle")}</span>
                  <span className="text-amber-300">
                    {`${(sideDeckMap[editingDeckId ?? "draft"] ?? []).length}/5`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(sideDeckMap[editingDeckId ?? "draft"] ?? []).map((cid, i) => {
                    const sc = CARD_BY_ID.get(cid);
                    return (
                      <button
                        key={`side-${cid}-${i}`}
                        type="button"
                        onClick={() => {
                          const key = editingDeckId ?? "draft";
                          setSideDeckMap((prev) => {
                            const arr = [...(prev[key] ?? [])];
                            arr.splice(i, 1);
                            const next = { ...prev, [key]: arr };
                            try {
                              localStorage.setItem("cw-side-decks-v1", JSON.stringify(next));
                            } catch {
                              // ignore
                            }
                            return next;
                          });
                        }}
                        className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:bg-rose-900"
                      >
                        {sc ? translateCardName(sc.name, locale) : `#${cid}`}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      const pick = mainCards[mainCards.length - 1];
                      if (!pick) return;
                      const key = editingDeckId ?? "draft";
                      setSideDeckMap((prev) => {
                        const cur = prev[key] ?? [];
                        if (cur.length >= 5) return prev;
                        const next = { ...prev, [key]: [...cur, pick] };
                        try {
                          localStorage.setItem("cw-side-decks-v1", JSON.stringify(next));
                        } catch {
                          // ignore
                        }
                        return next;
                      });
                    }}
                    className="rounded border border-white/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 hover:bg-white/10"
                  >
                    {t("deckStrategy.sideDeckAddBtn")}
                  </button>
                </div>
              </div>

              {/* Quick 3-Turn Test vs Bot Button */}
              {onTestDeck && validation.valid && (
                <button
                  type="button"
                  onClick={() =>
                    onTestDeck(mainCards, spCards, deckName.trim() || t("deckPanelTitle"))
                  }
                  className="cw-btn-gold w-full py-1.5 text-[11px]"
                >
                  {t("deckStrategy.testDeckBtn")}
                </button>
              )}

              {/* Publish Deck to Community Top Decks Library */}
              {authenticated && validation.valid && (
                <button
                  type="button"
                  onClick={() => {
                    const shareCode = encodeDeckCode({
                      mainCards,
                      spCards,
                      sleeve,
                    });
                    void fetch("/api/card-warriors/community-decks", {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({
                        action: "publish",
                        title: deckName.trim() || t("deckPanelTitle"),
                        styleId: "saiyan",
                        shareCode,
                      }),
                    })
                      .then((r) => r.json())
                      .then((d: { ok?: boolean }) => {
                        if (d.ok) {
                          cwAudio.playCard();
                          onNotify(t("extras.deckPublishedToast"));
                        } else {
                          onNotify(t("extras.errAction"), true);
                        }
                      })
                      .catch(() => onNotify(t("extras.errAction"), true));
                  }}
                  className="cw-btn-sky w-full py-1.5 text-[11px]"
                >
                  {t("extras.publishDeckBtn")}
                </button>
              )}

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

              {/* Equipped Achievement Deck Perk (Strictly 1 max per deck) */}
              <div className="space-y-1.5 rounded-xl border border-fuchsia-400/35 bg-fuchsia-950/20 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-fuchsia-200">
                    {t("perkSelectorTitle")}
                  </span>
                  <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                    {t("perkOneMaxBadge")}
                  </span>
                </div>
                <select
                  value={perkId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setPerkId(nextId);
                    if (
                      nextId &&
                      PERK_BY_ID.get(nextId)?.requiresChosenCard &&
                      (!perkCardId || !mainCards.includes(perkCardId))
                    ) {
                      setPerkCardId(mainCards[0] ?? 0);
                    }
                  }}
                  className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-[11px] font-bold text-white"
                >
                  <option value="">{t("perkNoneOption")}</option>
                  {DECK_PERKS.map((p) => {
                    const isUnlocked = unlockedPerkIds ? unlockedPerkIds.has(p.id) : false;
                    return (
                      <option key={p.id} value={p.id} disabled={!isUnlocked}>
                        {`${t(`achievements.tiers.${p.tier}`)} — ${t(`perks.${p.id}.title`)}${isUnlocked ? "" : ` (${t("perkLockedTag")})`}`}
                      </option>
                    );
                  })}
                </select>
                {perkId && PERK_BY_ID.has(perkId) && (
                  <p className="text-[10px] font-semibold text-fuchsia-100/90">
                    {t(`perks.${perkId}.desc`)}
                  </p>
                )}
                {perkId && PERK_BY_ID.get(perkId)?.requiresChosenCard && (
                  <label className="block text-[10px] font-bold text-amber-200">
                    {t("perkChooseCardLabel")}
                    <select
                      value={perkCardId}
                      onChange={(e) => setPerkCardId(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-amber-400/40 bg-slate-950 px-2 py-1 text-[11px] text-white"
                    >
                      <option value={0}>{t("perkChooseCardPlaceholder")}</option>
                      {[...new Set(mainCards)].map((cid) => {
                        const cObj = CARD_BY_ID.get(cid);
                        if (!cObj) return null;
                        return (
                          <option key={cid} value={cid}>
                            {`${translateCardName(cObj.name, locale)} (#${cid})`}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                )}
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={savingDeck || !validation.valid || !meetsMinCards}
                    onClick={() => handleSaveDeck(true, false)}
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
                {editingDeckId && (
                  <button
                    type="button"
                    disabled={savingDeck || !validation.valid || !meetsMinCards}
                    onClick={() => handleSaveDeck(false, true)}
                    className="cw-btn-ghost w-full py-1.5 text-[11px]"
                  >
                    {t("btnSaveAsNewDeck")}
                  </button>
                )}
              </div>
            </aside>
          )}
        </div>
      )}

      {/* Compact card detail modal — owners are deliberately NOT shown here (Market only) */}
      {inspectCard && inspectedLocalized && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm"
          onClick={() => setInspectCard(null)}
        >
          <div
            className="cw-inspector-panel max-h-[88vh] w-full max-w-3xl overflow-y-auto p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
              <div className="flex flex-col items-center gap-2 sm:sticky sm:top-0 sm:self-start">
                <CwCardVisual
                  card={inspectCard}
                  size="lg"
                  highRes
                  foil={
                    (ownedMap.get(inspectCard.id)?.quantity ?? 0) > 0 && foilSet.has(inspectCard.id)
                  }
                />
                {authenticated && (
                  <span className="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3 py-0.5 text-[11px] font-black text-emerald-200">
                    {t("ownedCopiesTag", { count: ownedQtyMap.get(inspectCard.id) ?? 0 })}
                  </span>
                )}
                <div className="flex w-full flex-col gap-1.5">
                  {subMode === "deckbuilder" && inspectCard.type !== "Support" && (
                    <button
                      type="button"
                      onClick={() => addCardToDeck(inspectCard)}
                      className="cw-btn-lime w-full py-1.5 text-xs"
                    >
                      {t("cardModalAddToDeck")}
                    </button>
                  )}
                  {onViewOnMarket && (
                    <button
                      type="button"
                      onClick={() => {
                        const id = inspectCard.id;
                        cwAudio.playClick();
                        setInspectCard(null);
                        onViewOnMarket(id);
                      }}
                      className="cw-btn-sky w-full py-1.5 text-xs"
                    >
                      {t("cardModalViewOnMarket")}
                    </button>
                  )}
                </div>
              </div>

              <div className="min-w-0 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="cw-comic-title truncate text-2xl text-amber-300">
                      {inspectedLocalized.name}
                    </h3>
                    {inspectCard.subName && (
                      <p className="truncate text-xs font-bold text-slate-300">
                        {inspectCard.subName}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectCard(null)}
                    className="cw-btn-ghost shrink-0 px-2.5 py-1 text-xs"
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
                  <span className="rounded bg-white/10 px-2 py-0.5 text-slate-200">
                    {t("cardNumberChip", {
                      num: cardNumberInfo(inspectCard).label,
                      id: inspectCard.id,
                    })}
                  </span>
                  {inspectCard.attack !== null && inspectCard.hp !== null && (
                    <span className="rounded bg-white/10 px-2 py-0.5 text-slate-100">
                      {`${inspectCard.attack} / ${inspectCard.hp}`}
                    </span>
                  )}
                  {inspectCard.abilities.map((ab) => (
                    <CwAbilityPill key={ab} ability={ab} size="sm" />
                  ))}
                </div>

                {inspectedLocalized.spSummonPills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200">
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
                      <div key={i} className="space-y-1 rounded-lg bg-white/5 p-2 text-slate-200">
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

                {inspectCard.customNote && (
                  <div className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-950/30 p-2.5 text-xs text-fuchsia-100">
                    <div className="mb-0.5 text-[10px] font-black uppercase text-fuchsia-300">
                      {t("exclusiveCardNoteLabel")}
                    </div>
                    <p className="leading-snug">{inspectCard.customNote}</p>
                  </div>
                )}

                {inspectedTactics && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="space-y-1 rounded-xl border border-emerald-400/40 bg-emerald-950/35 p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black uppercase text-emerald-300">
                          {t("tacticsStrengthLabel")}
                        </span>
                        <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[11px] font-black text-amber-300">
                          {t("tacticsRatingBadge", { score: inspectedTactics.powerRating })}
                        </span>
                      </div>
                      <p className="font-semibold text-emerald-100">
                        {t(inspectedTactics.strengthKey)}
                      </p>
                    </div>
                    <div className="space-y-1 rounded-xl border border-sky-400/40 bg-sky-950/35 p-2.5 text-xs">
                      <div className="font-black uppercase text-sky-300">
                        {t("tacticsUtilityLabel")}
                      </div>
                      <p className="font-semibold text-sky-100">{t(inspectedTactics.utilityKey)}</p>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-400/35 bg-slate-950/90 px-3 py-2 text-xs">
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
            </div>
          </div>
        </div>
      )}
      {/* Deck Full Content & Stats Inspector Modal */}
      {inspectDeck &&
        (() => {
          const check = validateDeck(
            inspectDeck.mainCards,
            inspectDeck.spCards,
            authenticated ? ownedQtyMap : undefined,
          );
          const syn = analyzeDeckSynergy(inspectDeck.mainCards, inspectDeck.spCards);
          const counts = new Map<number, number>();
          for (const cid of inspectDeck.mainCards) counts.set(cid, (counts.get(cid) ?? 0) + 1);
          const mainEntries = [...counts.entries()].toSorted((a, b) => {
            const ca = CARD_BY_ID.get(a[0]);
            const cb = CARD_BY_ID.get(b[0]);
            return (ca?.cost ?? 0) - (cb?.cost ?? 0) || a[0] - b[0];
          });
          const rarityDist = ([1, 2, 3, 4, 5] as const).map((r) => ({
            rarity: r,
            count: [...inspectDeck.mainCards, ...inspectDeck.spCards].filter(
              (cid) => CARD_BY_ID.get(cid)?.rarity === r,
            ).length,
          }));

          const runHandSimulation = () => {
            cwAudio.playDraw();
            const hands: number[][] = [];
            for (let h = 0; h < 5; h++) {
              const pool = [...inspectDeck.mainCards];
              for (let i = pool.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = pool[i]!;
                pool[i] = pool[j]!;
                pool[j] = tmp;
              }
              hands.push(pool.slice(0, 4));
            }
            setSimulatedHands(hands);
          };

          return (
            <div
              className="fixed inset-0 z-[72] flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm"
              onClick={() => {
                setInspectDeck(null);
                setSimulatedHands(null);
              }}
            >
              <div
                className="cw-panel-accent flex max-h-[90vh] w-full max-w-5xl flex-col gap-4 overflow-hidden p-5"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={sleeveUrl(inspectDeck.sleeve || "0000")}
                      alt=""
                      className="h-14 w-10 rounded-lg border-2 border-amber-400/70 object-cover"
                    />
                    <div>
                      <h3 className="cw-menu-btn-title text-xl uppercase text-amber-300">
                        {inspectDeck.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span
                          className={`rounded px-2 py-0.5 ${
                            check.valid
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-rose-500/25 text-rose-200"
                          }`}
                        >
                          {check.valid
                            ? t("deckVerifiedOk")
                            : t("deckVerifiedIssues", { count: check.errors.length })}
                        </span>
                        <span className="text-sky-300">
                          {t("deckAvgCost", { cost: syn.avgCost })}
                        </span>
                        <span className="text-slate-300">
                          {t("deckStatsBreakdown", {
                            chars: syn.characters,
                            events: syn.events,
                            sp: inspectDeck.spCards.length,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={runHandSimulation}
                      className="cw-btn-sky px-3 py-1.5 text-xs"
                    >
                      {t("btnSimulateOpeningHands")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        loadDeckIntoEditor(inspectDeck);
                        setInspectDeck(null);
                        setSimulatedHands(null);
                      }}
                      className="cw-btn-gold px-3 py-1.5 text-xs"
                    >
                      {t("btnEditDeck")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInspectDeck(null);
                        setSimulatedHands(null);
                      }}
                      className="cw-btn-ghost px-3 py-1.5 text-xs"
                    >
                      {t("close")}
                    </button>
                  </div>
                </div>

                {/* Stats Summary Row */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {/* Energy Curve */}
                  <div className="rounded-xl border border-white/10 bg-slate-950/85 p-3">
                    <div className="mb-2 text-[10px] font-black uppercase text-amber-300">
                      {t("deckCurveTitle")}
                    </div>
                    <div className="grid h-16 grid-cols-8 items-end gap-1.5">
                      {check.energyCurve.map((cnt, cost) => (
                        <div key={cost} className="flex flex-col items-center">
                          <span className="text-[9px] font-black text-amber-200">
                            {cnt > 0 ? cnt : ""}
                          </span>
                          <div
                            className="w-full rounded-t bg-gradient-to-t from-amber-500 to-yellow-300"
                            style={{
                              height: `${Math.min(40, Math.max(cnt > 0 ? 6 : 2, cnt * 6))}px`,
                            }}
                          />
                          <span className="text-[9px] font-bold text-slate-400">
                            {cost === 7 ? "7+" : String(cost)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Symbols & Keywords */}
                  <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/85 p-3">
                    <div className="text-[10px] font-black uppercase text-sky-300">
                      {t("deckSymbolsKeywordsTitle")}
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {SYM_KEYS.map((sk) => {
                        const iconSrc = symbolIconUrl(sk);
                        return (
                          <div
                            key={sk}
                            className="flex items-center justify-center gap-1 rounded bg-white/5 py-1 text-xs font-black text-white"
                          >
                            {iconSrc && <img src={iconSrc} alt="" className="h-4 w-4" />}
                            <span>{syn.symbols[sk]}</span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                      <span className="rounded bg-sky-500/20 px-2 py-0.5 text-sky-200">
                        {`${t("kwShort.guard")} ${syn.guards}`}
                      </span>
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-200">
                        {`${t("kwShort.swift")} ${syn.swifts}`}
                      </span>
                      <span className="rounded bg-rose-500/20 px-2 py-0.5 text-rose-200">
                        {`${t("kwShort.pierce")} ${syn.piercers}`}
                      </span>
                      <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-200">
                        {`${t("kwShort.regen")} ${syn.regens}`}
                      </span>
                    </div>
                  </div>

                  {/* Rarity & Verification Issues */}
                  <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/85 p-3">
                    <div className="text-[10px] font-black uppercase text-emerald-300">
                      {t("deckRaritySummaryTitle")}
                    </div>
                    <div className="grid grid-cols-5 gap-1 text-center text-xs font-black">
                      {rarityDist.map((item) => (
                        <div key={item.rarity} className="rounded bg-white/5 py-1">
                          <div style={{ color: rarityMeta(item.rarity).color }}>
                            {rarityMeta(item.rarity).code}
                          </div>
                          <div className="text-white">{item.count}</div>
                        </div>
                      ))}
                    </div>
                    {!check.valid && (
                      <div className="rounded-lg bg-rose-950/60 px-2 py-1 text-[10px] font-bold text-rose-200">
                        {t("deckValidationWarningHint", { count: check.errors.length })}
                      </div>
                    )}
                    {(() => {
                      const matches = deckStatsHistory.filter(
                        (e) => e.deckName && e.deckName === inspectDeck.name,
                      );
                      const wins = matches.filter((e) => e.result === "win").length;
                      const losses = matches.filter((e) => e.result !== "win").length;
                      const total = wins + losses;
                      const rate = total > 0 ? Math.round((wins / total) * 100) : 0;
                      return (
                        <div className="rounded-lg border border-amber-400/25 bg-slate-900/70 px-2 py-1.5 text-[10px]">
                          <div className="font-black uppercase text-amber-300">
                            {t("deckWinRateTitle")}
                          </div>
                          <div className="mt-0.5 font-bold text-slate-200">
                            {total > 0
                              ? t("deckWinRateValue", { wins, losses, rate })
                              : t("deckWinRateEmpty")}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Opening Hands Simulator Results (5x 4-card Draws + Turn 1-3 Playability) */}
                {simulatedHands && (
                  <div className="space-y-2 rounded-xl border border-sky-400/40 bg-slate-950/90 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase text-sky-300">
                        {t("simHandsTitle")}
                      </span>
                      <button
                        type="button"
                        onClick={runHandSimulation}
                        className="cw-btn-ghost px-2.5 py-1 text-[10px]"
                      >
                        {t("btnResimulateHands")}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                      {simulatedHands.map((hand, hIdx) => {
                        const earlyPlayable = hand.filter(
                          (cid) => (CARD_BY_ID.get(cid)?.cost ?? 9) <= 3,
                        ).length;
                        return (
                          <div
                            key={`sim-hand-${hIdx}`}
                            className="space-y-1.5 rounded-lg border border-white/10 bg-slate-900/80 p-2"
                          >
                            <div className="flex items-center justify-between text-[10px] font-black">
                              <span className="text-amber-300">{`#${hIdx + 1}`}</span>
                              <span
                                className={
                                  earlyPlayable >= 2
                                    ? "text-emerald-300"
                                    : earlyPlayable === 1
                                      ? "text-amber-300"
                                      : "text-rose-300"
                                }
                              >
                                {t("simHandsEarlyTag", { count: earlyPlayable })}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                              {hand.map((cid, cIdx) => {
                                const c = CARD_BY_ID.get(cid);
                                if (!c) return null;
                                return (
                                  <div
                                    key={`sh-${hIdx}-${cIdx}-${cid}`}
                                    className="flex justify-center"
                                  >
                                    <CwCardVisual card={c} size="xs" />
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Visual Roster */}
                <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                  {inspectDeck.spCards.length > 0 && (
                    <div>
                      <div className="mb-1.5 text-xs font-black uppercase text-amber-300">
                        {t("spDeckHeading", {
                          count: inspectDeck.spCards.length,
                          max: MAX_SP_DECK_SIZE,
                        })}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {inspectDeck.spCards.map((cid, i) => {
                          const c = CARD_BY_ID.get(cid);
                          if (!c) return null;
                          return (
                            <div
                              key={`insp-sp-${cid}-${i}`}
                              onMouseEnter={() => setHoverCard(c)}
                              onMouseLeave={() => setHoverCard(null)}
                            >
                              <CwCardVisual
                                card={c}
                                size="sm"
                                onClick={() => openCardInspector(c)}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="mb-1.5 text-xs font-black uppercase text-sky-300">
                      {t("mainDeckHeading", {
                        count: inspectDeck.mainCards.length,
                        max: MAIN_DECK_SIZE,
                      })}
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7">
                      {mainEntries.map(([cid, qty]) => {
                        const c = CARD_BY_ID.get(cid);
                        if (!c) return null;
                        return (
                          <div
                            key={`insp-main-${cid}`}
                            className="flex flex-col items-center gap-1"
                            onMouseEnter={() => setHoverCard(c)}
                            onMouseLeave={() => setHoverCard(null)}
                          >
                            <CwCardVisual
                              card={c}
                              size="sm"
                              badgeText={t("qtyBadge", { count: qty })}
                              onClick={() => openCardInspector(c)}
                            />
                            <span className="max-w-[84px] truncate text-[10px] font-bold text-slate-200">
                              {translateCardName(c.name, locale)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* A/B Deck Comparator Modal */}
      {compareOpen &&
        (() => {
          const deckA = decks.find((d) => d.id === compareA) ?? decks[0];
          const deckB = decks.find((d) => d.id === compareB) ?? decks[1] ?? decks[0];
          const repA = deckA ? analyzeDeckSynergy(deckA.mainCards, deckA.spCards) : null;
          const repB = deckB ? analyzeDeckSynergy(deckB.mainCards, deckB.spCards) : null;
          return (
            <div
              className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm"
              onClick={() => setCompareOpen(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                className="cw-panel-accent cw-modal-pop w-full max-w-2xl space-y-4 p-5"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
                  <h3 className="cw-comic-title text-xl text-amber-300">
                    {t("deckStrategy.compareTitle")}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setCompareOpen(false)}
                    className="cw-btn-ghost px-3 py-1 text-xs"
                  >
                    {t("close")}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { deck: deckA, rep: repA, val: compareA, setVal: setCompareA },
                      { deck: deckB, rep: repB, val: compareB, setVal: setCompareB },
                    ] as const
                  ).map((side, idx) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-xl border border-white/15 bg-slate-950/85 p-3 text-xs"
                    >
                      <select
                        value={side.val}
                        onChange={(e) => side.setVal(e.target.value)}
                        className="w-full rounded border border-white/20 bg-slate-900 px-2 py-1.5 text-xs font-bold text-white"
                      >
                        {decks.map((dk) => (
                          <option key={dk.id} value={dk.id}>
                            {dk.name}
                          </option>
                        ))}
                      </select>
                      {side.rep && (
                        <div className="space-y-1 text-[11px] font-bold text-slate-200">
                          <div>{t("deckAvgCost", { cost: side.rep.avgCost })}</div>
                          <div>
                            {t("deckStatsBreakdown", {
                              chars: side.rep.characters,
                              events: side.rep.events,
                              sp: side.deck?.spCards.length ?? 0,
                            })}
                          </div>
                          <div>{`${t("kwShort.guard")} ${side.rep.guards} · ${t("kwShort.swift")} ${side.rep.swifts}`}</div>
                          <div>{`${t("kwShort.pierce")} ${side.rep.piercers} · ${t("kwShort.regen")} ${side.rep.regens}`}</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

      {/* Hover Tactical Card Quick-Inspect Popover */}
      <CwCardQuickInspect
        card={inspectCard ? null : hoverCard}
        ownedQty={hoverCard ? (ownedQtyMap.get(hoverCard.id) ?? 0) : 0}
      />

      {/* Effects & Colored Symbols Guide Modal */}
      <CwInfoGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
