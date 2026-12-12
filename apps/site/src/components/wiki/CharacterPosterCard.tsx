// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { ViewTransition } from "@aphrody/shenron-ui/layout/ViewTransition";
import { WikiImg } from "@/components/wiki/WikiImg";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

/** Accent visuel discret par grande famille de race Dragon Ball. */
function raceBadgeTone(race: string | null | undefined): string {
  const r = (race ?? "").toLowerCase();
  if (r.includes("saiyan")) return "border-amber-400/45 bg-amber-500/20 text-amber-200";
  if (r.includes("namek")) return "border-emerald-400/45 bg-emerald-500/20 text-emerald-200";
  if (r.includes("andro") || r.includes("cyborg") || r.includes("artificiel")) {
    return "border-cyan-400/45 bg-cyan-500/20 text-cyan-200";
  }
  if (r.includes("freezer") || r.includes("frieza")) {
    return "border-purple-400/45 bg-purple-500/20 text-purple-200";
  }
  if (r.includes("majin")) return "border-pink-400/45 bg-pink-500/20 text-pink-200";
  if (r.includes("ange") || r.includes("dieu") || r.includes("glind") || r.includes("shinjin")) {
    return "border-violet-400/45 bg-violet-500/20 text-violet-200";
  }
  if (r.includes("démon") || r.includes("demon")) {
    return "border-rose-400/45 bg-rose-500/20 text-rose-200";
  }
  return "border-white/20 bg-black/55 text-white/80";
}

/**
 * Carte portrait d'un personnage — LA carte de personnage du wiki.
 *
 * Sans `"use client"` : utilisable dans une page serveur comme dans une grille
 * client.
 */
export function CharacterPosterCard({
  href,
  name,
  nameJa,
  race,
  raceBadge,
  subtitle,
  meta,
  image,
  fallback,
  richnessPct,
  width = "rail",
  sizes,
  loading = "lazy",
  access,
  morphId,
}: {
  href: string;
  name: string;
  /** Nom japonais affiché discrètement sous le nom principal. */
  nameJa?: string | null;
  race?: string | null;
  /** Pastille courte de race canonique posée en haut du portrait. */
  raceBadge?: string | null;
  /** Seconde ligne, à la place de la race (saga d'une version, rôle…). */
  subtitle?: ReactNode;
  /** Troisième ligne discrète (mesure, forme). */
  meta?: ReactNode;
  image: string | null;
  fallback?: string | null;
  /** Indice de complétude documentaire (0–100) — fine jauge au bas du portrait. */
  richnessPct?: number;
  /** "rail" = largeur fixe (défilement horizontal) ; "full" = suit la grille. */
  width?: "rail" | "full";
  /** Largeur de rendu pour `next/image` ; par défaut celle d'une colonne de grille. */
  sizes?: string;
  loading?: "lazy" | "eager";
  /** Instantané d'ouverture des rubriques ; sans lui, le lien est toujours rendu. */
  access?: AccessSnapshot | null;
  /** Identifiant de morph View Transitions partagé avec l'image de la fiche. */
  morphId?: string | number;
}) {
  const img = (
    <WikiImg
      src={image}
      fallback={fallback}
      alt={name}
      loading={loading}
      sizes={
        sizes ??
        (width === "rail"
          ? "140px"
          : "(min-width: 1280px) 180px, (min-width: 1024px) 16vw, (min-width: 640px) 25vw, 45vw")
      }
      className="object-cover object-top transition-transform duration-500 group-hover/card:scale-[1.04] motion-reduce:transition-none"
    />
  );
  return (
    <ClientGatedWrap
      access={access}
      href={href}
      transitionTypes={["nav-forward"]}
      className={`group/card relative block shrink-0 snap-start rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-dbz-bg ${
        width === "rail" ? "w-[124px] sm:w-[140px]" : "w-full"
      }`}
    >
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-white/[0.1] bg-dbz-card shadow-[0_4px_16px_rgba(0,0,0,.35)] transition-all duration-300 group-hover/card:border-dbz-orange/70 group-hover/card:shadow-[0_10px_28px_rgba(243,132,24,.18)] group-focus-visible/card:border-dbz-orange/70">
        {morphId !== undefined ? (
          <ViewTransition name={`character-img-${morphId}`} share="morph">
            {img}
          </ViewTransition>
        ) : (
          img
        )}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/25 to-transparent"
        />
        {raceBadge && (
          <span
            className={`pointer-events-none absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide backdrop-blur-sm ${raceBadgeTone(raceBadge)}`}
          >
            {raceBadge}
          </span>
        )}
        {typeof richnessPct === "number" && richnessPct > 0 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-black/50"
          >
            <div
              className="h-full bg-gradient-to-r from-dbz-orange to-dbz-amber transition-all"
              style={{ width: `${Math.max(8, Math.min(100, richnessPct))}%` }}
            />
          </div>
        )}
      </div>
      <div className="mt-2 px-0.5">
        <p className="truncate font-display text-[13px] font-semibold text-white/95 transition-colors group-hover/card:text-dbz-orange group-focus-visible/card:text-dbz-orange">
          {name}
        </p>
        {nameJa && (
          <p lang="ja" className="truncate font-jp text-[11px] leading-4 text-dbz-amber/75">
            {nameJa}
          </p>
        )}
        {(subtitle ?? race) && (
          <p className="line-clamp-2 text-xs leading-5 text-white/65">{subtitle ?? race}</p>
        )}
        {meta && <p className="line-clamp-2 text-xs leading-5 text-dbz-orange/90">{meta}</p>}
      </div>
    </ClientGatedWrap>
  );
}

/**
 * Grille de cartes de personnages : deux colonnes au téléphone, jusqu'à huit
 * sur grand écran. Une seule cadence pour toutes les listes de personnages.
 */
export function CharacterCardGrid({
  children,
  dense = false,
  className = "",
}: {
  children: ReactNode;
  /** Grille serrée (index de 1 300 fiches) plutôt que les listes d'une fiche. */
  dense?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`grid grid-cols-2 gap-x-3 gap-y-5 min-[420px]:grid-cols-3 sm:grid-cols-4 ${
        dense ? "md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8" : "lg:grid-cols-5 xl:grid-cols-6"
      } md:gap-x-4 ${className}`}
    >
      {children}
    </div>
  );
}
