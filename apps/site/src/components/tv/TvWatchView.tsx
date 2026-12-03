"use client";

import React, { useState, useEffect, useId, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowUpDown, Bookmark, BookmarkCheck, Share2 } from "lucide-react";
import { eraOf } from "@aphrody/shenron-config/chronology";
import {
  ChevronDroite,
  ChevronGauche,
  Coche,
  Croix,
  Film,
  Historique,
  Lecture,
  Rafraichir,
  Recherche,
} from "@aphrody/shenron-ui/icones";
import { movieSeriesForEpisodeSeries } from "@/lib/tv";
import { TvPageFrame } from "./TvPageFrame";
import { TvPlayer, type SubtitleTrack, type VideoSourceOption } from "./TvPlayer";
import { resolveTvHref, useTvHost } from "./TvSubNav";
import {
  TV_THEME_CONFIG,
  readStoredTvTheme,
  serverTvTheme,
  subscribeTvTheme,
  type TvThemeConfig,
} from "@/lib/tv-theme";

const AUTOPLAY_STORAGE_KEY = "shenron:tv:autoplay";
const EMPTY_FRAMES: TvEpisodeMediaFrame[] = [];
const EMPTY_GIFS: TvEpisodeGifItem[] = [];
/** Range notation shown on the sort toggle (first to last, last to first). */
const SORT_RANGE = { asc: "1–N", desc: "N–1" } as const;

