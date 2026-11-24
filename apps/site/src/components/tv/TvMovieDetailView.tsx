// SPDX-License-Identifier: Apache-2.0
"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, Clock, History } from "lucide-react";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
} from "@/lib/tv-theme";

export interface TvMovieDetailViewProps {
  title: string;
  titleJa?: string | null;
  seriesLabel: string;
  year: number | null;
  durationMin: number | null;
  synopsis?: string | null;
  player: ReactNode;
  prev?: { slug: string; title: string } | null;
  next?: { slug: string; title: string } | null;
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
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const activeTheme = TV_THEME_CONFIG[themeMode];

  return (
    <div
      data-shenron-theme={themeMode}
      style={{ backgroundColor: activeTheme.bg, backgroundImage: activeTheme.aura }}
      className="min-h-screen text-[#F8F9FC] pb-20 transition-colors duration-300"
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 pt-5 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/tv/movies"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/[0.08] px-4 text-xs font-medium text-[#F8F9FC] transition-colors hover:bg-white/[0.15] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Tous les films</span>
          </Link>
          <Link
            href="/tv/timeline"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/[0.08] px-4 text-xs font-medium text-[#F8F9FC] transition-colors hover:bg-white/[0.15] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <History size={15} aria-hidden="true" />
            <span>Chronologie</span>
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl bg-black ring-1 ring-white/[0.10]">
          {player}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="flex flex-col gap-3">
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#F8F9FC] md:text-3xl">
              {title}
            </h1>
            {titleJa && (
              <p className="text-sm text-[#A1A1AA]" lang="ja">
                {titleJa}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#B2BBC5] tabular-nums">
              <span className="rounded-full bg-white/[0.08] px-3 py-1 font-medium text-[#F8F9FC]">
                {seriesLabel}
              </span>
              {year && <span>{year}</span>}
              {durationMin && (
                <span className="inline-flex items-center gap-1">
                  <Clock size={13} aria-hidden="true" />
                  {durationMin} min
                </span>
              )}
            </div>
            {synopsis && (
              <div
                style={{ backgroundColor: activeTheme.surface, borderColor: activeTheme.border }}
                className="rounded-xl border p-5 text-sm leading-relaxed text-[#E4E4E7]"
              >
                <p className="max-w-[54ch]">{synopsis}</p>
              </div>
            )}
          </section>

          <aside className="flex flex-col gap-3">
            {prev && (
              <Link
                href={`/tv/movies/${prev.slug}`}
                style={{ backgroundColor: activeTheme.surface, borderColor: activeTheme.border }}
                className="flex min-h-[44px] items-center gap-3 rounded-xl border p-3 transition-colors hover:bg-white/[0.08] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <ArrowLeft size={16} className="shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[11px] text-[#A1A1AA]">Précédent</p>
                  <p className="truncate text-sm font-medium text-[#F8F9FC]">{prev.title}</p>
                </div>
              </Link>
            )}
            {next && (
              <Link
                href={`/tv/movies/${next.slug}`}
                style={{ backgroundColor: activeTheme.surface, borderColor: activeTheme.border }}
                className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl border p-3 transition-colors hover:bg-white/[0.08] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <div className="min-w-0">
                  <p className="text-[11px] text-[#A1A1AA]">Suivant</p>
                  <p className="truncate text-sm font-medium text-[#F8F9FC]">{next.title}</p>
                </div>
                <ArrowRight size={16} className="shrink-0 text-[#A1A1AA]" aria-hidden="true" />
              </Link>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
