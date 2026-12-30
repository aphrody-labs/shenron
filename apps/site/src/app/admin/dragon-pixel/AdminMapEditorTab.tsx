// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, Download, Layers, Map as MapIcon, Plus, RotateCcw, Save, Trash2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { MAP_BACKGROUND_GALLERY, MAP_TILE_GALLERY } from "@/lib/ryoki-arena/asset-manifest";
import { ARENA_MAPS } from "@/lib/ryoki-arena/catalog";
import {
  drawArenaBackdrop,
  drawArenaWorldPlatforms,
  preloadDragonPixelAssets,
} from "@/lib/ryoki-arena/pixel-renderer";
import { WEATHER_OPTIONS } from "@/lib/ryoki-arena/systems-v10";
import type { ArenaMapDef, PlatformRect, WeatherType } from "@/lib/ryoki-arena/types";

interface AdminMapEditorTabProps {
  maps: ArenaMapDef[];
  onMapsChange: (maps: ArenaMapDef[]) => void;
  onToast: (msg: string) => void;
}

const CANVAS_W = 860;
const CANVAS_H = 440;

function makeBlankMap(): ArenaMapDef {
  return {
    id: `custom_map_${Date.now().toString().slice(-4)}`,
    name: "Nouvelle Arène",
    subtitle: "Grande arène créée dans le Studio Admin",
    rewardLabel: "Zeni x1",
    maxPlayers: 12,
    width: 3000,
    height: 1200,
    skyTop: "#0f172a",
    skyMid: "#1e3a8a",
    skyBottom: "#38bdf8",
    platformMain: "#1e293b",
    platformEdge: "#38bdf8",
    accentColor: "#facc15",
    bgAssetUrl: MAP_BACKGROUND_GALLERY[0]!.url,
    bgmKey: "battle_1",
    platforms: [
      { x: 0, y: 1080, w: 3000, h: 120 },
      { x: 180, y: 900, w: 360, h: 28, isOneWay: true },
      { x: 740, y: 950, w: 120, h: 130 },
      { x: 1180, y: 880, w: 640, h: 28, isOneWay: true },
      { x: 2140, y: 950, w: 120, h: 130 },
      { x: 2460, y: 900, w: 360, h: 28, isOneWay: true },
      { x: 460, y: 710, w: 420, h: 28, isOneWay: true },
      { x: 2120, y: 710, w: 420, h: 28, isOneWay: true },
      { x: 1080, y: 650, w: 110, h: 24, isOneWay: true, isBounce: true },
      { x: 1810, y: 650, w: 110, h: 24, isOneWay: true, isBounce: true },
      { x: 1220, y: 470, w: 560, h: 28, isOneWay: true },
    ],
  };
}

