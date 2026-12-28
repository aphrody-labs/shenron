// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { ARENA_MAPS } from "@/lib/ryoki-arena/catalog";
import { drawArenaBackground } from "@/lib/ryoki-arena/pixel-renderer";
import type { MapId } from "@/lib/ryoki-arena/types";

interface MapSelectModalProps {
  selectedMapId: MapId;
  onSelect: (mapId: MapId) => void;
  onConfirm: () => void;
  onBack: () => void;
}

export function MapSelectModal({
  selectedMapId,
  onSelect,
  onConfirm,
  onBack,
}: MapSelectModalProps) {
  const t = useTranslations("ryokiArena");
  const index = Math.max(
    0,
    ARENA_MAPS.findIndex((m) => m.id === selectedMapId),
  );
  const current = ARENA_MAPS[index]!;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(canvas.width / current.width, canvas.height / current.height);
    drawArenaBackground(ctx, current, 0.5);
    ctx.restore();
  }, [current]);

  function cycle(delta: number) {
    const nextIdx = (index + delta + ARENA_MAPS.length) % ARENA_MAPS.length;
    onSelect(ARENA_MAPS[nextIdx]!.id);
  }

  return (
    <div className="mx-auto max-w-2xl rounded-xl border-4 border-red-700 bg-[#fde6c4] p-5 text-slate-900 shadow-2xl">
      <div className="mb-3 flex items-center justify-center">
        <div className="rounded-lg border-4 border-red-800 bg-white px-6 py-1.5 text-lg font-black uppercase tracking-wider text-slate-900 shadow">
          {t("mapTitle")}
        </div>
      </div>

      <div className="relative rounded-xl border-4 border-red-800 bg-slate-950 p-3">
        <div className="mb-2 flex items-center justify-between text-xs font-black uppercase text-white">
          <span>
            {t("mapMaxPlayers")} {current.maxPlayers}
          </span>
          <span className="text-amber-300">
            {t("mapReward")} {current.rewardLabel}
          </span>
        </div>

        <canvas
          ref={canvasRef}
          width={560}
          height={240}
          className="ra-pixel-canvas w-full rounded border-2 border-slate-700"
        />

        <div className="mt-2 text-center">
          <div className="text-lg font-black uppercase" style={{ color: current.accentColor }}>
            {current.name}
          </div>
          <div className="text-xs text-slate-300">{current.subtitle}</div>
        </div>

        <button
          type="button"
          aria-label={t("mapPrev")}
          onClick={() => cycle(-1)}
          className="ra-touch-btn ra-touch-btn-amber absolute top-1/2 -left-4 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <button
          type="button"
          aria-label={t("mapNext")}
          onClick={() => cycle(1)}
          className="ra-touch-btn ra-touch-btn-amber absolute top-1/2 -right-4 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>

      <div className="mt-5 flex items-center justify-between">
        <button type="button" onClick={onBack} className="ra-btn-pill ra-btn-silver px-6 py-2 text-xs">
          {t("back")}
        </button>
        <button type="button" onClick={onConfirm} className="ra-btn-pill ra-btn-green px-7 py-2 text-xs">
          {t("launch")}
        </button>
      </div>
    </div>
  );
}
