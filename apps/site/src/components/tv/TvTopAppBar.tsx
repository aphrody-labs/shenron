// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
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

const subscribeHost = () => () => {};
const readIsTvHost = () =>
  typeof window !== "undefined" &&
  (window.location.hostname === "tv.dragonballfr.com" ||
    window.location.hostname.startsWith("tv."));
const serverFalse = () => false;

const ICON_BTN =
  "group relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-all duration-150 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121317] md:after:pointer-events-none md:after:absolute md:after:left-1/2 md:after:top-[calc(100%+8px)] md:after:z-50 md:after:-translate-x-1/2 md:after:translate-y-1 md:after:whitespace-nowrap md:after:rounded-lg md:after:border md:after:border-white/15 md:after:bg-[#121317]/95 md:after:px-2.5 md:after:py-1 md:after:text-[11px] md:after:font-medium md:after:text-[#F8F9FC] md:after:opacity-0 md:after:shadow-lg md:after:backdrop-blur-md md:after:transition-all md:after:duration-150 md:after:content-[attr(data-tip)] md:hover:after:translate-y-0 md:hover:after:opacity-100 md:focus-visible:after:translate-y-0 md:focus-visible:after:opacity-100";

const THEME_ORDER: readonly TvThemeMode[] = ["neutral", "goku", "beerus"];

const THEME_OPTIONS: ReadonlyArray<{
  mode: TvThemeMode;
  label: string;
  Icon: typeof Moon;
}> = [
  { mode: "neutral", label: "Thème Neutre", Icon: Moon },
  { mode: "goku", label: "Thème Goku SSG", Icon: Flame },
  { mode: "beerus", label: "Thème Beerus", Icon: Sparkles },
];

export interface TvTopAppBarProps {
  pathname: string;
  onOpenSearch?: () => void;
  onSearchIntent?: () => void;
}

/**
 * Modern icon-only Top App Bar for `tv.dragonballfr.com` and `/tv*`.
 * Zero visible text buttons: every destination and control is an accessible 44x44 icon
 * with clear `aria-label`, `title`, and high-contrast focus ring.
 */
