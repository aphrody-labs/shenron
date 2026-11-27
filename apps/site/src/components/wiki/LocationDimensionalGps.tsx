"use client";
// SPDX-License-Identifier: Apache-2.0

/**
 * LocationDimensionalGps — Infographie GPS interactive & intuitive (style Dragon Ball).
 *
 * Chaque fiche lieu affiche une carte claire centrée sur son échelle :
 *  - Schémas visuels lisibles dès le premier coup d'œil (comparaison 3D Humain vs Cible)
 *  - Boutons de scale interactifs directement sur la carte (ex. 4D Transcendant vs Low 2-C vs Low Outer)
 *    qui modifient réellement le diagramme pour illustrer chaque lecture
 *  - Caméra GPS (Zoom -, Zoom +, Vue 100%, glisser-déposer)
 *  - Diaporama explicatif + légende adaptée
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

  // Centrage propre autour du milieu du canvas (720×420)
  const cx = 360;
  const cy = 210;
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
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/80 px-3.5 py-2.5">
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
                            boxShadow: `0 0 12px ${mode.colorHex}35`,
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

          {/* Canvas SVG clair et aéré (720×420) */}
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
              viewBox="0 0 720 420"
              role="img"
              aria-label={`Carte cosmologique GPS situant ${current.name}`}
              className="h-[330px] w-full cursor-grab select-none active:cursor-grabbing sm:h-[395px]"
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
                height="420"
                fill={activeScaleMode.visualStyle === "low-outer" ? "#070312" : "#04080f"}
              />
              {activeScaleMode.visualStyle !== "low-outer" && (
                <rect width="720" height="420" fill="url(#db-radar-grid)" />
              )}

              {/* Coins Scouter discrets */}
              <g opacity="0.32" stroke="#22c55e" strokeWidth="1.2" fill="none">
                <path d="M 14 44 L 14 14 L 44 14" />
                <path d="M 706 44 L 706 14 L 676 14" />
                <path d="M 14 376 L 14 406 L 44 406" />
                <path d="M 706 376 L 706 406 L 676 406" />
              </g>

              <g
                transform={`translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${zoom})`}
                style={{ transition: dragRef.current ? "none" : "transform 280ms ease-out" }}
              >
                <IntuitiveScaleGraphic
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

          {/* Étapes rapides */}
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
/*  Composants graphiques réutilisables (lisibles sans chevauchement)         */
/* -------------------------------------------------------------------------- */

function LabelPill({
  x,
  y,
  text,
  color = "#ffffff",
  bg = "rgba(6, 10, 18, 0.92)",
  border = "rgba(255,255,255,0.22)",
  fontSize = 10.5,
}: {
  x: number;
  y: number;
  text: string;
  color?: string;
  bg?: string;
  border?: string;
  fontSize?: number;
}) {
  const w = Math.max(64, text.length * (fontSize * 0.58) + 18);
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
        strokeWidth="1"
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
      <circle cx={x} cy={y} r={28} fill="url(#db-ki-glow)" />
      <circle
        cx={x}
        cy={y}
        r={18}
        fill="none"
        stroke="#fb923c"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      >
        <animate attributeName="r" values="14;23;14" dur="2.5s" repeatCount="indefinite" />
        <animate
          attributeName="opacity"
          values="0.9;0.25;0.9"
          dur="2.5s"
          repeatCount="indefinite"
        />
      </circle>
      <circle cx={x} cy={y} r={9} fill="url(#db-dragonball)" stroke="#fef08a" strokeWidth="1.2" />
      <circle cx={x - 2.5} cy={y - 2} r="1.2" fill="#991b1b" />
      <circle cx={x + 2.5} cy={y - 2} r="1.2" fill="#991b1b" />
      <circle cx={x - 2} cy={y + 2.5} r="1.2" fill="#991b1b" />
      <circle cx={x + 2} cy={y + 2.5} r="1.2" fill="#991b1b" />
      <LabelPill
        x={x}
        y={y - 26}
        text={`📍 ${label}`}
        color="#ffffff"
        bg="#c2410c"
        border="#fed7aa"
        fontSize={10}
      />
    </g>
  );
}

