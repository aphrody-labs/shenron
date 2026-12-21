// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { Film, History, Image as ImageIcon, Tv } from "lucide-react";
import { isTvHostname, resolveTvHref, type TvSection } from "@/lib/tv";
import { useMe } from "@/lib/use-me";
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
  const t = useTranslations("tv");
  const tCategories = useTranslations("categories");
  const isTvHost = useTvHost();
  const me = useMe();
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const activeTheme = TV_THEME_CONFIG[themeMode];

  const items = [
    {
      id: "episodes" as const,
      href: resolveTvHref(isTvHost, "/"),
      label: tCategories("episodes.label"),
      Icon: Tv,
    },
    {
      id: "movies" as const,
      href: resolveTvHref(isTvHost, "/movies"),
      label: t("moviesAndOvas"),
      Icon: Film,
    },
    {
      id: "timeline" as const,
      href: resolveTvHref(isTvHost, "/timeline"),
      label: tCategories("chronologie.label"),
      Icon: History,
    },
    ...(me?.isAdmin
      ? [
          {
            id: "gallery" as const,
            href: resolveTvHref(isTvHost, "/gallery"),
            label: t("gallery"),
            Icon: ImageIcon,
          },
        ]
      : []),
  ];

  return (
    <nav
      aria-label={t("subNavLabel")}
      className={
        bare
          ? "mobile-scroll-x flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap"
          : "mobile-scroll-x flex flex-nowrap items-center gap-2 overflow-x-auto border-b border-white/[0.08] pb-3 sm:flex-wrap"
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
                : {
                    backgroundColor: activeTheme.surface,
                    borderColor: activeTheme.border,
                  }
            }
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 ${
              isCurrent
                ? "shadow-sm"
                : "border text-[#E4E4E7] hover:brightness-125 hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
