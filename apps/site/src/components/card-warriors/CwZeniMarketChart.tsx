// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import type { DynamicPackQuote, PackId, ZeniMarketIndex } from "@/lib/card-warriors/types";

interface CwZeniMarketChartProps {
  zeniIndex: ZeniMarketIndex;
  quotes: DynamicPackQuote[];
}

export function CwZeniMarketChart({ zeniIndex, quotes }: CwZeniMarketChartProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [selectedSeries, setSelectedSeries] = useState<"index" | PackId>("index");
  const [range, setRange] = useState<"12h" | "24h" | "36h">("36h");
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

  const candles =
    range === "12h"
      ? activeData.candles.slice(-12)
      : range === "24h"
        ? activeData.candles.slice(-24)
        : activeData.candles;

  const minVal = candles.reduce((m, c) => Math.min(m, c.low), Number.POSITIVE_INFINITY);
  const maxVal = candles.reduce((m, c) => Math.max(m, c.high), 0);
  const pad = Math.max(500, Math.round((maxVal - minVal) * 0.1));
  const yMin = Math.max(0, minVal - pad);
  const yMax = maxVal + pad;
  const ySpan = Math.max(1, yMax - yMin);
  const maxVol = Math.max(1, ...candles.map((c) => c.volume));

  // Wide full-bleed SVG canvas so candles span 100% of the terminal width edge-to-edge
  const W = 1200;
  const H = 260;
  const CHART_H = 204;
  const PAD_LEFT = 16;
  const PAD_RIGHT = 68;
  const plotW = W - PAD_LEFT - PAD_RIGHT;
  const slotW = plotW / Math.max(1, candles.length);

  const yOf = (v: number) => CHART_H - ((v - yMin) / ySpan) * (CHART_H - 22) - 8;
  const xOf = (i: number) => PAD_LEFT + slotW * (i + 0.5);

  const areaLine = candles
    .map((c, i) => `${xOf(i).toFixed(1)},${yOf(c.close).toFixed(1)}`)
    .join(" ");
  const areaPolygon =
    candles.length > 0
      ? `${xOf(0).toFixed(1)},${CHART_H} ${areaLine} ${xOf(candles.length - 1).toFixed(1)},${CHART_H}`
      : "";

  const hovered = hoverIdx !== null ? (candles[hoverIdx] ?? null) : null;
  const lastCandle = candles[candles.length - 1] ?? null;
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
            onClick={() => {
              cwAudio.playClick();
              setSelectedSeries("index");
            }}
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
                onClick={() => {
                  cwAudio.playClick();
                  setSelectedSeries(q.id);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  selectedSeries === q.id ? "cw-btn-gold" : "cw-btn-ghost"
                }`}
              >
                {q.definition.code}
              </button>
            ))}
        </div>

        <div className="flex gap-1">
          {(["12h", "24h", "36h"] as const).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => {
                cwAudio.playClick();
                setRange(tf);
              }}
              className={`rounded-md px-2.5 py-1 text-[11px] font-black uppercase ${
                range === tf ? "cw-btn-sky" : "cw-btn-ghost"
              }`}
            >
              {tf === "12h"
                ? t("btcRange12h")
                : tf === "24h"
                  ? t("btcRange24h")
                  : t("btcRange36h")}
            </button>
          ))}
        </div>
      </div>

      {/* Full-Width Candlestick + Area Gradient SVG Chart */}
      <div className="relative overflow-hidden rounded-xl border border-white/15 bg-slate-950/95 p-2">
        <div className="mb-1 flex min-h-[18px] flex-wrap items-center gap-3 px-2 text-[11px] font-bold text-slate-300">
          {hovered ? (
            <>
              <span className="text-amber-300">{hovered.label}</span>
              <span>{`${t("btcOpen")} ${hovered.open.toLocaleString(locale)}`}</span>
              <span className="text-emerald-300">{`${t("btcHigh")} ${hovered.high.toLocaleString(locale)}`}</span>
              <span className="text-rose-300">{`${t("btcLow")} ${hovered.low.toLocaleString(locale)}`}</span>
              <span className="text-white">{`${t("btcClose")} ${hovered.close.toLocaleString(locale)}`}</span>
            </>
          ) : lastCandle ? (
            <>
              <span className="text-amber-300">{lastCandle.label}</span>
              <span>{`${t("btcOpen")} ${lastCandle.open.toLocaleString(locale)}`}</span>
              <span className="text-emerald-300">{`${t("btcHigh")} ${lastCandle.high.toLocaleString(locale)}`}</span>
              <span className="text-rose-300">{`${t("btcLow")} ${lastCandle.low.toLocaleString(locale)}`}</span>
              <span className="text-white">{`${t("btcClose")} ${lastCandle.close.toLocaleString(locale)}`}</span>
            </>
          ) : null}
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-60 w-full select-none sm:h-72"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="cwBtcGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isUp ? "#22c55e" : "#f43f5e"} stopOpacity="0.34" />
              <stop offset="100%" stopColor={isUp ? "#22c55e" : "#f43f5e"} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Price Gridlines spanning full width */}
          {[0.12, 0.36, 0.62, 0.86].map((ratio) => {
            const y = Math.round(CHART_H * ratio);
            const priceLabel = Math.round(yMax - ratio * ySpan);
            return (
              <g key={ratio}>
                <line
                  x1={PAD_LEFT}
                  y1={y}
                  x2={W - PAD_RIGHT + 6}
                  y2={y}
                  stroke="rgba(148,163,184,0.16)"
                  strokeDasharray="4 4"
                />
                <text x={W - 4} y={y + 3} textAnchor="end" fill="#94a3b8" fontSize="11">
                  {priceLabel.toLocaleString(locale)}
                </text>
              </g>
            );
          })}

          {/* Live current price dashed guide line */}
          {lastCandle && (
            <line
              x1={PAD_LEFT}
              y1={yOf(lastCandle.close)}
              x2={W - PAD_RIGHT + 6}
              y2={yOf(lastCandle.close)}
              stroke={activeData.accent}
              strokeOpacity="0.45"
              strokeDasharray="6 3"
              strokeWidth="1.2"
            />
          )}

          {/* Area under close line */}
          {areaPolygon && <polygon points={areaPolygon} fill="url(#cwBtcGrad)" />}
          {areaLine && (
            <polyline
              fill="none"
              stroke={activeData.accent}
              strokeWidth="2.2"
              strokeOpacity="0.9"
              points={areaLine}
            />
          )}

          {/* OHLC Candlesticks + Volume Bars filling 100% width */}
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
            const volH = Math.max(4, Math.round((c.volume / maxVol) * 38));
            const candleW = Math.max(10, Math.min(34, Math.floor(slotW * 0.62)));
            const labelStride = candles.length > 26 ? 4 : candles.length > 14 ? 3 : 2;

            return (
              <g key={c.ts} onMouseEnter={() => setHoverIdx(i)} className="cursor-crosshair">
                {/* Full-slot hit & hover highlight column */}
                <rect
                  x={cx - slotW / 2}
                  y={0}
                  width={slotW}
                  height={H}
                  fill={hoverIdx === i ? "rgba(255,255,255,0.06)" : "transparent"}
                />
                {hoverIdx === i && (
                  <line
                    x1={cx}
                    y1={4}
                    x2={cx}
                    y2={CHART_H}
                    stroke="rgba(253,224,71,0.45)"
                    strokeDasharray="3 3"
                    strokeWidth="1.2"
                  />
                )}
                {/* Volume bar */}
                <rect
                  x={cx - candleW / 2}
                  y={H - 16 - volH}
                  width={candleW}
                  height={volH}
                  fill={bull ? "rgba(34,197,94,0.34)" : "rgba(251,113,133,0.34)"}
                  rx="2"
                />
                {/* Wick */}
                <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={col} strokeWidth="2" />
                {/* Candle body */}
                <rect
                  x={cx - candleW / 2}
                  y={bodyTop}
                  width={candleW}
                  height={bodyH}
                  fill={col}
                  rx="2"
                />
                {i % labelStride === 0 && (
                  <text x={cx} y={H - 3} textAnchor="middle" fill="#94a3b8" fontSize="10">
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
