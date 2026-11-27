"use client";
// SPDX-License-Identifier: Apache-2.0

/**
 * LocationDimensionalGps — Infographie cosmologique interactive par fiche (style Dragon Ball).
 *
 * Chaque bouton de scale (Sobre / Daizenshuu / Takao Koyama, etc.) change
 * intégralement le diagramme SVG pour illustrer fidèlement :
 *  - Les étendues infinies (∞) et comparaisons de taille (Univers = Paradis = Enfer ⊂ Autre Monde)
 *  - Les transcendances dimensionnelles (3D -> 4D/5D/6D, projection R>F)
 *  - La hiérarchie infinie de dimensions (D₃ -> D₄ -> ... -> D∞, 無限の階層) de Takao Koyama
 *  - Le repère constant par rapport aux humains en 3D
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
  const [zoom, setZoom] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    setStepIndex(0);
    setScaleModeId(blueprint.scaleModes[0]?.id ?? "");
    setZoom(1);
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
    setStepIndex(bounded);
  };

  const resetCamera = () => {
    setZoom(1);
    setPanOffset({ x: 0, y: 0 });
  };
  const zoomIn = () => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))));
  const zoomOut = () => {
    setZoom((z) => {
      const next = Math.max(0.85, Number((z - 0.25).toFixed(2)));
      if (next <= 1) setPanOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const cx = 360;
  const cy = 220;
  const tx = cx * (1 - zoom) + panOffset.x;
  const ty = cy * (1 - zoom) + panOffset.y;

  return (
    <section
      aria-label="Carte GPS dimensionnelle et échelle cosmologique"
      className="relative mt-8 overflow-hidden rounded-2xl border border-dbz-orange/45 bg-gradient-to-b from-[#0b0f18] via-[#060911] to-black p-4 shadow-2xl shadow-black/75 sm:p-6"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-dbz-orange to-transparent"
      />

      {/* En-tête Dragon Radar */}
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
            disabled={zoom <= 0.85}
            aria-label="Dézoomer la carte"
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-orange/50 hover:text-white disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" />
            Dézoomer
          </button>
          <button
            type="button"
            onClick={zoomIn}
            disabled={zoom >= 2}
            aria-label="Zoomer sur la carte"
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-orange/50 hover:text-white disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" />
            Zoomer
          </button>
          {(zoom !== 1 || panOffset.x !== 0 || panOffset.y !== 0) && (
            <button
              type="button"
              onClick={resetCamera}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-dbz-orange/55 bg-dbz-orange/15 px-2.5 py-1 text-xs font-bold text-dbz-orange transition-colors hover:bg-dbz-orange/25"
            >
              <Crosshair className="h-3.5 w-3.5" />
              Vue 100%
            </button>
          )}
        </div>
      </div>

      {/* Corps : Infographie interactive (gauche) + Diaporama (droite) */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col overflow-hidden rounded-xl border border-dbz-orange/30 bg-[#04070d] lg:col-span-7">
          {/* Boutons des différents scales directement sur la carte */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/85 px-3.5 py-2.5">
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

          {/* Canvas SVG 720×440 */}
          <div className="relative">
            <div className="pointer-events-none absolute inset-x-3 top-2.5 z-10 flex items-center justify-between gap-2 text-[10px] font-mono">
              <span className="rounded border border-dbz-orange/45 bg-black/80 px-2 py-0.5 text-dbz-orange backdrop-blur">
                {blueprint.sectorCode} · {current.name.toUpperCase()}
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-emerald-400/35 bg-black/80 px-2 py-0.5 text-emerald-300 backdrop-blur">
                <Move className="h-3 w-3" />
                {Math.round(zoom * 100)}%
              </span>
            </div>

            <svg
              viewBox="0 0 720 440"
              role="img"
              aria-label={`Carte cosmologique GPS situant ${current.name}`}
              className="h-[345px] w-full cursor-grab select-none active:cursor-grabbing sm:h-[415px]"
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
                <pattern id="db-radar-grid" width="36" height="36" patternUnits="userSpaceOnUse">
                  <path
                    d="M 36 0 L 0 0 0 36"
                    fill="none"
                    stroke="rgba(34, 197, 94, 0.075)"
                    strokeWidth="1"
                  />
                </pattern>
                <radialGradient id="db-ki-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={activeScaleMode.colorHex} stopOpacity="0.48" />
                  <stop offset="70%" stopColor={activeScaleMode.colorHex} stopOpacity="0.12" />
                  <stop offset="100%" stopColor={activeScaleMode.colorHex} stopOpacity="0" />
                </radialGradient>
                <radialGradient id="db-dragonball" cx="35%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="55%" stopColor="#f97316" />
                  <stop offset="100%" stopColor="#c2410c" />
                </radialGradient>
              </defs>

              <rect
                width="720"
                height="440"
                fill={activeScaleMode.visualStyle === "low-outer" ? "#070312" : "#04080f"}
              />
              {activeScaleMode.visualStyle !== "low-outer" && (
                <rect width="720" height="440" fill="url(#db-radar-grid)" />
              )}

              <g opacity="0.32" stroke="#22c55e" strokeWidth="1.2" fill="none">
                <path d="M 14 44 L 14 14 L 44 14" />
                <path d="M 706 44 L 706 14 L 676 14" />
                <path d="M 14 396 L 14 426 L 44 426" />
                <path d="M 706 396 L 706 426 L 676 426" />
              </g>

              <g
                transform={`translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${zoom})`}
                style={{ transition: dragRef.current ? "none" : "transform 280ms ease-out" }}
              >
                <ScaleSceneRenderer
                  blueprint={blueprint}
                  activeScaleMode={activeScaleMode}
                  current={current}
                />
              </g>
            </svg>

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
                Étape {stepIndex + 1} / {blueprint.focusZones.length}
              </span>
              <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-white/80">
                {blueprint.gravityLabel}
              </span>
            </div>

            <h4 className="font-display text-base font-bold text-white">{activeZone.title}</h4>

            <div className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                <User className="h-3.5 w-3.5" />
                Par rapport aux humains en 3D
              </div>
              <p className="mt-1 text-xs leading-relaxed text-zinc-100">
                {activeZone.humanComparison}
              </p>
            </div>

            <p className="text-xs leading-relaxed text-zinc-300">{activeZone.detail}</p>

            <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-[11px]">
              <div className="rounded-lg bg-black/45 px-2.5 py-1.5">
                <span className="block text-[9px] uppercase tracking-wider text-white/50">
                  Nature / Terrain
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

          <div className="rounded-xl border border-white/10 bg-black/50 p-3">
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-white/60">
              <span>Points clés ({current.name})</span>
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
                Même palier ({blueprint.stratum.shortLabel})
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
/*  Composants graphiques réutilisables                                       */
/* -------------------------------------------------------------------------- */

function LabelPill({
  x,
  y,
  text,
  color = "#ffffff",
  bg = "rgba(6, 10, 18, 0.94)",
  border = "rgba(255,255,255,0.25)",
  fontSize = 10,
}: {
  x: number;
  y: number;
  text: string;
  color?: string;
  bg?: string;
  border?: string;
  fontSize?: number;
}) {
  const w = Math.max(66, text.length * (fontSize * 0.57) + 18);
  return (
    <g>
      <rect
        x={x - w / 2}
        y={y - 11}
        width={w}
        height={22}
        rx={6}
        fill={bg}
        stroke={border}
        strokeWidth="1.1"
      />
      <text x={x} y={y + 3.5} textAnchor="middle" fill={color} fontSize={fontSize} fontWeight="700">
        {text}
      </text>
    </g>
  );
}

function DragonBallMarker({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={26} fill="url(#db-ki-glow)" />
      <circle
        cx={x}
        cy={y}
        r={17}
        fill="none"
        stroke="#fb923c"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      >
        <animate attributeName="r" values="13;21;13" dur="2.5s" repeatCount="indefinite" />
        <animate
          attributeName="opacity"
          values="0.9;0.25;0.9"
          dur="2.5s"
          repeatCount="indefinite"
        />
      </circle>
      <circle cx={x} cy={y} r={8.5} fill="url(#db-dragonball)" stroke="#fef08a" strokeWidth="1.2" />
      <circle cx={x - 2.3} cy={y - 1.8} r="1.1" fill="#991b1b" />
      <circle cx={x + 2.3} cy={y - 1.8} r="1.1" fill="#991b1b" />
      <circle cx={x - 1.8} cy={y + 2.3} r="1.1" fill="#991b1b" />
      <circle cx={x + 1.8} cy={y + 2.3} r="1.1" fill="#991b1b" />
      <LabelPill
        x={x}
        y={y - 25}
        text={`📍 ${label}`}
        color="#ffffff"
        bg="#c2410c"
        border="#fed7aa"
        fontSize={9.5}
      />
    </g>
  );
}

function HumanCardBox({
  x,
  y,
  w = 180,
  h = 100,
  title = "HUMAINS 3D",
  sub1 = "1,7 m · 1 G",
  sub2 = "Temps linéaire",
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  title?: string;
  sub1?: string;
  sub2?: string;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={10}
        fill="#064e3b"
        fillOpacity="0.3"
        stroke="#10b981"
        strokeWidth="1.6"
      />
      <circle cx={x + 24} cy={y + 34} r={6} fill="#6ee7b7" />
      <rect x={x + 19} y={y + 42} width={10} height={18} rx={3} fill="#34d399" />
      <line
        x1={x + 21}
        y1={y + 60}
        x2={x + 19}
        y2={y + 74}
        stroke="#34d399"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <line
        x1={x + 27}
        y1={y + 60}
        x2={x + 29}
        y2={y + 74}
        stroke="#34d399"
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      <text x={x + 42} y={y + 26} fill="#6ee7b7" fontSize="10" fontWeight="800">
        {title}
      </text>
      <text x={x + 42} y={y + 46} fill="#e2e8f0" fontSize="9.5">
        {sub1}
      </text>
      <text x={x + 42} y={y + 64} fill="#94a3b8" fontSize="9">
        {sub2}
      </text>
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/*  Diagrammes distincts par Scale (Koyama / Daizenshuu / Sobre)              */
/* -------------------------------------------------------------------------- */

function KoyamaInfiniteHierarchyDiagram({
  targetLabel,
  topSublabel,
  extraOrbitLabel,
}: {
  targetLabel: string;
  topSublabel: string;
  extraOrbitLabel?: string;
}) {
  const rungs = [
    {
      y: 374,
      tag: "D₃ · MONDE DES VIVANTS (Espace Infini ∞ + Humains 3D)",
      color: "#10b981",
      bg: "#064e3b",
    },
    {
      y: 332,
      tag: "D₄ · Dimension supérieure (cloison infranchissable)",
      color: "#38bdf8",
      bg: "#0c4a6e",
    },
    { y: 290, tag: "D₅ · Dimension supérieure (相即相入)", color: "#60a5fa", bg: "#1e3a8a" },
    { y: 248, tag: "Dₙ … Empilement infini (無限の階層)", color: "#818cf8", bg: "#312e81" },
    {
      y: 206,
      tag: "D∞ · Sommet de la hiérarchie dimensionnelle infinie",
      color: "#a78bfa",
      bg: "#4c1d95",
    },
  ];

  return (
    <g>
      <text x={360} y={32} textAnchor="middle" fill="#e9d5ff" fontSize="11" fontWeight="800">
        MODÈLE TAKAO KOYAMA · TRANSCENDANCE DE LA HIÉRARCHIE INFINIE (1-A / LOW OUTER)
      </text>

      {/* Échelle de dimensions infinies en bas */}
      {rungs.map((r, i) => (
        <g key={r.tag}>
          <rect
            x={85 - i * 6}
            y={r.y}
            width={550 + i * 12}
            height={30}
            rx={7}
            fill={r.bg}
            fillOpacity="0.45"
            stroke={r.color}
            strokeWidth="1.5"
          />
          <text
            x={360}
            y={r.y + 19}
            textAnchor="middle"
            fill="#f8fafc"
            fontSize="10"
            fontWeight="700"
          >
            {r.tag}
          </text>
        </g>
      ))}

      {/* Mur de transcendance au-dessus de D∞ */}
      <line
        x1={45}
        y1={174}
        x2={675}
        y2={174}
        stroke="#f59e0b"
        strokeWidth="3"
        strokeDasharray="8 5"
      />
      <LabelPill
        x={360}
        y={174}
        text="SAUT QUALITATIF · AU-DELÀ DE D∞ (無限の階層)"
        color="#fef08a"
        bg="#451a03"
        border="#f59e0b"
        fontSize={9.5}
      />

      {/* Trône au-dessus de toute la hiérarchie infinie */}
      <ellipse
        cx={360}
        cy={104}
        rx={265}
        ry={46}
        fill="#581c87"
        fillOpacity="0.42"
        stroke="#c084fc"
        strokeWidth="2.4"
      />
      <text x={360} y={78} textAnchor="middle" fill="#f3e8ff" fontSize="11.5" fontWeight="800">
        {targetLabel} (∞ INFINI · HORS HIÉRARCHIE D∞)
      </text>
      <text x={360} y={136} textAnchor="middle" fill="#d8b4fe" fontSize="9.5">
        {topSublabel}
      </text>

      {extraOrbitLabel ? (
        <g>
          <circle
            cx={610}
            cy={95}
            r={44}
            fill="#78350f"
            fillOpacity="0.48"
            stroke="#fbbf24"
            strokeWidth="2.2"
          />
          <DragonBallMarker x={610} y={98} label={extraOrbitLabel} />
        </g>
      ) : (
        <DragonBallMarker x={360} y={108} label={targetLabel} />
      )}
    </g>
  );
}

function ScaleSceneRenderer({
  blueprint,
  activeScaleMode,
  current,
}: {
  blueprint: LocationScaleBlueprint;
  activeScaleMode: LocationScaleMode;
  current: GpsLocationPeer;
}) {
  const kind = blueprint.sceneKind;
  const modeId = activeScaleMode.id;

  // 1) L'AUTRE MONDE & SES SOUS-ZONES (3 diagrammes radicalement différents)
  if (kind.startsWith("afterlife-")) {
    if (modeId === "afterlife-koyama") {
      return (
        <KoyamaInfiniteHierarchyDiagram
          targetLabel={current.name}
          topSublabel="Paradis (∞) + Enfer (∞) · Aucune limite dimensionnelle mortelle"
        />
      );
    }

    if (modeId === "afterlife-daizenshuu") {
      return (
        <g>
          <text x={360} y={32} textAnchor="middle" fill="#c7d2fe" fontSize="11" fontWeight="800">
            LECTURE DAIZENSHUU · TRANSCENDANCE DIMENSIONNELLE (5-D / LOW 1-C)
          </text>

          {/* Plan 3D aplati en perspective (tranche plate) */}
          <polygon
            points="95,355 215,295 625,295 505,355"
            fill="#0c4a6e"
            fillOpacity="0.48"
            stroke="#38bdf8"
            strokeWidth="2"
          />
          <text x={360} y={330} textAnchor="middle" fill="#bae6fd" fontSize="10.5" fontWeight="700">
            PLAN 3D+1 APLATI : MONDE DES VIVANTS (∞) + TEMPS LINÉAIRE T₁
          </text>
          <LabelPill
            x={175}
            y={385}
            text="Humains 3D (0 épaisseur en 5-D)"
            color="#6ee7b7"
            bg="#064e3b"
            border="#10b981"
            fontSize={9.5}
          />

          {/* Flèches d'élévation axe supérieur */}
          <line
            x1={230}
            y1={288}
            x2={230}
            y2={225}
            stroke="#fbbf24"
            strokeWidth="2.5"
            strokeDasharray="4 3"
          />
          <line
            x1={490}
            y1={288}
            x2={490}
            y2={225}
            stroke="#fbbf24"
            strokeWidth="2.5"
            strokeDasharray="4 3"
          />
          <LabelPill
            x={360}
            y={258}
            text="AXE SUPÉRIEUR (Daizenshuu 4 pl. 17 · SEG pl. 59 : sans temps)"
            color="#fef08a"
            bg="#451a03"
            border="#fbbf24"
            fontSize={9.5}
          />

          {/* Volume 5-D englobant au-dessus */}
          <rect
            x={95}
            y={56}
            width={530}
            height={165}
            rx={16}
            fill="#312e81"
            fillOpacity="0.45"
            stroke="#818cf8"
            strokeWidth="2.4"
          />
          <text x={360} y={84} textAnchor="middle" fill="#e0e7ff" fontSize="11.5" fontWeight="800">
            VOLUME SUPÉRIEUR 5-D · L&apos;AUTRE MONDE (∞ INFINI)
          </text>
          <text x={360} y={104} textAnchor="middle" fill="#a5b4fc" fontSize="9.5">
            Englobe l&apos;infini 3D comme une simple tranche · Sans concept de temps mortel
          </text>
          <DragonBallMarker x={360} y={156} label={current.name} />
        </g>
      );
    }

    // Mode Sobre : Preuve visuelle des infinités (Univers ∞ = Paradis ∞ = Enfer ∞ ⊂ Autre Monde ∞)
    return (
      <g>
        <text x={360} y={32} textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="800">
          PREUVE DES INFINITÉS (SOBRE · HIGH 3-A / LOW 2-C)
        </text>

        {/* Gauche : Monde Vivant ∞ */}
        <rect
          x={42}
          y={76}
          width={210}
          height={240}
          rx={14}
          fill="#0c4a6e"
          fillOpacity="0.35"
          stroke="#38bdf8"
          strokeWidth="2"
        />
        <text x={147} y={104} textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="800">
          UNIVERS MORTEL = ∞
        </text>
        <text x={147} y={124} textAnchor="middle" fill="#bae6fd" fontSize="9.5">
          Daizenshuu 4 pl. 19–20, 53
        </text>
        <text x={147} y={168} textAnchor="middle" fill="#38bdf8" fontSize="34" fontWeight="900">
          ∞
        </text>
        <HumanCardBox
          x={58}
          y={200}
          w={178}
          h={96}
          title="TERRE (1,7 M)"
          sub1="Dans Galaxie Nord"
          sub2="Univers infini (High 3-A)"
        />

        {/* Pont d'équivalence */}
        <path d="M 260 195 L 330 195" stroke="#fbbf24" strokeWidth="3" />
        <LabelPill
          x={295}
          y={168}
          text="TAILLE ="
          color="#fef08a"
          bg="#451a03"
          border="#fbbf24"
          fontSize={9.5}
        />

        {/* Droite : Autre Monde ∞ contenant Paradis ∞ + Enfer ∞ */}
        <rect
          x={338}
          y={58}
          width={342}
          height={315}
          rx={16}
          fill="#312e81"
          fillOpacity="0.4"
          stroke="#818cf8"
          strokeWidth="2.4"
        />
        <text x={509} y={84} textAnchor="middle" fill="#e0e7ff" fontSize="11" fontWeight="800">
          AUTRE MONDE = INFINI (∞) ENGLOBANT
        </text>

        {/* Paradis ∞ */}
        <rect
          x={360}
          y={102}
          width={145}
          height={82}
          rx={10}
          fill="#4338ca"
          fillOpacity="0.45"
          stroke="#a5b4fc"
        />
        <text x={432} y={128} textAnchor="middle" fill="#e0e7ff" fontSize="10" fontWeight="800">
          PARADIS = ∞
        </text>
        <text x={432} y={148} textAnchor="middle" fill="#c7d2fe" fontSize="8.8">
          Taille de l&apos;Univers
        </text>
        <text x={432} y={166} textAnchor="middle" fill="#a5b4fc" fontSize="8.5">
          (Daizenshuu 7, pl. 222)
        </text>

        {/* Enfer ∞ */}
        <rect
          x={520}
          y={102}
          width={142}
          height={82}
          rx={10}
          fill="#7f1d1d"
          fillOpacity="0.4"
          stroke="#f87171"
        />
        <text x={591} y={128} textAnchor="middle" fill="#fecaca" fontSize="10" fontWeight="800">
          ENFER = ∞
        </text>
        <text x={591} y={148} textAnchor="middle" fill="#fca5a5" fontSize="8.8">
          Taille de l&apos;Univers
        </text>
        <text x={591} y={166} textAnchor="middle" fill="#fca5a5" fontSize="8.5">
          (DBZ ép. 269, 00:13:30)
        </text>

        {/* Sous-zones & Balise */}
        <LabelPill
          x={509}
          y={214}
          text="Enma + Route du Serpent (1 000 000 km) + Planète Kaiō (10 G)"
          color="#fde68a"
          bg="#1e1b4b"
          border="#fbbf24"
          fontSize={9}
        />
        <DragonBallMarker x={509} y={295} label={current.name} />
      </g>
    );
  }

  // 2) DOMAINE DIVIN & MACROCOSME (3 diagrammes radicalement différents)
  if (kind.startsWith("divine-")) {
    const isKaioshin = kind === "divine-kaioshin";
    if (modeId === "divine-koyama") {
      return (
        <KoyamaInfiniteHierarchyDiagram
          targetLabel="AUTRE MONDE (1-A)"
          topSublabel="Globe Macrocosmique complet au-dessus de D∞"
          extraOrbitLabel={isKaioshin ? "Kaiōshinkai (1-A+)" : current.name}
        />
      );
    }

    if (modeId === "divine-5d-6d") {
      return (
        <g>
          <text x={360} y={32} textAnchor="middle" fill="#fcd34d" fontSize="11" fontWeight="800">
            ARCHITECTURE DAIZENSHUU · STRATES DIMENSIONNELLES (5-D / 6-D)
          </text>
          {/* Escalier de 4 plans */}
          <rect
            x={70}
            y={325}
            width={580}
            height={58}
            rx={10}
            fill="#064e3b"
            fillOpacity="0.35"
            stroke="#10b981"
          />
          <text x={360} y={358} textAnchor="middle" fill="#a7f3d0" fontSize="10.5" fontWeight="700">
            STRATE 1 · MONDE DES VIVANTS (3D+1 INFINI ∞) + HUMAINS 3D
          </text>

          <rect
            x={95}
            y={242}
            width={530}
            height={62}
            rx={10}
            fill="#312e81"
            fillOpacity="0.45"
            stroke="#818cf8"
          />
          <text x={360} y={276} textAnchor="middle" fill="#e0e7ff" fontSize="10.5" fontWeight="700">
            STRATE 2 · AUTRE MONDE (5-D · LOW 1-C · PARADIS ∞ &amp; ENFER ∞)
          </text>

          <rect
            x={120}
            y={156}
            width={480}
            height={64}
            rx={10}
            fill="#78350f"
            fillOpacity="0.42"
            stroke="#f59e0b"
          />
          <text x={360} y={190} textAnchor="middle" fill="#fef3c7" fontSize="10.5" fontWeight="700">
            STRATE 3 · ENVELOPPE MACROCOSME U7 (SPATIALISATION GLOBALE)
          </text>

          <rect
            x={160}
            y={64}
            width={400}
            height={68}
            rx={12}
            fill="#9a3412"
            fillOpacity="0.45"
            stroke="#fb923c"
            strokeWidth="2.2"
          />
          <text x={360} y={88} textAnchor="middle" fill="#ffedd5" fontSize="10.5" fontWeight="800">
            STRATE 4 · KAIŌSHINKAI (6-D · 1-C · ORBITE EXTERNE)
          </text>
          <DragonBallMarker x={360} y={114} label={current.name} />
        </g>
      );
    }

    // Mode Sobre : Écorché Sphérique Daizenshuu 4 (Vivant ∞ + Au-delà ∞ + Orbite 1/10e)
    return (
      <g>
        <text x={360} y={32} textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="800">
          ÉCORCHÉ MACROCOSME (DAIZENSHUU 4 PL. 71–72 · CONTINUUMS ∞)
        </text>
        <circle
          cx={265}
          cy={225}
          r={155}
          fill="#1e1b4b"
          fillOpacity="0.35"
          stroke="#818cf8"
          strokeWidth="2.4"
        />
        <line
          x1={110}
          y1={225}
          x2={420}
          y2={225}
          stroke="#fbbf24"
          strokeWidth="2.2"
          strokeDasharray="5 4"
        />
        <text x={265} y={145} textAnchor="middle" fill="#c7d2fe" fontSize="11" fontWeight="800">
          AUTRE MONDE (∞)
        </text>
        <text x={265} y={165} textAnchor="middle" fill="#a5b4fc" fontSize="9.5">
          Paradis ∞ · Enfer ∞
        </text>
        <text x={265} y={275} textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="800">
          MONDE VIVANT (∞)
        </text>
        <text x={265} y={295} textAnchor="middle" fill="#bae6fd" fontSize="9.5">
          4 Galaxies ∞ · Terre 3D
        </text>

        <circle
          cx={560}
          cy={145}
          r={62}
          fill="#78350f"
          fillOpacity="0.4"
          stroke="#f59e0b"
          strokeWidth="2.2"
        />
        <text x={560} y={115} textAnchor="middle" fill="#fde68a" fontSize="10" fontWeight="800">
          KAIŌSHINKAI
        </text>
        <text x={560} y={133} textAnchor="middle" fill="#fcd34d" fontSize="9">
          ~1/10e du globe
        </text>
        <DragonBallMarker
          x={isKaioshin ? 560 : kind === "divine-beerus" ? 545 : 265}
          y={isKaioshin ? 158 : kind === "divine-beerus" ? 265 : 225}
          label={current.name}
        />
      </g>
    );
  }

  // 3) MONDE DES VIVANTS & PLANÈTES U7 (3 diagrammes distincts)
  if (kind === "living-planet" || kind === "living-galaxies") {
    if (modeId === "high-3a-infinite") {
      return (
        <g>
          <text x={360} y={32} textAnchor="middle" fill="#fb923c" fontSize="11" fontWeight="800">
            ESPACE INFINI DU MONDE DES VIVANTS (HIGH 3-A · DAIZENSHUU 4 &amp; 7)
          </text>
          {[175, 130, 85].map((r, i) => (
            <circle
              key={r}
              cx={360}
              cy={225}
              r={r}
              fill="none"
              stroke="#fb923c"
              strokeOpacity={0.35 + i * 0.2}
              strokeWidth="2"
              strokeDasharray="8 5"
            />
          ))}
          <text x={580} y={130} fill="#fdba74" fontSize="22" fontWeight="900">
            ∞ →
          </text>
          <text x={115} y={345} fill="#fdba74" fontSize="22" fontWeight="900">
            ← ∞
          </text>
          <LabelPill
            x={360}
            y={76}
            text="Galaxies en nombre infini dans un espace infini"
            color="#ffedd5"
            bg="#7c2d12"
            border="#fb923c"
            fontSize={10}
          />
          <HumanCardBox
            x={45}
            y={100}
            w={175}
            h={90}
            title="TERRE (12 742 KM)"
            sub1="Planète finie"
            sub2="Dans l'espace ∞"
          />
          <DragonBallMarker x={360} y={225} label={current.name} />
        </g>
      );
    }

    if (modeId === "low-2c-spacetime") {
      return (
        <g>
          <text x={360} y={32} textAnchor="middle" fill="#a5b4fc" fontSize="11" fontWeight="800">
            CONTINUUM ESPACE-TEMPS 3D+1 (LOW 2-C)
          </text>
          <rect
            x={80}
            y={80}
            width={560}
            height={270}
            rx={18}
            fill="#0c4a6e"
            fillOpacity="0.32"
            stroke="#818cf8"
            strokeWidth="2.4"
          />
          <line x1={120} y1={285} x2={600} y2={285} stroke="#fbbf24" strokeWidth="3" />
          <LabelPill
            x={360}
            y={285}
            text="AXE TEMPOREL PROPRE (T₁) · CONTINUUM COMPLET"
            color="#fef08a"
            bg="#451a03"
            border="#fbbf24"
            fontSize={9.5}
          />
          <HumanCardBox
            x={105}
            y={120}
            w={195}
            h={105}
            title="TERRE (HUMAINS 3D)"
            sub1="1 G · Temps T₁"
            sub2="Même continuum"
          />
          <DragonBallMarker x={485} y={175} label={current.name} />
        </g>
      );
    }

    return (
      <g>
        <HumanCardBox
          x={48}
          y={145}
          w={200}
          h={130}
          title="TERRE (HUMAINS 3D)"
          sub1="Galaxie Nord · 1 G"
          sub2="Fusées impuissantes"
        />
        <path d="M 260 210 L 420 210" stroke="#38bdf8" strokeWidth="3" strokeDasharray="7 4" />
        <LabelPill
          x={340}
          y={185}
          text="ANNÉES-LUMIÈRE (3D)"
          color="#bae6fd"
          bg="#0c4a6e"
          border="#38bdf8"
          fontSize={9.5}
        />
        <circle
          cx={545}
          cy={210}
          r={115}
          fill="#0c4a6e"
          fillOpacity="0.35"
          stroke="#38bdf8"
          strokeWidth="2.4"
        />
        <text x={545} y={125} textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="800">
          {blueprint.sectorCode}
        </text>
        <text x={545} y={145} textAnchor="middle" fill="#e2e8f0" fontSize="9.5">
          {blueprint.gravityLabel}
        </text>
        <DragonBallMarker x={545} y={225} label={current.name} />
      </g>
    );
  }

  // 4) ROYAUME DES DÉMONS & POCHES DIMENSIONNELLES
  if (kind === "pocket-makai") {
    if (modeId === "rymus-koyama") {
      return (
        <KoyamaInfiniteHierarchyDiagram
          targetLabel="DAI MAKAI + COSMOGONIE RYMUS (1-A+)"
          topSublabel="Origine primordiale antérieure aux 12 Macrocosmes (Daima ép. 10)"
        />
      );
    }
    if (modeId === "rymus-daizenshuu") {
      return (
        <g>
          <text x={360} y={32} textAnchor="middle" fill="#fdba74" fontSize="11" fontWeight="800">
            COSMOGONIE DAIMA (ÉP. 10) · RYMUS ENGENDRE LES 12 MACROCOSMES
          </text>
          <rect
            x={60}
            y={85}
            width={220}
            height={240}
            rx={16}
            fill="#4c0519"
            fillOpacity="0.45"
            stroke="#f43f5e"
            strokeWidth="2.4"
          />
          <text x={170} y={115} textAnchor="middle" fill="#fda4af" fontSize="11" fontWeight="800">
            DAI MAKAI PRIMORDIAL
          </text>
          <text x={170} y={136} textAnchor="middle" fill="#fecdd3" fontSize="9.5">
            3 Mondes Démoniaques
          </text>
          <DragonBallMarker x={170} y={220} label="Dai Makai" />

          <path d="M 290 205 L 405 205" stroke="#fbbf24" strokeWidth="3" />
          <LabelPill
            x={347}
            y={180}
            text="WARP-SAMA / RYMUS"
            color="#fef08a"
            bg="#451a03"
            border="#fbbf24"
            fontSize={9.5}
          />

          <rect
            x={415}
            y={85}
            width={250}
            height={240}
            rx={16}
            fill="#312e81"
            fillOpacity="0.38"
            stroke="#818cf8"
            strokeWidth="2"
          />
          <text x={540} y={118} textAnchor="middle" fill="#c7d2fe" fontSize="11" fontWeight="800">
            12 MACROCOSMES (U1–U12)
          </text>
          <HumanCardBox
            x={445}
            y={155}
            w={190}
            h={115}
            title="UNIVERS EXTERNES"
            sub1="Créés après le Makai"
            sub2="Incluant Terre 3D (U7)"
          />
        </g>
      );
    }
  }

  if (kind === "pocket-time-chamber") {
    if (modeId === "separate-spacetime") {
      return (
        <g>
          <text x={360} y={32} textAnchor="middle" fill="#fdba74" fontSize="11" fontWeight="800">
            ESPACE-TEMPS SÉPARÉ (LOW 2-C · RUPTURE PAR CRI DIMENSIONNEL)
          </text>
          <HumanCardBox
            x={50}
            y={150}
            w={200}
            h={125}
            title="TERRE / SANCTUAIRE"
            sub1="Axe temporel T₁ (1×)"
            sub2="1 G"
          />
          <circle
            cx={500}
            cy={220}
            r={135}
            fill="#ffffff"
            fillOpacity="0.08"
            stroke="#fb923c"
            strokeWidth="2.5"
            strokeDasharray="8 4"
          />
          <text x={500} y={120} textAnchor="middle" fill="#fed7aa" fontSize="11" fontWeight="800">
            CONTINUUM ISOLÉ (T₂ = 365×)
          </text>
          <LabelPill
            x={340}
            y={220}
            text="BRÈCHE KI (SUPER BUU)"
            color="#fecaca"
            bg="#7f1d1d"
            border="#f87171"
            fontSize={9.5}
          />
          <DragonBallMarker x={500} y={230} label="Salle Esprit & Temps" />
        </g>
      );
    }

    return (
      <g>
        <HumanCardBox
          x={50}
          y={145}
          w={215}
          h={140}
          title="SANCTUAIRE (TERRE 3D)"
          sub1="Horloge : 1 JOUR passe"
          sub2="Gravité : 1 G"
        />
        <polygon
          points="325,215 352,160 379,215 352,270"
          fill="#881337"
          stroke="#f43f5e"
          strokeWidth="2.5"
        />
        <LabelPill
          x={352}
          y={294}
          text="PORTE 365×"
          color="#fda4af"
          bg="#4c0519"
          border="#f43f5e"
          fontSize={10}
        />
        <rect
          x={415}
          y={95}
          width={255}
          height={235}
          rx={18}
          fill="#ffffff"
          fillOpacity="0.09"
          stroke="#f43f5e"
          strokeWidth="2.4"
          strokeDasharray="7 4"
        />
        <text x={542} y={128} textAnchor="middle" fill="#fda4af" fontSize="11" fontWeight="800">
          ÉTENDUE BLANCHE INFINIE (∞)
        </text>
        <text x={542} y={150} textAnchor="middle" fill="#f8fafc" fontSize="10.5" fontWeight="700">
          Horloge : 1 AN passe (365×)
        </text>
        <text x={542} y={170} textAnchor="middle" fill="#cbd5e1" fontSize="9.5">
          Gravité 10 G
        </text>
        <DragonBallMarker x={542} y={245} label="Salle Esprit & Temps" />
      </g>
    );
  }

  // 5) PALAIS DE ZENO & MONDE DU VIDE
  if (kind === "multiverse-zeno" || kind === "multiverse-void") {
    if (modeId === "void-koyama") {
      return (
        <KoyamaInfiniteHierarchyDiagram
          targetLabel={current.name}
          topSublabel="Sommet absolu au-dessus de 12 hiérarchies dimensionnelles infinies (1-A+)"
        />
      );
    }

    if (kind === "multiverse-zeno") {
      return (
        <g>
          <ellipse
            cx={360}
            cy={98}
            rx={130}
            ry={44}
            fill="#7e22ce"
            fillOpacity="0.42"
            stroke="#e9d5ff"
            strokeWidth="2.4"
          />
          <DragonBallMarker x={360} y={98} label="Palais de Zeno" />
          <text x={360} y={185} textAnchor="middle" fill="#d8b4fe" fontSize="11" fontWeight="800">
            12 MACROCOSMES (
            {modeId === "multiverse-daizenshuu" ? "5-D / 6-D CHACUN" : "CHACUN INFINI ∞"})
          </text>
          {Array.from({ length: 12 }).map((_, i) => {
            const row = i < 6 ? 0 : 1;
            const col = i % 6;
            const ux = 140 + col * 88;
            const uy = 240 + row * 78;
            const isU7 = i === 6;
            return (
              <g key={i}>
                <circle
                  cx={ux}
                  cy={uy}
                  r={isU7 ? 24 : 20}
                  fill={isU7 ? "#065f46" : "#581c87"}
                  fillOpacity="0.55"
                  stroke={isU7 ? "#10b981" : "#c084fc"}
                  strokeWidth="1.8"
                />
                <text
                  x={ux}
                  y={uy + 4}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="800"
                >
                  U{i + 1}
                </text>
              </g>
            );
          })}
          <LabelPill
            x={140}
            y={366}
            text="Terre 3D (dans U7)"
            color="#6ee7b7"
            bg="#064e3b"
            border="#10b981"
            fontSize={9.5}
          />
        </g>
      );
    }

    // Monde du Vide
    return (
      <g>
        <rect
          x={45}
          y={115}
          width={205}
          height={195}
          rx={14}
          fill="#3b0764"
          fillOpacity="0.35"
          stroke="#c084fc"
          strokeWidth="2"
        />
        <text x={147} y={145} textAnchor="middle" fill="#e9d5ff" fontSize="10.5" fontWeight="800">
          12 UNIVERS (ESPACE + TEMPS)
        </text>
        <HumanCardBox
          x={60}
          y={168}
          w={175}
          h={115}
          title="TERRE & UNIVERS"
          sub1="Temps & Espace 3D/4D"
          sub2="Laissés à l'extérieur"
        />
        <ellipse
          cx={485}
          cy={220}
          rx={180}
          ry={135}
          fill="#581c87"
          fillOpacity="0.25"
          stroke={activeScaleMode.colorHex}
          strokeWidth="2.5"
          strokeDasharray="8 5"
        />
        <text x={485} y={116} textAnchor="middle" fill="#f0abfc" fontSize="11.5" fontWeight="800">
          MONDE DU VIDE (∞ · 0 TEMPS · 0 ESPACE)
        </text>
        <DragonBallMarker x={485} y={225} label={current.name} />
      </g>
    );
  }

  // 6) AUTRE UNIVERS U6
  if (kind === "other-universe") {
    return (
      <g>
        <circle
          cx={175}
          cy={220}
          r={120}
          fill="#064e3b"
          fillOpacity="0.2"
          stroke="#10b981"
          strokeWidth="2"
        />
        <text x={175} y={120} textAnchor="middle" fill="#6ee7b7" fontSize="12" fontWeight="800">
          UNIVERS 7 (∞)
        </text>
        <HumanCardBox
          x={85}
          y={165}
          w={180}
          h={105}
          title="TERRE (HUMAINS 3D)"
          sub1="Espace-temps U7"
          sub2="Vaisseaux bloqués ici"
        />
        <line
          x1={360}
          y1={55}
          x2={360}
          y2={385}
          stroke="#06b6d4"
          strokeWidth="4"
          strokeDasharray="8 5"
        />
        <LabelPill
          x={360}
          y={220}
          text="PAROI INTER-UNIVERS"
          color="#cffafe"
          bg="#083344"
          border="#22d3ee"
          fontSize={10}
        />
        <circle
          cx={545}
          cy={220}
          r={120}
          fill="#164e63"
          fillOpacity="0.28"
          stroke="#06b6d4"
          strokeWidth="2.4"
        />
        <text x={545} y={120} textAnchor="middle" fill="#67e8f9" fontSize="12" fontWeight="800">
          UNIVERS 6 (∞ JUMEAU)
        </text>
        <DragonBallMarker x={545} y={225} label={current.name} />
      </g>
    );
  }

  // 7) TERRESTRE VERTICAL & LOCAL (Terre 3D)
  if (kind === "terrestrial-vertical") {
    const isSanctuary = current.slug === "sanctuaire-de-dieu";
    return (
      <g>
        <HumanCardBox
          x={55}
          y={288}
          w={215}
          h={105}
          title="SOL 0 M · TERRE SACRÉE"
          sub1="Humains 3D (Upa, Bora)"
          sub2="1 G · Air dense"
        />
        <rect
          x={352}
          y={120}
          width={16}
          height={240}
          fill="#047857"
          stroke="#34d399"
          strokeWidth="1.5"
        />
        <ellipse
          cx={360}
          cy={225}
          rx={48}
          ry={14}
          fill="#065f46"
          stroke="#34d399"
          strokeWidth="1.8"
        />
        <LabelPill
          x={505}
          y={225}
          text="Tour Karin (Mi-hauteur)"
          color="#a7f3d0"
          bg="#064e3b"
          border="#34d399"
          fontSize={10}
        />
        <line x1={360} y1={210} x2={360} y2={112} stroke="#ef4444" strokeWidth="4" />
        <ellipse
          cx={360}
          cy={104}
          rx={110}
          ry={24}
          fill="#0f766e"
          fillOpacity="0.6"
          stroke="#5eead4"
          strokeWidth="2"
        />
        <LabelPill
          x={545}
          y={104}
          text="Sanctuaire de Dieu (Stratosphère)"
          color="#ccfbf1"
          bg="#134e4a"
          border="#5eead4"
          fontSize={9.5}
        />
        <DragonBallMarker x={360} y={isSanctuary ? 104 : 225} label={current.name} />
      </g>
    );
  }

  if (modeId === "planet-anchor") {
    return (
      <g>
        <circle
          cx={230}
          cy={220}
          r={140}
          fill="#0369a1"
          fillOpacity="0.28"
          stroke="#38bdf8"
          strokeWidth="2.2"
        />
        <text x={230} y={105} textAnchor="middle" fill="#7dd3fc" fontSize="11.5" fontWeight="800">
          PLANÈTE TERRE (12 742 KM)
        </text>
        <DragonBallMarker x={235} y={215} label={current.name} />
        <HumanCardBox
          x={420}
          y={155}
          w={245}
          h={130}
          title="ANCRAGE 3D TERRESTRE"
          sub1="Contenu sur 1 seule planète"
          sub2="Dans Univers Vivant ∞"
        />
      </g>
    );
  }

  return (
    <g>
      <HumanCardBox
        x={55}
        y={145}
        w={215}
        h={145}
        title="HUMAIN 3D (ÉTALON 1:1)"
        sub1="Taille : 1,7 m · Gravité : 1 G"
        sub2="Temps linéaire : 1 sec = 1 sec"
      />
      <line x1={282} y1={218} x2={365} y2={218} stroke={activeScaleMode.colorHex} strokeWidth="3" />
      <LabelPill
        x={324}
        y={194}
        text={activeScaleMode.visualStyle === "planetary" ? "SOUFFLE KI" : "ÉCHELLE 1:1"}
        color="#ffffff"
        bg="#1e293b"
        border={activeScaleMode.colorHex}
        fontSize={9.5}
      />
      <rect
        x={378}
        y={115}
        width={285}
        height={205}
        rx={16}
        fill="#064e3b"
        fillOpacity="0.22"
        stroke={activeScaleMode.colorHex}
        strokeWidth="2.2"
      />
      <text x={520} y={142} textAnchor="middle" fill="#a7f3d0" fontSize="11.5" fontWeight="800">
        {blueprint.terrainTag.toUpperCase()}
      </text>
      <text x={520} y={162} textAnchor="middle" fill="#cbd5e1" fontSize="10">
        {blueprint.secondaryTag} · {blueprint.gravityLabel}
      </text>
      <DragonBallMarker x={520} y={235} label={current.name} />
    </g>
  );
}
