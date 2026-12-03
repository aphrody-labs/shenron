// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { Film, Historique, Recherche, Tv } from "@aphrody/shenron-ui/icones";
import { SITE_URL } from "@/lib/config";
import { isTvHostname, resolveTvHref, type TvSection, type TvSubNavCounts } from "@/lib/tv";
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
  /** Optional live item counts displayed as compact badges per section. */
  counts?: TvSubNavCounts;
  /** Show a quick-jump search button to global DBFR search. */
  showSearchJump?: boolean;
  /** Omit the bottom border/padding when rendered inside `TvPageFrame`. */
  bare?: boolean;
}

export function TvSubNav({ active, counts, showSearchJump = true, bare = false }: TvSubNavProps) {
  const t = useTranslations("tv");
  const tCategories = useTranslations("categories");
  const isTvHost = useTvHost();
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const activeTheme = TV_THEME_CONFIG[themeMode];

  const items = [
    {
      id: "episodes" as const,
      href: resolveTvHref(isTvHost, "/"),
      label: tCategories("episodes.label"),
      count: counts?.episodes,
      Icon: Tv,
    },
    {
      id: "movies" as const,
      href: resolveTvHref(isTvHost, "/movies"),
      label: t("moviesAndOvas"),
      count: counts?.movies,
      Icon: Film,
    },
    {
      id: "timeline" as const,
      href: resolveTvHref(isTvHost, "/timeline"),
      label: tCategories("chronologie.label"),
      count: counts?.timeline,
      Icon: Historique,
    },
  ];

  const searchHref = isTvHost ? `${SITE_URL}/recherche` : "/recherche";

  return (
    <nav
      aria-label={t("subNavLabel")}
      className={
        bare
          ? "flex flex-wrap items-center gap-2"
          : "flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-3"
      }
    >
      {items.map(({ id, href, label, count, Icon }) => {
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
            className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 ${
              isCurrent
                ? "shadow-sm"
                : "border text-[#E4E4E7] hover:brightness-125 hover:text-white"
            }`}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
            {typeof count === "number" && count > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-mono tabular-nums leading-none ${
                  isCurrent ? "bg-black/15 text-[#0F0F0F]" : "bg-white/[0.08] text-[#A1A1AA]"
                }`}
              >
                {count}
              </span>
            )}
          </Link>
        );
      })}
      {showSearchJump && (
        <Link
          href={searchHref}
          aria-label={t("searchCatalogLabel")}
          title={t("searchCatalogTitle")}
          style={{
            backgroundColor: activeTheme.surface,
            borderColor: activeTheme.border,
          }}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium text-[#D4D4D8] transition-all hover:brightness-125 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <Recherche size={15} aria-hidden="true" />
          <span className="hidden sm:inline">{t("searchAction")}</span>
        </Link>
      )}
    </nav>
  );
}
