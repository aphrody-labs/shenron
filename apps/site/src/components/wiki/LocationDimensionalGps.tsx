"use client";
// SPDX-License-Identifier: Apache-2.0

/**
 * LocationDimensionalGps — Carte GPS cosmologique interactive (SVG + caméra zoom/pan).
 *
 * Affiche au bas de la rubrique « Échelle & Powerscaling » d'une fiche lieu :
 *  - Une véritable carte GPS géométrique des 7 strates dimensionnelles Dragon Ball
 *    (Terre 3D & humains, 4 Galaxies U7, Univers 6 jumeau, Poches/Makai,
 *     Autre Monde 4D, Sphère Kaiōshin/Beerus/Macrocosme, Palais de Zeno & Néant)
 *  - Caméra GPS avec zoom/dézoom réel centré sur la strate active + glisser-déplacer
 *  - Diaporama palier par palier expliquant le rapport aux humains en 3D
 *  - Légende visuelle complète des formes, couleurs et marqueurs
 */
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Layers,
  MapPin,
  Move,
  Sparkles,
  User,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  DIMENSIONAL_STRATA,
  resolveLocationStratum,
  type DimensionalStratum,
} from "@/lib/location-cosmology";

export interface GpsLocationPeer {
  slug: string;
  name: string;
  realm_type: string;
  planet: string | null;
}

/** Coordonnées cibles (dans le repère SVG 640×500) de chaque palier et des lieux notables. */
const LEVEL_ANCHORS: Record<number, { x: number; y: number; defaultZoom: number }> = {
  0: { x: 240, y: 372, defaultZoom: 1.55 }, // Terre 3D & Humains
  1: { x: 240, y: 332, defaultZoom: 1.3 }, // Monde des Vivants (U7)
  2: { x: 515, y: 315, defaultZoom: 1.45 }, // Autre Univers (U6)
  3: { x: 105, y: 392, defaultZoom: 1.45 }, // Poches dimensionnelles & Makai
  4: { x: 240, y: 215, defaultZoom: 1.35 }, // Autre Monde (4D)
  5: { x: 385, y: 185, defaultZoom: 1.25 }, // Kaiōshinkai / Beerus / Macrocosme
  6: { x: 320, y: 74, defaultZoom: 1.35 }, // Palais de Zeno & Monde du Vide
};

const SLUG_NODES: Record<string, { x: number; y: number }> = {
  // Level 0 (Terre)
  "kame-house": { x: 256, y: 380 },
  "ile-entrainement-kame": { x: 262, y: 384 },
  "mont-paozu": { x: 248, y: 368 },
  "mont-frypan": { x: 232, y: 382 },
  "capitale-de-l-ouest": { x: 224, y: 370 },
  "capsule-corporation": { x: 220, y: 375 },
  "king-castle": { x: 235, y: 362 },
  "ginger-town": { x: 230, y: 358 },
  "laboratoire-dr-gero": { x: 244, y: 356 },
  "arene-tenkaichi-budokai": { x: 252, y: 386 },
  "arene-cell-game": { x: 238, y: 366 },
  "palais-uranai-baba": { x: 218, y: 384 },
  "qg-armee-red-ribbon": { x: 216, y: 366 },
  "muscle-tower": { x: 254, y: 356 },
  "village-jingle": { x: 258, y: 360 },
  "village-pingouin": { x: 265, y: 376 },
  "terre-sacree-karin": { x: 228, y: 372 },
  "tour-karin": { x: 228, y: 366 },
  "sanctuaire-de-dieu": { x: 228, y: 348 },
  // Level 1 (Univers 7)
  "monde-des-vivants": { x: 240, y: 326 },
  "planete-namek": { x: 184, y: 318 },
  "nouvelle-planete-namek": { x: 294, y: 316 },
  "planete-vegeta": { x: 162, y: 348 },
  "planete-yardrat": { x: 306, y: 348 },
  "planete-vampa": { x: 280, y: 365 },
  // Level 2 (Autre Univers)
  "planete-sadala": { x: 515, y: 315 },
  // Level 3 (Dimensions parallèles & Makai)
  "salle-esprit-temps": { x: 122, y: 342 },
  "dead-zone": { x: 86, y: 368 },
  "sugoroku-space": { x: 118, y: 400 },
  "royaume-des-demons": { x: 96, y: 446 },
  // Level 4 (Autre Monde 4D)
  "autre-monde": { x: 240, y: 218 },
  enfer: { x: 240, y: 262 },
  "palais-enma": { x: 215, y: 242 },
  "chemin-du-serpent": { x: 246, y: 226 },
  "planete-kaio": { x: 278, y: 210 },
  "paradis-et-planete-grand-kaio": { x: 240, y: 184 },
  // Level 5 (Domaine Divin & Macrocosme)
  "macrocosme-univers-7": { x: 240, y: 280 },
  "domaine-kaioshin": { x: 392, y: 174 },
  "planete-beerus": { x: 378, y: 238 },
  // Level 6 (Sommet Multiversel & Néant)
  "palais-zeno": { x: 278, y: 72 },
  "arene-monde-du-vide": { x: 432, y: 80 },
  "monde-du-vide": { x: 432, y: 80 },
};

