"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TvPlayer, type SubtitleTrack, type VideoSourceOption } from "./TvPlayer";

const AUTOPLAY_STORAGE_KEY = "shenron:tv:autoplay";

export interface TvEpisodeItem {
  id: number;
  number: number;
  title: string;
  thumbnail: string;
  duration?: string;
  href: string;
  active?: boolean;
}

export interface TvSeriesTab {
  code: string;
  label: string;
  href: string;
  active: boolean;
  count?: number;
}

export interface TvWatchViewProps {
  seriesTitle: string;
  episodeNumber: number | string;
  episodeTitle: string;
  synopsis?: string;
  airDate?: string;
  sources: VideoSourceOption[];
  subtitles?: SubtitleTrack[];
  poster?: string;
  episodesList: TvEpisodeItem[];
  seriesTabs?: TvSeriesTab[];
  canonicalUrl: string;
}

export function TvWatchView({
  seriesTitle,
  episodeNumber,
  episodeTitle,
  synopsis,
  airDate,
  sources,
  subtitles,
  poster,
  episodesList,
  seriesTabs,
  canonicalUrl,
}: TvWatchViewProps) {
  const router = useRouter();
  const [isTheater, setIsTheater] = useState(false);
  const [copied, setCopied] = useState(false);
  const [autoplayEnabled, setAutoplayEnabled] = useState(true);
  const [autoplayCountdown, setAutoplayCountdown] = useState<number | null>(null);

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
    <div className="min-h-screen bg-[#09090D] text-[#F8FAFC] pb-16 selection:bg-[#FF0033] selection:text-white">
      {/* Top Bar / Brand Navigation */}
      <header className="sticky top-0 z-40 bg-[#09090D]/90 backdrop-blur-md border-b border-[#272733] px-4 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/wiki/episodes"
            className="min-h-[44px] flex items-center gap-2.5 group rounded-lg px-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
          >
            <span className="bg-gradient-to-r from-[#FF0033] to-[#FF2791] bg-clip-text text-transparent font-black tracking-tight text-xl transition-opacity group-hover:opacity-90">
              TV.DRAGONBALLFR
            </span>
          </Link>
        </div>

        <nav aria-label="Navigation TV" className="flex items-center gap-2 text-xs font-medium text-[#A1A1B3]">
          <Link
            href="/wiki/episodes"
            className="min-h-[44px] px-3 inline-flex items-center rounded-lg hover:text-[#F8FAFC] hover:bg-[#1A1A24] transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
          >
            Catalogue
          </Link>
          <Link
            href="/wiki/movies"
            className="min-h-[44px] px-3 inline-flex items-center rounded-lg hover:text-[#F8FAFC] hover:bg-[#1A1A24] transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
          >
            Films
          </Link>
          <a
            href="https://discord.gg/dragonballfr"
            target="_blank"
            rel="noreferrer"
            className="min-h-[44px] px-4 inline-flex items-center bg-[#FF0033] hover:bg-[#FF2791] text-white font-semibold rounded-lg transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
          >
            Communauté
          </a>
        </nav>
      </header>

      {/* Autoplay Next Episode Toast */}
      {autoplayCountdown !== null && nextEp && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 bg-[#121218] border border-[#FF0033]/50 p-4 rounded-xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom duration-300 motion-reduce:animate-none"
        >
          <div className="flex flex-col">
            <span className="text-xs text-[#A1A1B3] font-medium">Épisode suivant dans</span>
            <span className="text-lg font-bold text-[#FF2791] font-mono">
              {autoplayCountdown}s : Épisode {nextEp.number}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoplayCountdown(null)}
              className="min-h-[44px] px-3.5 text-xs text-[#A1A1B3] hover:text-[#F8FAFC] bg-[#1A1A24] border border-[#272733] rounded-lg transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                router.push(nextEp.href);
                setAutoplayCountdown(null);
              }}
              className="min-h-[44px] px-4 text-xs font-semibold text-white bg-[#FF0033] hover:bg-[#FF2791] rounded-lg transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
            >
              Lire maintenant
            </button>
          </div>
        </div>
      )}

      {/* Main Watch Layout (YouTube / Crunchyroll Responsive Grid) */}
      <main className="max-w-[1780px] mx-auto p-4 lg:p-6">
        {isTheater ? (
          /* Theater Layout: Full Width Player on Top */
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Meta (8 / 12) */}
              <div className="lg:col-span-8 flex flex-col gap-4">
                <EpisodeDetailsSection
                  seriesTitle={seriesTitle}
                  episodeNumber={episodeNumber}
                  episodeTitle={episodeTitle}
                  airDate={airDate}
                  qualityLabel={qualityLabel}
                  sourceCount={sources.length}
                  synopsis={synopsis}
                  handleShare={handleShare}
                  copied={copied}
                />
              </div>

              {/* Right Playlist (4 / 12) */}
              <aside className="lg:col-span-4 flex flex-col gap-3">
                {seriesTabs && seriesTabs.length > 0 && (
                  <SeriesSwitcherTabs seriesTabs={seriesTabs} />
                )}
                <EpisodePlaylistSection
                  seriesTitle={seriesTitle}
                  episodesList={episodesList}
                  autoplayEnabled={autoplayEnabled}
                  onToggleAutoplay={toggleAutoplay}
                />
              </aside>
            </div>
          </div>
        ) : (
          /* Standard Layout: 8 / 4 Grid */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Player + Metadata (8 / 12) */}
            <div className="lg:col-span-8 flex flex-col gap-4">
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
                episodeNumber={episodeNumber}
                episodeTitle={episodeTitle}
                airDate={airDate}
                qualityLabel={qualityLabel}
                sourceCount={sources.length}
                synopsis={synopsis}
                handleShare={handleShare}
                copied={copied}
              />
            </div>

            {/* Right Column: Saga Episodes Playlist (4 / 12) */}
            <aside className="lg:col-span-4 flex flex-col gap-3">
              {seriesTabs && seriesTabs.length > 0 && (
                <SeriesSwitcherTabs seriesTabs={seriesTabs} />
              )}
              <EpisodePlaylistSection
                seriesTitle={seriesTitle}
                episodesList={episodesList}
                autoplayEnabled={autoplayEnabled}
                onToggleAutoplay={toggleAutoplay}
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
  episodeNumber: number | string;
  episodeTitle: string;
  airDate?: string;
  qualityLabel?: string;
  sourceCount: number;
  synopsis?: string;
  handleShare: () => void;
  copied: boolean;
}

