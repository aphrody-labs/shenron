"use client";
// SPDX-License-Identifier: Apache-2.0

/**
 * LocationDimensionalGps — Carte GPS cosmologique focalisée par fiche (style Dragon Ball).
 *
 * Chaque fiche lieu dispose de sa propre carte SVG centrée sur son échelle exacte :
 *  - Esthétique Dragon Radar / Scouter / Auras de Ki (anneaux métriques, réticules, sphères)
 *  - Boutons de scale interactifs directement sur la carte (ex. 4D Transcendant vs Low 2-C vs Low Outer)
 *    qui transforment visuellement le diagramme SVG pour expliquer chaque interprétation
 *  - Caméra GPS (Zoom -, Zoom +, Vue d'ensemble, Recentrer, glisser-déposer)
 *  - Diaporama par zone de la carte + comparaison directe aux humains 3D + légende sur mesure
 */
import { useEffect, useMemo, useRef, useState } from "react";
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
  Sparkles,
  User,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  buildLocationScaleBlueprint,
  resolveLocationStratum,
  type LocationScaleBlueprint,
  type LocationScaleMode,
  type ScaleFocusZone,
} from "@/lib/location-cosmology";

export interface GpsLocationPeer {
  slug: string;
  name: string;
  realm_type: string;
  planet: string | null;
}

