"use client";
// SPDX-License-Identifier: Apache-2.0

/**
 * LocationDimensionalGps — GPS cosmologique & diaporama d'échelle dimensionnelle.
 *
 * Affiche au bas de la rubrique « Échelle & Powerscaling » d'une fiche lieu :
 *  - Une carte GPS interactive en perspective 3D (zoom / dézoom + diaporama palier par palier)
 *  - La comparaison directe avec le repère humain 3D (Niveau 0 : Terre)
 *  - Les lieux frères du palier inspecté (liens directs)
 *  - Une légende complète des plans (3D humain, cosmique, autre univers, poche, 4D, divin, sommet)
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Layers,
  MapPin,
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

export function LocationDimensionalGps({
  current,
  allLocations,
}: {
  current: GpsLocationPeer;
  allLocations: readonly GpsLocationPeer[];
}) {
  const currentStratum = useMemo(() => resolveLocationStratum(current), [current]);
  const [focusedLevel, setFocusedLevel] = useState<number>(currentStratum.level);
  const [zoomScale, setZoomScale] = useState<number>(1.08);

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

  const stepPrev = () => {
    setFocusedLevel((lvl) => Math.max(0, lvl - 1));
    setZoomScale(1.12);
  };
  const stepNext = () => {
    setFocusedLevel((lvl) => Math.min(DIMENSIONAL_STRATA.length - 1, lvl + 1));
    setZoomScale(1.12);
  };
  const recenter = () => {
    setFocusedLevel(currentStratum.level);
    setZoomScale(1.12);
  };
  const zoomIn = () => setZoomScale((z) => Math.min(1.36, Number((z + 0.14).toFixed(2))));
  const zoomOut = () => setZoomScale((z) => Math.max(0.84, Number((z - 0.14).toFixed(2))));

  const isOnCurrentLevel = focusedStratum.level === currentStratum.level;
  const levelDiff = focusedStratum.level - 0; // distance above 3D human plane

  return (
    <section
      aria-label="GPS Dimensionnel et échelle cosmologique"
      className="relative mt-8 overflow-hidden rounded-2xl border border-dbz-orange/30 bg-gradient-to-b from-zinc-950/95 via-[#090b12] to-black p-4 shadow-2xl shadow-black/60 sm:p-6"
    >
      {/* Liseré radar supérieur */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-dbz-orange/80 to-transparent"
      />

      {/* En-tête GPS */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-dbz-orange/45 bg-dbz-orange/15 px-2.5 py-0.5 font-scouter text-[10px] font-bold uppercase tracking-widest text-dbz-orange">
              <Compass className="h-3 w-3" />
              GPS Dimensionnel · Dragon Radar
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${currentStratum.badgeClass}`}
            >
              {currentStratum.code}
            </span>
          </div>
          <h3 className="font-display text-base font-bold text-white sm:text-lg">
            Position dans l&apos;échelle dimensionnelle par rapport aux humains (3D)
          </h3>
        </div>

        {/* Contrôles GPS : Zoom - / +, Recentrer, Diaporama */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={zoomOut}
            disabled={zoomScale <= 0.85}
            aria-label="Dézoomer la carte dimensionnelle"
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-orange/50 hover:text-white disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" />
            Dézoomer
          </button>
          <button
            type="button"
            onClick={zoomIn}
            disabled={zoomScale >= 1.35}
            aria-label="Zoomer sur le plan dimensionnel"
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-orange/50 hover:text-white disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" />
            Zoomer
          </button>
          {!isOnCurrentLevel && (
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

      {/* Corps : Carte GPS isométrique à gauche + Diaporama explicatif à droite */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* Colonne gauche : Vue GPS empilée en perspective */}
        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#06080e] p-4 lg:col-span-7">
          {/* Grille radar de fond */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                "radial-gradient(circle at 50% 50%, rgba(255,140,0,0.12) 0%, transparent 65%), linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)",
              backgroundSize: "100% 100%, 28px 28px, 28px 28px",
            }}
          />

          <div className="relative mb-3 flex items-center justify-between text-[11px] font-mono text-white/50">
            <span>Z-AXIS · {DIMENSIONAL_STRATA.length} PLANS</span>
            <span>ZOOM {Math.round(zoomScale * 100)}%</span>
          </div>

          {/* Pile des 7 strates (du sommet 6 en haut jusqu'au plan humain 3D 0 en bas) */}
          <div
            className="relative flex flex-col-reverse gap-2 transition-transform duration-300 ease-out"
            style={{
              transform: `scale(${zoomScale > 1.1 ? 1.03 : zoomScale < 1 ? 0.95 : 1})`,
            }}
          >
            {DIMENSIONAL_STRATA.map((stratum) => {
              const isFocused = stratum.level === focusedStratum.level;
              const isCurrent = stratum.level === currentStratum.level;
              const isHumanBase = stratum.level === 0;
              const count = byLevel.get(stratum.level)?.length ?? 0;

              return (
                <button
                  key={stratum.id}
                  type="button"
                  onClick={() => setFocusedLevel(stratum.level)}
                  aria-pressed={isFocused}
                  className={`group relative flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200 ${
                    isFocused
                      ? "border-dbz-orange/80 bg-white/[0.08] shadow-[0_0_24px_-6px_rgba(255,140,0,0.45)]"
                      : isCurrent
                        ? "border-white/25 bg-white/[0.04]"
                        : "border-white/[0.08] bg-black/40 opacity-80 hover:border-white/25 hover:opacity-100"
                  }`}
                >
                  {/* Barre latérale couleur du plan */}
                  <span
                    aria-hidden
                    className="h-7 w-1 shrink-0 rounded-full"
                    style={{ backgroundColor: stratum.accentHex }}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/50">
                        Niv. {stratum.level}
                      </span>
                      <span className="truncate font-display text-xs font-bold text-white sm:text-sm">
                        {stratum.shortLabel}
                      </span>
                      {isHumanBase && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <User className="h-3 w-3" />
                          Humains 3D
                        </span>
                      )}
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-dbz-orange px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-black">
                          <MapPin className="h-3 w-3" />
                          Ici : {current.name}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-white/50">
                      {stratum.dimensionTag}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-md border border-white/10 bg-black/50 px-2 py-0.5 font-mono text-[10px] text-white/60">
                    {count} {count > 1 ? "lieux" : "lieu"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Colonne droite : Diaporama explicatif du palier zoomé */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.025] p-4 lg:col-span-5">
          <div className="space-y-4">
            {/* Barre de navigation diaporama */}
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

            {/* Détail du plan focalisé */}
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
                  Rapport aux humains en 3D (Écart : +{levelDiff} {levelDiff > 1 ? "plans" : "plan"})
                </p>
                <p className="mt-1 text-xs leading-relaxed text-white/80">
                  {focusedStratum.humanComparison}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Lois & accès cosmologiques
                </p>
                <p className="mt-1 text-xs leading-relaxed text-white/70">
                  {focusedStratum.physicsNote}
                </p>
              </div>

              {/* Lieux recensés sur ce plan */}
              {focusedPeers.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white/50">
                    <Layers className="h-3.5 w-3.5 text-dbz-orange" />
                    Lieux sur ce plan ({focusedPeers.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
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
          Légende de la carte dimensionnelle
        </p>
        <div className="grid grid-cols-1 gap-2 text-[11px] text-white/75 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-dbz-orange" />
            <span>
              <strong className="text-white">Marqueur orange</strong> : fiche consultée
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" />
            <span>
              <strong className="text-white">Vert / Bleu</strong> : plans 3D (Terre, U7, U6)
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-400" />
            <span>
              <strong className="text-white">Rose</strong> : poches &amp; Makai (temps/axe à part)
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-purple-400" />
            <span>
              <strong className="text-white">Indigo / Or / Violet</strong> : 4D, Divin &amp; Sommet
            </span>
          </div>
        </div>
      </footer>
    </section>
  );
}
