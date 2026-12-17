"use client";
// SPDX-License-Identifier: Apache-2.0
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { CocheCercle, Croix, Enregistrer, Plus, Corbeille } from "@aphrody/shenron-ui/icones";
import { Box, Camera, Eye, Layers, Palette, RotateCw, Sliders, Sparkles } from "lucide-react";
import { apiAt, ApiError } from "@/lib/admin-api";
import {
  applyLocation3dOverride,
  COSMOLOGY_3D_SECTION_KEY,
  DIMENSIONAL_STRATA,
  LOCATION_SCENE_OPTIONS,
  type DimensionalStratumId,
  type Location3dOverride,
  type LocationScaleBlueprint,
  type LocationScaleMode,
  type LocationSceneKind,
} from "@/lib/location-cosmology";
import { Hologram3dCanvas, type HologramCameraState } from "@/components/wiki/Hologram3dCanvas";
import { Cosmology3dShapesEditor } from "@/components/wiki/Cosmology3dShapesEditor";

type EditorTab = "scene" | "shapes" | "visual" | "physics" | "scales" | "zones";

const VISUAL_STYLES: ReadonlyArray<{ value: LocationScaleMode["visualStyle"]; label: string }> = [
  { value: "local", label: "Local (Terrestre)" },
  { value: "planetary", label: "Planétaire" },
  { value: "pocket", label: "Dimension / Poche" },
  { value: "4d", label: "4-D / Autre Monde" },
  { value: "macrocosm", label: "Macrocosme (5-D/6-D)" },
  { value: "low-outer", label: "Multivers / Transcendant" },
];

const SCENE_CATEGORIES = [
  "Terrestre",
  "Monde des Vivants",
  "Dimensions",
  "Autre Monde",
  "Divin",
  "Multivers",
] as const;

const THEME_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  bgColor: string;
  accentColor: string;
  glowIntensity: number;
  particleCount: number;
}> = [
  {
    id: "capsule",
    label: "Capsule Corp",
    bgColor: "#071422",
    accentColor: "#38bdf8",
    glowIntensity: 0.3,
    particleCount: 28,
  },
  {
    id: "divine",
    label: "Divin Or",
    bgColor: "#1a1205",
    accentColor: "#f59e0b",
    glowIntensity: 0.45,
    particleCount: 38,
  },
  {
    id: "multiverse",
    label: "Multivers",
    bgColor: "#160829",
    accentColor: "#c084fc",
    glowIntensity: 0.5,
    particleCount: 48,
  },
  {
    id: "makai",
    label: "Makai Pourpre",
    bgColor: "#220714",
    accentColor: "#fb7185",
    glowIntensity: 0.42,
    particleCount: 36,
  },
  {
    id: "namek",
    label: "Namek Émeraude",
    bgColor: "#051b14",
    accentColor: "#10b981",
    glowIntensity: 0.36,
    particleCount: 32,
  },
];

const CAMERA_PRESETS: ReadonlyArray<{
  label: string;
  yaw: number;
  pitch: number;
  zoom: number;
}> = [
  { label: "Isométrique", yaw: 0.42, pitch: 0.36, zoom: 1.0 },
  { label: "Face", yaw: 0, pitch: 0.12, zoom: 1.1 },
  { label: "Dessus", yaw: 0.25, pitch: 0.95, zoom: 1.05 },
  { label: "Cinématique", yaw: -0.68, pitch: 0.28, zoom: 1.25 },
];