function normalizeFilterText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Filters playlist items by episode number or title (case- and accent-insensitive). */
export function filterTvEpisodes(episodes: TvEpisodeItem[], query: string): TvEpisodeItem[] {
  const normalized = normalizeFilterText(query);
  if (!normalized) return episodes;
  const numericToken = normalized.replace(/^(?:episode|ep\.?|#)\s*/i, "");
  return episodes.filter((ep) => {
    const numStr = String(ep.number);
    if (numStr === normalized || (numericToken.length > 0 && numStr.includes(numericToken))) {
      return true;
    }
    const haystack = normalizeFilterText(`episode ${numStr} #${numStr} ${ep.title}`);
    return haystack.includes(normalized);
  });
}

export interface TvEpisodeItem {
  id: number;
  number: number;
  title: string;
  thumbnail: string;
  duration?: string;
  href: string;
  active?: boolean;
  languages?: Array<"vf" | "vostfr">;
}

export interface TvSeriesTab {
  code: string;
  label: string;
  href: string;
  active: boolean;
  count?: number;
}

export interface TvEpisodeMediaFrame {
  id?: string;
  url: string;
  caption?: string | null;
  timecodeSec?: number | null;
}

export interface TvEpisodeGifItem {
  id: string;
  gifUrl: string;
  posterUrl: string;
  width: number;
  height: number;
  startSeconds: number;
  durationSeconds: number;
}

export interface TvWatchViewProps {
  seriesTitle: string;
  episodeId?: number | string;
  episodeNumber: number | string;
  episodeTitle: string;
  synopsis?: string;
  /** First broadcast, epoch milliseconds; formatted in the reader's language. */
  airDate?: number;
  sources: VideoSourceOption[];
  subtitles?: SubtitleTrack[];
  poster?: string;
  initialFrames?: TvEpisodeMediaFrame[];
  episodesList: TvEpisodeItem[];
  seriesTabs?: TvSeriesTab[];
  canonicalUrl: string;
}

export function TvWatchView({
  seriesTitle,
  episodeId,
  episodeNumber,
  episodeTitle,
  synopsis,
  airDate,
  sources,
  subtitles,
  poster,
  initialFrames,
  episodesList,
  seriesTabs,
  canonicalUrl,
}: TvWatchViewProps) {
  const t = useTranslations("tv.watch");
  const tCommon = useTranslations("common");
  const tCategories = useTranslations("categories");
  const router = useRouter();
  const isTvHost = useTvHost();
  const [isTheater, setIsTheater] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [autoplayEnabled, setAutoplayEnabled] = useState(true);
  const [autoplayCountdown, setAutoplayCountdown] = useState<number | null>(null);
  const [episodeFilter, setEpisodeFilter] = useState("");
  const themeMode = useSyncExternalStore(subscribeTvTheme, readStoredTvTheme, serverTvTheme);
  const [liveFrames, setLiveFrames] = useState<TvEpisodeMediaFrame[]>(() => initialFrames ?? []);
  const [liveGifs, setLiveGifs] = useState<TvEpisodeGifItem[]>([]);
  const [liveSynopsis, setLiveSynopsis] = useState<string | undefined>(synopsis);
  const [liveTitleJa, setLiveTitleJa] = useState<string | null>(null);
  const [liveSourceTag, setLiveSourceTag] = useState<string | null>(null);
  const [isRefreshingLive, setIsRefreshingLive] = useState(false);
  const [lastLiveSyncAt, setLastLiveSyncAt] = useState<number | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    setLiveFrames(initialFrames ?? []);
    setLiveGifs([]);
    setLiveSynopsis(synopsis);
    setLiveTitleJa(null);
    setLiveSourceTag(null);
    if (episodeId === undefined || typeof window === "undefined") return;

    let active = true;
    const ctrl = new AbortController();
    const idStr = encodeURIComponent(String(episodeId));

    const fetchEnrichment = () => {
      setIsRefreshingLive(true);
      return fetch(`/api/v1/tv/enrichment/${idStr}`, { signal: ctrl.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            payload: {
              frames?: TvEpisodeMediaFrame[];
              gifs?: TvEpisodeGifItem[];
              synopsis?: string | null;
              titleJa?: string | null;
              source?: string;
            } | null,
          ) => {
            if (!active || !payload) return undefined;
            if (Array.isArray(payload.frames) && payload.frames.length > 0) {
              setLiveFrames(payload.frames);
            }
            if (Array.isArray(payload.gifs) && payload.gifs.length > 0) {
              setLiveGifs(payload.gifs);
            }
            if (!synopsis && payload.synopsis) {
              setLiveSynopsis(payload.synopsis);
            }
            if (payload.titleJa) {
              setLiveTitleJa(payload.titleJa);
            }
            if (payload.source) {
              setLiveSourceTag(payload.source);
            }
            setLastLiveSyncAt(Date.now());
            return undefined;
          },
        )
        .catch(() => undefined)
        .finally(() => {
          if (active) setIsRefreshingLive(false);
        });
    };

    void fetchEnrichment();

    // Real periodic auto-refresh (every 60s while tab is visible) without SSE reconnect storms.
    const pollInterval = window.setInterval(() => {
      if (active && document.visibilityState === "visible") {
        void fetchEnrichment();
      }
    }, 60_000);

    let sse: EventSource | null = null;
    if (typeof EventSource === "function") {
      try {
        sse = new EventSource(`/api/v1/crawl/stream?kind=episode&id=${idStr}`);
        sse.addEventListener("enrichment", () => {
          if (active) void fetchEnrichment();
        });
        sse.onerror = () => {
          sse?.close();
          sse = null;
        };
      } catch {
        // SSE optional when proxy closes early
      }
    }

    return () => {
      active = false;
      window.clearInterval(pollInterval);
      ctrl.abort();
      sse?.close();
    };
  }, [episodeId, initialFrames, synopsis, refreshNonce]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(AUTOPLAY_STORAGE_KEY);
      if (saved === "false") {
        setAutoplayEnabled(false);
      }
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    }
  }, []);

  const activeTheme = TV_THEME_CONFIG[themeMode];

  const toggleAutoplay = () => {
    setAutoplayEnabled((prev) => {
      const next = !prev;
      if (!next) setAutoplayCountdown(null);
      try {
        window.localStorage.setItem(AUTOPLAY_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors.
      }
      return next;
    });
  };

  const currentIndex = episodesList.findIndex((ep) => ep.active);
  const prevEp = currentIndex > 0 ? episodesList[currentIndex - 1] : undefined;
  const nextEp =
    currentIndex >= 0 && currentIndex < episodesList.length - 1
      ? episodesList[currentIndex + 1]
      : undefined;

  const qualityLabel = sources.find((src) => src.quality)?.quality;

  const handleShare = () => {
    navigator.clipboard.writeText(canonicalUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => {
    if (episodeId === undefined) return;
    try {
      const raw = window.localStorage.getItem("shenron:tv:watchlist");
      const list = raw ? (JSON.parse(raw) as string[]) : [];
      setInWatchlist(list.includes(String(episodeId)));
    } catch {
      setInWatchlist(false);
    }
  }, [episodeId]);

  const toggleWatchlist = () => {
    if (episodeId === undefined) return;
    const key = String(episodeId);
    setInWatchlist((prev) => {
      const next = !prev;
      try {
        const raw = window.localStorage.getItem("shenron:tv:watchlist");
        const list = new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
        if (next) list.add(key);
        else list.delete(key);
        window.localStorage.setItem("shenron:tv:watchlist", JSON.stringify([...list]));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t("mediaSessionTitle", { number: episodeNumber, title: episodeTitle }),
        artist: seriesTitle,
        album: "Shenron TV",
        artwork: poster ? [{ src: poster, sizes: "512x512", type: "image/jpeg" }] : [],
      });
      navigator.mediaSession.setActionHandler(
        "previoustrack",
        prevEp ? () => router.push(prevEp.href) : null,
      );
      navigator.mediaSession.setActionHandler(
        "nexttrack",
        nextEp ? () => router.push(nextEp.href) : null,
      );
    } catch {
      // Ignore Media Session errors on unsupported platforms
    }
  }, [episodeNumber, episodeTitle, seriesTitle, poster, prevEp, nextEp, router, t]);

  const handleVideoEnded = () => {
    if (autoplayEnabled && nextEp) {
      setAutoplayCountdown(5);
    }
  };

  useEffect(() => {
    if (autoplayCountdown === null) return;
    if (autoplayCountdown <= 0) {
      if (nextEp) router.push(nextEp.href);
      return;
    }
    const timer = setTimeout(() => {
      setAutoplayCountdown((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          if (nextEp) router.push(nextEp.href);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearTimeout(timer);
  }, [autoplayCountdown, nextEp, router]);

  const activeSeriesTab = seriesTabs?.find((tab) => tab.active);
  const totalEpisodesCount =
    seriesTabs && seriesTabs.length > 0
      ? seriesTabs.reduce((acc, tab) => acc + (tab.count ?? 0), 0) || episodesList.length
      : episodesList.length;
  const seriesMovieCategory = movieSeriesForEpisodeSeries(activeSeriesTab?.code);
  const seriesEra = activeSeriesTab?.code ? eraOf(activeSeriesTab.code) : null;
  const seriesMoviesHref = resolveTvHref(
    isTvHost,
    seriesMovieCategory ? `/movies?series=${encodeURIComponent(seriesMovieCategory)}` : "/movies",
  );
  const seriesTimelineHref = resolveTvHref(
    isTvHost,
    seriesEra && seriesEra !== "Autre"
      ? `/timeline?era=${encodeURIComponent(seriesEra)}`
      : "/timeline",
  );

  return (
    <TvPageFrame
      active="episodes"
      counts={{ episodes: totalEpisodesCount }}
      headerAction={
        <>
          <Link
            href={seriesMoviesHref}
            style={{
              backgroundColor: activeTheme.elevated,
              borderColor: activeTheme.border,
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium text-[#E4E4E7] transition-all hover:brightness-125 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <Film size={14} style={{ color: activeTheme.accent }} aria-hidden="true" />
            <span>
              {activeSeriesTab
                ? t("moviesForSeries", { series: activeSeriesTab.label })
                : tCategories("films.label")}
            </span>
          </Link>
          <Link
            href={seriesTimelineHref}
            style={{
              backgroundColor: activeTheme.elevated,
              borderColor: activeTheme.border,
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium text-[#E4E4E7] transition-all hover:brightness-125 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <Historique size={14} style={{ color: activeTheme.accent }} aria-hidden="true" />
            <span>
              {seriesEra && seriesEra !== "Autre"
                ? t("era", { era: seriesEra })
                : tCategories("chronologie.label")}
            </span>
          </Link>
        </>
      }
    >
      {/* Autoplay Next Episode Toast */}
      {autoplayCountdown !== null && nextEp && (
        <output
          aria-live="polite"
          style={{
            backgroundColor: activeTheme.surface,
            borderColor: activeTheme.border,
          }}
          className="fixed bottom-6 right-6 z-50 border p-4 rounded-xl flex flex-wrap items-center gap-4 shadow-2xl"
        >
          <div className="flex flex-col">
            <span className="text-xs text-[#A1A1AA]">{t("nextIn")}</span>
            <span className="text-base font-semibold text-[#F1F1F1] tabular-nums">
              {t("countdown", { seconds: autoplayCountdown, number: nextEp.number })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoplayCountdown(null)}
              className="min-h-[44px] px-4 text-xs font-medium text-[#D4D4D8] hover:text-white bg-white/10 hover:bg-white/15 rounded-full transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
            >
              {tCommon("cancel")}
            </button>
            <button
              type="button"
              onClick={() => {
                router.push(nextEp.href);
                setAutoplayCountdown(null);
              }}
              style={{ backgroundColor: activeTheme.accent, color: "#0F0F0F" }}
              className="min-h-[44px] px-4 text-xs font-semibold rounded-full inline-flex items-center gap-1.5 transition-opacity hover:opacity-90 motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
            >
              <Lecture size={14} aria-hidden="true" />
              <span>{t("playNow")}</span>
            </button>
          </div>
        </output>
      )}

      {/* Series Strip */}
      {seriesTabs && seriesTabs.length > 0 && (
        <div className="min-w-0">
          <SeriesSwitcherTabs seriesTabs={seriesTabs} activeTheme={activeTheme} />
        </div>
      )}

      {isTheater ? (
        <div className="flex flex-col gap-6">
          <div className="w-full">
            <TvPlayer
              title={episodeTitle}
              seriesTitle={seriesTitle}
              episodeNumber={episodeNumber}
              sources={sources}
              subtitles={subtitles}
              poster={poster}
              prevEpisodeHref={prevEp?.href}
              nextEpisodeHref={nextEp?.href}
              isTheater={true}
              onToggleTheater={setIsTheater}
              onEnded={handleVideoEnded}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 min-w-0">
              <EpisodeDetailsSection
                seriesTitle={seriesTitle}
                episodeId={episodeId}
                episodeNumber={episodeNumber}
                episodeTitle={episodeTitle}
                titleJa={liveTitleJa}
                airDate={airDate}
                qualityLabel={qualityLabel}
                sourceCount={sources.length}
                synopsis={liveSynopsis}
                frames={liveFrames}
                gifs={liveGifs}
                enrichmentSource={liveSourceTag}
                isRefreshingLive={isRefreshingLive}
                lastLiveSyncAt={lastLiveSyncAt}
                onRefreshLive={() => setRefreshNonce((n) => n + 1)}
                handleShare={handleShare}
                copied={copied}
                inWatchlist={inWatchlist}
                onToggleWatchlist={toggleWatchlist}
                prevEp={prevEp}
                nextEp={nextEp}
                activeTheme={activeTheme}
              />
            </div>

            <aside className="lg:col-span-4 min-w-0">
              <EpisodePlaylistSection
                seriesTitle={seriesTitle}
                episodesList={episodesList}
                totalSeriesCount={activeSeriesTab?.count}
                autoplayEnabled={autoplayEnabled}
                onToggleAutoplay={toggleAutoplay}
                filterQuery={episodeFilter}
                onFilterQueryChange={setEpisodeFilter}
                onSelectEpisode={(href) => router.push(href)}
                activeTheme={activeTheme}
              />
            </aside>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Column: Isolated 16:9 Stage + Source Bar + Details */}
          <div className="lg:col-span-8 min-w-0 flex flex-col gap-4">
            <TvPlayer
              title={episodeTitle}
              seriesTitle={seriesTitle}
              episodeNumber={episodeNumber}
              sources={sources}
              subtitles={subtitles}
              poster={poster}
              prevEpisodeHref={prevEp?.href}
              nextEpisodeHref={nextEp?.href}
              isTheater={false}
              onToggleTheater={setIsTheater}
              onEnded={handleVideoEnded}
            />

            <EpisodeDetailsSection
              seriesTitle={seriesTitle}
              episodeId={episodeId}
              episodeNumber={episodeNumber}
              episodeTitle={episodeTitle}
              titleJa={liveTitleJa}
              airDate={airDate}
              qualityLabel={qualityLabel}
              sourceCount={sources.length}
              synopsis={liveSynopsis}
              frames={liveFrames}
              gifs={liveGifs}
              enrichmentSource={liveSourceTag}
              isRefreshingLive={isRefreshingLive}
              lastLiveSyncAt={lastLiveSyncAt}
              onRefreshLive={() => setRefreshNonce((n) => n + 1)}
              handleShare={handleShare}
              copied={copied}
              inWatchlist={inWatchlist}
              onToggleWatchlist={toggleWatchlist}
              prevEp={prevEp}
              nextEp={nextEp}
              activeTheme={activeTheme}
            />
          </div>

          {/* Right Rail: Episode Playlist */}
          <aside className="lg:col-span-4 min-w-0">
            <EpisodePlaylistSection
              seriesTitle={seriesTitle}
              episodesList={episodesList}
              totalSeriesCount={activeSeriesTab?.count}
              autoplayEnabled={autoplayEnabled}
              onToggleAutoplay={toggleAutoplay}
              filterQuery={episodeFilter}
              onFilterQueryChange={setEpisodeFilter}
              onSelectEpisode={(href) => router.push(href)}
              activeTheme={activeTheme}
            />
          </aside>
        </div>
      )}
    </TvPageFrame>
  );
}

interface EpisodeDetailsSectionProps {
  seriesTitle: string;
  episodeId?: number | string;
  episodeNumber: number | string;
  episodeTitle: string;
  titleJa?: string | null;
  airDate?: number;
  qualityLabel?: string;
  sourceCount: number;
  synopsis?: string;
  frames?: TvEpisodeMediaFrame[];
  gifs?: TvEpisodeGifItem[];
  enrichmentSource?: string | null;
  isRefreshingLive?: boolean;
  lastLiveSyncAt?: number | null;
  onRefreshLive?: () => void;
  handleShare: () => void;
  copied: boolean;
  inWatchlist: boolean;
  onToggleWatchlist: () => void;
  prevEp?: TvEpisodeItem;
  nextEp?: TvEpisodeItem;
  activeTheme: TvThemeConfig;
}

function EpisodeDetailsSection({
  seriesTitle,
  episodeNumber,
  episodeTitle,
  titleJa,
  airDate,
  qualityLabel,
  sourceCount,
  synopsis,
  frames = EMPTY_FRAMES,
  gifs = EMPTY_GIFS,
  enrichmentSource,
  isRefreshingLive = false,
  lastLiveSyncAt,
  onRefreshLive,
  handleShare,
  copied,
  inWatchlist,
  onToggleWatchlist,
  prevEp,
  nextEp,
  activeTheme,
}: EpisodeDetailsSectionProps) {
  const t = useTranslations("tv.watch");
  const format = useFormatter();
  const isTvHost = useTvHost();
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <h1 className="text-xl md:text-2xl font-bold tracking-[-0.02em] text-[#F1F1F1] leading-snug">
          {episodeTitle}
        </h1>
        {titleJa && (
          <p className="text-xs text-[#A1A1AA] font-sans" lang="ja">
            {titleJa}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm text-[#A1A1AA]">
            <span className="font-medium text-[#F1F1F1]">{seriesTitle}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{t("episodeNumber", { number: episodeNumber })}</span>
            {airDate && (
              <>
                <span aria-hidden="true">·</span>
                <span>{format.dateTime(airDate, "long")}</span>
              </>
            )}
            {qualityLabel && (
              <span className="bg-white/10 text-[#F1F1F1] text-xs font-mono px-2 py-0.5 rounded">
                {qualityLabel}
              </span>
            )}
            {sourceCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{t("sourceCount", { count: sourceCount })}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRefreshLive && (
              <button
                type="button"
                onClick={onRefreshLive}
                disabled={isRefreshingLive}
                className="min-h-[44px] bg-white/[0.06] hover:bg-white/[0.12] text-[#E4E4E7] text-xs font-medium px-3.5 rounded-full inline-flex items-center gap-2 transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                aria-label={t("refreshLive")}
                title={t("refreshLiveTitle")}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full bg-emerald-400"
                />
                <Rafraichir
                  size={14}
                  aria-hidden="true"
                  className={isRefreshingLive ? "animate-spin" : ""}
                />
                <span className="tabular-nums">
                  {lastLiveSyncAt
                    ? t("liveFeedAt", { time: format.dateTime(lastLiveSyncAt, "time") })
                    : t("liveFeed")}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleWatchlist}
              aria-pressed={inWatchlist}
              className={`min-h-[44px] text-xs font-medium px-4 rounded-full inline-flex items-center gap-2 transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
                inWatchlist
                  ? "bg-primary/20 text-primary ring-1 ring-primary/40"
                  : "bg-white/[0.08] hover:bg-white/[0.14] text-foreground"
              }`}
            >
              {inWatchlist ? (
                <BookmarkCheck size={15} aria-hidden="true" />
              ) : (
                <Bookmark size={15} aria-hidden="true" />
              )}
              <span>{inWatchlist ? t("inMyList") : t("myList")}</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[44px] bg-white/[0.08] hover:bg-white/[0.15] text-[#F1F1F1] text-xs font-medium px-3.5 rounded-full inline-flex items-center gap-2 transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              aria-label={t("shareLabel")}
            >
              {copied ? (
                <Coche size={15} aria-hidden="true" />
              ) : (
                <Share2 size={15} aria-hidden="true" />
              )}
              <span>{copied ? t("linkCopied") : t("share")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* YouTube-style Calm Description Box */}
      {synopsis && (
        <div
          style={{
            backgroundColor: activeTheme.surface,
            borderColor: activeTheme.border,
          }}
          className="rounded-xl border p-4 md:p-5 text-sm leading-relaxed text-[#E4E4E7]"
        >
          <p className="max-w-[68ch] font-normal">{synopsis}</p>
        </div>
      )}

      {/* Crunchyroll-style Prev / Next Episode Visual Navigation Cards */}
      {(prevEp || nextEp) && (
        <nav aria-label={t("prevNextLabel")} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {prevEp ? (
            <Link
              href={resolveTvHref(isTvHost, prevEp.href.replace(/^\/tv/, ""))}
              style={{
                backgroundColor: activeTheme.surface,
                borderColor: activeTheme.border,
              }}
              className="group flex items-center gap-3 rounded-xl border p-2.5 transition-colors hover:brightness-115 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-black">
                <img
                  src={prevEp.thumbnail}
                  alt={prevEp.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
                {prevEp.duration && (
                  <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 py-0.5 text-[10px] font-medium tabular-nums text-white">
                    {prevEp.duration}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1AA]">
                  <ChevronGauche size={14} aria-hidden="true" />
                  {t("previousEpisode", { number: prevEp.number })}
                </span>
                <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-[#F8F9FC]">
                  {prevEp.title}
                </p>
              </div>
            </Link>
          ) : (
            <div />
          )}
          {nextEp && (
            <Link
              href={resolveTvHref(isTvHost, nextEp.href.replace(/^\/tv/, ""))}
              style={{
                backgroundColor: activeTheme.surface,
                borderColor: activeTheme.border,
              }}
              className="group flex items-center gap-3 rounded-xl border p-2.5 transition-colors hover:brightness-115 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <div className="min-w-0 flex-1 text-right">
                <span
                  style={{ color: activeTheme.accent }}
                  className="inline-flex items-center justify-end gap-1 text-xs font-medium"
                >
                  {t("nextEpisode", { number: nextEp.number })}
                  <ChevronDroite size={14} aria-hidden="true" />
                </span>
                <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-[#F8F9FC]">
                  {nextEp.title}
                </p>
              </div>
              <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-black">
                <img
                  src={nextEp.thumbnail}
                  alt={nextEp.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
                {nextEp.duration && (
                  <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 py-0.5 text-[10px] font-medium tabular-nums text-white">
                    {nextEp.duration}
                  </span>
                )}
              </div>
            </Link>
          )}
        </nav>
      )}

      {/* Real-time Complementary Media: Extracted Episode Frames & Qualified GIFs */}
      {(frames.length > 0 || gifs.length > 0) && (
        <section
          aria-label={t("mediaLabel")}
          style={{
            backgroundColor: activeTheme.surface,
            borderColor: activeTheme.border,
          }}
          className="rounded-xl border p-4 md:p-5 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#E4E4E7]">
              {t("mediaHeading")}
            </h2>
            <span className="text-[11px] text-[#A1A1AA] tabular-nums">
              {t("captureCount", { count: frames.length })}
              {gifs.length > 0 ? ` · ${t("gifCount", { count: gifs.length })}` : ""}
              {enrichmentSource ? ` · ${enrichmentSource}` : ""}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {gifs.slice(0, 4).map((gif) => (
              <a
                key={gif.id}
                href={gif.gifUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative aspect-video overflow-hidden rounded-lg bg-black ring-1 ring-white/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              >
                <img
                  src={gif.gifUrl}
                  alt={t("gifAlt", { seconds: Math.round(gif.startSeconds) })}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform motion-reduce:transition-none group-hover:scale-[1.03]"
                />
                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-mono text-white tabular-nums">
                  {t("gifBadge", { seconds: Math.round(gif.startSeconds) })}
                </span>
              </a>
            ))}
            {frames
              .filter((frame) => Boolean(frame.url))
              .slice(0, 8)
              .map((frame, index) => (
                <a
                  key={frame.id ?? `${frame.url}-${index}`}
                  href={frame.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative aspect-video overflow-hidden rounded-lg bg-black ring-1 ring-white/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
                >
                  <img
                    src={frame.url}
                    alt={frame.caption ?? t("frameAlt", { number: index + 1 })}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform motion-reduce:transition-none group-hover:scale-[1.03]"
                  />
                  {typeof frame.timecodeSec === "number" && (
                    <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-mono text-[#F1F1F1] tabular-nums">
                      {Math.floor(frame.timecodeSec / 60)}:
                      {String(Math.floor(frame.timecodeSec % 60)).padStart(2, "0")}
                    </span>
                  )}
                </a>
              ))}
          </div>
        </section>
      )}
    </section>
  );
}

function SeriesSwitcherTabs({
  seriesTabs,
  activeTheme,
}: {
  seriesTabs: TvSeriesTab[];
  activeTheme: TvThemeConfig;
}) {
  const t = useTranslations("tv.watch");
  const isTvHost = useTvHost();
  return (
    <nav
      aria-label={t("seriesNav")}
      className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {seriesTabs.map((tab) => (
        <Link
          key={tab.code}
          href={resolveTvHref(isTvHost, tab.href.replace(/^\/tv/, ""))}
          aria-current={tab.active ? "page" : undefined}
          style={
            tab.active
              ? { backgroundColor: activeTheme.accent, color: "#0F0F0F" }
              : { backgroundColor: activeTheme.surface, borderColor: activeTheme.border }
          }
          className={`shrink-0 min-h-10 px-3.5 inline-flex items-center gap-2 rounded-full text-xs transition-all motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 ${
            tab.active
              ? "font-semibold shadow-sm"
              : "border font-medium text-[#E4E4E7] hover:brightness-125 hover:text-white"
          }`}
        >
          <span>{tab.label}</span>
          {typeof tab.count === "number" && tab.count > 0 && (
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono tabular-nums text-[11px] leading-none ${
                tab.active ? "bg-black/15 text-[#0F0F0F]" : "bg-white/[0.08] text-[#A1A1AA]"
              }`}
            >
              {tab.count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

interface EpisodePlaylistSectionProps {
  seriesTitle: string;
  episodesList: TvEpisodeItem[];
  totalSeriesCount?: number;
  autoplayEnabled: boolean;
  onToggleAutoplay: () => void;
  filterQuery: string;
  onFilterQueryChange: (value: string) => void;
  onSelectEpisode: (href: string) => void;
  activeTheme: TvThemeConfig;
}

function EpisodePlaylistSection({
  seriesTitle,
  episodesList,
  totalSeriesCount,
  autoplayEnabled,
  onToggleAutoplay,
  filterQuery,
  onFilterQueryChange,
  onSelectEpisode,
  activeTheme,
}: EpisodePlaylistSectionProps) {
  const t = useTranslations("tv.watch");
  const tCommon = useTranslations("common");
  const tMedia = useTranslations("mediaPlayback");
  const filterInputId = useId();
  const [audioFilter, setAudioFilter] = useState<"all" | "vostfr" | "vf">("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const showFilter = episodesList.length > 5;
  const hasAudioMeta = episodesList.some((ep) => (ep.languages?.length ?? 0) > 0);
  const firstEpisodeHref = episodesList[0]?.href;
  const lastEpisodeHref = episodesList.at(-1)?.href;

  const filteredEpisodes = useMemo(() => {
    let list = showFilter ? filterTvEpisodes(episodesList, filterQuery) : episodesList;
    if (audioFilter !== "all") {
      list = list.filter((ep) => !ep.languages?.length || ep.languages.includes(audioFilter));
    }
    return sortOrder === "desc" ? list.toReversed() : list;
  }, [audioFilter, episodesList, filterQuery, showFilter, sortOrder]);
  const hasActiveFilter = (showFilter && filterQuery.trim().length > 0) || audioFilter !== "all";

  return (
    <section
      aria-label={t("episodeListLabel", { series: seriesTitle })}
      style={{
        backgroundColor: activeTheme.surface,
        borderColor: activeTheme.border,
      }}
      className="flex flex-col rounded-xl border overflow-hidden"
    >
      <div
        style={{ borderColor: activeTheme.border }}
        className="flex items-center justify-between gap-2 px-4 py-3 border-b"
      >
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-[#F1F1F1] truncate">{seriesTitle}</h2>
          <span className="text-xs text-[#A1A1AA] tabular-nums shrink-0">
            {hasActiveFilter
              ? `${filteredEpisodes.length} / ${episodesList.length}`
              : totalSeriesCount && totalSeriesCount > episodesList.length
                ? `${episodesList.length} / ${totalSeriesCount}`
                : (totalSeriesCount ?? episodesList.length)}
          </span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={autoplayEnabled}
          onClick={onToggleAutoplay}
          className="min-h-[44px] inline-flex items-center gap-2 px-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-[#F1F1F1] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] shrink-0"
        >
          <span>{t("autoplayNext")}</span>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors motion-reduce:transition-none ${
              autoplayEnabled ? "bg-[#FF0033]" : "bg-white/20"
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform motion-reduce:transition-none ${
                autoplayEnabled ? "translate-x-4.5" : "translate-x-1"
              }`}
            />
          </span>
        </button>
      </div>

      {episodesList.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-white/[0.08]">
          {hasAudioMeta && (
            <fieldset className="m-0 flex flex-wrap items-center gap-2 border-0 p-0">
              <legend className="sr-only">{t("audioFilter")}</legend>
              {(
                [
                  { id: "all", label: tCommon("filterAll") },
                  { id: "vostfr", label: tMedia("vostfr") },
                  { id: "vf", label: tMedia("vf") },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={audioFilter === option.id}
                  onClick={() => setAudioFilter(option.id)}
                  className={`min-h-[44px] px-3 rounded-md text-xs font-medium transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
                    audioFilter === option.id
                      ? "bg-[#F1F1F1] text-[#0F0F0F]"
                      : "bg-white/[0.06] text-[#A1A1AA] hover:text-[#F1F1F1]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </fieldset>
          )}
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {firstEpisodeHref && (
              <button
                type="button"
                onClick={() => onSelectEpisode(firstEpisodeHref)}
                className="min-h-[44px] inline-flex items-center px-3 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-xs text-[#E4E4E7] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              >
                {t("firstEpisode")}
              </button>
            )}
            {lastEpisodeHref && (
              <button
                type="button"
                onClick={() => onSelectEpisode(lastEpisodeHref)}
                className="min-h-[44px] inline-flex items-center px-3 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-xs text-[#E4E4E7] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              >
                {t("lastEpisode")}
              </button>
            )}
            <button
              type="button"
              aria-pressed={sortOrder === "desc"}
              onClick={() => setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-xs text-[#E4E4E7] tabular-nums transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              aria-label={sortOrder === "asc" ? t("sortAscendingLabel") : t("sortDescendingLabel")}
            >
              <ArrowUpDown size={14} aria-hidden="true" className="shrink-0" />
              <span>{SORT_RANGE[sortOrder]}</span>
            </button>
          </div>
        </div>
      )}

      {showFilter && (
        <div className="px-3 py-2.5 border-b border-white/[0.08]">
          <label htmlFor={filterInputId} className="sr-only">
            {t("filterLabel")}
          </label>
          <div className="relative flex items-center">
            <Recherche
              size={15}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 text-[#A1A1AA]"
            />
            <input
              id={filterInputId}
              type="search"
              value={filterQuery}
              onChange={(event) => onFilterQueryChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && filterQuery) {
                  event.stopPropagation();
                  onFilterQueryChange("");
                }
              }}
              name="q"
              placeholder={t("filterPlaceholder")}
              aria-label={t("filterLabel")}
              autoComplete="off"
              spellCheck={false}
              style={{
                backgroundColor: activeTheme.bg,
                borderColor: activeTheme.border,
              }}
              className="w-full min-h-[44px] rounded-lg border pl-9 pr-11 text-sm text-[#F1F1F1] placeholder:text-[#A1A1AA] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] [&::-webkit-search-cancel-button]:hidden"
            />
            {filterQuery && (
              <button
                type="button"
                onClick={() => onFilterQueryChange("")}
                aria-label={t("clearFilter")}
                className="absolute right-0.5 inline-flex h-11 w-11 items-center justify-center rounded-md text-[#A1A1AA] hover:text-[#F1F1F1] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              >
                <Croix size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {episodesList.length === 0 ? (
        <p className="p-4 text-sm text-[#A1A1AA]">{t("noEpisodes")}</p>
      ) : filteredEpisodes.length === 0 ? (
        <output aria-live="polite" className="p-4 flex flex-col items-start gap-2.5">
          <p className="text-sm text-[#A1A1AA]">{t("noMatch", { query: filterQuery.trim() })}</p>
          <button
            type="button"
            onClick={() => onFilterQueryChange("")}
            className="min-h-[44px] rounded-full bg-white/[0.08] hover:bg-white/[0.14] px-4 text-xs font-medium text-[#F1F1F1] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
          >
            {t("resetFilter")}
          </button>
        </output>
      ) : (
        <div className="flex flex-col gap-0.5 p-2 max-h-[78vh] overflow-y-auto">
          {filteredEpisodes.map((ep) => (
            <Link
              key={ep.id}
              href={ep.href}
              aria-current={ep.active ? "page" : undefined}
              className={`flex gap-3 p-2 rounded-lg transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
                ep.active ? "bg-white/[0.11]" : "hover:bg-white/[0.06]"
              }`}
            >
              {/* Thumbnail */}
              <div className="relative w-36 aspect-video bg-black rounded-lg overflow-hidden shrink-0">
                <img
                  src={ep.thumbnail}
                  alt={ep.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                {ep.duration && (
                  <span className="absolute bottom-1 right-1 bg-black/85 text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded text-[#F1F1F1]">
                    {ep.duration}
                  </span>
                )}
                {ep.active && (
                  <span
                    style={{ backgroundColor: activeTheme.accent, color: "#0F0F0F" }}
                    className="absolute top-1 left-1 text-[11px] font-semibold px-1.5 py-0.5 rounded"
                  >
                    {t("nowPlaying")}
                  </span>
                )}
              </div>

              {/* Episode Meta */}
              <div className="flex flex-col justify-center min-w-0 pr-1 gap-0.5">
                <span className="text-xs text-[#A1A1AA] tabular-nums">
                  {t("episodeNumber", { number: ep.number })}
                </span>
                <h3 className="text-sm font-medium text-[#F1F1F1] line-clamp-2 leading-snug">
                  {ep.title}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
