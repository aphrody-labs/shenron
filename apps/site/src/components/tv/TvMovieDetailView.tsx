// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Maximize2,
  Minimize2,
  Share2,
} from "lucide-react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { TrackHistory } from "@/components/history/TrackHistory";
import { EntityAssetActionBar } from "@/components/media/EntityAssetActionBar";
import { resolveTvHref, type TvNavLink } from "@/lib/tv";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
} from "@/lib/tv-theme";
import { toast } from "@/lib/toast";
import { TvPageFrame } from "./TvPageFrame";
import { useTvHost } from "./TvSubNav";

export interface TvRelatedMovieItem {
  id: number;
  slug: string;
  title: string;
  poster?: string | null;
  year: number | null;
  durationMin: number | null;
}

export interface TvMovieDetailViewProps {
  movieId: number;
  slug: string;
  title: string;
  titleJa?: string | null;
  seriesLabel: string;
  year: number | null;
  durationMin: number | null;
  poster?: string | null;
  synopsis?: string | null;
  canonicalUrl: string;
  player: ReactNode;
  prev?: TvNavLink | null;
  next?: TvNavLink | null;
  relatedMovies?: TvRelatedMovieItem[];
}

const EMPTY_RELATED_MOVIES: TvRelatedMovieItem[] = [];

export function TvMovieDetailView({
  movieId,
  slug,
  title,
  titleJa,
  seriesLabel,
  year,
  durationMin,
  poster,
  synopsis,
  canonicalUrl,
  player,
  prev,
  next,
  relatedMovies = EMPTY_RELATED_MOVIES,
}: TvMovieDetailViewProps) {
  const t = useTranslations("tv");
  const tWatch = useTranslations("tv.watch");
  const tMedia = useTranslations("mediaPlayback");
  const isTvHost = useTvHost();
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const activeTheme = TV_THEME_CONFIG[themeMode];
  const [isTheater, setIsTheater] = useState(false);
  const [copied, setCopied] = useState(false);

  const movieHref = resolveTvHref(isTvHost, `/movies/${slug}`);

  const handleShare = async () => {
    try {
      await navigator.clipboard?.writeText(canonicalUrl);
      setCopied(true);
      toast.success(t("linkCopied"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <TvPageFrame active="movies">
      <TrackHistory
        kind="movie"
        id={movieId}
        title={title}
        href={movieHref}
        image={poster}
        caption={year ? `${seriesLabel} · ${year}` : seriesLabel}
      />

      {/* Unified Cinema Header & Actions */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA] tabular-nums">
            <span
              style={{
                backgroundColor: activeTheme.surface,
                borderColor: activeTheme.border,
              }}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium text-[#F8F9FC]"
            >
              <Film
                className="h-3.5 w-3.5"
                style={{ color: activeTheme.accent }}
                aria-hidden="true"
              />
              {seriesLabel}
            </span>
            {year && <span>{year}</span>}
            {durationMin && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {tMedia("durationMinutes", { minutes: durationMin })}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#F8F9FC] md:text-3xl">
            {title}
          </h1>
          {titleJa && (
            <p className="text-sm text-[#A1A1AA]" lang="ja">
              {titleJa}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FavoriteButton
            kind="movie"
            id={movieId}
            title={title}
            href={movieHref}
            image={poster}
            caption={seriesLabel}
          />
          <button
            type="button"
            onClick={() => void handleShare()}
            style={{
              backgroundColor: activeTheme.surface,
              borderColor: activeTheme.border,
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-semibold text-[#F8F9FC] transition-colors hover:brightness-125 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            ) : (
              <Share2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copied ? t("linkCopied") : tWatch("share")}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsTheater((v) => !v)}
            aria-pressed={isTheater}
            style={{
              backgroundColor: isTheater ? activeTheme.accent : activeTheme.surface,
              borderColor: activeTheme.border,
              color: isTheater ? "#0F0F0F" : "#F8F9FC",
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors hover:brightness-115 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
          >
            {isTheater ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isTheater ? t("theaterOff") : t("theaterOn")}</span>
          </button>
        </div>
      </header>

      {/* Player + Navigation & Related Rail */}
      <div
        className={
          isTheater
            ? "flex flex-col gap-6"
            : "grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"
        }
      >
        <div className="flex min-w-0 flex-col gap-5">
          <div
            style={{ borderColor: activeTheme.border }}
            className="overflow-hidden rounded-2xl border bg-black shadow-md"
          >
            {player}
          </div>

          {synopsis && (
            <section
              style={{
                backgroundColor: activeTheme.surface,
                borderColor: activeTheme.border,
              }}
              className="rounded-2xl border p-4 md:p-5"
            >
              <p className="max-w-[70ch] text-sm leading-relaxed text-[#D4D4D8]">{synopsis}</p>
            </section>
          )}

          <EntityAssetActionBar
            entityType="movie"
            entityId={String(movieId)}
            title={title}
            coverUrl={poster}
          />
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          {(prev || next) && (
            <div
              style={{
                backgroundColor: activeTheme.surface,
                borderColor: activeTheme.border,
              }}
              className="flex flex-col gap-3 rounded-2xl border p-4"
            >
              <h2 className="text-xs font-semibold text-[#A1A1AA]">{t("movieNavigation")}</h2>
              <div className="flex flex-col gap-2">
                {prev && (
                  <Link
                    href={resolveTvHref(isTvHost, `/movies/${prev.slug}`)}
                    style={{
                      backgroundColor: activeTheme.elevated,
                      borderColor: activeTheme.border,
                    }}
                    className="flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium text-[#F8F9FC] transition-colors hover:brightness-125 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
                  >
                    <ChevronLeft className="h-4 w-4 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                    <span className="line-clamp-2">{prev.title}</span>
                  </Link>
                )}
                {next && (
                  <Link
                    href={resolveTvHref(isTvHost, `/movies/${next.slug}`)}
                    style={{
                      backgroundColor: activeTheme.elevated,
                      borderColor: activeTheme.border,
                    }}
                    className="flex min-h-11 items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium text-[#F8F9FC] transition-colors hover:brightness-125 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
                  >
                    <span className="line-clamp-2">{next.title}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          )}

          {relatedMovies.length > 0 && (
            <div
              style={{
                backgroundColor: activeTheme.surface,
                borderColor: activeTheme.border,
              }}
              className="flex flex-col gap-3 rounded-2xl border p-4"
            >
              <h2 className="text-xs font-semibold text-[#A1A1AA]">{t("relatedMovies")}</h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                {relatedMovies.map((item) => (
                  <Link
                    key={item.id}
                    href={resolveTvHref(isTvHost, `/movies/${item.slug}`)}
                    style={{
                      backgroundColor: activeTheme.elevated,
                      borderColor: activeTheme.border,
                    }}
                    className="group flex items-center gap-3 rounded-xl border p-2 transition-colors hover:brightness-125 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
                  >
                    <div className="w-12 shrink-0 overflow-hidden rounded-lg bg-black">
                      <AspectRatio ratio={2 / 3} fit="cover">
                        {item.poster ? (
                          <img
                            src={item.poster}
                            alt={item.title}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-[#A1A1AA]">
                            <Film className="h-4 w-4" aria-hidden="true" />
                          </div>
                        )}
                      </AspectRatio>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-xs font-semibold text-[#F8F9FC]">
                        {item.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#A1A1AA] tabular-nums">
                        {item.year ?? ""}
                        {item.year && item.durationMin ? " · " : ""}
                        {item.durationMin
                          ? tMedia("durationMinutes", { minutes: item.durationMin })
                          : ""}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </TvPageFrame>
  );
}
