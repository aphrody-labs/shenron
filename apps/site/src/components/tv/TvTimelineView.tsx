// SPDX-License-Identifier: Apache-2.0
"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
} from "@/lib/tv-theme";

export interface TvTimelineViewProps {
  empty: boolean;
  episodesCount: number;
  moviesCount: number;
  ageEventsCount: number;
  atlasSlot?: ReactNode;
  tabsSlot?: ReactNode;
}

export function TvTimelineView({
  empty,
  episodesCount,
  moviesCount,
  ageEventsCount,
  atlasSlot,
  tabsSlot,
}: TvTimelineViewProps) {
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const activeTheme = TV_THEME_CONFIG[themeMode];

  if (empty) {
    return (
      <div
        data-shenron-theme={themeMode}
        style={{ backgroundColor: activeTheme.bg, backgroundImage: activeTheme.aura }}
        className="flex min-h-screen items-center justify-center p-8 text-[#F8F9FC]"
      >
        <div className="max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-bold">Chronologie universelle</h1>
          <p className="text-sm text-[#B2BBC5]">
            La frise chronologique est en cours de synchronisation.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/tv"
              style={{ backgroundColor: activeTheme.accent, color: "#121317" }}
              className="inline-flex min-h-[44px] items-center rounded-full px-5 text-sm font-semibold"
            >
              Voir les épisodes
            </Link>
            <Link
              href="/tv/movies"
              className="inline-flex min-h-[44px] items-center rounded-full bg-white/[0.08] px-5 text-sm font-medium text-[#F8F9FC]"
            >
              Voir les films
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-shenron-theme={themeMode}
      style={{ backgroundColor: activeTheme.bg, backgroundImage: activeTheme.aura }}
      className="min-h-screen pb-20 text-[#F8F9FC] transition-colors duration-300"
    >
      <div className="mx-auto flex max-w-[1680px] flex-col gap-6 px-4 pt-6 lg:px-6">
        <header
          style={{ backgroundColor: activeTheme.surface, borderColor: activeTheme.border }}
          className="flex flex-col gap-3 rounded-2xl border p-6 md:flex-row md:items-end md:justify-between"
        >
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-[-0.02em] md:text-4xl">
              Chronologie universelle
            </h1>
            <p className="max-w-[66ch] text-sm leading-relaxed text-[#B2BBC5]">
              Tous les épisodes, films et dates clés de Dragon Ball, Z, GT, Super et Daima dans
              l’ordre officiel de visionnage.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#B2BBC5] tabular-nums">
            <span className="rounded-full bg-white/[0.07] px-3 py-1.5 font-medium text-[#F8F9FC]">
              {episodesCount} épisodes
            </span>
            <span className="rounded-full bg-white/[0.07] px-3 py-1.5 font-medium text-[#F8F9FC]">
              {moviesCount} films
            </span>
            <span className="rounded-full bg-white/[0.07] px-3 py-1.5 font-medium text-[#F8F9FC]">
              {ageEventsCount} repères d’âge
            </span>
          </div>
        </header>

        {atlasSlot}

        <section id="frise" className="scroll-mt-24">
          {tabsSlot}
        </section>
      </div>
    </div>
  );
}
