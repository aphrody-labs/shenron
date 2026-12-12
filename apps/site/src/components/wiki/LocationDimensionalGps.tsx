"use client";
// SPDX-License-Identifier: Apache-2.0

/**
 * LocationDimensionalGps — Hologramme 3D isométrique interactif (style Capsule Corp / Dragon Ball).
 *
 * Chaque fiche lieu affiche une véritable vue 3D interactive :
 *  - Rotation 3D libre au glisser-déposer + zoom/dézoom + auto-rotation
 *  - Boutons « Scales & Lectures » transformant radicalement la géométrie 3D
 *    (Sobre ∞ vs Daizenshuu 5-D/6-D vs Hiérarchie Infinie D₃→D∞ de Takao Koyama)
 *  - Diaporama par zones, comparaison directe aux humains en 3D et légende dédiée
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Gauge,
  Layers,
  MapPin,
  Move,
  Radar,
  RotateCw,
  Sparkles,
  User,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  applyLocation3dOverride,
  buildLocationScaleBlueprint,
  resolveLocationStratum,
  type Location3dOverride,
  type LocationScaleMode,
  type ScaleFocusZone,
} from "@/lib/location-cosmology";
import { Hologram3dCanvas, type HologramCameraState } from "@/components/wiki/Hologram3dCanvas";
import {
  AdminEditModeOnly,
  OPEN_3D_EDITOR_EVENT,
  useAdminEditMode,
} from "@/components/wiki/AdminInlineEditButton";
import { Cosmology3dEditDrawer } from "@/components/wiki/Cosmology3dEditDrawer";

export interface GpsLocationPeer {
  slug: string;
  name: string;
  realm_type: string;
  planet: string | null;
}

const DEFAULT_CAMERA: HologramCameraState = {
  yaw: 0.42,
  pitch: 0.36,
  zoom: 1,
  autoRotate: true,
};

export function LocationDimensionalGps({
  current,
  allLocations,
  locationId,
  initialOverride = null,
}: {
  current: GpsLocationPeer;
  allLocations: readonly GpsLocationPeer[];
  locationId?: number;
  initialOverride?: Location3dOverride | null;
}) {
  const t = useTranslations("wiki.locationDetail.gps");
  const tCommon = useTranslations("common");
  const baseBlueprint = useMemo(() => buildLocationScaleBlueprint(current, t), [current, t]);
  const [savedOverride, setSavedOverride] = useState<Location3dOverride | null>(initialOverride);
  const [liveOverride, setLiveOverride] = useState<Location3dOverride | null>(initialOverride);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const adminEditMode = useAdminEditMode();

  useEffect(() => {
    if (locationId == null) return;
    const onOpen = () => {
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setDrawerOpen(true);
    };
    window.addEventListener(OPEN_3D_EDITOR_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_3D_EDITOR_EVENT, onOpen);
  }, [locationId]);

  const blueprint = useMemo(
    () => applyLocation3dOverride(baseBlueprint, liveOverride),
    [baseBlueprint, liveOverride],
  );
  const effectiveDefaultCamera = useMemo<HologramCameraState>(
    () => ({
      yaw: liveOverride?.camera?.yaw ?? DEFAULT_CAMERA.yaw,
      pitch: liveOverride?.camera?.pitch ?? DEFAULT_CAMERA.pitch,
      zoom: liveOverride?.camera?.zoom ?? DEFAULT_CAMERA.zoom,
      autoRotate: liveOverride?.camera?.autoRotate ?? DEFAULT_CAMERA.autoRotate,
      rotationSpeed: liveOverride?.camera?.rotationSpeed,
    }),
    [liveOverride?.camera],
  );

  const [stepIndex, setStepIndex] = useState<number>(0);
  const [scaleModeId, setScaleModeId] = useState<string>(blueprint.scaleModes[0]?.id ?? "");
  const [camera, setCamera] = useState<HologramCameraState>(effectiveDefaultCamera);

  useEffect(() => {
    setStepIndex(0);
    setScaleModeId(blueprint.scaleModes[0]?.id ?? "");
  }, [blueprint.sceneKind, blueprint.scaleModes.length]);

  useEffect(() => {
    setCamera(effectiveDefaultCamera);
  }, [effectiveDefaultCamera]);

  const activeZone: ScaleFocusZone = blueprint.focusZones[stepIndex] ?? blueprint.focusZones[0]!;
  const activeScaleMode: LocationScaleMode =
    blueprint.scaleModes.find((m) => m.id === scaleModeId) ?? blueprint.scaleModes[0]!;

  const sameStratumPeers = useMemo(
    () =>
      allLocations
        .filter(
          (loc) =>
            loc.slug !== current.slug &&
            resolveLocationStratum(loc).level === blueprint.stratum.level,
        )
        .slice(0, 6),
    [allLocations, blueprint.stratum.level, current.slug],
  );

  const patchCamera = (next: Partial<HologramCameraState>) =>
    setCamera((prev) => ({ ...prev, ...next }));

  const selectStep = (nextIdx: number) => {
    const bounded = Math.max(0, Math.min(blueprint.focusZones.length - 1, nextIdx));
    setStepIndex(bounded);
    // Légère orientation de caméra 3D pour souligner l'étape choisie
    patchCamera({
      yaw: 0.35 + bounded * 0.25,
      pitch: 0.32 + (bounded % 2) * 0.14,
      autoRotate: false,
    });
  };

  return (
    <section
      ref={sectionRef}
      id="modele-cosmologique-3d"
      aria-label={t("sectionLabel")}
      className={`relative mt-8 overflow-hidden rounded-2xl border bg-gradient-to-b from-[#0b0f18] via-[#060911] to-black p-4 shadow-2xl shadow-black/75 sm:p-6 ${
        adminEditMode && locationId != null
          ? "border-dbz-orange ring-2 ring-dbz-orange/35"
          : "border-dbz-orange/45"
      }`}
    >
      {locationId != null && (
        <AdminEditModeOnly>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dbz-orange/50 bg-dbz-orange/15 px-3.5 py-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-dbz-orange">
              Modèle graphique 3D éditable · Scène, caméra, échelles &amp; zones
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-dbz-orange px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-black shadow hover:brightness-110"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ouvrir le Studio 3D</span>
            </button>
          </div>
        </AdminEditModeOnly>
      )}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-dbz-orange to-transparent"
      />

      {/* En-tête Hologramme 3D Capsule Corp */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-dbz-orange/50 bg-dbz-orange/15 px-2.5 py-0.5 font-scouter text-[10px] font-bold uppercase tracking-widest text-dbz-orange">
              <Radar className="h-3 w-3" />
              {t("badge")}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${blueprint.stratum.badgeClass}`}
            >
              {blueprint.scaleBadge}
            </span>
          </div>
          <h3 className="font-display text-base font-bold text-white sm:text-lg">
            {blueprint.mapTitle}
          </h3>
        </div>

        {/* Contrôles caméra 3D */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => patchCamera({ autoRotate: !camera.autoRotate })}
            className={`inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
              camera.autoRotate
                ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                : "border-white/15 bg-white/[0.04] text-white/75 hover:text-white"
            }`}
          >
            <RotateCw className="h-3.5 w-3.5" />
            {t("rotate")}
          </button>
          <button
            type="button"
            onClick={() =>
              patchCamera({ zoom: Math.max(0.7, Number((camera.zoom - 0.2).toFixed(2))) })
            }
            disabled={camera.zoom <= 0.7}
            aria-label={t("zoomOutLabel")}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-orange/50 hover:text-white disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" />
            {t("zoomOut")}
          </button>
          <button
            type="button"
            onClick={() =>
              patchCamera({ zoom: Math.min(1.9, Number((camera.zoom + 0.2).toFixed(2))) })
            }
            disabled={camera.zoom >= 1.9}
            aria-label={t("zoomInLabel")}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-orange/50 hover:text-white disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" />
            {t("zoomIn")}
          </button>
          <button
            type="button"
            onClick={() => setCamera(effectiveDefaultCamera)}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-dbz-orange/55 bg-dbz-orange/15 px-2.5 py-1 text-xs font-bold text-dbz-orange transition-colors hover:bg-dbz-orange/25"
          >
            <Crosshair className="h-3.5 w-3.5" />
            {t("resetView")}
          </button>
          {locationId != null && (
            <AdminEditModeOnly>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-dbz-orange bg-dbz-orange px-3 py-1 text-xs font-bold uppercase tracking-wider text-black shadow-md transition-all hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Modifier le modèle 3D</span>
              </button>
            </AdminEditModeOnly>
          )}
        </div>
      </div>
      {drawerOpen && locationId != null && (
        <Cosmology3dEditDrawer
          locationId={locationId}
          locationName={current.name}
          baseBlueprint={baseBlueprint}
          currentOverride={savedOverride}
          currentCamera={camera}
          onLivePreview={(next) => setLiveOverride(next)}
          onSaved={(next) => {
            setSavedOverride(next);
            setLiveOverride(next);
          }}
          onClose={() => setDrawerOpen(false)}
        />
      )}

      {/* Corps : Hologramme 3D (gauche) + Diaporama (droite) */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col overflow-hidden rounded-xl border border-dbz-orange/30 bg-[#04070d] lg:col-span-7">
          {/* Boutons des différents scales directement sur la carte */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/85 px-3.5 py-2.5">
            <span className="inline-flex items-center gap-1.5 font-scouter text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <Gauge className="h-3.5 w-3.5 text-dbz-orange" />
              {t("scales")}
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("scaleSelection")}>
              {blueprint.scaleModes.map((mode) => {
                const isSelected = mode.id === activeScaleMode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setScaleModeId(mode.id)}
                    aria-pressed={isSelected}
                    style={
                      isSelected
                        ? {
                            borderColor: mode.colorHex,
                            backgroundColor: `${mode.colorHex}2e`,
                            color: "#ffffff",
                            boxShadow: `0 0 12px ${mode.colorHex}40`,
                          }
                        : undefined
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-all ${
                      isSelected
                        ? ""
                        : "border-white/15 bg-white/[0.04] text-white/75 hover:border-white/40 hover:text-white"
                    }`}
                  >
                    <span>{mode.label}</span>
                    <span className="ml-1.5 font-mono text-[9px] opacity-85">{mode.tierTag}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Viewport 3D */}
          <div className="relative">
            <div className="pointer-events-none absolute inset-x-3 top-2.5 z-10 flex items-center justify-between gap-2 text-[10px] font-mono">
              <span className="rounded border border-dbz-orange/45 bg-black/80 px-2 py-0.5 text-dbz-orange backdrop-blur">
                {blueprint.sectorCode} · {current.name.toUpperCase()}
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-emerald-400/35 bg-black/80 px-2 py-0.5 text-emerald-300 backdrop-blur">
                <Move className="h-3 w-3" />
                {t("dragHint", { zoom: Math.round(camera.zoom * 100) })}
              </span>
            </div>

            <Hologram3dCanvas
              blueprint={blueprint}
              activeScaleMode={activeScaleMode}
              currentName={current.name}
              currentSlug={current.slug}
              camera={camera}
              onCameraChange={patchCamera}
            />

            {/* Résumé immédiat du Scale sélectionné */}
            <div
              className="border-t border-white/10 bg-black/85 px-4 py-3 text-xs"
              style={{ borderTopColor: `${activeScaleMode.colorHex}55` }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="font-scouter text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: activeScaleMode.colorHex }}
                >
                  {activeScaleMode.label} · {activeScaleMode.tierTag}
                </span>
                <span className="font-mono text-[10px] text-white/60">
                  {activeScaleMode.visualCue}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-zinc-200">
                {activeScaleMode.summary}
              </p>
            </div>
          </div>
        </div>

        {/* Panneau Diaporama explicatif centré sur CE lieu */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-dbz-orange">
                <Layers className="h-3.5 w-3.5" />
                {t("step", { step: stepIndex + 1, total: blueprint.focusZones.length })}
              </span>
              <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-white/80">
                {blueprint.gravityLabel}
              </span>
            </div>

            <h4 className="font-display text-base font-bold text-white">{activeZone.title}</h4>

            <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                <User className="h-3.5 w-3.5" />
                {t("humanComparison")}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-zinc-100">
                {activeZone.humanComparison}
              </p>
            </div>

            <p className="text-xs leading-relaxed text-zinc-300">{activeZone.detail}</p>

            <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-[11px]">
              <div className="rounded-lg bg-black/45 px-2.5 py-1.5">
                <span className="block text-[9px] uppercase tracking-wider text-white/50">
                  {t("terrain")}
                </span>
                <span className="font-semibold text-zinc-100">{blueprint.terrainTag}</span>
              </div>
              <div className="rounded-lg bg-black/45 px-2.5 py-1.5">
                <span className="block text-[9px] uppercase tracking-wider text-white/50">
                  {t("access")}
                </span>
                <span className="font-semibold text-zinc-100">{blueprint.accessLabel}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => selectStep(stepIndex - 1)}
                disabled={stepIndex <= 0}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white/85 transition-colors hover:border-dbz-orange/50 disabled:opacity-35"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {tCommon("previous")}
              </button>
              <button
                type="button"
                onClick={() => selectStep(stepIndex + 1)}
                disabled={stepIndex >= blueprint.focusZones.length - 1}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-3 py-1.5 text-xs font-bold text-dbz-orange transition-colors hover:bg-dbz-orange/25 disabled:opacity-35"
              >
                {tCommon("next")}
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/50 p-3">
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-white/60">
              <span>{t("keyPoints", { name: current.name })}</span>
              <span>{blueprint.humanRatioLabel}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {blueprint.focusZones.map((zone, idx) => {
                const isSelected = idx === stepIndex;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => selectStep(idx)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      isSelected
                        ? "border-dbz-orange bg-dbz-orange/20 text-white"
                        : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/30 hover:text-white"
                    }`}
                  >
                    {zone.stepLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {sameStratumPeers.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/75">
                <MapPin className="h-3.5 w-3.5 text-dbz-orange" />
                {t("sameStratum", { stratum: t(`strata.${blueprint.stratum.labelKey}`) })}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sameStratumPeers.map((peer) => (
                  <Link
                    key={peer.slug}
                    href={`/wiki/locations/${peer.slug}`}
                    className="rounded-full border border-white/15 bg-black/60 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-dbz-orange/55 hover:text-dbz-orange"
                  >
                    {peer.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Légende sur mesure */}
      <div className="mt-5 rounded-xl border border-white/10 bg-black/55 p-3.5">
        <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/80">
          <Sparkles className="h-3.5 w-3.5 text-dbz-orange" />
          {t("legend")}
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {blueprint.legendItems.map((item) => (
            <div key={item.label} className="flex items-start gap-2.5 text-xs">
              <LegendSymbol shape={item.shape} color={item.color} />
              <div>
                <span className="font-semibold text-white">{item.label}</span>
                <p className="text-[11px] text-white/60">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function LegendSymbol({
  shape,
  color,
}: {
  shape: "beacon" | "human" | "circle" | "ring" | "hex" | "portal" | "barrier";
  color: string;
}) {
  if (shape === "beacon") {
    return (
      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-amber-300 bg-gradient-to-br from-yellow-300 to-orange-600 shadow shadow-orange-500/40" />
    );
  }
  if (shape === "human") {
    return (
      <span className="mt-0.5 inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-emerald-400 bg-emerald-400/25" />
    );
  }
  if (shape === "portal") {
    return (
      <span
        className="mt-0.5 inline-block h-3.5 w-3.5 shrink-0 rotate-45 rounded-xs border-2"
        style={{ borderColor: color, backgroundColor: `${color}30` }}
      />
    );
  }
  if (shape === "barrier") {
    return (
      <span
        className="mt-1.5 inline-block h-1 w-4 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
    );
  }
  if (shape === "hex") {
    return (
      <span
        className="mt-0.5 inline-block h-3.5 w-3.5 shrink-0 rounded-sm border-2"
        style={{ borderColor: color, backgroundColor: `${color}25` }}
      />
    );
  }
  return (
    <span
      className="mt-0.5 inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2"
      style={{ borderColor: color, backgroundColor: shape === "circle" ? `${color}30` : "none" }}
    />
  );
}