export function AdminMapEditorTab({ maps, onMapsChange, onToast }: AdminMapEditorTabProps) {
  const t = useTranslations("ryokiArena");
  const [draft, setDraft] = useState<ArenaMapDef>(() => ({
    ...(maps[0] ?? ARENA_MAPS[0]!),
    platforms: (maps[0] ?? ARENA_MAPS[0]!).platforms.map((p) => ({ ...p })),
  }));
  const [selectedPlatIdx, setSelectedPlatIdx] = useState<number>(0);
  const [drawMode, setDrawMode] = useState<"solid" | "oneway" | "bounce">("oneway");
  const [snapGrid, setSnapGrid] = useState<boolean>(true);
  const [undoStack, setUndoStack] = useState<PlatformRect[][]>([]);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragNow, setDragNow] = useState<{ x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  function pushUndo(plats: PlatformRect[]) {
    setUndoStack((prev) => [...prev.slice(-15), plats.map((p) => ({ ...p }))]);
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1]!;
    setUndoStack((prev) => prev.slice(0, -1));
    setDraft((d) => ({ ...d, platforms: last }));
  }

  function duplicateSelectedPlat() {
    const sel = draft.platforms[selectedPlatIdx];
    if (!sel) return;
    pushUndo(draft.platforms);
    const copy: PlatformRect = {
      ...sel,
      x: Math.min(draft.width - sel.w, sel.x + 60),
      y: Math.max(80, sel.y - 40),
    };
    setDraft((d) => {
      const next = [...d.platforms, copy];
      setSelectedPlatIdx(next.length - 1);
      return { ...d, platforms: next };
    });
  }

  function exportMapJson() {
    void navigator.clipboard?.writeText(JSON.stringify(draft, null, 2));
    onToast(t("v10AdminJsonCopied"));
  }

  function importMapJson() {
    const raw = window.prompt(t("v10AdminImportPrompt"));
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as ArenaMapDef;
      if (parsed && Array.isArray(parsed.platforms)) {
        pushUndo(draft.platforms);
        setDraft(parsed);
        onToast(t("v10AdminJsonImported"));
      }
    } catch {
      onToast(t("errorGeneric"));
    }
  }

  useEffect(() => {
    preloadDragonPixelAssets(draft);
  }, [draft.bgAssetUrl, draft.tileAssetUrl]);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const render = (now: number) => {
      const c = canvasRef.current;
      if (c) {
        const ctx = c.getContext("2d");
        if (ctx) {
          const elapsed = (now - start) / 1000;
          ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
          drawArenaBackdrop(ctx, draft, elapsed, 0, 0, CANVAS_W, CANVAS_H);

          const sx = CANVAS_W / draft.width;
          const sy = CANVAS_H / draft.height;
          ctx.save();
          ctx.scale(sx, sy);
          drawArenaWorldPlatforms(ctx, draft, elapsed);

          // Highlight selected platform
          const sel = draft.platforms[selectedPlatIdx];
          if (sel) {
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 6;
            ctx.strokeRect(sel.x, sel.y, sel.w, sel.h);
          }

          // Live drag rectangle preview
          if (dragStart && dragNow) {
            const rx = Math.min(dragStart.x, dragNow.x);
            const ry = Math.min(dragStart.y, dragNow.y);
            const rw = Math.max(40, Math.abs(dragNow.x - dragStart.x));
            const rh = Math.max(20, Math.abs(dragNow.y - dragStart.y));
            ctx.fillStyle =
              drawMode === "bounce"
                ? "rgba(34, 211, 238, 0.45)"
                : drawMode === "oneway"
                  ? "rgba(250, 204, 21, 0.35)"
                  : "rgba(34, 197, 94, 0.4)";
            ctx.fillRect(rx, ry, rw, rh);
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 4;
            ctx.strokeRect(rx, ry, rw, rh);
          }
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [draft, selectedPlatIdx, dragStart, dragNow, drawMode]);

  function clientToWorld(e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const step = snapGrid ? 20 : 10;
    return {
      x: Math.max(0, Math.min(draft.width, Math.round((nx * draft.width) / step) * step)),
      y: Math.max(60, Math.min(draft.height, Math.round((ny * draft.height) / step) * step)),
    };
  }

  function onCanvasMouseDown(e: React.MouseEvent<HTMLCanvasElement>) {
    const pt = clientToWorld(e);
    // Check if clicking an existing platform first
    const hitIdx = draft.platforms.findIndex(
      (p) => pt.x >= p.x && pt.x <= p.x + p.w && pt.y >= p.y && pt.y <= p.y + p.h,
    );
    if (hitIdx >= 0 && !e.shiftKey) {
      setSelectedPlatIdx(hitIdx);
      return;
    }
    setDragStart(pt);
    setDragNow(pt);
  }

  function onCanvasMouseMove(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!dragStart) return;
    setDragNow(clientToWorld(e));
  }

  function onCanvasMouseUp() {
    if (!dragStart || !dragNow) {
      setDragStart(null);
      setDragNow(null);
      return;
    }
    const rx = Math.min(dragStart.x, dragNow.x);
    const ry = Math.min(dragStart.y, dragNow.y);
    const rw = Math.abs(dragNow.x - dragStart.x);
    const rh = Math.abs(dragNow.y - dragStart.y);
    if (rw >= 35) {
      const nextPlat: PlatformRect = {
        x: rx,
        y: ry,
        w: Math.max(60, rw),
        h: drawMode === "solid" ? Math.max(36, rh) : Math.max(24, Math.min(40, rh || 28)),
        isOneWay: drawMode !== "solid" ? true : undefined,
        isBounce: drawMode === "bounce" ? true : undefined,
      };
      setDraft((d) => {
        const nextPlats = [...d.platforms, nextPlat];
        setSelectedPlatIdx(nextPlats.length - 1);
        return { ...d, platforms: nextPlats };
      });
    }
    setDragStart(null);
    setDragNow(null);
  }

  function updateSelectedPlat(patch: Partial<PlatformRect>) {
    setDraft((d) => ({
      ...d,
      platforms: d.platforms.map((p, idx) => (idx === selectedPlatIdx ? { ...p, ...patch } : p)),
    }));
  }

  function deleteSelectedPlat() {
    if (draft.platforms.length <= 1) return;
    setDraft((d) => {
      const next = d.platforms.filter((_, idx) => idx !== selectedPlatIdx);
      setSelectedPlatIdx(Math.max(0, selectedPlatIdx - 1));
      return { ...d, platforms: next };
    });
  }

  async function handleSaveMap() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/dragon-pixel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_map", map: draft }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        map?: ArenaMapDef;
        maps?: ArenaMapDef[];
      };
      if (!res.ok || !data.ok || !data.maps) throw new Error("save_failed");
      onMapsChange(data.maps);
      if (data.map) setDraft(data.map);
      onToast(t("adminDpMapSaved", { name: draft.name }));
    } catch {
      onToast(t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMap() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/dragon-pixel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_map", id: draft.id }),
      });
      const data = (await res.json()) as { ok?: boolean; maps?: ArenaMapDef[] };
      if (!res.ok || !data.ok || !data.maps) throw new Error("delete_failed");
      onMapsChange(data.maps);
      const fallback = data.maps[0] ?? ARENA_MAPS[0]!;
      setDraft({ ...fallback, platforms: fallback.platforms.map((p) => ({ ...p })) });
      setSelectedPlatIdx(0);
      onToast(t("adminDpMapDeleted", { name: draft.name }));
    } catch {
      onToast(t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  const selPlat = draft.platforms[selectedPlatIdx] ?? null;

  // Live level-design health diagnostics (tier reachability, safe spawn & paired portals)
  const mapHealth = (() => {
    const nonBounceYs = [...new Set(draft.platforms.filter((p) => !p.isBounce).map((p) => p.y))].sort((a, b) => b - a);
    let maxGap = 0;
    for (let i = 1; i < nonBounceYs.length; i++) {
      maxGap = Math.max(maxGap, nonBounceYs[i - 1]! - nonBounceYs[i]!);
    }
    const hasSafeSpawn = draft.platforms.some((p) => !p.isBounce && p.w >= 110);
    const portalMap = new Map<number, number>();
    for (const p of draft.platforms) {
      if (p.isPortal) portalMap.set(p.portalGroup ?? 1, (portalMap.get(p.portalGroup ?? 1) ?? 0) + 1);
    }
    const portalsOk = [...portalMap.values()].every((cnt) => cnt >= 2);
    return {
      maxGap,
      gapOk: maxGap <= 260,
      hasSafeSpawn,
      portalsOk,
      ok: maxGap <= 260 && hasSafeSpawn && portalsOk,
    };
  })();

  return (
    <div className="ra-wotu-studio space-y-5 rounded-2xl p-4 sm:p-6">
      {/* Live Level-Design Health Inspector */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-bold ${
          mapHealth.ok
            ? "border-emerald-400/55 bg-emerald-950/40 text-emerald-200"
            : "border-amber-400/70 bg-amber-950/45 text-amber-200"
        }`}
      >
        <span>
          {mapHealth.ok ? t("adminMapHealthOk") : t("adminMapHealthWarn")}
        </span>
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-black uppercase">
          <span className="rounded bg-slate-950/70 px-2 py-0.5">
            {t("mapPlatformsCount", { count: draft.platforms.length })}
          </span>
          <span
            className={`rounded px-2 py-0.5 ${
              mapHealth.gapOk ? "bg-emerald-900/70 text-emerald-200" : "bg-rose-900/80 text-rose-200"
            }`}
          >
            {t("adminMapMaxGap", { gap: mapHealth.maxGap })}
          </span>
          {!mapHealth.portalsOk && (
            <span className="rounded bg-rose-900/80 px-2 py-0.5 text-rose-200">
              {t("adminMapPortalsWarn")}
            </span>
          )}
        </div>
      </div>
      {/* Header & Map Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-lg font-black uppercase sm:text-xl">
            <MapIcon className="h-5 w-5 text-amber-300" />
            {t("adminDpMapTitle")}
          </h2>
          <p className="text-xs text-sky-200">{t("adminDpMapDesc")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" /> {t("v10UndoBtn")}
          </button>
          <button
            type="button"
            onClick={duplicateSelectedPlat}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-500/60 bg-sky-950/60 px-2.5 py-1.5 text-xs font-bold text-sky-200"
          >
            <Copy className="h-3.5 w-3.5" /> {t("v10DupPlatBtn")}
          </button>
          <button
            type="button"
            onClick={exportMapJson}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-amber-200"
          >
            <Download className="h-3.5 w-3.5" /> {t("v10ExportJsonBtn")}
          </button>
          <button
            type="button"
            onClick={importMapJson}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-sky-200"
          >
            <Upload className="h-3.5 w-3.5" /> {t("v10ImportJsonBtn")}
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-emerald-200">
            <input
              type="checkbox"
              checked={snapGrid}
              onChange={(e) => setSnapGrid(e.target.checked)}
            />
            <span>{t("v10GridSnapLabel")}</span>
          </label>
          <button
            type="button"
            onClick={() => {
              const nm = makeBlankMap();
              setDraft(nm);
              setSelectedPlatIdx(0);
            }}
            className="ra-btn-pill ra-btn-violet inline-flex items-center gap-1.5 px-4 py-1.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            {t("adminDpMapNew")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSaveMap()}
            className="ra-btn-pill ra-btn-green inline-flex items-center gap-1.5 px-5 py-1.5 text-xs disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {busy ? "..." : t("adminDpMapSave")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDeleteMap()}
            className="inline-flex items-center gap-1 rounded-full border border-rose-500/70 bg-rose-950/70 px-3.5 py-1.5 text-xs font-black uppercase text-rose-200 hover:bg-rose-900 disabled:opacity-45"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t("adminDpMapDelete")}
          </button>
        </div>
      </div>

      {/* Existing Map Pills */}
      <div className="flex flex-wrap gap-1.5">
        {maps.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setDraft({ ...m, platforms: m.platforms.map((p) => ({ ...p })) });
              setSelectedPlatIdx(0);
            }}
            className={`rounded-lg border-2 px-3 py-1 text-xs font-black uppercase transition ${
              draft.id === m.id
                ? "border-amber-300 bg-amber-400 text-slate-950"
                : "border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-400"
            }`}
          >
            {t("adminDpMapPill", { name: m.name, width: m.width, height: m.height })}
          </button>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        {/* Interactive Visual Map Canvas */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/40 bg-slate-950/90 px-3 py-2 text-xs">
            <span className="font-bold text-amber-200">{t("adminDpMapCanvasHint")}</span>
            <div className="flex gap-1.5">
              {(["solid", "oneway", "bounce"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDrawMode(mode)}
                  className={`rounded-md border px-2.5 py-1 text-[10px] font-black uppercase ${
                    drawMode === mode
                      ? "border-amber-300 bg-amber-400 text-slate-950"
                      : "border-slate-700 bg-slate-900 text-slate-200"
                  }`}
                >
                  {mode === "solid"
                    ? t("adminDpPlatSolid")
                    : mode === "oneway"
                      ? t("adminDpPlatOneWay")
                      : t("adminDpPlatBounce")}
                </button>
              ))}
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onMouseDown={onCanvasMouseDown}
            onMouseMove={onCanvasMouseMove}
            onMouseUp={onCanvasMouseUp}
            onMouseLeave={onCanvasMouseUp}
            className="ra-pixel-canvas w-full cursor-crosshair rounded-xl border-2 border-amber-400/70 bg-slate-950 shadow-xl"
          />

          {/* Selected Platform Inspector */}
          {selPlat && (
            <div className="rounded-xl border border-amber-400/50 bg-slate-950/90 p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-black uppercase text-amber-300">
                  <Layers className="h-4 w-4" />
                  {t("adminDpPlatSelected", { n: selectedPlatIdx + 1, total: draft.platforms.length })}
                </span>
                <button
                  type="button"
                  disabled={draft.platforms.length <= 1}
                  onClick={deleteSelectedPlat}
                  className="inline-flex items-center gap-1 rounded border border-rose-500/60 bg-rose-950/60 px-2.5 py-1 text-[10px] font-black uppercase text-rose-200 hover:bg-rose-900 disabled:opacity-35"
                >
                  <Trash2 className="h-3 w-3" /> {t("adminDpPlatRemove")}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(["x", "y", "w", "h"] as const).map((field) => (
                  <label key={field} className="block">
                    <span className="text-[10px] font-black uppercase text-sky-300">
                      {field.toUpperCase()}
                    </span>
                    <input
                      type="number"
                      step={10}
                      value={selPlat[field]}
                      onChange={(e) =>
                        updateSelectedPlat({ [field]: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="mt-0.5 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-bold text-white"
                    />
                  </label>
                ))}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(selPlat.isOneWay)}
                    onChange={(e) => updateSelectedPlat({ isOneWay: e.target.checked || undefined })}
                  />
                  <span>{t("adminDpPlatOneWay")}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-cyan-300">
                  <input
                    type="checkbox"
                    checked={Boolean(selPlat.isBounce)}
                    onChange={(e) => updateSelectedPlat({ isBounce: e.target.checked || undefined })}
                  />
                  <span>{t("adminDpPlatBounce")}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-orange-300">
                  <input
                    type="checkbox"
                    checked={Boolean(selPlat.isDestructible)}
                    onChange={(e) =>
                      updateSelectedPlat({ isDestructible: e.target.checked || undefined })
                    }
                  />
                  <span>{t("v10PlatDestructible")}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-purple-300">
                  <input
                    type="checkbox"
                    checked={Boolean(selPlat.isMoving)}
                    onChange={(e) =>
                      updateSelectedPlat({
                        isMoving: e.target.checked || undefined,
                        moveAxis: "x",
                        moveRange: 140,
                        moveSpeed: 0.8,
                      })
                    }
                  />
                  <span>{t("v10PlatMoving")}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-fuchsia-300">
                  <input
                    type="checkbox"
                    checked={Boolean(selPlat.isPortal)}
                    onChange={(e) =>
                      updateSelectedPlat({ isPortal: e.target.checked || undefined, portalGroup: 1 })
                    }
                  />
                  <span>{t("v10PlatPortal")}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-sky-300">
                  <input
                    type="checkbox"
                    checked={Boolean(selPlat.isWindZone)}
                    onChange={(e) =>
                      updateSelectedPlat({ isWindZone: e.target.checked || undefined })
                    }
                  />
                  <span>{t("v10PlatWind")}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-emerald-300">
                  <input
                    type="checkbox"
                    checked={Boolean(selPlat.isStealthBrush)}
                    onChange={(e) =>
                      updateSelectedPlat({ isStealthBrush: e.target.checked || undefined })
                    }
                  />
                  <span>{t("v10PlatStealth")}</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-rose-300">
                  <input
                    type="checkbox"
                    checked={Boolean(selPlat.isTrap)}
                    onChange={(e) => updateSelectedPlat({ isTrap: e.target.checked || undefined })}
                  />
                  <span>{t("v10PlatTrap")}</span>
                </label>
                <select
                  value={selPlat.hasCrystals ?? ""}
                  onChange={(e) =>
                    updateSelectedPlat({
                      hasCrystals: (e.target.value || undefined) as PlatformRect["hasCrystals"],
                    })
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-bold text-white"
                >
                  <option value="">{t("adminDpCrystalNone")}</option>
                  <option value="blue">{t("adminDpCrystalBlue")}</option>
                  <option value="red">{t("adminDpCrystalRed")}</option>
                  <option value="purple">{t("adminDpCrystalPurple")}</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Right: Map Properties Panel */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/90 p-4 text-xs">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10px] font-black uppercase text-amber-300">
                {t("adminDpMapIdLabel")}
              </span>
              <input
                type="text"
                value={draft.id}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    id: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "_"),
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-amber-200"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-sky-300">
                {t("adminDpMapNameLabel")}
              </span>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-[10px] font-black uppercase text-sky-300">
              {t("adminDpDescLabel")}
            </span>
            <input
              type="text"
              value={draft.subtitle}
              onChange={(e) => setDraft((d) => ({ ...d, subtitle: e.target.value }))}
              className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
            />
          </label>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-black uppercase text-amber-300">
              {t("adminDpSizePresets")}
            </span>
            {[
              { w: 3200, h: 1200 },
              { w: 5600, h: 2000 },
              { w: 6400, h: 2200 },
            ].map((sz) => (
              <button
                key={`${sz.w}x${sz.h}`}
                type="button"
                onClick={() => setDraft((d) => ({ ...d, width: sz.w, height: sz.h }))}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:border-amber-400"
              >
                {`${sz.w}×${sz.h}`}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[10px] font-black uppercase text-sky-300">
                {t("adminDpMapWidth")}
              </span>
              <input
                type="number"
                min={1280}
                max={6800}
                step={40}
                value={draft.width}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    width: Math.max(1280, Math.min(6800, Number(e.target.value) || 5400)),
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-sky-300">
                {t("adminDpMapHeight")}
              </span>
              <input
                type="number"
                min={720}
                max={2600}
                step={20}
                value={draft.height}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    height: Math.max(720, Math.min(2600, Number(e.target.value) || 2000)),
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-[10px] font-black uppercase text-amber-300">
              {t("adminDpMapBgLabel")}
            </span>
            <select
              value={draft.bgAssetUrl}
              onChange={(e) => setDraft((d) => ({ ...d, bgAssetUrl: e.target.value }))}
              className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white"
            >
              {MAP_BACKGROUND_GALLERY.map((bg) => (
                <option key={bg.url} value={bg.url}>
                  {bg.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[10px] font-black uppercase text-sky-300">
              {t("adminDpMapTileLabel")}
            </span>
            <select
              value={draft.tileAssetUrl ?? ""}
              onChange={(e) =>
                setDraft((d) => ({ ...d, tileAssetUrl: e.target.value || undefined }))
              }
              className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white"
            >
              {MAP_TILE_GALLERY.map((tl) => (
                <option key={tl.url || "none"} value={tl.url}>
                  {tl.label}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[10px] font-black uppercase text-rose-300">
                {t("adminDpMapHazardLabel")}
              </span>
              <select
                value={draft.hazardType ?? ""}
                onChange={(e) => {
                  const v = e.target.value as "" | "lava" | "void";
                  setDraft((d) => ({
                    ...d,
                    hazardType: v || undefined,
                    hazardY: v ? d.hazardY ?? d.height - 75 : undefined,
                  }));
                }}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs font-bold text-white"
              >
                <option value="">{t("adminDpHazardNone")}</option>
                <option value="lava">{t("adminDpHazardLava")}</option>
                <option value="void">{t("adminDpHazardVoid")}</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[10px] font-black uppercase text-purple-300">
                {t("adminDpMapBgmLabel")}
              </span>
              <select
                value={draft.bgmKey}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    bgmKey: e.target.value as ArenaMapDef["bgmKey"],
                  }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs font-bold text-white"
              >
                <option value="battle_1">{t("adminDpBgm1")}</option>
                <option value="battle_2">{t("adminDpBgm2")}</option>
                <option value="battle_3">{t("adminDpBgm3")}</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[10px] font-black uppercase text-sky-300">
                {t("v10MapWeatherLabel")}
              </span>
              <select
                value={draft.weather ?? "clear"}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, weather: e.target.value as WeatherType }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs font-bold text-white"
              >
                {WEATHER_OPTIONS.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-black uppercase text-amber-300">
                {t("v10MapGravityLabel")}
              </span>
              <input
                type="number"
                min={0.4}
                max={2.0}
                step={0.1}
                value={draft.gravityScale ?? 1.0}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, gravityScale: Number(e.target.value) || 1.0 }))
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs font-bold text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <label className="flex flex-col items-center gap-1 rounded border border-slate-800 bg-slate-900 p-1.5">
              <span className="text-[9px] font-bold uppercase text-slate-300">
                {t("adminDpMapColorMain")}
              </span>
              <input
                type="color"
                value={draft.platformMain}
                onChange={(e) => setDraft((d) => ({ ...d, platformMain: e.target.value }))}
                className="h-6 w-10 cursor-pointer rounded bg-transparent"
              />
            </label>
            <label className="flex flex-col items-center gap-1 rounded border border-slate-800 bg-slate-900 p-1.5">
              <span className="text-[9px] font-bold uppercase text-slate-300">
                {t("adminDpMapColorEdge")}
              </span>
              <input
                type="color"
                value={draft.platformEdge}
                onChange={(e) => setDraft((d) => ({ ...d, platformEdge: e.target.value }))}
                className="h-6 w-10 cursor-pointer rounded bg-transparent"
              />
            </label>
            <label className="flex flex-col items-center gap-1 rounded border border-slate-800 bg-slate-900 p-1.5">
              <span className="text-[9px] font-bold uppercase text-slate-300">
                {t("adminDpMapColorAccent")}
              </span>
              <input
                type="color"
                value={draft.accentColor}
                onChange={(e) => setDraft((d) => ({ ...d, accentColor: e.target.value }))}
                className="h-6 w-10 cursor-pointer rounded bg-transparent"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