function HumanCardBox({
  x,
  y,
  w = 180,
  h = 120,
  title = "HUMAINS 3D (TERRE)",
  sub1 = "Taille : ~1,7 m · Gravité : 1 G",
  sub2 = "Espace 3D (X, Y, Z) + Temps 1×",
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
        rx={12}
        fill="#064e3b"
        fillOpacity="0.28"
        stroke="#10b981"
        strokeWidth="1.8"
      />
      {/* Silhouette humaine claire */}
      <circle cx={x + 28} cy={y + 44} r={7} fill="#6ee7b7" />
      <rect x={x + 22} y={y + 54} width={12} height={22} rx={4} fill="#34d399" />
      <line
        x1={x + 24}
        y1={y + 76}
        x2={x + 22}
        y2={y + 94}
        stroke="#34d399"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <line
        x1={x + 32}
        y1={y + 76}
        x2={x + 34}
        y2={y + 94}
        stroke="#34d399"
        strokeWidth="4"
        strokeLinecap="round"
      />

      <text x={x + 48} y={y + 28} fill="#6ee7b7" fontSize="10.5" fontWeight="800">
        {title}
      </text>
      <text x={x + 48} y={y + 52} fill="#e2e8f0" fontSize="10">
        {sub1}
      </text>
      <text x={x + 48} y={y + 72} fill="#94a3b8" fontSize="9.5">
        {sub2}
      </text>
      {/* Petit repère X/Y/Z */}
      <text x={x + 48} y={y + 98} fill="#34d399" fontSize="9" fontWeight="700">
        REPÈRE 3D · 1:1
      </text>
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/*  Infographies intuitives par lieu et par Scale actif                       */
/* -------------------------------------------------------------------------- */

function IntuitiveScaleGraphic({
  blueprint,
  activeScaleMode,
  current,
}: {
  blueprint: LocationScaleBlueprint;
  activeScaleMode: LocationScaleMode;
  current: GpsLocationPeer;
}) {
  const kind = blueprint.sceneKind;

  // A) L'AUTRE MONDE (4D vs Low 2-C vs Low Outer) — schéma comparatif limpide
  if (kind.startsWith("afterlife-")) {
    if (activeScaleMode.visualStyle === "low-outer") {
      return (
        <g>
          {/* BAS : Grille d'espace-temps mortelle contenue */}
          <rect
            x={80}
            y={255}
            width={560}
            height={128}
            rx={14}
            fill="#0f172a"
            fillOpacity="0.85"
            stroke="#38bdf8"
            strokeWidth="1.8"
          />
          <line x1={110} y1={315} x2={610} y2={315} stroke="#38bdf8" strokeOpacity="0.25" />
          <line x1={360} y1={265} x2={360} y2={375} stroke="#38bdf8" strokeOpacity="0.25" />
          <text x={360} y={278} textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="800">
            PLAN PHYSIQUE &amp; TEMPOREL (3D + TEMPS LINÉAIRE)
          </text>
          <HumanCardBox
            x={105}
            y={292}
            w={225}
            h={78}
            title="HUMAINS 3D · MONDE VIVANT"
            sub1="Soumis aux lois physiques (X, Y, Z, t)"
            sub2="Vieillissement & distances finies"
          />
          <rect x={380} y={295} width={235} height={74} rx={10} fill="#1e293b" stroke="#64748b" />
          <text x={497} y={322} textAnchor="middle" fill="#e2e8f0" fontSize="10.5" fontWeight="700">
            4 GALAXIES &amp; ESPACE-TEMPS MORTEL
          </text>
          <text x={497} y={344} textAnchor="middle" fill="#94a3b8" fontSize="9.5">
            Empiler des dimensions 3D ne suffit pas
          </text>

          {/* BARRIÈRE CONCEPTUELLE */}
          <line
            x1={55}
            y1={222}
            x2={665}
            y2={222}
            stroke="#c084fc"
            strokeWidth="3"
            strokeDasharray="8 5"
          />
          <LabelPill
            x={360}
            y={222}
            text="SEUIL CONCEPTUEL · AU-DELÀ DE L'ESPACE & DU TEMPS MORTELS"
            color="#f3e8ff"
            bg="#581c87"
            border="#c084fc"
            fontSize={10}
          />

          {/* HAUT : Plan hors grille (Low Outer) */}
          <ellipse
            cx={360}
            cy={125}
            rx={275}
            ry={72}
            fill="#4c1d95"
            fillOpacity="0.32"
            stroke="#c084fc"
            strokeWidth="2.4"
          />
          <text x={360} y={82} textAnchor="middle" fill="#e9d5ff" fontSize="12.5" fontWeight="800">
            L&apos;AUTRE MONDE — LECTURE TRANSCENDANTE (LOW OUTER / 1-A)
          </text>
          <text x={360} y={104} textAnchor="middle" fill="#d8b4fe" fontSize="10.5">
            Hors coordonnées spatiales · Sans vieillissement ni temps mortel (Daizenshuu)
          </text>
          <DragonBallMarker x={360} y={148} label={current.name} />
        </g>
      );
    }

    if (activeScaleMode.visualStyle === "macrocosm") {
      return (
        <g>
          {/* Deux bulles d'espace-temps côte à côte (Low 2-C / 2-C) */}
          <circle
            cx={200}
            cy={225}
            r={130}
            fill="#0c4a6e"
            fillOpacity="0.32"
            stroke="#38bdf8"
            strokeWidth="2.2"
          />
          <text x={200} y={120} textAnchor="middle" fill="#7dd3fc" fontSize="11.5" fontWeight="800">
            CONTINUUM 1 : MONDE VIVANT
          </text>
          <text x={200} y={138} textAnchor="middle" fill="#bae6fd" fontSize="9.5">
            Espace 3D + Temps T₁ (4 Galaxies)
          </text>
          <HumanCardBox
            x={110}
            y={160}
            w={180}
            h={105}
            title="TERRE (HUMAINS 3D)"
            sub1="1 G · Temps mortel T₁"
            sub2="Low 2-C si détruit seul"
          />

          <circle
            cx={520}
            cy={225}
            r={130}
            fill="#312e81"
            fillOpacity="0.4"
            stroke="#818cf8"
            strokeWidth="2.4"
          />
          <text x={520} y={120} textAnchor="middle" fill="#c7d2fe" fontSize="11.5" fontWeight="800">
            CONTINUUM 2 : AUTRE MONDE
          </text>
          <text x={520} y={138} textAnchor="middle" fill="#a5b4fc" fontSize="9.5">
            Hémisphère infini + Temps T₂
          </text>
          <DragonBallMarker x={520} y={225} label={current.name} />

          {/* Onde de choc traversant les 2 continuums */}
          <path
            d="M 275 295 Q 360 250 445 295"
            fill="none"
            stroke="#f97316"
            strokeWidth="3"
            strokeDasharray="6 4"
          />
          <LabelPill
            x={360}
            y={365}
            text="1 CONTINUUM = LOW 2-C · LES 2 ENSEMBLE = 2-C (MULTI-UNIVERSEL)"
            color="#fed7aa"
            bg="#7c2d12"
            border="#fb923c"
            fontSize={10}
          />
        </g>
      );
    }

    // Mode par défaut : 4D Transcendant (comparaison claire Bas 3D -> Voile -> Haut 4D avec sous-zones)
    const activeTarget =
      kind === "afterlife-enma"
        ? { x: 200, y: 175 }
        : kind === "afterlife-serpent"
          ? { x: 360, y: 155 }
          : kind === "afterlife-kaio"
            ? { x: 525, y: 135 }
            : kind === "afterlife-heaven"
              ? { x: 360, y: 92 }
              : kind === "afterlife-hell"
                ? { x: 530, y: 205 }
                : { x: 360, y: 135 };

    return (
      <g>
        {/* HAUT : Autre Monde 4D avec ses 5 zones bien lisibles */}
        <rect
          x={55}
          y={46}
          width={610}
          height={196}
          rx={16}
          fill="#1e1b4b"
          fillOpacity="0.45"
          stroke="#818cf8"
          strokeWidth="2.2"
        />
        <text x={360} y={68} textAnchor="middle" fill="#c7d2fe" fontSize="11.5" fontWeight="800">
          L&apos;AUTRE MONDE (4D TRANSCENDANT · HÉMISPHÈRE SUPÉRIEUR INFINI)
        </text>

        {/* Paradis */}
        <LabelPill
          x={360}
          y={92}
          text="Paradis & Grand Kaiō (Taille d'un Univers)"
          color="#e0e7ff"
          bg="#312e81"
          border="#818cf8"
          fontSize={9.5}
        />
        {/* Enma -> Serpent -> Kaiō */}
        <path
          d="M 200 175 Q 280 135 360 155 T 525 135"
          fill="none"
          stroke="#fbbf24"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <LabelPill
          x={200}
          y={182}
          text="Palais d'Enma"
          color="#fde68a"
          bg="#1e1b4b"
          border="#fbbf24"
          fontSize={9.5}
        />
        <LabelPill
          x={360}
          y={162}
          text="Serpent (1 000 000 km)"
          color="#fef08a"
          bg="#1e1b4b"
          border="#fbbf24"
          fontSize={9.5}
        />
        <LabelPill
          x={525}
          y={142}
          text="Planète Kaiō (10 G)"
          color="#bae6fd"
          bg="#1e1b4b"
          border="#38bdf8"
          fontSize={9.5}
        />
        <LabelPill
          x={530}
          y={214}
          text="Enfer (sous nuages)"
          color="#fecaca"
          bg="#450a0a"
          border="#f87171"
          fontSize={9.5}
        />

        {/* BARRIÈRE 3D -> 4D */}
        <line x1={40} y1={262} x2={680} y2={262} stroke="#fbbf24" strokeWidth="3" />
        <LabelPill
          x={360}
          y={262}
          text="FRONTIÈRE 3D → 4D · INACCESSIBLE EN FUSÉE (MORT / KAI KAI)"
          color="#fef08a"
          bg="#451a03"
          border="#fbbf24"
          fontSize={10}
        />

        {/* BAS : Monde 3D des Humains */}
        <HumanCardBox
          x={80}
          y={288}
          w={270}
          h={96}
          title="MONDE DES VIVANTS (3D)"
          sub1="Humains 1,7 m · Gravité 1 G"
          sub2="Temps linéaire · Vieillissement normal"
        />
        <rect
          x={375}
          y={288}
          width={265}
          height={96}
          rx={12}
          fill="#0f172a"
          fillOpacity="0.8"
          stroke="#475569"
        />
        <text x={507} y={316} textAnchor="middle" fill="#f8fafc" fontSize="10.5" fontWeight="700">
          POURQUOI 4D TRANSCENDANT ?
        </text>
        <text x={507} y={338} textAnchor="middle" fill="#cbd5e1" fontSize="9.5">
          • Au-dessus de l&apos;espace 3D des vivants
        </text>
        <text x={507} y={356} textAnchor="middle" fill="#cbd5e1" fontSize="9.5">
          • Aucun vieillissement (temps supérieur)
        </text>
        <text x={507} y={374} textAnchor="middle" fill="#cbd5e1" fontSize="9.5">
          • Étendue infinie selon Daizenshuu 7
        </text>

        <DragonBallMarker x={activeTarget.x} y={activeTarget.y} label={current.name} />
      </g>
    );
  }

  // B) TERRESTRE VERTICAL (Tour Karin / Sanctuaire de Dieu)
  if (kind === "terrestrial-vertical") {
    const isSanctuary = current.slug === "sanctuaire-de-dieu";
    return (
      <g>
        {/* Coupe verticale claire avec altitudes */}
        <HumanCardBox
          x={55}
          y={278}
          w={215}
          h={105}
          title="SOL 0 M · TERRE SACRÉE"
          sub1="Humains 3D (Upa, Bora)"
          sub2="1 G · Air dense"
        />
        {/* Axe central */}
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
          x={495}
          y={225}
          text="Tour Karin (Mi-hauteur)"
          color="#a7f3d0"
          bg="#064e3b"
          border="#34d399"
          fontSize={10}
        />

        {/* Bâton Nyoibō */}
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

        {/* Boîte d'explication */}
        <rect x={445} y={278} width={225} height={105} rx={12} fill="#0f172a" stroke="#334155" />
        <text x={557} y={306} textAnchor="middle" fill="#fef08a" fontSize="10.5" fontWeight="800">
          TOUJOURS DANS LA 3D (LVL 0)
        </text>
        <text x={557} y={328} textAnchor="middle" fill="#cbd5e1" fontSize="9.5">
          Haute altitude terrestre (1 G).
        </text>
        <text x={557} y={346} textAnchor="middle" fill="#cbd5e1" fontSize="9.5">
          Abrite la porte vers la poche 365×.
        </text>

        <DragonBallMarker x={360} y={isSanctuary ? 104 : 225} label={current.name} />
      </g>
    );
  }

  // C) TERRESTRE LOCAL (1:1 Humain vs Destruction vs Globe)
  if (kind.startsWith("terrestrial-")) {
    if (activeScaleMode.visualStyle === "macrocosm") {
      return (
        <g>
          <circle
            cx={230}
            cy={210}
            r={140}
            fill="#0369a1"
            fillOpacity="0.28"
            stroke="#38bdf8"
            strokeWidth="2.2"
          />
          <text x={230} y={96} textAnchor="middle" fill="#7dd3fc" fontSize="11.5" fontWeight="800">
            PLANÈTE TERRE (12 742 KM)
          </text>
          <path
            d="M 160 175 Q 230 145 295 190 Q 275 265 190 250 Z"
            fill="#065f46"
            fillOpacity="0.7"
            stroke="#34d399"
          />
          <DragonBallMarker x={235} y={205} label={current.name} />
          <HumanCardBox
            x={420}
            y={145}
            w={245}
            h={130}
            title="ANCRAGE 3D TERRESTRE"
            sub1="Contenu sur 1 seule planète"
            sub2="Galaxie Nord · Univers 7"
          />
        </g>
      );
    }

    return (
      <g>
        {/* Échelle comparative Humain 1,7 m vs Terrain du lieu */}
        <HumanCardBox
          x={55}
          y={135}
          w={215}
          h={145}
          title="HUMAIN 3D (ÉTALON 1:1)"
          sub1="Taille : 1,7 m · Gravité : 1 G"
          sub2="Temps linéaire : 1 sec = 1 sec"
        />

        {/* Flèche de comparaison */}
        <line
          x1={282}
          y1={208}
          x2={365}
          y2={208}
          stroke={activeScaleMode.colorHex}
          strokeWidth="3"
        />
        <LabelPill
          x={324}
          y={184}
          text={activeScaleMode.visualStyle === "planetary" ? "SOUFFLE KI" : "ÉCHELLE 1:1"}
          color="#ffffff"
          bg="#1e293b"
          border={activeScaleMode.colorHex}
          fontSize={9.5}
        />

        {/* Cible terrain illustrée */}
        <rect
          x={378}
          y={105}
          width={285}
          height={205}
          rx={16}
          fill="#064e3b"
          fillOpacity="0.22"
          stroke={activeScaleMode.colorHex}
          strokeWidth="2.2"
        />
        <text x={520} y={132} textAnchor="middle" fill="#a7f3d0" fontSize="11.5" fontWeight="800">
          {blueprint.terrainTag.toUpperCase()}
        </text>
        <text x={520} y={152} textAnchor="middle" fill="#cbd5e1" fontSize="10">
          {blueprint.secondaryTag} · {blueprint.gravityLabel}
        </text>
        {activeScaleMode.visualStyle === "planetary" && (
          <circle
            cx={520}
            cy={225}
            r={74}
            fill="#f59e0b"
            fillOpacity="0.16"
            stroke="#f59e0b"
            strokeDasharray="6 4"
            strokeWidth="2"
          />
        )}
        <DragonBallMarker x={520} y={225} label={current.name} />
      </g>
    );
  }

  // D) SALLE DE L'ESPRIT ET DU TEMPS
  if (kind === "pocket-time-chamber") {
    return (
      <g>
        <HumanCardBox
          x={50}
          y={135}
          w={215}
          h={145}
          title="SANCTUAIRE (TERRE 3D)"
          sub1="Horloge : 1 JOUR passe"
          sub2="Gravité : 1 G · Air normal"
        />

        {/* Porte dimensionnelle */}
        <polygon
          points="325,208 352,155 379,208 352,261"
          fill="#881337"
          stroke="#f43f5e"
          strokeWidth="2.5"
        />
        <LabelPill
          x={352}
          y={285}
          text="PORTE 365×"
          color="#fda4af"
          bg="#4c0519"
          border="#f43f5e"
          fontSize={10}
        />

        {/* Poche Blanche */}
        <rect
          x={415}
          y={95}
          width={255}
          height={225}
          rx={18}
          fill="#ffffff"
          fillOpacity="0.09"
          stroke={activeScaleMode.colorHex}
          strokeWidth="2.4"
          strokeDasharray="7 4"
        />
        <text x={542} y={126} textAnchor="middle" fill="#fda4af" fontSize="11.5" fontWeight="800">
          ÉTENDUE BLANCHE INFINIE
        </text>
        <text x={542} y={148} textAnchor="middle" fill="#f8fafc" fontSize="10.5" fontWeight="700">
          Horloge : 1 AN passe (365×)
        </text>
        <text x={542} y={168} textAnchor="middle" fill="#cbd5e1" fontSize="10">
          Gravité 10 G · Espace-temps isolé
        </text>
        <DragonBallMarker x={542} y={240} label={current.name} />
      </g>
    );
  }

  // E) AUTRE UNIVERS (U7 <-> U6)
  if (kind === "other-universe") {
    return (
      <g>
        <circle
          cx={175}
          cy={210}
          r={120}
          fill="#064e3b"
          fillOpacity="0.2"
          stroke="#10b981"
          strokeWidth="2"
        />
        <text x={175} y={115} textAnchor="middle" fill="#6ee7b7" fontSize="12" fontWeight="800">
          UNIVERS 7
        </text>
        <HumanCardBox
          x={85}
          y={155}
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
          y2={365}
          stroke="#06b6d4"
          strokeWidth="4"
          strokeDasharray="8 5"
        />
        <LabelPill
          x={360}
          y={210}
          text="PAROI INTER-UNIVERS"
          color="#cffafe"
          bg="#083344"
          border="#22d3ee"
          fontSize={10}
        />

        <circle
          cx={545}
          cy={210}
          r={120}
          fill="#164e63"
          fillOpacity="0.28"
          stroke="#06b6d4"
          strokeWidth="2.4"
        />
        <text x={545} y={115} textAnchor="middle" fill="#67e8f9" fontSize="12" fontWeight="800">
          UNIVERS 6 (JUMEAU)
        </text>
        <DragonBallMarker x={545} y={215} label={current.name} />
      </g>
    );
  }

  // F) PLANÈTES U7 & MONDE DES VIVANTS
  if (kind === "living-planet" || kind === "living-galaxies") {
    return (
      <g>
        <HumanCardBox
          x={50}
          y={145}
          w={200}
          h={130}
          title="TERRE (HUMAINS 3D)"
          sub1="Galaxie Nord · 1 G"
          sub2="Fusées impuissantes"
        />
        <path d="M 262 210 L 420 210" stroke="#38bdf8" strokeWidth="3" strokeDasharray="7 4" />
        <LabelPill
          x={341}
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
          stroke={activeScaleMode.colorHex}
          strokeWidth="2.5"
        />
        <text x={545} y={120} textAnchor="middle" fill="#7dd3fc" fontSize="11.5" fontWeight="800">
          {blueprint.sectorCode}
        </text>
        <text x={545} y={140} textAnchor="middle" fill="#e2e8f0" fontSize="10">
          {blueprint.gravityLabel} · {blueprint.terrainTag}
        </text>
        <DragonBallMarker x={545} y={220} label={current.name} />
      </g>
    );
  }

  // G) AUTRES SOUS-DIMENSIONS (Dead Zone / Sugoroku / Makai)
  if (kind.startsWith("pocket-")) {
    return (
      <g>
        <HumanCardBox
          x={55}
          y={140}
          w={215}
          h={135}
          title="MONDE VIVANT 3D"
          sub1="Cartes spatiales normales"
          sub2="Science & gravité 1 G"
        />
        <line
          x1={355}
          y1={65}
          x2={355}
          y2={355}
          stroke="#f43f5e"
          strokeWidth="3.5"
          strokeDasharray="8 4"
        />
        <LabelPill
          x={355}
          y={210}
          text="FAILLE / SCEAU"
          color="#fecdd3"
          bg="#4c0519"
          border="#f43f5e"
          fontSize={10}
        />
        <rect
          x={410}
          y={100}
          width={255}
          height={220}
          rx={18}
          fill="#4c0519"
          fillOpacity="0.35"
          stroke={activeScaleMode.colorHex}
          strokeWidth="2.4"
        />
        <text x={537} y={134} textAnchor="middle" fill="#fda4af" fontSize="11.5" fontWeight="800">
          {blueprint.terrainTag.toUpperCase()}
        </text>
        <DragonBallMarker x={537} y={220} label={current.name} />
      </g>
    );
  }

  // H) DOMAINE DIVIN & MACROCOSME U7
  if (kind.startsWith("divine-")) {
    const beaconPos =
      kind === "divine-kaioshin"
        ? { x: 545, y: 125 }
        : kind === "divine-beerus"
          ? { x: 545, y: 210 }
          : { x: 255, y: 210 };

    return (
      <g>
        {/* Globe Macrocosme */}
        <circle
          cx={255}
          cy={210}
          r={145}
          fill="#1e1b4b"
          fillOpacity="0.35"
          stroke="#818cf8"
          strokeWidth="2.4"
        />
        <line
          x1={110}
          y1={210}
          x2={400}
          y2={210}
          stroke="#fbbf24"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        <text x={255} y={142} textAnchor="middle" fill="#c7d2fe" fontSize="11" fontWeight="800">
          AUTRE MONDE (4D)
        </text>
        <text x={255} y={258} textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="800">
          MONDE VIVANT (3D)
        </text>
        <LabelPill
          x={255}
          y={322}
          text="Terre 3D (Humains 1:1)"
          color="#6ee7b7"
          bg="#064e3b"
          border="#10b981"
          fontSize={9.5}
        />

        {/* Orbite Externe */}
        <circle
          cx={545}
          cy={125}
          r={55}
          fill="#78350f"
          fillOpacity="0.4"
          stroke="#f59e0b"
          strokeWidth="2.2"
        />
        <text x={545} y={196} textAnchor="middle" fill="#fcd34d" fontSize="10" fontWeight="700">
          ORBITE HORS GLOBE (5D)
        </text>
        <path d="M 390 165 L 490 135" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5 4" />
        <DragonBallMarker x={beaconPos.x} y={beaconPos.y} label={current.name} />
      </g>
    );
  }

  // I) PALAIS DE ZENO (12 UNIVERS)
  if (kind === "multiverse-zeno") {
    return (
      <g>
        <ellipse
          cx={360}
          cy={95}
          rx={125}
          ry={44}
          fill="#7e22ce"
          fillOpacity="0.42"
          stroke="#e9d5ff"
          strokeWidth="2.4"
        />
        <DragonBallMarker x={360} y={95} label="Palais de Zeno" />

        <text x={360} y={182} textAnchor="middle" fill="#d8b4fe" fontSize="11" fontWeight="800">
          LES 12 MACROCOSMES (CHAQUE SPHÈRE = 3D + 4D + KAIŌSHINKAI)
        </text>
        {Array.from({ length: 12 }).map((_, i) => {
          const row = i < 6 ? 0 : 1;
          const col = i % 6;
          const ux = 140 + col * 88;
          const uy = 235 + row * 78;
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
          y={362}
          text="Terre 3D (dans U7)"
          color="#6ee7b7"
          bg="#064e3b"
          border="#10b981"
          fontSize={9.5}
        />
      </g>
    );
  }

  // J) MONDE DU VIDE
  return (
    <g>
      <rect
        x={45}
        y={115}
        width={205}
        height={190}
        rx={14}
        fill="#3b0764"
        fillOpacity="0.35"
        stroke="#c084fc"
        strokeWidth="2"
      />
      <text x={147} y={145} textAnchor="middle" fill="#e9d5ff" fontSize="11" fontWeight="800">
        12 UNIVERS (ESPACE + TEMPS)
      </text>
      <HumanCardBox
        x={60}
        y={165}
        w={175}
        h={115}
        title="TERRE & UNIVERS"
        sub1="Temps & Espace 3D/4D"
        sub2="Laissés à l'extérieur"
      />

      <ellipse
        cx={485}
        cy={215}
        rx={180}
        ry={130}
        fill="#581c87"
        fillOpacity="0.25"
        stroke={activeScaleMode.colorHex}
        strokeWidth="2.5"
        strokeDasharray="8 5"
      />
      <text x={485} y={115} textAnchor="middle" fill="#f0abfc" fontSize="12" fontWeight="800">
        MONDE DU VIDE (0 TEMPS · 0 ESPACE)
      </text>
      <DragonBallMarker x={485} y={220} label={current.name} />
    </g>
  );
}
