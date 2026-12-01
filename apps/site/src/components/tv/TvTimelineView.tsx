// SPDX-License-Identifier: Apache-2.0
"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { resolveTvHref } from "@/lib/tv";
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

  if (empty) {
    return (
      <TvPageFrame active="timeline">
        <div className="mx-auto my-24 max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-bold">Chronologie universelle</h1>
          <p className="text-sm text-muted-foreground">
            La frise chronologique est en cours de synchronisation.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href={resolveTvHref(isTvHost, "/")}
              className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              Voir les épisodes
            </Link>
            <Link
              href={resolveTvHref(isTvHost, "/movies")}
              className="inline-flex min-h-11 items-center rounded-full border border-dbz-border bg-dbz-card px-5 text-sm font-medium text-foreground"
            >
              Voir les films
            </Link>
          </div>
        </div>
      </TvPageFrame>
    );
  }

  return (
    <TvPageFrame active="timeline">
      <header className="flex flex-col gap-3 rounded-2xl border border-dbz-border bg-dbz-card p-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-foreground md:text-4xl">
            Chronologie universelle
          </h1>
          <p className="max-w-[66ch] text-sm leading-relaxed text-muted-foreground">
            Tous les épisodes, films et dates clés de Dragon Ball, Z, GT, Super et Daima dans
            l’ordre officiel de visionnage.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
          <span className="rounded-full border border-dbz-border bg-muted px-3 py-1.5 font-medium text-foreground">
            {episodesCount} épisodes
          </span>
          <span className="rounded-full border border-dbz-border bg-muted px-3 py-1.5 font-medium text-foreground">
            {moviesCount} films
          </span>
          {ageEventsCount > 0 && (
            <span className="rounded-full border border-dbz-border bg-muted px-3 py-1.5 font-medium text-foreground">
              {ageEventsCount} repères Âge
            </span>
          )}
        </div>
      </header>

      {atlasSlot}
      {tabsSlot}
    </TvPageFrame>
  );
}