export function LocationDimensionalGps({
  current,
  allLocations,
}: {
  current: GpsLocationPeer;
  allLocations: readonly GpsLocationPeer[];
}) {
  const blueprint = useMemo(() => buildLocationScaleBlueprint(current), [current]);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [scaleModeId, setScaleModeId] = useState<string>(blueprint.scaleModes[0]?.id ?? "");
  const [zoom, setZoom] = useState<number>(blueprint.focusZones[0]?.anchor.zoom ?? 1.15);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    setStepIndex(0);
    setScaleModeId(blueprint.scaleModes[0]?.id ?? "");
    setZoom(blueprint.focusZones[0]?.anchor.zoom ?? 1.15);
    setPanOffset({ x: 0, y: 0 });
  }, [blueprint]);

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

  const selectStep = (nextIdx: number) => {
    const bounded = Math.max(0, Math.min(blueprint.focusZones.length - 1, nextIdx));
    const target = blueprint.focusZones[bounded];
    setStepIndex(bounded);
    setPanOffset({ x: 0, y: 0 });
    if (target) setZoom(target.anchor.zoom);
  };

  const recenter = () => {
    setZoom(activeZone.anchor.zoom);
    setPanOffset({ x: 0, y: 0 });
  };
  const zoomIn = () => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))));
  const zoomOut = () => {
    setZoom((z) => {
      const next = Math.max(0.8, Number((z - 0.25).toFixed(2)));
      if (next <= 1) setPanOffset({ x: 0, y: 0 });
      return next;
    });
  };

  // Transform centré sur l'ancre de l'étape active
  const cx = 320;
  const cy = 240;
  const tx =
    cx -
    activeZone.anchor.x * zoom +
    panOffset.x +
    (zoom <= 1.05 ? (activeZone.anchor.x - cx) * 0.25 : 0);
  const ty =
    cy -
    activeZone.anchor.y * zoom +
    panOffset.y +
    (zoom <= 1.05 ? (activeZone.anchor.y - cy) * 0.25 : 0);

  return (
    <section
      aria-label="Carte GPS dimensionnelle et échelle cosmologique"
      className="relative mt-8 overflow-hidden rounded-2xl border border-dbz-orange/40 bg-gradient-to-b from-[#0a0d14] via-[#060910] to-black p-4 shadow-2xl shadow-black/75 sm:p-6"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-dbz-orange to-transparent"
      />

      {/* En-tête Dragon Radar / GPS */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-dbz-orange/50 bg-dbz-orange/15 px-2.5 py-0.5 font-scouter text-[10px] font-bold uppercase tracking-widest text-dbz-orange">
              <Radar className="h-3 w-3" />
              Carte GPS Dimensionnelle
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

        {/* Contrôles caméra GPS */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={zoomOut}
            disabled={zoom <= 0.8}
            aria-label="Dézoomer la carte"
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-orange/50 hover:text-white disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" />
            Dézoomer
          </button>
          <button
            type="button"
            onClick={zoomIn}
            disabled={zoom >= 2.2}
            aria-label="Zoomer sur la carte"
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-orange/50 hover:text-white disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" />
            Zoomer
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(0.95);
              setPanOffset({ x: 0, y: 0 });
            }}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/75 transition-colors hover:border-white/35 hover:text-white"
          >
            Vue carte
          </button>
          {(zoom !== activeZone.anchor.zoom || panOffset.x !== 0 || panOffset.y !== 0) && (
            <button
              type="button"
              onClick={recenter}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-dbz-orange/55 bg-dbz-orange/15 px-2.5 py-1 text-xs font-bold text-dbz-orange transition-colors hover:bg-dbz-orange/25"
            >
              <Crosshair className="h-3.5 w-3.5" />
              Recentrer
            </button>
          )}
        </div>
      </div>

      {/* Corps : Carte SVG Dragon Ball + Boutons de Scale (gauche) / Diaporama (droite) */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col overflow-hidden rounded-xl border border-dbz-orange/25 bg-[#03060b] lg:col-span-7">
          {/* Barre de boutons des différents scales du lieu directement sur la carte */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/70 px-3 py-2.5">
            <span className="inline-flex items-center gap-1.5 font-scouter text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <Gauge className="h-3.5 w-3.5 text-dbz-orange" />
              Scales &amp; Lectures :
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sélection du scale">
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
                            backgroundColor: `${mode.colorHex}26`,
                            color: "#ffffff",
                          }
                        : undefined
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-all ${
                      isSelected
                        ? "shadow-sm"
                        : "border-white/15 bg-white/[0.03] text-white/70 hover:border-white/35 hover:text-white"
                    }`}
                  >
                    <span>{mode.label}</span>
                    <span className="ml-1.5 font-mono text-[9px] opacity-80">{mode.tierTag}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Viewport SVG */}
          <div className="relative">
            {/* HUD Scouter / Dragon Radar */}
            <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
              <span className="rounded border border-dbz-orange/40 bg-black/75 px-2 py-0.5 text-dbz-orange backdrop-blur">
                {blueprint.sectorCode} · {current.name.toUpperCase()}
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-emerald-400/35 bg-black/75 px-2 py-0.5 text-emerald-300 backdrop-blur">
                <Move className="h-3 w-3" />
                ZOOM {Math.round(zoom * 100)}%
              </span>
            </div>

            <svg
              viewBox="0 0 640 480"
              role="img"
              aria-label={`Carte cosmologique GPS situant ${current.name}`}
              className="h-[340px] w-full cursor-grab select-none active:cursor-grabbing sm:h-[400px]"
              onPointerDown={(e) => {
                dragRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  ox: panOffset.x,
                  oy: panOffset.y,
                };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                const dx = e.clientX - dragRef.current.x;
                const dy = e.clientY - dragRef.current.y;
                setPanOffset({ x: dragRef.current.ox + dx, y: dragRef.current.oy + dy });
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
              onPointerLeave={() => {
                dragRef.current = null;
              }}
            >
              <defs>
                <pattern id="db-radar-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path
                    d="M 32 0 L 0 0 0 32"
                    fill="none"
                    stroke="rgba(34, 197, 94, 0.08)"
                    strokeWidth="1"
                  />
                </pattern>
                <radialGradient id="db-ki-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={activeScaleMode.colorHex} stopOpacity="0.45" />
                  <stop offset="70%" stopColor={activeScaleMode.colorHex} stopOpacity="0.12" />
                  <stop offset="100%" stopColor={activeScaleMode.colorHex} stopOpacity="0" />
                </radialGradient>
                <radialGradient id="db-dragonball" cx="35%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#fde047" />
                  <stop offset="55%" stopColor="#f97316" />
                  <stop offset="100%" stopColor="#c2410c" />
                </radialGradient>
              </defs>

              {/* Fond grille Dragon Radar */}
              <rect
                width="640"
                height="480"
                fill={activeScaleMode.visualStyle === "low-outer" ? "#070312" : "#03070b"}
              />
              {activeScaleMode.visualStyle !== "low-outer" && (
                <rect width="640" height="480" fill="url(#db-radar-grid)" />
              )}

              {/* Réticule Scouter fixe en coin */}
              <g opacity="0.35" stroke="#22c55e" strokeWidth="1" fill="none">
                <path d="M 18 52 L 18 22 L 48 22" />
                <path d="M 622 52 L 622 22 L 592 22" />
                <path d="M 18 428 L 18 458 L 48 458" />
                <path d="M 622 428 L 622 458 L 592 458" />
              </g>

              {/* Scène géométrique focalisée (zoomable & déplaçable) */}
              <g
                transform={`translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${zoom})`}
                style={{ transition: dragRef.current ? "none" : "transform 340ms ease-out" }}
              >
                <FocusedSceneSvg
                  blueprint={blueprint}
                  activeScaleMode={activeScaleMode}
                  current={current}
                />
              </g>
            </svg>

            {/* Bandeau explicatif du Scale actif juste sous le SVG */}
            <div
              className="border-t border-white/10 bg-black/80 px-3.5 py-2.5 text-xs"
              style={{ borderTopColor: `${activeScaleMode.colorHex}45` }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="font-scouter text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: activeScaleMode.colorHex }}
                >
                  Lecture active : {activeScaleMode.label} ({activeScaleMode.tierTag})
                </span>
                <span className="font-mono text-[10px] text-white/55">
                  {activeScaleMode.visualCue}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-200">
                {activeScaleMode.summary}
              </p>
            </div>
          </div>
        </div>

        {/* Panneau Diaporama explicatif centré sur CE lieu (droite) */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-dbz-orange">
                <Layers className="h-3.5 w-3.5" />
                Étape {stepIndex + 1} / {blueprint.focusZones.length}
              </span>
              <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-white/75">
                {blueprint.gravityLabel}
              </span>
            </div>

            <h4 className="font-display text-base font-bold text-white">{activeZone.title}</h4>

            {/* Encart Humain 3D */}
            <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                <User className="h-3.5 w-3.5" />
                Comparaison avec les humains en 3D
              </div>
              <p className="mt-1 text-xs leading-relaxed text-zinc-100">
                {activeZone.humanComparison}
              </p>
            </div>

            {/* Détails physiques & accès */}
            <p className="text-xs leading-relaxed text-zinc-300">{activeZone.detail}</p>

            {/* Métadonnées locales */}
            <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-[11px]">
              <div className="rounded-lg bg-black/45 px-2.5 py-1.5">
                <span className="block text-[9px] uppercase tracking-wider text-white/50">
                  Terrain / Nature
                </span>
                <span className="font-semibold text-zinc-100">{blueprint.terrainTag}</span>
              </div>
              <div className="rounded-lg bg-black/45 px-2.5 py-1.5">
                <span className="block text-[9px] uppercase tracking-wider text-white/50">
                  Accès depuis Terre 3D
                </span>
                <span className="font-semibold text-zinc-100">{blueprint.accessLabel}</span>
              </div>
            </div>

            {/* Navigation du diaporama */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => selectStep(stepIndex - 1)}
                disabled={stepIndex <= 0}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white/85 transition-colors hover:border-dbz-orange/50 disabled:opacity-35"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Précédent
              </button>
              <button
                type="button"
                onClick={() => selectStep(stepIndex + 1)}
                disabled={stepIndex >= blueprint.focusZones.length - 1}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-dbz-orange/50 bg-dbz-orange/15 px-3 py-1.5 text-xs font-bold text-dbz-orange transition-colors hover:bg-dbz-orange/25 disabled:opacity-35"
              >
                Suivant
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Sélecteur rapide des étapes de la carte */}
          <div className="rounded-xl border border-white/10 bg-black/50 p-3">
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-white/60">
              <span>Zones de la carte ({current.name})</span>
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
                        ? "border-dbz-orange bg-dbz-orange/20 text-white shadow-sm"
                        : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/30 hover:text-white"
                    }`}
                  >
                    {zone.stepLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lieux pairs du même palier */}
          {sameStratumPeers.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/75">
                <MapPin className="h-3.5 w-3.5 text-dbz-orange" />
                Autres lieux au même palier ({blueprint.stratum.shortLabel})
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

      {/* Légende sur mesure pour CETTE carte */}
      <div className="mt-5 rounded-xl border border-white/10 bg-black/55 p-3.5">
        <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/80">
          <Sparkles className="h-3.5 w-3.5 text-dbz-orange" />
          Légende de la carte GPS dimensionnelle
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

/* -------------------------------------------------------------------------- */
/*  Rendu SVG Dragon Ball focalisé par type de scène (`sceneKind`)            */
/* -------------------------------------------------------------------------- */

function DragonBallBeacon({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={34} fill="url(#db-ki-glow)" />
      <circle
        cx={x}
        cy={y}
        r={22}
        fill="none"
        stroke="#fb923c"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      >
        <animate attributeName="r" values="16;26;16" dur="2.6s" repeatCount="indefinite" />
        <animate
          attributeName="opacity"
          values="0.9;0.25;0.9"
          dur="2.6s"
          repeatCount="indefinite"
        />
      </circle>
      {/* Dragon Ball 4 étoiles miniature */}
      <circle cx={x} cy={y} r={10} fill="url(#db-dragonball)" stroke="#fef08a" strokeWidth="1.3" />
      <circle cx={x - 3} cy={y - 2} r="1.4" fill="#991b1b" />
      <circle cx={x + 3} cy={y - 2} r="1.4" fill="#991b1b" />
      <circle cx={x - 2} cy={y + 3} r="1.4" fill="#991b1b" />
      <circle cx={x + 2} cy={y + 3} r="1.4" fill="#991b1b" />
      <rect
        x={x - Math.min(95, label.length * 3.8 + 18)}
        y={y - 34}
        width={Math.min(190, label.length * 7.6 + 36)}
        height={18}
        rx={5}
        fill="#ea580c"
        stroke="#fed7aa"
        strokeWidth="1"
      />
      <text x={x} y={y - 22} textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800">
        ICI · {label}
      </text>
    </g>
  );
}

function HumanReferencePin({
  x,
  y,
  caption = "Humain 3D (1,7 m · 1 G)",
}: {
  x: number;
  y: number;
  caption?: string;
}) {
  return (
    <g>
      <circle
        cx={x}
        cy={y}
        r={8}
        fill="#10b981"
        fillOpacity="0.22"
        stroke="#10b981"
        strokeWidth="1.5"
      />
      <circle cx={x} cy={y - 2} r={2.4} fill="#6ee7b7" />
      <path
        d={`M ${x - 3.5} ${y + 4.5} Q ${x} ${y} ${x + 3.5} ${y + 4.5}`}
        stroke="#6ee7b7"
        strokeWidth="1.6"
        fill="none"
      />
      <text x={x} y={y + 19} textAnchor="middle" fill="#6ee7b7" fontSize="9.5" fontWeight="700">
        {caption}
      </text>
    </g>
  );
}

function ScaleAuraOverlay({ mode }: { mode: LocationScaleMode }) {
  if (mode.visualStyle === "low-outer") {
    return (
      <g>
        <ellipse
          cx={320}
          cy={240}
          rx={278}
          ry={200}
          fill="none"
          stroke={mode.colorHex}
          strokeWidth="2.5"
          strokeDasharray="10 5"
        />
        <text
          x={320}
          y={42}
          textAnchor="middle"
          fill={mode.colorHex}
          fontSize="11"
          fontWeight="800"
        >
          LECTURE TRANSCENDANTE · AU-DELÀ DES COORDONNÉES 3D (LOW OUTER / 1-A)
        </text>
      </g>
    );
  }
  if (mode.visualStyle === "4d") {
    return (
      <g>
        <rect
          x={38}
          y={34}
          width={564}
          height={412}
          rx={24}
          fill="none"
          stroke={mode.colorHex}
          strokeWidth="2"
          strokeDasharray="6 4"
        />
        <text
          x={320}
          y={54}
          textAnchor="middle"
          fill={mode.colorHex}
          fontSize="10.5"
          fontWeight="800"
        >
          AXE SPATIO-TEMPOREL SUPÉRIEUR (4D / CONTINUUM DISTINCT)
        </text>
      </g>
    );
  }
  if (mode.visualStyle === "macrocosm") {
    return (
      <g>
        <circle
          cx={320}
          cy={240}
          r={216}
          fill="none"
          stroke={mode.colorHex}
          strokeWidth="2"
          strokeDasharray="8 4"
        />
      </g>
    );
  }
  return null;
}

function FocusedSceneSvg({
  blueprint,
  activeScaleMode,
  current,
}: {
  blueprint: LocationScaleBlueprint;
  activeScaleMode: LocationScaleMode;
  current: GpsLocationPeer;
}) {
  const kind = blueprint.sceneKind;

  // 1) Terrestre Île / Ville / Neige / Montagne (Dragon Radar centré sur l'échelle 1:1)
  if (
    kind === "terrestrial-island" ||
    kind === "terrestrial-city" ||
    kind === "terrestrial-snow" ||
    kind === "terrestrial-mountain"
  ) {
    return (
      <g>
        <ScaleAuraOverlay mode={activeScaleMode} />
        {/* Anneaux Dragon Radar 100 m / 10 km / Globe */}
        <circle
          cx={320}
          cy={240}
          r={195}
          fill="#064e3b"
          fillOpacity="0.14"
          stroke="#10b981"
          strokeOpacity="0.4"
          strokeWidth="1.5"
        />
        <circle
          cx={320}
          cy={240}
          r={125}
          fill="#059669"
          fillOpacity="0.1"
          stroke="#34d399"
          strokeOpacity="0.45"
          strokeDasharray="5 4"
        />
        <circle
          cx={320}
          cy={240}
          r={60}
          fill="none"
          stroke={activeScaleMode.colorHex}
          strokeWidth="1.5"
          strokeOpacity="0.8"
        />
        <line x1={120} y1={240} x2={520} y2={240} stroke="#10b981" strokeOpacity="0.22" />
        <line x1={320} y1={45} x2={320} y2={435} stroke="#10b981" strokeOpacity="0.22" />

        {/* Forme spécifique au terrain */}
        {kind === "terrestrial-island" && (
          <g>
            <path
              d="M 245 255 Q 275 195 335 205 Q 395 215 385 268 Q 335 292 260 278 Z"
              fill="#065f46"
              fillOpacity="0.65"
              stroke="#34d399"
              strokeWidth="1.6"
            />
            <path
              d="M 155 315 Q 210 302 255 315 M 390 175 Q 445 162 490 175"
              stroke="#38bdf8"
              strokeOpacity="0.55"
              strokeWidth="1.6"
              fill="none"
            />
          </g>
        )}
        {kind === "terrestrial-city" && (
          <g stroke="#34d399" strokeOpacity="0.55" fill="#065f46" fillOpacity="0.3">
            <rect x={225} y={175} width={65} height={50} rx={6} />
            <rect x={305} y={165} width={85} height={58} rx={10} />
            <circle cx={347} cy={262} r={28} />
            <rect x={240} y={240} width={68} height={55} rx={6} />
          </g>
        )}
        {kind === "terrestrial-snow" && (
          <g>
            <polygon
              points="215,285 280,175 340,285"
              fill="#e0f2fe"
              fillOpacity="0.18"
              stroke="#7dd3fc"
              strokeWidth="1.5"
            />
            <polygon
              points="290,285 355,155 425,285"
              fill="#bae6fd"
              fillOpacity="0.2"
              stroke="#bae6fd"
              strokeWidth="1.5"
            />
          </g>
        )}
        {kind === "terrestrial-mountain" && (
          <g>
            <polygon
              points="205,295 290,165 370,295"
              fill="#14532d"
              fillOpacity="0.45"
              stroke="#4ade80"
              strokeWidth="1.5"
            />
            <polygon
              points="295,295 365,180 440,295"
              fill="#166534"
              fillOpacity="0.45"
              stroke="#86efac"
              strokeWidth="1.5"
            />
          </g>
        )}

        <text x={320} y={64} textAnchor="middle" fill="#6ee7b7" fontSize="10" fontWeight="700">
          HORIZON PLANÈTE TERRE · 12 742 KM (GALAXIE NORD)
        </text>
        <text x={320} y={132} textAnchor="middle" fill="#a7f3d0" fontSize="9.5">
          SECTEUR LOCAL (~10 KM) · GRAVITÉ 1 G
        </text>

        <HumanReferencePin x={265} y={272} caption="Humain 3D (1:1)" />
        <DragonBallBeacon x={335} y={232} label={current.name} />
      </g>
    );
  }

  // 2) Terrestre Vertical (Tour Karin -> Sanctuaire de Dieu)
  if (kind === "terrestrial-vertical") {
    const isSanctuary = current.slug === "sanctuaire-de-dieu";
    return (
      <g>
        <ScaleAuraOverlay mode={activeScaleMode} />
        {/* Sol Terre Sacrée */}
        <path
          d="M 70 405 Q 320 385 570 405 L 570 450 L 70 450 Z"
          fill="#065f46"
          fillOpacity="0.55"
          stroke="#10b981"
          strokeWidth="1.5"
        />
        {/* Pilier Tour Karin */}
        <rect
          x={312}
          y={210}
          width={16}
          height={192}
          fill="#047857"
          stroke="#34d399"
          strokeWidth="1.4"
        />
        <ellipse
          cx={320}
          cy={210}
          rx={36}
          ry={12}
          fill="#10b981"
          fillOpacity="0.4"
          stroke="#6ee7b7"
          strokeWidth="1.5"
        />
        {/* Nuages */}
        <ellipse cx={220} cy={275} rx={110} ry={18} fill="#e2e8f0" fillOpacity="0.12" />
        <ellipse cx={420} cy={265} rx={115} ry={18} fill="#e2e8f0" fillOpacity="0.12" />
        {/* Bâton Nyoibō */}
        <line x1={320} y1={198} x2={320} y2={132} stroke="#ef4444" strokeWidth="4" />
        {/* Sanctuaire de Dieu */}
        <ellipse
          cx={320}
          cy={125}
          rx={88}
          ry={22}
          fill="#0f766e"
          fillOpacity="0.5"
          stroke="#5eead4"
          strokeWidth="2"
        />
        <path d="M 295 114 L 320 96 L 345 114 Z" fill="#fef08a" fillOpacity="0.8" />
        {/* Porte vers Salle Esprit/Temps */}
        <rect
          x={445}
          y={108}
          width={28}
          height={36}
          rx={4}
          fill="#881337"
          stroke="#f43f5e"
          strokeWidth="1.8"
        />
        <text x={459} y={158} textAnchor="middle" fill="#fda4af" fontSize="9">
          Porte 365×
        </text>

        <HumanReferencePin x={210} y={400} caption="Sol 0 m · Humains 3D" />
        <DragonBallBeacon x={320} y={isSanctuary ? 120 : 210} label={current.name} />
      </g>
    );
  }

  // 3) Planète U7 (Namek / Vegeta / Yardrat / Vampa)
  if (kind === "living-planet") {
    const isVegeta = current.slug === "planete-vegeta";
    const isNamek = current.slug.includes("namek");
    return (
      <g>
        <ScaleAuraOverlay mode={activeScaleMode} />
        {/* Quadrant Galactique */}
        <ellipse
          cx={320}
          cy={240}
          rx={250}
          ry={165}
          fill="none"
          stroke="#38bdf8"
          strokeOpacity="0.3"
          strokeDasharray="6 4"
        />
        {/* Trajet Shunkan Idō / Vaisseau */}
        <path
          d="M 165 315 Q 290 195 430 215"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2"
          strokeDasharray="6 4"
        />
        <text x={290} y={240} textAnchor="middle" fill="#7dd3fc" fontSize="9.5" fontWeight="700">
          ANNÉES-LUMIÈRE (3D) · VAISSEAU / SHUNKAN IDŌ
        </text>
        {/* Terre 3D */}
        <circle cx={165} cy={315} r={22} fill="#065f46" stroke="#10b981" strokeWidth="2" />
        <HumanReferencePin x={165} y={315} caption="Terre (Humains 3D · 1 G)" />
        {/* Planète cible */}
        {isNamek && (
          <g fill="#fef08a">
            <circle cx={485} cy={145} r={8} />
            <circle cx={515} cy={165} r={7} />
            <circle cx={470} cy={175} r={6} />
          </g>
        )}
        <circle
          cx={430}
          cy={215}
          r={isVegeta ? 54 : 46}
          fill={isNamek ? "#059669" : isVegeta ? "#991b1b" : "#0284c7"}
          fillOpacity="0.35"
          stroke={isVegeta ? "#f87171" : "#38bdf8"}
          strokeWidth="2.2"
        />
        {isVegeta && (
          <circle cx={430} cy={215} r={68} fill="none" stroke="#f87171" strokeDasharray="3 3" />
        )}
        <DragonBallBeacon x={430} y={215} label={current.name} />
      </g>
    );
  }

  // 4) Monde des Vivants (4 Galaxies)
  if (kind === "living-galaxies") {
    return (
      <g>
        <ScaleAuraOverlay mode={activeScaleMode} />
        <circle
          cx={320}
          cy={240}
          r={195}
          fill="#0c4a6e"
          fillOpacity="0.22"
          stroke="#38bdf8"
          strokeWidth="2"
        />
        <line
          x1={320}
          y1={45}
          x2={320}
          y2={435}
          stroke="#38bdf8"
          strokeOpacity="0.35"
          strokeDasharray="4 4"
        />
        <line
          x1={125}
          y1={240}
          x2={515}
          y2={240}
          stroke="#38bdf8"
          strokeOpacity="0.35"
          strokeDasharray="4 4"
        />
        <text x={225} y={135} textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700">
          GALAXIE NORD
        </text>
        <text x={415} y={135} textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700">
          GALAXIE EST
        </text>
        <text x={225} y={355} textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700">
          GALAXIE OUEST
        </text>
        <text x={415} y={355} textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700">
          GALAXIE SUD
        </text>
        <HumanReferencePin x={235} y={185} caption="Terre (Humains 3D)" />
        <DragonBallBeacon x={320} y={240} label="Monde des Vivants (U7)" />
      </g>
    );
  }

  // 5) Autre Univers (U6 - Planète Sadala)
  if (kind === "other-universe") {
    return (
      <g>
        <ScaleAuraOverlay mode={activeScaleMode} />
        <circle
          cx={160}
          cy={240}
          r={115}
          fill="#064e3b"
          fillOpacity="0.18"
          stroke="#10b981"
          strokeWidth="2"
        />
        <text x={160} y={115} textAnchor="middle" fill="#6ee7b7" fontSize="12" fontWeight="800">
          UNIVERS 7
        </text>
        <HumanReferencePin x={160} y={245} caption="Terre (Humains 3D)" />

        {/* Paroi Inter-Universelle */}
        <line
          x1={320}
          y1={55}
          x2={320}
          y2={425}
          stroke="#06b6d4"
          strokeWidth="4"
          strokeDasharray="8 5"
        />
        <rect x={252} y={228} width={136} height={24} rx={6} fill="#083344" stroke="#22d3ee" />
        <text x={320} y={244} textAnchor="middle" fill="#67e8f9" fontSize="9.5" fontWeight="800">
          PAROI INTER-UNIVERS
        </text>

        <circle
          cx={485}
          cy={240}
          r={115}
          fill="#164e63"
          fillOpacity="0.24"
          stroke="#06b6d4"
          strokeWidth="2.2"
        />
        <text x={485} y={115} textAnchor="middle" fill="#67e8f9" fontSize="12" fontWeight="800">
          UNIVERS 6 (JUMEAU)
        </text>
        <DragonBallBeacon x={485} y={245} label={current.name} />
      </g>
    );
  }

  // 6) Poches Dimensionnelles & Makai
  if (kind === "pocket-time-chamber") {
    return (
      <g>
        <ScaleAuraOverlay mode={activeScaleMode} />
        <circle
          cx={155}
          cy={240}
          r={95}
          fill="#064e3b"
          fillOpacity="0.2"
          stroke="#10b981"
          strokeWidth="2"
        />
        <text x={155} y={135} textAnchor="middle" fill="#6ee7b7" fontSize="11" fontWeight="800">
          SANCTUAIRE (1×)
        </text>
        <HumanReferencePin x={155} y={245} caption="Temps Humain : 1 Jour" />

        {/* Portail */}
        <polygon
          points="285,240 302,205 319,240 302,275"
          fill="#881337"
          stroke="#f43f5e"
          strokeWidth="2.2"
        />
        <text x={302} y={295} textAnchor="middle" fill="#fda4af" fontSize="9.5" fontWeight="700">
          Porte 365×
        </text>

        {/* Poche Blanche Infinie */}
        <ellipse
          cx={465}
          cy={240}
          rx={130}
          ry={115}
          fill="#ffffff"
          fillOpacity="0.08"
          stroke="#f43f5e"
          strokeWidth="2.2"
          strokeDasharray="6 3"
        />
        <text x={465} y={115} textAnchor="middle" fill="#fda4af" fontSize="11" fontWeight="800">
          ÉTENDUE BLANCHE (10 G · 1 AN)
        </text>
        <DragonBallBeacon x={465} y={240} label="Salle Esprit & Temps" />
      </g>
    );
  }

  if (kind === "pocket-dead-zone" || kind === "pocket-sugoroku") {
    return (
      <g>
        <ScaleAuraOverlay mode={activeScaleMode} />
        <circle
          cx={165}
          cy={240}
          r={85}
          fill="#064e3b"
          fillOpacity="0.2"
          stroke="#10b981"
          strokeWidth="1.8"
        />
        <HumanReferencePin x={165} y={240} caption="Plan 3D d'origine" />
        <path d="M 255 240 L 325 240" stroke="#f43f5e" strokeWidth="2.5" strokeDasharray="4 3" />
        <circle
          cx={430}
          cy={240}
          r={120}
          fill="#4c0519"
          fillOpacity="0.32"
          stroke="#f43f5e"
          strokeWidth="2.2"
        />
        <circle cx={430} cy={240} r={78} fill="none" stroke="#fb7185" strokeDasharray="6 4" />
        <DragonBallBeacon x={430} y={240} label={current.name} />
      </g>
    );
  }

  if (kind === "pocket-makai") {
    return (
      <g>
        <ScaleAuraOverlay mode={activeScaleMode} />
        <ellipse
          cx={320}
          cy={145}
          rx={195}
          ry={62}
          fill="#064e3b"
          fillOpacity="0.2"
          stroke="#10b981"
          strokeWidth="1.8"
        />
        <HumanReferencePin x={320} y={145} caption="Monde des Vivants (3D)" />
        <line
          x1={95}
          y1={240}
          x2={545}
          y2={240}
          stroke="#f43f5e"
          strokeWidth="3"
          strokeDasharray="8 5"
        />
        <text x={320} y={230} textAnchor="middle" fill="#fda4af" fontSize="10" fontWeight="800">
          SCEAU OCCULTE &amp; PORTAILS DÉMONIAQUES
        </text>
        <ellipse
          cx={320}
          cy={345}
          rx={210}
          ry={75}
          fill="#4c0519"
          fillOpacity="0.38"
          stroke="#f43f5e"
          strokeWidth="2.2"
        />
        <DragonBallBeacon x={320} y={350} label="Dai Makai" />
      </g>
    );
  }

  // 7) L'Autre Monde 4D (Hémisphère supérieur + sous-zones détaillées)
  if (kind.startsWith("afterlife-")) {
    const beaconPos =
      kind === "afterlife-enma"
        ? { x: 205, y: 295 }
        : kind === "afterlife-serpent"
          ? { x: 335, y: 255 }
          : kind === "afterlife-kaio"
            ? { x: 455, y: 215 }
            : kind === "afterlife-heaven"
              ? { x: 320, y: 120 }
              : kind === "afterlife-hell"
                ? { x: 320, y: 345 }
                : { x: 320, y: 215 };

    return (
      <g>
        <ScaleAuraOverlay mode={activeScaleMode} />
        {/* Dôme de l'Autre Monde 4D */}
        <path
          d="M 85 380 A 235 280 0 1 1 555 380 Z"
          fill="#312e81"
          fillOpacity="0.24"
          stroke="#818cf8"
          strokeWidth="2.4"
        />
        {/* Paradis & Grand Kaiō */}
        <ellipse
          cx={320}
          cy={125}
          rx={115}
          ry={34}
          fill="#4338ca"
          fillOpacity="0.45"
          stroke="#a5b4fc"
        />
        <text x={320} y={96} textAnchor="middle" fill="#c7d2fe" fontSize="10" fontWeight="700">
          PARADIS &amp; GRAND KAIŌ
        </text>
        {/* Route du Serpent */}
        <path
          d="M 205 295 Q 270 235 330 265 T 455 215"
          fill="none"
          stroke="#fbbf24"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <text x={335} y={232} textAnchor="middle" fill="#fde68a" fontSize="9" fontWeight="700">
          ROUTE DU SERPENT (1 000 000 KM)
        </text>
        {/* Palais d'Enma & Planète Kaiō */}
        <rect x={182} y={282} width={46} height={26} rx={4} fill="#4f46e5" stroke="#a5b4fc" />
        <circle cx={455} cy={215} r={20} fill="#4f46e5" stroke="#a5b4fc" />
        {/* Nuages jaunes & Enfer */}
        <line
          x1={120}
          y1={322}
          x2={520}
          y2={322}
          stroke="#f59e0b"
          strokeOpacity="0.55"
          strokeDasharray="10 4"
        />
        <text x={320} y={362} textAnchor="middle" fill="#fca5a5" fontSize="10" fontWeight="700">
          ENFER (SOUS LA MER DE NUAGES)
        </text>

        {/* Voile 3D / 4D + Humains 3D en dessous */}
        <line x1={65} y1={388} x2={575} y2={388} stroke="#818cf8" strokeWidth="3" />
        <text x={320} y={404} textAnchor="middle" fill="#a5b4fc" fontSize="9.5" fontWeight="800">
          FRONTIÈRE TRANSCENDANTE 3D ↔ 4D (ANO YO)
        </text>
        <HumanReferencePin x={320} y={432} caption="Monde des Vivants (Humains 3D)" />

        <DragonBallBeacon x={beaconPos.x} y={beaconPos.y} label={current.name} />
      </g>
    );
  }

  // 8) Domaine Divin & Macrocosme
  if (kind === "divine-kaioshin" || kind === "divine-beerus" || kind === "divine-macrocosm") {
    const beaconPos =
      kind === "divine-kaioshin"
        ? { x: 485, y: 155 }
        : kind === "divine-beerus"
          ? { x: 455, y: 205 }
          : { x: 245, y: 245 };

    return (
      <g>
        <ScaleAuraOverlay mode={activeScaleMode} />
        {/* Globe Macrocosme U7 */}
        <circle
          cx={245}
          cy={245}
          r={145}
          fill="#1e1b4b"
          fillOpacity="0.3"
          stroke="#818cf8"
          strokeWidth="2.2"
        />
        <line x1={100} y1={245} x2={390} y2={245} stroke="#818cf8" strokeDasharray="5 3" />
        <text x={245} y={195} textAnchor="middle" fill="#c7d2fe" fontSize="10" fontWeight="700">
          AUTRE MONDE (4D)
        </text>
        <text x={245} y={295} textAnchor="middle" fill="#7dd3fc" fontSize="10" fontWeight="700">
          MONDE VIVANT (3D)
        </text>
        <HumanReferencePin x={245} y={345} caption="Terre 3D" />

        {/* Orbite externe Kaiōshinkai / Beerus */}
        <circle
          cx={485}
          cy={155}
          r={42}
          fill="#78350f"
          fillOpacity="0.38"
          stroke="#f59e0b"
          strokeWidth="2.2"
        />
        <path d="M 390 215 L 445 170" stroke="#f59e0b" strokeDasharray="4 4" strokeWidth="1.6" />
        <DragonBallBeacon x={beaconPos.x} y={beaconPos.y} label={current.name} />
      </g>
    );
  }

  // 9) Palais de Zeno (12 Univers)
  if (kind === "multiverse-zeno") {
    return (
      <g>
        <ScaleAuraOverlay mode={activeScaleMode} />
        {/* 12 Univers-Orbes */}
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i / 12) * Math.PI * 2;
          const ox = 320 + Math.cos(angle) * 185;
          const oy = 325 + Math.sin(angle) * 78;
          const isU7 = i === 6;
          return (
            <g key={i}>
              <circle
                cx={ox}
                cy={oy}
                r={isU7 ? 20 : 15}
                fill={isU7 ? "#065f46" : "#581c87"}
                fillOpacity="0.45"
                stroke={isU7 ? "#10b981" : "#c084fc"}
                strokeWidth="1.5"
              />
              <text
                x={ox}
                y={oy + 3}
                textAnchor="middle"
                fill="#f3e8ff"
                fontSize="8.5"
                fontWeight="700"
              >
                U{i + 1}
              </text>
            </g>
          );
        })}
        <HumanReferencePin x={135} y={335} caption="Terre (dans U7)" />
        {/* Palais Méduse */}
        <ellipse
          cx={320}
          cy={120}
          rx={95}
          ry={42}
          fill="#7e22ce"
          fillOpacity="0.4"
          stroke="#e9d5ff"
          strokeWidth="2.2"
        />
        <DragonBallBeacon x={320} y={118} label="Palais de Zeno" />
      </g>
    );
  }

  // 10) Monde du Vide
  return (
    <g>
      <ScaleAuraOverlay mode={activeScaleMode} />
      {/* 12 Univers laissés loin à l'extérieur */}
      <circle
        cx={125}
        cy={240}
        r={70}
        fill="#3b0764"
        fillOpacity="0.28"
        stroke="#c084fc"
        strokeDasharray="4 4"
      />
      <HumanReferencePin x={125} y={240} caption="12 Univers (Hors du Néant)" />

      {/* Arène du Tournoi + Pilier */}
      <ellipse
        cx={415}
        cy={260}
        rx={135}
        ry={65}
        fill="#581c87"
        fillOpacity="0.3"
        stroke="#e879f9"
        strokeWidth="2.4"
      />
      <rect
        x={407}
        y={165}
        width={16}
        height={90}
        rx={3}
        fill="#c084fc"
        stroke="#fae8ff"
        strokeWidth="1.5"
      />
      <DragonBallBeacon x={415} y={240} label={current.name} />
    </g>
  );
}
