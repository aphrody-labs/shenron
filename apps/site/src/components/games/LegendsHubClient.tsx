// SPDX-License-Identifier: Apache-2.0
"use client";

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
import { GameArtworkCropModal } from "@/components/games/GameArtworkCropModal";

interface Props {
  initialAuthenticated: boolean;
  initialState: LegendsBoxState;
  roster?: LegendsUnit[];
}

const LOCAL_STORAGE_KEY = "shenron.dblegends.box.v2";
const EQUIP_RANKS: readonly LegendsEquipRank[] = ["Godly", "Z+", "Z", "S", "A"];
const PAGE_SIZE = 24;

function renderStarsBadge(stars: number): { text: string; isRed: boolean } {
  if (stars <= 7) return { text: `${stars}★`, isRed: false };
  return { text: `${stars - 7}★ Rouge (${stars}★)`, isRed: true };
}

function fmtStat(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function equipRankClass(rank: LegendsEquipRank): string {
  if (rank === "Godly") return "equip-rank-godly";
  if (rank === "Z+") return "bg-amber-400 text-zinc-950";
  if (rank === "Z") return "bg-orange-400 text-zinc-950";
  if (rank === "S") return "bg-sky-400 text-zinc-950";
  return "bg-zinc-600 text-white";
}

export function LegendsHubClient({ initialAuthenticated, initialState, roster }: Props) {
  const [catalogUnits, setCatalogUnits] = useState<LegendsUnit[]>(() =>
    roster && roster.length > 0 ? roster : [...LEGENDS_ROSTER],
  );
  const [catalogEquips, setCatalogEquips] = useState<LegendsEquipmentDef[]>(() => [
    ...LEGENDS_EQUIPMENTS,
  ]);
  const [catalogEpisodes, setCatalogEpisodes] = useState<string[]>(() => [...LEGENDS_EPISODES]);
  const [catalogTags, setCatalogTags] = useState<string[]>(() => [...LEGENDS_TAGS]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);

  const fullRoster = catalogUnits;
  const unitMap = useMemo<Record<string, LegendsUnit>>(
    () => Object.fromEntries(fullRoster.map((u) => [u.id, u])),
    [fullRoster],
  );
  const equipMap = useMemo<Record<string, LegendsEquipmentDef>>(
    () => Object.fromEntries([...LEGENDS_EQUIPMENTS, ...catalogEquips].map((e) => [e.id, e])),
    [catalogEquips],
  );

  // Load full official fr.dblegends.net catalogue (721 units + 879 equipments + 24 French Sagas)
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
          } | null,
        ) => {
          if (!active || !data?.units?.length) return;
          setCatalogUnits(data.units);
          if (data.equipments?.length) setCatalogEquips(data.equipments);
          if (data.episodes?.length) setCatalogEpisodes(data.episodes);
          if (data.tags?.length) setCatalogTags(data.tags);
          setCatalogLoaded(true);
          setSlots((prev) => {
            // If still on default fallback IDs not present in the official catalogue, switch to top 6 official units
            const hasSaved = initialState.teams[0]?.slotIds?.some(Boolean);
            if (hasSaved) return prev;
            const anyOfficial = prev.some((id) => id && data.units!.some((u) => u.id === id));
            if (anyOfficial) return prev;
            return data.units!.slice(0, 6).map((u) => u.id);
          });
        },
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialState.teams]);

  const [tab, setTab] = useState<"builder" | "box" | "ai">("builder");
  const [boxState, setBoxState] = useState<LegendsBoxState>(() => ({
    owned: initialState.owned ?? {},
    teams: initialState.teams ?? [],
    crops: initialState.crops ?? {},
  }));
  const [slots, setSlots] = useState<(string | null)[]>(() => {
    const first = initialState.teams[0]?.slotIds;
    if (first && first.length === 6) return first;
    return [
      fullRoster[0]?.id ?? null,
      fullRoster[1]?.id ?? null,
      fullRoster[2]?.id ?? null,
      fullRoster[3]?.id ?? null,
      fullRoster[4]?.id ?? null,
      fullRoster[5]?.id ?? null,
    ];
  });
  const [teamName, setTeamName] = useState(
    initialState.teams[0]?.name ?? "Équipe PvP Principale",
  );
  const [activeSlotPicker, setActiveSlotPicker] = useState<number | null>(null);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerOnlyOwned, setPickerOnlyOwned] = useState(false);

  // Box filters & pagination
  const [search, setSearch] = useState("");
  const [filterElem, setFilterElem] = useState<LegendsElement | "ALL">("ALL");
  const [filterRarity, setFilterRarity] = useState<LegendsRarity | "ALL">("ALL");
  const [filterEpisode, setFilterEpisode] = useState<string>("ALL");
  const [filterTag, setFilterTag] = useState<string>("ALL");
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [expandedEquipUnitId, setExpandedEquipUnitId] = useState<string | null>(null);

  // Crop modal
  const [cropUnitId, setCropUnitId] = useState<string | null>(null);

  // AI Optimizer
  const [aiMode, setAiMode] = useState<LegendsOptimizerMode>("balanced");
  const [aiForcedLeader, setAiForcedLeader] = useState<string>(fullRoster[0]?.id ?? "");
  const [aiResult, setAiResult] = useState<ReturnType<typeof optimizeLegendsTeam> | null>(null);

  // Sync status
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load localStorage fallback if guest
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
      // ignore invalid localStorage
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
      const cur = prev.owned[unitId] ?? { stars: 6, zenkai: 0, artsBoost: false, equipments: [null, null, null] };
      return {
        ...prev,
        owned: {
          ...prev.owned,
          [unitId]: { ...cur, ...patch },
        },
      };
    });
  };

  const setEquipSlot = (
    unitId: string,
    slotIndex: number,
    slotValue: LegendsEquippedSlot | null,
  ) => {
    updateBox((prev) => {
      const cur = prev.owned[unitId] ?? { stars: 6, zenkai: 0, artsBoost: false, equipments: [null, null, null] };
      const equips: (LegendsEquippedSlot | null)[] = [
        cur.equipments?.[0] ?? null,
        cur.equipments?.[1] ?? null,
        cur.equipments?.[2] ?? null,
      ];
      equips[slotIndex] = slotValue;
      return {
        ...prev,
        owned: {
          ...prev.owned,
          [unitId]: { ...cur, equipments: equips },
        },
      };
    });
  };

  const autoEquipUnit = (unit: LegendsUnit) => {
    const best = recommendBestEquipmentsForUnit(unit, catalogEquips);
    patchOwned(unit.id, { equipments: best });
  };

  const autoEquipWholeTeam = () => {
    updateBox((prev) => {
      const nextOwned = { ...prev.owned };
      for (const id of slots) {
        if (!id) continue;
        const unit = unitMap[id];
        if (!unit) continue;
        const cur = nextOwned[id] ?? {
          stars: unit.rarity === "ULTRA" ? 5 : 6,
          zenkai: unit.zenkaiEligible ? 7 : 0,
          artsBoost: false,
        };
        nextOwned[id] = {
          ...cur,
          equipments: recommendBestEquipmentsForUnit(unit, catalogEquips),
        };
      }
      return { ...prev, owned: nextOwned };
    });
  };

  const saveCrop = (unitId: string, crop: LegendsCropConfig | null) => {
    updateBox((prev) => {
      const nextCrops = { ...(prev.crops ?? {}) };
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
    updateBox((prev) => ({
      ...prev,
      teams: prev.teams.filter((t) => t.id !== id),
    }));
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

  const analysis = useMemo(
    () => analyzeLegendsTeam(slots, boxState.owned, unitMap, equipMap),
    [slots, boxState.owned, unitMap, equipMap],
  );

  const ownedCount = Object.keys(boxState.owned).length;
  const ultraCount = Object.keys(boxState.owned).filter(
    (id) => unitMap[id]?.rarity === "ULTRA",
  ).length;
  const llCount = Object.keys(boxState.owned).filter((id) => unitMap[id]?.rarity === "LL").length;

  const filteredBox = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fullRoster.filter((u) => {
      if (onlyOwned && !boxState.owned[u.id]) return false;
      if (filterElem !== "ALL" && u.element !== filterElem) return false;
      if (filterRarity !== "ALL" && u.rarity !== filterRarity) return false;
      if (filterEpisode !== "ALL" && u.episode !== filterEpisode) return false;
      if (filterTag !== "ALL" && !u.tags.includes(filterTag)) return false;
      if (
        q &&
        !`${u.name} ${u.subtitle} ${u.episode} ${u.tags.join(" ")}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [fullRoster, search, filterElem, filterRarity, filterEpisode, filterTag, onlyOwned, boxState.owned]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, filterElem, filterRarity, filterEpisode, filterTag, onlyOwned]);

  const pickerCandidates = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return fullRoster
      .filter((u) => {
        if (pickerOnlyOwned && !boxState.owned[u.id]) return false;
        if (
          q &&
          !`${u.name} ${u.subtitle} ${u.episode} ${u.tags.join(" ")}`.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .slice(0, 60);
  }, [fullRoster, pickerSearch, pickerOnlyOwned, boxState.owned]);

  const runAi = () => {
    const res = optimizeLegendsTeam(
      boxState.owned,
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
    // Also apply AI recommended equipments to owned units in the team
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
    const src = crop?.customUrl || unit.imageUrl;
    if (!src) return null;
    const x = crop?.x ?? 50;
    const y = crop?.y ?? 18;
    const zoom = crop?.zoom ?? 112;
    return (
      <div className="game-art-layer" aria-hidden="true">
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          style={{
            objectPosition: `${x}% ${y}%`,
            transform: `scale(${zoom / 100})`,
          }}
        />
        <div className={isSlot ? "game-art-fade-slot" : "game-art-fade"} />
      </div>
    );
  };

  const cropTargetUnit = cropUnitId ? unitMap[cropUnitId] ?? null : null;

  return (
    <div className="space-y-6 pb-8">
      {/* HERO */}
      <section className="legends-hero rounded-2xl border border-amber-400/35 p-5 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="ultra-badge rounded-full px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider">
                Dragon Ball Legends
              </span>
              <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200">
                {fullRoster.length} Personnages · {catalogEquips.length} Équipements ·{" "}
                {catalogLoaded ? "Base officielle fr.dblegends.net" : "Chargement base…"}
              </span>
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              QG Dragon Ball Legends
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-zinc-300">
              Artworks officiels en fondu recadrables, vignettes de Sagas, 3 slots d&apos;Équipements
              (Godly à A), Étoiles (1★–14★), Zenkai VII, Arts Boost 99 et Optimiseur IA PvP sur tout
              le casting Dragon Ball.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/dokkan"
              className="inline-flex min-h-11 items-center rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2 text-xs font-bold text-red-200 hover:bg-red-500/25 transition-colors"
            >
              Aller sur Dokkan Battle →
            </Link>
            {initialAuthenticated ? (
              <span className="inline-flex min-h-11 items-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200">
                {syncStatus === "saving"
                  ? "Synchronisation…"
                  : syncStatus === "error"
                    ? "Erreur sync"
                    : "Compte synchronisé ✓"}
              </span>
            ) : (
              <Link
                href="/api/auth/login"
                className="inline-flex min-h-11 items-center rounded-xl border border-amber-400/50 bg-amber-500/20 px-3.5 py-2 text-xs font-bold text-amber-100 hover:bg-amber-500/30 transition-colors"
              >
                Connexion Discord (Cloud Box)
              </Link>
            )}
          </div>
        </div>

        {/* KPI strip */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Ma Box</div>
            <div className="mt-0.5 text-xl font-black text-white">
              {ownedCount} <span className="text-xs font-normal text-zinc-400">/ {fullRoster.length}</span>
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">ULTRA / LL</div>
            <div className="mt-0.5 text-xl font-black text-amber-300">
              {ultraCount} <span className="text-zinc-500">/</span> {llCount}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Bonus Capacité</div>
            <div className="mt-0.5 text-xl font-black text-sky-300">
              {analysis.abilityBonusPct.toLocaleString("fr-FR")} %
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Score Équipe</div>
            <div className="mt-0.5 text-xl font-black text-purple-300">
              {analysis.totalScore.toLocaleString("fr-FR")}
            </div>
          </div>
        </div>

        {/* Main tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {(
            [
              { id: "builder", label: "Team Builder (6 Slots & Équipements)" },
              { id: "box", label: `Ma Box Complète (${ownedCount}/${fullRoster.length})` },
              { id: "ai", label: "IA Optimiseur PvP" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-11 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                tab === t.id
                  ? "bg-amber-400 text-zinc-950 shadow-[0_0_24px_rgba(251,191,36,0.45)]"
                  : "border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: TEAM BUILDER */}
      {tab === "builder" && (
        <section className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-white/10 bg-zinc-950/75 p-4">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                maxLength={48}
                placeholder="Nom de ton équipe..."
                className="min-h-11 flex-1 min-w-[200px] rounded-xl border border-white/15 bg-black/50 px-3.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={saveCurrentTeam}
                className="min-h-11 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-zinc-950 hover:bg-amber-300 cursor-pointer"
              >
                Sauvegarder l&apos;équipe
              </button>
              <button
                type="button"
                onClick={autoEquipWholeTeam}
                className="min-h-11 rounded-xl border border-sky-400/45 bg-sky-500/15 px-3.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
              >
                Auto-Équiper (IA)
              </button>
              <button
                type="button"
                onClick={() => setSlots([null, null, null, null, null, null])}
                className="min-h-11 rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-zinc-300 hover:bg-white/10 cursor-pointer"
              >
                Vider
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                runAi();
                setTab("ai");
              }}
              className="min-h-11 rounded-xl border border-purple-400/50 bg-purple-500/20 px-4 text-xs font-bold text-purple-100 hover:bg-purple-500/30 cursor-pointer"
            >
              Générer par l&apos;IA →
            </button>
          </div>

          {/* 6 Slots Grid */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {slots.map((uid, idx) => {
              const unit = uid ? unitMap[uid] : null;
              const entry = uid ? boxState.owned[uid] : undefined;
              const isLeader = idx === 0;
              const isBench = idx >= 3;
              const elem = unit ? LEGENDS_ELEMENTS[unit.element] : null;
              const stars = entry?.stars ?? (unit?.rarity === "ULTRA" ? 5 : 6);
              const sb = renderStarsBadge(stars);
              const stats = unit ? computeLegendsUnitStats(unit, entry, equipMap) : null;
              const equips = entry?.equipments ?? [null, null, null];

              return (
                <div
                  key={idx}
                  className={`game-card-lift relative overflow-hidden rounded-2xl border p-4 flex flex-col justify-between min-h-[245px] ${
                    isLeader
                      ? "border-amber-400/70 bg-zinc-950/90 shadow-[0_0_24px_rgba(251,191,36,0.16)]"
                      : "border-white/12 bg-zinc-950/90"
                  }`}
                >
                  {unit && renderArtBackground(unit, true)}

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                        isLeader
                          ? "bg-amber-400 text-zinc-950"
                          : isBench
                            ? "bg-zinc-800/90 text-zinc-200 border border-white/10"
                            : "bg-sky-500/25 text-sky-200 border border-sky-400/40"
                      }`}
                    >
                      {isLeader ? "★ LEADER SLOT" : isBench ? `BENCH #${idx + 1}` : `CORE #${idx + 1}`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {unit && (
                        <button
                          type="button"
                          onClick={() => setCropUnitId(unit.id)}
                          title="Recadrer ou changer l'illustration"
                          className="rounded-lg border border-white/20 bg-black/55 px-2 py-0.5 text-[10px] font-bold text-zinc-200 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
                        >
                          Recadrer
                        </button>
                      )}
                      {unit && (
                        <button
                          type="button"
                          onClick={() => assignSlot(idx, null)}
                          className="rounded-lg border border-red-400/30 bg-black/55 px-2 py-0.5 text-[10px] font-bold text-red-300 hover:bg-red-500/20 cursor-pointer"
                        >
                          Retirer
                        </button>
                      )}
                    </div>
                  </div>

                  {unit && elem && stats ? (
                    <div className="relative z-10 mt-3 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                            unit.rarity === "ULTRA"
                              ? "ultra-badge"
                              : unit.rarity === "LL"
                                ? "ll-badge"
                                : "bg-zinc-700 text-white"
                          }`}
                        >
                          {unit.rarity}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-black"
                          style={{
                            color: elem.color,
                            backgroundColor: elem.bg,
                            border: `1px solid ${elem.border}`,
                          }}
                        >
                          {elem.label}
                        </span>
                        <span className="rounded border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                          {unit.episode}
                        </span>
                        <span
                          className={`text-[11px] font-bold ${
                            sb.isRed ? "text-rose-400" : "text-amber-300"
                          }`}
                        >
                          {sb.text}
                        </span>
                        {entry?.zenkai ? (
                          <span className="rounded bg-purple-500/30 border border-purple-400/50 px-1.5 py-0.5 text-[10px] font-black text-purple-200">
                            Z{entry.zenkai}
                          </span>
                        ) : null}
                      </div>

                      <div>
                        <div className="font-bold text-white leading-snug drop-shadow-sm">
                          {unit.name}
                        </div>
                        <div className="text-[11px] text-zinc-300">{unit.subtitle}</div>
                      </div>

                      {/* Dynamic Live Stats */}
                      <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-black/55 p-1.5 text-center">
                        <div>
                          <div className="text-[9px] uppercase text-zinc-400">PV</div>
                          <div className="text-[11px] font-extrabold text-emerald-300">
                            {fmtStat(stats.hp)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-zinc-400">Ph.</div>
                          <div className="text-[11px] font-extrabold text-amber-300">
                            {fmtStat(stats.strikeAtk)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-zinc-400">Én.</div>
                          <div className="text-[11px] font-extrabold text-sky-300">
                            {fmtStat(stats.blastAtk)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-zinc-400">DÉF</div>
                          <div className="text-[11px] font-extrabold text-purple-300">
                            {fmtStat(Math.round((stats.strikeDef + stats.blastDef) / 2))}
                          </div>
                        </div>
                      </div>

                      {/* 3 Equipment Slots Strip */}
                      <div className="flex items-center gap-1.5">
                        {[0, 1, 2].map((eIdx) => {
                          const eq = equips[eIdx];
                          const def = eq ? (equipMap[eq.equipId] ?? LEGENDS_EQUIP_MAP[eq.equipId]) : null;
                          return (
                            <button
                              key={eIdx}
                              type="button"
                              onClick={() => {
                                setExpandedEquipUnitId(unit.id);
                                setTab("box");
                                setSearch(unit.name);
                              }}
                              title={def ? `${def.name} (${eq?.rank})` : "Ajouter un équipement"}
                              className="flex-1 min-w-0 rounded-lg border border-white/15 bg-black/60 px-1.5 py-1 text-left hover:border-amber-400/60 cursor-pointer"
                            >
                              {def && eq ? (
                                <div className="flex items-center gap-1">
                                  {def.iconUrl && (
                                    <img
                                      src={def.iconUrl}
                                      alt=""
                                      referrerPolicy="no-referrer"
                                      className="h-4 w-4 shrink-0 rounded object-cover"
                                    />
                                  )}
                                  <span
                                    className={`shrink-0 rounded px-1 text-[9px] font-black ${equipRankClass(eq.rank)}`}
                                  >
                                    {eq.rank}
                                  </span>
                                  <span className="truncate text-[10px] text-zinc-200">
                                    {def.name}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-[10px] text-zinc-500">+ Équip #{eIdx + 1}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[10px] text-zinc-400 truncate">
                          Cap. Z : {unit.zAbilityTags.join(" · ")}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveSlotPicker(idx)}
                          className="shrink-0 rounded-lg border border-white/15 bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/10 cursor-pointer"
                        >
                          Changer
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveSlotPicker(idx)}
                      className="relative z-10 mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-black/30 py-8 text-xs font-bold text-zinc-400 hover:border-amber-400/60 hover:text-amber-300 transition-colors cursor-pointer"
                    >
                      + Choisir un personnage
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Live Analysis Panel */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/12 bg-zinc-950/80 p-5 space-y-3 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-white">
                  Analyse Synergie, Sagas & Stats de Combat
                </h2>
                <span className="rounded-full bg-sky-500/20 border border-sky-400/40 px-3 py-1 text-xs font-black text-sky-200">
                  Bonus Capacité : {analysis.abilityBonusPct.toLocaleString("fr-FR")} %
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">PV Moyen Core</div>
                  <div className="font-black text-emerald-300">
                    {analysis.avgCoreHp.toLocaleString("fr-FR")}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">ATK Moy. Core</div>
                  <div className="font-black text-amber-300">
                    {analysis.avgCoreAtk.toLocaleString("fr-FR")}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">Puissance Core</div>
                  <div className="font-black text-sky-300">
                    {analysis.corePower.toLocaleString("fr-FR")}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">Buffs Zenkai</div>
                  <div className="font-black text-purple-300">{analysis.zenkaiBuffCount}</div>
                </div>
              </div>

              {/* Element wheel coverage */}
              <div className="flex flex-wrap gap-2">
                {(Object.keys(LEGENDS_ELEMENTS) as LegendsElement[]).map((el) => {
                  const cfg = LEGENDS_ELEMENTS[el];
                  const count = analysis.elementCounts[el];
                  return (
                    <span
                      key={el}
                      className="rounded-xl px-3 py-1.5 text-xs font-extrabold"
                      style={{
                        color: count > 0 ? cfg.color : "#71717a",
                        backgroundColor: count > 0 ? cfg.bg : "rgba(255,255,255,0.03)",
                        border: `1px solid ${count > 0 ? cfg.border : "rgba(255,255,255,0.08)"}`,
                      }}
                    >
                      {cfg.label} × {count}
                    </span>
                  );
                })}
              </div>

              {analysis.strengths.length > 0 && (
                <ul className="space-y-1.5 text-xs text-emerald-200">
                  {analysis.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-400 font-black">✓</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              )}
              {analysis.warnings.length > 0 && (
                <ul className="space-y-1.5 text-xs text-amber-200">
                  {analysis.warnings.map((w, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-amber-400 font-black">!</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Saved teams */}
            <div className="rounded-2xl border border-white/12 bg-zinc-950/80 p-5 space-y-3">
              <h2 className="text-base font-extrabold text-white">
                Équipes sauvegardées ({boxState.teams.length})
              </h2>
              {boxState.teams.length === 0 ? (
                <p className="text-xs text-zinc-400">
                  Aucune équipe enregistrée pour l&apos;instant. Clique sur « Sauvegarder l&apos;équipe »
                  pour la conserver sur ton compte.
                </p>
              ) : (
                <div className="space-y-2">
                  {boxState.teams.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 p-2.5"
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
        </section>
      )}

      {/* TAB 2: MA BOX (FULL ROSTER) */}
      {tab === "box" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-white/10 bg-zinc-950/75 p-4">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Rechercher parmi ${fullRoster.length} persos (Goku, Broly, Daima, Saga Boo...)`}
              className="min-h-11 flex-1 min-w-[200px] rounded-xl border border-white/15 bg-black/50 px-3.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
            <select
              value={filterEpisode}
              onChange={(e) => setFilterEpisode(e.target.value)}
              className="min-h-11 rounded-xl border border-white/15 bg-black/60 px-3 text-xs font-semibold text-zinc-200"
            >
              <option value="ALL">Toutes les Sagas ({catalogEpisodes.length})</option>
              {catalogEpisodes.map((ep) => (
                <option key={ep} value={ep}>
                  {ep}
                </option>
              ))}
            </select>
            <select
              value={filterElem}
              onChange={(e) => setFilterElem(e.target.value as LegendsElement | "ALL")}
              className="min-h-11 rounded-xl border border-white/15 bg-black/60 px-3 text-xs font-semibold text-zinc-200"
            >
              <option value="ALL">Tous éléments</option>
              {(Object.keys(LEGENDS_ELEMENTS) as LegendsElement[]).map((el) => (
                <option key={el} value={el}>
                  {el}
                </option>
              ))}
            </select>
            <select
              value={filterRarity}
              onChange={(e) => setFilterRarity(e.target.value as LegendsRarity | "ALL")}
              className="min-h-11 rounded-xl border border-white/15 bg-black/60 px-3 text-xs font-semibold text-zinc-200"
            >
              <option value="ALL">Toutes raretés</option>
              <option value="ULTRA">ULTRA</option>
              <option value="LL">Legends Limited (LL)</option>
              <option value="SP">Sparking (SP)</option>
              <option value="EX">Extreme (EX)</option>
              <option value="HE">Hero (HE)</option>
            </select>
            <select
              value={filterTag}
              onChange={(e) => setFilterTag(e.target.value)}
              className="min-h-11 rounded-xl border border-white/15 bg-black/60 px-3 text-xs font-semibold text-zinc-200"
            >
              <option value="ALL">Tous Tags ({catalogTags.length})</option>
              {catalogTags.map((tg) => (
                <option key={tg} value={tg}>
                  {tg}
                </option>
              ))}
            </select>
            <label className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-semibold text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyOwned}
                onChange={(e) => setOnlyOwned(e.target.checked)}
                className="accent-amber-400"
              />
              Possédés ({ownedCount})
            </label>
          </div>

          <div className="text-xs text-zinc-400 px-1">
            Affichage de <strong className="text-white">{Math.min(visibleCount, filteredBox.length)}</strong>{" "}
            sur <strong className="text-white">{filteredBox.length}</strong> personnages correspondants.
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredBox.slice(0, visibleCount).map((unit) => {
              const entry = boxState.owned[unit.id];
              const isOwned = Boolean(entry);
              const elem = LEGENDS_ELEMENTS[unit.element];
              const sb = entry ? renderStarsBadge(entry.stars) : null;
              const stats = computeLegendsUnitStats(unit, entry, equipMap);
              const equips = entry?.equipments ?? [null, null, null];
              const isEquipOpen = expandedEquipUnitId === unit.id;
              const compatEquips = isEquipOpen
                ? catalogEquips.filter((eq) => isEquipmentCompatible(eq, unit)).slice(0, 80)
                : [];

              return (
                <div
                  key={unit.id}
                  className={`game-card-lift relative overflow-hidden rounded-2xl border p-4 space-y-3 ${
                    isOwned
                      ? "border-amber-400/55 bg-zinc-950/90 shadow-[0_0_22px_rgba(251,191,36,0.12)]"
                      : "border-white/10 bg-zinc-950/85"
                  }`}
                >
                  {renderArtBackground(unit, false)}

                  <div className="relative z-10 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                            unit.rarity === "ULTRA"
                              ? "ultra-badge"
                              : unit.rarity === "LL"
                                ? "ll-badge"
                                : "bg-zinc-700 text-white"
                          }`}
                        >
                          {unit.rarity}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-black"
                          style={{
                            color: elem.color,
                            backgroundColor: elem.bg,
                            border: `1px solid ${elem.border}`,
                          }}
                        >
                          {elem.label}
                        </span>
                        <span className="rounded border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                          {unit.episode}
                        </span>
                      </div>
                      <div className="mt-1.5 font-bold text-white leading-snug drop-shadow-sm">
                        {unit.name}
                      </div>
                      <div className="text-[11px] text-zinc-300">{unit.subtitle}</div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleOwned(unit)}
                        className={`min-h-10 rounded-xl px-3 text-xs font-extrabold cursor-pointer ${
                          isOwned
                            ? "bg-emerald-500 text-zinc-950"
                            : "border border-white/20 bg-black/55 text-zinc-200 hover:bg-white/10"
                        }`}
                      >
                        {isOwned ? "✓ Box" : "+ Ajouter"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCropUnitId(unit.id)}
                        className="rounded-lg border border-white/15 bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-zinc-300 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
                      >
                        Recadrer
                      </button>
                    </div>
                  </div>

                  {/* Live Dynamic Stats Strip */}
                  <div className="relative z-10 grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-black/60 p-2 text-center">
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">PV</div>
                      <div className="text-[11px] font-black text-emerald-300">
                        {fmtStat(stats.hp)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">ATK Ph.</div>
                      <div className="text-[11px] font-black text-amber-300">
                        {fmtStat(stats.strikeAtk)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">ATK Én.</div>
                      <div className="text-[11px] font-black text-sky-300">
                        {fmtStat(stats.blastAtk)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">DÉF</div>
                      <div className="text-[11px] font-black text-purple-300">
                        {fmtStat(Math.round((stats.strikeDef + stats.blastDef) / 2))}
                      </div>
                    </div>
                  </div>

                  {isOwned && entry && sb && (
                    <div className="relative z-10 space-y-2.5 rounded-xl border border-white/10 bg-black/65 p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">Étoiles</span>
                        <span
                          className={`font-extrabold ${sb.isRed ? "text-rose-400" : "text-amber-300"}`}
                        >
                          {sb.text}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={14}
                        value={entry.stars}
                        onChange={(e) => patchOwned(unit.id, { stars: Number(e.target.value) })}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        {unit.zenkaiEligible ? (
                          <label className="flex items-center gap-1.5 text-purple-200">
                            <span>Zenkai</span>
                            <select
                              value={entry.zenkai}
                              onChange={(e) =>
                                patchOwned(unit.id, { zenkai: Number(e.target.value) })
                              }
                              className="rounded-lg border border-purple-400/40 bg-zinc-900 px-2 py-1 text-xs font-bold text-purple-200"
                            >
                              {[0, 1, 2, 3, 4, 5, 6, 7].map((z) => (
                                <option key={z} value={z}>
                                  {z === 0 ? "Aucun" : `Zenkai ${z}`}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : (
                          <span className="text-[11px] text-zinc-500">Pas de Zenkai</span>
                        )}
                        <label className="inline-flex items-center gap-1.5 text-zinc-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(entry.artsBoost)}
                            onChange={(e) =>
                              patchOwned(unit.id, { artsBoost: e.target.checked })
                            }
                            className="accent-sky-400"
                          />
                          Arts Boost 99
                        </label>
                      </div>

                      {/* Equipment toggle + Auto-Equip */}
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedEquipUnitId(isEquipOpen ? null : unit.id)
                          }
                          className="text-[11px] font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
                        >
                          {isEquipOpen ? "▾ Masquer Équipements (3)" : "▸ Équipements (3 slots)"}
                        </button>
                        <button
                          type="button"
                          onClick={() => autoEquipUnit(unit)}
                          className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                        >
                          Auto-Équiper
                        </button>
                      </div>

                      {isEquipOpen && (
                        <div className="space-y-2 pt-1">
                          {[0, 1, 2].map((sIdx) => {
                            const curSlot = equips[sIdx];
                            return (
                              <div key={sIdx} className="flex items-center gap-1.5">
                                <select
                                  value={curSlot?.equipId ?? ""}
                                  onChange={(e) => {
                                    const eqId = e.target.value;
                                    if (!eqId) setEquipSlot(unit.id, sIdx, null);
                                    else
                                      setEquipSlot(unit.id, sIdx, {
                                        equipId: eqId,
                                        rank: curSlot?.rank ?? "Godly",
                                      });
                                  }}
                                  className="min-w-0 flex-1 rounded-lg border border-white/15 bg-zinc-900 px-2 py-1 text-[11px] text-white"
                                >
                                  <option value="">— Slot #{sIdx + 1} vide —</option>
                                  {compatEquips.map((eq) => (
                                    <option key={eq.id} value={eq.id}>
                                      [{eq.grade}] {eq.name}
                                    </option>
                                  ))}
                                </select>
                                {curSlot && (
                                  <select
                                    value={curSlot.rank}
                                    onChange={(e) =>
                                      setEquipSlot(unit.id, sIdx, {
                                        equipId: curSlot.equipId,
                                        rank: e.target.value as LegendsEquipRank,
                                      })
                                    }
                                    className="rounded-lg border border-amber-400/40 bg-zinc-900 px-1.5 py-1 text-[11px] font-bold text-amber-300"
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
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {visibleCount < filteredBox.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="min-h-11 rounded-xl border border-amber-400/50 bg-amber-500/15 px-6 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
              >
                Afficher {Math.min(PAGE_SIZE, filteredBox.length - visibleCount)} personnages de plus (
                {filteredBox.length - visibleCount} restants)
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: IA OPTIMISEUR */}
      {tab === "ai" && (
        <section className="space-y-5">
          <div className="rounded-2xl border border-purple-400/35 bg-zinc-950/85 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-white">
                Optimiseur IA Dragon Ball Legends
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Calcule la meilleure combinaison de 6 personnages depuis ta Box ({ownedCount} unités),
                optimise le Leader Slot, les Buffs Zenkai et sélectionne automatiquement les 3
                meilleurs Équipements par combattant.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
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
                  className={`min-h-11 rounded-xl px-4 text-xs font-bold cursor-pointer ${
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
                  value={aiForcedLeader}
                  onChange={(e) => setAiForcedLeader(e.target.value)}
                  className="min-h-11 max-w-xs rounded-xl border border-purple-400/40 bg-black/60 px-3 text-xs font-bold text-purple-200"
                >
                  {fullRoster.slice(0, 60).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.rarity} {u.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={runAi}
                className="min-h-11 rounded-xl bg-amber-400 px-5 text-xs font-black text-zinc-950 hover:bg-amber-300 cursor-pointer"
              >
                Lancer l&apos;IA ⚡
              </button>
            </div>
          </div>

          {aiResult && (
            <div className="rounded-2xl border border-amber-400/40 bg-zinc-950/90 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    {aiResult.usedFullRosterFallback
                      ? "Mode Simulation (moins de 6 persos dans ta Box — top roster utilisé)"
                      : "Calculé exclusivement depuis ta Box enregistrée"}
                  </div>
                  <div className="mt-1 text-lg font-extrabold text-white">
                    Bonus Capacité : {aiResult.analysis.abilityBonusPct.toLocaleString("fr-FR")} % ·
                    Score : {aiResult.analysis.totalScore.toLocaleString("fr-FR")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={applyAiTeam}
                  className="min-h-11 rounded-xl bg-emerald-400 px-4 text-xs font-black text-zinc-950 hover:bg-emerald-300 cursor-pointer"
                >
                  Charger dans le Team Builder ✓
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {aiResult.slotIds.map((id, i) => {
                  const u = unitMap[id];
                  if (!u) return null;
                  const el = LEGENDS_ELEMENTS[u.element];
                  const recEq = aiResult.recommendedEquips[id] ?? [];
                  return (
                    <div
                      key={id}
                      className="relative overflow-hidden rounded-xl border border-white/15 bg-zinc-950/90 p-3.5 min-h-[125px]"
                    >
                      {renderArtBackground(u, true)}
                      <div className="relative z-10">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black text-amber-300">
                            {i === 0 ? "★ LEADER" : i < 3 ? `CORE #${i + 1}` : `BENCH #${i + 1}`}
                          </span>
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-black"
                            style={{ color: el.color, backgroundColor: el.bg }}
                          >
                            {el.label}
                          </span>
                        </div>
                        <div className="mt-1 font-bold text-white text-sm">{u.name}</div>
                        <div className="text-[10px] text-amber-200/90">{u.episode}</div>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {recEq.map((eq, ei) => {
                            if (!eq) return null;
                            const d = equipMap[eq.equipId] ?? LEGENDS_EQUIP_MAP[eq.equipId];
                            if (!d) return null;
                            return (
                              <span
                                key={ei}
                                className="inline-flex items-center gap-1 rounded bg-black/70 border border-white/15 px-1.5 py-0.5 text-[9px] text-zinc-200"
                              >
                                {d.iconUrl && (
                                  <img
                                    src={d.iconUrl}
                                    alt=""
                                    referrerPolicy="no-referrer"
                                    className="h-3.5 w-3.5 rounded object-cover"
                                  />
                                )}
                                <strong className="text-amber-300">{eq.rank}</strong> {d.name}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <ul className="space-y-1.5 text-xs text-zinc-200">
                {aiResult.reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-amber-400 font-black">▸</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* SLOT PICKER MODAL */}
      {activeSlotPicker !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setActiveSlotPicker(null)}
        >
          <div
            className="max-h-[84vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-amber-400/40 bg-zinc-950 p-4 flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white">
                Choisir un combattant ({activeSlotPicker === 0 ? "Leader Slot" : `Slot #${activeSlotPicker + 1}`})
              </h3>
              <button
                type="button"
                onClick={() => setActiveSlotPicker(null)}
                className="rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-400 hover:bg-white/10 cursor-pointer"
              >
                Fermer ✕
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Rechercher par nom, saga ou tag..."
                className="min-h-10 flex-1 rounded-xl border border-white/15 bg-black/60 px-3 text-xs text-white focus:border-amber-400 focus:outline-none"
              />
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pickerOnlyOwned}
                  onChange={(e) => setPickerOnlyOwned(e.target.checked)}
                  className="accent-amber-400"
                />
                Ma Box uniquement
              </label>
            </div>
            <div className="overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
              {pickerCandidates.map((u) => {
                const el = LEGENDS_ELEMENTS[u.element];
                const owned = boxState.owned[u.id];
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => assignSlot(activeSlotPicker, u.id)}
                    className="relative overflow-hidden flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-zinc-900/90 p-3 text-left hover:border-amber-400/60 cursor-pointer"
                  >
                    {renderArtBackground(u, false)}
                    <div className="relative z-10 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-black"
                          style={{ color: el.color, backgroundColor: el.bg }}
                        >
                          {el.label}
                        </span>
                        <span className="text-[10px] font-bold text-amber-300">{u.rarity}</span>
                        <span className="text-[10px] text-zinc-300 truncate">{u.episode}</span>
                      </div>
                      <div className="mt-0.5 truncate text-xs font-bold text-white">{u.name}</div>
                    </div>
                    {owned && (
                      <span className="relative z-10 shrink-0 rounded bg-emerald-500/25 border border-emerald-400/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                        {owned.stars}★
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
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
