// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Eclair, Scouter } from "@aphrody/shenron-ui/icones";
import type { PowerLevelRow } from "@/components/wiki/PowerLevelsTable";
import {
  CANONICAL_BASE_PRESETS,
  CANONICAL_MULTIPLIERS,
  findClosestPowerReading,
  type CanonicalMultiplierOption,
} from "@/lib/power-level-analytics";

export function PowerMultiplierSimulator({
  powers,
  baseBp,
  multiplierId,
  onBaseChange,
  onMultiplierChange,
  onInspectRow,
}: {
  powers: readonly PowerLevelRow[];
  baseBp: number;
  multiplierId: CanonicalMultiplierOption["id"];
  onBaseChange: (next: number) => void;
  onMultiplierChange: (next: CanonicalMultiplierOption["id"]) => void;
  onInspectRow: (row: PowerLevelRow) => void;
}) {
  const tp = useTranslations("wikiPower.table");
  const format = useFormatter();

  const activeMult =
    CANONICAL_MULTIPLIERS.find((m) => m.id === multiplierId) ?? CANONICAL_MULTIPLIERS[6];
  const safeBase = Number.isFinite(baseBp) && baseBp > 0 ? Math.min(baseBp, 1e12) : 0;
  const estimated = safeBase * activeMult.factor;

  const closest = useMemo(
    () => (estimated > 0 ? findClosestPowerReading(powers, estimated) : null),
    [powers, estimated],
  );

  return (
    <section
      id="simulateur-multiplicateurs"
      className="min-w-0 overflow-hidden rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-950/20 via-zinc-950/90 to-orange-950/15 p-4 shadow-md shadow-black/40 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="min-w-0 space-y-1">
          <div className="inline-flex items-center gap-1.5 font-scouter text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">
            <Eclair size={13} aria-hidden />
            <span>{tp("simulator.kicker")}</span>
          </div>
          <h3 className="font-saiyan text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
            {tp("simulator.heading")}
          </h3>
          <p className="max-w-3xl text-xs leading-relaxed text-white/70">{tp("simulator.lead")}</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {/* Controls: Attested base presets + custom numeric input + multiplier pills */}
        <div className="min-w-0 space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="power-sim-base"
              className="block font-scouter text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              {tp("simulator.baseLabel")}
            </label>
            <input
              id="power-sim-base"
              type="number"
              min={1}
              max={1000000000000}
              step={1000}
              value={safeBase || ""}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                onBaseChange(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
              }}
              className="min-h-11 w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2 font-scouter text-base font-bold tabular-nums text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
            <fieldset
              aria-label={tp("simulator.presetsLabel")}
              className="m-0 flex flex-wrap gap-1.5 border-0 p-0"
            >
              {CANONICAL_BASE_PRESETS.map((preset) => {
                const selected = safeBase === preset.baseBp;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onBaseChange(preset.baseBp)}
                    className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      selected
                        ? "border-amber-400 bg-amber-400/20 text-amber-100"
                        : "border-white/10 bg-black/45 text-white/70 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {tp(`simulator.presets.${preset.id}`)}
                  </button>
                );
              })}
            </fieldset>
          </div>

          <div className="space-y-2">
            <div className="font-scouter text-[11px] font-bold uppercase tracking-wider text-white/70">
              {tp("simulator.multiplierLabel")}
            </div>
            <fieldset
              aria-label={tp("simulator.multiplierLabel")}
              className="m-0 flex flex-wrap gap-1.5 border-0 p-0"
            >
              {CANONICAL_MULTIPLIERS.map((m) => {
                const selected = m.id === activeMult.id;
                const activeTone =
                  m.tone === "red"
                    ? "border-red-400 bg-red-500/25 text-rose-100"
                    : m.tone === "yellow" || m.tone === "gold"
                      ? "border-yellow-300 bg-yellow-400/20 text-yellow-100"
                      : "border-amber-400 bg-amber-500/25 text-amber-100";
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onMultiplierChange(m.id)}
                    className={`min-h-9 rounded-lg border px-3 py-1.5 font-scouter text-xs font-bold transition-all ${
                      selected
                        ? activeTone
                        : "border-white/10 bg-black/45 text-white/70 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {tp(`simulator.multipliers.${m.id}`)}
                  </button>
                );
              })}
            </fieldset>
          </div>
        </div>

        {/* Live Scouter Readout */}
        <div className="flex min-w-0 flex-col justify-between gap-3.5 rounded-xl border border-amber-400/30 bg-black/60 p-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-scouter text-[10px] font-bold uppercase tracking-wider text-amber-300">
                {tp("simulator.resultLabel")}
              </span>
              <span className="font-scouter text-xs tabular-nums text-white/60">
                {tp("simulator.formula", {
                  base: format.number(safeBase),
                  factor: format.number(activeMult.factor),
                })}
              </span>
            </div>

            <div className="font-scouter text-2xl font-black tracking-tight tabular-nums text-amber-300 sm:text-3xl">
              {format.number(estimated)}
            </div>

            <div className="text-[11px] leading-relaxed text-emerald-300/85">
              {tp(`simulator.sources.${activeMult.id}`)}
            </div>
          </div>

          {closest && (
            <button
              type="button"
              onClick={() => onInspectRow(closest)}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/12 bg-white/[0.03] px-3 py-2.5 text-left transition-colors hover:border-emerald-400/45 hover:bg-emerald-500/[0.07]"
            >
              <div className="min-w-0">
                <div className="font-scouter text-[10px] uppercase tracking-wider text-white/50">
                  {tp("simulator.closestLabel")}
                </div>
                <div className="mt-0.5 truncate text-xs font-bold text-white">
                  {closest.character_name}
                  {closest.form ? ` — ${closest.form}` : ""}
                </div>
                <div className="font-scouter text-xs font-bold tabular-nums text-emerald-300">
                  {closest.battle_power_display}
                </div>
              </div>
              <Scouter size={16} className="shrink-0 text-emerald-300" aria-hidden />
            </button>
          )}

          <p className="border-t border-white/10 pt-2.5 text-[11px] leading-relaxed text-white/55">
            {tp("simulator.doctrineNote")}
          </p>
        </div>
      </div>
    </section>
  );
}
