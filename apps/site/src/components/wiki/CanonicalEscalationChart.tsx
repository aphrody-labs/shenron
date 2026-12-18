// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ChevronBas, Scouter } from "@aphrody/shenron-ui/icones";
import type { PowerLevelRow } from "@/components/wiki/PowerLevelsTable";
import { buildCanonicalEscalationCurve } from "@/lib/power-level-analytics";

const SVG_W = 860;
const SVG_H = 260;
const PAD_L = 56;
const PAD_R = 24;
const PAD_T = 22;
const PAD_B = 40;

const LOG_TICKS = [1, 3, 5, 7, 9] as const;

export function CanonicalEscalationChart({
  powers,
  onSelectRow,
}: {
  powers: readonly PowerLevelRow[];
  onSelectRow: (row: PowerLevelRow) => void;
}) {
  const tp = useTranslations("wikiPower.table");
  const format = useFormatter();
  const [open, setOpen] = useState(true);

  const points = useMemo(() => buildCanonicalEscalationCurve(powers, 14), [powers]);
  const [activeId, setActiveId] = useState<number | null>(null);

  if (points.length < 2) return null;

  const minLog = Math.floor(Math.min(1, ...points.map((p) => p.logValue)));
  const maxLog = Math.ceil(Math.max(8.5, ...points.map((p) => p.logValue)));
  const plotW = SVG_W - PAD_L - PAD_R;
  const plotH = SVG_H - PAD_T - PAD_B;

  const coords = points.map((pt, i) => {
    const x = PAD_L + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
    const ratio = (pt.logValue - minLog) / Math.max(1, maxLog - minLog);
    const y = PAD_T + plotH - ratio * plotH;
    return { row: pt.row, era: pt.era, bp: pt.bp, logValue: pt.logValue, x, y };
  });

  const selected = coords.find((c) => c.row.id === activeId) ?? coords[coords.length - 1];

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(PAD_T + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(PAD_T + plotH).toFixed(1)} Z`;

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-emerald-400/25 bg-zinc-950/85 shadow-md shadow-black/40">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-emerald-950/35 via-zinc-950/90 to-black/60 px-4 py-3.5 sm:px-5">
        <div className="min-w-0 space-y-0.5">
          <div className="inline-flex items-center gap-1.5 font-scouter text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">
            <Scouter size={13} aria-hidden />
            <span>{tp("chart.kicker")}</span>
          </div>
          <h3 className="font-saiyan text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
            {tp("chart.heading")}
          </h3>
        </div>

        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-black/50 px-3 py-1.5 font-scouter text-xs font-semibold text-white/80 transition-colors hover:border-emerald-400/50 hover:text-white"
        >
          <span>{open ? tp("chart.toggleShow") : tp("chart.toggleHide")}</span>
          <ChevronBas
            size={14}
            aria-hidden
            className={`transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {open && (
        <div className="space-y-4 p-4 sm:p-5">
          <p className="max-w-3xl text-xs leading-relaxed text-white/65">{tp("chart.lead")}</p>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-stretch">
            {/* Logarithmic SVG Oscilloscope */}
            <div className="min-w-0 overflow-hidden rounded-xl border border-emerald-400/20 bg-black/65 p-2.5 sm:p-3">
              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                aria-label={tp("chart.svgLabel")}
                className="h-auto w-full select-none"
              >
                <defs>
                  <linearGradient id="scouterCurveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="var(--color-emerald-400, #34d399)" />
                    <stop offset="55%" stopColor="var(--color-orange-400, #fb923c)" />
                    <stop offset="100%" stopColor="var(--color-yellow-300, #fde047)" />
                  </linearGradient>
                  <linearGradient id="scouterCurveFill" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop
                      offset="0%"
                      stopColor="var(--color-orange-400, #fb923c)"
                      stopOpacity="0.3"
                    />
                    <stop
                      offset="100%"
                      stopColor="var(--color-emerald-400, #34d399)"
                      stopOpacity="0.02"
                    />
                  </linearGradient>
                </defs>

                {/* Horizontal log10 grid lines */}
                {LOG_TICKS.filter((t) => t >= minLog && t <= maxLog).map((tick) => {
                  const y =
                    PAD_T + plotH - ((tick - minLog) / Math.max(1, maxLog - minLog)) * plotH;
                  return (
                    <g key={`tick-${tick}`}>
                      <line
                        x1={PAD_L}
                        y1={y}
                        x2={SVG_W - PAD_R}
                        y2={y}
                        stroke="rgba(255,255,255,0.09)"
                        strokeDasharray="3 5"
                      />
                      <text
                        x={PAD_L - 10}
                        y={y + 4}
                        textAnchor="end"
                        fill="rgba(255,255,255,0.48)"
                        fontSize="10"
                        fontFamily="var(--font-scouter), monospace"
                      >
                        {`10^${tick}`}
                      </text>
                    </g>
                  );
                })}

                {/* Area fill + glowing curve */}
                <path d={areaPath} fill="url(#scouterCurveFill)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="url(#scouterCurveStroke)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Interactive milestone nodes */}
                {coords.map((pt, idx) => {
                  const isActive = pt.row.id === selected.row.id;
                  const showShortLabel =
                    isActive || idx === 0 || idx === coords.length - 1 || idx % 3 === 0;
                  return (
                    <g
                      key={pt.row.id}
                      className="cursor-pointer"
                      onClick={() => setActiveId(pt.row.id)}
                      onMouseEnter={() => setActiveId(pt.row.id)}
                    >
                      {isActive && (
                        <>
                          <line
                            x1={pt.x}
                            y1={PAD_T}
                            x2={pt.x}
                            y2={PAD_T + plotH}
                            stroke="rgba(52,211,153,0.35)"
                            strokeDasharray="2 3"
                          />
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="11"
                            fill="rgba(251,191,36,0.18)"
                            stroke="var(--color-yellow-300, #fde047)"
                            strokeWidth="1.5"
                          />
                        </>
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 5.5 : 4}
                        fill={
                          isActive
                            ? "var(--color-yellow-300, #fde047)"
                            : "var(--color-orange-400, #fb923c)"
                        }
                        stroke="var(--color-encre, #131b08)"
                        strokeWidth="1.5"
                      />
                      {/* Larger invisible hit area */}
                      <circle cx={pt.x} cy={pt.y} r="16" fill="transparent" />

                      {showShortLabel && (
                        <text
                          x={pt.x}
                          y={SVG_H - 12}
                          textAnchor={
                            idx === 0 ? "start" : idx === coords.length - 1 ? "end" : "middle"
                          }
                          fill={isActive ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.45)"}
                          fontSize="10"
                          fontFamily="var(--font-scouter), monospace"
                        >
                          {format.number(pt.bp, { notation: "compact" })}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Selected Milestone HUD Card */}
            <div className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-emerald-400/25 bg-gradient-to-br from-emerald-950/30 via-black/70 to-amber-950/15 p-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-scouter text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    {tp("chart.selectedPoint")}
                  </span>
                  <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-scouter text-[10px] text-white/70">
                    {tp(`eras.${selected.era}`)}
                  </span>
                </div>

                <div>
                  <div className="text-base font-extrabold text-white">
                    {selected.row.character_name}
                  </div>
                  {selected.row.form && (
                    <div className="mt-0.5 text-xs text-amber-300/85">{selected.row.form}</div>
                  )}
                </div>

                <div className="rounded-lg border border-white/10 bg-black/55 px-3 py-2">
                  <div className="font-scouter text-xl font-black tabular-nums text-amber-300">
                    {selected.row.battle_power_display}
                  </div>
                  {selected.row.source_page && (
                    <div className="mt-0.5 truncate text-[11px] text-white/55">
                      {selected.row.scouter_device ?? tp("measure")}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectRow(selected.row)}
                className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3.5 py-2 font-scouter text-xs font-bold uppercase tracking-wider text-emerald-200 transition-colors hover:bg-emerald-500/25 hover:text-white"
              >
                <Scouter size={14} aria-hidden />
                <span>{tp("chart.openScouter")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
