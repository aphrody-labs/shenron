// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  DOKKAN_CATEGORIES,
  DOKKAN_ROSTER,
  DOKKAN_TYPES,
  DOKKAN_UNIT_MAP,
  analyzeDokkanTeam,
  effectiveDokkanPower,
  leaderBoostPct,
  optimizeDokkanTeam,
  type DokkanAlignment,
  type DokkanBoxState,
  type DokkanDupePct,
  type DokkanOptimizerMode,
  type DokkanOwnedEntry,
  type DokkanRarity,
  type DokkanSavedTeam,
  type DokkanType,
  type DokkanUnit,
} from "@/lib/dokkan-data";

const LOCAL_STORAGE_KEY = "dbfr:dokkan-box:v1";

function DupeBadge({ pct }: { pct: DokkanDupePct }) {
  if (pct === 100) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-300/50 bg-black/60 px-1.5 py-0.5 font-mono text-[10px] font-black">
        <span className="rainbow-star">★</span>
        <span className="text-amber-200">100%</span>
      </span>
    );
  }
  return (
    <span className="rounded-md border border-white/15 bg-black/50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-200">
      {pct}%
    </span>
  );
}

export function DokkanHubClient({
  initialAuthenticated,
  initialState,
}: {
  initialAuthenticated: boolean;
  initialState: DokkanBoxState;
}) {
  const [authenticated] = useState(initialAuthenticated);
  const [boxState, setBoxState] = useState<DokkanBoxState>(initialState);
  const [activeTab, setActiveTab] = useState<"builder" | "box" | "saved">("builder");
  const [slotIds, setSlotIds] = useState<(string | null)[]>([null, null, null, null, null, null]);
  const [teamName, setTeamName] = useState("Ma Team 200%");
  const [optMode, setOptMode] = useState<DokkanOptimizerMode>("best_200");
  const [forcedLeaderId, setForcedLeaderId] = useState<string>("");
  const [aiReasons, setAiReasons] = useState<string[]>([]);
  const [aiFallbackNote, setAiFallbackNote] = useState(false);

  const [pickingSlot, setPickingSlot] = useState<number | null>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerOwnedOnly, setPickerOwnedOnly] = useState(false);

  const [boxQuery, setBoxQuery] = useState("");
  const [boxType, setBoxType] = useState<"all" | DokkanType>("all");
  const [boxAlign, setBoxAlign] = useState<"all" | DokkanAlignment>("all");
  const [boxRarity, setBoxRarity] = useState<"all" | DokkanRarity>("all");
  const [boxCategory, setBoxCategory] = useState<string>("all");
  const [boxOwnedOnly, setBoxOwnedOnly] = useState(false);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (authenticated) return;
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DokkanBoxState;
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

  const persistState = async (next: DokkanBoxState, silent = false) => {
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
      const res = await fetch("/api/dokkan/box", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: next }),
      });
      if (!res.ok) {
        if (!silent) setStatusMsg({ ok: false, text: "Erreur lors de la synchronisation." });
        return;
      }
      if (!silent) {
        setStatusMsg({ ok: true, text: "Box & équipes Dokkan Battle synchronisées !" });
      }
    } finally {
      setSaving(false);
    }
  };

  const ownedCount = useMemo(() => Object.keys(boxState.owned).length, [boxState.owned]);
  const analysis = useMemo(
    () => analyzeDokkanTeam(slotIds, boxState.owned),
    [slotIds, boxState.owned],
  );

  const filteredBoxRoster = useMemo(() => {
    const q = boxQuery.trim().toLowerCase();
    return DOKKAN_ROSTER.filter((u) => {
      if (boxOwnedOnly && !boxState.owned[u.id]) return false;
      if (boxType !== "all" && u.type !== boxType) return false;
      if (boxAlign !== "all" && u.alignment !== boxAlign) return false;
      if (boxRarity !== "all" && u.rarity !== boxRarity) return false;
      if (boxCategory !== "all" && !u.categories.includes(boxCategory)) return false;
      if (q && !`${u.name} ${u.subtitle} ${u.categories.join(" ")}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [boxQuery, boxType, boxAlign, boxRarity, boxCategory, boxOwnedOnly, boxState.owned]);

  const pickerUnits = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    const usedSet = new Set(slotIds.filter((x): x is string => Boolean(x)));
    const currentLeader = slotIds[0] ? DOKKAN_UNIT_MAP[slotIds[0]] : null;
    return [...DOKKAN_ROSTER]
      .filter((u) => {
        if (pickerOwnedOnly && !boxState.owned[u.id]) return false;
        if (q && !`${u.name} ${u.subtitle} ${u.categories.join(" ")}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aOwned = boxState.owned[a.id] ? 1 : 0;
        const bOwned = boxState.owned[b.id] ? 1 : 0;
        if (aOwned !== bOwned) return bOwned - aOwned;
        if (currentLeader && pickingSlot !== 0) {
          const aBoost = leaderBoostPct(currentLeader, a);
          const bBoost = leaderBoostPct(currentLeader, b);
          if (aBoost !== bBoost) return bBoost - aBoost;
        }
        const aUsed = usedSet.has(a.id) ? 1 : 0;
        const bUsed = usedSet.has(b.id) ? 1 : 0;
        if (aUsed !== bUsed) return aUsed - bUsed;
        return (
          effectiveDokkanPower(b, boxState.owned[b.id]) -
          effectiveDokkanPower(a, boxState.owned[a.id])
        );
      });
  }, [pickerQuery, pickerOwnedOnly, boxState.owned, slotIds, pickingSlot]);

  const toggleOwned = (unit: DokkanUnit) => {
    const nextOwned = { ...boxState.owned };
    if (nextOwned[unit.id]) {
      delete nextOwned[unit.id];
    } else {
      nextOwned[unit.id] = {
        dupePct: 55,
        eza: Boolean(unit.ezaAvailable || unit.sezaAvailable),
        linkLevel: 10,
      };
    }
    void persistState({ ...boxState, owned: nextOwned }, true);
  };

  const updateOwned = (unitId: string, patch: Partial<DokkanOwnedEntry>) => {
    const cur = boxState.owned[unitId] ?? {
      dupePct: 55 as DokkanDupePct,
      eza: false,
      linkLevel: 5,
    };
    const nextOwned = {
      ...boxState.owned,
      [unitId]: {
        dupePct: patch.dupePct ?? cur.dupePct,
        eza: patch.eza ?? cur.eza,
        linkLevel: Math.max(1, Math.min(10, patch.linkLevel ?? cur.linkLevel)),
      },
    };
    void persistState({ ...boxState, owned: nextOwned }, true);
  };

  const handleOptimize = () => {
    const res = optimizeDokkanTeam(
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
        ? "Équipe 200 % générée (ajoute au moins 6 persos dans « Ma Box » pour optimiser sur TA box exacte)."
        : "🤖 Meilleure équipe Dokkan + Rotations optimales calculées depuis ta Box !",
    });
  };

  const handleSaveTeam = () => {
    if (slotIds.every((s) => !s)) {
      setStatusMsg({ ok: false, text: "Ajoute au moins un personnage avant de sauvegarder." });
      return;
    }
    const cleanName = teamName.trim() || "Équipe Dokkan";
    const newTeam: DokkanSavedTeam = {
      id: `dk_${Date.now().toString(36)}`,
      name: cleanName,
      slotIds: [...slotIds],
      updatedAt: Date.now(),
    };
    const nextTeams = [newTeam, ...boxState.teams.filter((t) => t.name !== cleanName)].slice(0, 10);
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
      {/* HERO DOKKAN BATTLE */}
      <section className="dokkan-hero rounded-3xl border border-rose-400/35 p-5 shadow-2xl sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="lr-badge rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-widest">
                Dokkan Battle
              </span>
              <span className="rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[11px] font-semibold text-zinc-200">
                {ownedCount} / {DOKKAN_ROSTER.length} unités dans ta Box
              </span>
              {saving && (
                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                  Synchronisation…
                </span>
              )}
            </div>
            <h1 className="font-saiyan text-3xl tracking-wide text-white sm:text-5xl">
              Team Builder, Rotations &amp; Box IA — Dokkan Battle
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-zinc-300 sm:text-sm">
              Enregistre ta Box avec tes{" "}
              <strong className="text-amber-300">doublons (55 % à 100 % ★)</strong>,{" "}
              <strong className="text-rose-300">ZLR / Super ZTUR</strong> et niveaux de liens.
              L&apos;IA calcule ta meilleure équipe{" "}
              <strong className="text-emerald-300">200 % Leader Skill</strong> et tes{" "}
              <strong className="text-cyan-300">rotations optimales</strong>.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/legends"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-purple-400/40 bg-purple-500/15 px-4 py-2 text-xs font-extrabold text-purple-100 transition hover:bg-purple-500/25"
            >
              ⚡ Passer sur DB Legends →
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

        {/* Onglets */}
        <div
          role="tablist"
          aria-label="Sections Dokkan Battle"
          className="mobile-scroll-x mt-6 flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {[
            { id: "builder" as const, label: "🤖 Optimiseur IA, Team & Rotations" },
            { id: "box" as const, label: `📦 Ma Box & Doublons (${ownedCount})` },
            { id: "saved" as const, label: `💾 Mes Équipes (${boxState.teams.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-extrabold transition ${
                activeTab === tab.id
                  ? "border-rose-400 bg-rose-500/20 text-rose-100"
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

      {/* ONGLET 1 : OPTIMISEUR IA, TEAM & ROTATIONS */}
      {activeTab === "builder" && (
        <div className="space-y-6">
          <section className="rounded-3xl border border-rose-400/35 bg-dbz-card p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-widest text-rose-300">
                  Intelligence Tactique Dokkan
                </p>
                <h2 className="text-xl font-bold text-white">
                  Générateur IA d&apos;Équipe 200 % &amp; Rotations
                </h2>
                <p className="text-xs text-zinc-400">
                  Vérifie chaque Leader Skill (170 % + 30 % = 200 %), la matrice des Link Skills et
                  tes doublons pour bâtir l&apos;équipe idéale.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOptimize}
                className="min-h-11 shrink-0 rounded-xl bg-gradient-to-r from-rose-500 via-dbz-orange to-amber-400 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-black shadow-lg transition hover:brightness-110"
              >
                🤖 Calculer ma meilleure équipe
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {(
                [
                  ["best_200", "👑 Meilleure Équipe 200 %"],
                  ["links", "🔗 Synergie Liens Max"],
                  ["super", "✨ Classe Super"],
                  ["extreme", "😈 Classe Extrême"],
                  ["leader", "🎯 Autour d'un Leader"],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setOptMode(m)}
                  className={`min-h-11 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    optMode === m
                      ? "border-rose-400 bg-rose-500/20 text-rose-100"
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
                  aria-label="Choisir un Leader Dokkan"
                  className="min-h-11 rounded-xl border border-amber-400/40 bg-black/60 px-3 text-xs font-semibold text-white"
                >
                  <option value="">— Choisir le Leader —</option>
                  {DOKKAN_ROSTER.map((u) => (
                    <option key={u.id} value={u.id}>
                      {boxState.owned[u.id] ? "★ " : ""}
                      {u.name} ({u.rarity} {DOKKAN_TYPES[u.type].label})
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

          {/* 6 Emplacements d'Équipe */}
          <section className="rounded-3xl border border-white/12 bg-dbz-card p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Équipe Active (1 Leader + 5 Alliés)
                </h2>
                <p className="text-xs text-zinc-400">
                  Le pourcentage d&apos;aptitude Leader (200 % / 170 % / 0 %) s&apos;affiche en
                  direct sur chaque personnage.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Nom de l'équipe…"
                  aria-label="Nom de l'équipe Dokkan"
                  className="min-h-11 rounded-xl border border-white/15 bg-black/50 px-3 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={handleSaveTeam}
                  className="min-h-11 rounded-xl bg-dbz-orange px-4 text-xs font-extrabold text-black hover:bg-amber-400"
                >
                  💾 Sauvegarder
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSlotIds([null, null, null, null, null, null]);
                    setAiReasons([]);
                  }}
                  className="min-h-11 rounded-xl border border-white/15 px-3 text-xs font-semibold text-zinc-300 hover:border-rose-400/50"
                >
                  Vider
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {slotIds.map((uid, idx) => {
                const unit = uid ? DOKKAN_UNIT_MAP[uid] : null;
                const entry = unit ? boxState.owned[unit.id] : undefined;
                const tMeta = unit ? DOKKAN_TYPES[unit.type] : null;
                const boost =
                  unit && analysis.leader ? leaderBoostPct(analysis.leader, unit) : null;
                return (
                  <div
                    key={idx}
                    className={`game-card-lift flex flex-col justify-between rounded-2xl border p-4 ${
                      idx === 0
                        ? "border-amber-400/60 bg-gradient-to-br from-amber-500/15 via-black/55 to-black/70"
                        : boost === 0
                          ? "border-rose-500/55 bg-rose-950/20"
                          : "border-white/12 bg-black/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                        {idx === 0 ? "👑 LEADER" : `⚔️ ALLIÉ #${idx}`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {boost !== null && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-black ${
                              boost === 200
                                ? "bg-emerald-500/25 text-emerald-200"
                                : boost === 170
                                  ? "bg-amber-500/25 text-amber-200"
                                  : "bg-rose-500/25 text-rose-200"
                            }`}
                          >
                            {boost}%
                          </span>
                        )}
                        {unit && (
                          <button
                            type="button"
                            onClick={() =>
                              setSlotIds((prev) => prev.map((v, i) => (i === idx ? null : v)))
                            }
                            className="rounded-lg px-2 py-1 text-[11px] text-zinc-400 hover:bg-white/10 hover:text-rose-300"
                          >
                            Retirer
                          </button>
                        )}
                      </div>
                    </div>

                    {unit && tMeta ? (
                      <button
                        type="button"
                        onClick={() => setPickingSlot(idx)}
                        className="mt-2 flex flex-col items-start gap-1.5 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                              unit.rarity === "LR" ? "lr-badge" : "bg-cyan-500/20 text-cyan-200"
                            }`}
                          >
                            {unit.rarity}
                          </span>
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-black"
                            style={{
                              color: tMeta.color,
                              backgroundColor: tMeta.bg,
                              border: `1px solid ${tMeta.border}`,
                            }}
                          >
                            {unit.alignment === "Super" ? "S." : "E."}
                            {tMeta.label}
                          </span>
                          <DupeBadge pct={entry?.dupePct ?? 55} />
                        </div>
                        <p className="text-sm font-extrabold text-white">{unit.name}</p>
                        <p className="text-[11px] text-zinc-400">{unit.subtitle}</p>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPickingSlot(idx)}
                        className="mt-3 flex min-h-20 w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-white/[0.02] p-3 text-xs font-bold text-zinc-400 hover:border-rose-400/60 hover:text-rose-200"
                      >
                        + Choisir un personnage
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Planificateur de Rotations Automatique */}
            {analysis.rotations && (
              <div className="mt-5 rounded-2xl border border-cyan-400/30 bg-black/45 p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-cyan-300">
                  Planificateur de Rotations &amp; Liens Actifs
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                    <p className="text-[11px] font-bold text-amber-300">
                      Rotation 1 · {analysis.rotations.rot1Links.length}/7 liens
                    </p>
                    <p className="mt-1 text-xs font-bold text-white">
                      {analysis.rotations.rotation1[0].name} +{" "}
                      {analysis.rotations.rotation1[1].name}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {analysis.rotations.rot1Links.map((l) => (
                        <span
                          key={l}
                          className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] text-cyan-200"
                        >
                          {l}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                    <p className="text-[11px] font-bold text-amber-300">
                      Rotation 2 · {analysis.rotations.rot2Links.length}/7 liens
                    </p>
                    <p className="mt-1 text-xs font-bold text-white">
                      {analysis.rotations.rotation2[0].name} +{" "}
                      {analysis.rotations.rotation2[1].name}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {analysis.rotations.rot2Links.map((l) => (
                        <span
                          key={l}
                          className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] text-purple-200"
                        >
                          {l}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                    <p className="text-[11px] font-bold text-emerald-300">Flotteurs (Slot 3)</p>
                    <ul className="mt-1.5 space-y-1 text-xs text-zinc-200">
                      {analysis.rotations.floaters.map((fl) => (
                        <li key={fl.id}>• {fl.name}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {(analysis.strengths.length > 0 || analysis.warnings.length > 0) && (
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                    className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                  >
                    ⚠ {w}
                  </p>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ONGLET 2 : MA BOX DOKKAN */}
      {activeTab === "box" && (
        <section className="space-y-4 rounded-3xl border border-white/12 bg-dbz-card p-5 sm:p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">Ma Box Dokkan Battle</h2>
              <p className="text-xs text-zinc-400">
                Renseigne tes personnages, leur potentiel caché (55 % → 100 % ★), ZLR/SEZA et niveau
                de liens (1–10).
              </p>
            </div>
            <input
              type="search"
              value={boxQuery}
              onChange={(e) => setBoxQuery(e.target.value)}
              placeholder="Rechercher un perso ou une catégorie…"
              className="min-h-11 w-full rounded-xl border border-white/15 bg-black/50 px-3.5 text-xs text-white lg:max-w-xs"
            />
          </div>

          <div className="space-y-2">
            <div className="mobile-scroll-x flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <button
                type="button"
                onClick={() => setBoxOwnedOnly((v) => !v)}
                className={`min-h-11 shrink-0 rounded-xl border px-3 text-xs font-bold sm:min-h-9 ${
                  boxOwnedOnly
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                    : "border-white/12 bg-black/35 text-zinc-300"
                }`}
              >
                ✓ Possédés ({ownedCount})
              </button>
              {(["all", "LR", "TUR"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setBoxRarity(r)}
                  className={`min-h-11 shrink-0 rounded-xl border px-3 text-xs font-bold sm:min-h-9 ${
                    boxRarity === r
                      ? "border-amber-400 bg-amber-500/20 text-amber-100"
                      : "border-white/12 bg-black/35 text-zinc-400"
                  }`}
                >
                  {r === "all" ? "LR & TUR" : r}
                </button>
              ))}
              {(["all", "Super", "Extreme"] as const).map((al) => (
                <button
                  key={al}
                  type="button"
                  onClick={() => setBoxAlign(al)}
                  className={`min-h-11 shrink-0 rounded-xl border px-3 text-xs font-bold sm:min-h-9 ${
                    boxAlign === al
                      ? "border-rose-400 bg-rose-500/20 text-rose-100"
                      : "border-white/12 bg-black/35 text-zinc-400"
                  }`}
                >
                  {al === "all" ? "Super & Extrême" : al}
                </button>
              ))}
              {(["all", "AGL", "TEQ", "INT", "STR", "PHY"] as const).map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setBoxType(tp)}
                  className={`min-h-11 shrink-0 rounded-xl border px-3 text-xs font-bold sm:min-h-9 ${
                    boxType === tp
                      ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                      : "border-white/12 bg-black/35 text-zinc-400"
                  }`}
                >
                  {tp === "all" ? "Tous types" : DOKKAN_TYPES[tp].label}
                </button>
              ))}
            </div>

            <div className="mobile-scroll-x flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <button
                type="button"
                onClick={() => setBoxCategory("all")}
                className={`min-h-11 shrink-0 rounded-full border px-3 text-[11px] font-bold sm:min-h-8 ${
                  boxCategory === "all"
                    ? "border-white/40 bg-white/15 text-white"
                    : "border-white/10 bg-black/35 text-zinc-400"
                }`}
              >
                Toutes Catégories
              </button>
              {DOKKAN_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setBoxCategory(boxCategory === cat ? "all" : cat)}
                  className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-3 text-[11px] font-bold sm:min-h-8 ${
                    boxCategory === cat
                      ? "border-rose-400 bg-rose-500/20 text-rose-100"
                      : "border-white/10 bg-black/35 text-zinc-400 hover:text-white"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredBoxRoster.map((unit) => {
              const entry = boxState.owned[unit.id];
              const isOwned = Boolean(entry);
              const tMeta = DOKKAN_TYPES[unit.type];
              return (
                <article
                  key={unit.id}
                  className={`rounded-2xl border p-4 transition ${
                    isOwned
                      ? "border-rose-400/45 bg-gradient-to-br from-rose-500/10 via-black/45 to-black/60"
                      : "border-white/10 bg-black/35"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                            unit.rarity === "LR" ? "lr-badge" : "bg-cyan-500/20 text-cyan-200"
                          }`}
                        >
                          {unit.rarity}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-black"
                          style={{
                            color: tMeta.color,
                            backgroundColor: tMeta.bg,
                            border: `1px solid ${tMeta.border}`,
                          }}
                        >
                          {unit.alignment === "Super" ? "S." : "E."}
                          {tMeta.label}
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
                          : "border-white/15 bg-white/5 text-zinc-300 hover:border-rose-400"
                      }`}
                    >
                      {isOwned ? "✓ Possédé" : "+ Ajouter"}
                    </button>
                  </div>

                  <p className="mt-2 truncate text-[10px] text-amber-200/80">
                    Lead : {unit.leaderCategories.join(" / ")}
                    {unit.bonusCategories.length > 0
                      ? ` (+30 % ${unit.bonusCategories.join(", ")})`
                      : ""}
                  </p>

                  {isOwned && entry && (
                    <div className="mt-3 space-y-2.5 border-t border-white/10 pt-3">
                      <div className="flex flex-wrap items-center gap-1">
                        {([55, 69, 79, 90, 100] as const).map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => updateOwned(unit.id, { dupePct: pct })}
                            className={`min-h-9 rounded-lg border px-2 font-mono text-[11px] font-bold ${
                              entry.dupePct === pct
                                ? "border-amber-400 bg-amber-500/25 text-amber-100"
                                : "border-white/10 bg-black/50 text-zinc-400"
                            }`}
                          >
                            {pct === 100 ? "★100%" : `${pct}%`}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <label className="inline-flex items-center gap-1.5 text-zinc-300">
                          <span>Liens :</span>
                          <select
                            value={entry.linkLevel}
                            onChange={(e) =>
                              updateOwned(unit.id, { linkLevel: Number(e.target.value) })
                            }
                            aria-label={`Niveau de liens de ${unit.name}`}
                            className="min-h-9 rounded-lg border border-white/15 bg-black/60 px-2 text-xs font-bold text-cyan-200"
                          >
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lvl) => (
                              <option key={lvl} value={lvl}>
                                LL {lvl}
                              </option>
                            ))}
                          </select>
                        </label>
                        {(unit.ezaAvailable || unit.sezaAvailable) && (
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-amber-200">
                            <input
                              type="checkbox"
                              checked={entry.eza}
                              onChange={(e) => updateOwned(unit.id, { eza: e.target.checked })}
                              className="h-4 w-4 accent-rose-400"
                            />
                            {unit.sezaAvailable ? "Super ZTUR actif" : "ZLR / ZTUR actif"}
                          </label>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ONGLET 3 : ÉQUIPES SAUVEGARDÉES */}
      {activeTab === "saved" && (
        <section className="rounded-3xl border border-white/12 bg-dbz-card p-5 sm:p-6">
          <h2 className="text-lg font-bold text-white">Équipes Dokkan Sauvegardées</h2>
          {boxState.teams.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-400">
              Aucune équipe sauvegardée pour le moment. Génère ou assemble ta team 200 % puis clique
              sur « Sauvegarder ».
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {boxState.teams.map((team) => {
                const ta = analyzeDokkanTeam(team.slotIds, boxState.owned);
                return (
                  <div key={team.id} className="rounded-2xl border border-white/10 bg-black/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-white">{team.name}</p>
                        <p className="text-[11px] text-emerald-300">
                          {ta.covered200} à 200 % · {ta.avgLinksPerPair} liens/duo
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
                          onClick={() =>
                            void persistState(
                              {
                                ...boxState,
                                teams: boxState.teams.filter((t) => t.id !== team.id),
                              },
                              false,
                            )
                          }
                          className="min-h-10 rounded-xl border border-white/15 px-3 text-xs text-zinc-300 hover:border-rose-400"
                        >
                          Supprimer
                        </button>
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {team.slotIds.map((id, i) => {
                        const u = id ? DOKKAN_UNIT_MAP[id] : null;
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
      )}

      {/* MODALE SÉLECTEUR */}
      {pickingSlot !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choisir un personnage Dokkan"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setPickingSlot(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl border border-rose-400/40 bg-dbz-card p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-white">
                Choisir un personnage ({pickingSlot === 0 ? "Leader" : `Allié #${pickingSlot}`})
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
                placeholder="Nom, catégorie…"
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
                const tMeta = DOKKAN_TYPES[u.type];
                const lead = slotIds[0] ? DOKKAN_UNIT_MAP[slotIds[0]] : null;
                const boost = lead && pickingSlot !== 0 ? leaderBoostPct(lead, u) : null;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handlePickUnit(u.id)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 p-3 text-left transition hover:border-rose-400"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black text-amber-300">{u.rarity}</span>
                        <span className="text-[10px] font-black" style={{ color: tMeta.color }}>
                          {tMeta.label}
                        </span>
                        {owned && (
                          <span className="text-[10px] font-bold text-emerald-300">
                            ✓ {owned.dupePct}%
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs font-bold text-white">{u.name}</p>
                      <p className="truncate text-[10px] text-zinc-400">{u.subtitle}</p>
                    </div>
                    {boost !== null && (
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-black ${
                          boost === 200
                            ? "bg-emerald-500/25 text-emerald-200"
                            : boost === 170
                              ? "bg-amber-500/25 text-amber-200"
                              : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        {boost}%
                      </span>
                    )}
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
