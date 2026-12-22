// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { DynamicPackQuote, PackId, ZeniMarketIndex } from "@/lib/card-warriors/types";

interface CwZeniMarketChartProps {
  zeniIndex: ZeniMarketIndex;
  quotes: DynamicPackQuote[];
}

export function CwZeniMarketChart({ zeniIndex, quotes }: CwZeniMarketChartProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [selectedSeries, setSelectedSeries] = useState<"index" | PackId>("index");
  const [range, setRange] = useState<"12h" | "24h">("24h");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const activeData = useMemo(() => {
    if (selectedSeries === "index") {
      return {
        candles: zeniIndex.candles,
        current: zeniIndex.currentIndex,
        changePct: zeniIndex.change24hPct,
        high: zeniIndex.high24h,
        low: zeniIndex.low24h,
        volume: zeniIndex.volume24h,
        accent: "#facc15",
      };
    }
    const q = quotes.find((x) => x.id === selectedSeries) ?? quotes[0];
    if (!q) {
      return {
        candles: zeniIndex.candles,
        current: zeniIndex.currentIndex,
        changePct: zeniIndex.change24hPct,
        high: zeniIndex.high24h,
        low: zeniIndex.low24h,
        volume: zeniIndex.volume24h,
        accent: "#facc15",
      };
    }
    const first = q.candles[0]?.open ?? q.basePrice;
    const last = q.candles[q.candles.length - 1]?.close ?? q.currentPrice;
    const high = q.candles.reduce((m, c) => Math.max(m, c.high), last);
    const low = q.candles.reduce((m, c) => Math.min(m, c.low), last);
    const volume = q.candles.reduce((s, c) => s + c.volume, 0);
    const changePct = Number((((last - first) / Math.max(1, first)) * 100).toFixed(2));
    return {
      candles: q.candles,
      current: q.currentPrice,
      changePct,
      high,
      low,
      volume,
      accent: q.definition.accentColor,
    };
  }, [selectedSeries, zeniIndex, quotes]);

  const candles = range === "12h" ? activeData.candles.slice(-12) : activeData.candles;
  const minVal = candles.reduce((m, c) => Math.min(m, c.low), Number.POSITIVE_INFINITY);
  const maxVal = candles.reduce((m, c) => Math.max(m, c.high), 0);
  const pad = Math.max(500, Math.round((maxVal - minVal) * 0.12));
  const yMin = Math.max(0, minVal - pad);
  const yMax = maxVal + pad;
  const ySpan = Math.max(1, yMax - yMin);
  const maxVol = Math.max(1, ...candles.map((c) => c.volume));

  const W = 760;
  const H = 220;
  const CHART_H = 172;

  const yOf = (v: number) => CHART_H - ((v - yMin) / ySpan) * (CHART_H - 18) - 6;
  const xOf = (i: number) =>
    candles.length <= 1 ? W / 2 : 26 + (i / (candles.length - 1)) * (W - 52);

  const areaLine = candles
    .map((c, i) => `${xOf(i).toFixed(1)},${yOf(c.close).toFixed(1)}`)
    .join(" ");
  const areaPolygon =
    candles.length > 0
      ? `${xOf(0).toFixed(1)},${CHART_H} ${areaLine} ${xOf(candles.length - 1).toFixed(1)},${CHART_H}`
      : "";

  const hovered = hoverIdx !== null ? (candles[hoverIdx] ?? null) : null;
  const isUp = activeData.changePct >= 0;

  return (
    <div className="cw-btc-terminal p-4">
      {/* Top Ticker Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="cw-badge-gold px-2 py-0.5 text-[10px] uppercase">
              {t("btcChartBadge")}
            </span>
            <h3 className="text-base font-black text-white">
              {selectedSeries === "index"
                ? t("btcChartIndexTitle")
                : t(`packs.${selectedSeries}.name`)}
            </h3>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <span className="text-2xl font-black text-amber-300">
              {t("zeniAmount", {
                amount: (hovered?.close ?? activeData.current).toLocaleString(locale),
              })}
            </span>
            <span
              className={`rounded px-2 py-0.5 text-xs font-black ${
                isUp ? "bg-emerald-500/25 text-emerald-300" : "bg-rose-500/25 text-rose-300"
              }`}
            >
              {`${isUp ? "+" : ""}${activeData.changePct}%`}
            </span>
          </div>
        </div>

        {/* High / Low / Volume Metrics */}
        <div className="grid grid-cols-3 gap-3 text-right text-xs">
          <div>
            <div className="text-[10px] font-bold uppercase text-slate-400">{t("btcHigh24h")}</div>
            <div className="font-black text-emerald-300">
              {activeData.high.toLocaleString(locale)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase text-slate-400">{t("btcLow24h")}</div>
            <div className="font-black text-rose-300">{activeData.low.toLocaleString(locale)}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase text-slate-400">
              {t("btcVolume24h")}
            </div>
            <div className="font-black text-sky-300">{activeData.volume}</div>
          </div>
        </div>
      </div>

      {/* Series Selector + Timeframe Switch */}
      <div className="my-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedSeries("index")}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-black ${
              selectedSeries === "index" ? "cw-btn-gold" : "cw-btn-ghost"
            }`}
          >
            {t("btcSeriesIndex")}
          </button>
          {quotes
            .filter((q) => q.availableThisSeason)
            .map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setSelectedSeries(q.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  selectedSeries === q.id ? "cw-btn-gold" : "cw-btn-ghost"
                }`}
              >
                {q.definition.code}
              </button>
            ))}
        </div>

        <div className="flex gap-1">
          {(["12h", "24h"] as const).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setRange(tf)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-black uppercase ${
                range === tf ? "cw-btn-sky" : "cw-btn-ghost"
              }`}
            >
              {tf === "12h" ? t("btcRange12h") : t("btcRange24h")}
            </button>
          ))}
        </div>
      </div>

      {/* Candlestick + Area Gradient SVG Chart */}
      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-slate-950/90 p-2">
        {hovered && (
          <div className="mb-1 flex flex-wrap items-center gap-3 px-2 text-[11px] font-bold text-slate-300">
            <span className="text-amber-300">{hovered.label}</span>
            <span>{`${t("btcOpen")} ${hovered.open.toLocaleString(locale)}`}</span>
            <span className="text-emerald-300">{`${t("btcHigh")} ${hovered.high.toLocaleString(locale)}`}</span>
            <span className="text-rose-300">{`${t("btcLow")} ${hovered.low.toLocaleString(locale)}`}</span>
            <span className="text-white">{`${t("btcClose")} ${hovered.close.toLocaleString(locale)}`}</span>
          </div>
        )}

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-52 w-full select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="cwBtcGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isUp ? "#22c55e" : "#f43f5e"} stopOpacity="0.32" />
              <stop offset="100%" stopColor={isUp ? "#22c55e" : "#f43f5e"} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Price Gridlines */}
          {[0.15, 0.45, 0.75].map((ratio) => {
            const y = Math.round(CHART_H * ratio);
            const priceLabel = Math.round(yMax - ratio * ySpan);
            return (
              <g key={ratio}>
                <line
                  x1="18"
                  y1={y}
                  x2={W - 18}
                  y2={y}
                  stroke="rgba(148,163,184,0.16)"
                  strokeDasharray="4 4"
                />
                <text x={W - 20} y={y - 3} textAnchor="end" fill="#94a3b8" fontSize="10">
                  {priceLabel.toLocaleString(locale)}
                </text>
              </g>
            );
          })}

          {/* Area under close line */}
          {areaPolygon && <polygon points={areaPolygon} fill="url(#cwBtcGrad)" />}
          {areaLine && (
            <polyline
              fill="none"
              stroke={activeData.accent}
              strokeWidth="1.8"
              strokeOpacity="0.85"
              points={areaLine}
            />
          )}

          {/* OHLC Candlesticks + Volume Bars */}
          {candles.map((c, i) => {
            const cx = xOf(i);
            const bull = c.close >= c.open;
            const col = bull ? "#22c55e" : "#fb7185";
            const yHigh = yOf(c.high);
            const yLow = yOf(c.low);
            const yOpen = yOf(c.open);
            const yClose = yOf(c.close);
            const bodyTop = Math.min(yOpen, yClose);
            const bodyH = Math.max(3, Math.abs(yClose - yOpen));
            const volH = Math.max(3, Math.round((c.volume / maxVol) * 32));
            const candleW = candles.length > 16 ? 12 : 20;

            return (
              <g key={c.ts} onMouseEnter={() => setHoverIdx(i)} className="cursor-crosshair">
                {/* Invisible hit column */}
                <rect
                  x={cx - candleW}
                  y={0}
                  width={candleW * 2}
                  height={H}
                  fill={hoverIdx === i ? "rgba(255,255,255,0.05)" : "transparent"}
                />
                {/* Volume bar */}
                <rect
                  x={cx - candleW / 2}
                  y={H - 14 - volH}
                  width={candleW}
                  height={volH}
                  fill={bull ? "rgba(34,197,94,0.32)" : "rgba(251,113,133,0.32)"}
                  rx="2"
                />
                {/* Wick */}
                <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={col} strokeWidth="1.8" />
                {/* Candle body */}
                <rect
                  x={cx - candleW / 2}
                  y={bodyTop}
                  width={candleW}
                  height={bodyH}
                  fill={col}
                  rx="2"
                />
                {i % 3 === 0 && (
                  <text x={cx} y={H - 2} textAnchor="middle" fill="#94a3b8" fontSize="9">
                    {c.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
