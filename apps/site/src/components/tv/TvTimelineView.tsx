// SPDX-License-Identifier: Apache-2.0
"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { Film, Historique, Shenron, Tv } from "@aphrody/shenron-ui/icones";
import { resolveTvHref } from "@/lib/tv";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
} from "@/lib/tv-theme";
import { TvPageFrame } from "./TvPageFrame";
import { useTvHost } from "./TvSubNav";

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
  const isTvHost = useTvHost();
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const activeTheme = TV_THEME_CONFIG[themeMode];
  const counts = {
    episodes: episodesCount,
    movies: moviesCount,
    timeline: episodesCount + moviesCount + ageEventsCount,
  };

  if (empty) {
    return (
      <TvPageFrame active="timeline" counts={counts}>
        <div
          style={{
            backgroundColor: activeTheme.surface,
            borderColor: activeTheme.border,
          }}
          className="mx-auto my-20 max-w-md space-y-4 rounded-2xl border p-8 text-center"
        >
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.06]">
            <Shenron size={24} style={{ color: activeTheme.accent }} aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-[#F8F9FC]">Chronologie universelle</h1>
          <p className="text-sm text-[#A1A1AA]">
            La frise chronologique est en cours de synchronisation.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href={resolveTvHref(isTvHost, "/")}
              style={{ backgroundColor: activeTheme.accent, color: "#0F0F0F" }}
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold"
            >
              <Tv size={15} aria-hidden="true" />
              <span>Voir les épisodes</span>
            </Link>
            <Link
              href={resolveTvHref(isTvHost, "/movies")}
              style={{
                backgroundColor: activeTheme.elevated,
                borderColor: activeTheme.border,
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-sm font-medium text-[#F8F9FC]"
            >
              <Film size={15} aria-hidden="true" />
              <span>Voir les films</span>
            </Link>
          </div>
        </div>
      </TvPageFrame>
    );
  }

  return (
    <TvPageFrame active="timeline" counts={counts}>
      <header
        style={{
          backgroundColor: activeTheme.surface,
          borderColor: activeTheme.border,
        }}
        className="flex flex-col gap-4 rounded-2xl border p-6 md:flex-row md:items-end md:justify-between"
      >
        <div className="space-y-2">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#E4E4E7]">
            <Shenron size={13} style={{ color: activeTheme.accent }} aria-hidden="true" />
            <span>Frise officielle</span>
          </div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#F8F9FC] md:text-4xl">
            Chronologie universelle
          </h1>
          <p className="max-w-[66ch] text-sm leading-relaxed text-[#D4D4D8]">
            Tous les épisodes, films et dates clés de Dragon Ball, Z, GT, Super et Daima dans
            l’ordre officiel de visionnage.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <Link
            href={resolveTvHref(isTvHost, "/")}
            style={{
              backgroundColor: activeTheme.elevated,
              borderColor: activeTheme.border,
            }}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium text-[#F8F9FC] transition-colors hover:brightness-125"
          >
            <Tv size={13} style={{ color: activeTheme.accent }} aria-hidden="true" />
            <span>{episodesCount} épisodes</span>
          </Link>
          <Link
            href={resolveTvHref(isTvHost, "/movies")}
            style={{
              backgroundColor: activeTheme.elevated,
              borderColor: activeTheme.border,
            }}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium text-[#F8F9FC] transition-colors hover:brightness-125"
          >
            <Film size={13} style={{ color: activeTheme.accent }} aria-hidden="true" />
            <span>{moviesCount} films</span>
          </Link>
          {ageEventsCount > 0 && (
            <span
              style={{
                backgroundColor: activeTheme.elevated,
                borderColor: activeTheme.border,
              }}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium text-[#F8F9FC]"
            >
              <Historique size={13} style={{ color: activeTheme.accent }} aria-hidden="true" />
              <span>{ageEventsCount} repères Âge</span>
            </span>
          )}
        </div>
      </header>

      {atlasSlot}
      {tabsSlot}
    </TvPageFrame>
  );
}
