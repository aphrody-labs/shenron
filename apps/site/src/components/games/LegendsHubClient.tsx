// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  LEGENDS_ELEMENTS,
  LEGENDS_EPISODES,
  LEGENDS_EQUIPMENTS,
  LEGENDS_EQUIP_MAP,
  LEGENDS_ROSTER,
  LEGENDS_TAGS,
  analyzeLegendsTeam,
  computeLegendsUnitStats,
  isEquipmentCompatible,
  optimizeLegendsTeam,
  recommendBestEquipmentsForUnit,
  type LegendsBoxState,
  type LegendsCropConfig,
  type LegendsElement,
  type LegendsEquipRank,
  type LegendsEquipmentDef,
  type LegendsEquippedSlot,
  type LegendsOptimizerMode,
  type LegendsOwnedEntry,
  type LegendsRarity,
  type LegendsUnit,
} from "@/lib/legends-data";
import {
  DBL_ELEMENT_ICON,
  DBL_LF_BANNER_ICON,
  DBL_RARITY_ICON,
  DBL_TAG_CHANGE_ICON,
  DBL_ZENKAI_FRAME_ICON,
} from "@/lib/game-ui-assets";
import {
  buildLegendsCounterTeam,
  decodeTeamShare,
  encodeTeamShare,
  exportTeamBannerPng,
  getLegendsBoxAdvice,
  matchesGameSearch,
  scoreGameSearch,
} from "@/lib/game-extras";
import {
  autoFillLegendsMissingSlots,
  buildLegendsEffectiveOwned,
  computeLegendsInGameBuffs,
  getLegendsMaxEntry,
  runBestInGameLegendsAi,
  suggestLegendsSlotReplacements,
} from "@/lib/game-lab";
import {
  GameBoxAdvisorStrip,
  GameBoxStatsDashboard,
  GameCommunityPanel,
  GameSummonSimulator,
  GameTacticalGuide,
  GameTeamComparator,
  type SummonUnitView,
} from "@/components/games/GameExtrasPanels";
import { LegendsUnitInspectorModal } from "@/components/games/GameUnitInspectorModal";
import { GameArtworkCropModal } from "@/components/games/GameArtworkCropModal";
import {
  GameFarmChecklist,
  GameTierListBuilder,
  type FarmTaskItem,
  type TierUnitBrief,
} from "@/components/games/GameProTools";
import { getActiveLegendsPvpSeason, getLegendsSeasonBoost } from "@/lib/game-seasons";

interface Props {
  initialAuthenticated: boolean;
  initialState: LegendsBoxState;
  roster?: LegendsUnit[];
}

const LOCAL_STORAGE_KEY = "shenron.dblegends.box.v2";
const EQUIP_RANKS: readonly LegendsEquipRank[] = ["Godly", "Z+", "Z", "S", "A"];
const PAGE_SIZE = 120; // 10 rows x 12 on PC, 20 rows x 6 on phone
const ALL_ELEMENTS: readonly LegendsElement[] = ["RED", "YEL", "PUR", "GRN", "BLU"];
const ALL_RARITIES: readonly LegendsRarity[] = ["ULTRA", "LL", "SP", "EX", "HE"];

type LegendsSortKey = "recent" | "power" | "rarity" | "owned" | "name";
const RARITY_WEIGHT: Record<LegendsRarity, number> = { ULTRA: 5, LL: 4, SP: 3, EX: 2, HE: 1 };

