// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Play, Pause, RefreshCw, Download, Layers, Sliders, Film, ArrowLeft } from "lucide-react";

interface StudioEpisodeSummary {
  id: number;
  canonicalSlug?: string;
  series: string;
  numberInSeries: number | null;
  title: string | null;
  durationSec: number | null;
  image: string | null;
}

interface StudioFrameItem {
  id: string;
  url: string;
  caption?: string | null;
  timecodeSec?: number | null;
}

interface StudioGifItem {
  id: string;
  gifUrl: string;
  posterUrl: string;
  startSeconds: number;
  durationSeconds: number;
}

function formatTimecode(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}:00`;
}

export function StudioVideoWorkspace() {
  const t = useTranslations("studioVideo");
  const [episodes, setEpisodes] = useState<StudioEpisodeSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [frames, setFrames] = useState<StudioFrameItem[]>([]);
  const [gifs, setGifs] = useState<StudioGifItem[]>([]);
  const [sourceTag, setSourceTag] = useState<string>("loading");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSeconds, setCurrentSeconds] = useState(0);
  const [auraIntensity, setAuraIntensity] = useState(65);
  const [showOverlay, setShowOverlay] = useState(true);
  const [crawling, setCrawling] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const ctrl = new AbortController();
    fetch("/api/v1/episodes?limit=20", { signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { items?: StudioEpisodeSummary[] } | null) => {
        if (!active || !payload?.items?.length) return undefined;
        setEpisodes(payload.items);
        setSelectedId((prev) => prev ?? payload.items![0]!.id);
        return undefined;
      })
      .catch(() => undefined);
    return () => {
      active = false;
      ctrl.abort();
    };
  }, []);

  const loadEpisodeMedia = useCallback(
    async (epId: number, forceCrawl = false) => {
      setCrawling(forceCrawl);
      try {
        const endpoint = forceCrawl ? "/api/v1/crawl/enrich" : `/api/v1/tv/enrichment/${epId}`;
        const res = await fetch(
          endpoint,
          forceCrawl
            ? {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ kind: "episode", id: epId, force: true }),
              }
            : undefined,
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          frames?: StudioFrameItem[];
          gifs?: StudioGifItem[];
          source?: string;
          crawledFrom?: string[];
        };
        setFrames(Array.isArray(data.frames) ? data.frames : []);
        setGifs(Array.isArray(data.gifs) ? data.gifs : []);
        setSourceTag(data.source ?? "postgres");
        if (forceCrawl) {
          const sources = data.crawledFrom?.length ? data.crawledFrom.join(", ") : data.source;
          setStatusNotice(t("syncDone", { sources: sources ?? "" }));
        }
      } finally {
        setCrawling(false);
      }
    },
    [t],
  );

  useEffect(() => {
    if (selectedId === null) return;
    void loadEpisodeMedia(selectedId, false);
  }, [loadEpisodeMedia, selectedId]);

  const activeEpisode = useMemo(
    () => episodes.find((e) => e.id === selectedId) ?? episodes[0] ?? null,
    [episodes, selectedId],
  );
  const maxDuration = Math.max(60, activeEpisode?.durationSec ?? 1440);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setCurrentSeconds((prev) => (prev + 1 >= maxDuration ? 0 : prev + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, maxDuration]);

  const currentFrame = useMemo(() => {
    if (frames.length === 0) return null;
    return frames.reduce((best, candidate) => {
      const bDiff = Math.abs((best.timecodeSec ?? 0) - currentSeconds);
      const cDiff = Math.abs((candidate.timecodeSec ?? 0) - currentSeconds);
      return cDiff < bDiff ? candidate : best;
    });
  }, [currentSeconds, frames]);

  const previewUrl =
    currentFrame?.url ??
    activeEpisode?.image ??
    (activeEpisode
      ? `/api/v1/media/card?kind=episode&id=${encodeURIComponent(String(activeEpisode.id))}&format=svg`
      : null);

  const exportShotlistJson = () => {
    if (!activeEpisode) return;
    const blob = new Blob(
      [
        JSON.stringify(
          {
            episodeId: activeEpisode.id,
            series: activeEpisode.series,
            title: activeEpisode.title,
            durationSec: maxDuration,
            selectedTimecodeSec: currentSeconds,
            source: sourceTag,
            frames,
            gifs,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shotlist-ep-${activeEpisode.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusNotice(t("nleExported", { id: activeEpisode.id }));
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-zinc-950 text-white font-sans">
      <header className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-900/80 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <Link
            href="/studio"
            aria-label={t("backToStudio")}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-dbz-orange animate-pulse motion-reduce:animate-none" />
            <h1 className="font-display font-bold text-lg tracking-wide uppercase text-zinc-100">
              Shenron Video Studio
              {activeEpisode && (
                <span className="text-xs text-amber-300 font-mono font-normal ml-2 tabular-nums">
                  {activeEpisode.series} #{activeEpisode.numberInSeries ?? activeEpisode.id} —{" "}
                  {activeEpisode.title ?? t("untitled")}
                </span>
              )}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {statusNotice && (
            <output
              aria-live="polite"
              className="text-xs px-3 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-500/30 text-emerald-200"
            >
              {statusNotice}
            </output>
          )}
          <span className="text-xs font-mono px-2.5 py-1 rounded bg-zinc-900 border border-zinc-700 text-zinc-300">
            {t("source", { source: sourceTag })}
          </span>
          <button
            type="button"
            disabled={selectedId === null || crawling}
            onClick={() => selectedId !== null && void loadEpisodeMedia(selectedId, true)}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold transition motion-reduce:transition-none disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${crawling ? "animate-spin" : ""}`} />
            {t("crawlWeb")}
          </button>
          <button
            type="button"
            disabled={!activeEpisode}
            onClick={exportShotlistJson}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-dbz-orange hover:bg-amber-500 text-zinc-950 font-semibold text-sm transition motion-reduce:transition-none disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {t("exportNle")}
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <aside className="lg:w-80 border-b lg:border-b-0 lg:border-r border-zinc-800 bg-zinc-900/50 p-4 flex flex-col gap-5 overflow-y-auto max-h-[65vh]">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-3 flex items-center gap-2">
              <Film className="w-3.5 h-3.5" /> {t("catalogEpisodes", { count: episodes.length })}
            </h2>
            <div className="space-y-2">
              {episodes.map((ep) => (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(ep.id);
                    setCurrentSeconds(0);
                    setIsPlaying(false);
                  }}
                  className={`w-full min-h-[44px] text-left p-3 rounded-lg border text-xs transition motion-reduce:transition-none ${
                    activeEpisode?.id === ep.id
                      ? "bg-amber-950/40 border-amber-500/60 text-white"
                      : "bg-zinc-800/40 border-zinc-700/40 text-zinc-300 hover:text-white"
                  }`}
                >
                  <div className="font-semibold truncate">
                    {t("episodeLabel", { series: ep.series, number: ep.numberInSeries ?? ep.id })}
                  </div>
                  <div className="opacity-75 truncate mt-0.5">{ep.title ?? t("untitled")}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-3 flex items-center gap-2">
              <Sliders className="w-3.5 h-3.5" /> {t("timeCalibration")}
            </h2>
            <div className="space-y-3 bg-zinc-950/60 p-3 rounded-xl border border-zinc-800">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-zinc-400">{t("brightnessHalo")}</span>
                  <span className="font-mono text-amber-300 tabular-nums">{auraIntensity}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={auraIntensity}
                  aria-label={t("auraIntensity")}
                  onChange={(e) => setAuraIntensity(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-zinc-400">{t("timecode")}</span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {t("seconds", { seconds: currentSeconds })}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={maxDuration}
                  value={currentSeconds}
                  aria-label={t("timelinePosition")}
                  onChange={(e) => setCurrentSeconds(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-2 flex items-center gap-2">
              <Layers className="w-3.5 h-3.5" /> {t("displays")}
            </h2>
            <label className="min-h-[44px] flex items-center gap-2 text-xs text-zinc-300 cursor-pointer px-2.5 py-2 rounded bg-zinc-800/40 hover:bg-zinc-800/70">
              <input
                type="checkbox"
                checked={showOverlay}
                onChange={(e) => setShowOverlay(e.target.checked)}
                className="accent-amber-500"
              />
              <span>{t("chromaticHalo")}</span>
            </label>
          </div>
        </aside>

        <div className="flex-1 flex flex-col bg-black/90 p-4 items-center justify-center gap-4">
          <div
            className="relative w-full max-w-4xl aspect-video rounded-xl overflow-hidden border border-zinc-700/70 flex items-center justify-center bg-zinc-950"
            style={{
              boxShadow: showOverlay
                ? `0 0 ${auraIntensity * 0.4}px rgba(245, 158, 11, ${auraIntensity / 180})`
                : undefined,
            }}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={currentFrame?.caption ?? activeEpisode?.title ?? t("frameAlt")}
                className="w-full h-full object-contain"
              />
            ) : (
              <output className="text-sm text-zinc-400">{t("loadingCatalog")}</output>
            )}
            <div className="absolute top-4 left-4 px-3 py-1.5 rounded-lg bg-black/75 border border-white/10 font-mono text-xs text-amber-300 tabular-nums">
              {formatTimecode(currentSeconds)}
            </div>
            <div className="absolute top-4 right-4 px-2.5 py-1 rounded bg-black/75 border border-white/10 font-mono text-xs text-zinc-300 tabular-nums">
              {t("mediaCounts", { frames: frames.length, gifs: gifs.length })}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              aria-label={isPlaying ? t("pause") : t("playTimecode")}
              onClick={() => setIsPlaying(!isPlaying)}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-3 rounded-full bg-dbz-orange hover:bg-amber-500 text-zinc-950 transition motion-reduce:transition-none"
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>
            <span className="text-xs font-mono text-zinc-400 tabular-nums">
              {t("duration", { duration: formatTimecode(maxDuration) })}
            </span>
          </div>

          {frames.length > 0 && (
            <div className="w-full max-w-4xl grid grid-cols-3 sm:grid-cols-6 gap-2">
              {frames.slice(0, 6).map((frame, i) => (
                <button
                  key={frame.id ?? i}
                  type="button"
                  onClick={() => {
                    if (typeof frame.timecodeSec === "number") {
                      setCurrentSeconds(frame.timecodeSec);
                    }
                  }}
                  className="aspect-video overflow-hidden rounded-lg border border-zinc-800 hover:border-amber-500/70 transition bg-zinc-900"
                >
                  <img
                    src={frame.url}
                    alt={frame.caption ?? t("frameNumberAlt", { n: i + 1 })}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
