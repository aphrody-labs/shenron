// SPDX-License-Identifier: Apache-2.0
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Download, ExternalLink, Image as ImageIcon, Scissors, Sparkles } from "lucide-react";

export interface EntityAssetActionBarProps {
  entityType: "manga" | "databook" | "character" | "episode" | "movie" | "saga";
  entityId: string;
  title: string;
  coverUrl?: string | null;
  cropChapterId?: number | null;
  className?: string;
}

/**
 * Shared reusable action bar converging Manga, Databooks, Wiki, TV, and Assets pages
 * onto one consistent set of context-linked download, poster SVG compose, panel crop,
 * and gallery actions.
 */
export function EntityAssetActionBar({
  entityType,
  entityId,
  title,
  coverUrl,
  cropChapterId,
  className = "",
}: EntityAssetActionBarProps) {
  const t = useTranslations("assetActions");
  const isNumeric = /^\d+$/.test(entityId);
  const query = isNumeric
    ? `type=${encodeURIComponent(entityType)}&id=${encodeURIComponent(entityId)}`
    : `type=${encodeURIComponent(entityType)}&slug=${encodeURIComponent(entityId)}`;

  const contextUrl = `/api/assets/context?${query}`;
  const composeUrl = `/api/assets/compose?${query}&layout=poster&embed=1`;
  const cropUrl = cropChapterId
    ? `/api/assets/crop?chapter=${cropChapterId}&page=1&x=0&y=0&w=1&h=1`
    : coverUrl
      ? `/api/assets/crop?src=${encodeURIComponent(coverUrl)}&x=0&y=0&w=1&h=1`
      : null;

  return (
    <div
      className={`flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-card/60 p-3 ${className}`}
      aria-label={t("ariaLabel", { title })}
    >
      {coverUrl && (
        <a
          href={coverUrl}
          download
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground transition hover:opacity-90"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {t("download")}
        </a>
      )}
      <a
        href={composeUrl}
        download={`${entityType}-${entityId}-poster.svg`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted"
      >
        <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        {t("posterSvg")}
      </a>
      {cropUrl && (
        <a
          href={cropUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
          {t("cropSvg")}
        </a>
      )}
      <a
        href={contextUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
      >
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        {t("jsonContext")}
      </a>
      <Link
        href={`/tv/gallery?q=${encodeURIComponent(title)}`}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
      >
        <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
        {t("tvGallery")}
      </Link>
    </div>
  );
}