function EpisodeDetailsSection({
  seriesTitle,
  episodeNumber,
  episodeTitle,
  airDate,
  qualityLabel,
  sourceCount,
  synopsis,
  handleShare,
  copied,
}: EpisodeDetailsSectionProps) {
  return (
    <section className="flex flex-col gap-4 pt-1">
      {/* Title & Metadata Strip */}
      <div className="flex flex-col gap-3 pb-4 border-b border-[#272733]">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-bold uppercase tracking-wider text-[#FF2791]">
            {seriesTitle} · Épisode {episodeNumber}
          </span>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#F8FAFC]">
            {episodeTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#A1A1B3]">
          <div className="flex flex-wrap items-center gap-2">
            {airDate && (
              <span className="bg-[#121218] border border-[#272733] text-[#F8FAFC] px-2.5 py-1 rounded-md">
                Diffusion : {airDate}
              </span>
            )}
            {qualityLabel && (
              <span className="bg-[#121218] border border-[#FF0033]/40 text-[#F8FAFC] font-mono font-semibold px-2.5 py-1 rounded-md">
                {qualityLabel}
              </span>
            )}
            {sourceCount > 0 && (
              <span className="bg-[#121218] border border-[#272733] text-[#A1A1B3] px-2.5 py-1 rounded-md">
                {sourceCount} {sourceCount > 1 ? "sources" : "source"}
              </span>
            )}
          </div>

          {/* Action Row */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[44px] bg-[#1A1A24] hover:bg-[#272733] border border-[#272733] text-[#F8FAFC] text-xs font-medium px-4 rounded-lg inline-flex items-center gap-2 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF]"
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
              {copied ? "Lien copié !" : "Partager"}
            </button>
          </div>
        </div>
      </div>

      {/* Synopsis Card */}
      {synopsis && (
        <div className="bg-[#121218] border border-[#272733] rounded-xl p-5 text-sm text-[#F8FAFC]/90 leading-relaxed">
          <h2 className="text-xs uppercase tracking-wider text-[#FF2791] font-bold mb-2">
            Synopsis
          </h2>
          <p className="max-w-[72ch] font-normal leading-relaxed text-[#F8FAFC]/85">{synopsis}</p>
        </div>
      )}
    </section>
  );
}

function SeriesSwitcherTabs({ seriesTabs }: { seriesTabs: TvSeriesTab[] }) {
  return (
    <nav
      aria-label="Séries Dragon Ball"
      className="flex flex-wrap items-center gap-1.5 bg-[#121218] border border-[#272733] rounded-xl p-2"
    >
      {seriesTabs.map((tab) => (
        <Link
          key={tab.code}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={`min-h-[44px] px-3 inline-flex items-center rounded-lg text-xs font-semibold transition-colors border focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
            tab.active
              ? "bg-[#FF0033] border-[#FF0033] text-white"
              : "bg-[#1A1A24] border-[#272733] text-[#A1A1B3] hover:text-[#F8FAFC] hover:border-[#FF0033]/50"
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
}

function EpisodePlaylistSection({
  seriesTitle,
  episodesList,
  autoplayEnabled,
  onToggleAutoplay,
}: EpisodePlaylistSectionProps) {
  return (
    <section
      aria-label={`Liste des épisodes de ${seriesTitle}`}
      className="flex flex-col bg-[#121218] border border-[#272733] rounded-xl overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#272733]">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-bold text-[#F8FAFC] truncate">{seriesTitle}</h2>
          <span className="text-xs text-[#A1A1B3] font-mono shrink-0">
            ({episodesList.length})
          </span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={autoplayEnabled}
          onClick={onToggleAutoplay}
          className="min-h-[44px] inline-flex items-center gap-2 px-2 rounded-lg text-xs font-medium text-[#A1A1B3] hover:text-[#F8FAFC] transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] shrink-0"
        >
          <span>Autoplay suivant</span>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              autoplayEnabled ? "bg-[#FF0033]" : "bg-[#272733]"
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                autoplayEnabled ? "translate-x-4.5" : "translate-x-1"
              }`}
            />
          </span>
        </button>
      </div>

      {episodesList.length === 0 ? (
        <p className="p-4 text-sm text-[#A1A1B3]">Aucun épisode disponible dans cette liste.</p>
      ) : (
        <div className="flex flex-col gap-1 p-2 max-h-[80vh] overflow-y-auto">
          {episodesList.map((ep) => (
            <Link
              key={ep.id}
              href={ep.href}
              aria-current={ep.active ? "page" : undefined}
              className={`flex gap-3 p-2 rounded-lg transition-colors group border focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#4BA8FF] ${
                ep.active
                  ? "bg-[#1A1A24] border-[#FF0033]/60"
                  : "border-transparent hover:bg-[#1A1A24]/70"
              }`}
            >
              {/* Thumbnail */}
              <div className="relative w-36 aspect-video bg-[#09090D] rounded-md overflow-hidden shrink-0 border border-[#272733]">
                <img
                  src={ep.thumbnail}
                  alt={ep.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 motion-reduce:transition-none"
                  loading="lazy"
                />
                {ep.duration && (
                  <span className="absolute bottom-1 right-1 bg-[#09090D]/90 text-[11px] font-mono px-1.5 py-0.5 rounded text-[#F8FAFC] border border-white/10">
                    {ep.duration}
                  </span>
                )}
                {ep.active && (
                  <div className="absolute inset-0 bg-[#FF0033]/20 flex items-center justify-center">
                    <span className="bg-[#FF0033] text-white text-[10px] font-bold tracking-wide px-2 py-0.5 rounded">
                      EN COURS
                    </span>
                  </div>
                )}
              </div>

              {/* Episode Meta */}
              <div className="flex flex-col justify-center min-w-0 pr-1 gap-0.5">
                <span className="text-xs text-[#FF2791] font-semibold font-mono">
                  Épisode {ep.number}
                </span>
                <h3 className="text-sm font-medium text-[#F8FAFC] group-hover:text-white line-clamp-2 leading-snug">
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