export function TvTopAppBar({ pathname, onOpenSearch, onSearchIntent }: TvTopAppBarProps) {
  const isTvHost = useSyncExternalStore(subscribeHost, readIsTvHost, serverFalse);
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);

  const activeTheme = TV_THEME_CONFIG[themeMode];
  const siteBase = isTvHost ? SITE_URL : "";
  const tvLink = (subpath: string) => {
    if (isTvHost) return subpath || "/";
    return subpath ? `/tv${subpath}` : "/tv";
  };

  const isMovies = pathname === "/tv/movies" || pathname.startsWith("/tv/movies/");
  const isTimeline = pathname === "/tv/timeline" || pathname.startsWith("/tv/timeline/");
  const isEpisodes = !isMovies && !isTimeline;

  const tvNavItems = [
    {
      id: "episodes",
      href: tvLink(""),
      label: "TV & Épisodes",
      active: isEpisodes,
      Icon: Tv,
      external: false,
    },
    {
      id: "movies",
      href: tvLink("/movies"),
      label: "Films & OAV",
      active: isMovies,
      Icon: Clapperboard,
      external: false,
    },
    {
      id: "timeline",
      href: tvLink("/timeline"),
      label: "Chronologie",
      active: isTimeline,
      Icon: History,
      external: false,
    },
  ] as const;

  const portalNavItems = [
    {
      id: "wiki",
      href: `${siteBase}/wiki`,
      label: "Encyclopédie Wiki",
      Icon: BookOpen,
    },
    {
      id: "manga",
      href: `${siteBase}/wiki/manga`,
      label: "Bibliothèque Manga",
      Icon: BookMarked,
    },
    {
      id: "games",
      href: `${siteBase}/games`,
      label: "Jeux Dragon Ball",
      Icon: Gamepad2,
    },
  ] as const;

  const homeHref = siteBase || "/";
  const activeThemeOption =
    THEME_OPTIONS.find((opt) => opt.mode === themeMode) ?? THEME_OPTIONS[0]!;
  const ActiveThemeIcon = activeThemeOption.Icon;
  const cycleTheme = () => {
    const idx = THEME_ORDER.indexOf(themeMode);
    const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length] ?? "neutral";
    writeStoredTvTheme(next);
  };

  return (
    <header
      role="banner"
      data-tv-topbar
      style={{
        backgroundColor: `${activeTheme.bg}d9`,
        borderColor: activeTheme.border,
      }}
      className="sticky top-0 z-50 border-b backdrop-blur-2xl backdrop-saturate-150 transition-colors duration-300"
    >
      <div className="mx-auto flex h-16 max-w-[1680px] items-center justify-between gap-2 px-3 sm:px-5">
        {/* Left: Brand Emblem Icon -> Main Portal */}
        <div className="flex shrink-0 items-center">
          {isTvHost ? (
            <a
              href={homeHref}
              aria-label="Accueil Dragon Ball FR"
              title="Accueil Dragon Ball FR"
              data-tip="Accueil Dragon Ball FR"
              className={`${ICON_BTN} bg-white/[0.04] ring-1 ring-white/[0.09] hover:scale-105 hover:bg-white/[0.11]`}
            >
              <DragonBall stars={4} size={24} />
            </a>
          ) : (
            <Link
              href={homeHref}
              aria-label="Accueil Dragon Ball FR"
              title="Accueil Dragon Ball FR"
              data-tip="Accueil Dragon Ball FR"
              className={`${ICON_BTN} bg-white/[0.04] ring-1 ring-white/[0.09] hover:scale-105 hover:bg-white/[0.11]`}
            >
              <DragonBall stars={4} size={24} />
            </Link>
          )}
        </div>

        {/* Center: Floating Icon-Only Navigation Dock */}
        <nav
          aria-label="Navigation Shenron TV"
          className="flex min-w-0 items-center gap-1 overflow-x-auto rounded-2xl bg-white/[0.05] p-1 ring-1 ring-white/[0.09] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:overflow-visible"
        >
          {tvNavItems.map(({ id, href, label, active, Icon }) => (
            <Link
              key={id}
              href={href}
              aria-label={label}
              title={label}
              data-tip={label}
              aria-current={active ? "page" : undefined}
              style={
                active
                  ? {
                      backgroundColor: activeTheme.accent,
                      color: "#121317",
                      boxShadow: `0 4px 16px -4px ${activeTheme.accent}66`,
                    }
                  : undefined
              }
              className={`${ICON_BTN} ${
                active ? "shadow-sm" : "text-[#B2BBC5] hover:bg-white/[0.09] hover:text-[#F8F9FC]"
              }`}
            >
              <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
            </Link>
          ))}

          <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-white/[0.12]" />

          {portalNavItems.map(({ id, href, label, Icon }) =>
            isTvHost ? (
              <a
                key={id}
                href={href}
                aria-label={label}
                title={label}
                data-tip={label}
                className={`${ICON_BTN} text-[#B2BBC5] hover:bg-white/[0.09] hover:text-[#F8F9FC]`}
              >
                <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
              </a>
            ) : (
              <Link
                key={id}
                href={href}
                aria-label={label}
                title={label}
                data-tip={label}
                className={`${ICON_BTN} text-[#B2BBC5] hover:bg-white/[0.09] hover:text-[#F8F9FC]`}
              >
                <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
              </Link>
            ),
          )}
        </nav>

        {/* Right: Icon-Only Utilities (Search, Theme Pills, Language, Account) */}
        <div className="flex shrink-0 items-center gap-1.5">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              onPointerEnter={onSearchIntent}
              onFocus={onSearchIntent}
              aria-label="Rechercher (Ctrl+K)"
              title="Rechercher (Ctrl+K)"
              data-tip="Rechercher (Ctrl+K)"
              className={`${ICON_BTN} text-[#B2BBC5] hover:bg-white/[0.09] hover:text-[#F8F9FC]`}
            >
              <Search size={20} strokeWidth={1.9} aria-hidden="true" />
            </button>
          )}

          {/* Compact mobile theme cycler */}
          <button
            type="button"
            onClick={cycleTheme}
            aria-label={activeThemeOption.label}
            title={activeThemeOption.label}
            style={{
              backgroundColor: `${activeTheme.accent}22`,
              color: activeTheme.accent,
              boxShadow: `inset 0 0 0 1px ${activeTheme.accent}55`,
            }}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 sm:hidden"
          >
            <ActiveThemeIcon size={18} strokeWidth={2} aria-hidden="true" />
          </button>

          <fieldset className="hidden items-center gap-0.5 rounded-2xl border-0 bg-white/[0.05] p-1 ring-1 ring-white/[0.09] sm:inline-flex">
            <legend className="sr-only">Thème visuel</legend>
            {THEME_OPTIONS.map(({ mode, label, Icon }) => {
              const selected = themeMode === mode;
              const cfg = TV_THEME_CONFIG[mode];
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={selected}
                  aria-label={label}
                  title={label}
                  data-tip={label}
                  onClick={() => writeStoredTvTheme(mode)}
                  style={
                    selected
                      ? {
                          backgroundColor: `${cfg.accent}24`,
                          color: cfg.accent,
                          boxShadow: `inset 0 0 0 1px ${cfg.accent}66`,
                        }
                      : undefined
                  }
                  className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#B2BBC5] transition-colors hover:bg-white/[0.08] hover:text-[#F8F9FC] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 md:after:pointer-events-none md:after:absolute md:after:left-1/2 md:after:top-[calc(100%+10px)] md:after:z-50 md:after:-translate-x-1/2 md:after:whitespace-nowrap md:after:rounded-lg md:after:border md:after:border-white/15 md:after:bg-[#121317]/95 md:after:px-2.5 md:after:py-1 md:after:text-[11px] md:after:font-medium md:after:text-[#F8F9FC] md:after:opacity-0 md:after:shadow-lg md:after:transition-opacity md:after:content-[attr(data-tip)] md:hover:after:opacity-100 md:focus-visible:after:opacity-100"
                >
                  <Icon size={17} strokeWidth={2} aria-hidden="true" />
                </button>
              );
            })}
          </fieldset>

          <LanguageSwitcher variant="compact" />
          <NavAuth variant="compact" />
        </div>
      </div>
    </header>
  );
}
