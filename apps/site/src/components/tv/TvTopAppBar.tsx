// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import {
  BookMarked,
  BookOpen,
  Clapperboard,
  Flame,
  Gamepad2,
  History,
  Moon,
  Search,
  Sparkles,
  Tv,
} from "lucide-react";
import { DragonBall } from "@aphrody/shenron-ui/toriyama";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NavAuth } from "@/components/NavAuth";
import { SITE_URL } from "@/lib/config";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
  writeStoredTvTheme,
  type TvThemeMode,
} from "@/lib/tv-theme";
import { resolveTvHref } from "@/lib/tv";
import { useTvHost } from "./TvSubNav";

const THEME_ORDER: readonly TvThemeMode[] = ["neutral", "goku", "beerus"];
/** Key chord of the search palette, shown in the search button. */
const SEARCH_SHORTCUT = "⌘K";

const THEME_OPTIONS: ReadonlyArray<{
  mode: TvThemeMode;
  Icon: typeof Moon;
}> = [
  { mode: "neutral", Icon: Moon },
  { mode: "goku", Icon: Flame },
  { mode: "beerus", Icon: Sparkles },
];

export interface TvTopAppBarProps {
  pathname: string;
  onOpenSearch?: () => void;
  onSearchIntent?: () => void;
}

/**
 * YouTube × Crunchyroll × Impeccable Top App Bar + Native Mobile Bottom Tab Bar
 * for `tv.dragonballfr.com` and `/tv*`. Real labeled navigation with Lucide icons,
 * centered search trigger, and cross-platform safe-area mobile tabs.
 */
