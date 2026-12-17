// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  DOKKAN_CATEGORIES,
  DOKKAN_ROSTER,
  DOKKAN_SAGAS,
  DOKKAN_SKILL_ORBS,
  DOKKAN_SUPPORT_MEMORIES,
  DOKKAN_TYPES,
  analyzeDokkanTeam,
  computeDokkanUnitStats,
  getDokkanUnitSaga,
  leaderBoostPct,
  optimizeDokkanTeam,
  type DokkanAlignment,
  type DokkanBoxState,
  type DokkanCropConfig,
  type DokkanDupePct,
  type DokkanOptimizerMode,
  type DokkanOwnedEntry,
  type DokkanRarity,
  type DokkanType,
  type DokkanUnit,
} from "@/lib/dokkan-data";
import {
  DOKKAN_RARITY_ICON,
  getDokkanNeutralTypeIcon,
  getDokkanTypeIcon,
} from "@/lib/game-ui-assets";
import {
  DOKKAN_BOSSES,
  buildDokkanCounterTeam,
  decodeTeamShare,
  encodeTeamShare,
  exportTeamBannerPng,
  getDokkanBoxAdvice,
  matchesGameSearch,
  scoreGameSearch,
} from "@/lib/game-extras";
import {
  autoFillDokkanMissingSlots,
  buildDokkanEffectiveOwned,
  computeDokkanInGameBuffs,
  getDokkanMaxEntry,
  runBestInGameDokkanAi,
  suggestDokkanSlotReplacements,
} from "@/lib/game-lab";
import { getActiveDokkanMetaSeason, getDokkanSeasonBonus } from "@/lib/game-seasons";
import {
  DokkanRotationSimulator,
  GameFarmChecklist,
  GameTierListBuilder,
  type FarmTaskItem,
} from "@/components/games/GameProTools";
import {
  GameBoxAdvisorStrip,
  GameBoxStatsDashboard,
  GameCommunityPanel,
  GameSummonSimulator,
  GameTacticalGuide,
  GameTeamComparator,
  type SummonUnitView,
} from "@/components/games/GameExtrasPanels";
import { DokkanUnitInspectorModal } from "@/components/games/GameUnitInspectorModal";
import { GameArtworkCropModal } from "@/components/games/GameArtworkCropModal";

interface Props {
  initialAuthenticated: boolean;
  initialState: DokkanBoxState;
  roster?: DokkanUnit[];
}

const LOCAL_STORAGE_KEY = "shenron.dokkan.box.v2";
const DUPE_OPTIONS: readonly DokkanDupePct[] = [55, 69, 79, 90, 100];
const PAGE_SIZE = 120; // 10 rows x 12 cards on PC (20 rows x 6 on phone)
const ALL_TYPES: readonly DokkanType[] = ["AGL", "TEQ", "INT", "STR", "PHY"];
const ALL_RARITIES: readonly DokkanRarity[] = ["LR", "TUR"];

type DokkanSortKey = "recent" | "power" | "rarity" | "owned" | "name";

const BRONZE_ORBS = DOKKAN_SKILL_ORBS.filter((o) => o.tier === "bronze");
const SILVER_ORBS = DOKKAN_SKILL_ORBS.filter((o) => o.tier === "silver");
const GOLD_ORBS = DOKKAN_SKILL_ORBS.filter((o) => o.tier === "gold");

