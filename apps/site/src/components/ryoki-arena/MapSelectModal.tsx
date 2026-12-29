// SPDX-License-Identifier: Apache-2.0
"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import { ARENA_MAPS } from "@/lib/ryoki-arena/catalog";
import type { ArenaMapDef, MapId } from "@/lib/ryoki-arena/types";

interface MapSelectModalProps {
  maps?: readonly ArenaMapDef[];
  selectedMapId: MapId;
  onSelect: (mapId: MapId) => void;
  onConfirm: () => void;
  onBack: () => void;
}

export function MapSelectModal({
  maps,
  selectedMapId,
  onSelect,
  onConfirm,
  onBack,
}: MapSelectModalProps) {
  const t = useTranslations("ryokiArena");
  const list = maps && maps.length > 0 ? maps : ARENA_MAPS;
  const index = Math.max(
    0,
    list.findIndex((m) => m.id === selectedMapId),
  );
  const current = list[index]!;

  function cycle(delta: number) {
    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
    const nextIdx = (index + delta + list.length) % list.length;
    onSelect(list[nextIdx]!.id);
  }

  return (
    <div className="mx-auto max-w-2xl rounded-xl border-4 border-red-700 bg-[#fde6c4] p-5 text-slate-900 shadow-2xl">
      <div className="mb-3 flex items-center justify-center">
        <div className="rounded-lg border-4 border-red-800 bg-white px-6 py-1.5 text-lg font-black uppercase tracking-wider text-slate-900 shadow">
          {`${t("mapTitle")} (${index + 1}/${list.length})`}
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

        <div className="relative h-56 w-full overflow-hidden rounded border-2 border-slate-700 bg-slate-900">
          <img
            src={current.bgAssetUrl}
            alt={current.name}
            className="ra-pixel-canvas h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-transparent p-3 text-center">
            <div className="text-lg font-black uppercase" style={{ color: current.accentColor }}>
              {current.name}
            </div>
            <div className="text-xs text-slate-200">{current.subtitle}</div>
          </div>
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

      {/* Quick map dots */}
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {list.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
              onSelect(m.id);
            }}
            className={`rounded-full border-2 px-2.5 py-0.5 text-[10px] font-black uppercase ${
              m.id === current.id
                ? "border-red-800 bg-amber-400 text-slate-950"
                : "border-slate-500 bg-white/80 text-slate-700"
            }`}
          >
            {m.name}
          </button>
        ))}
      </div>

      <div className="mt-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
            onBack();
          }}
          className="ra-btn-pill ra-btn-silver px-6 py-2 text-xs"
        >
          {t("back")}
        </button>
        <button
          type="button"
          onClick={() => {
            dragonPixelAudio.playSfx("ui_select", { volume: 0.6 });
            onConfirm();
          }}
          className="ra-btn-pill ra-btn-green px-7 py-2 text-xs"
        >
          {t("launch")}
        </button>
      </div>
    </div>
  );
}
