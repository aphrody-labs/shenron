// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  LEGENDS_ELEMENTS,
  LEGENDS_ROSTER,
  LEGENDS_TAGS,
  LEGENDS_UNIT_MAP,
  analyzeLegendsTeam,
  effectiveLegendsPower,
  getMultiZPowerTips,
  optimizeLegendsTeam,
  type LegendsBoxState,
  type LegendsElement,
  type LegendsOptimizerMode,
  type LegendsOwnedEntry,
  type LegendsRarity,
  type LegendsSavedTeam,
  type LegendsUnit,
} from "@/lib/legends-data";

const LOCAL_STORAGE_KEY = "dbfr:legends-box:v1";

function StarsDisplay({ stars }: { stars: number }) {
  const red = Math.max(0, Math.min(7, stars - 7));
  const yellow = red > 0 ? 7 - red : Math.max(1, Math.min(7, stars));
  return (
    <span className="inline-flex items-center gap-0.5 text-[11px] leading-none" title={`${stars}★`}>
      {Array.from({ length: red }).map((_, i) => (
        <span key={`r${i}`} className="text-rose-400">
          ★
        </span>
      ))}
      {Array.from({ length: yellow }).map((_, i) => (
        <span key={`y${i}`} className="text-amber-300">
          ★
        </span>
      ))}
      <span className="ml-1 font-mono text-[10px] font-bold text-zinc-300">{stars}★</span>
    </span>
  );
}

function RarityBadge({ rarity }: { rarity: LegendsRarity }) {
  if (rarity === "ULTRA") {
    return (
      <span className="ultra-badge rounded px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
        ULTRA
      </span>
    );
  }
  if (rarity === "LL") {
    return (
      <span className="ll-badge rounded px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
        LL
      </span>
    );
  }
  return (
    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
      SP
    </span>
  );
}

