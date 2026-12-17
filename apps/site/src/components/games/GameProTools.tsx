// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { sharedLinksBetween, type DokkanUnit } from "@/lib/dokkan-data";
import { scoreGameSearch } from "@/lib/game-extras";

/* =========================================================
 * 1. DOKKAN TURN-BY-TURN ROTATION SIMULATOR
 * ========================================================= */

export function DokkanRotationSimulator({
  slots,
  unitMap,
}: {
  slots: (string | null)[];
  unitMap: Record<string, DokkanUnit>;
}) {
  const tUi = useTranslations("uiInline");
  const teamUnits = useMemo(
    () =>
      slots
        .map((id) => (id ? (unitMap[id] ?? null) : null))
        .filter((u): u is DokkanUnit => Boolean(u)),
    [slots, unitMap],
  );
  const [order, setOrder] = useState<number[]>([0, 1, 2, 3, 4, 5]);

  if (teamUnits.length < 4) return null;

  const unitAt = (pos: number): DokkanUnit | null => teamUnits[order[pos] ?? pos] ?? null;

  const swapPositions = (a: number, b: number) => {
    setOrder((prev) => {
      const next = [...prev];
      const tmp = next[a]!;
      next[a] = next[b]!;
      next[b] = tmp;
      return next;
    });
  };

  const renderTurn = (title: string, p1: number, p2: number, p3: number) => {
    const u1 = unitAt(p1);
    const u2 = unitAt(p2);
    const u3 = unitAt(p3);
    const links12 = u1 && u2 ? sharedLinksBetween(u1, u2) : [];
    const links23 = u2 && u3 ? sharedLinksBetween(u2, u3) : [];
    const middleActive = Array.from(new Set([...links12, ...links23]));

    return (
      <div className="rounded-xl border border-white/12 bg-black/50 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
            {title}
          </span>
          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">
            {tUi("slot_2_1597d1p")} {middleActive.length} {tUi("liens_actifs_3e32br5")}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { pos: p1, u: u1, label: "Slot 1 (Tank)" },
            { pos: p2, u: u2, label: "Slot 2 (Pivot)" },
            { pos: p3, u: u3, label: "Slot 3 (Floater)" },
          ].map(({ pos, u, label }) => (
            <div
              key={pos}
              className="rounded-lg border border-white/12 bg-zinc-900/90 p-2 text-center space-y-1"
            >
              <div className="text-[9px] font-bold text-zinc-400">{label}</div>
              {u?.imageUrl && (
                <img
                  src={u.imageUrl}
                  alt={u.name}
                  referrerPolicy="no-referrer"
                  className="mx-auto h-11 w-11 rounded-lg border border-white/20 object-cover"
                />
              )}
              <div className="truncate text-[10px] font-extrabold text-white">{u?.name ?? "—"}</div>
              <div className="flex justify-center gap-1">
                {pos > 0 && (
                  <button
                    type="button"
                    onClick={() => swapPositions(pos, pos - 1)}
                    className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-zinc-200 hover:bg-amber-400 hover:text-zinc-950 cursor-pointer"
                  >
                    ◀
                  </button>
                )}
                {pos < teamUnits.length - 1 && (
                  <button
                    type="button"
                    onClick={() => swapPositions(pos, pos + 1)}
                    className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-zinc-200 hover:bg-amber-400 hover:text-zinc-950 cursor-pointer"
                  >
                    ▶
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 text-[10px]">
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/25 p-1.5">
            <span className="font-bold text-emerald-300">
              {tUi("slot_1_2_1caz8jn")}
              {links12.length}) :
            </span>{" "}
            <span className="text-zinc-300">{links12.join(", ") || "Aucun"}</span>
          </div>
          <div className="rounded-lg bg-sky-500/10 border border-sky-400/25 p-1.5">
            <span className="font-bold text-sky-300">
              {tUi("slot_2_3_2dkzhua")}
              {links23.length}) :
            </span>{" "}
            <span className="text-zinc-300">{links23.join(", ") || "Aucun"}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-2xl border border-amber-400/30 bg-zinc-950/85 p-4 space-y-3">
      <div>
        <h3 className="text-sm font-extrabold text-white">
          {tUi("simulateur_de_rotations_to_962dtlx")}
        </h3>
        <p className="text-[11px] text-zinc-400">{tUi("deplace_tes_unites_avec_po_1efa29q")}</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {renderTurn("Tour 1 (Rotation A)", 0, 1, 2)}
        {renderTurn("Tour 2 (Rotation B)", 3, 4, 5)}
      </div>
    </div>
  );
}

/* =========================================================
 * 2. INTERACTIVE TIER LIST BUILDER (Z+ -> B) + PNG EXPORT
 * ========================================================= */

export interface TierUnitBrief {
  id: string;
  name: string;
  imageUrl?: string;
  defaultTier: "Z+" | "Z" | "S+" | "S" | "A" | "B";
}

const TIERS: ReadonlyArray<{
  id: "Z+" | "Z" | "S+" | "S" | "A" | "B";
  color: string;
  bg: string;
}> = [
  { id: "Z+", color: "#09090b", bg: "linear-gradient(110deg, #fde047, #f472b6, #38bdf8)" },
  { id: "Z", color: "#09090b", bg: "#f59e0b" },
  { id: "S+", color: "#ffffff", bg: "#ef4444" },
  { id: "S", color: "#ffffff", bg: "#a855f7" },
  { id: "A", color: "#ffffff", bg: "#3b82f6" },
  { id: "B", color: "#ffffff", bg: "#22c55e" },
];

export function GameTierListBuilder({
  game,
  units,
}: {
  game: "legends" | "dokkan";
  units: TierUnitBrief[];
}) {
  const tUi = useTranslations("uiInline");
  const [tiers, setTiers] = useState<Record<string, string[]>>({
    "Z+": [],
    Z: [],
    "S+": [],
    S: [],
    A: [],
    B: [],
  });
  const [search, setSearch] = useState("");
  const [selectedTierToAdd, setSelectedTierToAdd] = useState<"Z+" | "Z" | "S+" | "S" | "A" | "B">(
    "Z+",
  );

  const unitMap = useMemo(() => Object.fromEntries(units.map((u) => [u.id, u])), [units]);

  const autoFillMeta = () => {
    const next: Record<string, string[]> = { "Z+": [], Z: [], "S+": [], S: [], A: [], B: [] };
    for (const u of units.slice(0, 36)) {
      if (next[u.defaultTier] && next[u.defaultTier]!.length < 8) {
        next[u.defaultTier]!.push(u.id);
      }
    }
    setTiers(next);
  };

  useEffect(() => {
    if (units.length > 0 && Object.values(tiers).every((arr) => arr.length === 0)) {
      autoFillMeta();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units.length]);

  const addUnitToTier = (uid: string, tierId: string) => {
    setTiers((prev) => {
      const next: Record<string, string[]> = {};
      for (const [k, arr] of Object.entries(prev)) {
        next[k] = arr.filter((id) => id !== uid);
      }
      next[tierId] = [...(next[tierId] ?? []), uid];
      return next;
    });
  };

  const removeFromTier = (uid: string) => {
    setTiers((prev) => {
      const next: Record<string, string[]> = {};
      for (const [k, arr] of Object.entries(prev)) {
        next[k] = arr.filter((id) => id !== uid);
      }
      return next;
    });
  };

  const candidates = useMemo(() => {
    const q = search.trim();
    if (!q) return units.slice(0, 24);
    return units
      .map((u) => ({ u, score: scoreGameSearch(q, u.name) }))
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 24)
      .map((x) => x.u);
  }, [units, search]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/12 bg-zinc-950/85 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-white">
              {tUi("createur_de_tier_list_2wuyj4y")}{" "}
              {game === "legends" ? tUi("db_legends_1b5bjpk") : tUi("dokkan_battle_u0o6iqb")}
            </h2>
            <p className="text-xs text-zinc-400">{tUi("classe_tes_personnages_de__258z0yf")}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={autoFillMeta}
              className="min-h-9 rounded-xl bg-amber-400 px-3.5 text-xs font-black text-zinc-950 hover:bg-amber-300 cursor-pointer"
            >
              {tUi("auto_classer_meta_saison_2wff0iq")}
            </button>
            <button
              type="button"
              onClick={() => setTiers({ "Z+": [], Z: [], "S+": [], S: [], A: [], B: [] })}
              className="min-h-9 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-zinc-300 cursor-pointer"
            >
              {tUi("vider_1pz2xhv")}
            </button>
          </div>
        </div>

        {/* Tier Rows */}
        <div className="space-y-1.5">
          {TIERS.map((t) => {
            const list = tiers[t.id] ?? [];
            return (
              <div
                key={t.id}
                className="flex items-stretch overflow-hidden rounded-xl border border-white/12 bg-black/55 min-h-[64px]"
              >
                <div
                  className="flex w-14 sm:w-16 shrink-0 items-center justify-center text-sm font-black"
                  style={{ background: t.bg, color: t.color }}
                >
                  {t.id}
                </div>
                <div className="flex flex-1 flex-wrap items-center gap-1.5 p-2">
                  {list.length === 0 ? (
                    <span className="text-[11px] text-zinc-600">{tUi("vide_12l93rt")}</span>
                  ) : (
                    list.map((uid) => {
                      const u = unitMap[uid];
                      if (!u) return null;
                      return (
                        <button
                          key={uid}
                          type="button"
                          onClick={() => removeFromTier(uid)}
                          title={tUi("p0_cliquer_pour_retirer_29u24ub", { p0: u.name })}
                          className="group relative h-12 w-12 overflow-hidden rounded-lg border border-white/20 bg-zinc-900 hover:border-rose-400 cursor-pointer"
                        >
                          {u.imageUrl ? (
                            <img
                              src={u.imageUrl}
                              alt={u.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-[9px] text-white">{u.name.slice(0, 6)}</span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add picker */}
        <div className="rounded-xl border border-white/10 bg-black/45 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={tUi("a11y_select_field")}
              value={selectedTierToAdd}
              onChange={(e) =>
                setSelectedTierToAdd(e.target.value as "Z+" | "Z" | "S+" | "S" | "A" | "B")
              }
              className="min-h-9 rounded-lg border border-amber-400/40 bg-zinc-900 px-2.5 text-xs font-black text-amber-300"
            >
              {TIERS.map((t) => (
                <option key={t.id} value={t.id}>
                  {tUi("ajouter_dans_fcphbok")} {t.id}
                </option>
              ))}
            </select>
            <input
              aria-label={tUi("rechercher_un_personnage_a_287k5o0")}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tUi("rechercher_un_personnage_a_287k5o0")}
              className="min-h-9 flex-1 min-w-[160px] rounded-lg border border-white/15 bg-zinc-900 px-3 text-xs text-white"
            />
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
            {candidates.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => addUnitToTier(u.id, selectedTierToAdd)}
                title={tUi("ajouter_p0_dans_p1_32flsix", { p0: u.name, p1: selectedTierToAdd })}
                className="aspect-square overflow-hidden rounded-lg border border-white/15 bg-zinc-900 hover:border-amber-400 cursor-pointer"
              >
                {u.imageUrl ? (
                  <img
                    src={u.imageUrl}
                    alt={u.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-[8px] text-zinc-300">{u.name.slice(0, 6)}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
 * 3. INTERACTIVE FARM & BOX OBJECTIVES CHECKLIST
 * ========================================================= */

export interface FarmTaskItem {
  id: string;
  category: string;
  label: string;
  costHint: string;
}

export function GameFarmChecklist({
  game,
  tasks,
}: {
  game: "legends" | "dokkan";
  tasks: FarmTaskItem[];
}) {
  const tUi = useTranslations("uiInline");
  const storageKey = `shenron.farm.checklist.${game}.v1`;
  const [doneIds, setDoneIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setDoneIds(JSON.parse(raw) as Record<string, boolean>);
    } catch {
      // ignore
    }
  }, [storageKey]);

  const toggle = (id: string) => {
    setDoneIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  if (tasks.length === 0) return null;
  const completed = tasks.filter((t) => doneIds[t.id]).length;

  return (
    <div className="rounded-2xl border border-sky-400/30 bg-sky-950/15 p-4 space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-black uppercase tracking-wider text-sky-300">
          {tUi("check_list_de_farm_eveil_d_oqtpc5a")}
          {completed}/{tasks.length})
        </h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {tasks.map((t) => {
          const done = Boolean(doneIds[t.id]);
          return (
            <label
              key={t.id}
              className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs cursor-pointer transition-colors ${
                done
                  ? "border-emerald-400/35 bg-emerald-500/10 line-through opacity-70"
                  : "border-white/10 bg-black/45 hover:border-sky-400/45"
              }`}
            >
              <input
                type="checkbox"
                checked={done}
                onChange={() => toggle(t.id)}
                className="mt-0.5 accent-emerald-400"
              />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-white">{t.label}</div>
                <div className="text-[10px] text-sky-200/85">
                  {t.category} · {t.costHint}
                </div>
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}
