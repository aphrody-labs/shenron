// SPDX-License-Identifier: Apache-2.0
"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Film, FlecheDroite, FlecheGauche, Historique, Horloge } from "@aphrody/shenron-ui/icones";
import { resolveTvHref, type TvNavLink } from "@/lib/tv";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
} from "@/lib/tv-theme";
import { TvPageFrame } from "./TvPageFrame";
import { useTvHost } from "./TvSubNav";

export interface TvMovieDetailViewProps {
  title: string;
  titleJa?: string | null;
  seriesLabel: string;
  year: number | null;
  durationMin: number | null;
  synopsis?: string | null;
  player: ReactNode;
  prev?: TvNavLink | null;
  next?: TvNavLink | null;
}

export function TvMovieDetailView({
  title,
  titleJa,
  seriesLabel,
  year,
  durationMin,
  synopsis,
  player,
  prev,
  next,
}: TvMovieDetailViewProps) {
  const t = useTranslations("tv");
  const tCategories = useTranslations("categories");
  const tBestOf = useTranslations("home.bestof");
  const tMedia = useTranslations("mediaPlayback");
  const isTvHost = useTvHost();
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const activeTheme = TV_THEME_CONFIG[themeMode];

  return (
    <TvPageFrame
      active="movies"
      headerAction={
        <>
          <Link
            href={resolveTvHref(isTvHost, "/movies")}
            style={{
              backgroundColor: activeTheme.elevated,
              borderColor: activeTheme.border,
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-xs font-medium text-[#F8F9FC] transition-colors hover:brightness-125 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <FlecheGauche size={15} aria-hidden="true" />
            <span>{tBestOf("movies.all")}</span>
          </Link>
          <Link
            href={resolveTvHref(isTvHost, "/timeline")}
            style={{
              backgroundColor: activeTheme.elevated,
              borderColor: activeTheme.border,
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-xs font-medium text-[#D4D4D8] transition-colors hover:brightness-125 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <Historique size={14} aria-hidden="true" />
            <span>{tCategories("chronologie.label")}</span>
          </Link>
        </>
      }
    >
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA] tabular-nums">
          <span
            style={{
              backgroundColor: activeTheme.surface,
              borderColor: activeTheme.border,
            }}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium text-[#F8F9FC]"
          >
            <Film size={12} style={{ color: activeTheme.accent }} aria-hidden="true" />
            {seriesLabel}
          </span>
          {year && <span>{year}</span>}
          {durationMin && (
            <span className="inline-flex items-center gap-1">
              <Horloge size={13} aria-hidden="true" />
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
      </header>

      <div
        style={{ borderColor: activeTheme.border }}
        className="overflow-hidden rounded-2xl border bg-black shadow-md"
      >
        {player}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="flex flex-col gap-3">
          {synopsis && (
            <div
              style={{
                backgroundColor: activeTheme.surface,
                borderColor: activeTheme.border,
              }}
              className="rounded-xl border p-4 md:p-5"
            >
              <p className="max-w-[70ch] text-sm leading-relaxed text-[#D4D4D8]">{synopsis}</p>
            </div>
          )}
        </section>

        <aside
          style={{
            backgroundColor: activeTheme.surface,
            borderColor: activeTheme.border,
          }}
          className="flex flex-col gap-3 rounded-2xl border p-4"
        >
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#A1A1AA]">
            {t("movieNavigation")}
          </h2>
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
                <FlecheGauche size={15} className="shrink-0 text-[#A1A1AA]" aria-hidden="true" />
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
                <FlecheDroite size={15} className="shrink-0 text-[#A1A1AA]" aria-hidden="true" />
              </Link>
            )}
          </div>
        </aside>
      </div>
    </TvPageFrame>
  );
}