export function Cosmology3dEditDrawer({
  locationId,
  locationName,
  locationSlug,
  baseBlueprint,
  currentOverride,
  currentCamera,
  onSaved,
  onClose,
}: {
  locationId: number;
  locationName: string;
  locationSlug: string;
  baseBlueprint: LocationScaleBlueprint;
  currentOverride: Location3dOverride | null;
  currentCamera: HologramCameraState;
  onSaved: (next: Location3dOverride | null) => void;
  onClose: () => void;
}) {
  const tUi = useTranslations("uiInline");
  const router = useRouter();
  const client = useMemo(() => apiAt("/api/wiki-admin"), []);
  const [tab, setTab] = useState<EditorTab>(
    currentOverride?.geometryMode === "custom" || currentOverride?.geometryMode === "overlay"
      ? "shapes"
      : "scene",
  );
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(
    currentOverride?.customShapes?.[0]?.id ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const [draft, setDraft] = useState<Location3dOverride>(() => ({
    sceneKind: currentOverride?.sceneKind ?? baseBlueprint.sceneKind,
    stratumId: currentOverride?.stratumId ?? baseBlueprint.stratum.id,
    mapTitle: currentOverride?.mapTitle ?? baseBlueprint.mapTitle,
    scaleBadge: currentOverride?.scaleBadge ?? baseBlueprint.scaleBadge,
    gravityLabel: currentOverride?.gravityLabel ?? baseBlueprint.gravityLabel,
    accessLabel: currentOverride?.accessLabel ?? baseBlueprint.accessLabel,
    humanRatioLabel: currentOverride?.humanRatioLabel ?? baseBlueprint.humanRatioLabel,
    sectorCode: currentOverride?.sectorCode ?? baseBlueprint.sectorCode,
    terrainTag: currentOverride?.terrainTag ?? baseBlueprint.terrainTag,
    camera: {
      yaw: currentOverride?.camera?.yaw ?? currentCamera.yaw,
      pitch: currentOverride?.camera?.pitch ?? currentCamera.pitch,
      zoom: currentOverride?.camera?.zoom ?? currentCamera.zoom,
      autoRotate: currentOverride?.camera?.autoRotate ?? currentCamera.autoRotate,
      rotationSpeed:
        currentOverride?.camera?.rotationSpeed ?? currentCamera.rotationSpeed ?? 0.0032,
    },
    visual: {
      bgColor: currentOverride?.visual?.bgColor ?? "#071422",
      accentColor:
        currentOverride?.visual?.accentColor ?? baseBlueprint.scaleModes[0]?.colorHex ?? "#38bdf8",
      particleCount: currentOverride?.visual?.particleCount ?? 24,
      glowIntensity: currentOverride?.visual?.glowIntensity ?? 0.28,
      showLabels: currentOverride?.visual?.showLabels ?? true,
      showGrid: currentOverride?.visual?.showGrid ?? true,
      scaleMultiplier: currentOverride?.visual?.scaleMultiplier ?? 1,
    },
    geometryMode: currentOverride?.geometryMode ?? "preset",
    customShapes:
      currentOverride?.customShapes && currentOverride.customShapes.length > 0
        ? structuredClone(currentOverride.customShapes)
        : [],
    scaleModes:
      currentOverride?.scaleModes && currentOverride.scaleModes.length > 0
        ? structuredClone(currentOverride.scaleModes)
        : structuredClone([...baseBlueprint.scaleModes]),
    focusZones:
      currentOverride?.focusZones && currentOverride.focusZones.length > 0
        ? structuredClone(currentOverride.focusZones)
        : structuredClone([...baseBlueprint.focusZones]),
  }));

  // Caméra autonome du canvas d'aperçu du Studio 3D (fluide 60 FPS sans saut)
  const [previewCamera, setPreviewCamera] = useState<HologramCameraState>(() => ({
    yaw: draft.camera?.yaw ?? 0.42,
    pitch: draft.camera?.pitch ?? 0.36,
    zoom: draft.camera?.zoom ?? 1,
    autoRotate: draft.camera?.autoRotate ?? true,
    rotationSpeed: draft.camera?.rotationSpeed ?? 0.0032,
  }));
  const liveCameraRef = useRef({
    yaw: previewCamera.yaw,
    pitch: previewCamera.pitch,
    zoom: previewCamera.zoom,
  });

  const previewBlueprint = useMemo(
    () => applyLocation3dOverride(baseBlueprint, draft),
    [baseBlueprint, draft],
  );
  const [previewScaleId, setPreviewScaleId] = useState<string>(
    previewBlueprint.scaleModes[0]?.id ?? "",
  );
  const activePreviewScaleMode: LocationScaleMode =
    previewBlueprint.scaleModes.find((m) => m.id === previewScaleId) ??
    previewBlueprint.scaleModes[0]!;

  // Fermer avec Échap
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const updateDraft = (updater: (prev: Location3dOverride) => Location3dOverride) => {
    setDirty(true);
    setSavedBanner(null);
    setDraft(updater);
  };

  const patchCameraBoth = (patch: Partial<HologramCameraState>) => {
    setPreviewCamera((prev) => ({ ...prev, ...patch }));
    updateDraft((p) => ({
      ...p,
      camera: { ...p.camera, ...patch },
    }));
  };

  const captureLiveView = () => {
    const live = liveCameraRef.current;
    const yaw = Number((((live.yaw + Math.PI) % (Math.PI * 2)) - Math.PI).toFixed(2));
    const pitch = Number(Math.max(-1.15, Math.min(1.15, live.pitch)).toFixed(2));
    const zoom = Number(Math.max(0.55, Math.min(2.2, live.zoom)).toFixed(2));
    patchCameraBoth({ yaw, pitch, zoom });
    setSavedBanner(`Vue capturée (Yaw ${yaw} · Pitch ${pitch} · Zoom ${zoom}x)`);
  };

  const findExistingSectionId = async (): Promise<number | null> => {
    const res = await client.get<{ items: Array<{ id: number; key: string }> }>(
      `/db_wiki_sections?as=sectionsFor&entityType=location&entityId=${encodeURIComponent(String(locationId))}`,
    );
    const hit = (res.items ?? []).find((s) => s.key === COSMOLOGY_3D_SECTION_KEY);
    return hit ? hit.id : null;
  };

  const handleSave = async (closeAfter: boolean) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    setSavedBanner(null);
    try {
      const existingId = await findExistingSectionId();
      const payload = {
        entityType: "location",
        entityId: locationId,
        key: COSMOLOGY_3D_SECTION_KEY,
        label: "Configuration Modèle 3D",
        accent: "orange",
        body: JSON.stringify(draft),
        sortOrder: 9999,
        visible: false,
      };
      if (existingId != null) {
        await client.put(`/db_wiki_sections/${existingId}`, payload);
      } else {
        await client.post("/db_wiki_sections", payload);
      }
      setDirty(false);
      setSavedBanner("Modèle 3D enregistré en base !");
      onSaved(draft);
      router.refresh();
      if (closeAfter) {
        setTimeout(onClose, 250);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? `${err.status}: ${err.message}`
          : err instanceof Error
            ? err.message
            : "Enregistrement du modèle 3D impossible",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (resetting) return;
    setResetting(true);
    setError(null);
    try {
      const existingId = await findExistingSectionId();
      if (existingId != null) {
        await client.delete(`/db_wiki_sections/${existingId}`);
      }
      onSaved(null);
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Réinitialisation impossible");
    } finally {
      setResetting(false);
    }
  };

  const t = useTranslations("wikiAdminUi.cosmology3d");
  const tabs: ReadonlyArray<{ id: EditorTab; label: string; icon: React.ReactNode }> = [
    { id: "scene", label: t("tabScene"), icon: <Camera className="h-3.5 w-3.5" /> },
    {
      id: "shapes",
      label: t("tabShapes", { count: draft.customShapes?.length ?? 0 }),
      icon: <Box className="h-3.5 w-3.5" />,
    },
    { id: "visual", label: t("tabVisual"), icon: <Palette className="h-3.5 w-3.5" /> },
    { id: "physics", label: t("tabPhysics"), icon: <Sliders className="h-3.5 w-3.5" /> },
    {
      id: "scales",
      label: t("tabScales", { count: draft.scaleModes?.length ?? 0 }),
      icon: <Layers className="h-3.5 w-3.5" />,
    },
    {
      id: "zones",
      label: t("tabZones", { count: draft.focusZones?.length ?? 0 }),
      icon: <Eye className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 p-2 backdrop-blur-md sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t("dialogAria", { name: locationName })}
    >
      <div className="flex h-[94vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-dbz-orange/50 bg-[#0b0e14] shadow-[0_25px_80px_rgba(0,0,0,0.9)]">
        {/* En-tête Studio */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-black/70 px-5 py-3.5">
          <div className="min-w-0 flex items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-dbz-orange/50 bg-dbz-orange/15 text-dbz-orange">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-dbz-orange">
                  {t("eyebrow")}
                </p>
                {dirty && (
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                    {t("unsaved")}
                  </span>
                )}
              </div>
              <h2 className="truncate font-saiyan text-xl uppercase text-white">{locationName}</h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSave(false)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-3 py-1.5 text-xs font-bold text-dbz-orange transition-colors hover:bg-dbz-orange hover:text-black disabled:opacity-40"
            >
              <Enregistrer className="h-3.5 w-3.5" />
              {saving ? t("saving") : t("save")}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("closeAria")}
              className="rounded-lg border border-white/15 bg-white/[0.04] p-2 text-white/75 transition-colors hover:border-white/40 hover:text-white"
            >
              <Croix className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Corps Split-Screen : Aperçu 3D à gauche + Contrôles à droite */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          {/* COLONNE GAUCHE : APERÇU 3D INTERACTIF EN DIRECT */}
          <div className="flex flex-col border-b border-white/10 bg-[#05080f] lg:border-r lg:border-b-0">
            <div className="relative flex-1 min-h-[260px]">
              <Hologram3dCanvas
                blueprint={previewBlueprint}
                activeScaleMode={activePreviewScaleMode}
                currentName={locationName}
                currentSlug={locationSlug}
                camera={previewCamera}
                onCameraChange={(patch) => setPreviewCamera((prev) => ({ ...prev, ...patch }))}
                enableWheelZoom
                liveCameraRef={liveCameraRef}
                selectedShapeId={tab === "shapes" ? selectedShapeId : null}
                className="h-full min-h-[260px] w-full cursor-grab select-none touch-none active:cursor-grabbing"
              />

              {/* Badges en overlay sur le canvas */}
              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-dbz-orange/50 bg-black/75 px-2.5 py-0.5 font-mono text-[10px] font-bold text-dbz-orange backdrop-blur-sm">
                  {previewBlueprint.scaleBadge}
                </span>
                <span className="rounded-full border border-white/15 bg-black/75 px-2.5 py-0.5 font-mono text-[10px] text-white/75 backdrop-blur-sm">
                  {t("controlsHint")}
                </span>
              </div>

              <div className="absolute right-3 bottom-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => patchCameraBoth({ autoRotate: !previewCamera.autoRotate })}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold backdrop-blur-sm transition-colors ${
                    previewCamera.autoRotate
                      ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                      : "border-white/20 bg-black/75 text-white/80 hover:text-white"
                  }`}
                >
                  <RotateCw className="h-3 w-3" />
                  <span>{previewCamera.autoRotate ? t("orbitOn") : t("orbitOff")}</span>
                </button>
                <button
                  type="button"
                  onClick={captureLiveView}
                  className="inline-flex items-center gap-1 rounded-lg border border-dbz-orange bg-dbz-orange px-2.5 py-1 text-[11px] font-bold text-black shadow hover:brightness-110"
                >
                  <Camera className="h-3 w-3" />
                  <span>{t("captureView")}</span>
                </button>
              </div>
            </div>

            {/* Barre de vues rapides + sélecteur de mode d'échelle */}
            <div className="space-y-2.5 border-t border-white/10 bg-black/50 p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white/45">
                  {t("quickViews")}
                </span>
                {CAMERA_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      patchCameraBoth({
                        yaw: preset.yaw,
                        pitch: preset.pitch,
                        zoom: preset.zoom,
                        autoRotate: false,
                      })
                    }
                    className="rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-white/80 transition-colors hover:border-dbz-orange/60 hover:text-dbz-orange"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {previewBlueprint.scaleModes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white/45">
                    {t("displayedMode")}
                  </span>
                  {previewBlueprint.scaleModes.map((m) => {
                    const active = m.id === activePreviewScaleMode.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPreviewScaleId(m.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-all ${
                          active
                            ? "border-dbz-orange bg-dbz-orange/20 text-white"
                            : "border-white/12 bg-white/[0.03] text-white/65 hover:text-white"
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: m.colorHex }}
                        />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* COLONNE DROITE : CONTRÔLES D'ÉDITION */}
          <div className="flex min-h-0 flex-col bg-[#0d1118]">
            {/* Onglets */}
            <div className="flex shrink-0 flex-wrap gap-1.5 border-b border-white/10 bg-black/40 px-4 py-2.5">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                    tab === t.id
                      ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange"
                      : "border-white/10 bg-white/[0.03] text-white/70 hover:text-white"
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {/* Zone scrollable des réglages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-dbz-red/40 bg-dbz-red/10 px-3.5 py-2.5 text-xs font-medium text-dbz-red"
                >
                  {error}
                </p>
              )}
              {savedBanner && (
                <p className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-medium text-emerald-300">
                  <CocheCercle className="h-4 w-4 shrink-0" />
                  {savedBanner}
                </p>
              )}

              {/* ONGLET 1 : SCÈNE & CAMÉRA */}
              {tab === "scene" && (
                <div className="space-y-5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-dbz-blue-light">
                        {t("graphTitleLabel")}
                      </label>
                      <input
                        aria-label={tUi("a11y_input_field")}
                        type="text"
                        value={draft.mapTitle ?? ""}
                        onChange={(e) => updateDraft((p) => ({ ...p, mapTitle: e.target.value }))}
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-xs text-white focus:border-dbz-orange focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-dbz-blue-light">
                        {t("scaleBadgeLabel")}
                      </label>
                      <input
                        aria-label={tUi("a11y_input_field")}
                        type="text"
                        value={draft.scaleBadge ?? ""}
                        onChange={(e) => updateDraft((p) => ({ ...p, scaleBadge: e.target.value }))}
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-xs text-white focus:border-dbz-orange focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Sélecteur visuel de scène 3D groupé par catégorie */}
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-dbz-blue-light">
                      {t("geometryTitle")}
                    </p>
                    <div className="space-y-2.5 rounded-xl border border-white/10 bg-black/35 p-3">
                      {SCENE_CATEGORIES.map((cat) => {
                        const opts = LOCATION_SCENE_OPTIONS.filter((o) => o.category === cat);
                        return (
                          <div key={cat}>
                            <p className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white/45">
                              {cat}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {opts.map((opt) => {
                                const selected =
                                  (draft.sceneKind ?? baseBlueprint.sceneKind) === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() =>
                                      updateDraft((p) => ({
                                        ...p,
                                        sceneKind: opt.value as LocationSceneKind,
                                      }))
                                    }
                                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                                      selected
                                        ? "border-dbz-orange bg-dbz-orange text-black shadow"
                                        : "border-white/12 bg-white/[0.03] text-white/75 hover:border-dbz-orange/50 hover:text-white"
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Strate dimensionnelle */}
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-dbz-blue-light">
                      {t("stratumLabel")}
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {DIMENSIONAL_STRATA.map((s) => {
                        const selected = (draft.stratumId ?? baseBlueprint.stratum.id) === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                stratumId: s.id as DimensionalStratumId,
                              }))
                            }
                            className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-all ${
                              selected
                                ? "border-dbz-orange bg-dbz-orange/20 text-white"
                                : "border-white/10 bg-black/40 text-white/65 hover:border-white/30 hover:text-white"
                            }`}
                          >
                            <span className="block font-mono text-[10px] text-dbz-orange">
                              {t("levelPrefix", { level: s.level })}
                            </span>
                            <span className="truncate block">{s.id}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sliders Caméra 3D */}
                  <div className="rounded-xl border border-white/10 bg-black/35 p-3.5 space-y-3">
                    <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-dbz-orange">
                      {t("cameraSettings")}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-xs text-white/75">
                        {t("yawLabel", { value: (draft.camera?.yaw ?? 0.42).toFixed(2) })}
                        <input
                          type="range"
                          min={-3.14}
                          max={3.14}
                          step={0.05}
                          value={draft.camera?.yaw ?? 0.42}
                          onChange={(e) =>
                            patchCameraBoth({
                              yaw: Number(e.target.value),
                              autoRotate: false,
                            })
                          }
                          className="mt-1 w-full accent-dbz-orange"
                        />
                      </label>
                      <label className="block text-xs text-white/75">
                        {t("pitchLabel", { value: (draft.camera?.pitch ?? 0.36).toFixed(2) })}
                        <input
                          type="range"
                          min={-1.15}
                          max={1.15}
                          step={0.04}
                          value={draft.camera?.pitch ?? 0.36}
                          onChange={(e) => patchCameraBoth({ pitch: Number(e.target.value) })}
                          className="mt-1 w-full accent-dbz-orange"
                        />
                      </label>
                      <label className="block text-xs text-white/75">
                        {t("zoomLabel", { value: (draft.camera?.zoom ?? 1).toFixed(2) })}
                        <input
                          type="range"
                          min={0.55}
                          max={2.2}
                          step={0.05}
                          value={draft.camera?.zoom ?? 1}
                          onChange={(e) => patchCameraBoth({ zoom: Number(e.target.value) })}
                          className="mt-1 w-full accent-dbz-orange"
                        />
                      </label>
                      <label className="block text-xs text-white/75">
                        {t("orbitSpeedLabel", {
                          value: ((draft.camera?.rotationSpeed ?? 0.0032) * 1000).toFixed(1),
                        })}
                        <input
                          type="range"
                          min={0}
                          max={0.015}
                          step={0.0005}
                          value={draft.camera?.rotationSpeed ?? 0.0032}
                          onChange={(e) =>
                            patchCameraBoth({ rotationSpeed: Number(e.target.value) })
                          }
                          className="mt-1 w-full accent-dbz-orange"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* ONGLET 2 : FORMES GÉOMÉTRIQUES 3D */}
              {tab === "shapes" && (
                <Cosmology3dShapesEditor
                  geometryMode={draft.geometryMode ?? "preset"}
                  shapes={draft.customShapes ?? []}
                  selectedShapeId={selectedShapeId}
                  onSelectShape={setSelectedShapeId}
                  onChangeMode={(mode) => updateDraft((p) => ({ ...p, geometryMode: mode }))}
                  onChangeShapes={(next) => updateDraft((p) => ({ ...p, customShapes: next }))}
                />
              )}

              {/* ONGLET 3 : APPARENCE & EFFETS 3D */}
              {tab === "visual" && (
                <div className="space-y-5">
                  <div>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-dbz-blue-light">
                      {t("themesHeading")}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {THEME_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              visual: {
                                ...p.visual,
                                bgColor: preset.bgColor,
                                accentColor: preset.accentColor,
                                glowIntensity: preset.glowIntensity,
                                particleCount: preset.particleCount,
                              },
                            }))
                          }
                          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs font-semibold text-white/85 transition-all hover:border-dbz-orange hover:text-white"
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-white/30"
                            style={{ backgroundColor: preset.accentColor }}
                          />
                          <span>{preset.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-xs text-white/85">
                      <span>{t("bgColorLabel")}</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={draft.visual?.bgColor ?? "#071422"}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              visual: { ...p.visual, bgColor: e.target.value },
                            }))
                          }
                          className="h-7 w-10 cursor-pointer rounded bg-transparent"
                        />
                        <span className="font-mono text-[11px] text-white/60">
                          {draft.visual?.bgColor ?? "#071422"}
                        </span>
                      </div>
                    </label>
                    <label className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-xs text-white/85">
                      <span>{t("accentColorLabel")}</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={draft.visual?.accentColor ?? "#38bdf8"}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              visual: { ...p.visual, accentColor: e.target.value },
                            }))
                          }
                          className="h-7 w-10 cursor-pointer rounded bg-transparent"
                        />
                        <span className="font-mono text-[11px] text-white/60">
                          {draft.visual?.accentColor ?? "#38bdf8"}
                        </span>
                      </div>
                    </label>
                  </div>

                  <div className="space-y-3 rounded-xl border border-white/10 bg-black/35 p-4">
                    <label className="block text-xs text-white/80">
                      {t("scaleMultiplierLabel", {
                        pct: Math.round((draft.visual?.scaleMultiplier ?? 1) * 100),
                      })}
                      <input
                        type="range"
                        min={0.65}
                        max={1.5}
                        step={0.05}
                        value={draft.visual?.scaleMultiplier ?? 1}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            visual: { ...p.visual, scaleMultiplier: Number(e.target.value) },
                          }))
                        }
                        className="mt-1 w-full accent-dbz-orange"
                      />
                    </label>
                    <label className="block text-xs text-white/80">
                      {t("glowIntensityLabel", {
                        pct: Math.round((draft.visual?.glowIntensity ?? 0.28) * 100),
                      })}
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={draft.visual?.glowIntensity ?? 0.28}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            visual: { ...p.visual, glowIntensity: Number(e.target.value) },
                          }))
                        }
                        className="mt-1 w-full accent-dbz-orange"
                      />
                    </label>
                    <label className="block text-xs text-white/80">
                      {t("particlesLabel", { count: draft.visual?.particleCount ?? 24 })}
                      <input
                        type="range"
                        min={0}
                        max={80}
                        step={2}
                        value={draft.visual?.particleCount ?? 24}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            visual: { ...p.visual, particleCount: Number(e.target.value) },
                          }))
                        }
                        className="mt-1 w-full accent-dbz-orange"
                      />
                    </label>

                    <div className="flex flex-wrap gap-4 pt-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-white/85">
                        <input
                          type="checkbox"
                          checked={draft.visual?.showLabels !== false}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              visual: { ...p.visual, showLabels: e.target.checked },
                            }))
                          }
                          className="h-4 w-4 accent-dbz-orange"
                        />
                        <span>{t("showLabels")}</span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-white/85">
                        <input
                          type="checkbox"
                          checked={draft.visual?.showGrid !== false}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              visual: { ...p.visual, showGrid: e.target.checked },
                            }))
                          }
                          className="h-4 w-4 accent-dbz-orange"
                        />
                        <span>{t("showGrid")}</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* ONGLET 3 : DONNÉES PHYSIQUES */}
              {tab === "physics" && (
                <div className="space-y-3.5">
                  {(
                    [
                      ["gravityLabel", "Gravité"],
                      ["accessLabel", "Conditions d'accès"],
                      ["humanRatioLabel", "Comparaison à l'échelle humaine"],
                      ["sectorCode", "Code secteur / Coordonnées"],
                      ["terrainTag", "Type de terrain / Milieu"],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-dbz-blue-light">
                        {label}
                      </label>
                      <input
                        aria-label={tUi("a11y_input_field")}
                        type="text"
                        value={draft[field] ?? ""}
                        onChange={(e) => updateDraft((p) => ({ ...p, [field]: e.target.value }))}
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-xs text-white focus:border-dbz-orange focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* ONGLET 4 : MODES D'ÉCHELLE 3D */}
              {tab === "scales" && (
                <div className="space-y-3.5">
                  {(draft.scaleModes ?? []).map((mode, idx) => (
                    <div
                      key={`${mode.id}-${idx}`}
                      className="rounded-xl border border-white/15 bg-black/40 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewScaleId(mode.id)}
                          className="inline-flex items-center gap-2 font-mono text-xs font-bold text-dbz-orange hover:underline"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: mode.colorHex }}
                          />
                          <span>{t("modePreview", { index: idx + 1 })}</span>
                        </button>
                        {(draft.scaleModes?.length ?? 0) > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                scaleModes: (p.scaleModes ?? []).filter((_, i) => i !== idx),
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded border border-dbz-red/40 px-2 py-0.5 text-[11px] text-dbz-red hover:bg-dbz-red/15"
                          >
                            <Corbeille className="h-3 w-3" />
                            {t("delete")}
                          </button>
                        )}
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <input
                          aria-label={t("labelPlaceholder")}
                          type="text"
                          placeholder={t("labelPlaceholder")}
                          value={mode.label}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              scaleModes: (p.scaleModes ?? []).map((m, i) =>
                                i === idx ? { ...m, label: e.target.value } : m,
                              ),
                            }))
                          }
                          className="rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white"
                        />
                        <input
                          aria-label={t("tierTagPlaceholder")}
                          type="text"
                          placeholder={t("tierTagPlaceholder")}
                          value={mode.tierTag}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              scaleModes: (p.scaleModes ?? []).map((m, i) =>
                                i === idx ? { ...m, tierTag: e.target.value } : m,
                              ),
                            }))
                          }
                          className="rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white"
                        />
                        <label className="flex items-center gap-2 rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white/80">
                          <span>{t("colorLabel")}</span>
                          <input
                            type="color"
                            value={mode.colorHex}
                            onChange={(e) =>
                              updateDraft((p) => ({
                                ...p,
                                scaleModes: (p.scaleModes ?? []).map((m, i) =>
                                  i === idx ? { ...m, colorHex: e.target.value } : m,
                                ),
                              }))
                            }
                            className="h-6 w-9 cursor-pointer bg-transparent"
                          />
                          <span className="font-mono text-[11px]">{mode.colorHex}</span>
                        </label>
                        <select
                          aria-label={tUi("a11y_select_field")}
                          value={mode.visualStyle}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              scaleModes: (p.scaleModes ?? []).map((m, i) =>
                                i === idx
                                  ? {
                                      ...m,
                                      visualStyle: e.target
                                        .value as LocationScaleMode["visualStyle"],
                                    }
                                  : m,
                              ),
                            }))
                          }
                          className="rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white"
                        >
                          {VISUAL_STYLES.map((vs) => (
                            <option key={vs.value} value={vs.value}>
                              {vs.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <textarea
                        aria-label={t("summaryPlaceholder")}
                        rows={2}
                        placeholder={t("summaryPlaceholder")}
                        value={mode.summary}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            scaleModes: (p.scaleModes ?? []).map((m, i) =>
                              i === idx ? { ...m, summary: e.target.value } : m,
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white"
                      />
                      <input
                        aria-label={t("visualCuePlaceholder")}
                        type="text"
                        placeholder={t("visualCuePlaceholder")}
                        value={mode.visualCue}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            scaleModes: (p.scaleModes ?? []).map((m, i) =>
                              i === idx ? { ...m, visualCue: e.target.value } : m,
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const nextId = `custom-${Date.now()}`;
                      updateDraft((p) => ({
                        ...p,
                        scaleModes: [
                          ...(p.scaleModes ?? []),
                          {
                            id: nextId,
                            label: "Nouvelle lecture cosmologique",
                            tierTag: "4-D / ∞",
                            colorHex: "#f59e0b",
                            visualStyle: "macrocosm",
                            summary: "",
                            visualCue: "",
                          },
                        ],
                      }));
                      setPreviewScaleId(nextId);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-3 py-1.5 text-xs font-bold text-dbz-orange hover:bg-dbz-orange hover:text-black"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("addScaleMode")}
                  </button>
                </div>
              )}

              {/* ONGLET 5 : ZONES DE FOCUS */}
              {tab === "zones" && (
                <div className="space-y-3.5">
                  {(draft.focusZones ?? []).map((z, idx) => (
                    <div
                      key={`${z.id}-${idx}`}
                      className="rounded-xl border border-white/15 bg-black/40 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-dbz-orange">
                          {t("zoneIndex", { index: idx + 1 })}
                        </span>
                        {(draft.focusZones?.length ?? 0) > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                focusZones: (p.focusZones ?? []).filter((_, i) => i !== idx),
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded border border-dbz-red/40 px-2 py-0.5 text-[11px] text-dbz-red hover:bg-dbz-red/15"
                          >
                            <Corbeille className="h-3 w-3" />
                            {t("delete")}
                          </button>
                        )}
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <input
                          aria-label={t("stepPlaceholder")}
                          type="text"
                          placeholder={t("stepPlaceholder")}
                          value={z.stepLabel}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              focusZones: (p.focusZones ?? []).map((item, i) =>
                                i === idx ? { ...item, stepLabel: e.target.value } : item,
                              ),
                            }))
                          }
                          className="rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white"
                        />
                        <input
                          aria-label={t("zoneTitlePlaceholder")}
                          type="text"
                          placeholder={t("zoneTitlePlaceholder")}
                          value={z.title}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              focusZones: (p.focusZones ?? []).map((item, i) =>
                                i === idx ? { ...item, title: e.target.value } : item,
                              ),
                            }))
                          }
                          className="rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white"
                        />
                      </div>
                      <input
                        aria-label={t("humanComparisonPlaceholder")}
                        type="text"
                        placeholder={t("humanComparisonPlaceholder")}
                        value={z.humanComparison}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            focusZones: (p.focusZones ?? []).map((item, i) =>
                              i === idx ? { ...item, humanComparison: e.target.value } : item,
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white"
                      />
                      <textarea
                        aria-label={t("detailPlaceholder")}
                        rows={2}
                        placeholder={t("detailPlaceholder")}
                        value={z.detail}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            focusZones: (p.focusZones ?? []).map((item, i) =>
                              i === idx ? { ...item, detail: e.target.value } : item,
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        focusZones: [
                          ...(p.focusZones ?? []),
                          {
                            id: `zone-${Date.now()}`,
                            stepLabel: `ÉTAPE ${(p.focusZones?.length ?? 0) + 1}`,
                            title: "Nouvelle zone 3D",
                            humanComparison: "",
                            detail: "",
                            anchor: { x: 320, y: 240, zoom: 1.2 },
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-3 py-1.5 text-xs font-bold text-dbz-orange hover:bg-dbz-orange hover:text-black"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("addZone")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Studio */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/70 px-5 py-3">
          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={resetting || saving}
            className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/70 transition-colors hover:border-dbz-red/50 hover:text-dbz-red disabled:opacity-40"
          >
            {resetting ? t("resetting") : t("resetDefault")}
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn btn-ghost text-xs">
              {t("close")}
            </button>
            <button
              type="button"
              onClick={() => void handleSave(true)}
              disabled={saving}
              className="btn btn-primary text-xs"
            >
              <Enregistrer className="h-3.5 w-3.5" />
              {saving ? t("saving") : t("saveAndClose")}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
