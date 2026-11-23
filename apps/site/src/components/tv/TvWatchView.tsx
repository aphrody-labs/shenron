"use client";

import React, { useState, useEffect, useId, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TvPlayer, type SubtitleTrack, type VideoSourceOption } from "./TvPlayer";

const AUTOPLAY_STORAGE_KEY = "shenron:tv:autoplay";
const THEME_STORAGE_KEY = "shenron:tv:theme";

type TvThemeMode = "neutral" | "goku" | "beerus";

const TV_THEME_CONFIG: Record<
  TvThemeMode,
  {
    label: string;
    bg: string;
    surface: string;
    accent: string;
    secondary: string;
    aura: string;
    dot: string;
  }
> = {
  neutral: {
    label: "Neutre",
    bg: "#121317",
    surface: "#18191D",
    accent: "#EDC760",
    secondary: "#7DB3F0",
    aura: "radial-gradient(60% 40% at 50% 0%, rgba(237, 199, 96, 0.08), transparent 70%)",
    dot: "#F8F9FC",
  },
  goku: {
    label: "Goku SSG",
    bg: "#120906",
    surface: "#1C100B",
    accent: "#FF7A1A",
    secondary: "#FFD147",
    aura: "radial-gradient(65% 45% at 50% 0%, rgba(255, 122, 26, 0.24), rgba(255, 46, 77, 0.1) 45%, transparent 75%)",
    dot: "#FF7A1A",
  },
  beerus: {
    label: "Beerus",
    bg: "#0B0714",
    surface: "#130D22",
    accent: "#C84BFF",
    secondary: "#38C6FF",
    aura: "radial-gradient(65% 45% at 50% 0%, rgba(200, 75, 255, 0.24), rgba(56, 198, 255, 0.1) 45%, transparent 75%)",
    dot: "#C84BFF",
  },
};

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
  airDate?: string;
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
  const router = useRouter();
  const [isTheater, setIsTheater] = useState(false);
  const [copied, setCopied] = useState(false);
  const [autoplayEnabled, setAutoplayEnabled] = useState(true);
  const [autoplayCountdown, setAutoplayCountdown] = useState<number | null>(null);
  const [episodeFilter, setEpisodeFilter] = useState("");
  const [themeMode, setThemeMode] = useState<TvThemeMode>("neutral");
  const [liveFrames, setLiveFrames] = useState<TvEpisodeMediaFrame[]>(() => initialFrames ?? []);
  const [liveGifs, setLiveGifs] = useState<TvEpisodeGifItem[]>([]);
  const [liveSynopsis, setLiveSynopsis] = useState<string | undefined>(synopsis);
  const [liveTitleJa, setLiveTitleJa] = useState<string | null>(null);
  const [liveSourceTag, setLiveSourceTag] = useState<string | null>(null);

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

    const fetchEnrichment = () =>
      fetch(`/api/v1/tv/enrichment/${idStr}`, { signal: ctrl.signal })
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
            return undefined;
          },
        )
        .catch(() => undefined);

    void fetchEnrichment();

    let sse: EventSource | null = null;
    if (typeof EventSource === "function") {
      try {
        sse = new EventSource(`/api/v1/crawl/stream?kind=episode&id=${idStr}`);
        sse.addEventListener("enrichment", () => {
          if (active) void fetchEnrichment();
        });
      } catch {
        // SSE optional when proxy closes early
      }
    }

    return () => {
      active = false;
      ctrl.abort();
      sse?.close();
    };
  }, [episodeId, initialFrames, synopsis]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(AUTOPLAY_STORAGE_KEY);
      if (saved === "false") {
        setAutoplayEnabled(false);
      }
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === "neutral" || savedTheme === "goku" || savedTheme === "beerus") {
        setThemeMode(savedTheme);
      }
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    }
  }, []);

  const selectTheme = (mode: TvThemeMode) => {
    setThemeMode(mode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage write errors.
    }
  };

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

  return (
    <div
      data-shenron-theme={themeMode}
      style={{ backgroundColor: activeTheme.bg, backgroundImage: activeTheme.aura }}
      className="min-h-screen text-[#F8F9FC] pb-20 transition-colors duration-300 selection:bg-[#7833CE] selection:text-white"
    >
      {/* Autoplay Next Episode Toast */}
      {autoplayCountdown !== null && nextEp && (
        <output
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 bg-[#181818] ring-1 ring-white/15 p-4 rounded-xl flex flex-wrap items-center gap-4 shadow-2xl"
        >
          <div className="flex flex-col">
            <span className="text-xs text-[#A1A1AA]">Épisode suivant dans</span>
            <span className="text-base font-semibold text-[#F1F1F1] tabular-nums">
              {autoplayCountdown}s · Épisode {nextEp.number}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoplayCountdown(null)}
              className="min-h-[44px] px-4 text-xs font-medium text-[#D4D4D8] hover:text-white bg-white/10 hover:bg-white/15 rounded-full transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                router.push(nextEp.href);
                setAutoplayCountdown(null);
              }}
              className="min-h-[44px] px-4 text-xs font-semibold text-[#0F0F0F] bg-[#F1F1F1] hover:bg-white rounded-full transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
            >
              Lire maintenant
            </button>
          </div>
        </output>
      )}

      {/* Main Watch Canvas (AAA 3-Theme Cinema Layout) */}
      <main className="max-w-[1680px] mx-auto px-4 lg:px-6 pt-4 flex flex-col gap-5">
        {/* Top Strip: Horizontal Series Chips + 3-Theme Switcher (Neutre · Goku SSG · Beerus) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {seriesTabs && seriesTabs.length > 0 ? (
            <div className="min-w-0 flex-1">
              <SeriesSwitcherTabs seriesTabs={seriesTabs} />
            </div>
          ) : (
            <div />
          )}

          <div
            role="group"
            aria-label="Thème visuel"
            className="inline-flex items-center gap-1.5 self-start md:self-auto rounded-full bg-white/[0.06] p-1 ring-1 ring-white/10 shrink-0"
          >
            {(["neutral", "goku", "beerus"] as const).map((mode) => {
              const cfg = TV_THEME_CONFIG[mode];
              const isSelected = themeMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => selectTheme(mode)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
                    isSelected
                      ? "bg-[#F8F9FC] text-[#121317]"
                      : "text-[#B2BBC5] hover:text-[#F8F9FC]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: cfg.dot }}
                  />
                  <span>{cfg.label}</span>
                </button>
              );
            })}
          </div>
        </div>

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
                  handleShare={handleShare}
                  copied={copied}
                />
              </div>

              <aside className="lg:col-span-4 min-w-0">
                <EpisodePlaylistSection
                  seriesTitle={seriesTitle}
                  episodesList={episodesList}
                  autoplayEnabled={autoplayEnabled}
                  onToggleAutoplay={toggleAutoplay}
                  filterQuery={episodeFilter}
                  onFilterQueryChange={setEpisodeFilter}
                  onSelectEpisode={(href) => router.push(href)}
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
                handleShare={handleShare}
                copied={copied}
              />
            </div>

            {/* Right Rail: Episode Playlist */}
            <aside className="lg:col-span-4 min-w-0">
              <EpisodePlaylistSection
                seriesTitle={seriesTitle}
                episodesList={episodesList}
                autoplayEnabled={autoplayEnabled}
                onToggleAutoplay={toggleAutoplay}
                filterQuery={episodeFilter}
                onFilterQueryChange={setEpisodeFilter}
                onSelectEpisode={(href) => router.push(href)}
              />
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}

