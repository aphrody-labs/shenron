// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Clapperboard, History, Tv } from "lucide-react";
import { isTvHostname, resolveTvHref, type TvSection } from "@/lib/tv";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
} from "@/lib/tv-theme";

export { resolveTvHref };

const subscribeHost = () => () => {};
const readIsTvHost = () => typeof window !== "undefined" && isTvHostname(window.location.hostname);
const serverFalse = () => false;

export function useTvHost(): boolean {
  return useSyncExternalStore(subscribeHost, readIsTvHost, serverFalse);
}

export interface TvSubNavProps {
  active: TvSection;
  /** Omit the bottom border/padding when rendered inside `TvPageFrame`. */
  bare?: boolean;
}

export function TvSubNav({ active, bare = false }: TvSubNavProps) {
  const isTvHost = useTvHost();
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const activeTheme = TV_THEME_CONFIG[themeMode];

  const items = [
    {
      id: "episodes" as const,
      href: resolveTvHref(isTvHost, "/"),
      label: "TV & Épisodes",
      Icon: Tv,
    },
    {
      id: "movies" as const,
      href: resolveTvHref(isTvHost, "/movies"),
      label: "Films & OAV",
      Icon: Clapperboard,
    },
    {
      id: "timeline" as const,
      href: resolveTvHref(isTvHost, "/timeline"),
      label: "Chronologie",
      Icon: History,
    },
  ];

  return (
    <nav
      aria-label="Navigation DBFR TV"
      className={
        bare
          ? "flex flex-wrap items-center gap-2"
          : "flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-3"
      }
    >
      {items.map(({ id, href, label, Icon }) => {
        const isCurrent = active === id;
        return (
          <Link
            key={id}
            href={href}
            aria-current={isCurrent ? "page" : undefined}
            style={
              isCurrent
                ? {
                    backgroundColor: activeTheme.accent,
                    color: "#0F0F0F",
                  }
                : undefined
            }
            className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 ${
              isCurrent
                ? "shadow-sm"
                : "border border-white/[0.1] bg-white/[0.04] text-[#D4D4D8] hover:border-white/25 hover:bg-white/[0.09] hover:text-white"
            }`}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