function fmtStat(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(0)}k`;
  return String(n);
}

function DokkanPotentialStar({ dupePct }: { dupePct: number }) {
  const tUi = useTranslations("uiInline");
  const paths = dupePct >= 100 ? 4 : dupePct >= 90 ? 3 : dupePct >= 79 ? 2 : dupePct >= 69 ? 1 : 0;
  return (
    <span
      className="inline-flex items-center gap-0.5 text-[10px] font-black leading-none drop-shadow"
      title={tUi("potentiel_p0_p1_4_doublons_252lcco", { p0: dupePct, p1: paths })}
    >
      <span className={dupePct >= 100 ? "rainbow-star text-xs" : "dbl-star-gold text-xs"}>★</span>
      <span className={dupePct >= 100 ? "rainbow-star" : "text-amber-200"}>{dupePct}%</span>
    </span>
  );
}

export function DokkanHubClient({ initialAuthenticated, initialState, roster }: Props) {
  const tUi = useTranslations("uiInline");
  const [catalogUnits, setCatalogUnits] = useState<DokkanUnit[]>(() =>
    roster && roster.length > 0 ? roster : [...DOKKAN_ROSTER],
  );
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const dkSeason = useMemo(() => getActiveDokkanMetaSeason(), []);

  const fullRoster = catalogUnits;
  const unitMap = useMemo<Record<string, DokkanUnit>>(
    () => Object.fromEntries(fullRoster.map((u) => [u.id, u])),
    [fullRoster],
  );

  const [tab, setTab] = useState<"builder" | "box" | "ai" | "summon" | "tierlist" | "community">(
    "builder",
  );
  const hasInitialSavedTeam = Boolean(initialState.teams[0]?.slotIds?.some(Boolean));
  const [maxStatsMode, setMaxStatsMode] = useState(!hasInitialSavedTeam);
  const [aiScope, setAiScope] = useState<"box" | "all">("box");
  const [shareCopied, setShareCopied] = useState(false);
  const [selectedBossId, setSelectedBossId] = useState<string>(DOKKAN_BOSSES[0]!.id);
  const [bossCounterResult, setBossCounterResult] = useState<ReturnType<
    typeof buildDokkanCounterTeam
  > | null>(null);
  const [boxState, setBoxState] = useState<DokkanBoxState>(() => ({
    owned: initialState.owned ?? {},
    teams: initialState.teams ?? [],
    crops: initialState.crops ?? {},
    supportMemoryId: initialState.supportMemoryId ?? null,
  }));
  const [slots, setSlots] = useState<(string | null)[]>(() => {
    const first = initialState.teams[0]?.slotIds;
    if (first && first.length === 6 && first.some(Boolean)) return first;
    return [null, null, null, null, null, null];
  });
  const [teamName, setTeamName] = useState(
    initialState.teams[0]?.name ?? "Meilleure Équipe du Jeu (200 % Méta)",
  );
  const [supportMemoryId, setSupportMemoryId] = useState<string>(
    initialState.teams[0]?.supportMemoryId ?? initialState.supportMemoryId ?? "mem-super-hero",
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
  const [selectedTypes, setSelectedTypes] = useState<DokkanType[]>([]);
  const [selectedRarities, setSelectedRarities] = useState<DokkanRarity[]>([]);
  const [filterAlign, setFilterAlign] = useState<DokkanAlignment | "ALL">("ALL");
  const [filterSaga, setFilterSaga] = useState<string>("ALL");
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [catMatchMode, setCatMatchMode] = useState<"all" | "any">("all");
  const [catsPanelOpen, setCatsPanelOpen] = useState(false);
  const [catSearch, setCatSearch] = useState("");
  const [catalogCategories, setCatalogCategories] = useState<string[]>(() => [
    ...DOKKAN_CATEGORIES,
  ]);
  const [catalogLinks, setCatalogLinks] = useState<string[]>([]);
  const [selectedLinks, setSelectedLinks] = useState<string[]>([]);
  const [linkMatchMode, setLinkMatchMode] = useState<"all" | "any">("all");
  const [linksPanelOpen, setLinksPanelOpen] = useState(false);
  const [linkSearch, setLinkSearch] = useState("");
  const [onlyEza, setOnlyEza] = useState(false);
  const [onlySeza, setOnlySeza] = useState(false);
  const [ownedFilter, setOwnedFilter] = useState<"all" | "owned" | "missing">("all");
  const [sortBy, setSortBy] = useState<DokkanSortKey>("recent");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // AI Optimizer
  const [aiMode, setAiMode] = useState<DokkanOptimizerMode>("best_200");
  const [aiForcedLeader, setAiForcedLeader] = useState<string>(fullRoster[0]?.id ?? "");
  const [aiResult, setAiResult] = useState<ReturnType<typeof optimizeDokkanTeam> | null>(null);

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
      if (decoded.memoryId) setSupportMemoryId(decoded.memoryId);
      setTab("builder");
    }
  }, []);

  // Load full official dokkanbattle.net catalogue (1,385 official LR/TUR cards)
  useEffect(() => {
    let active = true;
    fetch("/data/dokkan-catalog.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { units?: DokkanUnit[]; categories?: string[]; links?: string[] } | null) => {
        if (!active || !data?.units?.length) return;
        setCatalogUnits(data.units);
        if (data.categories?.length) setCatalogCategories(data.categories);
        if (data.links?.length) setCatalogLinks(data.links);
        setCatalogLoaded(true);
        setAiForcedLeader((cur) => cur || data.units![0]!.id);
        setSlots((prev) => {
          const hasUrlTeam =
            typeof window !== "undefined" &&
            Boolean(new URLSearchParams(window.location.search).get("team"));
          const hasSaved = initialState.teams[0]?.slotIds?.some(Boolean);
          if (hasSaved || hasUrlTeam) return prev;
          if (prev.some(Boolean)) return prev;
          // Compute the single BEST 200% team in the entire Dokkan catalogue
          const best = runBestInGameDokkanAi(data.units!);
          return Array.from({ length: 6 }, (_, i) => best.slotIds[i] ?? null);
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialState.teams]);

  useEffect(() => {
    if (initialAuthenticated) return;
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<DokkanBoxState>;
      if (parsed && typeof parsed === "object") {
        setBoxState({
          owned: parsed.owned && typeof parsed.owned === "object" ? parsed.owned : {},
          teams: Array.isArray(parsed.teams) ? parsed.teams : [],
          crops: parsed.crops && typeof parsed.crops === "object" ? parsed.crops : {},
          supportMemoryId: parsed.supportMemoryId ?? null,
        });
        if (parsed.teams?.[0]?.slotIds?.length === 6) {
          setSlots(parsed.teams[0].slotIds);
          setTeamName(parsed.teams[0].name);
          if (parsed.teams[0].supportMemoryId) setSupportMemoryId(parsed.teams[0].supportMemoryId);
        }
      }
    } catch {
      // ignore
    }
  }, [initialAuthenticated]);

  const persistState = useCallback(
    (next: DokkanBoxState) => {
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
          const res = await fetch("/api/dokkan/box", {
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
    (updater: (prev: DokkanBoxState) => DokkanBoxState) => {
      setBoxState((prev) => {
        const next = updater(prev);
        persistState(next);
        return next;
      });
    },
    [persistState],
  );

  const toggleOwned = (unit: DokkanUnit) => {
    updateBox((prev) => {
      const nextOwned = { ...prev.owned };
      if (nextOwned[unit.id]) {
        delete nextOwned[unit.id];
      } else {
        nextOwned[unit.id] = {
          dupePct: 55,
          eza: Boolean(unit.ezaAvailable),
          seza: Boolean(unit.sezaAvailable),
          linkLevel: 10,
          skillOrbs: {
            bronze: "orb-b-def700",
            silver: "orb-s-aa5",
            gold: "orb-g-aa6-def",
          },
        };
      }
      return { ...prev, owned: nextOwned };
    });
  };

  const patchOwned = (unitId: string, patch: Partial<DokkanOwnedEntry>) => {
    updateBox((prev) => {
      const cur = prev.owned[unitId];
      if (!cur) return prev; // Never auto-register an unowned card into the user's Box
      return { ...prev, owned: { ...prev.owned, [unitId]: { ...cur, ...patch } } };
    });
  };

  const patchSkillOrb = (
    unitId: string,
    tier: "bronze" | "silver" | "gold",
    orbId: string | null,
  ) => {
    updateBox((prev) => {
      const cur = prev.owned[unitId];
      if (!cur) return prev; // Never auto-register an unowned card into the user's Box
      return {
        ...prev,
        owned: {
          ...prev.owned,
          [unitId]: {
            ...cur,
            skillOrbs: { ...cur.skillOrbs, [tier]: orbId },
          },
        },
      };
    });
  };

  const saveCrop = (unitId: string, crop: DokkanCropConfig | null) => {
    updateBox((prev) => {
      const nextCrops = { ...prev.crops };
      if (!crop) delete nextCrops[unitId];
      else nextCrops[unitId] = crop;
      return { ...prev, crops: nextCrops };
    });
  };

  const saveCurrentTeam = () => {
    const cleanName = teamName.trim() || "Équipe Dokkan";
    updateBox((prev) => {
      const existingIdx = prev.teams.findIndex((t) => t.name === cleanName);
      const entry = {
        id: existingIdx >= 0 ? prev.teams[existingIdx]!.id : `dk_${Date.now()}`,
        name: cleanName,
        slotIds: [...slots],
        supportMemoryId: supportMemoryId || null,
        updatedAt: Date.now(),
      };
      const nextTeams =
        existingIdx >= 0
          ? prev.teams.map((t, i) => (i === existingIdx ? entry : t))
          : [entry, ...prev.teams].slice(0, 12);
      return { ...prev, teams: nextTeams, supportMemoryId: supportMemoryId || null };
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

  const cycleDupePct = (unit: DokkanUnit) => {
    updateBox((prev) => {
      const cur = prev.owned[unit.id];
      if (!cur) return prev; // Only cycle dupes for cards explicitly in the user's Box
      const curIdx = DUPE_OPTIONS.indexOf(cur.dupePct);
      const nextDupe = DUPE_OPTIONS[(curIdx + 1) % DUPE_OPTIONS.length]!;
      return { ...prev, owned: { ...prev.owned, [unit.id]: { ...cur, dupePct: nextDupe } } };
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
          const idx = DUPE_OPTIONS.indexOf(cur.dupePct);
          nextOwned[id] = {
            ...cur,
            dupePct: DUPE_OPTIONS[Math.min(DUPE_OPTIONS.length - 1, idx + 1)]!,
          };
        } else {
          nextOwned[id] = {
            dupePct: 55,
            eza: Boolean(u.ezaAvailable),
            seza: Boolean(u.sezaAvailable),
            linkLevel: 5,
          };
        }
      }
      return { ...prev, owned: nextOwned };
    });
  };

  const copyShareLink = () => {
    if (typeof window === "undefined") return;
    const code = encodeTeamShare({ name: teamName, slots, memoryId: supportMemoryId || null });
    const url = `${window.location.origin}/dokkan?team=${code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2200);
  };

  const handleExportPng = () => {
    void exportTeamBannerPng({
      game: "dokkan",
      teamName,
      headlineMetric: `${analysis.covered200}/6 à 200 % · PV ${analysis.totalTeamHp.toLocaleString()}`,
      subMetric: `Liens/duo : ${analysis.avgLinksPerPair} · Score ${analysis.totalScore.toLocaleString()}`,
      cards: slots.map((uid, idx) => {
        const u = uid ? unitMap[uid] : null;
        if (!u) {
          return {
            slotLabel: idx === 0 ? "★ LEADER" : `ALLIÉ #${idx + 1}`,
            name: "Vide",
            badge: "—",
            starsText: "",
            statLine: "",
            accentColor: "#64748b",
          };
        }
        const ent = boxState.owned[u.id];
        const boost = analysis.leader ? leaderBoostPct(analysis.leader, u) : 0;
        const st = computeDokkanUnitStats(u, ent, boost, analysis.supportMemory);
        const dupe = ent?.dupePct ?? 55;
        return {
          slotLabel: idx === 0 ? "★ LEADER 200 %" : `LEAD +${boost}%`,
          name: u.name,
          badge: `${u.rarity} ${DOKKAN_TYPES[u.type].label}`,
          starsText: `★ ${dupe}%`,
          statLine: `PV ${fmtStat(st.hp)} · ATQ ${fmtStat(st.atk)}`,
          accentColor: DOKKAN_TYPES[u.type].color,
          imageUrl: boxState.crops?.[u.id]?.customUrl || u.imageUrl,
          orbUrl: getDokkanTypeIcon(u.type, u.alignment),
        };
      }),
    });
  };

  const handleExportBoxJson = () => {
    const blob = new Blob([JSON.stringify(boxState, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dbfr-dokkan-box-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBoxJson = (file: File) => {
    file
      .text()
      .then((txt) => {
        const parsed = JSON.parse(txt) as Partial<DokkanBoxState>;
        if (!parsed || typeof parsed !== "object") return;
        updateBox((prev) => ({
          owned: { ...prev.owned, ...parsed.owned },
          teams: Array.isArray(parsed.teams) && parsed.teams.length > 0 ? parsed.teams : prev.teams,
          crops: { ...prev.crops, ...parsed.crops },
          supportMemoryId: parsed.supportMemoryId ?? prev.supportMemoryId,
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
            dupePct: 55,
            eza: Boolean(u.ezaAvailable),
            seza: Boolean(u.sezaAvailable),
            linkLevel: 10,
          };
        }
      }
      return { ...prev, owned: nextOwned };
    });
  };

  const toggleTypeFilter = (tp: DokkanType) => {
    setSelectedTypes((prev) => (prev.includes(tp) ? prev.filter((x) => x !== tp) : [...prev, tp]));
  };

  const toggleRarityFilter = (r: DokkanRarity) => {
    setSelectedRarities((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  };

  const toggleCatFilter = (cat: string) => {
    setSelectedCats((prev) =>
      prev.includes(cat) ? prev.filter((x) => x !== cat) : [...prev, cat],
    );
  };

  const toggleLinkFilter = (lnk: string) => {
    setSelectedLinks((prev) =>
      prev.includes(lnk) ? prev.filter((x) => x !== lnk) : [...prev, lnk],
    );
  };

  const activeFilterCount =
    selectedTypes.length +
    selectedRarities.length +
    (filterAlign !== "ALL" ? 1 : 0) +
    (filterSaga !== "ALL" ? 1 : 0) +
    selectedCats.length +
    selectedLinks.length +
    (onlyEza ? 1 : 0) +
    (onlySeza ? 1 : 0) +
    (ownedFilter !== "all" ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const resetFilters = () => {
    setSearch("");
    setSelectedTypes([]);
    setSelectedRarities([]);
    setFilterAlign("ALL");
    setFilterSaga("ALL");
    setSelectedCats([]);
    setSelectedLinks([]);
    setCatSearch("");
    setLinkSearch("");
    setOnlyEza(false);
    setOnlySeza(false);
    setOwnedFilter("all");
    setSortBy("recent");
  };

  const effectiveOwned = useMemo(
    () => buildDokkanEffectiveOwned(boxState.owned, maxStatsMode, slots, unitMap),
    [boxState.owned, maxStatsMode, slots, unitMap],
  );

  const analysis = useMemo(
    () => analyzeDokkanTeam(slots, effectiveOwned, unitMap, supportMemoryId || null),
    [slots, effectiveOwned, unitMap, supportMemoryId],
  );

  const inGameBuffs = useMemo(
    () => computeDokkanInGameBuffs(slots, effectiveOwned, unitMap, supportMemoryId || null),
    [slots, effectiveOwned, unitMap, supportMemoryId],
  );

  const emptySlotCount = slots.filter((s) => !s).length;

  const pickerSuggestions = useMemo(() => {
    if (activeSlotPicker === null) return null;
    return suggestDokkanSlotReplacements(
      slots,
      activeSlotPicker,
      boxState.owned,
      fullRoster,
      maxStatsMode,
    );
  }, [activeSlotPicker, slots, boxState.owned, fullRoster, maxStatsMode]);

  const ownedCount = Object.keys(boxState.owned).length;
  const rainbowCount = Object.values(boxState.owned).filter((e) => e.dupePct === 100).length;

  const filteredBox = useMemo(() => {
    const q = search.trim();
    const scored: Array<{ u: DokkanUnit; score: number }> = [];
    for (const u of fullRoster) {
      const isOwned = Boolean(boxState.owned[u.id]);
      if (ownedFilter === "owned" && !isOwned) continue;
      if (ownedFilter === "missing" && isOwned) continue;
      if (selectedTypes.length > 0 && !selectedTypes.includes(u.type)) continue;
      if (selectedRarities.length > 0 && !selectedRarities.includes(u.rarity)) continue;
      if (filterAlign !== "ALL" && u.alignment !== filterAlign) continue;
      if (filterSaga !== "ALL" && getDokkanUnitSaga(u) !== filterSaga) continue;
      if (selectedCats.length > 0) {
        const matches =
          catMatchMode === "all"
            ? selectedCats.every((c) => u.categories.includes(c))
            : selectedCats.some((c) => u.categories.includes(c));
        if (!matches) continue;
      }
      if (selectedLinks.length > 0) {
        const matchesL =
          linkMatchMode === "all"
            ? selectedLinks.every((l) => u.links.includes(l))
            : selectedLinks.some((l) => u.links.includes(l));
        if (!matchesL) continue;
      }
      if (onlyEza && !u.ezaAvailable) continue;
      if (onlySeza && !u.sezaAvailable) continue;
      let score = 0;
      if (q) {
        score = scoreGameSearch(
          q,
          u.name,
          `${u.subtitle} ${u.cardId ?? ""} ${u.rarity} ${u.type} ${u.alignment} ${getDokkanUnitSaga(u)} ${u.categories.join(" ")} ${u.links.join(" ")}`,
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
    if (sortBy === "power") return [...list].sort((a, b) => b.basePower - a.basePower);
    if (sortBy === "rarity") {
      return [...list].sort(
        (a, b) =>
          (b.rarity === "LR" ? 2 : 1) - (a.rarity === "LR" ? 2 : 1) || b.basePower - a.basePower,
      );
    }
    if (sortBy === "owned") {
      return [...list].sort(
        (a, b) =>
          Number(Boolean(boxState.owned[b.id])) - Number(Boolean(boxState.owned[a.id])) ||
          b.basePower - a.basePower,
      );
    }
    if (sortBy === "name") return [...list].sort((a, b) => a.name.localeCompare(b.name, "fr"));
    return list;
  }, [
    fullRoster,
    search,
    selectedTypes,
    selectedRarities,
    filterAlign,
    filterSaga,
    selectedCats,
    catMatchMode,
    selectedLinks,
    linkMatchMode,
    onlyEza,
    onlySeza,
    ownedFilter,
    sortBy,
    boxState.owned,
  ]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [
    search,
    selectedTypes,
    selectedRarities,
    filterAlign,
    filterSaga,
    selectedCats,
    catMatchMode,
    selectedLinks,
    linkMatchMode,
    onlyEza,
    onlySeza,
    ownedFilter,
    sortBy,
  ]);

  const pickerCandidatesAll = useMemo(() => {
    const q = pickerSearch.trim();
    const scored: Array<{ u: DokkanUnit; score: number }> = [];
    for (const u of fullRoster) {
      if (pickerOnlyOwned && !boxState.owned[u.id]) continue;
      let score = 0;
      if (q) {
        score = scoreGameSearch(
          q,
          u.name,
          `${u.subtitle} ${u.cardId ?? ""} ${u.rarity} ${u.type} ${getDokkanUnitSaga(u)} ${u.categories.join(" ")} ${u.links.join(" ")}`,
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
        ? Object.fromEntries(fullRoster.slice(0, 140).map((u) => [u.id, getDokkanMaxEntry(u)]))
        : boxState.owned;
    const res = optimizeDokkanTeam(
      aiOwned,
      aiMode,
      aiMode === "leader" ? aiForcedLeader : null,
      fullRoster,
    );
    setAiResult(res);
  };

  const applyAiTeam = () => {
    if (!aiResult) return;
    setSlots(aiResult.slotIds);
    setSupportMemoryId(aiResult.recommendedMemoryId);
    setTeamName(
      aiMode === "super"
        ? "IA · Super 200 %"
        : aiMode === "extreme"
          ? "IA · Extrême 200 %"
          : aiMode === "links"
            ? "IA · Synergie Liens"
            : "IA · Red Zone 200 %",
    );
    setTab("builder");
  };

  const renderArtBackground = (unit: DokkanUnit, isSlot: boolean) => {
    const crop = boxState.crops?.[unit.id];
    const src = crop?.customUrl || unit.imageUrl;
    if (!src) return null;
    const x = crop?.x ?? 50;
    const y = crop?.y ?? 16;
    const zoom = crop?.zoom ?? 108;
    return (
      <div className="game-art-layer" aria-hidden="true">
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={(e) => {
            if (unit.fallbackImageUrl && e.currentTarget.src !== unit.fallbackImageUrl) {
              e.currentTarget.src = unit.fallbackImageUrl;
            }
          }}
          style={{
            objectPosition: `${x}% ${y}%`,
            transform: `scale(${zoom / 100})`,
          }}
        />
        <div className={isSlot ? "game-art-fade-slot" : "game-art-fade"} />
      </div>
    );
  };

  const renderOfficialBadges = (unit: DokkanUnit, entry?: DokkanOwnedEntry) => (
    <>
      {/* Top-Left: Official LR / UR Rarity Badge */}
      <div className="flex flex-col items-start gap-0.5 pointer-events-none">
        <img
          src={DOKKAN_RARITY_ICON[unit.rarity]}
          alt={unit.rarity}
          referrerPolicy="no-referrer"
          className="h-3 sm:h-5 w-auto object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
        />
        {(unit.sezaAvailable || entry?.seza) && (
          <span className="hidden sm:inline rounded bg-amber-400/95 px-1 py-0.5 text-[8px] font-black text-zinc-950 leading-none">
            {tUi("seza_2hcfyqx")}
          </span>
        )}
        {!unit.sezaAvailable && (unit.ezaAvailable || entry?.eza) && (
          <span className="hidden sm:inline rounded bg-purple-600/95 px-1 py-0.5 text-[8px] font-black text-white leading-none">
            {tUi("eza_vam54m7")}
          </span>
        )}
      </div>

      {/* Top-Right: Official Super/Extreme Type Orb */}
      <div className="flex items-center pointer-events-none">
        <img
          src={getDokkanTypeIcon(unit.type, unit.alignment)}
          alt={`${unit.alignment} ${unit.type}`}
          referrerPolicy="no-referrer"
          className="h-4 w-4 sm:h-7 sm:w-7 object-contain drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
        />
      </div>
    </>
  );

  const boxAdvice = useMemo(
    () => getDokkanBoxAdvice(boxState.owned, unitMap, fullRoster),
    [boxState.owned, unitMap, fullRoster],
  );

  const summonPool = useMemo<SummonUnitView[]>(
    () =>
      fullRoster.map((u) => ({
        id: u.id,
        name: u.name,
        rarity: u.rarity,
        episode: getDokkanUnitSaga(u),
        isTopPull: u.rarity === "LR",
        imageUrl: u.imageUrl,
        badgeIconUrl: getDokkanTypeIcon(u.type, u.alignment),
        rarityIconUrl: DOKKAN_RARITY_ICON[u.rarity],
      })),
    [fullRoster],
  );

  const sagaProgress = useMemo(() => {
    const map = new Map<string, { owned: number; total: number }>();
    for (const u of fullRoster) {
      const sg = getDokkanUnitSaga(u);
      const cur = map.get(sg) ?? { owned: 0, total: 0 };
      cur.total += 1;
      if (boxState.owned[u.id]) cur.owned += 1;
      map.set(sg, cur);
    }
    return [...map.entries()]
      .map(([saga, v]) => ({ saga, ...v }))
      .sort((a, b) => b.total - a.total);
  }, [fullRoster, boxState.owned]);

  const compareTeamSummary = useMemo(() => {
    if (!compareTeamId) return null;
    const saved = boxState.teams.find((t) => t.id === compareTeamId);
    if (!saved) return null;
    const res = analyzeDokkanTeam(
      saved.slotIds,
      boxState.owned,
      unitMap,
      saved.supportMemoryId ?? null,
    );
    return {
      name: saved.name,
      score: res.totalScore,
      hp: res.totalTeamHp,
      atk: res.avgUnitAtk,
      synergyLabel: "Unités 200 %",
      synergyValue: res.covered200,
    };
  }, [compareTeamId, boxState.teams, boxState.owned, unitMap]);

  const farmTasks = useMemo<FarmTaskItem[]>(() => {
    const out: FarmTaskItem[] = [];
    for (const [id, ent] of Object.entries(boxState.owned)) {
      const u = unitMap[id];
      if (!u || out.length >= 6) continue;
      if (u.ezaAvailable && !ent.eza) {
        out.push({
          id: `eza-${id}`,
          category: "ZLR / EZA",
          label: `Éveiller ${u.name} en ZLR/EZA`,
          costHint: "30 niveaux Z-Battle requis",
        });
      } else if (u.sezaAvailable && !ent.seza) {
        out.push({
          id: `seza-${id}`,
          category: "Super EZA",
          label: `Éveiller ${u.name} en Super EZA`,
          costHint: "Médailles Super Z-Battle",
        });
      } else if (ent.linkLevel < 10 && u.basePower >= 88) {
        out.push({
          id: `ll-${id}`,
          category: "Link Leveling",
          label: `${u.name} : LL ${ent.linkLevel} → 10`,
          costHint: "Zone 31-4 / 34-4 Quête",
        });
      }
    }
    return out;
  }, [boxState.owned, unitMap]);

  const tierListUnits = useMemo(
    () =>
      fullRoster.map((u) => {
        const bonus = getDokkanSeasonBonus(u, dkSeason);
        const autoTier = bonus >= 35 ? "Z+" : u.tier;
        return { id: u.id, name: u.name, imageUrl: u.imageUrl, defaultTier: autoTier };
      }),
    [fullRoster, dkSeason],
  );

  const inspectUnit = inspectUnitId ? (unitMap[inspectUnitId] ?? null) : null;

  const runBossCounter = () => {
    const boss = DOKKAN_BOSSES.find((b) => b.id === selectedBossId) ?? DOKKAN_BOSSES[0]!;
    setBossCounterResult(buildDokkanCounterTeam(boss, boxState.owned, fullRoster));
  };

  const configUnit = configUnitId ? (unitMap[configUnitId] ?? null) : null;
  const configEntry = configUnitId ? boxState.owned[configUnitId] : undefined;
  const cropTargetUnit = cropUnitId ? (unitMap[cropUnitId] ?? null) : null;

  return (
    <div className="space-y-5 pb-8">
      {/* HERO */}
      <section className="dokkan-hero rounded-2xl border border-red-400/35 p-3.5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="lr-badge rounded-full px-2 py-0.5 text-[10px] sm:text-[11px] font-black uppercase tracking-wider">
                {tUi("dokkan_battle_u0o6iqb")}
              </span>
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-emerald-200">
                {fullRoster.length} {tUi("cartes_lr_tur_2wxvf24")}
              </span>
              <span className="rounded-full border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-amber-200">
                {tUi("saison_1ftsxbj")}
                {dkSeason.seasonNumber} · {dkSeason.daysRemaining}
                {tUi("j_ryreqxu")}
              </span>
            </div>
            <h1 className="mt-1.5 font-display text-xl sm:text-3xl font-extrabold tracking-tight text-white">
              {tUi("qg_dokkan_battle_17ct6jx")}
            </h1>
            <p className="hidden sm:block mt-1 max-w-2xl text-xs text-amber-200/90 font-semibold">
              {dkSeason.title} {tUi("ponderation_meta_automatiq_6qr4n0g")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/legends"
              className="inline-flex min-h-9 sm:min-h-10 items-center rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 text-[11px] sm:text-xs font-bold text-amber-200 hover:bg-amber-500/25 transition-colors"
            >
              {tUi("legends_nao46g3")}
            </Link>
            {initialAuthenticated ? (
              <span className="inline-flex min-h-9 sm:min-h-10 items-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-2.5 text-[11px] sm:text-xs font-semibold text-emerald-200">
                {syncStatus === "saving" ? "Sync…" : syncStatus === "error" ? "Erreur" : "Sync ✓"}
              </span>
            ) : (
              <Link
                href="/api/auth/login"
                className="inline-flex min-h-9 sm:min-h-10 items-center rounded-xl border border-red-400/50 bg-red-500/20 px-3 text-[11px] sm:text-xs font-bold text-red-100 hover:bg-red-500/30 transition-colors"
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
              {tUi("pv_2_1ri7x4l")}
            </div>
            <div className="text-xs sm:text-lg font-black text-emerald-300">
              {fmtStat(analysis.totalTeamHp)}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 px-2 py-1.5 sm:px-3 sm:py-2.5">
            <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-zinc-400">
              200%
            </div>
            <div className="text-xs sm:text-lg font-black text-amber-300">
              {analysis.covered200}/6
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 px-2 py-1.5 sm:px-3 sm:py-2.5">
            <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-zinc-400">
              {tUi("liens_29beyh0")}
            </div>
            <div className="text-xs sm:text-lg font-black text-sky-300">
              {analysis.avgLinksPerPair}
              <span className="hidden sm:inline text-xs font-normal text-zinc-400">
                {" "}
                ({rainbowCount} ★)
              </span>
            </div>
          </div>
        </div>

        {/* Tabs — single-row scrollable on phone */}
        <div className="mt-3 flex overflow-x-auto no-scrollbar gap-1.5 sm:gap-2 pb-0.5">
          {(
            [
              { id: "builder", label: "Équipe 200%" },
              { id: "box", label: `Box (${ownedCount})` },
              { id: "ai", label: "IA & Boss" },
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
                  ? "bg-red-500 text-white shadow-[0_0_20px_rgba(239,68,68,0.45)]"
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
                aria-label={tUi("nom_de_l_equipe_3hvwcyg")}
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                maxLength={48}
                placeholder={tUi("nom_de_l_equipe_3hvwcyg")}
                className="min-h-10 flex-1 min-w-[150px] rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-white focus:border-red-400 focus:outline-none"
              />
              {/* Mode Ma Box vs Labo Max (Hors Box — Tout le jeu 100% ★ LL10 SEZA) */}
              <div className="inline-flex rounded-xl border border-red-400/40 bg-black/60 p-0.5 text-[11px] font-extrabold">
                <button
                  type="button"
                  onClick={() => setMaxStatsMode(false)}
                  className={`rounded-lg px-2.5 py-1.5 cursor-pointer ${
                    !maxStatsMode ? "bg-red-500 text-white" : "text-zinc-300"
                  }`}
                >
                  {tUi("ma_box_8dils1b")}
                </button>
                <button
                  type="button"
                  onClick={() => setMaxStatsMode(true)}
                  title={tUi("simule_toutes_les_cartes_d_1hbc1p1")}
                  className={`rounded-lg px-2.5 py-1.5 cursor-pointer ${
                    maxStatsMode
                      ? "bg-amber-400 text-zinc-950 shadow-[0_0_12px_rgba(251,191,36,0.5)]"
                      : "text-amber-200"
                  }`}
                >
                  {tUi("labo_max_100_3hsmgo0")}
                </button>
              </div>
              <select
                aria-label={tUi("a11y_select_field")}
                value={supportMemoryId}
                onChange={(e) => setSupportMemoryId(e.target.value)}
                className="min-h-10 rounded-xl border border-amber-400/40 bg-black/60 px-2.5 text-xs font-bold text-amber-200"
              >
                <option value="">{tUi("sans_memoire_p343x1i")}</option>
                {DOKKAN_SUPPORT_MEMORIES.map((m) => (
                  <option key={m.id} value={m.id}>
                    🎞️ {m.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={saveCurrentTeam}
                className="min-h-10 rounded-xl bg-red-500 px-3 text-xs font-extrabold text-white hover:bg-red-400 cursor-pointer"
              >
                {tUi("sauvegarder_1iz5twh")}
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-950/25 px-4 py-3">
              <span className="text-xs font-bold text-amber-100">
                {emptySlotCount} {tUi("emplacement_ulwwcxi")}
                {emptySlotCount > 1 ? tUi("s_nvxhlyt") : ""} {tUi("libre_25zhazm")}
                {emptySlotCount > 1 ? tUi("s_nvxhlyt") : ""}{" "}
                {tUi("completer_intelligemment_l_3smr4dy")}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSlots((prev) =>
                      autoFillDokkanMissingSlots(
                        prev,
                        "box",
                        boxState.owned,
                        fullRoster,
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
                      autoFillDokkanMissingSlots(prev, "all", boxState.owned, fullRoster, true),
                    );
                  }}
                  className="min-h-9 rounded-xl bg-amber-400 px-3 text-xs font-extrabold text-zinc-950 hover:bg-amber-300 cursor-pointer"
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
              const boost = unit && analysis.leader ? leaderBoostPct(analysis.leader, unit) : 0;
              const stats = unit
                ? computeDokkanUnitStats(unit, entry, boost, analysis.supportMemory)
                : null;
              const dupe = entry?.dupePct ?? 55;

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
                      ? "border-red-400 shadow-[0_0_16px_rgba(239,68,68,0.28)]"
                      : unit && boost === 0
                        ? "border-rose-500/75"
                        : "border-white/15"
                  }`}
                >
                  {unit && renderArtBackground(unit, true)}

                  <div className="relative z-10 flex items-start justify-between gap-0.5 sm:gap-1">
                    {unit ? (
                      renderOfficialBadges(unit, entry)
                    ) : (
                      <span className="rounded bg-black/60 px-1 py-0.5 text-[7px] sm:text-[9px] font-black text-red-300">
                        {isLeader ? "★" : `#${idx + 1}`}
                      </span>
                    )}
                  </div>

                  {unit && stats ? (
                    <>
                      {/* Mobile ultra-clean bottom star/dupe */}
                      <div className="relative z-10 mt-auto sm:hidden text-center leading-none">
                        <span
                          className={`text-[8px] font-black drop-shadow ${
                            dupe === 100 ? "rainbow-star" : "text-amber-300"
                          }`}
                        >
                          ★{dupe}%
                        </span>
                      </div>

                      {/* Desktop rich bottom overlay */}
                      <div className="relative z-10 mt-auto hidden sm:block space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[8px] font-black uppercase ${
                              isLeader
                                ? "bg-red-500 text-white"
                                : boost === 200
                                  ? "bg-emerald-500/90 text-zinc-950"
                                  : boost === 170
                                    ? "bg-amber-400/90 text-zinc-950"
                                    : "bg-rose-600 text-white"
                            }`}
                          >
                            {isLeader ? "★ LEAD" : boost > 0 ? `+${boost}%` : "HORS LEAD"}
                          </span>
                          <button
                            type="button"
                            onClick={() => cycleDupePct(unit)}
                            title={tUi("cliquer_pour_changer_le_po_3do3pzd")}
                            className="cursor-pointer rounded bg-black/60 px-1 py-0.5 hover:bg-black/80"
                          >
                            <DokkanPotentialStar dupePct={dupe} />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setInspectUnitId(unit.id)}
                          title={tUi("ouvrir_la_fiche_complete_c_5sgtg08")}
                          className="block w-full truncate text-left text-xs font-extrabold text-white hover:text-amber-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] cursor-pointer"
                        >
                          {unit.name}
                        </button>
                        <div className="truncate text-[9px] font-semibold text-amber-200/90">
                          {getDokkanUnitSaga(unit)}
                        </div>

                        <div className="flex items-center justify-between text-[9px] font-bold">
                          <span className="text-emerald-300">
                            {tUi("pv_ycx9q2s")} {fmtStat(stats.hp)}
                          </span>
                          <span className="text-amber-300">
                            {tUi("atq_10slez3")} {fmtStat(stats.atk)}
                          </span>
                          <span className="text-sky-300">
                            {tUi("def_1bhovg3")} {fmtStat(stats.def)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 pt-0.5">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => swapSlots(idx, idx - 1)}
                              title={tUi("deplacer_a_gauche_vers_lea_32os7bn")}
                              className="rounded bg-black/75 border border-white/15 px-1 py-0.5 text-[9px] font-bold text-zinc-300 hover:border-red-400 cursor-pointer"
                            >
                              ◀
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setActiveSlotPicker(idx)}
                            className="flex-1 rounded bg-black/75 border border-white/15 py-0.5 text-[9px] font-bold text-zinc-200 hover:border-red-400 cursor-pointer"
                          >
                            {tUi("changer_3nbyqnz")}
                          </button>
                          {idx < 5 && (
                            <button
                              type="button"
                              onClick={() => swapSlots(idx, idx + 1)}
                              title={tUi("deplacer_a_droite_2uu25q5")}
                              className="rounded bg-black/75 border border-white/15 px-1 py-0.5 text-[9px] font-bold text-zinc-300 hover:border-red-400 cursor-pointer"
                            >
                              ▶
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfigUnitId(unit.id)}
                            title={tUi("potentiel_liens_spheres_1icmnos")}
                            className="rounded bg-black/75 border border-white/15 px-1.5 py-0.5 text-[9px] font-bold text-sky-300 hover:border-sky-400 cursor-pointer"
                          >
                            ⚙
                          </button>
                          <button
                            type="button"
                            onClick={() => setCropUnitId(unit.id)}
                            title={tUi("recadrer_19oeoqe")}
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
                      className="relative z-10 m-auto flex items-center justify-center rounded-lg border border-dashed border-white/25 bg-black/35 px-1.5 py-2 sm:px-3 sm:py-6 text-[10px] sm:text-[11px] font-bold text-zinc-300 hover:border-red-400 hover:text-red-300 cursor-pointer"
                    >
                      +
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="sm:hidden text-[10px] text-center text-zinc-400">
            {tUi("astuce_mobile_touche_une_c_326wcsp")}
          </p>

          {/* Rotations + Analysis + Saved Teams */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/12 bg-zinc-950/80 p-4 space-y-3 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-white">
                  {tUi("planificateur_de_rotations_jwkj4qa")}
                </h2>
                <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-3 py-0.5 text-xs font-black text-amber-200">
                  {tUi("score_pfqkqns")} {analysis.totalScore.toLocaleString()}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">{tUi("pv_total_equipe_2c74u4k")}</div>
                  <div className="font-black text-emerald-300">
                    {analysis.totalTeamHp.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">{tUi("atq_moy_2_lead_2yckbk1")}</div>
                  <div className="font-black text-amber-300">
                    {analysis.avgUnitAtk.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">{tUi("def_moy_2_lead_3nywcd1")}</div>
                  <div className="font-black text-sky-300">
                    {analysis.avgUnitDef.toLocaleString()}
                  </div>
                </div>
              </div>

              {analysis.rotations && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 space-y-1">
                    <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                      {tUi("rotation_1_2wn0jvn")} {analysis.rotations.rot1Links.length}{" "}
                      {tUi("liens_partages_25u62ws")}
                    </div>
                    <div className="text-xs font-bold text-white">
                      {analysis.rotations.rotation1[0].name} +{" "}
                      {analysis.rotations.rotation1[1].name}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {analysis.rotations.rot1Links.map((l) => (
                        <span
                          key={l}
                          className="rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-emerald-200"
                        >
                          {l}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-3 space-y-1">
                    <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                      {tUi("rotation_2_3jhkoeq")} {analysis.rotations.rot2Links.length}{" "}
                      {tUi("liens_partages_25u62ws")}
                    </div>
                    <div className="text-xs font-bold text-white">
                      {analysis.rotations.rotation2[0].name} +{" "}
                      {analysis.rotations.rotation2[1].name}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {analysis.rotations.rot2Links.map((l) => (
                        <span
                          key={l}
                          className="rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-sky-200"
                        >
                          {l}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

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
                <ul className="space-y-1 text-xs text-rose-200">
                  {analysis.warnings.map((w, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-rose-400 font-black">!</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* In-Game Stats Breakdown per Card */}
              {inGameBuffs.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                      {tUi("detail_des_stats_in_game_2_10terex")}
                    </span>
                    {maxStatsMode && (
                      <span className="rounded bg-amber-400/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-black text-amber-200">
                        {tUi("mode_labo_max_100_ll10_3w4e7hp")}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {inGameBuffs.map((b) => (
                      <div
                        key={b.unit.id}
                        className="rounded-xl border border-white/10 bg-black/50 p-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-extrabold text-white">
                            {b.unit.name}
                          </span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black ${
                              b.leaderPct === 200
                                ? "bg-emerald-500/20 text-emerald-300"
                                : b.leaderPct === 170
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            +{b.leaderPct * 2}%
                          </span>
                        </div>
                        <div className="truncate text-[10px] text-zinc-400">
                          {tUi("ll_3egjwe7")} {b.linkLevel} · {b.sharedLinks.length}{" "}
                          {tUi("liens_avec_s6xrtfm")}{" "}
                          <strong className="text-sky-200">{b.bestPartnerName ?? "—"}</strong>
                        </div>
                        <div className="grid grid-cols-3 gap-1 pt-0.5 text-[10px] font-bold">
                          <span className="text-emerald-300">
                            {tUi("pv_ycx9q2s")} {fmtStat(b.inGameHp)}
                          </span>
                          <span className="text-amber-300">
                            {tUi("atq_10slez3")} {fmtStat(b.inGameAtk)}
                          </span>
                          <span className="text-sky-300">
                            {tUi("def_1bhovg3")} {fmtStat(b.inGameDef)}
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
                <p className="text-xs text-zinc-400">{tUi("sauvegarde_tes_equipes_200_x5wu0o8")}</p>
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
                          if (t.supportMemoryId) setSupportMemoryId(t.supportMemoryId);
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

          <DokkanRotationSimulator slots={slots} unitMap={unitMap} />

          <GameTeamComparator
            teamA={{
              name: teamName,
              score: analysis.totalScore,
              hp: analysis.totalTeamHp,
              atk: analysis.avgUnitAtk,
              synergyLabel: "Unités 200 %",
              synergyValue: analysis.covered200,
            }}
            teamB={compareTeamSummary}
            savedTeams={boxState.teams}
            selectedCompareId={compareTeamId}
            onSelectCompareId={setCompareTeamId}
          />

          <GameBoxAdvisorStrip
            title={tUi("assistant_priorites_link_l_399mxuw")}
            items={boxAdvice}
          />

          <GameFarmChecklist game="dokkan" tasks={farmTasks} />

          <GameTacticalGuide game="dokkan" />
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
                aria-label={tUi("rechercher_p0_cartes_2a4w9ap", { p0: fullRoster.length })}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tUi("rechercher_p0_cartes_2a4w9ap", { p0: fullRoster.length })}
                className="min-h-9 sm:min-h-10 flex-1 min-w-[140px] rounded-xl border border-white/15 bg-black/60 px-3 text-xs sm:text-sm text-white focus:border-red-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((v) => !v)}
                className="sm:hidden min-h-9 rounded-xl border border-red-400/40 bg-red-500/15 px-3 text-xs font-bold text-red-200 cursor-pointer"
              >
                {tUi("filtres_a0qzksq")}
                {activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}{" "}
                {mobileFiltersOpen ? "▴" : "▾"}
              </button>
              <select
                aria-label={tUi("a11y_select_field")}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as DokkanSortKey)}
                className="min-h-9 sm:min-h-10 rounded-xl border border-white/15 bg-black/60 px-2.5 text-[11px] sm:text-xs font-bold text-amber-200"
              >
                <option value="recent">{tUi("recentes_1lui4xk")}</option>
                <option value="power">{tUi("puissance_r1etre9")}</option>
                <option value="rarity">{tUi("lr_d_abord_36fqvrj")}</option>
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

            <div
              className={`${mobileFiltersOpen ? "space-y-2.5" : "hidden sm:block sm:space-y-3"}`}
            >
              {/* Row 2: Clickable Official Type Orbs + Rarity Icons + Alignment */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mr-1">
                    {tUi("type_k5idcnl")}
                  </span>
                  {ALL_TYPES.map((tp) => {
                    const active = selectedTypes.includes(tp);
                    return (
                      <button
                        key={tp}
                        type="button"
                        onClick={() => toggleTypeFilter(tp)}
                        title={tUi("filtrer_p0_p1_19bt6w7", { p0: DOKKAN_TYPES[tp].label, p1: tp })}
                        className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all cursor-pointer ${
                          active
                            ? "border-amber-400 bg-amber-400/20 scale-110 shadow-[0_0_12px_rgba(251,191,36,0.5)]"
                            : "border-white/15 bg-black/50 opacity-75 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={
                            filterAlign === "ALL"
                              ? getDokkanNeutralTypeIcon(tp)
                              : getDokkanTypeIcon(tp, filterAlign)
                          }
                          alt={tp}
                          referrerPolicy="no-referrer"
                          className="h-7 w-7 object-contain"
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="h-6 w-px bg-white/10 hidden sm:block" />

                <div className="flex items-center gap-1.5">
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
                        className={`inline-flex h-9 items-center rounded-xl border px-2.5 transition-all cursor-pointer ${
                          active
                            ? "border-red-400 bg-red-500/20 shadow-[0_0_12px_rgba(239,68,68,0.4)]"
                            : "border-white/15 bg-black/50 opacity-75 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={DOKKAN_RARITY_ICON[rar]}
                          alt={rar}
                          referrerPolicy="no-referrer"
                          className="h-5 w-auto object-contain"
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="inline-flex rounded-xl border border-white/15 bg-black/50 p-0.5 text-[11px] font-bold">
                  {(
                    [
                      { id: "ALL", label: "Tous" },
                      { id: "Super", label: "Super" },
                      { id: "Extreme", label: "Extrême" },
                    ] as const
                  ).map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => setFilterAlign(al.id)}
                      className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                        filterAlign === al.id ? "bg-red-500 text-white" : "text-zinc-300"
                      }`}
                    >
                      {al.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Row 3: Saga + Category + EZA/SEZA + Owned */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={tUi("a11y_select_field")}
                  value={filterSaga}
                  onChange={(e) => setFilterSaga(e.target.value)}
                  className="min-h-9 rounded-xl border border-white/15 bg-black/60 px-3 text-xs font-semibold text-zinc-200"
                >
                  <option value="ALL">{tUi("toutes_les_sagas_2oeh0ak")}</option>
                  {DOKKAN_SAGAS.map((sg) => (
                    <option key={sg} value={sg}>
                      {sg}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setCatsPanelOpen((v) => !v)}
                  className={`min-h-9 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                    selectedCats.length > 0 || catsPanelOpen
                      ? "border-red-400 bg-red-500/20 text-red-100"
                      : "border-white/15 bg-black/60 text-zinc-200"
                  }`}
                >
                  {tUi("categories_1ol85cs")}
                  {catalogCategories.length})
                  {selectedCats.length > 0 ? ` · ${selectedCats.length}` : ""}{" "}
                  {catsPanelOpen ? "▴" : "▾"}
                </button>
                {catalogLinks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLinksPanelOpen((v) => !v)}
                    className={`min-h-9 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                      selectedLinks.length > 0 || linksPanelOpen
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                        : "border-white/15 bg-black/60 text-zinc-200"
                    }`}
                  >
                    {tUi("liens_3mic0z7")}
                    {catalogLinks.length})
                    {selectedLinks.length > 0 ? ` · ${selectedLinks.length}` : ""}{" "}
                    {linksPanelOpen ? "▴" : "▾"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOnlyEza((v) => !v)}
                  className={`min-h-9 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                    onlyEza
                      ? "border-purple-400 bg-purple-500/25 text-purple-100"
                      : "border-white/15 bg-black/50 text-zinc-300"
                  }`}
                >
                  {tUi("zlr_eza_12jt52r")}
                </button>
                <button
                  type="button"
                  onClick={() => setOnlySeza((v) => !v)}
                  className={`min-h-9 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                    onlySeza
                      ? "border-amber-400 bg-amber-500/25 text-amber-100"
                      : "border-white/15 bg-black/50 text-zinc-300"
                  }`}
                >
                  {tUi("super_eza_h4ndcn4")}
                </button>

                <div className="ml-auto inline-flex rounded-xl border border-white/15 bg-black/50 p-0.5 text-[11px] font-bold">
                  {(
                    [
                      { id: "all", label: "Toutes" },
                      { id: "owned", label: `Box (${ownedCount})` },
                      { id: "missing", label: "Manquantes" },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setOwnedFilter(o.id)}
                      className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                        ownedFilter === o.id ? "bg-red-500 text-white" : "text-zinc-300"
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              {selectedCats.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedCats.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleCatFilter(c)}
                      className="inline-flex items-center gap-1 rounded-full border border-red-400/50 bg-red-500/20 px-2.5 py-0.5 text-[11px] font-bold text-red-100 hover:bg-red-500/30 cursor-pointer"
                    >
                      <span>✓ {c}</span>
                      <span className="text-red-300">✕</span>
                    </button>
                  ))}
                </div>
              )}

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

              {selectedLinks.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedLinks.map((lnk) => (
                    <button
                      key={lnk}
                      type="button"
                      onClick={() => toggleLinkFilter(lnk)}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/30 cursor-pointer"
                    >
                      <span>🔗 {lnk}</span>
                      <span className="text-emerald-300">✕</span>
                    </button>
                  ))}
                </div>
              )}

              {linksPanelOpen && catalogLinks.length > 0 && (
                <div className="rounded-xl border border-emerald-400/30 bg-black/60 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      aria-label={tUi("rechercher_parmi_les_p0_li_8tv1m7o", {
                        p0: catalogLinks.length,
                      })}
                      type="search"
                      value={linkSearch}
                      onChange={(e) => setLinkSearch(e.target.value)}
                      placeholder={tUi("rechercher_parmi_les_p0_li_8tv1m7o", {
                        p0: catalogLinks.length,
                      })}
                      className="min-h-8 flex-1 min-w-[160px] rounded-lg border border-white/15 bg-zinc-900 px-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                    />
                    <div className="inline-flex rounded-lg border border-white/15 bg-zinc-900 p-0.5 text-[10px] font-extrabold">
                      <button
                        type="button"
                        onClick={() => setLinkMatchMode("all")}
                        className={`rounded px-2 py-1 cursor-pointer ${
                          linkMatchMode === "all" ? "bg-emerald-500 text-zinc-950" : "text-zinc-300"
                        }`}
                      >
                        {tUi("et_tous_1e859ek")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLinkMatchMode("any")}
                        className={`rounded px-2 py-1 cursor-pointer ${
                          linkMatchMode === "any" ? "bg-emerald-500 text-zinc-950" : "text-zinc-300"
                        }`}
                      >
                        {tUi("ou_au_moins_1_23tbnij")}
                      </button>
                    </div>
                  </div>
                  <div className="max-h-48 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 pr-1">
                    {catalogLinks
                      .filter((l) => !linkSearch.trim() || matchesGameSearch(linkSearch, l))
                      .map((l) => {
                        const checked = selectedLinks.includes(l);
                        return (
                          <label
                            key={l}
                            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                              checked
                                ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                                : "border-white/10 bg-zinc-900/80 text-zinc-300 hover:border-white/25"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleLinkFilter(l)}
                              className="accent-emerald-400"
                            />
                            <span className="truncate">{l}</span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}

              {catsPanelOpen && (
                <div className="rounded-xl border border-red-400/30 bg-black/60 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      aria-label={tUi("rechercher_parmi_les_p0_ca_1pwzrze", {
                        p0: catalogCategories.length,
                      })}
                      type="search"
                      value={catSearch}
                      onChange={(e) => setCatSearch(e.target.value)}
                      placeholder={tUi("rechercher_parmi_les_p0_ca_1pwzrze", {
                        p0: catalogCategories.length,
                      })}
                      className="min-h-8 flex-1 min-w-[160px] rounded-lg border border-white/15 bg-zinc-900 px-2.5 text-xs text-white focus:border-red-400 focus:outline-none"
                    />
                    <div className="inline-flex rounded-lg border border-white/15 bg-zinc-900 p-0.5 text-[10px] font-extrabold">
                      <button
                        type="button"
                        onClick={() => setCatMatchMode("all")}
                        className={`rounded px-2 py-1 cursor-pointer ${
                          catMatchMode === "all" ? "bg-red-500 text-white" : "text-zinc-300"
                        }`}
                      >
                        {tUi("et_toutes_2sy84gc")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCatMatchMode("any")}
                        className={`rounded px-2 py-1 cursor-pointer ${
                          catMatchMode === "any" ? "bg-red-500 text-white" : "text-zinc-300"
                        }`}
                      >
                        {tUi("ou_au_moins_1_23tbnij")}
                      </button>
                    </div>
                  </div>
                  <div className="max-h-52 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 pr-1">
                    {catalogCategories
                      .filter((c) => !catSearch.trim() || matchesGameSearch(catSearch, c))
                      .map((c) => {
                        const checked = selectedCats.includes(c);
                        return (
                          <label
                            key={c}
                            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                              checked
                                ? "border-red-400 bg-red-500/20 text-red-100"
                                : "border-white/10 bg-zinc-900/80 text-zinc-300 hover:border-white/25"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCatFilter(c)}
                              className="accent-red-500"
                            />
                            <span className="truncate">{c}</span>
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
              {tUi("cartes_12_ligne_sur_pc_6_l_7pm3b6f")}
            </span>
            <span className="text-[10px] sm:text-[11px] text-zinc-500">
              {tUi("clique_sur_une_carte_pour__1ad0cij")}
            </span>
          </div>

          {/* 12-Per-Row on PC, 6-Per-Row on Mobile — Ultra-clean square box! */}
          <div className="grid grid-cols-6 lg:grid-cols-12 gap-1 sm:gap-1.5">
            {filteredBox.slice(0, visibleCount).map((unit) => {
              const entry = boxState.owned[unit.id];
              const isOwned = Boolean(entry);

              return (
                <div
                  key={unit.id}
                  onClick={() => setConfigUnitId(unit.id)}
                  title={tUi("p0_p1_cliquer_pour_configu_13ntso2", {
                    p0: unit.name,
                    p1: getDokkanUnitSaga(unit),
                  })}
                  className={`game-tile rounded-lg border flex flex-col justify-between p-1 cursor-pointer ${
                    isOwned
                      ? "border-red-400 shadow-[0_0_12px_rgba(239,68,68,0.28)]"
                      : "border-white/12 opacity-90 hover:border-white/40"
                  }`}
                >
                  {renderArtBackground(unit, false)}

                  {/* Top: Official LR/UR + Official Super/Extreme Type Orb */}
                  <div className="relative z-10 flex items-start justify-between gap-0.5">
                    {renderOfficialBadges(unit, entry)}
                  </div>

                  {/* Clean compact bottom: Dupe ★% / Name */}
                  <div className="relative z-10 mt-auto text-center leading-tight">
                    {entry ? (
                      <span
                        className={`text-[8px] sm:text-[9px] font-black drop-shadow ${
                          entry.dupePct === 100 ? "rainbow-star" : "text-amber-300"
                        }`}
                      >
                        ★{entry.dupePct}%
                      </span>
                    ) : (
                      <span className="block truncate text-[7px] sm:text-[8px] font-bold text-white/85 drop-shadow">
                        {unit.name}
                      </span>
                    )}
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
                className="min-h-11 rounded-xl border border-red-400/50 bg-red-500/15 px-5 text-xs font-extrabold text-red-200 hover:bg-red-500/25 cursor-pointer"
              >
                {tUi("afficher_11d0qiu")}
                {Math.min(PAGE_SIZE, filteredBox.length - visibleCount)} (
                {filteredBox.length - visibleCount} {tUi("restantes_y259ih0")}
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
          <div className="rounded-2xl border border-amber-400/35 bg-zinc-950/85 p-5 space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-white">
                {tUi("optimiseur_ia_dokkan_battl_16kbifx")}
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                {tUi("analyse_ta_box_knkpg8v")}
                {ownedCount} {tUi("cartes_selectionne_le_meil_3jrubmi")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex rounded-xl border border-red-400/40 bg-black/60 p-0.5 text-[11px] font-extrabold">
                <button
                  type="button"
                  onClick={() => setAiScope("box")}
                  className={`rounded-lg px-2.5 py-1.5 cursor-pointer ${
                    aiScope === "box" ? "bg-red-500 text-white" : "text-zinc-300"
                  }`}
                >
                  {tUi("depuis_ma_box_3ua4n85")}
                </button>
                <button
                  type="button"
                  onClick={() => setAiScope("all")}
                  className={`rounded-lg px-2.5 py-1.5 cursor-pointer ${
                    aiScope === "all" ? "bg-amber-400 text-zinc-950" : "text-amber-200"
                  }`}
                >
                  {tUi("tout_le_jeu_100_ll10_y7zutci")}
                </button>
              </div>
              {(
                [
                  { id: "best_200", label: "Meilleure Équipe 200 %" },
                  { id: "links", label: "Synergie Liens Max" },
                  { id: "super", label: "Classe Super" },
                  { id: "extreme", label: "Classe Extrême" },
                  { id: "leader", label: "Autour d'un Leader" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAiMode(m.id)}
                  className={`min-h-10 rounded-xl px-4 text-xs font-bold cursor-pointer ${
                    aiMode === m.id
                      ? "bg-red-500 text-white shadow-[0_0_20px_rgba(239,68,68,0.45)]"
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
                  className="min-h-10 max-w-xs rounded-xl border border-amber-400/40 bg-black/60 px-3 text-xs font-bold text-amber-200"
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
            <div className="rounded-2xl border border-red-400/40 bg-zinc-950/90 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    {aiResult.usedFullRosterFallback
                      ? tUi("mode_simulation_ajoute_6_c_35h3etw")
                      : tUi("calcule_exclusivement_depu_qs0y602")}
                  </div>
                  <div className="mt-1 text-base font-extrabold text-white">
                    {aiResult.analysis.covered200}
                    {tUi(
                      "6_a_200_pv_1a7diue",
                    )} {aiResult.analysis.totalTeamHp.toLocaleString()}{" "}
                    {tUi("liens_duo_ml7p1rw")} {aiResult.analysis.avgLinksPerPair}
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
                  return (
                    <div
                      key={id}
                      className="game-tile rounded-xl border border-white/15 p-2 flex flex-col justify-between"
                    >
                      {renderArtBackground(u, true)}
                      <div className="relative z-10 flex items-start justify-between">
                        {renderOfficialBadges(u, boxState.owned[id])}
                      </div>
                      <div className="relative z-10 mt-auto space-y-0.5">
                        <span className="rounded bg-red-500/90 px-1 py-0.5 text-[8px] font-black text-white">
                          {i === 0 ? "★ LEADER 200 %" : `ALLIÉ #${i + 1}`}
                        </span>
                        <div className="truncate text-xs font-extrabold text-white">{u.name}</div>
                        <div className="truncate text-[9px] text-amber-200/90">
                          {getDokkanUnitSaga(u)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <ul className="space-y-1 text-xs text-zinc-200">
                {aiResult.reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-red-400 font-black">▸</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* RED ZONE / BLUE ZONE BOSS COUNTER ENGINE */}
          <div className="rounded-2xl border border-rose-400/35 bg-zinc-950/85 p-5 space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-extrabold text-white">
                  {tUi("mode_contre_boss_red_zone__13bxq8e")}
                </h2>
                <p className="text-xs text-zinc-400">{tUi("choisis_un_boss_de_fin_de__34u3cmw")}</p>
              </div>
              <button
                type="button"
                onClick={runBossCounter}
                className="min-h-10 rounded-xl bg-rose-500 px-4 text-xs font-black text-white hover:bg-rose-400 cursor-pointer"
              >
                {tUi("generer_l_equipe_anti_boss_2z7ba6g")}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {DOKKAN_BOSSES.map((b) => {
                const active = selectedBossId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBossId(b.id)}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      active
                        ? "border-rose-400 bg-rose-500/20"
                        : "border-white/12 bg-black/45 hover:border-white/25"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase text-rose-300">
                        {b.difficulty}
                      </span>
                      <span className="text-[10px] font-bold text-amber-300">
                        {tUi("boss_297jktr")} {DOKKAN_TYPES[b.finalType].label}{" "}
                        {tUi("contre_3vz4sdr")} {DOKKAN_TYPES[b.counterType].label}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-extrabold text-white">{b.name}</div>
                    <p className="mt-0.5 text-[10px] text-zinc-400 leading-snug">{b.gimmick}</p>
                  </button>
                );
              })}
            </div>

            {bossCounterResult && (
              <div className="space-y-3 rounded-xl border border-white/10 bg-black/45 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-emerald-300">
                    {tUi("equipe_anti_boss_prete_8y5fwgn")} {bossCounterResult.analysis.covered200}
                    {tUi("6_a_200_pv_37gpvy5")}{" "}
                    {bossCounterResult.analysis.totalTeamHp.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const boss = DOKKAN_BOSSES.find((b) => b.id === selectedBossId);
                      setSlots(bossCounterResult.slotIds);
                      setSupportMemoryId(bossCounterResult.recommendedMemoryId);
                      setTeamName(`Anti-${boss?.name.split(" ")[0] ?? "Boss"} 200 %`);
                      setTab("builder");
                    }}
                    className="rounded-lg bg-emerald-400 px-3 py-1 text-xs font-black text-zinc-950 cursor-pointer"
                  >
                    {tUi("charger_dans_le_builder_398bbhx")}
                  </button>
                </div>
                <ul className="space-y-1 text-xs text-zinc-200">
                  {bossCounterResult.reasons.map((r, i) => (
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
          game="dokkan"
          pool={summonPool}
          onAddPullsToBox={handleAddSummonPulls}
        />
      )}

      {/* TAB 4B: TIER LIST BUILDER */}
      {tab === "tierlist" && <GameTierListBuilder game="dokkan" units={tierListUnits} />}

      {/* TAB 5: COMMUNITY GALLERY & BOX LEADERBOARD */}
      {tab === "community" && (
        <GameCommunityPanel
          game="dokkan"
          unitLookup={unitMap}
          onLoadTeam={(t) => {
            setSlots(t.slotIds);
            setTeamName(t.name);
            if (t.supportMemoryId) setSupportMemoryId(t.supportMemoryId);
            setTab("builder");
          }}
        />
      )}

      {/* UNIT CONFIG MODAL (Potentiel, Link Level, EZA/SEZA, 3 Skill Orbs) */}
      {configUnit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setConfigUnitId(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-red-400/45 bg-zinc-950 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const entry = configEntry ?? {
                dupePct: 55 as DokkanDupePct,
                eza: false,
                linkLevel: 5,
              };
              const stats = computeDokkanUnitStats(configUnit, entry, 200, analysis.supportMemory);
              return (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={getDokkanTypeIcon(configUnit.type, configUnit.alignment)}
                        alt={configUnit.type}
                        referrerPolicy="no-referrer"
                        className="h-8 w-8 shrink-0 object-contain"
                      />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-extrabold text-white">
                          {configUnit.name}
                        </h3>
                        <p className="truncate text-[11px] text-amber-200">
                          {getDokkanUnitSaga(configUnit)} · {configUnit.rarity}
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
                          : "border border-red-400/50 bg-red-500/20 text-red-200"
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
                      className="min-h-9 rounded-xl border border-amber-400/45 bg-amber-500/20 px-3 text-xs font-bold text-amber-200 cursor-pointer"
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

                  {/* Live Stats under Double 200% Lead */}
                  <div className="grid grid-cols-4 gap-2 rounded-xl border border-white/10 bg-black/50 p-2.5 text-center">
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">
                        {tUi("pv_200_2h6xkwl")}
                      </div>
                      <div className="text-xs font-black text-emerald-300">
                        {stats.hp.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">{tUi("atq_10slez3")}</div>
                      <div className="text-xs font-black text-amber-300">
                        {stats.atk.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">{tUi("def_1bhovg3")}</div>
                      <div className="text-xs font-black text-sky-300">
                        {stats.def.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">
                        {tUi("c_a_e_3t1zojk")}
                      </div>
                      <div className="text-xs font-black text-purple-300">
                        {stats.crit}/{stats.aa}/{stats.dodge}
                      </div>
                    </div>
                  </div>

                  {/* Hidden Potential + Link Level + EZA/SEZA (only editable once in user's Box) */}
                  {!configEntry && (
                    <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold text-amber-200">
                      {tUi("cette_carte_n_est_pas_enco_dn4vbnm")}{" "}
                      <strong>{tUi("ajouter_a_ma_box_1vvuyae")}</strong>{" "}
                      {tUi("ci_dessus_pour_enregistrer_zwgd3sm")}
                    </div>
                  )}
                  <div
                    className={`space-y-3 rounded-xl border border-white/10 bg-black/40 p-3.5 ${
                      !configEntry ? "opacity-55 pointer-events-none" : ""
                    }`}
                  >
                    <div className="text-xs font-bold text-zinc-200">
                      {tUi("potentiel_cache_15pq1js")}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {DUPE_OPTIONS.map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => patchOwned(configUnit.id, { dupePct: pct })}
                          className={`rounded-lg px-3 py-1.5 text-xs font-black cursor-pointer ${
                            entry.dupePct === pct
                              ? pct === 100
                                ? "bg-amber-400 text-zinc-950"
                                : "bg-red-500 text-white"
                              : "border border-white/15 bg-white/5 text-zinc-300"
                          }`}
                        >
                          {pct}%{pct === 100 ? " ★" : ""}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <label className="flex items-center gap-2 text-zinc-200 font-bold">
                        <span>{tUi("niveau_des_liens_2k0xurz")}</span>
                        <select
                          value={entry.linkLevel}
                          onChange={(e) =>
                            patchOwned(configUnit.id, { linkLevel: Number(e.target.value) })
                          }
                          className="rounded-lg border border-white/15 bg-zinc-900 px-2.5 py-1 text-xs font-bold text-amber-300"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lv) => (
                            <option key={lv} value={lv}>
                              {tUi("ll_3egjwe7")} {lv}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="flex items-center gap-3">
                        {(configUnit.ezaAvailable || configUnit.sezaAvailable) && (
                          <label className="inline-flex items-center gap-1.5 text-purple-200 font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={entry.eza}
                              onChange={(e) => patchOwned(configUnit.id, { eza: e.target.checked })}
                              className="accent-purple-400"
                            />
                            {tUi("zlr_eza_12jt52r")}
                          </label>
                        )}
                        {configUnit.sezaAvailable && (
                          <label className="inline-flex items-center gap-1.5 text-amber-200 font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(entry.seza)}
                              onChange={(e) =>
                                patchOwned(configUnit.id, { seza: e.target.checked })
                              }
                              className="accent-amber-400"
                            />
                            {tUi("super_eza_h4ndcn4")}
                          </label>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 3 Skill Orbs */}
                  <div className="space-y-2 rounded-xl border border-white/10 bg-black/40 p-3.5">
                    <div className="text-xs font-extrabold text-white">
                      {tUi("spheres_d_aptitude_bronze__3elytbw")}
                    </div>
                    <select
                      aria-label={tUi("a11y_select_field")}
                      value={entry.skillOrbs?.bronze ?? ""}
                      onChange={(e) =>
                        patchSkillOrb(configUnit.id, "bronze", e.target.value || null)
                      }
                      className="w-full rounded-lg border border-orange-400/35 bg-zinc-900 px-2.5 py-1.5 text-xs text-orange-200"
                    >
                      <option value="">{tUi("bronze_aucune_1g9q9i5")}</option>
                      {BRONZE_ORBS.map((o) => (
                        <option key={o.id} value={o.id}>
                          🥉 {o.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={tUi("a11y_select_field")}
                      value={entry.skillOrbs?.silver ?? ""}
                      onChange={(e) =>
                        patchSkillOrb(configUnit.id, "silver", e.target.value || null)
                      }
                      className="w-full rounded-lg border border-zinc-400/35 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200"
                    >
                      <option value="">{tUi("argent_aucune_3mqm78p")}</option>
                      {SILVER_ORBS.map((o) => (
                        <option key={o.id} value={o.id}>
                          🥈 {o.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={tUi("a11y_select_field")}
                      value={entry.skillOrbs?.gold ?? ""}
                      onChange={(e) => patchSkillOrb(configUnit.id, "gold", e.target.value || null)}
                      className="w-full rounded-lg border border-amber-400/45 bg-zinc-900 px-2.5 py-1.5 text-xs text-amber-200"
                    >
                      <option value="">{tUi("or_aucune_eldxd9z")}</option>
                      {GOLD_ORBS.map((o) => (
                        <option key={o.id} value={o.id}>
                          🥇 {o.name}
                        </option>
                      ))}
                    </select>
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
            className="max-h-[86vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-red-400/40 bg-zinc-950 p-4 flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white">
                {tUi("choisir_une_carte_1i09fcq")}
                {activeSlotPicker === 0 ? "Leader 200 %" : `Allié #${activeSlotPicker + 1}`})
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
                aria-label={tUi("rechercher_par_nom_saga_ou_2y1vup7")}
                type="search"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder={tUi("rechercher_par_nom_saga_ou_2y1vup7")}
                className="min-h-10 flex-1 rounded-xl border border-white/15 bg-black/60 px-3 text-xs text-white focus:border-red-400 focus:outline-none"
              />
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pickerOnlyOwned}
                  onChange={(e) => setPickerOnlyOwned(e.target.checked)}
                  className="accent-red-500"
                />
                {tUi("ma_box_uniquement_37uu0sc")}
              </label>
            </div>

            {/* Dual Suggestions: Best in My Box vs Best in Game (even if not owned!) */}
            {pickerSuggestions && !pickerSearch.trim() && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/45 p-2.5">
                <div className="space-y-1.5">
                  <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                    {tUi("meilleures_dans_ma_box_1o9w2eg")}
                  </div>
                  {pickerSuggestions.bestFromBox.length === 0 ? (
                    <p className="text-[10px] text-zinc-500">
                      {tUi("ajoute_des_cartes_dans_ta__g7qd9q5")}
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
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                    {tUi("meilleures_du_jeu_hors_box_3evde5h")}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {pickerSuggestions.bestInGame.slice(0, 3).map((s) => (
                      <button
                        key={s.unitId}
                        type="button"
                        onClick={() => assignSlot(activeSlotPicker, s.unitId)}
                        className="flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2 py-1 text-left hover:bg-amber-500/20 cursor-pointer"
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
                          <div className="truncate max-w-[120px] text-[8px] text-amber-200">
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
                    className="game-tile rounded-xl border border-white/15 p-1.5 text-left flex flex-col justify-between hover:border-red-400 cursor-pointer"
                  >
                    {renderArtBackground(u, false)}
                    <div className="relative z-10 flex items-start justify-between">
                      {renderOfficialBadges(u, owned)}
                    </div>
                    <div className="relative z-10 mt-auto">
                      <div className="truncate text-[11px] font-extrabold text-white drop-shadow">
                        {u.name}
                      </div>
                      {owned && (
                        <span className="text-[9px] font-black text-emerald-300">
                          ✓ {owned.dupePct}%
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
                  className="rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-1 text-[11px] font-bold text-red-200 cursor-pointer"
                >
                  {tUi("voir_120_23xr0je")}
                  {pickerCandidatesAll.length - pickerLimit} {tUi("restantes_y259ih0")}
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
        <DokkanUnitInspectorModal
          unit={inspectUnit}
          entry={boxState.owned[inspectUnit.id]}
          roster={fullRoster}
          owned={boxState.owned}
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
          initialCrop={boxState.crops?.[cropTargetUnit.id]}
          onClose={() => setCropUnitId(null)}
          onReset={() => saveCrop(cropTargetUnit.id, null)}
          onSave={(crop) => saveCrop(cropTargetUnit.id, crop)}
        />
      )}
    </div>
  );
}