export function LegendsHubClient({
  initialAuthenticated,
  initialState,
}: {
  initialAuthenticated: boolean;
  initialState: LegendsBoxState;
}) {
  const [authenticated] = useState(initialAuthenticated);
  const [boxState, setBoxState] = useState<LegendsBoxState>(initialState);
  const [activeTab, setActiveTab] = useState<"builder" | "box" | "saved">("builder");
  const [slotIds, setSlotIds] = useState<(string | null)[]>([null, null, null, null, null, null]);
  const [teamName, setTeamName] = useState("Ma Team PvP");
  const [optMode, setOptMode] = useState<LegendsOptimizerMode>("balanced");
  const [forcedLeaderId, setForcedLeaderId] = useState<string>("");
  const [aiReasons, setAiReasons] = useState<string[]>([]);
  const [aiFallbackNote, setAiFallbackNote] = useState(false);

  // Picker modal state
  const [pickingSlot, setPickingSlot] = useState<number | null>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerOwnedOnly, setPickerOwnedOnly] = useState(false);

  // Box filters
  const [boxQuery, setBoxQuery] = useState("");
  const [boxRarity, setBoxRarity] = useState<"all" | LegendsRarity>("all");
  const [boxElement, setBoxElement] = useState<"all" | LegendsElement>("all");
  const [boxTag, setBoxTag] = useState<string>("all");
  const [boxOwnedOnly, setBoxOwnedOnly] = useState(false);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Guest fallback persistence in localStorage
  useEffect(() => {
    if (authenticated) return;
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LegendsBoxState;
        if (parsed && typeof parsed === "object" && parsed.owned) {
          setBoxState({
            owned: parsed.owned ?? {},
            teams: Array.isArray(parsed.teams) ? parsed.teams : [],
          });
        }
      }
    } catch {
      // ignore
    }
  }, [authenticated]);

  const persistState = async (next: LegendsBoxState, silent = false) => {
    setBoxState(next);
    if (!authenticated) {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      if (!silent) {
        setStatusMsg({
          ok: true,
          text: "Enregistré localement (connecte-toi avec Discord pour synchroniser sur ton compte).",
        });
      }
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/legends/box", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: next }),
      });
      if (!res.ok) {
        if (!silent) setStatusMsg({ ok: false, text: "Erreur lors de la synchronisation." });
        return;
      }
      if (!silent) {
        setStatusMsg({ ok: true, text: "Box & équipes Dragon Ball Legends synchronisées !" });
      }
    } finally {
      setSaving(false);
    }
  };

  const ownedCount = useMemo(() => Object.keys(boxState.owned).length, [boxState.owned]);
  const analysis = useMemo(
    () => analyzeLegendsTeam(slotIds, boxState.owned),
    [slotIds, boxState.owned],
  );
  const multiZTips = useMemo(() => getMultiZPowerTips(boxState.owned), [boxState.owned]);

  const filteredBoxRoster = useMemo(() => {
    const q = boxQuery.trim().toLowerCase();
    return LEGENDS_ROSTER.filter((u) => {
      if (boxOwnedOnly && !boxState.owned[u.id]) return false;
      if (boxRarity !== "all" && u.rarity !== boxRarity) return false;
      if (boxElement !== "all" && u.element !== boxElement) return false;
      if (boxTag !== "all" && !u.tags.includes(boxTag)) return false;
      if (q && !`${u.name} ${u.subtitle} ${u.tags.join(" ")}`.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [boxQuery, boxRarity, boxElement, boxTag, boxOwnedOnly, boxState.owned]);

  const pickerUnits = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    const usedSet = new Set(slotIds.filter((x): x is string => Boolean(x)));
    return [...LEGENDS_ROSTER]
      .filter((u) => {
        if (pickerOwnedOnly && !boxState.owned[u.id]) return false;
        if (q && !`${u.name} ${u.subtitle} ${u.tags.join(" ")}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aOwned = boxState.owned[a.id] ? 1 : 0;
        const bOwned = boxState.owned[b.id] ? 1 : 0;
        if (aOwned !== bOwned) return bOwned - aOwned;
        const aUsed = usedSet.has(a.id) ? 1 : 0;
        const bUsed = usedSet.has(b.id) ? 1 : 0;
        if (aUsed !== bUsed) return aUsed - bUsed;
        return (
          effectiveLegendsPower(b, boxState.owned[b.id]) -
          effectiveLegendsPower(a, boxState.owned[a.id])
        );
      });
  }, [pickerQuery, pickerOwnedOnly, boxState.owned, slotIds]);

  const toggleOwned = (unit: LegendsUnit) => {
    const nextOwned = { ...boxState.owned };
    if (nextOwned[unit.id]) {
      delete nextOwned[unit.id];
    } else {
      nextOwned[unit.id] = {
        stars: unit.rarity === "ULTRA" ? 5 : 6,
        zenkai: unit.zenkaiEligible ? 7 : 0,
        artsBoost: false,
      };
    }
    void persistState({ ...boxState, owned: nextOwned }, true);
  };

  const updateOwned = (unitId: string, patch: Partial<LegendsOwnedEntry>) => {
    const cur = boxState.owned[unitId] ?? { stars: 6, zenkai: 0, artsBoost: false };
    const nextOwned = {
      ...boxState.owned,
      [unitId]: {
        stars: Math.max(1, Math.min(14, patch.stars ?? cur.stars)),
        zenkai: Math.max(0, Math.min(7, patch.zenkai ?? cur.zenkai)),
        artsBoost: patch.artsBoost ?? cur.artsBoost,
      },
    };
    void persistState({ ...boxState, owned: nextOwned }, true);
  };

  const handleOptimize = () => {
    const res = optimizeLegendsTeam(
      boxState.owned,
      optMode,
      optMode === "leader" ? forcedLeaderId || null : null,
    );
    setSlotIds(res.slotIds);
    setAiReasons(res.reasons);
    setAiFallbackNote(res.usedFullRosterFallback);
    setStatusMsg({
      ok: true,
      text: res.usedFullRosterFallback
        ? "Équipe méta générée (ajoute au moins 6 persos dans « Ma Box » pour optimiser sur TA box exacte)."
        : "🤖 Meilleure équipe calculée à partir de ta Box et de tes étoiles !",
    });
  };

  const handleSaveTeam = () => {
    if (slotIds.every((s) => !s)) {
      setStatusMsg({ ok: false, text: "Ajoute au moins un personnage avant de sauvegarder." });
      return;
    }
    const cleanName = teamName.trim() || "Équipe Legends";
    const newTeam: LegendsSavedTeam = {
      id: `team_${Date.now().toString(36)}`,
      name: cleanName,
      slotIds: [...slotIds],
      updatedAt: Date.now(),
    };
    const nextTeams = [newTeam, ...boxState.teams.filter((t) => t.name !== cleanName)].slice(0, 10);
    void persistState({ ...boxState, teams: nextTeams }, false);
  };

  const handleDeleteTeam = (id: string) => {
    const nextTeams = boxState.teams.filter((t) => t.id !== id);
    void persistState({ ...boxState, teams: nextTeams }, false);
  };

  const handlePickUnit = (unitId: string) => {
    if (pickingSlot === null) return;
    setSlotIds((prev) => {
      const next = prev.map((id) => (id === unitId ? null : id));
      next[pickingSlot] = unitId;
      return next;
    });
    setPickingSlot(null);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* HERO DRAGON BALL LEGENDS */}
      <section className="legends-hero rounded-3xl border border-amber-400/35 p-5 shadow-2xl sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="ultra-badge rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-widest">
                Dragon Ball Legends
              </span>
              <span className="rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[11px] font-semibold text-zinc-200">
                {ownedCount} / {LEGENDS_ROSTER.length} unités dans ta Box
              </span>
              {saving && (
                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                  Synchronisation…
                </span>
              )}
            </div>
            <h1 className="font-saiyan text-3xl tracking-wide text-white sm:text-5xl">
              Team Builder &amp; Box IA — DB Legends
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-zinc-300 sm:text-sm">
              Enregistre tes personnages avec leurs{" "}
              <strong className="text-amber-300">étoiles (1★ à 14★)</strong> et{" "}
              <strong className="text-purple-300">Zenkai (I–VII)</strong>, laisse l&apos;IA composer
              ta meilleure équipe PvP (règle du{" "}
              <strong className="text-cyan-300">Leader Slot</strong> incluse) et sauvegarde tes
              compositions.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/dokkan"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2 text-xs font-extrabold text-rose-100 transition hover:bg-rose-500/25"
            >
              🔥 Passer sur Dokkan Battle →
            </Link>
            {!authenticated && (
              <Link
                href="/signin"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-dbz-orange px-4 py-2 text-xs font-extrabold text-black transition hover:bg-amber-400"
              >
                Connexion Discord (Sync Box)
              </Link>
            )}
          </div>
        </div>

        {/* Navigation par Onglets */}
        <div
          role="tablist"
          aria-label="Sections Dragon Ball Legends"
          className="mobile-scroll-x mt-6 flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {[
            { id: "builder" as const, label: "🤖 Optimiseur IA & Team Builder" },
            { id: "box" as const, label: `📦 Ma Box & Étoiles (${ownedCount})` },
            { id: "saved" as const, label: `💾 Mes Équipes (${boxState.teams.length}) & Multi-Z` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-extrabold transition ${
                activeTab === tab.id
                  ? "border-amber-400 bg-amber-500/20 text-amber-100"
                  : "border-white/12 bg-black/40 text-zinc-300 hover:border-white/30 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {statusMsg && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold sm:text-sm ${
            statusMsg.ok
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          <span>{statusMsg.text}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="min-h-9 min-w-9 text-xs opacity-75 hover:opacity-100"
            aria-label="Fermer"
          >
            ✕
          </button>
        </div>
      )}

      {/* ONGLET 1 : OPTIMISEUR IA & TEAM BUILDER */}
      {activeTab === "builder" && (
        <div className="space-y-6">
          {/* Panneau Optimiseur IA */}
          <section className="rounded-3xl border border-purple-400/35 bg-dbz-card p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-widest text-purple-300">
                  Intelligence Tactique DB Legends
                </p>
                <h2 className="text-xl font-bold text-white">
                  Générateur IA de la Meilleure Équipe
                </h2>
                <p className="text-xs text-zinc-400">
                  Analyse tes unités possédées, leurs étoiles (1★–14★), leurs éveils Zenkai et la
                  règle du Leader Slot pour trouver ta composition la plus forte.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOptimize}
                className="min-h-11 shrink-0 rounded-xl bg-gradient-to-r from-amber-400 via-dbz-orange to-fuchsia-500 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-black shadow-lg transition hover:brightness-110"
              >
                🤖 Calculer ma meilleure équipe
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {(
                [
                  ["balanced", "⚔️ Meta PvP Équilibré"],
                  ["synergy", "🔗 Synergie Tag Max"],
                  ["zenkai", "🔥 Focus Banc Zenkai"],
                  ["leader", "👑 Autour d'un Leader"],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setOptMode(m)}
                  className={`min-h-11 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    optMode === m
                      ? "border-purple-400 bg-purple-500/20 text-purple-100"
                      : "border-white/12 bg-black/35 text-zinc-300 hover:border-white/30"
                  }`}
                >
                  {label}
                </button>
              ))}

              {optMode === "leader" && (
                <select
                  value={forcedLeaderId}
                  onChange={(e) => setForcedLeaderId(e.target.value)}
                  aria-label="Choisir un Leader"
                  className="min-h-11 rounded-xl border border-amber-400/40 bg-black/60 px-3 text-xs font-semibold text-white"
                >
                  <option value="">— Choisir le Leader —</option>
                  {LEGENDS_ROSTER.map((u) => (
                    <option key={u.id} value={u.id}>
                      {boxState.owned[u.id] ? "★ " : ""}
                      {u.name} ({u.rarity} {u.element})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {aiReasons.length > 0 && (
              <div className="mt-4 rounded-2xl border border-emerald-400/35 bg-emerald-950/25 p-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  Analyse de l&apos;IA{" "}
                  {aiFallbackNote ? "(Mode Découverte · Roster complet)" : "(Basé sur ta Box)"}
                </p>
                <ul className="mt-2 space-y-1 text-xs text-zinc-200">
                  {aiReasons.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Grille 6 Slots (1 Leader + 2 Core + 3 Bench) */}
          <section className="rounded-3xl border border-white/12 bg-dbz-card p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Équipe Active (6 emplacements)</h2>
                <p className="text-xs text-zinc-400">
                  Clique sur un emplacement pour choisir ou remplacer un personnage.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Nom de l'équipe…"
                  aria-label="Nom de l'équipe"
                  className="min-h-11 rounded-xl border border-white/15 bg-black/50 px-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveTeam}
                  className="min-h-11 rounded-xl bg-dbz-orange px-4 text-xs font-extrabold text-black transition hover:bg-amber-400"
                >
                  💾 Sauvegarder
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSlotIds([null, null, null, null, null, null]);
                    setAiReasons([]);
                  }}
                  className="min-h-11 rounded-xl border border-white/15 px-3 text-xs font-semibold text-zinc-300 hover:border-rose-400/50 hover:text-rose-200"
                >
                  Vider
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {slotIds.map((uid, idx) => {
                const unit = uid ? LEGENDS_UNIT_MAP[uid] : null;
                const entry = unit ? boxState.owned[unit.id] : undefined;
                const slotLabel =
                  idx === 0
                    ? "👑 LEADER SLOT"
                    : idx < 3
                      ? `⚔️ CORE #${idx + 1}`
                      : `🛡️ BANC #${idx - 2}`;
                const elMeta = unit ? LEGENDS_ELEMENTS[unit.element] : null;
                return (
                  <div
                    key={idx}
                    className={`game-card-lift flex flex-col justify-between rounded-2xl border p-4 ${
                      idx === 0
                        ? "border-amber-400/60 bg-gradient-to-br from-amber-500/15 via-black/55 to-black/70"
                        : idx < 3
                          ? "border-cyan-400/30 bg-black/45"
                          : "border-white/12 bg-black/35"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                        {slotLabel}
                      </span>
                      {unit && (
                        <button
                          type="button"
                          onClick={() =>
                            setSlotIds((prev) => prev.map((v, i) => (i === idx ? null : v)))
                          }
                          className="rounded-lg px-2 py-1 text-[11px] text-zinc-400 hover:bg-white/10 hover:text-rose-300"
                          aria-label={`Retirer ${unit.name}`}
                        >
                          Retirer
                        </button>
                      )}
                    </div>

                    {unit && elMeta ? (
                      <button
                        type="button"
                        onClick={() => setPickingSlot(idx)}
                        className="mt-2 flex flex-col items-start gap-1.5 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <RarityBadge rarity={unit.rarity} />
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-black"
                            style={{
                              color: elMeta.color,
                              backgroundColor: elMeta.bg,
                              border: `1px solid ${elMeta.border}`,
                            }}
                          >
                            {unit.element}
                          </span>
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-zinc-200">
                            Tier {unit.tier}
                          </span>
                          {entry?.zenkai ? (
                            <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-black text-amber-200">
                              Z{entry.zenkai}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-sm font-extrabold text-white">{unit.name}</p>
                        <p className="text-[11px] text-zinc-400">{unit.subtitle}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <StarsDisplay stars={entry?.stars ?? (unit.rarity === "ULTRA" ? 5 : 6)} />
                          {!entry && (
                            <span className="text-[10px] text-zinc-500">
                              (non enregistré en Box)
                            </span>
                          )}
                        </div>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPickingSlot(idx)}
                        className="mt-3 flex min-h-20 w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-white/[0.02] p-3 text-xs font-bold text-zinc-400 transition hover:border-amber-400/60 hover:text-amber-200"
                      >
                        + Choisir un personnage
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Statistiques & Synergie en Direct */}
            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-amber-400/25 bg-black/45 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Bonus de Capacité
                </p>
                <p className="mt-1 font-saiyan text-2xl text-white">
                  {analysis.abilityBonusPct.toLocaleString("fr-FR")} %
                </p>
              </div>
              <div className="rounded-2xl border border-purple-400/25 bg-black/45 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                  Tag Dominant
                </p>
                <p className="mt-1 truncate text-base font-extrabold text-white">
                  {analysis.dominantTag ?? "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-cyan-400/25 bg-black/45 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  Buffs Zenkai Actifs
                </p>
                <p className="mt-1 font-saiyan text-2xl text-cyan-200">
                  {analysis.zenkaiBuffCount}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-400/25 bg-black/45 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Score Tactique IA
                </p>
                <p className="mt-1 font-saiyan text-2xl text-emerald-300">{analysis.totalScore}</p>
              </div>
            </div>

            {/* Roue des Couleurs & Points Clés */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/40 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-zinc-400">Couleurs :</span>
                {(["RED", "YEL", "PUR", "GRN", "BLU"] as const).map((el) => {
                  const meta = LEGENDS_ELEMENTS[el];
                  const count = analysis.elementCounts[el];
                  return (
                    <span
                      key={el}
                      className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] font-bold"
                      style={{
                        borderColor: count > 0 ? meta.border : "rgba(255,255,255,0.1)",
                        backgroundColor: count > 0 ? meta.bg : "transparent",
                        color: count > 0 ? meta.color : "#71717a",
                      }}
                    >
                      {el} ×{count}
                    </span>
                  );
                })}
              </div>
              <span className="font-mono text-[10px] text-zinc-500">
                RED &gt; YEL &gt; PUR &gt; GRN &gt; BLU &gt; RED
              </span>
            </div>

            {(analysis.strengths.length > 0 || analysis.warnings.length > 0) && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {analysis.strengths.map((s, i) => (
                  <p
                    key={`s${i}`}
                    className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
                  >
                    ✓ {s}
                  </p>
                ))}
                {analysis.warnings.map((w, i) => (
                  <p
                    key={`w${i}`}
                    className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
                  >
                    ⚠ {w}
                  </p>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ONGLET 2 : MA BOX & ÉTOILES (1★ à 14★) */}
      {activeTab === "box" && (
        <section className="space-y-4 rounded-3xl border border-white/12 bg-dbz-card p-5 sm:p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">Ma Box Dragon Ball Legends</h2>
              <p className="text-xs text-zinc-400">
                Coche tes personnages possédés, règle leurs étoiles (1★–7★ jaunes, 8★–14★ rouges) et
                leur Zenkai. L&apos;IA utilisera ces données exactes !
              </p>
            </div>
            <input
              type="search"
              value={boxQuery}
              onChange={(e) => setBoxQuery(e.target.value)}
              placeholder="Rechercher un personnage ou un tag…"
              className="min-h-11 w-full rounded-xl border border-white/15 bg-black/50 px-3.5 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none lg:max-w-xs"
            />
          </div>

          {/* Filtres rapides */}
          <div className="space-y-2">
            <div className="mobile-scroll-x flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <button
                type="button"
                onClick={() => setBoxOwnedOnly((v) => !v)}
                className={`min-h-11 shrink-0 rounded-xl border px-3 text-xs font-bold transition sm:min-h-9 ${
                  boxOwnedOnly
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                    : "border-white/12 bg-black/35 text-zinc-300"
                }`}
              >
                ✓ Possédés ({ownedCount})
              </button>
              {(["all", "ULTRA", "LL", "SP"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setBoxRarity(r)}
                  className={`min-h-11 shrink-0 rounded-xl border px-3 text-xs font-bold transition sm:min-h-9 ${
                    boxRarity === r
                      ? "border-amber-400 bg-amber-500/20 text-amber-100"
                      : "border-white/12 bg-black/35 text-zinc-400 hover:text-white"
                  }`}
                >
                  {r === "all" ? "Toutes raretés" : r}
                </button>
              ))}
              {(["all", "RED", "YEL", "PUR", "GRN", "BLU"] as const).map((el) => (
                <button
                  key={el}
                  type="button"
                  onClick={() => setBoxElement(el)}
                  className={`min-h-11 shrink-0 rounded-xl border px-3 text-xs font-bold transition sm:min-h-9 ${
                    boxElement === el
                      ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                      : "border-white/12 bg-black/35 text-zinc-400 hover:text-white"
                  }`}
                >
                  {el === "all" ? "Toutes couleurs" : el}
                </button>
              ))}
            </div>

            <div className="mobile-scroll-x flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <button
                type="button"
                onClick={() => setBoxTag("all")}
                className={`min-h-11 shrink-0 rounded-full border px-3 text-[11px] font-bold sm:min-h-8 ${
                  boxTag === "all"
                    ? "border-white/40 bg-white/15 text-white"
                    : "border-white/10 bg-black/35 text-zinc-400"
                }`}
              >
                Tous les Tags
              </button>
              {LEGENDS_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setBoxTag(boxTag === tag ? "all" : tag)}
                  className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-3 text-[11px] font-bold sm:min-h-8 ${
                    boxTag === tag
                      ? "border-purple-400 bg-purple-500/20 text-purple-100"
                      : "border-white/10 bg-black/35 text-zinc-400 hover:text-white"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Grille de la Box */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredBoxRoster.map((unit) => {
              const entry = boxState.owned[unit.id];
              const isOwned = Boolean(entry);
              const elMeta = LEGENDS_ELEMENTS[unit.element];
              return (
                <article
                  key={unit.id}
                  className={`rounded-2xl border p-4 transition ${
                    isOwned
                      ? "border-amber-400/45 bg-gradient-to-br from-amber-500/10 via-black/45 to-black/60"
                      : "border-white/10 bg-black/35"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <RarityBadge rarity={unit.rarity} />
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-black"
                          style={{
                            color: elMeta.color,
                            backgroundColor: elMeta.bg,
                            border: `1px solid ${elMeta.border}`,
                          }}
                        >
                          {unit.element}
                        </span>
                        <span className="text-[10px] font-bold text-zinc-400">
                          Tier {unit.tier}
                        </span>
                      </div>
                      <h3 className="mt-1.5 truncate text-sm font-extrabold text-white">
                        {unit.name}
                      </h3>
                      <p className="truncate text-[11px] text-zinc-400">{unit.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleOwned(unit)}
                      className={`min-h-11 shrink-0 rounded-xl border px-3 text-xs font-extrabold transition ${
                        isOwned
                          ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                          : "border-white/15 bg-white/5 text-zinc-300 hover:border-amber-400"
                      }`}
                    >
                      {isOwned ? "✓ Possédé" : "+ Ajouter"}
                    </button>
                  </div>

                  {/* Tags */}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {unit.tags.slice(0, 4).map((t) => (
                      <span
                        key={t}
                        className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] text-zinc-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  {/* Contrôles Étoiles & Zenkai si possédé */}
                  {isOwned && entry && (
                    <div className="mt-3 space-y-2.5 border-t border-white/10 pt-3">
                      <div className="flex items-center justify-between gap-2">
                        <StarsDisplay stars={entry.stars} />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateOwned(unit.id, { stars: entry.stars - 1 })}
                            className="h-9 w-9 rounded-lg border border-white/15 bg-black/50 text-xs font-black text-white hover:border-amber-400"
                            aria-label="Retirer une étoile"
                          >
                            −
                          </button>
                          <button
                            type="button"
                            onClick={() => updateOwned(unit.id, { stars: entry.stars + 1 })}
                            className="h-9 w-9 rounded-lg border border-white/15 bg-black/50 text-xs font-black text-white hover:border-amber-400"
                            aria-label="Ajouter une étoile"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            onClick={() => updateOwned(unit.id, { stars: 14 })}
                            className="h-9 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2 text-[10px] font-black text-rose-200 hover:bg-rose-500/25"
                          >
                            14★
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        {unit.zenkaiEligible ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-amber-300">Zenkai :</span>
                            <select
                              value={entry.zenkai}
                              onChange={(e) =>
                                updateOwned(unit.id, { zenkai: Number(e.target.value) })
                              }
                              aria-label={`Rang Zenkai de ${unit.name}`}
                              className="min-h-9 rounded-lg border border-amber-400/35 bg-black/60 px-2 text-xs font-bold text-amber-200"
                            >
                              <option value={0}>Aucun</option>
                              {[1, 2, 3, 4, 5, 6, 7].map((z) => (
                                <option key={z} value={z}>
                                  Zenkai {z}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <span className="text-zinc-500">
                            Puissance eff. : {effectiveLegendsPower(unit, entry)}
                          </span>
                        )}
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-zinc-300">
                          <input
                            type="checkbox"
                            checked={Boolean(entry.artsBoost)}
                            onChange={(e) => updateOwned(unit.id, { artsBoost: e.target.checked })}
                            className="h-4 w-4 accent-amber-400"
                          />
                          Arts Boost 99
                        </label>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ONGLET 3 : ÉQUIPES SAUVEGARDÉES & CONSEILLER MULTI-Z POWER */}
      {activeTab === "saved" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-white/12 bg-dbz-card p-5 sm:p-6">
            <h2 className="text-lg font-bold text-white">Équipes Sauvegardées</h2>
            {boxState.teams.length === 0 ? (
              <p className="mt-3 text-xs text-zinc-400">
                Aucune équipe sauvegardée. Construis ou génère une équipe par IA dans le premier
                onglet puis clique sur « Sauvegarder ».
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {boxState.teams.map((team) => {
                  const tAnalysis = analyzeLegendsTeam(team.slotIds, boxState.owned);
                  return (
                    <div
                      key={team.id}
                      className="rounded-2xl border border-white/10 bg-black/40 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-extrabold text-white">{team.name}</p>
                          <p className="text-[11px] text-amber-300">
                            {tAnalysis.abilityBonusPct.toLocaleString("fr-FR")} % Capacité · Tag{" "}
                            {tAnalysis.dominantTag ?? "Mixte"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSlotIds(team.slotIds);
                              setTeamName(team.name);
                              setActiveTab("builder");
                            }}
                            className="min-h-10 rounded-xl bg-dbz-orange px-3 text-xs font-extrabold text-black"
                          >
                            Charger
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTeam(team.id)}
                            className="min-h-10 rounded-xl border border-white/15 px-3 text-xs text-zinc-300 hover:border-rose-400 hover:text-rose-200"
                          >
                            Supprimer
                          </button>
                        </div>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {team.slotIds.map((id, i) => {
                          const u = id ? LEGENDS_UNIT_MAP[id] : null;
                          if (!u) return null;
                          return (
                            <span
                              key={`${team.id}-${i}`}
                              className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-zinc-200"
                            >
                              {i === 0 ? "👑 " : ""}
                              {u.name}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-amber-400/30 bg-dbz-card p-5 sm:p-6">
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
              Optimisation de Box
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-white">
              Priorités Multi-Z Power Recommandées
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Détecte automatiquement les personnages de ta Box à 1★ d&apos;un palier clé (6★
              Capacité Z III, 7★ Zenkai, 9★ pic de stats).
            </p>
            {multiZTips.length === 0 ? (
              <p className="mt-4 rounded-xl border border-white/10 bg-black/35 p-4 text-xs text-zinc-400">
                Ajoute tes personnages LL / Sparking dans « Ma Box » avec leurs étoiles exactes pour
                recevoir tes priorités Multi-Z Power !
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {multiZTips.map((tip) => (
                  <div
                    key={tip.unit.id}
                    className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-white">{tip.unit.name}</p>
                      <span className="font-mono text-xs font-black text-amber-300">
                        {tip.stars}★ → {tip.targetStars}★
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-300">{tip.tip}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* MODALE SÉLECTEUR DE PERSONNAGE POUR UN SLOT */}
      {pickingSlot !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choisir un personnage Legends"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setPickingSlot(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl border border-amber-400/40 bg-dbz-card p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-white">
                Choisir un personnage (Emplacement #{pickingSlot + 1})
              </h3>
              <button
                type="button"
                onClick={() => setPickingSlot(null)}
                className="min-h-10 min-w-10 rounded-xl border border-white/15 text-xs font-bold text-zinc-300"
              >
                ✕
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Nom, tag, couleur…"
                className="min-h-11 flex-1 rounded-xl border border-white/15 bg-black/55 px-3 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => setPickerOwnedOnly((v) => !v)}
                className={`min-h-11 rounded-xl border px-3 text-xs font-bold ${
                  pickerOwnedOnly
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                    : "border-white/15 bg-black/40 text-zinc-300"
                }`}
              >
                Ma Box uniquement
              </button>
            </div>
            <div className="mt-3 grid max-h-[55dvh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
              {pickerUnits.map((u) => {
                const owned = boxState.owned[u.id];
                const elMeta = LEGENDS_ELEMENTS[u.element];
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handlePickUnit(u.id)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 p-3 text-left transition hover:border-amber-400"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <RarityBadge rarity={u.rarity} />
                        <span className="text-[10px] font-black" style={{ color: elMeta.color }}>
                          {u.element}
                        </span>
                        {owned && (
                          <span className="text-[10px] font-bold text-emerald-300">
                            ✓ {owned.stars}★
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs font-bold text-white">{u.name}</p>
                      <p className="truncate text-[10px] text-zinc-400">
                        {u.tags.slice(0, 3).join(" · ")}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] font-bold text-amber-300">
                      {u.tier}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
