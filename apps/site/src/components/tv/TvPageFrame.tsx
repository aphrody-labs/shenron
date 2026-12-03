// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSyncExternalStore, type ReactNode } from "react";
import { DragonBall } from "@aphrody/shenron-ui/icones";
import { resolveTvHref, type TvSection, type TvSubNavCounts } from "@/lib/tv";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
} from "@/lib/tv-theme";
import { TvSubNav, useTvHost } from "./TvSubNav";

export interface TvPageFrameProps {
  active: TvSection;
  /** Optional live section counts surfaced as badges in the unified TV navigation bar. */
  counts?: TvSubNavCounts;
  /** Optional inline actions rendered alongside the unified TV navigation bar. */
  headerAction?: ReactNode;
  children: ReactNode;
}

/**
 * Single unified cinema layout frame shared by all DBFR TV views
 * (Episodes `/`, Movies & OVAs `/movies`, Movie detail `/movies/[slug]`, Timeline `/timeline`).
 * Synchronizes the active TV visual theme, aura, max-w-[1680px] canvas, and section tabs inside
 * the unified DRAGONBALL.FR AppShell.
 */
export function TvPageFrame({ active, counts, headerAction, children }: TvPageFrameProps) {
  const t = useTranslations("tv");
  const isTvHost = useTvHost();
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const activeTheme = TV_THEME_CONFIG[themeMode];

  return (
    <div
      data-shenron-theme={themeMode}
      style={{ backgroundColor: activeTheme.bg, backgroundImage: activeTheme.aura }}
      className="min-h-screen pb-20 text-[#F8F9FC] transition-colors duration-300"
    >
      <div className="mx-auto flex max-w-[1680px] flex-col gap-5 px-4 pt-5 lg:px-6">
        <div
          style={{
            backgroundColor: activeTheme.surface,
            borderColor: activeTheme.border,
          }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 shadow-sm"
        >
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={resolveTvHref(isTvHost, "/")}
              aria-label={t("frameHome")}
              className="inline-flex min-h-10 items-center gap-2 rounded-full px-2 text-sm font-bold tracking-tight text-white transition-opacity hover:opacity-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <span
                style={{ color: activeTheme.accent }}
                className="inline-flex items-center justify-center"
              >
                <DragonBall size={20} aria-hidden="true" />
              </span>
              <span className="hidden sm:inline">DBFR TV</span>
            </Link>
            <span
              aria-hidden="true"
              style={{ backgroundColor: activeTheme.border }}
              className="hidden h-5 w-px sm:inline-block"
            />
            <TvSubNav active={active} counts={counts} bare />
          </div>
          {headerAction && <div className="flex flex-wrap items-center gap-2">{headerAction}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}
