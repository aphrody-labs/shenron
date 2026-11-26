// SPDX-License-Identifier: Apache-2.0
"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Clock, History } from "lucide-react";
import { TvSubNav, resolveTvHref, useTvHost } from "./TvSubNav";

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
  const isTvHost = useTvHost();

  return (
    <div className="min-h-screen bg-dbz-bg pb-20 text-foreground transition-colors duration-200">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 pt-5 lg:px-8">
        <TvSubNav active="movies" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={resolveTvHref(isTvHost, "/movies")}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-dbz-border bg-dbz-card px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Tous les films</span>
          </Link>
          <Link
            href={resolveTvHref(isTvHost, "/timeline")}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-dbz-border bg-dbz-card px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <History size={15} aria-hidden="true" />
            <span>Chronologie</span>
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-dbz-border bg-black shadow-md">
          {player}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="flex flex-col gap-3">
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-foreground md:text-3xl">
              {title}
            </h1>
            {titleJa && (
              <p className="text-sm text-muted-foreground" lang="ja">
                {titleJa}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
              <span className="rounded-full border border-dbz-border bg-muted px-3 py-1 font-medium text-foreground">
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
              <p className="max-w-[70ch] text-sm leading-relaxed text-muted-foreground">
                {synopsis}
              </p>
            )}
          </section>

          <aside className="flex flex-col gap-3 rounded-2xl border border-dbz-border bg-dbz-card p-4">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Navigation films
            </h2>
            <div className="flex flex-col gap-2">
              {prev && (
                <Link
                  href={resolveTvHref(isTvHost, `/movies/${prev.slug}`)}
                  className="flex min-h-11 items-center gap-2.5 rounded-xl border border-dbz-border bg-muted/50 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ArrowLeft
                    size={15}
                    className="shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="line-clamp-2">{prev.title}</span>
                </Link>
              )}
              {next && (
                <Link
                  href={resolveTvHref(isTvHost, `/movies/${next.slug}`)}
                  className="flex min-h-11 items-center justify-between gap-2.5 rounded-xl border border-dbz-border bg-muted/50 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="line-clamp-2">{next.title}</span>
                  <ArrowRight
                    size={15}
                    className="shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