export function LocationDimensionalGps({
  current,
  allLocations,
}: {
  current: GpsLocationPeer;
  allLocations: readonly GpsLocationPeer[];
}) {
  const currentStratum = useMemo(() => resolveLocationStratum(current), [current]);
  const [focusedLevel, setFocusedLevel] = useState<number>(currentStratum.level);
  const [zoom, setZoom] = useState<number>(1.05);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const focusedStratum: DimensionalStratum =
    DIMENSIONAL_STRATA[focusedLevel] ?? currentStratum;

  const byLevel = useMemo(() => {
    const map = new Map<number, GpsLocationPeer[]>();
    for (const s of DIMENSIONAL_STRATA) map.set(s.level, []);
    for (const loc of allLocations) {
      const s = resolveLocationStratum(loc);
      map.get(s.level)?.push(loc);
    }
    return map;
  }, [allLocations]);

  const focusedPeers = byLevel.get(focusedStratum.level) ?? [];
  const currentPoint =
    SLUG_NODES[current.slug] ?? LEVEL_ANCHORS[currentStratum.level] ?? { x: 240, y: 260 };
  const anchor = LEVEL_ANCHORS[focusedStratum.level] ?? { x: 320, y: 250, defaultZoom: 1.1 };

  const focusLevel = (lvl: number, nextZoom?: number) => {
    setFocusedLevel(lvl);
    setPanOffset({ x: 0, y: 0 });
    if (nextZoom !== undefined) setZoom(nextZoom);
  };

  const stepPrev = () => {
    const next = Math.max(0, focusedLevel - 1);
    focusLevel(next, LEVEL_ANCHORS[next]?.defaultZoom ?? 1.25);
  };
  const stepNext = () => {
    const next = Math.min(DIMENSIONAL_STRATA.length - 1, focusedLevel + 1);
    focusLevel(next, LEVEL_ANCHORS[next]?.defaultZoom ?? 1.25);
  };
  const recenter = () => {
    focusLevel(currentStratum.level, 1.15);
  };
  const zoomIn = () => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))));
  const zoomOut = () => {
    setZoom((z) => {
      const next = Math.max(0.85, Number((z - 0.25).toFixed(2)));
      if (next <= 1) setPanOffset({ x: 0, y: 0 });
      return next;
    });
  };

  // Calcul du transform SVG centré sur l'ancre du palier focalisé
  const cx = 320;
  const cy = 250;
  const tx = cx - anchor.x * zoom + panOffset.x + (zoom <= 1.08 ? (anchor.x - cx) * 0.35 : 0);
  const ty = cy - anchor.y * zoom + panOffset.y + (zoom <= 1.08 ? (anchor.y - cy) * 0.35 : 0);

  const isOnCurrentLevel = focusedStratum.level === currentStratum.level;
  const levelDiff = focusedStratum.level;

  return (
    <section
      aria-label="Carte GPS dimensionnelle et échelle cosmologique"
      className="relative mt-8 overflow-hidden rounded-2xl border border-dbz-orange/35 bg-gradient-to-b from-zinc-950/95 via-[#070910] to-black p-4 shadow-2xl shadow-black/70 sm:p-6"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-dbz-orange/85 to-transparent"
      />

      {/* En-tête GPS */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-dbz-orange/45 bg-dbz-orange/15 px-2.5 py-0.5 font-scouter text-[10px] font-bold uppercase tracking-widest text-dbz-orange">
              <Compass className="h-3 w-3" />
              Carte GPS Dimensionnelle
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${currentStratum.badgeClass}`}
            >
              {currentStratum.code}
            </span>
          </div>
          <h3 className="font-display text-base font-bold text-white sm:text-lg">
            Localisation cosmologique &amp; échelle par rapport aux humains (3D)
          </h3>
        </div>

        {/* Contrôles GPS : Zoom - / +, Vue globale, Recentrer */}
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
              setZoom(1);
              setPanOffset({ x: 0, y: 0 });
            }}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/75 transition-colors hover:border-white/35 hover:text-white"
          >
            Vue globale
          </button>
          {(!isOnCurrentLevel || zoom !== 1.15 || panOffset.x !== 0 || panOffset.y !== 0) && (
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

      {/* Corps : Carte SVG interactive (gauche) + Diaporama explicatif (droite) */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* Carte GPS SVG avec formes des strates */}
        <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#04060c] lg:col-span-7">
          {/* HUD GPS superposé */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-center justify-between text-[10px] font-mono">
            <span className="rounded bg-black/70 px-2 py-0.5 text-dbz-orange backdrop-blur">
              LOC: {current.name.toUpperCase()}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-black/70 px-2 py-0.5 text-white/70 backdrop-blur">
              <Move className="h-3 w-3" />
              ZOOM {Math.round(zoom * 100)}%
            </span>
          </div>

          <svg
            viewBox="0 0 640 500"
            role="img"
            aria-label={`Carte cosmologique GPS situant ${current.name}`}
            className="h-[360px] w-full cursor-grab select-none active:cursor-grabbing sm:h-[430px]"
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
              {/* Fond grille radar */}
              <pattern id="gps-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  stroke="rgba(255,255,255,0.045)"
                  strokeWidth="1"
                />
              </pattern>
              {/* Dégradés des couches dimensionnelles */}
              <radialGradient id="grad-afterlife" cx="50%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#818cf8" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#312e81" stopOpacity="0.18" />
              </radialGradient>
              <radialGradient id="grad-living" cx="50%" cy="65%" r="65%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#0c4a6e" stopOpacity="0.18" />
              </radialGradient>
              <radialGradient id="grad-u6" cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#164e63" stopOpacity="0.14" />
              </radialGradient>
              <radialGradient id="grad-void" cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#a855f7" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0.12" />
              </radialGradient>
              <radialGradient id="grad-earth" cx="40%" cy="35%" r="60%">
                <stop offset="0%" stopColor="#34d399" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#065f46" stopOpacity="0.85" />
              </radialGradient>
            </defs>

            <rect width="640" height="500" fill="url(#gps-grid)" />

            {/* Groupe caméra animée */}
            <g
              style={{
                transform: `translate(${tx}px, ${ty}px) scale(${zoom})`,
                transformOrigin: "0 0",
                transition: dragRef.current ? "none" : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              {/* ── NIVEAU 6 : SOMMET MULTIVERSEL & MONDE DU VIDE ── */}
              <g
                className="cursor-pointer"
                onClick={() => focusLevel(6, 1.35)}
                opacity={focusedLevel === 6 ? 1 : 0.78}
              >
                {/* Bandeau Multiversel supérieur */}
                <rect
                  x="130"
                  y="24"
                  width="390"
                  height="96"
                  rx="22"
                  fill="url(#grad-void)"
                  stroke={focusedLevel === 6 ? "#c084fc" : "rgba(192,132,252,0.4)"}
                  strokeWidth={focusedLevel === 6 ? 2.2 : 1.2}
                  strokeDasharray="6 4"
                />
                {/* 12 Univers miniatures en orbite autour de Zeno */}
                {Array.from({ length: 12 }).map((_, i) => {
                  const angle = (i / 12) * Math.PI * 2;
                  const ux = 278 + Math.cos(angle) * 58;
                  const uy = 72 + Math.sin(angle) * 28;
                  return (
                    <circle
                      key={i}
                      cx={ux}
                      cy={uy}
                      r={i === 6 ? 5 : 3.5}
                      fill={i === 6 ? "#38bdf8" : "#a855f7"}
                      opacity={i === 6 ? 0.95 : 0.6}
                    />
                  );
                })}
                {/* Palais du Roi Zeno (forme méduse/dôme) */}
                <path
                  d="M 258 68 C 258 50, 298 50, 298 68 L 292 78 L 264 78 Z"
                  fill="#c084fc"
                  fillOpacity="0.85"
                  stroke="#f3e8ff"
                  strokeWidth="1.2"
                />
                <text x="278" y="96" textAnchor="middle" fill="#e9d5ff" fontSize="9" fontWeight="700">
                  Palais de Zeno (12 Univers)
                </text>

                {/* Monde du Vide (anneau néant) */}
                <ellipse
                  cx="432"
                  cy="74"
                  rx="56"
                  ry="28"
                  fill="rgba(15, 10, 30, 0.85)"
                  stroke="#a855f7"
                  strokeWidth="1.6"
                  strokeDasharray="3 3"
                />
                <polygon
                  points="432,62 444,74 432,86 420,74"
                  fill="#a855f7"
                  fillOpacity="0.45"
                  stroke="#e9d5ff"
                  strokeWidth="1"
                />
                <text x="432" y="112" textAnchor="middle" fill="#d8b4fe" fontSize="8.5" fontWeight="600">
                  Monde du Vide (Néant)
                </text>
              </g>

              {/* ── NIVEAU 5 : DÔME MACROCOSME & SPHÈRE DIVINE (KAIŌSHINKAI + BEERUS) ── */}
              <g
                className="cursor-pointer"
                onClick={() => focusLevel(5, 1.25)}
                opacity={focusedLevel === 5 ? 1 : 0.82}
              >
                {/* Paroi externe du Macrocosme (Daizenshuu 4) */}
                <circle
                  cx="240"
                  cy="280"
                  r="118"
                  fill="none"
                  stroke={focusedLevel === 5 ? "#fbbf24" : "rgba(245,158,11,0.48)"}
                  strokeWidth={focusedLevel === 5 ? 3 : 1.8}
                />
                {/* Orbite du Kaiōshinkai à l'extérieur du Macrocosme */}
                <ellipse
                  cx="240"
                  cy="275"
                  rx="178"
                  ry="135"
                  fill="none"
                  stroke="rgba(251,191,36,0.28)"
                  strokeWidth="1.2"
                  strokeDasharray="5 5"
                />
                {/* Sphère du Kaiōshinkai (1/10e du Macrocosme, extérieure) */}
                <circle
                  cx="392"
                  cy="174"
                  r="22"
                  fill="rgba(245,158,11,0.25)"
                  stroke="#fbbf24"
                  strokeWidth={focusedLevel === 5 ? 2.4 : 1.5}
                />
                <circle cx="392" cy="174" r="7" fill="#fde68a" />
                <text x="392" y="207" textAnchor="middle" fill="#fde68a" fontSize="8.5" fontWeight="700">
                  Kaiōshinkai
                </text>

                {/* Planète de Beerus */}
                <polygon
                  points="378,225 391,238 378,251 365,238"
                  fill="rgba(251,191,36,0.25)"
                  stroke="#f59e0b"
                  strokeWidth="1.4"
                />
                <text x="378" y="264" textAnchor="middle" fill="#fcd34d" fontSize="8" fontWeight="600">
                  Planète Beerus
                </text>
              </g>

              {/* ── NIVEAU 4 : L'AUTRE MONDE (ANO YO · 4D TRANSCENDANT) ── */}
              <g
                className="cursor-pointer"
                onClick={() => focusLevel(4, 1.35)}
                opacity={focusedLevel === 4 ? 1 : 0.8}
              >
                {/* Hémisphère supérieur du Macrocosme */}
                <path
                  d="M 124 280 A 116 116 0 0 1 356 280 Z"
                  fill="url(#grad-afterlife)"
                  stroke={focusedLevel === 4 ? "#818cf8" : "rgba(129,140,248,0.45)"}
                  strokeWidth={focusedLevel === 4 ? 2.2 : 1.2}
                />
                {/* Nuages dorés séparateurs (Barrière Ano Yo / Kono Yo) */}
                <line
                  x1="126"
                  y1="280"
                  x2="354"
                  y2="280"
                  stroke="#fde68a"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                />
                {/* Paradis & Grand Kaiō */}
                <circle cx="240" cy="184" r="10" fill="#a5b4fc" fillOpacity="0.65" stroke="#e0e7ff" strokeWidth="1" />
                <text x="240" y="170" textAnchor="middle" fill="#e0e7ff" fontSize="8" fontWeight="600">
                  Paradis &amp; Grand Kaiō
                </text>
                {/* Route du Serpent */}
                <path
                  d="M 215 242 Q 230 218 248 228 T 278 210"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <circle cx="215" cy="242" r="5" fill="#f97316" />
                <text x="195" y="245" textAnchor="end" fill="#c7d2fe" fontSize="7.5">
                  Enma
                </text>
                <circle cx="278" cy="210" r="6" fill="#34d399" stroke="#e0e7ff" strokeWidth="1" />
                <text x="288" y="213" textAnchor="start" fill="#c7d2fe" fontSize="7.5">
                  Kaiō
                </text>
                {/* Enfer en bas de l'Autre Monde */}
                <text x="240" y="268" textAnchor="middle" fill="#fca5a5" fontSize="8" fontWeight="700">
                  Autre Monde (4D) · Enfer
                </text>
              </g>

              {/* ── NIVEAU 1 : MONDE DES VIVANTS (UNIVERS 7 · 3D) ── */}
              <g
                className="cursor-pointer"
                onClick={() => focusLevel(1, 1.3)}
                opacity={focusedLevel === 1 ? 1 : 0.82}
              >
                {/* Hémisphère inférieur du Macrocosme */}
                <path
                  d="M 124 280 A 116 116 0 0 0 356 280 Z"
                  fill="url(#grad-living)"
                  stroke={focusedLevel === 1 ? "#38bdf8" : "rgba(56,189,248,0.45)"}
                  strokeWidth={focusedLevel === 1 ? 2.2 : 1.2}
                />
                {/* Anneaux des 4 Galaxies */}
                <ellipse
                  cx="240"
                  cy="326"
                  rx="76"
                  ry="26"
                  fill="none"
                  stroke="rgba(56,189,248,0.4)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle cx="184" cy="318" r="5.5" fill="#22c55e" stroke="#bbf7d0" strokeWidth="1" />
                <text x="184" y="310" textAnchor="middle" fill="#bae6fd" fontSize="7.5">
                  Namek
                </text>
                <circle cx="294" cy="316" r="5" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1" />
                <text x="294" y="308" textAnchor="middle" fill="#bae6fd" fontSize="7.5">
                  N. Namek
                </text>
                <circle cx="162" cy="348" r="5" fill="#ef4444" stroke="#fecaca" strokeWidth="1" />
                <text x="162" y="362" textAnchor="middle" fill="#bae6fd" fontSize="7.5">
                  Vegeta
                </text>
                <circle cx="306" cy="348" r="5" fill="#eab308" stroke="#fef08a" strokeWidth="1" />
                <text x="306" y="362" textAnchor="middle" fill="#bae6fd" fontSize="7.5">
                  Yardrat
                </text>
              </g>

              {/* ── NIVEAU 0 : TERRE & ÉCHELLE HUMAINE 3D ── */}
              <g
                className="cursor-pointer"
                onClick={() => focusLevel(0, 1.55)}
                opacity={focusedLevel === 0 ? 1 : 0.85}
              >
                <circle
                  cx="240"
                  cy="372"
                  r="24"
                  fill="url(#grad-earth)"
                  stroke={focusedLevel === 0 ? "#34d399" : "#6ee7b7"}
                  strokeWidth={focusedLevel === 0 ? 2.6 : 1.4}
                />
                {/* Méridien 3D sur la Terre */}
                <ellipse
                  cx="240"
                  cy="372"
                  rx="11"
                  ry="24"
                  fill="none"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="0.9"
                />
                <line x1="216" y1="372" x2="264" y2="372" stroke="rgba(255,255,255,0.28)" strokeWidth="0.9" />
                <text x="240" y="408" textAnchor="middle" fill="#6ee7b7" fontSize="9" fontWeight="700">
                  Terre · Repère Humains 3D
                </text>
              </g>

              {/* ── NIVEAU 2 : AUTRE UNIVERS (UNIVERS 6 JUMEAU) ── */}
              <g
                className="cursor-pointer"
                onClick={() => focusLevel(2, 1.45)}
                opacity={focusedLevel === 2 ? 1 : 0.8}
              >
                {/* Paroi inter-universelle */}
                <line
                  x1="432"
                  y1="230"
                  x2="432"
                  y2="405"
                  stroke="rgba(6,182,212,0.45)"
                  strokeWidth="1.5"
                  strokeDasharray="6 4"
                />
                {/* Sphère de l'Univers 6 */}
                <circle
                  cx="515"
                  cy="315"
                  r="62"
                  fill="url(#grad-u6)"
                  stroke={focusedLevel === 2 ? "#22d3ee" : "rgba(34,211,238,0.48)"}
                  strokeWidth={focusedLevel === 2 ? 2.5 : 1.4}
                />
                <circle cx="515" cy="315" r="9" fill="#06b6d4" stroke="#cffafe" strokeWidth="1.2" />
                <text x="515" y="338" textAnchor="middle" fill="#cffafe" fontSize="8.5" fontWeight="700">
                  Planète Sadala
                </text>
                <text x="515" y="392" textAnchor="middle" fill="#67e8f9" fontSize="9" fontWeight="700">
                  Autre Univers (U6)
                </text>
              </g>

              {/* ── NIVEAU 3 : POCHES DIMENSIONNELLES & ROYAUME DES DÉMONS (MAKAI) ── */}
              <g
                className="cursor-pointer"
                onClick={() => focusLevel(3, 1.45)}
                opacity={focusedLevel === 3 ? 1 : 0.82}
              >
                {/* Portails hexagonaux / losanges pour sous-dimensions */}
                <line
                  x1="218"
                  y1="364"
                  x2="132"
                  y2="344"
                  stroke="rgba(244,63,94,0.45)"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <polygon
                  points="122,330 135,342 122,354 109,342"
                  fill="rgba(244,63,94,0.28)"
                  stroke="#fb7185"
                  strokeWidth="1.5"
                />
                <text x="102" y="325" textAnchor="middle" fill="#fecdd3" fontSize="7.5" fontWeight="600">
                  Salle Esprit/Temps
                </text>

                <polygon
                  points="86,356 97,368 86,380 75,368"
                  fill="rgba(244,63,94,0.22)"
                  stroke="#f43f5e"
                  strokeWidth="1.2"
                />
                <text x="64" y="371" textAnchor="end" fill="#fda4af" fontSize="7">
                  Dead Zone
                </text>

                <polygon
                  points="118,388 129,400 118,412 107,400"
                  fill="rgba(244,63,94,0.22)"
                  stroke="#f43f5e"
                  strokeWidth="1.2"
                />
                <text x="102" y="418" textAnchor="end" fill="#fda4af" fontSize="7">
                  Sugoroku
                </text>

                {/* Royaume des Démons (Makai) sous le Macrocosme */}
                <path
                  d="M 46 446 C 46 426, 146 426, 146 446 C 146 468, 46 468, 46 446 Z"
                  fill="rgba(159, 18, 57, 0.35)"
                  stroke={focusedLevel === 3 ? "#fb7185" : "rgba(244,63,94,0.5)"}
                  strokeWidth={focusedLevel === 3 ? 2.2 : 1.3}
                />
                <text x="96" y="450" textAnchor="middle" fill="#fecdd3" fontSize="8.5" fontWeight="700">
                  Royaume des Démons (Makai)
                </text>
              </g>

              {/* ── MARQUEUR GPS PULSANT SUR LA LOCALISATION ACTUELLE ── */}
              <g pointerEvents="none">
                <circle
                  cx={currentPoint.x}
                  cy={currentPoint.y}
                  r="16"
                  fill="rgba(255,123,0,0.2)"
                  stroke="#fb923c"
                  strokeWidth="1.5"
                >
                  <animate
                    attributeName="r"
                    values="8;22;8"
                    dur="2.4s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.9;0.1;0.9"
                    dur="2.4s"
                    repeatCount="indefinite"
                  />
                </circle>
                <circle
                  cx={currentPoint.x}
                  cy={currentPoint.y}
                  r="6"
                  fill="#ff7b00"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <rect
                  x={Math.min(500, Math.max(20, currentPoint.x - 58))}
                  y={Math.max(12, currentPoint.y - 28)}
                  width="116"
                  height="16"
                  rx="4"
                  fill="#ff7b00"
                />
                <text
                  x={Math.min(558, Math.max(78, currentPoint.x))}
                  y={Math.max(23, currentPoint.y - 17)}
                  textAnchor="middle"
                  fill="#090a0f"
                  fontSize="8.5"
                  fontWeight="800"
                >
                  📍 ICI
                </text>
              </g>
            </g>
          </svg>

          {/* Barre de sélection rapide des 7 couches sous la carte */}
          <div className="flex flex-wrap gap-1 border-t border-white/10 bg-black/60 p-2">
            {DIMENSIONAL_STRATA.map((s) => {
              const active = s.level === focusedStratum.level;
              const isHere = s.level === currentStratum.level;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => focusLevel(s.level, LEVEL_ANCHORS[s.level]?.defaultZoom ?? 1.25)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold transition-colors ${
                    active
                      ? "border-dbz-orange bg-dbz-orange/20 text-white"
                      : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: s.accentHex }}
                  />
                  <span>
                    {s.level}. {s.shortLabel}
                  </span>
                  {isHere && <MapPin className="h-2.5 w-2.5 text-dbz-orange" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Colonne droite : Diaporama explicatif du palier zoomé */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.025] p-4 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <button
                type="button"
                onClick={stepPrev}
                disabled={focusedLevel === 0}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1 text-xs font-semibold text-white/80 hover:border-dbz-orange/50 hover:text-white disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
                Précédent
              </button>
              <span className="font-mono text-[11px] font-bold text-dbz-orange">
                PALIER {focusedStratum.level + 1} / {DIMENSIONAL_STRATA.length}
              </span>
              <button
                type="button"
                onClick={stepNext}
                disabled={focusedLevel === DIMENSIONAL_STRATA.length - 1}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1 text-xs font-semibold text-white/80 hover:border-dbz-orange/50 hover:text-white disabled:opacity-35"
              >
                Suivant
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${focusedStratum.badgeClass}`}
                >
                  {focusedStratum.code}
                </span>
                {isOnCurrentLevel && (
                  <span className="rounded-md bg-dbz-orange/20 px-2 py-0.5 text-[10px] font-bold text-dbz-orange">
                    📍 Localisation de cette fiche
                  </span>
                )}
              </div>

              <h4 className="font-display text-lg font-bold text-white">
                {focusedStratum.label}
              </h4>

              <div className="rounded-xl border border-emerald-400/20 bg-emerald-950/20 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  <User className="h-3.5 w-3.5" />
                  Rapport aux humains en 3D (Écart : +{levelDiff}{" "}
                  {levelDiff > 1 ? "plans" : "plan"})
                </p>
                <p className="mt-1 text-xs leading-relaxed text-white/80">
                  {focusedStratum.humanComparison}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Lois &amp; accès cosmologiques
                </p>
                <p className="mt-1 text-xs leading-relaxed text-white/70">
                  {focusedStratum.physicsNote}
                </p>
              </div>

              {focusedPeers.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white/50">
                    <Layers className="h-3.5 w-3.5 text-dbz-orange" />
                    Lieux sur ce plan ({focusedPeers.length})
                  </p>
                  <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-1">
                    {focusedPeers.map((peer) => {
                      const active = peer.slug === current.slug;
                      return (
                        <Link
                          key={peer.slug}
                          href={`/wiki/locations/${peer.slug}`}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? "border-dbz-orange bg-dbz-orange/20 font-bold text-dbz-orange"
                              : "border-white/10 bg-white/[0.03] text-white/75 hover:border-dbz-orange/50 hover:text-white"
                          }`}
                        >
                          {active ? `📍 ${peer.name}` : peer.name}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Légende complète */}
      <footer className="mt-5 border-t border-white/10 pt-4">
        <p className="mb-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">
          Légende de la carte GPS dimensionnelle
        </p>
        <div className="grid grid-cols-1 gap-2 text-[11px] text-white/75 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-dbz-orange" />
            <span>
              <strong className="text-white">Balise orange</strong> : fiche consultée
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" />
            <span>
              <strong className="text-white">Sphères verte/bleue</strong> : Terre 3D, U7 &amp; U6
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rotate-45 bg-rose-400" />
            <span>
              <strong className="text-white">Losanges roses</strong> : poches &amp; Makai
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-purple-400" />
            <span>
              <strong className="text-white">Dôme / Or / Violet</strong> : 4D, Divin &amp; Zeno
            </span>
          </div>
        </div>
      </footer>
    </section>
  );
}
