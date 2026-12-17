"use client";
// SPDX-License-Identifier: Apache-2.0
import { useTranslations } from "next-intl";
import { Copy, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import {
  COSMOLOGY_3D_SHAPE_TEMPLATES,
  type Location3dGeometryMode,
  type Location3dShape,
  type Location3dShapeType,
} from "@/lib/location-cosmology";

const SHAPE_PALETTE: ReadonlyArray<{
  type: Location3dShapeType;
  label: string;
  defaults: Partial<Location3dShape>;
}> = [
  {
    type: "sphere",
    label: "Sphère",
    defaults: { label: "Sphère", radius: 60, color: "#38bdf8", fillOpacity: 0.2 },
  },
  {
    type: "plane",
    label: "Plan",
    defaults: {
      label: "Plan 3D",
      width: 170,
      depth: 170,
      gridLines: 6,
      color: "#10b981",
      fillOpacity: 0.18,
    },
  },
  {
    type: "cube",
    label: "Cube",
    defaults: { label: "Dimension", width: 75, color: "#818cf8", fillOpacity: 0.18 },
  },
  {
    type: "ring",
    label: "Anneau",
    defaults: { label: "Orbite", radius: 120, tiltX: 0.25, color: "#f59e0b" },
  },
  {
    type: "pyramid",
    label: "Pyramide",
    defaults: { label: "Sanctuaire", radius: 50, height: 75, color: "#c084fc", fillOpacity: 0.24 },
  },
  {
    type: "beam",
    label: "Faisceau",
    defaults: { label: "Liaison", x2: 0, y2: 110, z2: 0, dashed: true, color: "#fb923c" },
  },
  {
    type: "beacon",
    label: "Balise DB",
    defaults: { label: "Repère", color: "#fb923c" },
  },
];

const QUICK_COLORS = [
  "#fb923c", // Dragon Ball Orange
  "#facc15", // Super Saiyan Gold
  "#38bdf8", // Capsule Cyan
  "#10b981", // Namek Emerald
  "#818cf8", // Afterlife Indigo
  "#c084fc", // Zeno Purple
  "#fb7185", // Makai Rose
  "#e2e8f0", // Astral White
];

const MODE_OPTIONS: ReadonlyArray<{
  id: Location3dGeometryMode;
  labelKey: string;
  hintKey: string;
}> = [
  { id: "preset", labelKey: "modes.preset.label", hintKey: "modes.preset.hint" },
  { id: "overlay", labelKey: "modes.overlay.label", hintKey: "modes.overlay.hint" },
  { id: "custom", labelKey: "modes.custom.label", hintKey: "modes.custom.hint" },
];

export function Cosmology3dShapesEditor({
  geometryMode,
  shapes,
  selectedShapeId,
  onSelectShape,
  onChangeMode,
  onChangeShapes,
}: {
  geometryMode: Location3dGeometryMode;
  shapes: readonly Location3dShape[];
  selectedShapeId: string | null;
  onSelectShape: (id: string | null) => void;
  onChangeMode: (mode: Location3dGeometryMode) => void;
  onChangeShapes: (next: Location3dShape[]) => void;
}) {
  const tUi = useTranslations("uiInline");
  const t = useTranslations("wikiAdminUi.cosmology3d");
  const modeLabelMap: Record<Location3dGeometryMode, { label: string; hint: string }> = {
    preset: { label: t("modePresetLabel"), hint: t("modePresetHint") },
    overlay: { label: t("modeOverlayLabel"), hint: t("modeOverlayHint") },
    custom: { label: t("modeCustomLabel"), hint: t("modeCustomHint") },
  };
  const selected = shapes.find((s) => s.id === selectedShapeId) ?? shapes[0] ?? null;

  const patchShape = (id: string, patch: Partial<Location3dShape>) => {
    onChangeShapes(shapes.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addPrimitive = (item: (typeof SHAPE_PALETTE)[number]) => {
    const id = `shape-${item.type}-${Date.now()}`;
    const next: Location3dShape = {
      id,
      type: item.type,
      x: 0,
      y: 0,
      z: 0,
      color: "#38bdf8",
      visible: true,
      ...item.defaults,
    };
    if (geometryMode === "preset") {
      onChangeMode("overlay");
    }
    onChangeShapes([...shapes, next]);
    onSelectShape(id);
  };

  const loadTemplate = (templateId: string) => {
    const tpl = COSMOLOGY_3D_SHAPE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const cloned = tpl.shapes.map((s, idx) => ({
      ...s,
      id: `${tpl.id}-${idx}-${Date.now()}`,
    }));
    onChangeMode("custom");
    onChangeShapes(cloned);
    onSelectShape(cloned[0]?.id ?? null);
  };

  const duplicateShape = (shape: Location3dShape) => {
    const id = `shape-copy-${Date.now()}`;
    const copy: Location3dShape = {
      ...shape,
      id,
      label: shape.label ? `${shape.label} (copie)` : undefined,
      y: Math.max(-200, Math.min(200, shape.y + 35)),
    };
    onChangeShapes([...shapes, copy]);
    onSelectShape(id);
  };

  const deleteShape = (id: string) => {
    const next = shapes.filter((s) => s.id !== id);
    onChangeShapes(next);
    if (selectedShapeId === id) {
      onSelectShape(next[0]?.id ?? null);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Mode de géométrie */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-dbz-blue-light">
          {t("modeSectionTitle")}
        </p>
        <div className="grid grid-cols-3 gap-1.5">
          {MODE_OPTIONS.map((opt) => {
            const active = geometryMode === opt.id;
            const meta = modeLabelMap[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeMode(opt.id)}
                className={`rounded-xl border p-2 text-left transition-all ${
                  active
                    ? "border-dbz-orange bg-dbz-orange/20 text-white"
                    : "border-white/10 bg-black/40 text-white/70 hover:border-white/30 hover:text-white"
                }`}
              >
                <span className="block text-[11px] font-bold">{meta.label}</span>
                <span className="block text-[10px] text-white/50">{meta.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Templates modifiables pièce par pièce */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-dbz-blue-light">
          {t("importTemplateTitle")}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {COSMOLOGY_3D_SHAPE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              title={tpl.description}
              onClick={() => loadTemplate(tpl.id)}
              className="rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-white/85 transition-colors hover:border-dbz-orange hover:bg-dbz-orange/15 hover:text-dbz-orange"
            >
              {tpl.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Ajouter une forme géométrique */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-dbz-blue-light">
          {t("addShapeTitle")}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {SHAPE_PALETTE.map((item) => (
            <button
              key={item.type}
              type="button"
              onClick={() => addPrimitive(item)}
              className="inline-flex items-center gap-1 rounded-lg border border-dbz-orange/40 bg-dbz-orange/10 px-2.5 py-1 text-[11px] font-bold text-dbz-orange transition-colors hover:bg-dbz-orange hover:text-black"
            >
              <Plus className="h-3 w-3" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 4. Liste des formes présentes */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-dbz-blue-light">
          {t("shapesListTitle", { count: shapes.length })}
        </p>
        {shapes.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/15 bg-black/30 p-4 text-center text-xs text-white/55">
            {t("shapesEmpty")}
          </p>
        ) : (
          <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-black/35 p-2">
            {shapes.map((s) => {
              const isSelected = selected?.id === s.id;
              return (
                <div
                  key={s.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                    isSelected
                      ? "border-dbz-orange bg-dbz-orange/15 text-white"
                      : "border-transparent bg-white/[0.02] text-white/75 hover:bg-white/[0.06]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectShape(s.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/30"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="truncate font-semibold">
                      {s.label?.trim() || s.type.toUpperCase()}
                    </span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-white/60">
                      {s.type}
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      title={s.visible === false ? t("showShapeTitle") : t("hideShapeTitle")}
                      onClick={() => patchShape(s.id, { visible: s.visible === false })}
                      className="rounded p-1 text-white/60 hover:bg-white/10 hover:text-white"
                    >
                      {s.visible === false ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title={t("duplicateTitle")}
                      onClick={() => duplicateShape(s)}
                      className="rounded p-1 text-white/60 hover:bg-white/10 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title={t("deleteShapeTitle")}
                      onClick={() => deleteShape(s.id)}
                      className="rounded p-1 text-white/60 hover:bg-dbz-red/20 hover:text-dbz-red"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Inspecteur de la forme sélectionnée */}
      {selected && (
        <div className="space-y-3 rounded-xl border border-dbz-orange/35 bg-black/45 p-3.5">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-dbz-orange">
              {t("inspectorTitle", { label: selected.label || selected.type })}
            </span>
            <select
              aria-label={tUi("a11y_select_field")}
              value={selected.type}
              onChange={(e) =>
                patchShape(selected.id, { type: e.target.value as Location3dShapeType })
              }
              className="rounded border border-white/15 bg-black/70 px-2 py-0.5 text-[11px] text-white"
            >
              {SHAPE_PALETTE.map((p) => (
                <option key={p.type} value={p.type}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-white/60">
                {t("shapeLabel")}
              </label>
              <input
                aria-label={t("shapeLabelPlaceholder")}
                type="text"
                value={selected.label ?? ""}
                placeholder={t("shapeLabelPlaceholder")}
                onChange={(e) => patchShape(selected.id, { label: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase text-white/60">
                {t("colorLabel")}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  aria-label={tUi("a11y_input_field")}
                  type="color"
                  value={selected.color}
                  onChange={(e) => patchShape(selected.id, { color: e.target.value })}
                  className="h-7 w-9 cursor-pointer rounded bg-transparent"
                />
                <div className="flex flex-wrap gap-1">
                  {QUICK_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => patchShape(selected.id, { color: hex })}
                      className={`h-5 w-5 rounded-full border ${
                        selected.color === hex ? "border-white scale-110" : "border-white/25"
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={t("colorHexAria", { hex })}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Position X / Y / Z */}
          <div className="grid grid-cols-3 gap-2">
            {(["x", "y", "z"] as const).map((axis) => (
              <label key={axis} className="block text-[11px] text-white/75">
                {t("posAxis", { axis: axis.toUpperCase() })}{" "}
                <span className="font-mono">{selected[axis]}</span>
                <input
                  type="range"
                  min={-220}
                  max={220}
                  step={5}
                  value={selected[axis]}
                  onChange={(e) => patchShape(selected.id, { [axis]: Number(e.target.value) })}
                  className="mt-1 w-full accent-dbz-orange"
                />
              </label>
            ))}
          </div>

          {/* Dimensions selon le type de forme */}
          {(selected.type === "sphere" ||
            selected.type === "ring" ||
            selected.type === "pyramid") && (
            <label className="block text-[11px] text-white/75">
              {t("radiusAxis")} <span className="font-mono">{selected.radius ?? 60}</span>
              <input
                type="range"
                min={10}
                max={210}
                step={5}
                value={selected.radius ?? 60}
                onChange={(e) => patchShape(selected.id, { radius: Number(e.target.value) })}
                className="mt-1 w-full accent-dbz-orange"
              />
            </label>
          )}

          {selected.type === "pyramid" && (
            <label className="block text-[11px] text-white/75">
              {t("heightAxis")} <span className="font-mono">{selected.height ?? 75}</span>
              <input
                type="range"
                min={20}
                max={220}
                step={5}
                value={selected.height ?? 75}
                onChange={(e) => patchShape(selected.id, { height: Number(e.target.value) })}
                className="mt-1 w-full accent-dbz-orange"
              />
            </label>
          )}

          {selected.type === "ring" && (
            <label className="block text-[11px] text-white/75">
              {t("tiltAxis")}{" "}
              <span className="font-mono">{(selected.tiltX ?? 0.2).toFixed(2)}</span>
              <input
                type="range"
                min={-1.57}
                max={1.57}
                step={0.05}
                value={selected.tiltX ?? 0.2}
                onChange={(e) => patchShape(selected.id, { tiltX: Number(e.target.value) })}
                className="mt-1 w-full accent-dbz-orange"
              />
            </label>
          )}

          {(selected.type === "plane" || selected.type === "cube") && (
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-[11px] text-white/75">
                {t("widthAxis")} <span className="font-mono">{selected.width ?? 150}</span>
                <input
                  type="range"
                  min={20}
                  max={320}
                  step={5}
                  value={selected.width ?? 150}
                  onChange={(e) => patchShape(selected.id, { width: Number(e.target.value) })}
                  className="mt-1 w-full accent-dbz-orange"
                />
              </label>
              {selected.type === "plane" && (
                <label className="block text-[11px] text-white/75">
                  {t("depthAxis")} <span className="font-mono">{selected.depth ?? 150}</span>
                  <input
                    type="range"
                    min={20}
                    max={320}
                    step={5}
                    value={selected.depth ?? 150}
                    onChange={(e) => patchShape(selected.id, { depth: Number(e.target.value) })}
                    className="mt-1 w-full accent-dbz-orange"
                  />
                </label>
              )}
            </div>
          )}

          {selected.type === "plane" && (
            <label className="block text-[11px] text-white/75">
              {t("gridLinesAxis")} <span className="font-mono">{selected.gridLines ?? 6}</span>
              <input
                type="range"
                min={0}
                max={12}
                step={1}
                value={selected.gridLines ?? 6}
                onChange={(e) => patchShape(selected.id, { gridLines: Number(e.target.value) })}
                className="mt-1 w-full accent-dbz-orange"
              />
            </label>
          )}

          {selected.type === "beam" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {(["x2", "y2", "z2"] as const).map((axis) => (
                  <label key={axis} className="block text-[11px] text-white/75">
                    {t("endAxis", { axis: axis.toUpperCase() })}{" "}
                    <span className="font-mono">{selected[axis] ?? 0}</span>
                    <input
                      type="range"
                      min={-220}
                      max={220}
                      step={5}
                      value={selected[axis] ?? 0}
                      onChange={(e) => patchShape(selected.id, { [axis]: Number(e.target.value) })}
                      className="mt-1 w-full accent-dbz-orange"
                    />
                  </label>
                ))}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-white/80">
                <input
                  type="checkbox"
                  checked={Boolean(selected.dashed)}
                  onChange={(e) => patchShape(selected.id, { dashed: e.target.checked })}
                  className="h-4 w-4 accent-dbz-orange"
                />
                <span>{t("dashedLine")}</span>
              </label>
            </>
          )}

          {selected.type !== "beam" && selected.type !== "beacon" && selected.type !== "ring" && (
            <label className="block text-[11px] text-white/75">
              {t("fillOpacity")}{" "}
              <span className="font-mono">{Math.round((selected.fillOpacity ?? 0.2) * 100)}%</span>
              <input
                type="range"
                min={0.02}
                max={0.65}
                step={0.02}
                value={selected.fillOpacity ?? 0.2}
                onChange={(e) => patchShape(selected.id, { fillOpacity: Number(e.target.value) })}
                className="mt-1 w-full accent-dbz-orange"
              />
            </label>
          )}
        </div>
      )}
    </div>
  );
}
