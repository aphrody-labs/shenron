// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo } from "react";
import {
  computeLegendsUnitStats,
  isEquipmentCompatible,
  type LegendsEquipmentDef,
  type LegendsOwnedEntry,
  type LegendsUnit,
} from "@/lib/legends-data";
import {
  computeDokkanUnitStats,
  getDokkanUnitSaga,
  sharedLinksBetween,
  type DokkanDupePct,
  type DokkanOwnedEntry,
  type DokkanUnit,
} from "@/lib/dokkan-data";
import {
  DBL_ELEMENT_ICON,
  DBL_RARITY_ICON,
  DOKKAN_RARITY_ICON,
  getDokkanTypeIcon,
} from "@/lib/game-ui-assets";

export function LegendsUnitInspectorModal({
  unit,
  entry,
  roster,
  owned,
  equipPool,
  equipMap,
  onClose,
  onAddToTeam,
  onOpenConfig,
}: {
  unit: LegendsUnit;
  entry?: LegendsOwnedEntry;
  roster: readonly LegendsUnit[];
  owned: Record<string, LegendsOwnedEntry>;
  equipPool: readonly LegendsEquipmentDef[];
  equipMap: Record<string, LegendsEquipmentDef>;
  onClose: () => void;
  onAddToTeam: () => void;
  onOpenConfig: () => void;
}) {
  const starBenchmarks = useMemo(
    () =>
      [3, 5, 6, 7, 9, 14].map((stars) => ({
        stars,
        stats: computeLegendsUnitStats(unit, { ...(entry ?? { stars, zenkai: 0 }), stars }, equipMap),
      })),
    [unit, entry, equipMap],
  );

  const zenkaiPartners = useMemo(() => {
    return roster
      .filter(
        (cand) =>
          cand.id !== unit.id &&
          cand.zenkaiEligible &&
          cand.zenkaiBuffElement === unit.element &&
          cand.zenkaiBuffTag &&
          unit.tags.includes(cand.zenkaiBuffTag),
      )
      .sort((a, b) => Number(Boolean(owned[b.id])) - Number(Boolean(owned[a.id])))
      .slice(0, 6);
  }, [roster, unit, owned]);

  const topEquips = useMemo(
    () => equipPool.filter((eq) => isEquipmentCompatible(eq, unit)).slice(0, 8),
    [equipPool, unit],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Fiche ${unit.name}`}
    >
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-amber-400/45 bg-zinc-950 p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            {unit.imageUrl && (
              <img
                src={unit.imageUrl}
                alt={unit.name}
                referrerPolicy="no-referrer"
                className="h-20 w-20 shrink-0 rounded-xl border border-amber-400/50 object-cover"
              />
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <img
                  src={DBL_RARITY_ICON[unit.rarity]}
                  alt={unit.rarity}
                  referrerPolicy="no-referrer"
                  className="h-4 w-auto object-contain"
                />
                <img
                  src={DBL_ELEMENT_ICON[unit.element]}
                  alt={unit.element}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 object-contain"
                />
                <span className="rounded border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  {unit.episode}
                </span>
                {unit.dblCode && (
                  <span className="text-[10px] font-mono text-zinc-400">{unit.dblCode}</span>
                )}
              </div>
              <h3 className="text-lg font-extrabold text-white leading-tight">{unit.name}</h3>
              <p className="text-xs text-zinc-400">{unit.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-400 hover:bg-white/10 cursor-pointer"
          >
            Fermer ✕
          </button>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onAddToTeam();
              onClose();
            }}
            className="min-h-9 rounded-xl bg-amber-400 px-3.5 text-xs font-black text-zinc-950 hover:bg-amber-300 cursor-pointer"
          >
            + Ajouter à l&apos;équipe
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenConfig();
            }}
            className="min-h-9 rounded-xl border border-sky-400/45 bg-sky-500/15 px-3.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
          >
            ⚙ Étoiles, Zenkai & Équipements
          </button>
          {unit.sourceUrl && (
            <a
              href={unit.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-9 items-center rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-zinc-300 hover:bg-white/10"
            >
              Fiche complète fr.dblegends.net ↗
            </a>
          )}
        </div>

        {/* Star Progression Table */}
        <div className="rounded-xl border border-white/10 bg-black/45 p-3.5 space-y-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
            Courbe de statistiques par palier d&apos;Étoiles
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase text-zinc-400">
                  <th className="py-1.5 pr-2">Palier</th>
                  <th className="py-1.5 pr-2">PV</th>
                  <th className="py-1.5 pr-2">ATK Phys.</th>
                  <th className="py-1.5 pr-2">ATK Énerg.</th>
                  <th className="py-1.5">DÉF Moy.</th>
                </tr>
              </thead>
              <tbody>
                {starBenchmarks.map(({ stars, stats }) => {
                  const isCur = entry?.stars === stars;
                  return (
                    <tr
                      key={stars}
                      className={`border-b border-white/5 ${isCur ? "bg-amber-400/15 font-black" : ""}`}
                    >
                      <td className="py-1.5 pr-2 text-amber-300 font-bold">
                        {stars > 7 ? `${stars - 7}★ Rouge (${stars}★)` : `${stars}★`}
                      </td>
                      <td className="py-1.5 pr-2 text-emerald-300">
                        {stats.hp.toLocaleString("fr-FR")}
                      </td>
                      <td className="py-1.5 pr-2 text-white">
                        {stats.strikeAtk.toLocaleString("fr-FR")}
                      </td>
                      <td className="py-1.5 pr-2 text-sky-300">
                        {stats.blastAtk.toLocaleString("fr-FR")}
                      </td>
                      <td className="py-1.5 text-purple-300">
                        {Math.round((stats.strikeDef + stats.blastDef) / 2).toLocaleString("fr-FR")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tags */}
        <div className="space-y-1.5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
            Tags officiels ({unit.tags.length})
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {unit.tags.map((tg) => (
              <span
                key={tg}
                className="rounded-lg border border-white/12 bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-zinc-200"
              >
                {tg}
              </span>
            ))}
          </div>
        </div>

        {/* Best Zenkai Bench Partners */}
        <div className="space-y-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-purple-300">
            Meilleurs Partenaires de Banc Zenkai ({zenkaiPartners.length})
          </h4>
          {zenkaiPartners.length === 0 ? (
            <p className="text-xs text-zinc-500">Aucun buffeur Zenkai direct répertorié pour cette combinaison.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {zenkaiPartners.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 p-2"
                >
                  {p.imageUrl && (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 shrink-0 rounded-lg object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-bold text-white">{p.name}</div>
                    <div className="text-[9px] text-purple-300">
                      {owned[p.id] ? "✓ Dans ta Box" : "Non possédé"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Compatible Equipments */}
        {topEquips.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
              Équipements compatibles recommandés
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {topEquips.map((eq) => (
                <div
                  key={eq.id}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 p-2"
                >
                  {eq.iconUrl && (
                    <img
                      src={eq.iconUrl}
                      alt={eq.name}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 shrink-0 rounded-lg object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-bold text-white">{eq.name}</div>
                    <div className="truncate text-[9px] text-zinc-400">
                      [{eq.grade}] {eq.requirementLabel}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function DokkanUnitInspectorModal({
  unit,
  entry,
  roster,
  owned,
  onClose,
  onAddToTeam,
  onOpenConfig,
}: {
  unit: DokkanUnit;
  entry?: DokkanOwnedEntry;
  roster: readonly DokkanUnit[];
  owned: Record<string, DokkanOwnedEntry>;
  onClose: () => void;
  onAddToTeam: () => void;
  onOpenConfig: () => void;
}) {
  const dupeBenchmarks = useMemo(
    () =>
      ([55, 69, 79, 90, 100] as DokkanDupePct[]).map((dupePct) => ({
        dupePct,
        stats: computeDokkanUnitStats(
          unit,
          { ...(entry ?? { dupePct, eza: Boolean(unit.ezaAvailable), linkLevel: 10 }), dupePct },
          200,
        ),
      })),
    [unit, entry],
  );

  // Best Link Partners across the entire 1,385-card catalogue!
  const bestLinkPartners = useMemo(() => {
    return roster
      .filter((c) => c.id !== unit.id)
      .map((c) => {
        const shared = sharedLinksBetween(unit, c);
        return { unit: c, shared };
      })
      .filter((x) => x.shared.length >= 3)
      .sort(
        (a, b) =>
          b.shared.length - a.shared.length ||
          Number(Boolean(owned[b.unit.id])) - Number(Boolean(owned[a.unit.id])) ||
          b.unit.basePower - a.unit.basePower,
      )
      .slice(0, 6);
  }, [roster, unit, owned]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Fiche ${unit.name}`}
    >
      <div
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-red-400/45 bg-zinc-950 p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            {unit.imageUrl && (
              <img
                src={unit.imageUrl}
                alt={unit.name}
                referrerPolicy="no-referrer"
                className="h-20 w-20 shrink-0 rounded-xl border border-red-400/50 object-cover"
              />
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <img
                  src={DOKKAN_RARITY_ICON[unit.rarity]}
                  alt={unit.rarity}
                  referrerPolicy="no-referrer"
                  className="h-5 w-auto object-contain"
                />
                <img
                  src={getDokkanTypeIcon(unit.type, unit.alignment)}
                  alt={unit.type}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 object-contain"
                />
                <span className="rounded border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  {getDokkanUnitSaga(unit)}
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-white leading-tight">{unit.name}</h3>
              <p className="text-xs text-zinc-400">{unit.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-400 hover:bg-white/10 cursor-pointer"
          >
            Fermer ✕
          </button>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onAddToTeam();
              onClose();
            }}
            className="min-h-9 rounded-xl bg-red-500 px-3.5 text-xs font-black text-white hover:bg-red-400 cursor-pointer"
          >
            + Ajouter à l&apos;équipe
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenConfig();
            }}
            className="min-h-9 rounded-xl border border-sky-400/45 bg-sky-500/15 px-3.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
          >
            ⚙ Potentiel, Liens & Sphères
          </button>
          {unit.sourceUrl && (
            <a
              href={unit.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-9 items-center rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-zinc-300 hover:bg-white/10"
            >
              Fiche complète dokkanbattle.net ↗
            </a>
          )}
        </div>

        {/* Hidden Potential Curve */}
        <div className="rounded-xl border border-white/10 bg-black/45 p-3.5 space-y-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
            Stats sous Double Leader 200 % selon le Potentiel
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase text-zinc-400">
                  <th className="py-1.5 pr-2">Potentiel</th>
                  <th className="py-1.5 pr-2">PV</th>
                  <th className="py-1.5 pr-2">ATQ</th>
                  <th className="py-1.5 pr-2">DÉF</th>
                  <th className="py-1.5">Crit / AA / Esq</th>
                </tr>
              </thead>
              <tbody>
                {dupeBenchmarks.map(({ dupePct, stats }) => (
                  <tr
                    key={dupePct}
                    className={`border-b border-white/5 ${entry?.dupePct === dupePct ? "bg-red-500/15 font-black" : ""}`}
                  >
                    <td className="py-1.5 pr-2 font-bold text-amber-300">
                      {dupePct}%{dupePct === 100 ? " ★" : ""}
                    </td>
                    <td className="py-1.5 pr-2 text-emerald-300">
                      {stats.hp.toLocaleString("fr-FR")}
                    </td>
                    <td className="py-1.5 pr-2 text-white">
                      {stats.atk.toLocaleString("fr-FR")}
                    </td>
                    <td className="py-1.5 pr-2 text-sky-300">
                      {stats.def.toLocaleString("fr-FR")}
                    </td>
                    <td className="py-1.5 text-purple-300">
                      {stats.crit} / {stats.aa} / {stats.dodge}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Link Skills & Categories */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-sky-300">
              Liens ({unit.links.length})
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {unit.links.map((l) => (
                <span
                  key={l}
                  className="rounded-lg border border-sky-400/25 bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-200"
                >
                  {l}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              Catégories ({unit.categories.length})
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {unit.categories.map((c) => (
                <span
                  key={c}
                  className="rounded-lg border border-white/12 bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-zinc-200"
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Best Link Partners Calculator */}
        <div className="space-y-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
            Meilleurs Partenaires de Liens (sur {roster.length} cartes)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {bestLinkPartners.map(({ unit: p, shared }) => (
              <div
                key={p.id}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-black/50 p-2.5"
              >
                {p.imageUrl && (
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 shrink-0 rounded-lg object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-bold text-white">{p.name}</span>
                    <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-black text-emerald-300">
                      {shared.length}/7 liens
                    </span>
                  </div>
                  <div className="truncate text-[10px] text-zinc-400">{shared.join(" · ")}</div>
                  <div className="text-[9px] font-semibold text-amber-300">
                    {owned[p.id] ? "✓ Dans ta Box" : "Non possédé"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
