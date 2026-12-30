// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Flame, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import { ARENA_MAPS } from "@/lib/ryoki-arena/catalog";
import { sharedGamepadManager } from "@/lib/ryoki-arena/gamepad-manager";
import type { ArenaMapDef, MapId } from "@/lib/ryoki-arena/types";

interface MapSelectModalProps {
  maps?: readonly ArenaMapDef[];
  selectedMapId: MapId;
  onSelect: (mapId: MapId) => void;
  onConfirm: () => void;
  onBack: () => void;
}

const NEW_GIANT_MAP_IDS = new Set([
  "afterlife_realm",
  "imperial_palace",
  "antarctica_glacier",
  "burning_lakecity",
]);

type MapFilter = "all" | "new" | "safe" | "hazard";

export function MapSelectModal({
  maps,
  selectedMapId,
  onSelect,
  onConfirm,
  onBack,
}: MapSelectModalProps) {
  const t = useTranslations("ryokiArena");
  const [filter, setFilter] = useState<MapFilter>("all");
  const fullList = maps && maps.length > 0 ? maps : ARENA_MAPS;

  const list = useMemo(() => {
    const filtered = fullList.filter((m) => {
      if (filter === "new") return NEW_GIANT_MAP_IDS.has(m.id);
      if (filter === "safe") return !m.hazardType;
      if (filter === "hazard") return Boolean(m.hazardType);
      return true;
    });
    return filtered.length > 0 ? filtered : fullList;
  }, [fullList, filter]);

  const index = Math.max(
    0,
    list.findIndex((m) => m.id === selectedMapId),
  );
  const current = list[index] ?? list[0]!;

  function cycle(delta: number) {
    dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
    const nextIdx = (index + delta + list.length) % list.length;
    onSelect(list[nextIdx]!.id);
  }

  // Keyboard & Gamepad navigation inside Map Select
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA" || e.code === "KeyQ") {
        e.preventDefault();
        cycle(-1);
      } else if (e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        cycle(1);
      } else if (e.code === "Enter" || e.code === "Space") {
        e.preventDefault();
        dragonPixelAudio.playSfx("ui_select", { volume: 0.6 });
        onConfirm();
      } else if (e.code === "Escape") {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener("keydown", onKey);
    const padId = window.setInterval(() => {
      if (!sharedGamepadManager.getSnapshot().connected) return;
      const nav = sharedGamepadManager.pollMenuNav();
      if (nav.left) cycle(-1);
      else if (nav.right) cycle(1);
      else if (nav.confirm) {
        dragonPixelAudio.playSfx("ui_select", { volume: 0.6 });
        onConfirm();
      } else if (nav.cancel) {
        onBack();
      }
    }, 95);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearInterval(padId);
    };
  });

  return (
    <div className="ra-gold-frame mx-auto max-w-3xl rounded-2xl p-5 shadow-2xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="ra-gold-text text-xl font-black uppercase tracking-wider">
          {`${t("mapTitle")} (${index + 1}/${list.length})`}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", t("mapFilterAll")],
              ["new", t("mapFilterNew")],
              ["safe", t("mapFilterSafe")],
              ["hazard", t("mapFilterHazard")],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                dragonPixelAudio.playSfx("ui_select", { volume: 0.35 });
                setFilter(id);
              }}
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase transition ${
                filter === id
                  ? "border-amber-300 bg-amber-400 text-slate-950"
                  : "border-slate-600 bg-slate-900 text-slate-300 hover:border-amber-400"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="ra-tex-panel relative rounded-xl p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-black uppercase text-white">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-sky-400/50 bg-sky-950/70 px-2 py-0.5 text-sky-200">
              {t("mapMetaSize", { w: current.width, h: current.height })}
            </span>
            {current.gravityScale && current.gravityScale !== 1 && (
              <span className="rounded border border-purple-400/50 bg-purple-950/70 px-2 py-0.5 text-purple-200">
                {t("mapMetaGravity", { g: current.gravityScale })}
              </span>
            )}
            {current.hazardType && (
              <span className="inline-flex items-center gap-1 rounded border border-rose-400/60 bg-rose-950/75 px-2 py-0.5 text-rose-200">
                <Flame className="h-3 w-3" />
                {current.hazardType === "lava" ? t("mapHazardLava") : t("mapHazardVoid")}
              </span>
            )}
            {NEW_GIANT_MAP_IDS.has(current.id) && (
              <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-500/20 px-2 py-0.5 text-amber-200">
                <Sparkles className="h-3 w-3" />
                {t("mapBadgeNew")}
              </span>
            )}
          </div>
          <span className="text-amber-300">
            {`${t("mapReward")} ${current.rewardLabel}`}
          </span>
        </div>

        <div className="relative h-64 w-full overflow-hidden rounded-lg border-2 border-amber-400/50 bg-slate-900">
          <img
            src={current.bgAssetUrl}
            alt={current.name}
            className="ra-pixel-canvas h-full w-full object-cover"
          />

          {/* Interactive Level-Design Blueprint Minimap showing exact platforms, bounce pads, portals & hazards */}
          <div
            className="absolute top-2 right-2 w-44 rounded-lg border border-amber-300/70 bg-slate-950/82 p-1.5 shadow-xl backdrop-blur-xs"
            title={t("mapSchemaTitle")}
          >
            <div className="mb-1 flex items-center justify-between text-[9px] font-black uppercase text-amber-300">
              <span>{t("mapSchemaTitle")}</span>
              <span className="text-slate-300">
                {t("mapPlatformsCount", { count: current.platforms.length })}
              </span>
            </div>
            <svg
              viewBox={`0 0 ${current.width} ${current.height}`}
              className="h-14 w-full rounded bg-slate-900/90"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {current.hazardType && current.hazardY && (
                <rect
                  x={0}
                  y={current.hazardY}
                  width={current.width}
                  height={Math.max(40, current.height - current.hazardY)}
                  fill={current.hazardType === "lava" ? "#f97316" : "#7e22ce"}
                  fillOpacity={0.65}
                />
              )}
              {current.platforms.map((p, idx) => (
                <rect
                  key={`${current.id}-${idx}`}
                  x={p.x}
                  y={p.y}
                  width={p.w}
                  height={Math.max(p.h, 38)}
                  fill={
                    p.isBounce
                      ? "#22d3ee"
                      : p.isPortal
                        ? "#e879f9"
                        : p.isWindZone
                          ? "#38bdf8"
                          : p.isDestructible
                            ? "#fb923c"
                            : p.isMoving
                              ? "#fde047"
                              : p.isOneWay
                                ? "#94a3b8"
                                : "#f8fafc"
                  }
                  rx={12}
                />
              ))}
            </svg>
          </div>

          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-transparent p-3.5 text-center">
            <div className="text-xl font-black uppercase" style={{ color: current.accentColor }}>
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

      {/* Quick map pills */}
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {list.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
              onSelect(m.id);
            }}
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase transition ${
              m.id === current.id
                ? "border-amber-300 bg-amber-400 text-slate-950 shadow"
                : "border-slate-600 bg-slate-900/90 text-slate-300 hover:border-amber-400"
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
