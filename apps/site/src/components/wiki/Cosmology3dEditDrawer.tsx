"use client";
// SPDX-License-Identifier: Apache-2.0
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CocheCercle, Croix, Enregistrer, Plus, Corbeille } from "@aphrody/shenron-ui/icones";
import { apiAt, ApiError } from "@/lib/admin-api";
import {
  COSMOLOGY_3D_SECTION_KEY,
  DIMENSIONAL_STRATA,
  LOCATION_SCENE_OPTIONS,
  type DimensionalStratumId,
  type Location3dOverride,
  type LocationScaleBlueprint,
  type LocationScaleMode,
  type LocationSceneKind,
  type ScaleFocusZone,
} from "@/lib/location-cosmology";
import type { HologramCameraState } from "@/components/wiki/Hologram3dCanvas";

type EditorTab = "geometry" | "physics" | "scales" | "zones";

const VISUAL_STYLES: ReadonlyArray<LocationScaleMode["visualStyle"]> = [
  "local",
  "planetary",
  "pocket",
  "4d",
  "macrocosm",
  "low-outer",
];

export function Cosmology3dEditDrawer({
  locationId,
  locationName,
  baseBlueprint,
  currentOverride,
  currentCamera,
  onLivePreview,
  onSaved,
  onClose,
}: {
  locationId: number;
  locationName: string;
  baseBlueprint: LocationScaleBlueprint;
  currentOverride: Location3dOverride | null;
  currentCamera: HologramCameraState;
  onLivePreview: (next: Location3dOverride | null) => void;
  onSaved: (next: Location3dOverride | null) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const client = useMemo(() => apiAt("/api/wiki-admin"), []);
  const [tab, setTab] = useState<EditorTab>("geometry");
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedOk, setSavedOk] = useState(false);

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
    scaleModes:
      currentOverride?.scaleModes && currentOverride.scaleModes.length > 0
        ? structuredClone(currentOverride.scaleModes)
        : structuredClone([...baseBlueprint.scaleModes]),
    focusZones:
      currentOverride?.focusZones && currentOverride.focusZones.length > 0
        ? structuredClone(currentOverride.focusZones)
        : structuredClone([...baseBlueprint.focusZones]),
  }));

  const updateDraft = (updater: (prev: Location3dOverride) => Location3dOverride) => {
    setDraft((prev) => {
      const next = updater(prev);
      onLivePreview(next);
      return next;
    });
  };

  const findExistingSectionId = async (): Promise<number | null> => {
    const res = await client.get<{ items: Array<{ id: number; key: string }> }>(
      `/db_wiki_sections?as=sectionsFor&entityType=location&entityId=${encodeURIComponent(String(locationId))}`,
    );
    const hit = (res.items ?? []).find((s) => s.key === COSMOLOGY_3D_SECTION_KEY);
    return hit ? hit.id : null;
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    setSavedOk(false);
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
      setSavedOk(true);
      onSaved(draft);
      router.refresh();
      setTimeout(onClose, 350);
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
      onLivePreview(null);
      onSaved(null);
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Réinitialisation impossible");
    } finally {
      setResetting(false);
    }
  };

  const tabs: ReadonlyArray<{ id: EditorTab; label: string }> = [
    { id: "geometry", label: "Scène & Caméra 3D" },
    { id: "physics", label: "Données 3D" },
    { id: "scales", label: `Échelles (${draft.scaleModes?.length ?? 0})` },
    { id: "zones", label: `Zones (${draft.focusZones?.length ?? 0})` },
  ];

  return (
    <div
      className="fixed inset-0 z-[85] flex justify-end bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Éditeur Modèle 3D · ${locationName}`}
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-dbz-orange/45 bg-dbz-bg shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-black/60 px-5 py-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-dbz-orange">
              Studio Modèle Graphique 3D · Aperçu en direct
            </p>
            <h2 className="truncate font-saiyan text-xl uppercase text-white">{locationName}</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              onLivePreview(currentOverride);
              onClose();
            }}
            aria-label="Fermer"
            className="btn btn-ghost px-2.5 py-2"
          >
            <Croix className="h-4 w-4" />
          </button>
        </header>

        {/* Barre d'onglets */}
        <div className="flex flex-wrap gap-1.5 border-b border-white/10 bg-black/35 px-5 py-2.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === t.id
                  ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange"
                  : "border-white/10 bg-white/[0.03] text-white/70 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-dbz-red/40 bg-dbz-red/10 px-4 py-3 text-xs font-medium text-dbz-red"
            >
              {error}
            </p>
          )}
          {savedOk && (
            <p className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-medium text-emerald-300">
              <CocheCercle className="h-4 w-4 shrink-0" />
              Modèle 3D enregistré sur la fiche.
            </p>
          )}

          {tab === "geometry" && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-dbz-blue-light">
                  Géométrie de scène 3D (23 modèles)
                </label>
                <select
                  value={draft.sceneKind ?? baseBlueprint.sceneKind}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      sceneKind: e.target.value as LocationSceneKind,
                    }))
                  }
                  className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-sm text-white"
                >
                  {LOCATION_SCENE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-dbz-blue-light">
                  Strate dimensionnelle (0 à 6)
                </label>
                <select
                  value={draft.stratumId ?? baseBlueprint.stratum.id}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      stratumId: e.target.value as DimensionalStratumId,
                    }))
                  }
                  className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-sm text-white"
                >
                  {DIMENSIONAL_STRATA.map((s) => (
                    <option key={s.id} value={s.id}>
                      Niveau {s.level} · {s.id}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-dbz-blue-light">
                    Titre de la carte 3D
                  </label>
                  <input
                    type="text"
                    value={draft.mapTitle ?? ""}
                    onChange={(e) => updateDraft((p) => ({ ...p, mapTitle: e.target.value }))}
                    className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-dbz-blue-light">
                    Badge d&apos;échelle
                  </label>
                  <input
                    type="text"
                    value={draft.scaleBadge ?? ""}
                    onChange={(e) => updateDraft((p) => ({ ...p, scaleBadge: e.target.value }))}
                    className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              {/* Contrôles Caméra 3D */}
              <div className="rounded-xl border border-white/10 bg-black/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-dbz-orange">
                    Caméra 3D par défaut
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        camera: {
                          ...p.camera,
                          yaw: Number(currentCamera.yaw.toFixed(2)),
                          pitch: Number(currentCamera.pitch.toFixed(2)),
                          zoom: Number(currentCamera.zoom.toFixed(2)),
                        },
                      }))
                    }
                    className="rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-2.5 py-1 text-[11px] font-bold text-dbz-orange hover:bg-dbz-orange hover:text-black"
                  >
                    Capturer l&apos;angle actuel
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs text-white/75">
                    Rotation horizontale (Yaw : {(draft.camera?.yaw ?? 0.42).toFixed(2)})
                    <input
                      type="range"
                      min={-3.14}
                      max={3.14}
                      step={0.05}
                      value={draft.camera?.yaw ?? 0.42}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          camera: { ...p.camera, yaw: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-dbz-orange"
                    />
                  </label>
                  <label className="block text-xs text-white/75">
                    Inclinaison (Pitch : {(draft.camera?.pitch ?? 0.36).toFixed(2)})
                    <input
                      type="range"
                      min={-1.2}
                      max={1.2}
                      step={0.04}
                      value={draft.camera?.pitch ?? 0.36}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          camera: { ...p.camera, pitch: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-dbz-orange"
                    />
                  </label>
                  <label className="block text-xs text-white/75">
                    Zoom ({(draft.camera?.zoom ?? 1).toFixed(2)}x)
                    <input
                      type="range"
                      min={0.6}
                      max={2.2}
                      step={0.05}
                      value={draft.camera?.zoom ?? 1}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          camera: { ...p.camera, zoom: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-dbz-orange"
                    />
                  </label>
                  <label className="block text-xs text-white/75">
                    Vitesse d&apos;orbite (
                    {((draft.camera?.rotationSpeed ?? 0.0032) * 1000).toFixed(1)})
                    <input
                      type="range"
                      min={0}
                      max={0.015}
                      step={0.0005}
                      value={draft.camera?.rotationSpeed ?? 0.0032}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          camera: { ...p.camera, rotationSpeed: Number(e.target.value) },
                        }))
                      }
                      className="mt-1 w-full accent-dbz-orange"
                    />
                  </label>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-white/85">
                  <input
                    type="checkbox"
                    checked={draft.camera?.autoRotate ?? true}
                    onChange={(e) =>
                      updateDraft((p) => ({
                        ...p,
                        camera: { ...p.camera, autoRotate: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-dbz-orange"
                  />
                  <span>Rotation automatique activée au chargement</span>
                </label>
              </div>
            </div>
          )}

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
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-dbz-blue-light">
                    {label}
                  </label>
                  <input
                    type="text"
                    value={draft[field] ?? ""}
                    onChange={(e) => updateDraft((p) => ({ ...p, [field]: e.target.value }))}
                    className="w-full rounded-lg border border-white/15 bg-black/60 px-3 py-2 text-sm text-white"
                  />
                </div>
              ))}
            </div>
          )}

          {tab === "scales" && (
            <div className="space-y-4">
              {(draft.scaleModes ?? []).map((mode, idx) => (
                <div
                  key={`${mode.id}-${idx}`}
                  className="rounded-xl border border-white/15 bg-black/40 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-dbz-orange">
                      Mode #{idx + 1} · {mode.id}
                    </span>
                    {(draft.scaleModes?.length ?? 0) > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            scaleModes: (p.scaleModes ?? []).filter((_, i) => i !== idx),
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded border border-dbz-red/40 px-2 py-1 text-[11px] text-dbz-red hover:bg-dbz-red/15"
                      >
                        <Corbeille className="h-3 w-3" />
                        Supprimer
                      </button>
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Libellé"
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
                      type="text"
                      placeholder="Tier Tag (ex. 5-D / ∞)"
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
                      <span>Couleur 3D</span>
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
                        className="h-6 w-10 cursor-pointer bg-transparent"
                      />
                      <span className="font-mono text-[11px]">{mode.colorHex}</span>
                    </label>
                    <select
                      value={mode.visualStyle}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          scaleModes: (p.scaleModes ?? []).map((m, i) =>
                            i === idx
                              ? {
                                  ...m,
                                  visualStyle: e.target.value as LocationScaleMode["visualStyle"],
                                }
                              : m,
                          ),
                        }))
                      }
                      className="rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white"
                    >
                      {VISUAL_STYLES.map((vs) => (
                        <option key={vs} value={vs}>
                          Style 3D : {vs}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Résumé cosmologique"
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
                    type="text"
                    placeholder="Repère visuel affiché sur l'hologramme"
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
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    scaleModes: [
                      ...(p.scaleModes ?? []),
                      {
                        id: `custom-${Date.now()}`,
                        label: "Nouvelle lecture cosmologique",
                        tierTag: "4-D / ∞",
                        colorHex: "#f59e0b",
                        visualStyle: "macrocosm",
                        summary: "",
                        visualCue: "",
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-3 py-1.5 text-xs font-bold text-dbz-orange hover:bg-dbz-orange hover:text-black"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter un mode d&apos;échelle 3D
              </button>
            </div>
          )}

          {tab === "zones" && (
            <div className="space-y-4">
              {(draft.focusZones ?? []).map((z, idx) => (
                <div
                  key={`${z.id}-${idx}`}
                  className="rounded-xl border border-white/15 bg-black/40 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-dbz-orange">
                      Zone #{idx + 1}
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
                        className="inline-flex items-center gap-1 rounded border border-dbz-red/40 px-2 py-1 text-[11px] text-dbz-red hover:bg-dbz-red/15"
                      >
                        <Corbeille className="h-3 w-3" />
                        Supprimer
                      </button>
                    )}
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Étape (ex. ÉTAPE 1)"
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
                      type="text"
                      placeholder="Titre de la zone"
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
                    type="text"
                    placeholder="Comparaison humaine"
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
                    rows={2}
                    placeholder="Détail cosmologique"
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
                Ajouter une zone 3D
              </button>
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/60 px-5 py-4">
          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={resetting || saving}
            className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white/70 hover:border-dbz-red/50 hover:text-dbz-red disabled:opacity-40"
          >
            {resetting ? "Réinitialisation…" : "Réinitialiser par défaut"}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onLivePreview(currentOverride);
                onClose();
              }}
              className="btn btn-ghost"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="btn btn-primary"
            >
              <Enregistrer className="h-4 w-4" />
              {saving ? "Enregistrement…" : "Enregistrer le modèle 3D"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
