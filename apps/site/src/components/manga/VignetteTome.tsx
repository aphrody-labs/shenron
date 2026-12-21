// SPDX-License-Identifier: Apache-2.0
"use client";

import { ExternalLink } from "@aphrody/shenron-ui/external";
import Link from "next/link";
import Image from "next/image";
import { isLandscapeJacketCover, mangaCoverVariantUrl } from "@/lib/manga-cover-variant";
import { PastilleTome } from "@aphrody/shenron-ui/toriyama/MotifsCouverture";
import { useLocale, useTranslations } from "next-intl";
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
 * Compact Dragon Ball FR manga volume cover card:
 * - Edge-resized AVIF/WebP thumbnail for heavy covers (`assets/wiki/*`, `assets/ext/*`)
 * - Smart front-cover framing (`object-left`) for landscape Japanese full-jacket scans (Kanzenban)
 * - Overlay badges (colorization, language, read progress, volume number, title & year)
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
  isRead = false,
  sagaAccentClass,
}: {
  volume: VignetteVolume;
  href: string;
  idx?: number;
  /** Full-color edition accent and badge. */
  couleur?: boolean;
  /** Indicates this B&W volume also has a readable Full Color edition. */
  hasColorVariant?: boolean;
  /** Editorial status derived from readable chapter availability. */
  status?: "available" | "to-complete" | "preview";
  previewPages?: number;
  priority?: boolean;
  compact?: boolean;
  /** True when the user has read at least one chapter of this volume. */
  isRead?: boolean;
  /** Optional saga accent bar at the very bottom of the card. */
  sagaAccentClass?: string | null;
}) {
  const t = useTranslations("mangaUi");
  const tLib = useTranslations("mangaCatalog.library");
  const tBadge = useTranslations("mangaCatalog.badge");
  const locale = useLocale();
  const [brokenCover, setBrokenCover] = useState<string | null>(null);
  const [detectedLandscape, setDetectedLandscape] = useState(false);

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
  const releaseDate = formatVolumeReleaseDate(volume.publishedAt, locale);
  const landscapeJacket =
    detectedLandscape || isLandscapeJacketCover(volume.series, volume.cover);
  const thumbSrc = volume.cover ? mangaCoverVariantUrl(volume.cover, 360) : null;

  return (
    <div
      data-volume-id={volume.id}
      className="group min-w-0"
      style={{ animationDelay: `${Math.min(idx, 14) * 0.015}s` }}
    >
      <Link
        href={href}
        className={`relative block overflow-hidden rounded-xl border bg-dbz-bg transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange focus-visible:ring-offset-2 focus-visible:ring-offset-background group-hover:-translate-y-1 ${
          isRead
            ? "border-emerald-400/55 shadow-[0_8px_22px_-10px_rgba(16,185,129,0.45)]"
            : couleur || colorKind === "couleur"
              ? "border-fuchsia-400/40 group-hover:border-fuchsia-400/80 group-hover:shadow-[0_12px_26px_-10px_rgba(217,70,239,0.4)]"
              : "border-white/15 group-hover:border-dbz-orange/80 group-hover:shadow-[0_12px_26px_-10px_rgba(255,107,0,0.35)]"
        }`}
      >
        <div className="relative aspect-[2/3] w-full overflow-hidden bg-dbz-bg">
          {thumbSrc && volume.cover !== brokenCover ? (
            <Image
              unoptimized
              src={thumbSrc}
              alt={titre}
              fill
              sizes={compact ? "(max-width: 640px) 45vw, 14vw" : "(max-width: 768px) 50vw, 16vw"}
              className={`object-cover transition-transform duration-300 group-hover:scale-[1.04] ${
                landscapeJacket ? "object-left" : "object-center"
              }`}
              priority={priority}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth > img.naturalHeight * 1.1) {
                  setDetectedLandscape(true);
                }
              }}
              onError={() => setBrokenCover(volume.cover)}
            />
          ) : (
            <div className="grid h-full w-full place-items-center bg-card">
              <span className="font-display select-none text-3xl text-[var(--muted-foreground)]">
                {volume.volumeNumber}
              </span>
            </div>
          )}

          {/* Overlay gradients for crisp legibility over cover artwork */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-14 bg-gradient-to-b from-black/70 via-black/25 to-transparent"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-28 bg-gradient-to-t from-black/95 via-black/70 to-transparent"
          />

          {/* Top-left: Colorization badges */}
          <div className="absolute top-1.5 left-1.5 z-20 flex flex-wrap gap-1">
            {colorKind === "couleur" && (
              <span className="rounded bg-fuchsia-500/95 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-white shadow">
                {t("color")}
              </span>
            )}
            {colorKind === "nb" && (
              <span className="rounded border border-white/25 bg-zinc-900/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white/95">
                {tBadge("blackWhite")}
              </span>
            )}
            {colorKind === "mixte" && (
              <span className="rounded bg-amber-400/95 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-black shadow">
                {tBadge("mixed")}
              </span>
            )}
            {hasColorVariant && colorKind === "nb" && (
              <span className="rounded bg-fuchsia-500/95 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-white shadow">
                + {t("color")}
              </span>
            )}
          </div>

          {/* Top-right: Language + Read indicator */}
          <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-1">
            {isRead && (
              <span className="rounded bg-emerald-500/95 px-1.5 py-0.5 text-[9px] font-black uppercase text-black shadow">
                {tLib("readBadge")}
              </span>
            )}
            <span
              className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide shadow ${
                langLabel === "JP" ? "bg-red-600/95 text-white" : "bg-sky-500/95 text-white"
              }`}
            >
              {langLabel}
            </span>
          </div>

          {/* Bottom overlay: Title, date, readable badge, and volume pill */}
          <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-1 p-2">
            <div className="flex items-end justify-between gap-1">
              <div className="min-w-0 flex-1">
                {status === "available" ? (
                  <span className="inline-block rounded bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold uppercase text-black">
                    {tBadge("readable")}
                  </span>
                ) : status === "to-complete" ? (
                  <span className="inline-block rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-semibold text-white/75">
                    {t("toComplete")}
                  </span>
                ) : null}
              </div>
              <PastilleTome numero={volume.volumeNumber} taille={compact ? 26 : 32} surImage />
            </div>

            {compact && (
              <div className="min-w-0">
                <p className="font-display line-clamp-1 text-[11px] font-bold leading-tight text-white group-hover:text-dbz-yellow">
                  {titre}
                </p>
                {releaseDate && (
                  <p className="truncate text-[9px] font-medium tabular-nums text-white/65">
                    {releaseDate}
                  </p>
                )}
              </div>
            )}
          </div>

          {sagaAccentClass && (
            <span
              aria-hidden
              className={`pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2.5px] ${sagaAccentClass}`}
            />
          )}
        </div>
      </Link>

      {status === "preview" && <MangaPreviewBadge count={previewPages ?? 0} />}

      {!compact && (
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
          {volume.sourceUrl && (
            <p className="mt-1 truncate text-[10px] text-[var(--muted-foreground)]">
              <ExternalLink href={volume.sourceUrl} className="hover:text-foreground">
                {volume.sourceLabel ?? volume.sourceUrl}
              </ExternalLink>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
