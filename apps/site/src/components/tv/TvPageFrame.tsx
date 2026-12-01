// SPDX-License-Identifier: Apache-2.0
"use client";

import type { ReactNode } from "react";
import type { TvSection } from "@/lib/tv";

export interface TvPageFrameProps {
  active: TvSection;
  /** Optional inline actions rendered above the TV content area. */
  headerAction?: ReactNode;
  children: ReactNode;
}

/**
 * Shared layout frame for all Shenron TV views (movies, movie detail, timeline).
 * Top navigation lives once in `TvTopAppBar` (no duplicate sub-nav bars).
 */
export function TvPageFrame({ headerAction, children }: TvPageFrameProps) {
  return (
    <div className="min-h-screen bg-dbz-bg pb-20 text-foreground transition-colors duration-200">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 pt-6 lg:px-8">
        {headerAction && (
          <div className="flex flex-wrap items-center justify-end gap-3">{headerAction}</div>
        )}
        {children}
      </div>
    </div>
  );
}