function fmtStat(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(0)}k`;
  return String(n);
}

function equipRankClass(rank: LegendsEquipRank): string {
  if (rank === "Godly") return "equip-rank-godly";
  if (rank === "Z+") return "bg-amber-400 text-zinc-950";
  if (rank === "Z") return "bg-orange-400 text-zinc-950";
  if (rank === "S") return "bg-sky-400 text-zinc-950";
  return "bg-zinc-600 text-white";
}

function LegendsStarsRow({ stars }: { stars: number }) {
  const s = Math.max(0, Math.min(14, Math.round(stars)));
  const redCount = s > 7 ? s - 7 : 0;
  const goldCount = s > 7 ? 7 - redCount : s;
  return (
    <span
      className="inline-flex items-center gap-[1px] text-[10px] leading-none tracking-tighter"
      title={s > 7 ? `${redCount}★ Rouge (${s}★)` : `${s}★`}
    >
      {Array.from({ length: 7 }, (_, i) => {
        const cls =
          i < redCount
            ? "dbl-star-red"
            : i < redCount + goldCount
              ? "dbl-star-gold"
              : "dbl-star-empty";
        return (
          <span key={i} className={cls}>
            ★
          </span>
        );
      })}
    </span>
  );
}

export function LegendsHubClient({ initialAuthenticated, initialState, roster }: Props) {
  const tUi = useTranslations("uiInline");
  const [catalogUnits, setCatalogUnits] = useState<LegendsUnit[]>(() =>
    roster && roster.length > 0 ? roster : [...LEGENDS_ROSTER],
  );
  const [catalogEquips, setCatalogEquips] = useState<LegendsEquipmentDef[]>(() => [
    ...LEGENDS_EQUIPMENTS,
  ]);
  const [catalogEpisodes, setCatalogEpisodes] = useState<string[]>(() => [...LEGENDS_EPISODES]);
  const [catalogTags, setCatalogTags] = useState<string[]>(() => [...LEGENDS_TAGS]);
  const [catalogTraits, setCatalogTraits] = useState<string[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const activeSeason = useMemo(() => getActiveLegendsPvpSeason(), []);

  const fullRoster = catalogUnits;
  const unitMap = useMemo<Record<string, LegendsUnit>>(
    () => Object.fromEntries(fullRoster.map((u) => [u.id, u])),
    [fullRoster],
  );
  const equipMap = useMemo<Record<string, LegendsEquipmentDef>>(
    () => Object.fromEntries([...LEGENDS_EQUIPMENTS, ...catalogEquips].map((e) => [e.id, e])),
    [catalogEquips],
  );

  const [tab, setTab] = useState<"builder" | "box" | "ai" | "summon" | "tierlist" | "community">(
    "builder",
  );
  const hasInitialSavedTeam = Boolean(initialState.teams[0]?.slotIds?.some(Boolean));
  const [maxStatsMode, setMaxStatsMode] = useState(!hasInitialSavedTeam);
  const [aiScope, setAiScope] = useState<"box" | "all">("box");
  const [shareCopied, setShareCopied] = useState(false);
  const [enemyTrio, setEnemyTrio] = useState<string[]>([]);
  const [counterResult, setCounterResult] = useState<ReturnType<
    typeof buildLegendsCounterTeam
  > | null>(null);
  const [boxState, setBoxState] = useState<LegendsBoxState>(() => ({
    owned: initialState.owned ?? {},
    teams: initialState.teams ?? [],
    crops: initialState.crops ?? {},
  }));
  const [slots, setSlots] = useState<(string | null)[]>(() => {
    const first = initialState.teams[0]?.slotIds;
    if (first && first.length === 6 && first.some(Boolean)) return first;
    return [null, null, null, null, null, null];
  });
  const [teamName, setTeamName] = useState(
    initialState.teams[0]?.name ?? "Meilleure Équipe du Jeu (Core + Banc Zenkai)",
  );

  // Modals
  const [activeSlotPicker, setActiveSlotPicker] = useState<number | null>(null);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerOnlyOwned, setPickerOnlyOwned] = useState(false);
  const [pickerLimit, setPickerLimit] = useState(120);
  const [configUnitId, setConfigUnitId] = useState<string | null>(null);
  const [inspectUnitId, setInspectUnitId] = useState<string | null>(null);
  const [cropUnitId, setCropUnitId] = useState<string | null>(null);
  const [compareTeamId, setCompareTeamId] = useState<string>("");

  // Enhanced visual filters
  const [search, setSearch] = useState("");
  const [selectedElems, setSelectedElems] = useState<LegendsElement[]>([]);
  const [selectedRarities, setSelectedRarities] = useState<LegendsRarity[]>([]);
  const [filterEpisode, setFilterEpisode] = useState<string>("ALL");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagMatchMode, setTagMatchMode] = useState<"all" | "any">("all");
  const [tagsPanelOpen, setTagsPanelOpen] = useState(false);
  const [tagSearch, setTagSearch] = useState("");
  const [onlyZenkai, setOnlyZenkai] = useState(false);
  const [onlyTagSwitch, setOnlyTagSwitch] = useState(false);
  const [onlySeasonBoost, setOnlySeasonBoost] = useState(false);
  const [selectedTraits, setSelectedTraits] = useState<string[]>([]);
  const [traitsPanelOpen, setTraitsPanelOpen] = useState(false);
  const [ownedFilter, setOwnedFilter] = useState<"all" | "owned" | "missing">("all");
  const [sortBy, setSortBy] = useState<LegendsSortKey>("recent");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // AI Optimizer
  const [aiMode, setAiMode] = useState<LegendsOptimizerMode>("balanced");
  const [aiForcedLeader, setAiForcedLeader] = useState<string>(fullRoster[0]?.id ?? "");
  const [aiResult, setAiResult] = useState<ReturnType<typeof optimizeLegendsTeam> | null>(null);

  // Sync status
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Check ?team=... shared URL on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("team");
    const decoded = decodeTeamShare(param);
    if (decoded) {
      setSlots(decoded.slots);
      setTeamName(decoded.name);
      setTab("builder");
    }
  }, []);

  // Load full official fr.dblegends.net catalogue
  useEffect(() => {
    let active = true;
    fetch("/data/legends-catalog.json")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            units?: LegendsUnit[];
            equipments?: LegendsEquipmentDef[];
            episodes?: string[];
            tags?: string[];
            traits?: string[];
          } | null,
        ) => {
          if (!active || !data?.units?.length) return;
          setCatalogUnits(data.units);
          if (data.equipments?.length) setCatalogEquips(data.equipments);
          if (data.episodes?.length) setCatalogEpisodes(data.episodes);
          if (data.tags?.length) setCatalogTags(data.tags);
          if (data.traits?.length) setCatalogTraits(data.traits);
          setCatalogLoaded(true);
          setAiForcedLeader((cur) => cur || data.units![0]!.id);
          setEnemyTrio((cur) => (cur.length > 0 ? cur : data.units!.slice(0, 3).map((u) => u.id)));
          setSlots((prev) => {
            const hasUrlTeam =
              typeof window !== "undefined" &&
              Boolean(new URLSearchParams(window.location.search).get("team"));
            const hasSaved = initialState.teams[0]?.slotIds?.some(Boolean);
            if (hasSaved || hasUrlTeam) return prev;
            if (prev.some(Boolean)) return prev;
            // Compute the single BEST team in the entire game (3 Core fighters + 3 Zenkai/Cap.Z Bench boosters)
            const best = runBestInGameLegendsAi(
              data.units!,
              data.equipments?.length ? data.equipments : LEGENDS_EQUIPMENTS,
            );
            return Array.from({ length: 6 }, (_, i) => best.slotIds[i] ?? null);
          });
        },
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialState.teams]);

  // Guest localStorage
  useEffect(() => {
    if (initialAuthenticated) return;
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<LegendsBoxState>;
      if (parsed && typeof parsed === "object") {
        setBoxState({
          owned: parsed.owned && typeof parsed.owned === "object" ? parsed.owned : {},
          teams: Array.isArray(parsed.teams) ? parsed.teams : [],
          crops: parsed.crops && typeof parsed.crops === "object" ? parsed.crops : {},
        });
        if (parsed.teams?.[0]?.slotIds?.length === 6) {
          setSlots(parsed.teams[0].slotIds);
          setTeamName(parsed.teams[0].name);
        }
      }
    } catch {
      // ignore
    }
  }, [initialAuthenticated]);

  const persistState = useCallback(
    (next: LegendsBoxState) => {
      if (!initialAuthenticated) {
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
          setSyncStatus("saved");
        } catch {
          setSyncStatus("error");
        }
        return;
      }
      setSyncStatus("saving");
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        try {
          const res = await fetch("/api/legends/box", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ state: next }),
          });
          setSyncStatus(res.ok ? "saved" : "error");
        } catch {
          setSyncStatus("error");
        }
      }, 450);
    },
    [initialAuthenticated],
  );

  const updateBox = useCallback(
    (updater: (prev: LegendsBoxState) => LegendsBoxState) => {
      setBoxState((prev) => {
        const next = updater(prev);
        persistState(next);
        return next;
      });
    },
    [persistState],
  );

  const toggleOwned = (unit: LegendsUnit) => {
    updateBox((prev) => {
      const nextOwned = { ...prev.owned };
      if (nextOwned[unit.id]) {
        delete nextOwned[unit.id];
      } else {
        nextOwned[unit.id] = {
          stars: unit.rarity === "ULTRA" ? 5 : unit.rarity === "LL" ? 6 : 7,
          zenkai: unit.zenkaiEligible ? 7 : 0,
          artsBoost: false,
          equipments: recommendBestEquipmentsForUnit(unit, catalogEquips),
        };
      }
      return { ...prev, owned: nextOwned };
    });
  };

  const patchOwned = (unitId: string, patch: Partial<LegendsOwnedEntry>) => {
    updateBox((prev) => {
      const cur = prev.owned[unitId];
      if (!cur) return prev; // Never auto-register an unowned unit into the user's Box
      return { ...prev, owned: { ...prev.owned, [unitId]: { ...cur, ...patch } } };
    });
  };

  const setEquipSlot = (
    unitId: string,
    slotIndex: number,
    slotValue: LegendsEquippedSlot | null,
  ) => {
    updateBox((prev) => {
      const cur = prev.owned[unitId];
      if (!cur) return prev; // Never auto-register an unowned unit into the user's Box
      const equips: (LegendsEquippedSlot | null)[] = [
        cur.equipments?.[0] ?? null,
        cur.equipments?.[1] ?? null,
        cur.equipments?.[2] ?? null,
      ];
      equips[slotIndex] = slotValue;
      return { ...prev, owned: { ...prev.owned, [unitId]: { ...cur, equipments: equips } } };
    });
  };

  const autoEquipUnit = (unit: LegendsUnit) => {
    patchOwned(unit.id, { equipments: recommendBestEquipmentsForUnit(unit, catalogEquips) });
  };

  const autoEquipWholeTeam = () => {
    updateBox((prev) => {
      const nextOwned = { ...prev.owned };
      for (const id of slots) {
        if (!id || !nextOwned[id]) continue; // Only equip units the user actually owns in their Box
        const unit = unitMap[id];
        if (!unit) continue;
        nextOwned[id] = {
          ...nextOwned[id]!,
          equipments: recommendBestEquipmentsForUnit(unit, catalogEquips),
        };
      }
      return { ...prev, owned: nextOwned };
    });
  };

  const saveCrop = (unitId: string, crop: LegendsCropConfig | null) => {
    updateBox((prev) => {
      const nextCrops = { ...prev.crops };
      if (!crop) delete nextCrops[unitId];
      else nextCrops[unitId] = crop;
      return { ...prev, crops: nextCrops };
    });
  };

  const saveCurrentTeam = () => {
    const cleanName = teamName.trim() || "Équipe PvP";
    updateBox((prev) => {
      const existingIdx = prev.teams.findIndex((t) => t.name === cleanName);
      const entry = {
        id: existingIdx >= 0 ? prev.teams[existingIdx]!.id : `dbl_${Date.now()}`,
        name: cleanName,
        slotIds: [...slots],
        updatedAt: Date.now(),
      };
      const nextTeams =
        existingIdx >= 0
          ? prev.teams.map((t, i) => (i === existingIdx ? entry : t))
          : [entry, ...prev.teams].slice(0, 12);
      return { ...prev, teams: nextTeams };
    });
  };

  const deleteSavedTeam = (id: string) => {
    updateBox((prev) => ({ ...prev, teams: prev.teams.filter((t) => t.id !== id) }));
  };

  const assignSlot = (slotIdx: number, unitId: string | null) => {
    setSlots((prev) => {
      const next = [...prev];
      if (unitId) {
        for (let i = 0; i < next.length; i++) {
          if (next[i] === unitId) next[i] = null;
        }
      }
      next[slotIdx] = unitId;
      return next;
    });
    setActiveSlotPicker(null);
  };

  const swapSlots = (idxA: number, idxB: number) => {
    if (idxB < 0 || idxB >= 6) return;
    setSlots((prev) => {
      const next = [...prev];
      const tmp = next[idxA] ?? null;
      next[idxA] = next[idxB] ?? null;
      next[idxB] = tmp;
      return next;
    });
  };

  const quickAddToTeam = (unitId: string) => {
    setSlots((prev) => {
      if (prev.includes(unitId)) return prev;
      const next = [...prev];
      const emptyIdx = next.findIndex((s) => !s);
      next[emptyIdx >= 0 ? emptyIdx : 5] = unitId;
      return next;
    });
    setTab("builder");
  };

  const bumpStars = (unit: LegendsUnit, delta: number) => {
    updateBox((prev) => {
      const cur = prev.owned[unit.id];
      if (!cur) return prev; // Only modify stars for units explicitly in the user's Box
      const nextStars = Math.max(1, Math.min(14, cur.stars + delta));
      return {
        ...prev,
        owned: { ...prev.owned, [unit.id]: { ...cur, stars: nextStars } },
      };
    });
  };

  const handleAddSummonPulls = (unitIds: string[]) => {
    updateBox((prev) => {
      const nextOwned = { ...prev.owned };
      for (const id of unitIds) {
        const u = unitMap[id];
        if (!u) continue;
        const cur = nextOwned[id];
        if (cur) {
          nextOwned[id] = { ...cur, stars: Math.min(14, cur.stars + 1) };
        } else {
          nextOwned[id] = {
            stars: u.rarity === "ULTRA" ? 5 : u.rarity === "LL" ? 3 : 2,
            zenkai: 0,
            artsBoost: false,
            equipments: recommendBestEquipmentsForUnit(u, catalogEquips),
          };
        }
      }
      return { ...prev, owned: nextOwned };
    });
  };

  const copyShareLink = () => {
    if (typeof window === "undefined") return;
    const code = encodeTeamShare({ name: teamName, slots });
    const url = `${window.location.origin}/legends?team=${code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2200);
  };

  const handleExportPng = () => {
    void exportTeamBannerPng({
      game: "legends",
      teamName,
      headlineMetric: `Bonus Cap. ${analysis.abilityBonusPct.toLocaleString()} %`,
      subMetric: `Score ${analysis.totalScore.toLocaleString()} · ${analysis.zenkaiBuffCount} Zenkai`,
      cards: slots.map((uid, idx) => {
        const u = uid ? unitMap[uid] : null;
        if (!u) {
          return {
            slotLabel: idx === 0 ? "★ LEADER" : idx < 3 ? `CORE #${idx + 1}` : `BANC #${idx + 1}`,
            name: "Vide",
            badge: "—",
            starsText: "",
            statLine: "",
            accentColor: "#64748b",
          };
        }
        const ent = boxState.owned[u.id];
        const st = computeLegendsUnitStats(u, ent, equipMap);
        const s = ent?.stars ?? (u.rarity === "ULTRA" ? 5 : 6);
        return {
          slotLabel: idx === 0 ? "★ LEADER" : idx < 3 ? `CORE #${idx + 1}` : `BANC #${idx + 1}`,
          name: u.name,
          badge: `${u.rarity} ${u.element}`,
          starsText: s > 7 ? `${"★".repeat(s - 7)}R (${s}★)` : `${"★".repeat(s)}`,
          statLine: `PV ${fmtStat(st.hp)} · ATK ${fmtStat(Math.max(st.strikeAtk, st.blastAtk))}`,
          accentColor: LEGENDS_ELEMENTS[u.element].color,
          imageUrl: boxState.crops?.[u.id]?.customUrl || u.imageUrl,
          orbUrl: DBL_ELEMENT_ICON[u.element],
        };
      }),
    });
  };

  const handleExportBoxJson = () => {
    const blob = new Blob([JSON.stringify(boxState, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dbfr-legends-box-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBoxJson = (file: File) => {
    file
      .text()
      .then((txt) => {
        const parsed = JSON.parse(txt) as Partial<LegendsBoxState>;
        if (!parsed || typeof parsed !== "object") return;
        updateBox((prev) => ({
          owned: { ...prev.owned, ...parsed.owned },
          teams: Array.isArray(parsed.teams) && parsed.teams.length > 0 ? parsed.teams : prev.teams,
          crops: { ...prev.crops, ...parsed.crops },
        }));
      })
      .catch(() => {});
  };

  const handleBulkAddVisible = () => {
    const slice = filteredBox.slice(0, visibleCount);
    updateBox((prev) => {
      const nextOwned = { ...prev.owned };
      for (const u of slice) {
        if (!nextOwned[u.id]) {
          nextOwned[u.id] = {
            stars: u.rarity === "ULTRA" ? 5 : u.rarity === "LL" ? 6 : 7,
            zenkai: u.zenkaiEligible ? 7 : 0,
            artsBoost: false,
            equipments: recommendBestEquipmentsForUnit(u, catalogEquips),
          };
        }
      }
      return { ...prev, owned: nextOwned };
    });
  };

  const toggleElemFilter = (el: LegendsElement) => {
    setSelectedElems((prev) => (prev.includes(el) ? prev.filter((x) => x !== el) : [...prev, el]));
  };

  const toggleRarityFilter = (r: LegendsRarity) => {
    setSelectedRarities((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  };

  const toggleTagFilter = (tg: string) => {
    setSelectedTags((prev) => (prev.includes(tg) ? prev.filter((x) => x !== tg) : [...prev, tg]));
  };

  const toggleTraitFilter = (tr: string) => {
    setSelectedTraits((prev) => (prev.includes(tr) ? prev.filter((x) => x !== tr) : [...prev, tr]));
  };

  const activeFilterCount =
    selectedElems.length +
    selectedRarities.length +
    (filterEpisode !== "ALL" ? 1 : 0) +
    selectedTags.length +
    selectedTraits.length +
    (onlyZenkai ? 1 : 0) +
    (onlyTagSwitch ? 1 : 0) +
    (onlySeasonBoost ? 1 : 0) +
    (ownedFilter !== "all" ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const resetFilters = () => {
    setSearch("");
    setSelectedElems([]);
    setSelectedRarities([]);
    setFilterEpisode("ALL");
    setSelectedTags([]);
    setSelectedTraits([]);
    setTagSearch("");
    setOnlyZenkai(false);
    setOnlyTagSwitch(false);
    setOnlySeasonBoost(false);
    setOwnedFilter("all");
    setSortBy("recent");
  };

  const effectiveOwned = useMemo(
    () => buildLegendsEffectiveOwned(boxState.owned, maxStatsMode, slots, unitMap, catalogEquips),
    [boxState.owned, maxStatsMode, slots, unitMap, catalogEquips],
  );

  const analysis = useMemo(
    () => analyzeLegendsTeam(slots, effectiveOwned, unitMap, equipMap),
    [slots, effectiveOwned, unitMap, equipMap],
  );

  const inGameBuffs = useMemo(
    () => computeLegendsInGameBuffs(slots, effectiveOwned, unitMap, equipMap, maxStatsMode),
    [slots, effectiveOwned, unitMap, equipMap, maxStatsMode],
  );

  const emptySlotCount = slots.filter((s) => !s).length;

  const pickerSuggestions = useMemo(() => {
    if (activeSlotPicker === null) return null;
    return suggestLegendsSlotReplacements(
      slots,
      activeSlotPicker,
      boxState.owned,
      fullRoster,
      catalogEquips,
      maxStatsMode,
    );
  }, [activeSlotPicker, slots, boxState.owned, fullRoster, catalogEquips, maxStatsMode]);

  const ownedCount = Object.keys(boxState.owned).length;
  const ultraCount = Object.keys(boxState.owned).filter(
    (id) => unitMap[id]?.rarity === "ULTRA",
  ).length;
  const llCount = Object.keys(boxState.owned).filter((id) => unitMap[id]?.rarity === "LL").length;

  const filteredBox = useMemo(() => {
    const q = search.trim();
    const scored: Array<{ u: LegendsUnit; score: number }> = [];
    for (const u of fullRoster) {
      const isOwned = Boolean(boxState.owned[u.id]);
      if (ownedFilter === "owned" && !isOwned) continue;
      if (ownedFilter === "missing" && isOwned) continue;
      if (
        selectedElems.length > 0 &&
        !selectedElems.includes(u.element) &&
        !(u.tagElement && selectedElems.includes(u.tagElement))
      ) {
        continue;
      }
      if (selectedRarities.length > 0 && !selectedRarities.includes(u.rarity)) continue;
      if (filterEpisode !== "ALL" && u.episode !== filterEpisode) continue;
      if (selectedTags.length > 0) {
        const matches =
          tagMatchMode === "all"
            ? selectedTags.every((tg) => u.tags.includes(tg))
            : selectedTags.some((tg) => u.tags.includes(tg));
        if (!matches) continue;
      }
      if (onlyZenkai && !u.zenkaiEligible) continue;
      if (onlyTagSwitch && !u.isTagSwitch && !u.tagElement) continue;
      if (onlySeasonBoost) {
        const boost = getLegendsSeasonBoost(u, activeSeason);
        if (boost.tier !== "Vedette" && boost.tier !== "Tier Z") continue;
      }
      if (selectedTraits.length > 0) {
        const unitTraits = u.traits ?? [];
        if (!selectedTraits.every((tr) => unitTraits.includes(tr))) continue;
      }
      let score = 0;
      if (q) {
        score = scoreGameSearch(
          q,
          u.name,
          `${u.subtitle} ${u.dblCode ?? ""} ${u.rarity} ${u.element} ${u.tagElement ?? ""} ${u.episode} ${u.tags.join(" ")} ${(u.traits ?? []).join(" ")}`,
        );
        if (score < 0) continue;
      }
      scored.push({ u, score });
    }

    if (q) {
      scored.sort((a, b) => b.score - a.score || b.u.basePower - a.u.basePower);
      return scored.map((x) => x.u);
    }
    const list = scored.map((x) => x.u);
    if (sortBy === "power") {
      return [...list].sort((a, b) => b.basePower - a.basePower);
    }
    if (sortBy === "rarity") {
      return [...list].sort(
        (a, b) => RARITY_WEIGHT[b.rarity] - RARITY_WEIGHT[a.rarity] || b.basePower - a.basePower,
      );
    }
    if (sortBy === "owned") {
      return [...list].sort(
        (a, b) =>
          Number(Boolean(boxState.owned[b.id])) - Number(Boolean(boxState.owned[a.id])) ||
          b.basePower - a.basePower,
      );
    }
    if (sortBy === "name") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, "fr"));
    }
    return list;
  }, [
    fullRoster,
    search,
    selectedElems,
    selectedRarities,
    filterEpisode,
    selectedTags,
    selectedTraits,
    tagMatchMode,
    onlyZenkai,
    onlyTagSwitch,
    onlySeasonBoost,
    activeSeason,
    ownedFilter,
    sortBy,
    boxState.owned,
  ]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [
    search,
    selectedElems,
    selectedRarities,
    filterEpisode,
    selectedTags,
    selectedTraits,
    tagMatchMode,
    onlyZenkai,
    onlyTagSwitch,
    onlySeasonBoost,
    ownedFilter,
    sortBy,
  ]);

  const pickerCandidatesAll = useMemo(() => {
    const q = pickerSearch.trim();
    const scored: Array<{ u: LegendsUnit; score: number }> = [];
    for (const u of fullRoster) {
      if (pickerOnlyOwned && !boxState.owned[u.id]) continue;
      let score = 0;
      if (q) {
        score = scoreGameSearch(
          q,
          u.name,
          `${u.subtitle} ${u.dblCode ?? ""} ${u.rarity} ${u.element} ${u.episode} ${u.tags.join(" ")} ${(u.traits ?? []).join(" ")}`,
        );
        if (score < 0) continue;
      }
      scored.push({ u, score });
    }
    if (q) scored.sort((a, b) => b.score - a.score || b.u.basePower - a.u.basePower);
    return scored.map((x) => x.u);
  }, [fullRoster, pickerSearch, pickerOnlyOwned, boxState.owned]);
  const pickerCandidates = useMemo(
    () => pickerCandidatesAll.slice(0, pickerLimit),
    [pickerCandidatesAll, pickerLimit],
  );

  const runAi = () => {
    const aiOwned =
      aiScope === "all"
        ? Object.fromEntries(
            fullRoster.slice(0, 120).map((u) => [u.id, getLegendsMaxEntry(u, catalogEquips)]),
          )
        : boxState.owned;
    const res = optimizeLegendsTeam(
      aiOwned,
      aiMode,
      aiMode === "leader" ? aiForcedLeader : undefined,
      fullRoster,
      catalogEquips,
    );
    setAiResult(res);
  };

  const applyAiTeam = () => {
    if (!aiResult) return;
    setSlots(aiResult.slotIds);
    setTeamName(
      aiMode === "leader"
        ? "IA · Autour du Leader"
        : aiMode === "balanced"
          ? "IA · PvP Équilibré"
          : aiMode === "zenkai"
            ? "IA · Zenkai Max"
            : "IA · Synergie Z",
    );
    updateBox((prev) => {
      const nextOwned = { ...prev.owned };
      for (const id of aiResult.slotIds) {
        const rec = aiResult.recommendedEquips[id];
        if (!rec || !nextOwned[id]) continue;
        nextOwned[id] = { ...nextOwned[id]!, equipments: rec };
      }
      return { ...prev, owned: nextOwned };
    });
    setTab("builder");
  };

  const renderArtBackground = (unit: LegendsUnit, isSlot: boolean) => {
    const crop = boxState.crops?.[unit.id];
    const src1 = crop?.customUrl || unit.imageUrl;
    const src2 = crop?.customUrl2 || unit.tagImageUrl;
    if (!src1) return null;
    const x1 = crop?.x ?? (unit.isTagSwitch ? 32 : 50);
    const y1 = crop?.y ?? 16;
    const zoom1 = crop?.zoom ?? 108;

    // Tag Switch dual artwork side-by-side diagonal split with independent crop + swap!
    if (unit.isTagSwitch && src2) {
      const x2 = crop?.x2 ?? 68;
      const y2 = crop?.y2 ?? 16;
      const zoom2 = crop?.zoom2 ?? 108;
      const swapped = Boolean(crop?.swapped);
      const leftSrc = swapped ? src2 : src1;
      const rightSrc = swapped ? src1 : src2;
      const leftX = swapped ? x2 : x1;
      const leftY = swapped ? y2 : y1;
      const leftZoom = swapped ? zoom2 : zoom1;
      const rightX = swapped ? x1 : x2;
      const rightY = swapped ? y1 : y2;
      const rightZoom = swapped ? zoom1 : zoom2;

      return (
        <div className="game-art-layer" aria-hidden="true">
          <img
            src={leftSrc}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="tag-split-left"
            style={{
              objectPosition: `${leftX}% ${leftY}%`,
              transform: `scale(${leftZoom / 100})`,
              transformOrigin: `${leftX}% ${leftY}%`,
            }}
          />
          <img
            src={rightSrc}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="tag-split-right"
            style={{
              objectPosition: `${rightX}% ${rightY}%`,
              transform: `scale(${rightZoom / 100})`,
              transformOrigin: `${rightX}% ${rightY}%`,
            }}
          />
          <div className="tag-split-slash" />
          <div className={isSlot ? "game-art-fade-slot" : "game-art-fade"} />
        </div>
      );
    }

    return (
      <div className="game-art-layer" aria-hidden="true">
        <img
          src={src1}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          style={{
            objectPosition: `${x1}% ${y1}%`,
            transform: `scale(${zoom1 / 100})`,
            transformOrigin: `${x1}% ${y1}%`,
          }}
        />
        {!crop?.customUrl && src2 && (
          <img
            src={src2}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="transform-alt-img"
            style={{
              objectPosition: `${crop?.x2 ?? x1}% ${crop?.y2 ?? y1}%`,
              transform: `scale(${(crop?.zoom2 ?? zoom1) / 100})`,
              transformOrigin: `${crop?.x2 ?? x1}% ${crop?.y2 ?? y1}%`,
            }}
          />
        )}
        <div className={isSlot ? "game-art-fade-slot" : "game-art-fade"} />
      </div>
    );
  };

  const renderOfficialBadges = (unit: LegendsUnit, zenkaiLevel: number) => (
    <>
      {/* Top-Left: Official Rarity Icon + LF Banner */}
      <div className="flex flex-col items-start gap-0.5 pointer-events-none">
        <img
          src={DBL_RARITY_ICON[unit.rarity]}
          alt={unit.rarity}
          referrerPolicy="no-referrer"
          className="h-2.5 sm:h-4 w-auto object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
        />
        {unit.rarity === "LL" && (
          <img
            src={DBL_LF_BANNER_ICON}
            alt={tUi("legends_limited_2c7ecx5")}
            referrerPolicy="no-referrer"
            className="hidden sm:block h-3 w-auto object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
          />
        )}
      </div>

      {/* Top-Right: Official Element Orb (+ Tag Orb if Tag Switch) */}
      <div className="flex items-center gap-0.5 pointer-events-none">
        <img
          src={DBL_ELEMENT_ICON[unit.element]}
          alt={unit.element}
          referrerPolicy="no-referrer"
          className="h-4 w-4 sm:h-6 sm:w-6 object-contain drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
        />
        {unit.tagElement && (
          <img
            src={DBL_ELEMENT_ICON[unit.tagElement]}
            alt={unit.tagElement}
            referrerPolicy="no-referrer"
            className="h-3 w-3 sm:h-4 sm:w-4 -ml-1.5 sm:-ml-2 mt-1.5 sm:mt-2 object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
          />
        )}
        {unit.isTagSwitch && (
          <img
            src={DBL_TAG_CHANGE_ICON}
            alt={tUi("tag_switch_lvkypb8")}
            referrerPolicy="no-referrer"
            className="h-3 w-3 sm:h-4 sm:w-4 ml-0.5 object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
          />
        )}
        {zenkaiLevel > 0 && (
          <span className="hidden sm:inline ml-0.5 rounded bg-purple-600/90 border border-amber-300/70 px-1 py-0.5 text-[9px] font-black text-amber-200 leading-none">
            {tUi("z_1vuxek3")}
            {zenkaiLevel}
          </span>
        )}
      </div>
    </>
  );

  const boxAdvice = useMemo(
    () => getLegendsBoxAdvice(boxState.owned, unitMap),
    [boxState.owned, unitMap],
  );

  const summonPool = useMemo<SummonUnitView[]>(
    () =>
      fullRoster.map((u) => ({
        id: u.id,
        name: u.name,
        rarity: u.rarity,
        episode: u.episode,
        isTopPull: u.rarity === "ULTRA" || u.rarity === "LL",
        imageUrl: u.imageUrl,
        badgeIconUrl: DBL_ELEMENT_ICON[u.element],
        rarityIconUrl: DBL_RARITY_ICON[u.rarity],
      })),
    [fullRoster],
  );

  const sagaProgress = useMemo(() => {
    const map = new Map<string, { owned: number; total: number }>();
    for (const u of fullRoster) {
      const cur = map.get(u.episode) ?? { owned: 0, total: 0 };
      cur.total += 1;
      if (boxState.owned[u.id]) cur.owned += 1;
      map.set(u.episode, cur);
    }
    return [...map.entries()]
      .map(([saga, v]) => ({ saga, ...v }))
      .sort((a, b) => b.total - a.total);
  }, [fullRoster, boxState.owned]);

  const compareTeamSummary = useMemo(() => {
    if (!compareTeamId) return null;
    const saved = boxState.teams.find((t) => t.id === compareTeamId);
    if (!saved) return null;
    const res = analyzeLegendsTeam(saved.slotIds, boxState.owned, unitMap, equipMap);
    return {
      name: saved.name,
      score: res.totalScore,
      hp: res.avgCoreHp,
      atk: res.avgCoreAtk,
      synergyLabel: "Bonus Cap. Z %",
      synergyValue: res.abilityBonusPct,
    };
  }, [compareTeamId, boxState.teams, boxState.owned, unitMap, equipMap]);

  const inspectUnit = inspectUnitId ? (unitMap[inspectUnitId] ?? null) : null;

  const runCounterAi = () => {
    if (enemyTrio.length === 0) return;
    setCounterResult(buildLegendsCounterTeam(enemyTrio, boxState.owned, fullRoster, catalogEquips));
  };

  const farmTasks = useMemo<FarmTaskItem[]>(() => {
    const out: FarmTaskItem[] = [];
    for (const [id, ent] of Object.entries(boxState.owned)) {
      const u = unitMap[id];
      if (!u) continue;
      if ((u.rarity === "ULTRA" || u.rarity === "LL") && ent.stars < 6) {
        out.push({
          id: `stars_${id}`,
          category: "Multi-Pouvoir Z",
          label: `Monter ${u.name} à 6★ (actuellement ${ent.stars}★)`,
          costHint: "Cap. Z Tier III + Stats +6%",
        });
      }
      if (u.zenkaiEligible && ent.zenkai < 7) {
        out.push({
          id: `zenkai_${id}`,
          category: "Zenkai Rush",
          label: `Éveiller ${u.name} en Zenkai VII (actuellement Z${ent.zenkai})`,
          costHint: "Débloque Cap Zenkai +35%/40%",
        });
      }
      if (!ent.artsBoost && (u.rarity === "ULTRA" || u.rarity === "LL")) {
        out.push({
          id: `arts_${id}`,
          category: "Arts Boost 99",
          label: `Maxer les Arts de ${u.name} (99/99/99)`,
          costHint: "+13 000 ATK / DEF en PvP",
        });
      }
      if (out.length >= 10) break;
    }
    return out;
  }, [boxState.owned, unitMap]);

  const tierListUnits = useMemo<TierUnitBrief[]>(
    () =>
      fullRoster.map((u) => {
        const boost = getLegendsSeasonBoost(u, activeSeason);
        const defaultTier: TierUnitBrief["defaultTier"] =
          boost.tier === "Vedette" && u.rarity === "ULTRA"
            ? "Z+"
            : boost.tier === "Vedette" || (boost.tier === "Tier Z" && u.rarity === "ULTRA")
              ? "Z"
              : boost.tier === "Tier Z" || u.rarity === "LL"
                ? "S+"
                : boost.tier === "Tier S"
                  ? "S"
                  : u.rarity === "SP"
                    ? "A"
                    : "B";
        return { id: u.id, name: u.name, imageUrl: u.imageUrl, defaultTier };
      }),
    [fullRoster, activeSeason],
  );

  const configUnit = configUnitId ? (unitMap[configUnitId] ?? null) : null;
  const configEntry = configUnitId ? boxState.owned[configUnitId] : undefined;
  const cropTargetUnit = cropUnitId ? (unitMap[cropUnitId] ?? null) : null;

  return (
    <div className="space-y-5 pb-8">
      {/* HERO */}
      <section className="legends-hero rounded-2xl border border-amber-400/35 p-3.5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="ultra-badge rounded-full px-2 py-0.5 text-[10px] sm:text-[11px] font-black uppercase tracking-wider">
                {tUi("db_legends_1b5bjpk")}
              </span>
              <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-sky-200">
                {fullRoster.length} {tUi("persos_3ojwh5f")} {catalogEquips.length}{" "}
                {tUi("equip_4fzmn28")}
              </span>
              <span className="rounded-full border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-amber-200">
                {tUi("saison_pvp_340lv9a")}
                {activeSeason.seasonNumber} {tUi("fin_dans_27pxc44")} {activeSeason.daysRemaining}
                {tUi("j_ryreqxu")}
              </span>
            </div>
            <h1 className="mt-1.5 font-display text-xl sm:text-3xl font-extrabold tracking-tight text-white">
              {tUi("qg_dragon_ball_legends_39pfuu0")}
            </h1>
            <p className="hidden sm:block mt-1 max-w-2xl text-sm text-zinc-300">
              {activeSeason.title} {tUi("auto_actualisee_chaque_sai_8z8l4p1")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dokkan"
              className="inline-flex min-h-9 sm:min-h-10 items-center rounded-xl border border-red-400/40 bg-red-500/15 px-3 text-[11px] sm:text-xs font-bold text-red-200 hover:bg-red-500/25 transition-colors"
            >
              {tUi("dokkan_3gyimi5")}
            </Link>
            {initialAuthenticated ? (
              <span className="inline-flex min-h-9 sm:min-h-10 items-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-2.5 text-[11px] sm:text-xs font-semibold text-emerald-200">
                {syncStatus === "saving" ? "Sync…" : syncStatus === "error" ? "Erreur" : "Sync ✓"}
              </span>
            ) : (
              <Link
                href="/api/auth/login"
                className="inline-flex min-h-9 sm:min-h-10 items-center rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 text-[11px] sm:text-xs font-bold text-amber-100 hover:bg-amber-500/30 transition-colors"
              >
                Discord
              </Link>
            )}
          </div>
        </div>

        {/* KPI strip — 4 compact columns even on phone */}
        <div className="mt-3 grid grid-cols-4 gap-1.5 sm:gap-2">
          <div className="rounded-xl border border-white/10 bg-black/35 px-2 py-1.5 sm:px-3 sm:py-2.5">
            <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-zinc-400">
              {tUi("box_zwdyivp")}
            </div>
            <div className="text-xs sm:text-lg font-black text-white">
              {ownedCount}
              <span className="hidden sm:inline text-xs font-normal text-zinc-400">
                {" "}
                / {fullRoster.length}
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 px-2 py-1.5 sm:px-3 sm:py-2.5">
            <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-zinc-400">
              {tUi("ul_ll_22nutdj")}
            </div>
            <div className="text-xs sm:text-lg font-black text-amber-300">
              {ultraCount}/{llCount}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 px-2 py-1.5 sm:px-3 sm:py-2.5">
            <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-zinc-400">
              {tUi("cap_z_dcmpptk")}
            </div>
            <div className="text-xs sm:text-lg font-black text-sky-300">
              {analysis.abilityBonusPct.toLocaleString()}%
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 px-2 py-1.5 sm:px-3 sm:py-2.5">
            <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-zinc-400">
              {tUi("score_2whtqui")}
            </div>
            <div className="text-xs sm:text-lg font-black text-purple-300">
              {analysis.totalScore.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Main tabs — single-row scrollable on phone */}
        <div className="mt-3 flex overflow-x-auto no-scrollbar gap-1.5 sm:gap-2 pb-0.5">
          {(
            [
              { id: "builder", label: "Équipe" },
              { id: "box", label: `Box (${ownedCount})` },
              { id: "ai", label: "IA & PvP" },
              { id: "summon", label: "Portails ×10" },
              { id: "tierlist", label: "Tier List" },
              { id: "community", label: "Communauté" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 min-h-9 sm:min-h-10 rounded-xl px-3 sm:px-4 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                tab === t.id
                  ? "bg-amber-400 text-zinc-950 shadow-[0_0_20px_rgba(251,191,36,0.4)]"
                  : "border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: TEAM BUILDER (6 CARDS IN 1 ROW ON DESKTOP) */}
      {tab === "builder" && (
        <section className="space-y-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-white/10 bg-zinc-950/80 p-3.5">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <input
                aria-label={tUi("nom_de_ton_equipe_2ykueow")}
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                maxLength={48}
                placeholder={tUi("nom_de_ton_equipe_2ykueow")}
                className="min-h-10 flex-1 min-w-[160px] rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
              {/* Mode Ma Box vs Labo Max (Hors Box — Tout le jeu 14★ Z7 Godly) */}
              <div className="inline-flex rounded-xl border border-amber-400/40 bg-black/60 p-0.5 text-[11px] font-extrabold">
                <button
                  type="button"
                  onClick={() => setMaxStatsMode(false)}
                  className={`rounded-lg px-2.5 py-1.5 cursor-pointer ${
                    !maxStatsMode ? "bg-amber-400 text-zinc-950" : "text-zinc-300"
                  }`}
                >
                  {tUi("ma_box_8dils1b")}
                </button>
                <button
                  type="button"
                  onClick={() => setMaxStatsMode(true)}
                  title={tUi("simule_tous_les_personnage_3hu1xkm")}
                  className={`rounded-lg px-2.5 py-1.5 cursor-pointer ${
                    maxStatsMode
                      ? "bg-purple-500 text-white shadow-[0_0_12px_rgba(168,85,247,0.5)]"
                      : "text-purple-200"
                  }`}
                >
                  {tUi("labo_max_14_z7_38j24fu")}
                </button>
              </div>
              <button
                type="button"
                onClick={saveCurrentTeam}
                className="min-h-10 rounded-xl bg-amber-400 px-3.5 text-xs font-extrabold text-zinc-950 hover:bg-amber-300 cursor-pointer"
              >
                {tUi("sauvegarder_1iz5twh")}
              </button>
              <button
                type="button"
                onClick={autoEquipWholeTeam}
                className="min-h-10 rounded-xl border border-sky-400/45 bg-sky-500/15 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
              >
                {tUi("auto_equiper_zqza8w9")}
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                className="min-h-10 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
              >
                PNG
              </button>
              <button
                type="button"
                onClick={copyShareLink}
                className="min-h-10 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
              >
                {shareCopied ? tUi("copie_1khj516") : tUi("lien_1bfb4bd")}
              </button>
              <button
                type="button"
                onClick={() => setSlots([null, null, null, null, null, null])}
                className="min-h-10 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-semibold text-zinc-300 hover:bg-white/10 cursor-pointer"
              >
                {tUi("vider_1pz2xhv")}
              </button>
            </div>
          </div>

          {/* Smart Missing Slot Auto-Fill Bar (Box vs Best in Game) */}
          {emptySlotCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-purple-400/35 bg-purple-950/25 px-4 py-3">
              <span className="text-xs font-bold text-purple-100">
                {emptySlotCount} {tUi("emplacement_ulwwcxi")}
                {emptySlotCount > 1 ? tUi("s_nvxhlyt") : ""} {tUi("libre_25zhazm")}
                {emptySlotCount > 1 ? tUi("s_nvxhlyt") : ""}{" "}
                {tUi("completer_intelligemment_c_20s1xp6")}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSlots((prev) =>
                      autoFillLegendsMissingSlots(
                        prev,
                        "box",
                        boxState.owned,
                        fullRoster,
                        catalogEquips,
                        maxStatsMode,
                      ),
                    )
                  }
                  className="min-h-9 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-3 text-xs font-extrabold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                >
                  {tUi("completer_avec_ma_box_3jpubkc")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMaxStatsMode(true);
                    setSlots((prev) =>
                      autoFillLegendsMissingSlots(
                        prev,
                        "all",
                        boxState.owned,
                        fullRoster,
                        catalogEquips,
                        true,
                      ),
                    );
                  }}
                  className="min-h-9 rounded-xl bg-purple-500 px-3 text-xs font-extrabold text-white hover:bg-purple-400 cursor-pointer"
                >
                  {tUi("completer_meilleur_du_jeu__1gv87d4")}
                </button>
              </div>
            </div>
          )}

          {/* 6-Per-Row Team Grid — 6 cards per row EVEN ON PHONE! */}
          <div className="grid grid-cols-6 gap-1 sm:gap-2.5">
            {slots.map((uid, idx) => {
              const unit = uid ? unitMap[uid] : null;
              const entry = uid ? effectiveOwned[uid] : undefined;
              const isLeader = idx === 0;
              const isBench = idx >= 3;
              const stars = entry?.stars ?? (unit?.rarity === "ULTRA" ? 5 : 6);
              const stats = unit ? computeLegendsUnitStats(unit, entry, equipMap) : null;
              const equips = entry?.equipments ?? [null, null, null];

              return (
                <div
                  key={idx}
                  onClick={() => {
                    if (typeof window !== "undefined" && window.innerWidth < 640) {
                      if (unit) setConfigUnitId(unit.id);
                      else setActiveSlotPicker(idx);
                    }
                  }}
                  className={`game-tile rounded-lg sm:rounded-xl border flex flex-col justify-between p-1 sm:p-2 ${
                    isLeader
                      ? "border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.28)]"
                      : "border-white/15"
                  }`}
                >
                  {unit && renderArtBackground(unit, true)}
                  {unit && (entry?.zenkai ?? 0) > 0 && (
                    <img
                      src={DBL_ZENKAI_FRAME_ICON}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="pointer-events-none absolute inset-0 z-[1] h-full w-full object-fill opacity-75"
                    />
                  )}

                  {/* Top bar */}
                  <div className="relative z-10 flex items-start justify-between gap-0.5 sm:gap-1">
                    {unit ? (
                      renderOfficialBadges(unit, entry?.zenkai ?? 0)
                    ) : (
                      <span className="rounded bg-black/60 px-1 py-0.5 text-[7px] sm:text-[9px] font-black text-amber-300">
                        {isLeader ? "★" : `#${idx + 1}`}
                      </span>
                    )}
                  </div>

                  {unit && stats ? (
                    <>
                      {/* Mobile ultra-clean bottom bar */}
                      <div className="relative z-10 mt-auto sm:hidden text-center leading-none">
                        <span
                          className={`text-[8px] font-black drop-shadow ${
                            stars > 7 ? "text-rose-400" : "text-amber-300"
                          }`}
                        >
                          {stars > 7 ? `${stars - 7}★R` : `${stars}★`}
                        </span>
                      </div>

                      {/* Desktop rich bottom overlay */}
                      <div className="relative z-10 mt-auto hidden sm:block space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[8px] font-black uppercase ${
                              isLeader
                                ? "bg-amber-400 text-zinc-950"
                                : isBench
                                  ? "bg-zinc-900/90 text-zinc-300 border border-white/15"
                                  : "bg-sky-500/85 text-zinc-950"
                            }`}
                          >
                            {isLeader ? "★ LEAD" : isBench ? `BANC ${idx + 1}` : `CORE ${idx + 1}`}
                          </span>
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => bumpStars(unit, -1)}
                              title={tUi("1_etoile_1gf2yy0")}
                              className="rounded bg-black/70 px-1 text-[9px] font-black text-zinc-300 hover:text-amber-300 cursor-pointer"
                            >
                              −
                            </button>
                            <LegendsStarsRow stars={stars} />
                            <button
                              type="button"
                              onClick={() => bumpStars(unit, 1)}
                              title={tUi("1_etoile_17nv1sy")}
                              className="rounded bg-black/70 px-1 text-[9px] font-black text-zinc-300 hover:text-amber-300 cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setInspectUnitId(unit.id)}
                          title={tUi("ouvrir_la_fiche_complete_c_35nz56u")}
                          className="block w-full truncate text-left text-xs font-extrabold text-white hover:text-amber-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] cursor-pointer"
                        >
                          {unit.name}
                        </button>
                        <div className="truncate text-[9px] font-semibold text-amber-200/90">
                          {unit.episode}
                        </div>

                        {/* Compact Equipment Icons Row */}
                        <div className="flex items-center gap-1 pt-0.5">
                          {[0, 1, 2].map((eIdx) => {
                            const eq = equips[eIdx];
                            const def = eq
                              ? (equipMap[eq.equipId] ?? LEGENDS_EQUIP_MAP[eq.equipId])
                              : null;
                            return (
                              <button
                                key={eIdx}
                                type="button"
                                onClick={() => setConfigUnitId(unit.id)}
                                title={def ? `${def.name} (${eq?.rank})` : "Configurer équipement"}
                                className="relative h-7 w-7 shrink-0 overflow-hidden rounded-md border border-white/25 bg-black/70 hover:border-amber-400 cursor-pointer"
                              >
                                {def?.iconUrl ? (
                                  <img
                                    src={def.iconUrl}
                                    alt={def.name}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <span className="flex h-full w-full items-center justify-center text-[9px] text-zinc-500">
                                    +
                                  </span>
                                )}
                                {eq && (
                                  <span
                                    className={`absolute bottom-0 right-0 px-0.5 text-[7px] font-black leading-tight ${equipRankClass(eq.rank)}`}
                                  >
                                    {eq.rank === "Godly" ? "G" : eq.rank}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                          <div className="ml-auto text-right leading-tight">
                            <div className="text-[9px] font-black text-emerald-300">
                              {fmtStat(stats.hp)}
                            </div>
                            <div className="text-[8px] font-bold text-amber-300">
                              {fmtStat(Math.max(stats.strikeAtk, stats.blastAtk))}
                            </div>
                          </div>
                        </div>

                        {/* Quick action bar */}
                        <div className="flex items-center gap-1 pt-0.5">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => swapSlots(idx, idx - 1)}
                              title={tUi("deplacer_a_gauche_vers_lea_32os7bn")}
                              className="rounded bg-black/75 border border-white/15 px-1 py-0.5 text-[9px] font-bold text-zinc-300 hover:border-amber-400 cursor-pointer"
                            >
                              ◀
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setActiveSlotPicker(idx)}
                            className="flex-1 rounded bg-black/75 border border-white/15 py-0.5 text-[9px] font-bold text-zinc-200 hover:border-amber-400 cursor-pointer"
                          >
                            {tUi("changer_3nbyqnz")}
                          </button>
                          {idx < 5 && (
                            <button
                              type="button"
                              onClick={() => swapSlots(idx, idx + 1)}
                              title={tUi("deplacer_a_droite_2uu25q5")}
                              className="rounded bg-black/75 border border-white/15 px-1 py-0.5 text-[9px] font-bold text-zinc-300 hover:border-amber-400 cursor-pointer"
                            >
                              ▶
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfigUnitId(unit.id)}
                            title={tUi("etoiles_zenkai_equipements_1dmuv8m")}
                            className="rounded bg-black/75 border border-white/15 px-1.5 py-0.5 text-[9px] font-bold text-sky-300 hover:border-sky-400 cursor-pointer"
                          >
                            ⚙
                          </button>
                          <button
                            type="button"
                            onClick={() => setCropUnitId(unit.id)}
                            title={tUi("recadrer_l_illustration_1peq7wh")}
                            className="rounded bg-black/75 border border-white/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 hover:border-amber-400 cursor-pointer"
                          >
                            ✂
                          </button>
                          <button
                            type="button"
                            onClick={() => assignSlot(idx, null)}
                            title={tUi("retirer_1xk0md5")}
                            className="rounded bg-black/75 border border-red-400/30 px-1 py-0.5 text-[9px] font-bold text-red-300 hover:bg-red-500/25 cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveSlotPicker(idx)}
                      className="relative z-10 m-auto flex items-center justify-center rounded-lg border border-dashed border-white/25 bg-black/35 px-1.5 py-2 sm:px-3 sm:py-6 text-[10px] sm:text-[11px] font-bold text-zinc-300 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      +
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="sm:hidden text-[10px] text-center text-zinc-400">
            {tUi("astuce_mobile_touche_une_c_1beud3k")}
          </p>

          {/* Analysis & Saved Teams */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/12 bg-zinc-950/80 p-4 space-y-3 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-white">
                  {tUi("analyse_synergie_couvertur_3g8vf5r")}
                </h2>
                <span className="rounded-full bg-sky-500/20 border border-sky-400/40 px-3 py-0.5 text-xs font-black text-sky-200">
                  {tUi("bonus_capacite_63a1u4f")} {analysis.abilityBonusPct.toLocaleString()} %
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">{tUi("pv_moyen_core_2nqk2t3")}</div>
                  <div className="font-black text-emerald-300">
                    {analysis.avgCoreHp.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">{tUi("atk_moy_core_2rpsxyk")}</div>
                  <div className="font-black text-amber-300">
                    {analysis.avgCoreAtk.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">{tUi("puissance_core_1p40e7e")}</div>
                  <div className="font-black text-sky-300">
                    {analysis.corePower.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">{tUi("buffs_zenkai_39p4pdv")}</div>
                  <div className="font-black text-purple-300">{analysis.zenkaiBuffCount}</div>
                </div>
              </div>

              {/* Official Element Orbs Wheel */}
              <div className="flex flex-wrap items-center gap-2">
                {ALL_ELEMENTS.map((el) => {
                  const count = analysis.elementCounts[el];
                  return (
                    <span
                      key={el}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-black ${
                        count > 0
                          ? "border-white/25 bg-black/50 text-white"
                          : "border-white/8 bg-black/25 text-zinc-500 opacity-55"
                      }`}
                    >
                      <img
                        src={DBL_ELEMENT_ICON[el]}
                        alt={el}
                        referrerPolicy="no-referrer"
                        className="h-5 w-5 object-contain"
                      />
                      ×{count}
                    </span>
                  );
                })}
              </div>

              {analysis.strengths.length > 0 && (
                <ul className="space-y-1 text-xs text-emerald-200">
                  {analysis.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-400 font-black">✓</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              )}
              {analysis.warnings.length > 0 && (
                <ul className="space-y-1 text-xs text-amber-200">
                  {analysis.warnings.map((w, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-amber-400 font-black">!</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* In-Game Core Combat Stats + Zenkai Caps Breakdown */}
              {inGameBuffs.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-purple-300">
                      {tUi("stats_in_game_core_cap_z_c_2m7kppv")}
                    </span>
                    {maxStatsMode && (
                      <span className="rounded bg-purple-500/25 border border-purple-400/50 px-2 py-0.5 text-[10px] font-black text-purple-200">
                        {tUi("mode_labo_max_14_z7_godly_1x9o613")}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {inGameBuffs.map((b) => (
                      <div
                        key={b.unit.id}
                        className="rounded-xl border border-white/10 bg-black/50 p-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-extrabold text-white">
                            {b.isLeader ? "★ " : ""}
                            {b.unit.name}
                          </span>
                          <span className="shrink-0 rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-black text-sky-200">
                            +{b.totalZBonusPct}%
                          </span>
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          {tUi("cap_z_recues_ikjxseh")}{" "}
                          <strong className="text-white">{b.zAbilitiesReceived}/6</strong>{" "}
                          {tUi("caps_zenkai_16iotbz")}{" "}
                          <strong className="text-purple-300">×{b.zenkaiCaps.length}</strong>
                        </div>
                        {b.zenkaiCaps.length > 0 && (
                          <div className="truncate text-[9px] text-purple-200">
                            ⚡ {b.zenkaiCaps.join(" · ")}
                          </div>
                        )}
                        <div className="grid grid-cols-3 gap-1 pt-1 text-[10px] font-bold">
                          <span className="text-emerald-300">
                            {tUi("pv_ycx9q2s")} {fmtStat(b.inGameHp)}
                          </span>
                          <span className="text-amber-300">
                            {tUi("ph_3p0ki6z")} {fmtStat(b.inGameStrikeAtk)}
                          </span>
                          <span className="text-sky-300">
                            {tUi("en_rmmxqch")} {fmtStat(b.inGameBlastAtk)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/12 bg-zinc-950/80 p-4 space-y-2.5">
              <h2 className="text-sm font-extrabold text-white">
                {tUi("equipes_sauvegardees_3elpbkk")}
                {boxState.teams.length})
              </h2>
              {boxState.teams.length === 0 ? (
                <p className="text-xs text-zinc-400">{tUi("clique_sur_sauvegarder_pou_1djr68n")}</p>
              ) : (
                <div className="space-y-1.5">
                  {boxState.teams.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 p-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSlots(t.slotIds);
                          setTeamName(t.name);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="truncate text-xs font-bold text-white">{t.name}</div>
                        <div className="truncate text-[10px] text-zinc-400">
                          {t.slotIds
                            .map((id) => (id ? unitMap[id]?.name.split(" ")[0] : "—"))
                            .join(" · ")}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSavedTeam(t.id)}
                        className="rounded-lg px-2 py-1 text-[10px] font-bold text-red-300 hover:bg-red-500/20 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <GameTeamComparator
            teamA={{
              name: teamName,
              score: analysis.totalScore,
              hp: analysis.avgCoreHp,
              atk: analysis.avgCoreAtk,
              synergyLabel: "Bonus Cap. Z %",
              synergyValue: analysis.abilityBonusPct,
            }}
            teamB={compareTeamSummary}
            savedTeams={boxState.teams}
            selectedCompareId={compareTeamId}
            onSelectCompareId={setCompareTeamId}
          />

          <GameBoxAdvisorStrip
            title={tUi("assistant_priorites_multi__390s49h")}
            items={boxAdvice}
          />

          <GameFarmChecklist game="legends" tasks={farmTasks} />

          <GameTacticalGuide game="legends" />
        </section>
      )}

      {/* TAB 2: MA BOX (6 CARDS PER ROW + VISUAL ASSET FILTERS) */}
      {tab === "box" && (
        <section className="space-y-4">
          <GameBoxStatsDashboard
            totalUnits={fullRoster.length}
            ownedCount={ownedCount}
            sagaProgress={sagaProgress}
            onExportJson={handleExportBoxJson}
            onImportJson={handleImportBoxJson}
            onBulkAddVisible={handleBulkAddVisible}
            visibleCount={Math.min(visibleCount, filteredBox.length)}
          />
          {/* Pro Visual Filter Panel — compact & collapsible on phone */}
          <div className="rounded-2xl border border-white/12 bg-zinc-950/85 p-3 sm:p-4 space-y-2.5 sm:space-y-3">
            {/* Row 1: Search + Mobile Filters Toggle + Sort + Reset */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <input
                aria-label={tUi("rechercher_p0_persos_14k6sc3", { p0: fullRoster.length })}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tUi("rechercher_p0_persos_14k6sc3", { p0: fullRoster.length })}
                className="min-h-9 sm:min-h-10 flex-1 min-w-[140px] rounded-xl border border-white/15 bg-black/60 px-3 text-xs sm:text-sm text-white focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((v) => !v)}
                className="sm:hidden min-h-9 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 text-xs font-bold text-amber-200 cursor-pointer"
              >
                {tUi("filtres_a0qzksq")}
                {activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}{" "}
                {mobileFiltersOpen ? "▴" : "▾"}
              </button>
              <select
                aria-label={tUi("a11y_select_field")}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as LegendsSortKey)}
                className="min-h-9 sm:min-h-10 rounded-xl border border-white/15 bg-black/60 px-2.5 text-[11px] sm:text-xs font-bold text-amber-200"
              >
                <option value="recent">{tUi("recents_1gcbqkv")}</option>
                <option value="power">{tUi("puissance_r1etre9")}</option>
                <option value="rarity">{tUi("rarete_22a9ioz")}</option>
                <option value="owned">{tUi("box_d_abord_311dphg")}</option>
                <option value="name">{tUi("nom_a_z_1vvj83r")}</option>
              </select>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-9 sm:min-h-10 rounded-xl border border-rose-400/40 bg-rose-500/15 px-2.5 text-[11px] sm:text-xs font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                >
                  ✕ ({activeFilterCount})
                </button>
              )}
            </div>

            {/* Quick Search Chips */}
            <div className="flex overflow-x-auto no-scrollbar items-center gap-1.5">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                {tUi("acces_rapide_36dl8eh")}
              </span>
              {[
                "Goku",
                "Vegeta",
                "Gohan",
                "Beast",
                "Broly",
                "Gogeta",
                "Vegetto",
                "Freezer",
                "Boo",
                "UI",
                "SSJ4",
                "DAIMA",
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() =>
                    setSearch((cur) => (cur.toLowerCase() === chip.toLowerCase() ? "" : chip))
                  }
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                    search.toLowerCase() === chip.toLowerCase()
                      ? "border-amber-400 bg-amber-400 text-zinc-950"
                      : "border-white/12 bg-white/5 text-zinc-300 hover:border-amber-400/50"
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>

            <div
              className={`${mobileFiltersOpen ? "space-y-2.5" : "hidden sm:block sm:space-y-3"}`}
            >
              {/* Row 2: Clickable Official Element Orbs + Official Rarity Badges */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mr-1">
                    {tUi("element_1gtuyo7")}
                  </span>
                  {ALL_ELEMENTS.map((el) => {
                    const active = selectedElems.includes(el);
                    return (
                      <button
                        key={el}
                        type="button"
                        onClick={() => toggleElemFilter(el)}
                        title={tUi("filtrer_par_p0_lnunvq4", { p0: el })}
                        className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all cursor-pointer ${
                          active
                            ? "border-amber-400 bg-amber-400/20 scale-110 shadow-[0_0_12px_rgba(251,191,36,0.5)]"
                            : "border-white/15 bg-black/50 opacity-70 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={DBL_ELEMENT_ICON[el]}
                          alt={el}
                          referrerPolicy="no-referrer"
                          className="h-6 w-6 object-contain"
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="h-6 w-px bg-white/10 hidden sm:block" />

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mr-1">
                    {tUi("rarete_1cwuxjx")}
                  </span>
                  {ALL_RARITIES.map((rar) => {
                    const active = selectedRarities.includes(rar);
                    return (
                      <button
                        key={rar}
                        type="button"
                        onClick={() => toggleRarityFilter(rar)}
                        title={tUi("filtrer_p0_37ipyjl", { p0: rar })}
                        className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 transition-all cursor-pointer ${
                          active
                            ? "border-amber-400 bg-amber-400/20 shadow-[0_0_12px_rgba(251,191,36,0.35)]"
                            : "border-white/15 bg-black/50 opacity-75 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={DBL_RARITY_ICON[rar]}
                          alt={rar}
                          referrerPolicy="no-referrer"
                          className="h-4 w-auto object-contain"
                        />
                        {rar === "LL" && (
                          <img
                            src={DBL_LF_BANNER_ICON}
                            alt={tUi("lf_2wclrqr")}
                            referrerPolicy="no-referrer"
                            className="h-3 w-auto object-contain"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 3: Saga + Tag + Quick Mechanics Chips */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={tUi("a11y_select_field")}
                  value={filterEpisode}
                  onChange={(e) => setFilterEpisode(e.target.value)}
                  className="min-h-9 rounded-xl border border-white/15 bg-black/60 px-3 text-xs font-semibold text-zinc-200"
                >
                  <option value="ALL">
                    {tUi("toutes_les_sagas_l167zlq")}
                    {catalogEpisodes.length})
                  </option>
                  {catalogEpisodes.map((ep) => (
                    <option key={ep} value={ep}>
                      {ep}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setTagsPanelOpen((v) => !v)}
                  className={`min-h-9 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                    selectedTags.length > 0 || tagsPanelOpen
                      ? "border-amber-400 bg-amber-500/20 text-amber-100"
                      : "border-white/15 bg-black/60 text-zinc-200"
                  }`}
                >
                  {tUi("tags_9avumpz")}
                  {catalogTags.length}){selectedTags.length > 0 ? ` · ${selectedTags.length}` : ""}{" "}
                  {tagsPanelOpen ? "▴" : "▾"}
                </button>

                <button
                  type="button"
                  onClick={() => setOnlyZenkai((v) => !v)}
                  className={`min-h-9 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                    onlyZenkai
                      ? "border-purple-400 bg-purple-500/25 text-purple-100"
                      : "border-white/15 bg-black/50 text-zinc-300"
                  }`}
                >
                  {tUi("zenkai_3h2g933")}
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyTagSwitch((v) => !v)}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                    onlyTagSwitch
                      ? "border-sky-400 bg-sky-500/25 text-sky-100"
                      : "border-white/15 bg-black/50 text-zinc-300"
                  }`}
                >
                  <img
                    src={DBL_TAG_CHANGE_ICON}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-3.5 w-3.5 object-contain"
                  />
                  {tUi("tag_switch_lvkypb8")}
                </button>
                <button
                  type="button"
                  onClick={() => setOnlySeasonBoost((v) => !v)}
                  className={`min-h-9 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                    onlySeasonBoost
                      ? "border-amber-400 bg-amber-500/25 text-amber-100"
                      : "border-white/15 bg-black/50 text-zinc-300"
                  }`}
                >
                  {tUi("boost_saison_39od5dy")}
                </button>
                {catalogTraits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTraitsPanelOpen((v) => !v)}
                    className={`min-h-9 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                      selectedTraits.length > 0 || traitsPanelOpen
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                        : "border-white/15 bg-black/60 text-zinc-200"
                    }`}
                  >
                    {tUi("mecaniques_39lukfj")}{" "}
                    {selectedTraits.length > 0 ? `(${selectedTraits.length})` : ""}{" "}
                    {traitsPanelOpen ? "▴" : "▾"}
                  </button>
                )}

                <div className="ml-auto inline-flex rounded-xl border border-white/15 bg-black/50 p-0.5 text-[11px] font-bold">
                  {(
                    [
                      { id: "all", label: "Tous" },
                      { id: "owned", label: `Box (${ownedCount})` },
                      { id: "missing", label: "Manquants" },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setOwnedFilter(o.id)}
                      className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                        ownedFilter === o.id ? "bg-amber-400 text-zinc-950" : "text-zinc-300"
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Checked Tags Chips */}
              {selectedTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedTags.map((tg) => (
                    <button
                      key={tg}
                      type="button"
                      onClick={() => toggleTagFilter(tg)}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-100 hover:bg-amber-500/30 cursor-pointer"
                    >
                      <span>✓ {tg}</span>
                      <span className="text-amber-300">✕</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Active Checked Traits Chips */}
              {selectedTraits.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedTraits.map((tr) => (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => toggleTraitFilter(tr)}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/30 cursor-pointer"
                    >
                      <span>⚡ {tr}</span>
                      <span className="text-emerald-300">✕</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Multi-select Checkable Combat Mechanics Drawer (42 official traits) */}
              {traitsPanelOpen && catalogTraits.length > 0 && (
                <div className="rounded-xl border border-emerald-400/30 bg-black/60 p-3 space-y-2">
                  <div className="text-[11px] font-bold text-emerald-200">
                    {tUi("mecaniques_de_combat_offic_2yqz3ci")}
                    {catalogTraits.length}
                    {tUi("coche_une_ou_plusieurs_mec_bnhvst5")}
                  </div>
                  <div className="max-h-44 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 pr-1">
                    {catalogTraits.map((tr) => {
                      const checked = selectedTraits.includes(tr);
                      return (
                        <label
                          key={tr}
                          className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                            checked
                              ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                              : "border-white/10 bg-zinc-900/80 text-zinc-300 hover:border-white/25"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleTraitFilter(tr)}
                            className="accent-emerald-400"
                          />
                          <span className="truncate">{tr}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Multi-select Checkable Tags Drawer */}
              {tagsPanelOpen && (
                <div className="rounded-xl border border-amber-400/30 bg-black/60 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      aria-label={tUi("filtrer_les_tags_saiyan_fu_8rewtiv")}
                      type="search"
                      value={tagSearch}
                      onChange={(e) => setTagSearch(e.target.value)}
                      placeholder={tUi("filtrer_les_tags_saiyan_fu_8rewtiv")}
                      className="min-h-8 flex-1 min-w-[160px] rounded-lg border border-white/15 bg-zinc-900 px-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                    <div className="inline-flex rounded-lg border border-white/15 bg-zinc-900 p-0.5 text-[10px] font-extrabold">
                      <button
                        type="button"
                        onClick={() => setTagMatchMode("all")}
                        className={`rounded px-2 py-1 cursor-pointer ${
                          tagMatchMode === "all" ? "bg-amber-400 text-zinc-950" : "text-zinc-300"
                        }`}
                      >
                        {tUi("et_tous_1e859ek")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTagMatchMode("any")}
                        className={`rounded px-2 py-1 cursor-pointer ${
                          tagMatchMode === "any" ? "bg-amber-400 text-zinc-950" : "text-zinc-300"
                        }`}
                      >
                        {tUi("ou_au_moins_1_23tbnij")}
                      </button>
                    </div>
                  </div>
                  <div className="max-h-44 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 pr-1">
                    {catalogTags
                      .filter(
                        (tg) =>
                          !tagSearch.trim() ||
                          tg.toLowerCase().includes(tagSearch.trim().toLowerCase()),
                      )
                      .map((tg) => {
                        const checked = selectedTags.includes(tg);
                        return (
                          <label
                            key={tg}
                            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                              checked
                                ? "border-amber-400 bg-amber-500/20 text-amber-100"
                                : "border-white/10 bg-zinc-900/80 text-zinc-300 hover:border-white/25"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTagFilter(tg)}
                              className="accent-amber-400"
                            />
                            <span className="truncate">{tg}</span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] sm:text-xs text-zinc-400 px-1">
            <span>
              <strong className="text-white">{Math.min(visibleCount, filteredBox.length)}</strong> /{" "}
              <strong className="text-white">{filteredBox.length}</strong>{" "}
              {tUi("combattants_3bluph7")}
            </span>
            <span className="text-[10px] sm:text-[11px] text-zinc-500">
              <span className="sm:hidden">{tUi("touche_une_carte_pour_box__2tgknvj")}</span>
              <span className="hidden sm:inline">{tUi("clique_sur_box_etoiles_equ_2mgejbk")}</span>
            </span>
          </div>

          {/* 12-Per-Row Square Grid on PC (6-Per-Row on Phone) */}
          <div className="grid grid-cols-6 lg:grid-cols-12 gap-1 sm:gap-1.5">
            {filteredBox.slice(0, visibleCount).map((unit) => {
              const entry = boxState.owned[unit.id];
              const isOwned = Boolean(entry);
              const seasonBoost = getLegendsSeasonBoost(unit, activeSeason);

              return (
                <div
                  key={unit.id}
                  onClick={() => setConfigUnitId(unit.id)}
                  title={`${unit.name} · ${unit.episode}${seasonBoost.tier !== "Standard" ? ` · ${seasonBoost.tier}` : ""}`}
                  className={`game-tile rounded-lg sm:rounded-xl border flex flex-col justify-between p-1 cursor-pointer ${
                    isOwned
                      ? "border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.3)]"
                      : "border-white/12 opacity-90 hover:border-amber-400/50"
                  }`}
                >
                  {renderArtBackground(unit, false)}
                  {(entry?.zenkai ?? 0) > 0 && (
                    <img
                      src={DBL_ZENKAI_FRAME_ICON}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="pointer-events-none absolute inset-0 z-[1] h-full w-full object-fill opacity-75"
                    />
                  )}

                  {/* Top: Official Rarity + Official Element Orb */}
                  <div className="relative z-10 flex items-start justify-between gap-0.5">
                    {renderOfficialBadges(unit, entry?.zenkai ?? 0)}
                  </div>

                  {/* Compact Bottom Overlay for 12-per-row PC & 6-per-row Phone */}
                  <div className="relative z-10 mt-auto space-y-0.5">
                    {seasonBoost.tier === "Vedette" && (
                      <div className="inline-block rounded bg-amber-400/90 px-1 py-0 text-[7px] font-black text-zinc-950 leading-tight">
                        {tUi("boost_1vdh6qj")}
                      </div>
                    )}
                    <div className="truncate text-[9px] font-extrabold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-tight">
                      {unit.name}
                    </div>
                    <div className="flex items-center justify-between gap-0.5">
                      {entry ? (
                        <span
                          className={`text-[8px] font-black drop-shadow ${
                            entry.stars > 7 ? "text-rose-400" : "text-amber-300"
                          }`}
                        >
                          {entry.stars > 7 ? `${entry.stars - 7}★R` : `${entry.stars}★`}
                        </span>
                      ) : (
                        <span className="text-[8px] font-semibold text-zinc-400">—</span>
                      )}
                      <div
                        className="flex items-center gap-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => toggleOwned(unit)}
                          title={isOwned ? "Retirer de Ma Box" : "Ajouter à Ma Box"}
                          className={`rounded px-1 py-0.5 text-[8px] font-black leading-none cursor-pointer ${
                            isOwned
                              ? "bg-emerald-500 text-zinc-950"
                              : "bg-black/75 border border-white/20 text-zinc-200 hover:border-amber-400"
                          }`}
                        >
                          {isOwned ? "✓" : "+"}
                        </button>
                        <button
                          type="button"
                          onClick={() => quickAddToTeam(unit.id)}
                          title={tUi("ajouter_a_l_equipe_3vlsfr1")}
                          className="hidden sm:inline rounded bg-black/75 border border-purple-400/45 px-1 py-0.5 text-[8px] font-black text-purple-200 leading-none hover:bg-purple-500/30 cursor-pointer"
                        >
                          {tUi("eq_2r7tm85")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectUnitId(unit.id)}
                          title={tUi("fiche_complete_3dxw9cu")}
                          className="hidden sm:inline rounded bg-black/75 border border-sky-400/45 px-1 py-0.5 text-[8px] font-black text-sky-200 leading-none hover:bg-sky-500/30 cursor-pointer"
                        >
                          {tUi("i_187pm4a")}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {visibleCount < filteredBox.length && (
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="min-h-11 rounded-xl border border-amber-400/50 bg-amber-500/15 px-5 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
              >
                {tUi("afficher_11d0qiu")}
                {Math.min(PAGE_SIZE, filteredBox.length - visibleCount)} (
                {filteredBox.length - visibleCount} {tUi("restants_3rbvzb0")}
              </button>
              <button
                type="button"
                onClick={() => setVisibleCount(filteredBox.length)}
                className="min-h-11 rounded-xl border border-white/20 bg-white/5 px-4 text-xs font-bold text-zinc-200 hover:bg-white/10 cursor-pointer"
              >
                {tUi("tout_afficher_15cp699")}
                {filteredBox.length})
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: IA OPTIMISEUR */}
      {tab === "ai" && (
        <section className="space-y-5">
          <div className="rounded-2xl border border-purple-400/35 bg-zinc-950/85 p-5 space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-white">
                {tUi("optimiseur_ia_dragon_ball__2m3t3xh")}
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                {tUi("calcule_la_meilleure_equip_2njl2hp")}
                {ownedCount} {tUi("unites_et_selectionne_auto_243y90v")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex rounded-xl border border-amber-400/40 bg-black/60 p-0.5 text-[11px] font-extrabold">
                <button
                  type="button"
                  onClick={() => setAiScope("box")}
                  className={`rounded-lg px-2.5 py-1.5 cursor-pointer ${
                    aiScope === "box" ? "bg-amber-400 text-zinc-950" : "text-zinc-300"
                  }`}
                >
                  {tUi("depuis_ma_box_3ua4n85")}
                </button>
                <button
                  type="button"
                  onClick={() => setAiScope("all")}
                  className={`rounded-lg px-2.5 py-1.5 cursor-pointer ${
                    aiScope === "all" ? "bg-purple-500 text-white" : "text-purple-200"
                  }`}
                >
                  {tUi("tout_le_jeu_14_z7_max_3nz87nn")}
                </button>
              </div>
              {(
                [
                  { id: "balanced", label: "Méta PvP Équilibré" },
                  { id: "synergy", label: "Bonus Capacité Z Max" },
                  { id: "zenkai", label: "Focus Buffs Zenkai" },
                  { id: "leader", label: "Autour d'un Leader" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAiMode(m.id)}
                  className={`min-h-10 rounded-xl px-4 text-xs font-bold cursor-pointer ${
                    aiMode === m.id
                      ? "bg-purple-500 text-white shadow-[0_0_20px_rgba(168,85,247,0.45)]"
                      : "border border-white/15 bg-white/5 text-zinc-200"
                  }`}
                >
                  {m.label}
                </button>
              ))}
              {aiMode === "leader" && (
                <select
                  aria-label={tUi("a11y_select_field")}
                  value={aiForcedLeader}
                  onChange={(e) => setAiForcedLeader(e.target.value)}
                  className="min-h-10 max-w-xs rounded-xl border border-purple-400/40 bg-black/60 px-3 text-xs font-bold text-purple-200"
                >
                  {fullRoster.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.rarity} {u.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={runAi}
                className="min-h-10 rounded-xl bg-amber-400 px-5 text-xs font-black text-zinc-950 hover:bg-amber-300 cursor-pointer"
              >
                {tUi("lancer_l_ia_2v0al2z")}
              </button>
            </div>
          </div>

          {aiResult && (
            <div className="rounded-2xl border border-amber-400/40 bg-zinc-950/90 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    {aiResult.usedFullRosterFallback
                      ? tUi("mode_simulation_ajoute_6_p_3vixwxj")
                      : tUi("calcule_exclusivement_depu_1infade")}
                  </div>
                  <div className="mt-1 text-base font-extrabold text-white">
                    {tUi("bonus_capacite_63a1u4f")}{" "}
                    {aiResult.analysis.abilityBonusPct.toLocaleString()} {tUi("score_2fzntcd")}{" "}
                    {aiResult.analysis.totalScore.toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={applyAiTeam}
                  className="min-h-10 rounded-xl bg-emerald-400 px-4 text-xs font-black text-zinc-950 hover:bg-emerald-300 cursor-pointer"
                >
                  {tUi("charger_dans_le_team_build_2xeix2n")}
                </button>
              </div>

              <div className="grid grid-cols-6 gap-1 sm:gap-2.5">
                {aiResult.slotIds.map((id, i) => {
                  const u = unitMap[id];
                  if (!u) return null;
                  const recEq = aiResult.recommendedEquips[id] ?? [];
                  return (
                    <div
                      key={id}
                      className="game-tile rounded-xl border border-white/15 p-2 flex flex-col justify-between"
                    >
                      {renderArtBackground(u, true)}
                      <div className="relative z-10 flex items-start justify-between">
                        {renderOfficialBadges(u, boxState.owned[id]?.zenkai ?? 0)}
                      </div>
                      <div className="relative z-10 mt-auto space-y-1">
                        <span className="rounded bg-amber-400/90 px-1 py-0.5 text-[8px] font-black text-zinc-950">
                          {i === 0 ? "★ LEADER" : i < 3 ? `CORE #${i + 1}` : `BANC #${i + 1}`}
                        </span>
                        <div className="truncate text-xs font-extrabold text-white">{u.name}</div>
                        <div className="flex gap-1">
                          {recEq.map((eq, ei) => {
                            const d = equipMap[eq.equipId] ?? LEGENDS_EQUIP_MAP[eq.equipId];
                            return d?.iconUrl ? (
                              <img
                                key={ei}
                                src={d.iconUrl}
                                alt={d.name}
                                title={d.name}
                                referrerPolicy="no-referrer"
                                className="h-5 w-5 rounded border border-white/25 object-cover"
                              />
                            ) : null;
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <ul className="space-y-1 text-xs text-zinc-200">
                {aiResult.reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-amber-400 font-black">▸</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* PVP COUNTER-TEAM MATCHUP ENGINE */}
          <div className="rounded-2xl border border-rose-400/35 bg-zinc-950/85 p-5 space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-extrabold text-white">
                  {tUi("mode_contre_equipe_pvp_mat_2y3p1fv")}
                </h2>
                <p className="text-xs text-zinc-400">{tUi("choisis_le_trio_adverse_qu_3r90l0q")}</p>
              </div>
              <button
                type="button"
                onClick={runCounterAi}
                className="min-h-10 rounded-xl bg-rose-500 px-4 text-xs font-black text-white hover:bg-rose-400 cursor-pointer"
              >
                {tUi("generer_la_contre_equipe_1ozxall")}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[0, 1, 2].map((eIdx) => (
                <select
                  aria-label={tUi("a11y_select_field")}
                  key={eIdx}
                  value={enemyTrio[eIdx] ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEnemyTrio((prev) => {
                      const next = [...prev];
                      next[eIdx] = val;
                      return next;
                    });
                  }}
                  className="min-h-10 rounded-xl border border-rose-400/35 bg-black/60 px-3 text-xs font-bold text-white"
                >
                  <option value="">
                    {tUi("adversaire_1dh8nc2")}
                    {eIdx + 1} —
                  </option>
                  {fullRoster.map((u) => (
                    <option key={u.id} value={u.id}>
                      [{u.element}] {u.rarity} {u.name}
                    </option>
                  ))}
                </select>
              ))}
            </div>

            {counterResult && (
              <div className="space-y-3 rounded-xl border border-white/10 bg-black/45 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-emerald-300">
                    {tUi("contre_equipe_prete_bonus__1i10tge")}{" "}
                    {counterResult.analysis.abilityBonusPct.toLocaleString()} %
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSlots(counterResult.slotIds);
                      setTeamName("Contre-Équipe PvP IA");
                      setTab("builder");
                    }}
                    className="rounded-lg bg-emerald-400 px-3 py-1 text-xs font-black text-zinc-950 cursor-pointer"
                  >
                    {tUi("charger_dans_le_builder_398bbhx")}
                  </button>
                </div>
                <ul className="space-y-1 text-xs text-zinc-200">
                  {counterResult.reasons.map((r, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-rose-400 font-black">⚔</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 4: SUMMON SIMULATOR */}
      {tab === "summon" && (
        <GameSummonSimulator
          game="legends"
          pool={summonPool}
          onAddPullsToBox={handleAddSummonPulls}
        />
      )}

      {/* TAB 5: TIER LIST BUILDER */}
      {tab === "tierlist" && <GameTierListBuilder game="legends" units={tierListUnits} />}

      {/* TAB 6: COMMUNITY GALLERY & BOX LEADERBOARD */}
      {tab === "community" && (
        <GameCommunityPanel
          game="legends"
          unitLookup={unitMap}
          onLoadTeam={(t) => {
            setSlots(t.slotIds);
            setTeamName(t.name);
            setTab("builder");
          }}
        />
      )}

      {/* UNIT CONFIG MODAL (Stars, Zenkai, Arts Boost, 3 Official Equipments) */}
      {configUnit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setConfigUnitId(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-amber-400/45 bg-zinc-950 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const entry = configEntry ?? {
                stars: configUnit.rarity === "ULTRA" ? 5 : 6,
                zenkai: 0,
                artsBoost: false,
                equipments: [null, null, null],
              };
              const stats = computeLegendsUnitStats(configUnit, entry, equipMap);
              const equips = entry.equipments ?? [null, null, null];
              const compatEquips = catalogEquips
                .filter((eq) => isEquipmentCompatible(eq, configUnit))
                .slice(0, 80);

              return (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={DBL_ELEMENT_ICON[configUnit.element]}
                        alt={configUnit.element}
                        referrerPolicy="no-referrer"
                        className="h-7 w-7 shrink-0 object-contain"
                      />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-extrabold text-white">
                          {configUnit.name}
                        </h3>
                        <p className="truncate text-[11px] text-amber-200">
                          {configUnit.episode} · {configUnit.dblCode ?? configUnit.rarity}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfigUnitId(null)}
                      className="rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-400 hover:bg-white/10 cursor-pointer"
                    >
                      {tUi("fermer_1s9v45m")}
                    </button>
                  </div>

                  {/* Quick Actions Row inside Config Modal (especially handy on mobile!) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleOwned(configUnit)}
                      className={`min-h-9 flex-1 rounded-xl px-3 text-xs font-extrabold cursor-pointer ${
                        configEntry
                          ? "bg-emerald-500 text-zinc-950"
                          : "border border-amber-400/50 bg-amber-500/20 text-amber-200"
                      }`}
                    >
                      {configEntry
                        ? tUi("dans_ma_box_retirer_1dqebvj")
                        : tUi("ajouter_a_ma_box_t2x9suf")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        quickAddToTeam(configUnit.id);
                        setConfigUnitId(null);
                      }}
                      className="min-h-9 rounded-xl border border-purple-400/45 bg-purple-500/20 px-3 text-xs font-bold text-purple-200 cursor-pointer"
                    >
                      {tUi("equipe_2iv9q31")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const id = configUnit.id;
                        setConfigUnitId(null);
                        setInspectUnitId(id);
                      }}
                      className="min-h-9 rounded-xl border border-sky-400/45 bg-sky-500/15 px-2.5 text-xs font-bold text-sky-200 cursor-pointer"
                    >
                      {tUi("fiche_1cfjiw4")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const id = configUnit.id;
                        setConfigUnitId(null);
                        setCropUnitId(id);
                      }}
                      className="min-h-9 rounded-xl border border-white/20 bg-white/5 px-2.5 text-xs font-bold text-amber-300 cursor-pointer"
                    >
                      {tUi("recadrer_2wzg6zu")}
                    </button>
                  </div>

                  {/* Live Dynamic Stats */}
                  <div className="grid grid-cols-4 gap-2 rounded-xl border border-white/10 bg-black/50 p-2.5 text-center">
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">{tUi("pv_ycx9q2s")}</div>
                      <div className="text-xs font-black text-emerald-300">
                        {stats.hp.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">
                        {tUi("atk_ph_kuk83mi")}
                      </div>
                      <div className="text-xs font-black text-amber-300">
                        {stats.strikeAtk.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">
                        {tUi("atk_en_1qre1jk")}
                      </div>
                      <div className="text-xs font-black text-sky-300">
                        {stats.blastAtk.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">
                        {tUi("def_moy_sb100zr")}
                      </div>
                      <div className="text-xs font-black text-purple-300">
                        {Math.round((stats.strikeDef + stats.blastDef) / 2).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* Stars + Zenkai + Arts Boost (only editable once in user's Box) */}
                  {!configEntry && (
                    <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold text-amber-200">
                      {tUi("ce_personnage_n_est_pas_en_ihlxv99")}{" "}
                      <strong>{tUi("ajouter_a_ma_box_1vvuyae")}</strong>{" "}
                      {tUi("ci_dessus_pour_enregistrer_1qc5128")}
                    </div>
                  )}
                  <div
                    className={`space-y-3 rounded-xl border border-white/10 bg-black/40 p-3.5 ${
                      !configEntry ? "opacity-55 pointer-events-none" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-zinc-200">
                        {tUi("etoiles_1_a_14_3f520a6")}
                      </span>
                      <span
                        className={`font-black ${
                          entry.stars > 7 ? "text-rose-400" : "text-amber-300"
                        }`}
                      >
                        {entry.stars > 7
                          ? `${entry.stars - 7}★ Rouge (${entry.stars}★)`
                          : `${entry.stars}★`}
                      </span>
                    </div>
                    <input
                      aria-label={tUi("a11y_input_field")}
                      type="range"
                      min={1}
                      max={14}
                      value={entry.stars}
                      onChange={(e) => patchOwned(configUnit.id, { stars: Number(e.target.value) })}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      {configUnit.zenkaiEligible ? (
                        <label className="flex items-center gap-2 text-purple-200 font-bold">
                          <span>{tUi("eveil_zenkai_qx2kmtz")}</span>
                          <select
                            value={entry.zenkai}
                            onChange={(e) =>
                              patchOwned(configUnit.id, { zenkai: Number(e.target.value) })
                            }
                            className="rounded-lg border border-purple-400/40 bg-zinc-900 px-2.5 py-1 text-xs font-bold text-purple-200"
                          >
                            {[0, 1, 2, 3, 4, 5, 6, 7].map((z) => (
                              <option key={z} value={z}>
                                {z === 0 ? "Aucun" : `Zenkai ${z}`}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <span className="text-[11px] text-zinc-500">
                          {tUi("pas_d_eveil_zenkai_ja6rwke")}
                        </span>
                      )}
                      <label className="inline-flex items-center gap-1.5 text-zinc-200 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(entry.artsBoost)}
                          onChange={(e) =>
                            patchOwned(configUnit.id, { artsBoost: e.target.checked })
                          }
                          className="accent-sky-400"
                        />
                        {tUi("arts_boost_99_1pw6if8")}
                      </label>
                    </div>
                  </div>

                  {/* 3 Official Equipments */}
                  <div className="space-y-2 rounded-xl border border-white/10 bg-black/40 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-white">
                        {tUi("equipements_qjv4kmr")}
                        {compatEquips.length} {tUi("compatibles_327jioq")}
                      </span>
                      <button
                        type="button"
                        onClick={() => autoEquipUnit(configUnit)}
                        className="rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                      >
                        {tUi("auto_equiper_ia_34cw3ol")}
                      </button>
                    </div>

                    {[0, 1, 2].map((sIdx) => {
                      const curSlot = equips[sIdx];
                      const curDef = curSlot
                        ? (equipMap[curSlot.equipId] ?? LEGENDS_EQUIP_MAP[curSlot.equipId])
                        : null;
                      return (
                        <div key={sIdx} className="flex items-center gap-2">
                          <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-white/20 bg-zinc-900">
                            {curDef?.iconUrl ? (
                              <img
                                src={curDef.iconUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center text-[10px] text-zinc-500">
                                #{sIdx + 1}
                              </span>
                            )}
                          </div>
                          <select
                            aria-label={tUi("a11y_select_field")}
                            value={curSlot?.equipId ?? ""}
                            onChange={(e) => {
                              const eqId = e.target.value;
                              if (!eqId) setEquipSlot(configUnit.id, sIdx, null);
                              else
                                setEquipSlot(configUnit.id, sIdx, {
                                  equipId: eqId,
                                  rank: curSlot?.rank ?? "Godly",
                                });
                            }}
                            className="min-w-0 flex-1 rounded-lg border border-white/15 bg-zinc-900 px-2 py-1.5 text-xs text-white"
                          >
                            <option value="">
                              {tUi("emplacement_v66no0b")}
                              {sIdx + 1} {tUi("vide_1i61bon")}
                            </option>
                            {compatEquips.map((eq) => (
                              <option key={eq.id} value={eq.id}>
                                [{eq.grade}] {eq.name}
                              </option>
                            ))}
                          </select>
                          {curSlot && (
                            <select
                              aria-label={tUi("a11y_select_field")}
                              value={curSlot.rank}
                              onChange={(e) =>
                                setEquipSlot(configUnit.id, sIdx, {
                                  equipId: curSlot.equipId,
                                  rank: e.target.value as LegendsEquipRank,
                                })
                              }
                              className="rounded-lg border border-amber-400/40 bg-zinc-900 px-2 py-1.5 text-xs font-bold text-amber-300"
                            >
                              {EQUIP_RANKS.map((rk) => (
                                <option key={rk} value={rk}>
                                  {rk}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* SLOT PICKER MODAL */}
      {activeSlotPicker !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setActiveSlotPicker(null)}
        >
          <div
            className="max-h-[86vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-amber-400/40 bg-zinc-950 p-4 flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white">
                {tUi("choisir_un_combattant_39822oz")}
                {activeSlotPicker === 0 ? "Leader Slot" : `Slot #${activeSlotPicker + 1}`})
              </h3>
              <button
                type="button"
                onClick={() => setActiveSlotPicker(null)}
                className="rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-400 hover:bg-white/10 cursor-pointer"
              >
                {tUi("fermer_1s9v45m")}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                aria-label={tUi("rechercher_par_nom_code_db_309hbws")}
                type="search"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder={tUi("rechercher_par_nom_code_db_309hbws")}
                className="min-h-10 flex-1 rounded-xl border border-white/15 bg-black/60 px-3 text-xs text-white focus:border-amber-400 focus:outline-none"
              />
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pickerOnlyOwned}
                  onChange={(e) => setPickerOnlyOwned(e.target.checked)}
                  className="accent-amber-400"
                />
                {tUi("ma_box_uniquement_37uu0sc")}
              </label>
            </div>

            {/* Dual Suggestions: Best in My Box vs Best in Game (even if not owned!) */}
            {pickerSuggestions && !pickerSearch.trim() && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/45 p-2.5">
                <div className="space-y-1.5">
                  <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                    {tUi("meilleurs_dans_ma_box_3kq1ie2")}
                  </div>
                  {pickerSuggestions.bestFromBox.length === 0 ? (
                    <p className="text-[10px] text-zinc-500">
                      {tUi("ajoute_des_persos_dans_ta__32s965g")}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {pickerSuggestions.bestFromBox.slice(0, 3).map((s) => (
                        <button
                          key={s.unitId}
                          type="button"
                          onClick={() => assignSlot(activeSlotPicker, s.unitId)}
                          className="flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2 py-1 text-left hover:bg-emerald-500/20 cursor-pointer"
                        >
                          {s.imageUrl && (
                            <img
                              src={s.imageUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="h-6 w-6 rounded object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="truncate max-w-[120px] text-[10px] font-bold text-white">
                              {s.name}
                            </div>
                            <div className="truncate max-w-[120px] text-[8px] text-emerald-200">
                              {s.reason}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-black uppercase tracking-wider text-purple-300">
                    {tUi("meilleurs_du_jeu_hors_box__28vx3rg")}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {pickerSuggestions.bestInGame.slice(0, 3).map((s) => (
                      <button
                        key={s.unitId}
                        type="button"
                        onClick={() => assignSlot(activeSlotPicker, s.unitId)}
                        className="flex items-center gap-1.5 rounded-lg border border-purple-400/35 bg-purple-500/10 px-2 py-1 text-left hover:bg-purple-500/20 cursor-pointer"
                      >
                        {s.imageUrl && (
                          <img
                            src={s.imageUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-6 w-6 rounded object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="truncate max-w-[120px] text-[10px] font-bold text-white">
                            {s.name}
                          </div>
                          <div className="truncate max-w-[120px] text-[8px] text-purple-200">
                            {s.owned ? tUi("box_30zlnvi") : tUi("hors_box_32xzcxp")}
                            {s.reason}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div className="overflow-y-auto grid grid-cols-6 gap-1 sm:gap-2 pr-1">
              {pickerCandidates.map((u) => {
                const owned = boxState.owned[u.id];
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => assignSlot(activeSlotPicker, u.id)}
                    className="game-tile rounded-xl border border-white/15 p-1.5 text-left flex flex-col justify-between hover:border-amber-400 cursor-pointer"
                  >
                    {renderArtBackground(u, false)}
                    <div className="relative z-10 flex items-start justify-between">
                      {renderOfficialBadges(u, owned?.zenkai ?? 0)}
                    </div>
                    <div className="relative z-10 mt-auto">
                      <div className="truncate text-[11px] font-extrabold text-white drop-shadow">
                        {u.name}
                      </div>
                      {owned && (
                        <span className="text-[9px] font-black text-emerald-300">
                          ✓ {owned.stars}★
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            {pickerLimit < pickerCandidatesAll.length && (
              <div className="flex justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPickerLimit((n) => n + 120)}
                  className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-200 cursor-pointer"
                >
                  {tUi("voir_120_23xr0je")}
                  {pickerCandidatesAll.length - pickerLimit} {tUi("restants_3rbvzb0")}
                </button>
                <button
                  type="button"
                  onClick={() => setPickerLimit(pickerCandidatesAll.length)}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold text-zinc-200 cursor-pointer"
                >
                  {tUi("tout_voir_1bfqqhm")}
                  {pickerCandidatesAll.length})
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* UNIT INSPECTOR MODAL */}
      {inspectUnit && (
        <LegendsUnitInspectorModal
          unit={inspectUnit}
          entry={boxState.owned[inspectUnit.id]}
          roster={fullRoster}
          owned={boxState.owned}
          equipPool={catalogEquips}
          equipMap={equipMap}
          onClose={() => setInspectUnitId(null)}
          onAddToTeam={() => quickAddToTeam(inspectUnit.id)}
          onOpenConfig={() => setConfigUnitId(inspectUnit.id)}
        />
      )}

      {/* ARTWORK CROP MODAL */}
      {cropTargetUnit && (
        <GameArtworkCropModal
          unitName={cropTargetUnit.name}
          defaultImageUrl={cropTargetUnit.imageUrl ?? ""}
          tagImageUrl={cropTargetUnit.tagImageUrl}
          isTagSwitch={Boolean(cropTargetUnit.isTagSwitch)}
          initialCrop={boxState.crops?.[cropTargetUnit.id]}
          onClose={() => setCropUnitId(null)}
          onReset={() => saveCrop(cropTargetUnit.id, null)}
          onSave={(crop) => saveCrop(cropTargetUnit.id, crop)}
        />
      )}
    </div>
  );
}
