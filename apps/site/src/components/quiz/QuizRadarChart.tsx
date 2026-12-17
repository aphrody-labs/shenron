// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import type { QuizSubject } from "@/lib/knowledge-quiz-bank";

export interface RadarAxis {
  id: QuizSubject;
  shortLabel: string;
}

export function QuizRadarChart({
  axes,
  primaryScores,
  primaryLabel,
  secondaryScores,
  secondaryLabel,
}: {
  axes: readonly RadarAxis[];
  primaryScores: Partial<Record<QuizSubject, number>>;
  primaryLabel: string;
  secondaryScores?: Partial<Record<QuizSubject, number>> | null;
  secondaryLabel?: string | null;
}) {
  const tUi = useTranslations("uiInline");
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 92;
  const n = axes.length;

  const pointAt = (idx: number, value10: number) => {
    const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
    const r = (Math.max(0, Math.min(10, value10)) / 10) * radius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const polygonPoints = (scores: Partial<Record<QuizSubject, number>>) =>
    axes
      .map((a, i) => {
        const pt = pointAt(i, scores[a.id] ?? 0);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(" ");

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-60 w-60 max-w-full sm:h-64 sm:w-64"
        role="img"
        aria-label={tUi("graphique_radar_des_p0_mat_2573gvt", {
          p0: n,
          p1: primaryLabel,
          p2: secondaryLabel ? ` comparé à ${secondaryLabel}` : "",
        })}
      >
        {/* Concentric rings (2.5, 5, 7.5, 10) */}
        {[2.5, 5, 7.5, 10].map((level) => (
          <polygon
            key={level}
            points={axes
              .map((_, i) => {
                const pt = pointAt(i, level);
                return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
              })
              .join(" ")}
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth={level === 10 ? 1.2 : 0.8}
          />
        ))}

        {/* Axis spokes & labels */}
        {axes.map((axis, i) => {
          const outer = pointAt(i, 10);
          const labelPt = pointAt(i, 12.1);
          return (
            <g key={axis.id}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="0.8"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="rgba(228,228,231,0.9)"
                fontSize="8.5"
                fontWeight="700"
              >
                {axis.shortLabel}
              </text>
            </g>
          );
        })}

        {/* Primary polygon (Amber) */}
        <polygon
          points={polygonPoints(primaryScores)}
          fill="rgba(245, 158, 11, 0.28)"
          stroke="#fbbf24"
          strokeWidth="2"
        />

        {/* Secondary comparison polygon (Cyan) */}
        {secondaryScores && (
          <polygon
            points={polygonPoints(secondaryScores)}
            fill="rgba(34, 211, 238, 0.22)"
            stroke="#22d3ee"
            strokeWidth="2"
            strokeDasharray="4 2"
          />
        )}
      </svg>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-3 text-[11px] font-bold">
        <span className="inline-flex items-center gap-1.5 text-amber-300">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          {primaryLabel}
        </span>
        {secondaryLabel && (
          <span className="inline-flex items-center gap-1.5 text-cyan-300">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
            {secondaryLabel}
          </span>
        )}
      </div>
    </div>
  );
}
