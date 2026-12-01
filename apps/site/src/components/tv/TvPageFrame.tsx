// SPDX-License-Identifier: Apache-2.0
"use client";

import type { ReactNode } from "react";
import type { TvSection } from "@/lib/tv";
import { TvSubNav } from "./TvSubNav";

export interface TvPageFrameProps {
  active: TvSection;
  /** Optional inline actions rendered alongside the TV sub-navigation bar. */
  headerAction?: ReactNode;
  children: ReactNode;
}

/**
 * Shared layout frame for all Shenron TV views (episodes, movies, movie detail, timeline).
 * Ensures a single consistent container, spacing, and navigation chrome without duplication.
 */
export function TvPageFrame({ active, headerAction, children }: TvPageFrameProps) {
  return (
    <div className="min-h-screen bg-dbz-bg pb-20 text-foreground transition-colors duration-200">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 pt-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dbz-border/80 pb-3">
          <TvSubNav active={active} bare />
          {headerAction}
        </div>
        {children}
      </div>
    </div>
  );
}
