"use client";

import { ExternalLink } from "@aphrody/shenron-ui/external";
import { assetMirrorUrl, DEFAULT_PUBLIC_ORIGINS } from "@aphrody/shenron-config/public-urls";
import Link from "next/link";
import Image from "next/image";
import { API_ORIGIN, ASSET_ORIGIN } from "@/lib/config";
import { mangaLibraryImageUrl } from "@/lib/manga-library-image";
import { CadreCase, PastilleTome } from "@aphrody/shenron-ui/toriyama/MotifsCouverture";
import { useMangaUIText } from "@/lib/manga-ui-text";
import { EDITION_PAR_SERIE, libelleSerie } from "@/lib/manga-editions";
import { formatVolumeReleaseDate } from "@/lib/manga-release-dates";
import { useState } from "react";
import { MangaPreviewBadge } from "./MangaPreviewNotice";

export interface VignetteVolume {
  id: number;
  volumeNumber: number;
  series?: string;
  title: string | null;
  cover: string | null;
  publishedAt?: number | null;
  isbn?: string | null;
  /** Verified bibliographic source for the volume, when available. */
  sourceUrl?: string | null;
  sourceLabel?: string | null;
}

/**
 * Vignette d'un tome de manga : couverture encadrée, pastilles de colorisation
 * (Couleur / N&B / Mixte) et de langue (FR / JP) visibles directement sur la miniature,
 * numéro de tome et date de sortie officielle dessous.
 */
export function VignetteTome({
  volume,
  href,
  idx = 0,
  couleur = false,
  hasColorVariant = false,
  status,
  priority = false,
  compact = false,
  previewPages,
}: {
  volume: VignetteVolume;
  href: string;
  idx?: number;
  /** Édition couleur : accent fuchsia et badge. */
  couleur?: boolean;
  /** Indique si ce tome N&B possède aussi une édition couleur consultable. */
  hasColorVariant?: boolean;
  /** État éditorial mesuré par la présence de chapitres lisibles. */
  status?: "available" | "to-complete" | "preview";
  previewPages?: number;
  priority?: boolean;
  compact?: boolean;
}) {
  const t = useMangaUIText();
  const [mirrorCover, setMirrorCover] = useState<string | null>(null);
  const [brokenCover, setBrokenCover] = useState<string | null>(null);
  const titre = volume.title ?? t("volume", { number: volume.volumeNumber });
  const editionMeta = volume.series ? EDITION_PAR_SERIE[volume.series] : undefined;
  const langLabel = editionMeta?.langue === "ja" ? "JP" : "FR";
  const colorKind = couleur
    ? "couleur"
    : editionMeta?.colorisation === "couleur"
      ? "couleur"
      : editionMeta?.colorisation === "mixte"
        ? "mixte"
        : "nb";
  const releaseDate = formatVolumeReleaseDate(volume.publishedAt);

  return (
    <div
      data-volume-id={volume.id}
      className="group min-w-0"
      style={{ animationDelay: `${Math.min(idx, 14) * 0.02}s` }}
    >
      <Link
        href={href}
        className={`block rounded-lg transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-background group-hover:-translate-y-1 ${
          couleur || colorKind === "couleur" ? "hover:brightness-110" : ""
        }`}
      >
        <CadreCase largeur={compact ? 160 : 220} className="overflow-visible">
          <div className="relative aspect-[2/3] overflow-hidden bg-dbz-bg">
            {!compact && (
              <div className="halftone pointer-events-none absolute inset-0 z-10 opacity-10" />
            )}
            {volume.cover && resolvedCoverSrc && volume.cover !== brokenCover ? (
              <Image
                src={resolvedCoverSrc}
                alt={titre}
                fill
                sizes={compact ? "(max-width: 640px) 45vw, 14vw" : "(max-width: 768px) 50vw, 16vw"}
                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                priority={priority}
                onError={() => {
                  if (
                    mirrorCover !== volume.cover &&
                    primaryCoverSrc &&
                    assetMirrorUrl(primaryCoverSrc, cdnOrigin, API_ORIGIN)
                  ) {
                    setMirrorCover(volume.cover);
                  } else {
                    setBrokenCover(volume.cover);
                  }
                }}
              />
            ) : (
              <div className="grid h-full w-full place-items-center bg-card">
                <span className="font-display select-none text-3xl text-[var(--muted-foreground)]">
                  {volume.volumeNumber}
                </span>
              </div>
            )}

            <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-black/85 via-black/15 to-black/35" />

            {/* Badges haut gauche : Colorisation (Couleur / N&B / Mixte) */}
            <div className="absolute top-1.5 left-1.5 z-20 flex flex-wrap gap-1">
              {colorKind === "couleur" && (
                <span className="rounded bg-fuchsia-500/95 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-white shadow">
                  {t("color")}
                </span>
              )}
              {colorKind === "nb" && (
                <span className="rounded border border-white/25 bg-zinc-900/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white/90">
                  N&amp;B
                </span>
              )}
              {colorKind === "mixte" && (
                <span className="rounded bg-amber-400/95 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-black shadow">
                  Mixte
                </span>
              )}
              {hasColorVariant && colorKind === "nb" && (
                <span className="rounded bg-fuchsia-500/95 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-white shadow">
                  + {t("color")}
                </span>
              )}
            </div>

            {/* Badges haut droite : Langue (FR / JP) */}
            <span
              className={`absolute top-1.5 right-1.5 z-20 rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide shadow ${
                langLabel === "JP" ? "bg-red-600/95 text-white" : "bg-sky-500/95 text-white"
              }`}
            >
              {langLabel}
            </span>

            {/* Bas de couverture : statut + numéro de tome */}
            <div className="absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-1.5 p-2">
              {status === "available" ? (
                <span className="rounded bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold uppercase text-black">
                  Lisible
                </span>
              ) : status === "to-complete" ? (
                <span className="rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-semibold text-white/75">
                  {t("toComplete")}
                </span>
              ) : (
                <span />
              )}
              <PastilleTome numero={volume.volumeNumber} taille={compact ? 28 : 36} surImage />
            </div>
          </div>
        </CadreCase>
      </Link>

      {status === "preview" && <MangaPreviewBadge count={previewPages ?? 0} />}

      <div className="mt-1.5 px-0.5">
        <p className="font-display line-clamp-1 text-xs font-semibold text-foreground transition-colors group-hover:text-dbz-orange">
          {titre}
        </p>
        <p className="mt-0.5 truncate text-[10px] tabular-nums text-[var(--muted-foreground)]">
          {releaseDate ??
            (volume.series
              ? libelleSerie(volume.series)
              : t("volume", { number: volume.volumeNumber }))}
        </p>
      </div>

      {volume.sourceUrl && !compact && (
        <p className="mt-1 truncate text-[10px] text-[var(--muted-foreground)]">
          <ExternalLink href={volume.sourceUrl} className="hover:text-foreground">
            {volume.sourceLabel ?? volume.sourceUrl}
          </ExternalLink>
        </p>
      )}
    </div>
  );
}