export function TvTopAppBar({ pathname, onOpenSearch, onSearchIntent }: TvTopAppBarProps) {
  const t = useTranslations("tv");
  const tCategories = useTranslations("categories");
  const tNav = useTranslations("nav");
  const isTvHost = useTvHost();
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);

  const activeTheme = TV_THEME_CONFIG[themeMode];
  const siteBase = isTvHost ? SITE_URL : "";
  const tvLink = (subpath: string) => resolveTvHref(isTvHost, subpath || "/");

  const normalizedPath = pathname.replace(/^\/(?:fr|en|ja)(?=\/|$)/, "") || "/";
  const isMovies =
    normalizedPath === "/movies" ||
    normalizedPath.startsWith("/movies/") ||
    normalizedPath === "/tv/movies" ||
    normalizedPath.startsWith("/tv/movies/");
  const isTimeline =
    normalizedPath === "/timeline" ||
    normalizedPath.startsWith("/timeline/") ||
    normalizedPath === "/tv/timeline" ||
    normalizedPath.startsWith("/tv/timeline/");
  const isEpisodes = !isMovies && !isTimeline;

  const tvNavItems = [
    {
      id: "episodes",
      href: tvLink(""),
      label: tCategories("episodes.label"),
      active: isEpisodes,
      Icon: Tv,
    },
    {
      id: "movies",
      href: tvLink("/movies"),
      label: t("moviesAndOvas"),
      active: isMovies,
      Icon: Clapperboard,
    },
    {
      id: "timeline",
      href: tvLink("/timeline"),
      label: tCategories("chronologie.label"),
      active: isTimeline,
      Icon: History,
    },
  ] as const;

  const portalNavItems = [
    {
      id: "wiki",
      href: `${siteBase}/wiki`,
      label: tNav("wiki"),
      Icon: BookOpen,
    },
    {
      id: "manga",
      href: `${siteBase}/wiki/manga`,
      label: tCategories("manga.label"),
      Icon: BookMarked,
    },
    {
      id: "games",
      href: `${siteBase}/games`,
      label: tCategories("jeux.label"),
      Icon: Gamepad2,
    },
  ] as const;

  const homeHref = tvLink("");
  const portalHref = siteBase || "/";
  const activeThemeOption =
    THEME_OPTIONS.find((opt) => opt.mode === themeMode) ?? THEME_OPTIONS[0]!;
  const ActiveThemeIcon = activeThemeOption.Icon;
  const activeThemeLabel = t(`theme.${activeThemeOption.mode}`);
  const cycleTheme = () => {
    const idx = THEME_ORDER.indexOf(themeMode);
    const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length] ?? "neutral";
    writeStoredTvTheme(next);
  };

  return (
    <>
      <header
        role="banner"
        data-tv-topbar
        style={{
          backgroundColor: `${activeTheme.bg}e6`,
          borderColor: activeTheme.border,
        }}
        className="sticky top-0 z-50 border-b backdrop-blur-2xl backdrop-saturate-150 transition-colors duration-300"
      >
        <div className="mx-auto flex h-16 max-w-[1680px] items-center justify-between gap-3 px-3 sm:px-5">
          {/* Left: Brand Identity + Primary Labeled TV Navigation */}
          <div className="flex min-w-0 items-center gap-3 lg:gap-5">
            <Link
              href={homeHref}
              aria-label={t("brandHome")}
              className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl px-2 text-foreground transition-opacity hover:opacity-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <DragonBall stars={4} size={26} />
              <span className="flex items-baseline gap-1.5 font-bold tracking-tight text-white">
                <span className="text-base">Shenron</span>
                <span
                  style={{ color: activeTheme.accent }}
                  className="rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider"
                >
                  TV
                </span>
              </span>
            </Link>

            <nav aria-label={t("topNavLabel")} className="hidden items-center gap-1 md:flex">
              {tvNavItems.map(({ id, href, label, active, Icon }) => (
                <Link
                  key={id}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  style={
                    active
                      ? {
                          backgroundColor: activeTheme.accent,
                          color: "#121317",
                        }
                      : undefined
                  }
                  className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 ${
                    active ? "shadow-xs" : "text-[#D4D4D8] hover:bg-white/[0.08] hover:text-white"
                  }`}
                >
                  <Icon size={16} strokeWidth={2} aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
          </div>

          {/* Center: YouTube-style Search Bar Trigger */}
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              onPointerEnter={onSearchIntent}
              onFocus={onSearchIntent}
              aria-label={t("searchLabel")}
              className="hidden h-10 min-w-[200px] max-w-md flex-1 items-center justify-between gap-3 rounded-full border border-white/[0.12] bg-white/[0.06] px-4 text-sm text-[#A1A1AA] transition-colors hover:border-white/[0.22] hover:bg-white/[0.1] hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 lg:flex"
            >
              <span className="inline-flex items-center gap-2.5 truncate">
                <Search size={16} aria-hidden="true" />
                <span className="truncate">{t("searchPlaceholder")}</span>
              </span>
              <kbd className="rounded border border-white/[0.15] bg-black/30 px-1.5 py-0.5 font-mono text-[11px] text-[#D4D4D8]">
                {SEARCH_SHORTCUT}
              </kbd>
            </button>
          )}

          {/* Right: Portal Links, Theme, Language, Account */}
          <div className="flex shrink-0 items-center gap-1.5">
            <nav aria-label={t("portalNavLabel")} className="hidden items-center gap-1 xl:flex">
              {portalNavItems.map(({ id, href, label, Icon }) =>
                isTvHost ? (
                  <a
                    key={id}
                    href={href}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#B2BBC5] transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
                  >
                    <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                    <span>{label}</span>
                  </a>
                ) : (
                  <Link
                    key={id}
                    href={href}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[#B2BBC5] transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
                  >
                    <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                ),
              )}
              {isTvHost && (
                <a
                  href={portalHref}
                  className="ml-1 inline-flex min-h-9 items-center rounded-full border border-white/[0.12] px-3 text-xs font-medium text-[#D4D4D8] transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  {t("portal")}
                </a>
              )}
            </nav>

            {onOpenSearch && (
              <button
                type="button"
                onClick={onOpenSearch}
                onPointerEnter={onSearchIntent}
                onFocus={onSearchIntent}
                aria-label={t("searchShortLabel")}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#D4D4D8] transition-colors hover:bg-white/[0.09] hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 lg:hidden"
              >
                <Search size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={cycleTheme}
              aria-label={activeThemeLabel}
              title={activeThemeLabel}
              style={{
                backgroundColor: `${activeTheme.accent}22`,
                color: activeTheme.accent,
                boxShadow: `inset 0 0 0 1px ${activeTheme.accent}55`,
              }}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <ActiveThemeIcon size={17} strokeWidth={2} aria-hidden="true" />
            </button>

            <LanguageSwitcher variant="compact" />
            <NavAuth variant="compact" />
          </div>
        </div>
      </header>

      {/* Native Cross-Platform Mobile Bottom Tab Bar (YouTube / Crunchyroll App Feel) */}
      <nav
        aria-label={t("mobileNavLabel")}
        style={{
          backgroundColor: `${activeTheme.bg}f2`,
          borderColor: activeTheme.border,
        }}
        className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-4 border-t backdrop-blur-xl pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {tvNavItems.map(({ id, href, label, active, Icon }) => (
          <Link
            key={id}
            href={href}
            aria-current={active ? "page" : undefined}
            style={active ? { color: activeTheme.accent } : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
              active ? "font-semibold" : "text-[#A1A1AA]"
            }`}
          >
            <Icon size={20} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
            <span className="truncate">{label}</span>
          </Link>
        ))}
        {onOpenSearch ? (
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-[#A1A1AA] transition-colors hover:text-white"
          >
            <Search size={20} strokeWidth={1.8} aria-hidden="true" />
            <span className="truncate">{t("searchTab")}</span>
          </button>
        ) : (
          <a
            href={portalHref}
            className="flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-[#A1A1AA] transition-colors hover:text-white"
          >
            <BookOpen size={20} strokeWidth={1.8} aria-hidden="true" />
            <span className="truncate">{t("portal")}</span>
          </a>
        )}
      </nav>
    </>
  );
}
