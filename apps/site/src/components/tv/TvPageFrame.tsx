// SPDX-License-Identifier: Apache-2.0
"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import type { TvSection } from "@/lib/tv";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
} from "@/lib/tv-theme";
import { TvSubNav } from "./TvSubNav";

export interface TvPageFrameProps {
  active: TvSection;
  /** Optional inline actions rendered alongside the unified TV navigation bar. */
  headerAction?: ReactNode;
  children: ReactNode;
}

/**
 * Single unified cinema layout frame shared by all DBFR TV views
 * (Episodes `/`, Movies & OVAs `/movies`, Movie detail `/movies/[slug]`, Timeline `/timeline`).
 * Synchronizes the active TV visual theme, max-w-[1680px] canvas, and section tabs inside
 * the unified DRAGONBALL.FR AppShell.
 */
export function TvPageFrame({ active, headerAction, children }: TvPageFrameProps) {
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const activeTheme = TV_THEME_CONFIG[themeMode];

  return (
    <div
      style={{ backgroundColor: activeTheme.bg }}
      className="min-h-screen pb-20 text-[#F1F1F1] transition-colors duration-300"
    >
      <div className="mx-auto flex max-w-[1680px] flex-col gap-5 px-4 pt-5 lg:px-6">
        <div
          style={{ borderColor: activeTheme.border }}
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"
        >
          <TvSubNav active={active} bare />
          {headerAction}
        </div>
        {children}
      </div>
    </div>
  );
}
