// SPDX-License-Identifier: Apache-2.0
"use client";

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
  type DokkanType,
  type DokkanUnit,
} from "@/lib/dokkan-data";
import { GameArtworkCropModal } from "@/components/games/GameArtworkCropModal";

interface Props {
  initialAuthenticated: boolean;
  initialState: DokkanBoxState;
  roster?: DokkanUnit[];
}

const LOCAL_STORAGE_KEY = "shenron.dokkan.box.v2";
const DUPE_OPTIONS: readonly DokkanDupePct[] = [55, 69, 79, 90, 100];
const PAGE_SIZE = 24;

const BRONZE_ORBS = DOKKAN_SKILL_ORBS.filter((o) => o.tier === "bronze");
const SILVER_ORBS = DOKKAN_SKILL_ORBS.filter((o) => o.tier === "silver");
const GOLD_ORBS = DOKKAN_SKILL_ORBS.filter((o) => o.tier === "gold");

function fmtStat(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export function DokkanHubClient({ initialAuthenticated, initialState, roster }: Props) {
  const [catalogUnits, setCatalogUnits] = useState<DokkanUnit[]>(() =>
    roster && roster.length > 0 ? roster : [...DOKKAN_ROSTER],
  );
  const [catalogLoaded, setCatalogLoaded] = useState(false);

  const fullRoster = catalogUnits;
  const unitMap = useMemo<Record<string, DokkanUnit>>(
    () => Object.fromEntries(fullRoster.map((u) => [u.id, u])),
    [fullRoster],
  );

  // Load full official dokkanbattle.net catalogue (1,385 official LR/TUR cards)
  useEffect(() => {
    let active = true;
    fetch("/data/dokkan-catalog.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { units?: DokkanUnit[] } | null) => {
        if (!active || !data?.units?.length) return;
        setCatalogUnits(data.units);
        setCatalogLoaded(true);
        setSlots((prev) => {
          const hasSaved = initialState.teams[0]?.slotIds?.some(Boolean);
          if (hasSaved) return prev;
          const anyOfficial = prev.some((id) => id && data.units!.some((u) => u.id === id));
          if (anyOfficial) return prev;
          return data.units!.slice(0, 6).map((u) => u.id);
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialState.teams]);

  const [tab, setTab] = useState<"builder" | "box" | "ai">("builder");
  const [boxState, setBoxState] = useState<DokkanBoxState>(() => ({
    owned: initialState.owned ?? {},
    teams: initialState.teams ?? [],
    crops: initialState.crops ?? {},
    supportMemoryId: initialState.supportMemoryId ?? null,
  }));
  const [slots, setSlots] = useState<(string | null)[]>(() => {
    const first = initialState.teams[0]?.slotIds;
    if (first && first.length === 6) return first;
    return [
      fullRoster[0]?.id ?? null,
      fullRoster[1]?.id ?? null,
      fullRoster[2]?.id ?? null,
      fullRoster[3]?.id ?? null,
      fullRoster[6]?.id ?? null,
      fullRoster[7]?.id ?? null,
    ];
  });
  const [teamName, setTeamName] = useState(
    initialState.teams[0]?.name ?? "Super Héros 200 %",
  );
  const [supportMemoryId, setSupportMemoryId] = useState<string>(
    initialState.teams[0]?.supportMemoryId ?? initialState.supportMemoryId ?? "mem-super-hero",
  );

  const [activeSlotPicker, setActiveSlotPicker] = useState<number | null>(null);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerOnlyOwned, setPickerOnlyOwned] = useState(false);

  // Box filters & pagination
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<DokkanType | "ALL">("ALL");
  const [filterAlign, setFilterAlign] = useState<DokkanAlignment | "ALL">("ALL");
  const [filterSaga, setFilterSaga] = useState<string>("ALL");
  const [filterCat, setFilterCat] = useState<string>("ALL");
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [expandedOrbsUnitId, setExpandedOrbsUnitId] = useState<string | null>(null);

  // Crop modal
  const [cropUnitId, setCropUnitId] = useState<string | null>(null);

  // AI Optimizer
  const [aiMode, setAiMode] = useState<DokkanOptimizerMode>("best_200");
  const [aiForcedLeader, setAiForcedLeader] = useState<string>(fullRoster[0]?.id ?? "");
  const [aiResult, setAiResult] = useState<ReturnType<typeof optimizeDokkanTeam> | null>(null);

  // Sync status
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      // ignore invalid localStorage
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
      const cur = prev.owned[unitId] ?? { dupePct: 55, eza: false, linkLevel: 5 };
      return {
        ...prev,
        owned: {
          ...prev.owned,
          [unitId]: { ...cur, ...patch },
        },
      };
    });
  };

  const patchSkillOrb = (
    unitId: string,
    tier: "bronze" | "silver" | "gold",
    orbId: string | null,
  ) => {
    updateBox((prev) => {
      const cur = prev.owned[unitId] ?? { dupePct: 55, eza: false, linkLevel: 5 };
      return {
        ...prev,
        owned: {
          ...prev.owned,
          [unitId]: {
            ...cur,
            skillOrbs: {
              ...(cur.skillOrbs ?? {}),
              [tier]: orbId,
            },
          },
        },
      };
    });
  };

  const saveCrop = (unitId: string, crop: DokkanCropConfig | null) => {
    updateBox((prev) => {
      const nextCrops = { ...(prev.crops ?? {}) };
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
    () => analyzeDokkanTeam(slots, boxState.owned, unitMap, supportMemoryId || null),
    [slots, boxState.owned, unitMap, supportMemoryId],
  );

  const ownedCount = Object.keys(boxState.owned).length;
  const rainbowCount = Object.values(boxState.owned).filter((e) => e.dupePct === 100).length;

  const filteredBox = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fullRoster.filter((u) => {
      if (onlyOwned && !boxState.owned[u.id]) return false;
      if (filterType !== "ALL" && u.type !== filterType) return false;
      if (filterAlign !== "ALL" && u.alignment !== filterAlign) return false;
      if (filterSaga !== "ALL" && getDokkanUnitSaga(u) !== filterSaga) return false;
      if (filterCat !== "ALL" && !u.categories.includes(filterCat)) return false;
      if (
        q &&
        !`${u.name} ${u.subtitle} ${getDokkanUnitSaga(u)} ${u.categories.join(" ")} ${u.links.join(" ")}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [fullRoster, search, filterType, filterAlign, filterSaga, filterCat, onlyOwned, boxState.owned]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, filterType, filterAlign, filterSaga, filterCat, onlyOwned]);

  const pickerCandidates = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return fullRoster
      .filter((u) => {
        if (pickerOnlyOwned && !boxState.owned[u.id]) return false;
        if (
          q &&
          !`${u.name} ${u.subtitle} ${getDokkanUnitSaga(u)} ${u.categories.join(" ")}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .slice(0, 60);
  }, [fullRoster, pickerSearch, pickerOnlyOwned, boxState.owned]);

  const runAi = () => {
    const res = optimizeDokkanTeam(
      boxState.owned,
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

  const cropTargetUnit = cropUnitId ? unitMap[cropUnitId] ?? null : null;

  return (
    <div className="space-y-6 pb-8">
      {/* HERO */}
      <section className="dokkan-hero rounded-2xl border border-red-400/35 p-5 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="lr-badge rounded-full px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider">
                Dokkan Battle
              </span>
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                {fullRoster.length} Cartes LR/TUR · Orbes · Mémoires ·{" "}
                {catalogLoaded ? "Base officielle dokkanbattle.net" : "Chargement base…"}
              </span>
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              QG Dragon Ball Z : Dokkan Battle
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-zinc-300">
              Artworks officiels en fondu recadrables, vignettes de Sagas, Potentiel 55 %–100 % ★,
              ZLR/SEZA, Link Levels, 3 Sphères d&apos;aptitude (Bronze/Argent/Or), Mémoires de Soutien
              et Optimiseur IA de Rotations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/legends"
              className="inline-flex min-h-11 items-center rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 transition-colors"
            >
              ← Aller sur DB Legends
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
                className="inline-flex min-h-11 items-center rounded-xl border border-red-400/50 bg-red-500/20 px-3.5 py-2 text-xs font-bold text-red-100 hover:bg-red-500/30 transition-colors"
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
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">PV Équipe (×2 Lead)</div>
            <div className="mt-0.5 text-xl font-black text-emerald-300">
              {analysis.totalTeamHp.toLocaleString("fr-FR")}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Unités 200 %</div>
            <div className="mt-0.5 text-xl font-black text-amber-300">
              {analysis.covered200} / 6
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">Liens / Duo</div>
            <div className="mt-0.5 text-xl font-black text-sky-300">
              {analysis.avgLinksPerPair} <span className="text-xs font-normal text-zinc-400">({rainbowCount} ★)</span>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {(
            [
              { id: "builder", label: "Team Builder 200 % & Rotations" },
              { id: "box", label: `Ma Box Complète (${ownedCount}/${fullRoster.length})` },
              { id: "ai", label: "IA Optimiseur Dokkan" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-11 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                tab === t.id
                  ? "bg-red-500 text-white shadow-[0_0_24px_rgba(239,68,68,0.45)]"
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
                placeholder="Nom de l'équipe..."
                className="min-h-11 flex-1 min-w-[180px] rounded-xl border border-white/15 bg-black/50 px-3.5 text-sm text-white focus:border-red-400 focus:outline-none"
              />
              <select
                value={supportMemoryId}
                onChange={(e) => setSupportMemoryId(e.target.value)}
                title="Mémoire de Soutien active"
                className="min-h-11 rounded-xl border border-amber-400/40 bg-black/60 px-3 text-xs font-bold text-amber-200"
              >
                <option value="">Sans Mémoire de Soutien</option>
                {DOKKAN_SUPPORT_MEMORIES.map((m) => (
                  <option key={m.id} value={m.id}>
                    🎞️ {m.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={saveCurrentTeam}
                className="min-h-11 rounded-xl bg-red-500 px-4 text-xs font-extrabold text-white hover:bg-red-400 cursor-pointer"
              >
                Sauvegarder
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
              className="min-h-11 rounded-xl border border-amber-400/50 bg-amber-500/20 px-4 text-xs font-bold text-amber-100 hover:bg-amber-500/30 cursor-pointer"
            >
              Générer par l&apos;IA →
            </button>
          </div>

          {/* 6 Slots */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {slots.map((uid, idx) => {
              const unit = uid ? unitMap[uid] : null;
              const entry = uid ? boxState.owned[uid] : undefined;
              const isLeader = idx === 0;
              const typeCfg = unit ? DOKKAN_TYPES[unit.type] : null;
              const boost = unit && analysis.leader ? leaderBoostPct(analysis.leader, unit) : 0;
              const stats = unit
                ? computeDokkanUnitStats(unit, entry, boost, analysis.supportMemory)
                : null;
              const saga = unit ? getDokkanUnitSaga(unit) : "";

              return (
                <div
                  key={idx}
                  className={`game-card-lift relative overflow-hidden rounded-2xl border p-4 flex flex-col justify-between min-h-[240px] ${
                    isLeader
                      ? "border-red-400/70 bg-zinc-950/90 shadow-[0_0_24px_rgba(239,68,68,0.18)]"
                      : unit && boost === 0
                        ? "border-rose-500/60 bg-zinc-950/90"
                        : "border-white/12 bg-zinc-950/90"
                  }`}
                >
                  {unit && renderArtBackground(unit, true)}

                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                        isLeader
                          ? "bg-red-500 text-white"
                          : boost === 200
                            ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40"
                            : boost === 170
                              ? "bg-amber-500/25 text-amber-200 border border-amber-400/40"
                              : "bg-rose-500/30 text-rose-200 border border-rose-400/40"
                      }`}
                    >
                      {isLeader
                        ? "★ LEADER 200 %"
                        : unit
                          ? boost > 0
                            ? `LEAD +${boost} %`
                            : "HORS LEAD"
                          : `ALLIÉ #${idx + 1}`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {unit && (
                        <button
                          type="button"
                          onClick={() => setCropUnitId(unit.id)}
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

                  {unit && typeCfg && stats ? (
                    <div className="relative z-10 mt-3 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                            unit.rarity === "LR" ? "lr-badge" : "bg-zinc-700 text-white"
                          }`}
                        >
                          {unit.rarity}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-black"
                          style={{
                            color: typeCfg.color,
                            backgroundColor: typeCfg.bg,
                            border: `1px solid ${typeCfg.border}`,
                          }}
                        >
                          {unit.alignment === "Super" ? "S." : "E."} {typeCfg.label}
                        </span>
                        <span className="rounded border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                          {saga}
                        </span>
                        <span
                          className={`text-[11px] font-black ${
                            (entry?.dupePct ?? 55) === 100 ? "rainbow-star" : "text-amber-300"
                          }`}
                        >
                          {entry?.dupePct ?? 55} %{(entry?.dupePct ?? 55) === 100 ? " ★" : ""}
                        </span>
                        {entry?.eza && (
                          <span className="rounded bg-purple-500/30 border border-purple-400/40 px-1.5 py-0.5 text-[9px] font-black text-purple-200">
                            {entry.seza ? "SEZA" : "ZLR"}
                          </span>
                        )}
                      </div>

                      <div>
                        <div className="font-bold text-white leading-snug drop-shadow-sm">
                          {unit.name}
                        </div>
                        <div className="text-[11px] text-zinc-300">{unit.subtitle}</div>
                      </div>

                      {/* Live Dynamic Stats under Double Leader + Orbs + LL + Support Memory */}
                      <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-black/60 p-1.5 text-center">
                        <div>
                          <div className="text-[9px] uppercase text-zinc-400">PV</div>
                          <div className="text-[11px] font-extrabold text-emerald-300">
                            {fmtStat(stats.hp)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-zinc-400">ATQ</div>
                          <div className="text-[11px] font-extrabold text-amber-300">
                            {fmtStat(stats.atk)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-zinc-400">DÉF</div>
                          <div className="text-[11px] font-extrabold text-sky-300">
                            {fmtStat(stats.def)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-zinc-400">C/A/E</div>
                          <div className="text-[10px] font-extrabold text-purple-300">
                            {stats.crit}/{stats.aa}/{stats.dodge}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[10px] text-zinc-400 truncate">
                          LL {entry?.linkLevel ?? 5} · {unit.links.slice(0, 2).join(" · ")}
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
                      className="relative z-10 mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-black/30 py-8 text-xs font-bold text-zinc-400 hover:border-red-400/60 hover:text-red-300 transition-colors cursor-pointer"
                    >
                      + Choisir un personnage
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Rotations + Analysis + Saved Teams */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/12 bg-zinc-950/80 p-5 space-y-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-white">
                  Planificateur de Rotations, Stats & Liens
                </h2>
                <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-3 py-1 text-xs font-black text-amber-200">
                  Score : {analysis.totalScore.toLocaleString("fr-FR")}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">PV Total Équipe</div>
                  <div className="font-black text-emerald-300">
                    {analysis.totalTeamHp.toLocaleString("fr-FR")}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">ATQ Moy. (×2 Lead)</div>
                  <div className="font-black text-amber-300">
                    {analysis.avgUnitAtk.toLocaleString("fr-FR")}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="text-[10px] text-zinc-400">DÉF Moy. (×2 Lead)</div>
                  <div className="font-black text-sky-300">
                    {analysis.avgUnitDef.toLocaleString("fr-FR")}
                  </div>
                </div>
              </div>

              {analysis.rotations && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 space-y-1.5">
                    <div className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                      Rotation 1 · {analysis.rotations.rot1Links.length} liens partagés
                    </div>
                    <div className="text-xs font-bold text-white">
                      {analysis.rotations.rotation1[0].name} + {analysis.rotations.rotation1[1].name}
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

                  <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-3.5 space-y-1.5">
                    <div className="text-[11px] font-black uppercase tracking-wider text-sky-300">
                      Rotation 2 · {analysis.rotations.rot2Links.length} liens partagés
                    </div>
                    <div className="text-xs font-bold text-white">
                      {analysis.rotations.rotation2[0].name} + {analysis.rotations.rotation2[1].name}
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
                <ul className="space-y-1.5 text-xs text-rose-200">
                  {analysis.warnings.map((w, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-rose-400 font-black">!</span>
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
                  Sauvegarde tes équipes 200 % Red Zone pour les retrouver à tout moment.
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
              placeholder={`Rechercher parmi ${fullRoster.length} persos (Beast, Broly, Daima, Saga Boo...)`}
              className="min-h-11 flex-1 min-w-[200px] rounded-xl border border-white/15 bg-black/50 px-3.5 text-sm text-white focus:border-red-400 focus:outline-none"
            />
            <select
              value={filterSaga}
              onChange={(e) => setFilterSaga(e.target.value)}
              className="min-h-11 rounded-xl border border-white/15 bg-black/60 px-3 text-xs font-semibold text-zinc-200"
            >
              <option value="ALL">Toutes les Sagas</option>
              {DOKKAN_SAGAS.map((sg) => (
                <option key={sg} value={sg}>
                  {sg}
                </option>
              ))}
            </select>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as DokkanType | "ALL")}
              className="min-h-11 rounded-xl border border-white/15 bg-black/60 px-3 text-xs font-semibold text-zinc-200"
            >
              <option value="ALL">Tous types</option>
              {(Object.keys(DOKKAN_TYPES) as DokkanType[]).map((tp) => (
                <option key={tp} value={tp}>
                  {DOKKAN_TYPES[tp].label} ({tp})
                </option>
              ))}
            </select>
            <select
              value={filterAlign}
              onChange={(e) => setFilterAlign(e.target.value as DokkanAlignment | "ALL")}
              className="min-h-11 rounded-xl border border-white/15 bg-black/60 px-3 text-xs font-semibold text-zinc-200"
            >
              <option value="ALL">Super & Extrême</option>
              <option value="Super">Super</option>
              <option value="Extreme">Extrême</option>
            </select>
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="min-h-11 rounded-xl border border-white/15 bg-black/60 px-3 text-xs font-semibold text-zinc-200"
            >
              <option value="ALL">Toutes catégories</option>
              {DOKKAN_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <label className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-semibold text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyOwned}
                onChange={(e) => setOnlyOwned(e.target.checked)}
                className="accent-red-500"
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
              const typeCfg = DOKKAN_TYPES[unit.type];
              const saga = getDokkanUnitSaga(unit);
              const stats = computeDokkanUnitStats(unit, entry, 200, analysis.supportMemory);
              const isOrbsOpen = expandedOrbsUnitId === unit.id;

              return (
                <div
                  key={unit.id}
                  className={`game-card-lift relative overflow-hidden rounded-2xl border p-4 space-y-3 ${
                    isOwned
                      ? "border-red-400/55 bg-zinc-950/90 shadow-[0_0_22px_rgba(239,68,68,0.12)]"
                      : "border-white/10 bg-zinc-950/85"
                  }`}
                >
                  {renderArtBackground(unit, false)}

                  <div className="relative z-10 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                            unit.rarity === "LR" ? "lr-badge" : "bg-zinc-700 text-white"
                          }`}
                        >
                          {unit.rarity}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-black"
                          style={{
                            color: typeCfg.color,
                            backgroundColor: typeCfg.bg,
                            border: `1px solid ${typeCfg.border}`,
                          }}
                        >
                          {unit.alignment === "Super" ? "S." : "E."} {typeCfg.label}
                        </span>
                        <span className="rounded border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                          {saga}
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

                  {/* Live Dynamic Stats Strip (under double 200% Lead) */}
                  <div className="relative z-10 grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-black/60 p-2 text-center">
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">PV (200%)</div>
                      <div className="text-[11px] font-black text-emerald-300">
                        {fmtStat(stats.hp)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">ATQ</div>
                      <div className="text-[11px] font-black text-amber-300">
                        {fmtStat(stats.atk)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">DÉF</div>
                      <div className="text-[11px] font-black text-sky-300">
                        {fmtStat(stats.def)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] uppercase text-zinc-400">C/A/E</div>
                      <div className="text-[10px] font-black text-purple-300">
                        {stats.crit}/{stats.aa}/{stats.dodge}
                      </div>
                    </div>
                  </div>

                  {isOwned && entry && (
                    <div className="relative z-10 space-y-2.5 rounded-xl border border-white/10 bg-black/65 p-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {DUPE_OPTIONS.map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => patchOwned(unit.id, { dupePct: pct })}
                            className={`rounded-lg px-2 py-1 text-[11px] font-black cursor-pointer ${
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
                        <label className="flex items-center gap-1.5 text-zinc-200">
                          <span>Liens</span>
                          <select
                            value={entry.linkLevel}
                            onChange={(e) =>
                              patchOwned(unit.id, { linkLevel: Number(e.target.value) })
                            }
                            className="rounded-lg border border-white/15 bg-zinc-900 px-2 py-1 text-xs font-bold text-amber-300"
                          >
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lv) => (
                              <option key={lv} value={lv}>
                                LL {lv}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="flex items-center gap-2.5">
                          {(unit.ezaAvailable || unit.sezaAvailable) && (
                            <label className="inline-flex items-center gap-1 text-purple-200 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={entry.eza}
                                onChange={(e) => patchOwned(unit.id, { eza: e.target.checked })}
                                className="accent-purple-400"
                              />
                              ZLR
                            </label>
                          )}
                          {unit.sezaAvailable && (
                            <label className="inline-flex items-center gap-1 text-amber-200 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(entry.seza)}
                                onChange={(e) => patchOwned(unit.id, { seza: e.target.checked })}
                                className="accent-amber-400"
                              />
                              SEZA
                            </label>
                          )}
                        </div>
                      </div>

                      {/* 3 Skill Orbs Toggle */}
                      <div className="pt-1 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => setExpandedOrbsUnitId(isOrbsOpen ? null : unit.id)}
                          className="text-[11px] font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
                        >
                          {isOrbsOpen
                            ? "▾ Masquer Sphères d'aptitude (3)"
                            : "▸ Sphères d'aptitude (Bronze / Argent / Or)"}
                        </button>
                        {isOrbsOpen && (
                          <div className="mt-2 space-y-1.5">
                            <select
                              value={entry.skillOrbs?.bronze ?? ""}
                              onChange={(e) =>
                                patchSkillOrb(unit.id, "bronze", e.target.value || null)
                              }
                              className="w-full rounded-lg border border-orange-400/35 bg-zinc-900 px-2 py-1 text-[11px] text-orange-200"
                            >
                              <option value="">🥉 Bronze : Aucune</option>
                              {BRONZE_ORBS.map((o) => (
                                <option key={o.id} value={o.id}>
                                  🥉 {o.name}
                                </option>
                              ))}
                            </select>
                            <select
                              value={entry.skillOrbs?.silver ?? ""}
                              onChange={(e) =>
                                patchSkillOrb(unit.id, "silver", e.target.value || null)
                              }
                              className="w-full rounded-lg border border-zinc-400/35 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-200"
                            >
                              <option value="">🥈 Argent : Aucune</option>
                              {SILVER_ORBS.map((o) => (
                                <option key={o.id} value={o.id}>
                                  🥈 {o.name}
                                </option>
                              ))}
                            </select>
                            <select
                              value={entry.skillOrbs?.gold ?? ""}
                              onChange={(e) =>
                                patchSkillOrb(unit.id, "gold", e.target.value || null)
                              }
                              className="w-full rounded-lg border border-amber-400/45 bg-zinc-900 px-2 py-1 text-[11px] text-amber-200"
                            >
                              <option value="">🥇 Or : Aucune</option>
                              {GOLD_ORBS.map((o) => (
                                <option key={o.id} value={o.id}>
                                  🥇 {o.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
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
                className="min-h-11 rounded-xl border border-red-400/50 bg-red-500/15 px-6 text-xs font-extrabold text-red-200 hover:bg-red-500/25 cursor-pointer"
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
          <div className="rounded-2xl border border-amber-400/35 bg-zinc-950/85 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-white">Optimiseur IA Dokkan Battle</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Analyse ta Box ({ownedCount} personnages), sélectionne le meilleur Leader 200 %,
                choisit la Mémoire de Soutien optimale et calcule tes deux Rotations de liens.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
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
                  className={`min-h-11 rounded-xl px-4 text-xs font-bold cursor-pointer ${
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
                  value={aiForcedLeader}
                  onChange={(e) => setAiForcedLeader(e.target.value)}
                  className="min-h-11 max-w-xs rounded-xl border border-amber-400/40 bg-black/60 px-3 text-xs font-bold text-amber-200"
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
            <div className="rounded-2xl border border-red-400/40 bg-zinc-950/90 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    {aiResult.usedFullRosterFallback
                      ? "Mode Simulation (ajoute 6+ persos dans ta Box pour personnaliser)"
                      : "Calculé exclusivement depuis ta Box Dokkan"}
                  </div>
                  <div className="mt-1 text-lg font-extrabold text-white">
                    {aiResult.analysis.covered200}/6 à 200 % · PV :{" "}
                    {aiResult.analysis.totalTeamHp.toLocaleString("fr-FR")} · Liens/duo :{" "}
                    {aiResult.analysis.avgLinksPerPair}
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
                  const tc = DOKKAN_TYPES[u.type];
                  return (
                    <div
                      key={id}
                      className="relative overflow-hidden rounded-xl border border-white/15 bg-zinc-950/90 p-3.5 min-h-[110px]"
                    >
                      {renderArtBackground(u, true)}
                      <div className="relative z-10">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black text-red-300">
                            {i === 0 ? "★ LEADER 200 %" : `ALLIÉ #${i + 1}`}
                          </span>
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-black"
                            style={{ color: tc.color, backgroundColor: tc.bg }}
                          >
                            {tc.label}
                          </span>
                        </div>
                        <div className="mt-1 font-bold text-white text-sm">{u.name}</div>
                        <div className="text-[10px] text-amber-200/90">{getDokkanUnitSaga(u)}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <ul className="space-y-1.5 text-xs text-zinc-200">
                {aiResult.reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-red-400 font-black">▸</span>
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
            className="max-h-[84vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-red-400/40 bg-zinc-950 p-4 flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white">
                Choisir un personnage ({activeSlotPicker === 0 ? "Leader 200 %" : `Allié #${activeSlotPicker + 1}`})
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
                placeholder="Rechercher par nom, saga ou catégorie..."
                className="min-h-10 flex-1 rounded-xl border border-white/15 bg-black/60 px-3 text-xs text-white focus:border-red-400 focus:outline-none"
              />
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pickerOnlyOwned}
                  onChange={(e) => setPickerOnlyOwned(e.target.checked)}
                  className="accent-red-500"
                />
                Ma Box uniquement
              </label>
            </div>
            <div className="overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
              {pickerCandidates.map((u) => {
                const tc = DOKKAN_TYPES[u.type];
                const owned = boxState.owned[u.id];
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => assignSlot(activeSlotPicker, u.id)}
                    className="relative overflow-hidden flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-zinc-900/90 p-3 text-left hover:border-red-400/60 cursor-pointer"
                  >
                    {renderArtBackground(u, false)}
                    <div className="relative z-10 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-black"
                          style={{ color: tc.color, backgroundColor: tc.bg }}
                        >
                          {tc.label}
                        </span>
                        <span className="text-[10px] font-bold text-amber-300">{u.rarity}</span>
                        <span className="text-[10px] text-zinc-300 truncate">{getDokkanUnitSaga(u)}</span>
                      </div>
                      <div className="mt-0.5 truncate text-xs font-bold text-white">{u.name}</div>
                    </div>
                    {owned && (
                      <span className="relative z-10 shrink-0 rounded bg-emerald-500/25 border border-emerald-400/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                        {owned.dupePct}%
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