interface EpisodeDetailsSectionProps {
  seriesTitle: string;
  episodeId?: number | string;
  episodeNumber: number | string;
  episodeTitle: string;
  titleJa?: string | null;
  airDate?: string;
  qualityLabel?: string;
  sourceCount: number;
  synopsis?: string;
  frames?: TvEpisodeMediaFrame[];
  gifs?: TvEpisodeGifItem[];
  enrichmentSource?: string | null;
  handleShare: () => void;
  copied: boolean;
}

function EpisodeDetailsSection({
  seriesTitle,
  episodeId,
  episodeNumber,
  episodeTitle,
  titleJa,
  airDate,
  qualityLabel,
  sourceCount,
  synopsis,
  frames = [],
  gifs = [],
  enrichmentSource,
  handleShare,
  copied,
}: EpisodeDetailsSectionProps) {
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
            <span className="tabular-nums">Épisode {episodeNumber}</span>
            {airDate && (
              <>
                <span aria-hidden="true">·</span>
                <span>{airDate}</span>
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
                <span className="tabular-nums">
                  {sourceCount} {sourceCount > 1 ? "sources" : "source"}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {episodeId !== undefined && (
              <Link
                href={`/wiki/episodes/${episodeId}`}
                className="min-h-[44px] bg-white/[0.08] hover:bg-white/[0.14] text-[#F1F1F1] text-xs font-medium px-4 rounded-full inline-flex items-center transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              >
                Fiche Wiki
              </Link>
            )}
            <Link
              href="/wiki/episodes"
              className="min-h-[44px] bg-white/[0.08] hover:bg-white/[0.14] text-[#F1F1F1] text-xs font-medium px-4 rounded-full inline-flex items-center transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
            >
              Catalogue
            </Link>
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[44px] bg-white/[0.08] hover:bg-white/[0.14] text-[#F1F1F1] text-xs font-medium px-4 rounded-full inline-flex items-center gap-2 transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              aria-label="Partager l’épisode"
            >
              <svg
                aria-hidden="true"
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                />
              </svg>
              {copied ? "Lien copié" : "Partager"}
            </button>
          </div>
        </div>
      </div>

      {/* YouTube-style Calm Description Box */}
      {synopsis && (
        <div className="bg-[#181818] rounded-xl p-4 md:p-5 text-sm leading-relaxed text-[#E4E4E7]">
          <p className="max-w-[68ch] font-normal">{synopsis}</p>
        </div>
      )}

      {/* Real-time Complementary Media: Extracted Episode Frames & Qualified GIFs */}
      {(frames.length > 0 || gifs.length > 0) && (
        <section
          aria-label="Photogrammes et séquences GIF de l’épisode"
          className="bg-[#181818] rounded-xl p-4 md:p-5 ring-1 ring-white/[0.08] flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#E4E4E7]">
              Captures et GIFs de l’épisode
            </h2>
            <span className="text-[11px] text-[#A1A1AA] tabular-nums">
              {frames.length} {frames.length > 1 ? "captures" : "capture"}
              {gifs.length > 0 ? ` · ${gifs.length} GIF` : ""}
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
                  alt={`Extrait animé ${Math.round(gif.startSeconds)}s`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform motion-reduce:transition-none group-hover:scale-[1.03]"
                />
                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-mono text-white tabular-nums">
                  GIF · {Math.round(gif.startSeconds)}s
                </span>
              </a>
            ))}
            {frames.slice(0, 8).map((frame, index) => (
              <a
                key={frame.id ?? `${frame.url}-${index}`}
                href={frame.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative aspect-video overflow-hidden rounded-lg bg-black ring-1 ring-white/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              >
                <img
                  src={frame.url}
                  alt={frame.caption ?? `Photogramme ${index + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform motion-reduce:transition-none group-hover:scale-[1.03]"
                />
                {typeof frame.timecodeSec === "number" && (
                  <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-mono text-[#F1F1F1] tabular-nums">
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

function SeriesSwitcherTabs({ seriesTabs }: { seriesTabs: TvSeriesTab[] }) {
  return (
    <nav
      aria-label="Séries Dragon Ball"
      className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {seriesTabs.map((tab) => (
        <Link
          key={tab.code}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={`shrink-0 min-h-[44px] px-4 inline-flex items-center rounded-lg text-xs font-medium transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
            tab.active
              ? "bg-[#F1F1F1] text-[#0F0F0F] font-semibold"
              : "bg-white/[0.08] text-[#E4E4E7] hover:bg-white/[0.15]"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

interface EpisodePlaylistSectionProps {
  seriesTitle: string;
  episodesList: TvEpisodeItem[];
  autoplayEnabled: boolean;
  onToggleAutoplay: () => void;
  filterQuery: string;
  onFilterQueryChange: (value: string) => void;
  onSelectEpisode: (href: string) => void;
}

function EpisodePlaylistSection({
  seriesTitle,
  episodesList,
  autoplayEnabled,
  onToggleAutoplay,
  filterQuery,
  onFilterQueryChange,
  onSelectEpisode,
}: EpisodePlaylistSectionProps) {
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
    return sortOrder === "desc" ? [...list].reverse() : list;
  }, [audioFilter, episodesList, filterQuery, showFilter, sortOrder]);
  const hasActiveFilter = (showFilter && filterQuery.trim().length > 0) || audioFilter !== "all";

  return (
    <section
      aria-label={`Liste des épisodes de ${seriesTitle}`}
      className="flex flex-col bg-[#181818] rounded-xl ring-1 ring-white/[0.08] overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/[0.08]">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-[#F1F1F1] truncate">{seriesTitle}</h2>
          <span className="text-xs text-[#A1A1AA] tabular-nums shrink-0">
            {hasActiveFilter
              ? `${filteredEpisodes.length} / ${episodesList.length}`
              : episodesList.length}
          </span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={autoplayEnabled}
          onClick={onToggleAutoplay}
          className="min-h-[44px] inline-flex items-center gap-2 px-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-[#F1F1F1] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] shrink-0"
        >
          <span>Autoplay suivant</span>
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
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtre piste audio">
              {(
                [
                  { id: "all", label: "Tous" },
                  { id: "vostfr", label: "VOSTFR" },
                  { id: "vf", label: "VF" },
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
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {firstEpisodeHref && (
              <button
                type="button"
                onClick={() => onSelectEpisode(firstEpisodeHref)}
                className="min-h-[44px] inline-flex items-center px-3 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-xs text-[#E4E4E7] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              >
                Premier EP
              </button>
            )}
            {lastEpisodeHref && (
              <button
                type="button"
                onClick={() => onSelectEpisode(lastEpisodeHref)}
                className="min-h-[44px] inline-flex items-center px-3 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-xs text-[#E4E4E7] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              >
                Dernier EP
              </button>
            )}
            <button
              type="button"
              aria-pressed={sortOrder === "desc"}
              onClick={() => setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-xs text-[#E4E4E7] tabular-nums transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              aria-label="Inverser l’ordre des épisodes"
            >
              <svg
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"
                />
              </svg>
              <span>{sortOrder === "asc" ? "1–N" : "N–1"}</span>
            </button>
          </div>
        </div>
      )}

      {showFilter && (
        <div className="px-3 py-2.5 border-b border-white/[0.08]">
          <label htmlFor={filterInputId} className="sr-only">
            Filtrer les épisodes par numéro ou titre
          </label>
          <div className="relative flex items-center">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute left-3 h-4 w-4 text-[#A1A1AA]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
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
              placeholder="Filtrer par numéro ou titre…"
              aria-label="Filtrer les épisodes par numéro ou titre"
              autoComplete="off"
              spellCheck={false}
              className="w-full min-h-[44px] rounded-lg bg-[#0F0F0F] pl-9 pr-11 text-sm text-[#F1F1F1] placeholder:text-[#A1A1AA] ring-1 ring-white/[0.1] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] [&::-webkit-search-cancel-button]:hidden"
            />
            {filterQuery && (
              <button
                type="button"
                onClick={() => onFilterQueryChange("")}
                aria-label="Effacer le filtre"
                className="absolute right-0.5 inline-flex h-11 w-11 items-center justify-center rounded-md text-[#A1A1AA] hover:text-[#F1F1F1] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
              >
                <svg
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}

      {episodesList.length === 0 ? (
        <p className="p-4 text-sm text-[#A1A1AA]">Aucun épisode disponible dans cette liste.</p>
      ) : filteredEpisodes.length === 0 ? (
        <output aria-live="polite" className="p-4 flex flex-col items-start gap-2.5">
          <p className="text-sm text-[#A1A1AA]">
            Aucun épisode ne correspond à « {filterQuery.trim()} ».
          </p>
          <button
            type="button"
            onClick={() => onFilterQueryChange("")}
            className="min-h-[44px] rounded-full bg-white/[0.08] hover:bg-white/[0.14] px-4 text-xs font-medium text-[#F1F1F1] transition-colors motion-reduce:transition-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
          >
            Réinitialiser le filtre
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
                ep.active
                  ? "bg-white/[0.11]"
                  : "hover:bg-white/[0.06]"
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
                  <span className="absolute top-1 left-1 bg-[#FF0033] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded">
                    En cours
                  </span>
                )}
              </div>

              {/* Episode Meta */}
              <div className="flex flex-col justify-center min-w-0 pr-1 gap-0.5">
                <span className="text-xs text-[#A1A1AA] tabular-nums">
                  Épisode {ep.number}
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
