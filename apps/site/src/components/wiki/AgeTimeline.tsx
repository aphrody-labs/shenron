"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { TimelineEvent, TimelineAtlas } from "@aphrody/shenron-api/contract";
import type { TimelineItem } from "@aphrody/shenron-config/chronology";
import { useT } from "@/components/T";
import { useLangue } from "@/lib/i18n/client";
import { assetUrl } from "@/lib/assets";
import { isEditableAsset } from "@/lib/images";
import {
  buildEnrichedTimeline,
  formatAgeDate,
  PARALLEL_TIMELINES,
  resolveSourceLinks,
  SERIES_ORDER,
  SERIES_STYLES,
  type EnrichedTimelineEvent,
  type SeriesKey,
} from "@/lib/timeline-chronology-data";
import { ParallelTimelinesDiagram } from "@/components/wiki/ParallelTimelinesDiagram";

const EMPTY_MEDIA: TimelineItem[] = [];
const EMPTY_SAGAS: TimelineAtlas["sagas"] = [];
const EMPTY_ARCS: TimelineAtlas["arcs"] = [];

const ERA_ORDER = [
  "pre-history",
  "jeunesse-goku",
  "saiyan-namek",
  "cyborgs-cell",
  "majin-buu",
  "super-dieux",
  "fin-manga",
] as const;

interface DateColumn {
  key: string;
  era: string;
  age_year: number;
  age_month: number | null;
  age_day: number | null;
  events: EnrichedTimelineEvent[];
}

export function AgeTimeline({
  events,
  mediaItems = EMPTY_MEDIA,
  sagas = EMPTY_SAGAS,
  arcs = EMPTY_ARCS,
}: {
  events: TimelineEvent[];
  mediaItems?: TimelineItem[];
  sagas?: TimelineAtlas["sagas"];
  arcs?: TimelineAtlas["arcs"];
}) {
  const t = useT();
  const { locale } = useLangue();
  const trackRef = useRef<HTMLDivElement | null>(null);

  const [query, setQuery] = useState("");
  const [selectedSeries, setSelectedSeries] = useState<Set<SeriesKey>>(() => new Set(SERIES_ORDER));
  const [canonFilter, setCanonFilter] = useState<"all" | "canon" | "non_canon">("all");
  const [selectedEvent, setSelectedEvent] = useState<EnrichedTimelineEvent | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const enriched = useMemo(
    () => buildEnrichedTimeline(events, mediaItems, sagas, arcs),
    [events, mediaItems, sagas, arcs],
  );

  const seriesCounts = useMemo(() => {
    const counts = new Map<SeriesKey, number>();
    for (const ev of enriched) {
      counts.set(ev.seriesKey, (counts.get(ev.seriesKey) ?? 0) + 1);
    }
    return counts;
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return enriched.filter((ev) => {
      if (!selectedSeries.has(ev.seriesKey)) return false;
      if (canonFilter === "canon" && !ev.canon) return false;
      if (canonFilter === "non_canon" && ev.canon) return false;
      if (!q) return true;

      const inTitle =
        ev.title.toLowerCase().includes(q) || (ev.title_ja?.toLowerCase().includes(q) ?? false);
      const inDesc = ev.description.toLowerCase().includes(q);
      const inYear = `${ev.age_year}`.includes(q) || `âge ${ev.age_year}`.includes(q);
      const inChars = ev.characters_involved?.some((c) => c.toLowerCase().includes(q)) ?? false;
      const inSagas = ev.resolvedSagas.some((s) => s.name.toLowerCase().includes(q));
      const inSource = ev.source_ref?.toLowerCase().includes(q) ?? false;

      return inTitle || inDesc || inYear || inChars || inSagas || inSource;
    });
  }, [enriched, selectedSeries, canonFilter, query]);

  // Group events sharing the exact same (era, age_year, age_month, age_day) into a single horizontal column
  const columns = useMemo<DateColumn[]>(() => {
    const map = new Map<string, DateColumn>();
    for (const ev of filtered) {
      const k = `${ev.era}:${ev.age_year}:${ev.age_month ?? "x"}:${ev.age_day ?? "x"}`;
      let col = map.get(k);
      if (!col) {
        col = {
          key: k,
          era: ev.era,
          age_year: ev.age_year,
          age_month: ev.age_month ?? null,
          age_day: ev.age_day ?? null,
          events: [],
        };
        map.set(k, col);
      }
      col.events.push(ev);
    }
    return [...map.values()];
  }, [filtered]);

  const eraCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const era of ERA_ORDER) m.set(era, 0);
    for (const ev of filtered) m.set(ev.era, (m.get(ev.era) ?? 0) + 1);
    return [...m.entries()].filter(([, c]) => c > 0);
  }, [filtered]);

  useEffect(() => {
    if (!selectedEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedEvent(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedEvent]);

  function toggleSeries(key: SeriesKey) {
    setSelectedSeries((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function scrollTrackBy(dx: number) {
    trackRef.current?.scrollBy({ left: dx, behavior: "smooth" });
  }

  function jumpToEra(eraKey: string) {
    const track = trackRef.current;
    if (!track) return;
    const target = track.querySelector<HTMLElement>(`[data-era="${eraKey}"]`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    }
  }

  function jumpToBranch(branchId: string) {
    setSelectedBranchId(branchId);
    setSelectedEvent(null);
    document.getElementById("timelines-paralleles")?.scrollIntoView({ behavior: "smooth" });
  }

  let lastEra = "";

  return (
    <div className="space-y-5">
      {/* Compact Unified Controls: Series Colors + Search + Canon + Era Jump */}
      <div className="rounded-2xl border border-white/10 bg-black/50 p-3.5 sm:p-4 backdrop-blur-md space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/45 mr-1">
            {t("wikiTimeline.seriesLegend")}
          </span>
          {SERIES_ORDER.map((key) => {
            const style = SERIES_STYLES[key];
            const active = selectedSeries.has(key);
            const count = seriesCounts.get(key) ?? 0;
            if (count === 0) return null;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => toggleSeries(key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  active
                    ? "text-white shadow-sm"
                    : "border-white/10 bg-white/[0.03] text-white/45 hover:text-white/80"
                }`}
                style={
                  active
                    ? { borderColor: style.color, backgroundColor: `${style.color}24` }
                    : undefined
                }
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: style.color, opacity: active ? 1 : 0.35 }}
                />
                <span>{t(`wikiTimeline.series.${key}`)}</span>
                <span className="font-mono text-[10px] opacity-70">{count}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() =>
              setSelectedSeries(
                selectedSeries.size === SERIES_ORDER.length ? new Set() : new Set(SERIES_ORDER),
              )
            }
            className="ml-auto text-[11px] text-white/50 hover:text-orange-400 transition-colors"
          >
            {selectedSeries.size === SERIES_ORDER.length
              ? t("wikiTimeline.uncheckAll")
              : t("wikiTimeline.checkAll")}
          </button>
        </div>

        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <input
              type="search"
              aria-label={t("wikiTimeline.search")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("wikiTimeline.placeholder")}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs sm:text-sm text-white placeholder-white/40 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1.5 text-xs text-white/50 hover:text-white"
              >
                {t("wikiTimeline.clear")}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", "canon", "non_canon"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={canonFilter === mode}
                onClick={() => setCanonFilter(mode)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  canonFilter === mode
                    ? "bg-orange-600 text-white"
                    : "bg-white/5 text-white/65 hover:bg-white/10 hover:text-white"
                }`}
              >
                {t(`wikiTimeline.canonFilter.${mode}`)}
              </button>
            ))}

            <a
              href="#timelines-paralleles"
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20 transition-colors"
            >
              <span>↳</span>
              {t("wikiTimeline.jumpToBranches")}
            </a>
          </div>
        </div>

        {/* Era Quick-Jump + Horizontal Scroll Arrows */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] font-semibold text-white/40 mr-1">
              {t("wikiTimeline.jumpEra")}
            </span>
            {eraCounts.map(([eraKey, count]) => (
              <button
                key={eraKey}
                type="button"
                onClick={() => jumpToEra(eraKey)}
                className="rounded-md bg-white/[0.04] px-2 py-1 text-[11px] text-white/75 hover:bg-orange-500/20 hover:text-orange-300 transition-colors"
              >
                {t(`wikiTimeline.eras.${eraKey}`)} ({count})
              </button>
            ))}
          </div>

          <div className="hidden sm:flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => scrollTrackBy(-520)}
              aria-label="Scroll left"
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-white/80 hover:border-orange-400 hover:text-white"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => scrollTrackBy(520)}
              aria-label="Scroll right"
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-white/80 hover:border-orange-400 hover:text-white"
            >
              →
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Interactive Timeline Track (Staggered Above & Below) */}
      {columns.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-8 text-center text-white/50 text-sm">
          {t("wikiTimeline.empty")}
        </div>
      ) : (
        <div className="relative rounded-2xl border border-white/10 bg-[#0b0d12]/90 p-2.5 sm:p-3">
          <div ref={trackRef} className="relative overflow-x-auto pb-2 scroll-smooth">
            <div className="relative inline-flex min-w-full items-center gap-0 py-3 pl-2 pr-6">
              {/* Continuous central horizontal timeline spine */}
              <div
                aria-hidden
                className="pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1 rounded-full bg-gradient-to-r from-purple-500/80 via-amber-500/80 via-orange-500/80 via-emerald-500/80 via-cyan-500/80 to-pink-500/80"
              />

              {columns.map((col, idx) => {
                const isNewEra = col.era !== lastEra;
                if (isNewEra) lastEra = col.era;
                const isTop = idx % 2 === 0;

                const primaryEvent = col.events[0]!;
                const primaryStyle = SERIES_STYLES[primaryEvent.seriesKey];
                const dateText = formatAgeDate(
                  col.age_year,
                  col.age_month,
                  col.age_day,
                  locale,
                  t("wikiTimeline.age"),
                );

                const colBranchIds = [...new Set(col.events.flatMap((e) => e.branchIds))];
                const colBranches = colBranchIds
                  .map((bid) => PARALLEL_TIMELINES.find((b) => b.id === bid))
                  .filter((b): b is NonNullable<typeof b> => Boolean(b));

                const renderCards = () => (
                  <div className="space-y-2">
                    {col.events.map((ev) => {
                      const style = SERIES_STYLES[ev.seriesKey];
                      return (
                        <div
                          key={ev.id}
                          id={`age-${ev.age_year}`}
                          className={`group relative rounded-xl border bg-white/[0.03] p-2.5 transition-all hover:z-20 hover:bg-[#12151f] hover:shadow-xl ${style.borderClass}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${style.badgeClass}`}
                            >
                              {t(`wikiTimeline.series.${ev.seriesKey}`)}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                                ev.canon
                                  ? "bg-amber-500/15 text-amber-300"
                                  : "bg-pink-500/15 text-pink-300"
                              }`}
                            >
                              {ev.canon ? t("wikiTimeline.canon") : t("wikiTimeline.nonCanon")}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedEvent(ev)}
                            className="mt-1 block w-full text-left"
                          >
                            <h5 className="line-clamp-2 text-xs font-bold text-white group-hover:text-orange-300 transition-colors">
                              {ev.title}
                            </h5>
                          </button>

                          {/* Condensed Sagas, Arcs & Episode Count */}
                          <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[9px]">
                            {ev.resolvedSagas.slice(0, 1).map((s) => (
                              <Link
                                key={s.id}
                                href={`/wiki/sagas/${s.slug}`}
                                className="rounded bg-white/[0.08] px-1.5 py-0.5 text-white/80 hover:bg-orange-500/25 hover:text-orange-200"
                              >
                                {s.name}
                              </Link>
                            ))}
                            {ev.resolvedArcs.slice(0, 1).map((a) => (
                              <Link
                                key={a.id}
                                href={`/wiki/arcs/${a.slug}`}
                                className="rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-white/65 hover:border-orange-400/50 hover:text-white"
                              >
                                {a.name}
                              </Link>
                            ))}
                            {ev.resolvedMedia.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedEvent(ev)}
                                className="rounded border border-blue-400/30 bg-blue-500/15 px-1.5 py-0.5 font-mono text-[9px] text-blue-300 hover:bg-blue-500/25"
                              >
                                📺 {ev.resolvedMedia.length}
                              </button>
                            )}
                            {ev.characterAges.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedEvent(ev)}
                                className="rounded border border-amber-400/25 bg-amber-500/10 px-1.5 py-0.5 text-[9px] text-amber-200"
                              >
                                🎂 {ev.characterAges[0]!.name}: {ev.characterAges[0]!.age}
                              </button>
                            )}
                          </div>

                          {/* Hover / Focus Explanation Card */}
                          <div className="hidden group-hover:block group-focus-within:block mt-2 rounded-lg border border-white/15 bg-black/95 p-2 text-[11px] leading-relaxed text-white/85 space-y-1">
                            <p className="line-clamp-3">{ev.description}</p>
                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-[10px]">
                              <span className="truncate text-white/50">{ev.source_ref ?? ""}</span>
                              <button
                                type="button"
                                onClick={() => setSelectedEvent(ev)}
                                className="shrink-0 font-bold text-orange-400 hover:text-orange-300"
                              >
                                {t("wikiTimeline.moreDetails")} →
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );

                return (
                  <div
                    key={col.key}
                    data-era={isNewEra ? col.era : undefined}
                    className={`relative flex w-[154px] sm:w-[168px] shrink-0 flex-col items-stretch ${
                      idx > 0 ? "-ml-5 sm:-ml-6" : ""
                    }`}
                  >
                    {/* TOP HALF */}
                    <div className="flex min-h-[124px] flex-col justify-end pb-1">
                      {isNewEra && (
                        <div className="mb-auto self-start max-w-full truncate rounded-md border border-orange-500/40 bg-orange-500/15 px-2 py-0.5 font-saiyan text-[11px] uppercase tracking-wider text-orange-300">
                          {t(`wikiTimeline.eras.${col.era}`)}
                        </div>
                      )}
                      {isTop && (
                        <>
                          {renderCards()}
                          <div
                            aria-hidden
                            className="ml-4 h-3 w-0.5"
                            style={{ backgroundColor: `${primaryStyle.color}88` }}
                          />
                        </>
                      )}
                    </div>

                    {/* CENTRAL AXIS NODE + DATE */}
                    <div className="relative z-10 flex items-center gap-2 py-1">
                      <span
                        aria-hidden
                        className="ml-2.5 h-3.5 w-3.5 shrink-0 rounded-full border-2"
                        style={{
                          backgroundColor: primaryStyle.color,
                          borderColor: "#0b0d12",
                          boxShadow: `0 0 10px ${primaryStyle.glowColor}`,
                        }}
                      />
                      <span
                        className="rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold shadow-sm"
                        style={{
                          color: primaryStyle.color,
                          borderColor: `${primaryStyle.color}66`,
                          backgroundColor: "#0b0d12",
                        }}
                      >
                        {dateText}
                      </span>
                    </div>

                    {/* BOTTOM HALF */}
                    <div className="flex min-h-[124px] flex-col justify-start pt-1">
                      {!isTop && (
                        <>
                          <div
                            aria-hidden
                            className="-mt-2 mb-1 ml-4 h-3 w-0.5"
                            style={{ backgroundColor: `${primaryStyle.color}88` }}
                          />
                          {renderCards()}
                        </>
                      )}

                      {/* Curved SVG Divergence Arrow(s) to Parallel Timelines */}
                      {colBranches.length > 0 && (
                        <div className="relative mt-2 pl-5 space-y-1">
                          <svg
                            aria-hidden
                            viewBox="0 0 24 28"
                            className="absolute left-1 -top-1 h-7 w-5 overflow-visible pointer-events-none"
                          >
                            <path
                              d="M 4 0 C 4 16, 10 20, 20 20"
                              fill="none"
                              stroke={colBranches[0]!.color}
                              strokeWidth="2"
                            />
                            <polygon points="16,16 23,20 16,24" fill={colBranches[0]!.color} />
                          </svg>
                          <div className="flex flex-wrap gap-1">
                            {colBranches.map((br) => (
                              <button
                                key={br.id}
                                type="button"
                                onClick={() => jumpToBranch(br.id)}
                                className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-semibold transition-colors hover:brightness-125"
                                style={{
                                  color: br.color,
                                  borderColor: `${br.color}55`,
                                  backgroundColor: `${br.color}18`,
                                }}
                              >
                                <span>↳</span>
                                <span>{br.title}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Parallel Timelines Diagram with SVG Arrows */}
      <ParallelTimelinesDiagram
        selectedBranchId={selectedBranchId}
        onSelectBranch={setSelectedBranchId}
      />

      {/* Click Detail Modal */}
      {selectedEvent && (
        <EventDetailModal
          event={selectedEvent}
          locale={locale}
          onClose={() => setSelectedEvent(null)}
          onJumpToBranch={jumpToBranch}
        />
      )}
    </div>
  );
}

function EventDetailModal({
  event,
  locale,
  onClose,
  onJumpToBranch,
}: {
  event: EnrichedTimelineEvent;
  locale: string;
  onClose: () => void;
  onJumpToBranch: (id: string) => void;
}) {
  const t = useT();
  const style = SERIES_STYLES[event.seriesKey];
  const dateText = formatAgeDate(
    event.age_year,
    event.age_month,
    event.age_day,
    locale,
    t("wikiTimeline.age"),
  );
  const branches = event.branchIds
    .map((bid) => PARALLEL_TIMELINES.find((b) => b.id === bid))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));
  const sourceLinks = resolveSourceLinks(event.source_ref);
  const displayQuotes =
    event.quotes.length > 0
      ? event.quotes
      : [
          {
            text: `${event.dateNote ? `${event.dateNote} — ` : ""}${event.description.split(".")[0]}.`,
            source: event.source_ref ?? dateText,
          },
        ];

  return (
    <dialog
      open
      aria-modal="true"
      aria-labelledby="timeline-modal-title"
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-h-none max-w-none items-center justify-center bg-transparent p-4"
    >
      <button
        type="button"
        aria-label={t("wikiTimeline.close")}
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm cursor-default"
      />
      <div
        className="relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-[#0f1118] p-5 sm:p-7 shadow-2xl space-y-5"
        style={{ borderColor: `${style.color}66` }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-md border px-2.5 py-0.5 font-mono text-xs font-bold"
                style={{
                  color: style.color,
                  borderColor: `${style.color}55`,
                  backgroundColor: `${style.color}18`,
                }}
              >
                {dateText}
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style.badgeClass}`}
              >
                {t(`wikiTimeline.series.${event.seriesKey}`)}
              </span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                  event.canon ? "bg-amber-500/20 text-amber-300" : "bg-pink-500/20 text-pink-300"
                }`}
              >
                {event.canon ? t("wikiTimeline.canon") : t("wikiTimeline.nonCanon")}
              </span>
            </div>
            <h3 id="timeline-modal-title" className="text-xl font-bold text-white">
              {event.title}
            </h3>
            {event.title_ja && <p className="font-mono text-xs text-white/45">{event.title_ja}</p>}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t("wikiTimeline.close")}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white/70 hover:bg-white/15 hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* Date precision & Databook source */}
        {(event.dateNote || event.source_ref || event.mangaRef) && (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-xs text-white/75 space-y-1">
            {event.dateNote && (
              <p>
                <strong className="text-white">{t("wikiTimeline.exactDate")} :</strong>{" "}
                {event.dateNote}
              </p>
            )}
            {event.source_ref && (
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  <strong className="text-white">{t("wikiTimeline.databookSource")} :</strong> 📖{" "}
                  {event.source_ref}
                </span>
                {sourceLinks.map((sl) => (
                  <Link
                    key={sl.href}
                    href={sl.href}
                    className="rounded-md border border-orange-500/40 bg-orange-500/15 px-2 py-0.5 text-[11px] font-semibold text-orange-300 hover:bg-orange-500/25"
                  >
                    {sl.label} →
                  </Link>
                ))}
              </div>
            )}
            {event.mangaRef && (
              <p>
                <strong className="text-white">{t("wikiTimeline.mangaRef")} :</strong>{" "}
                {event.mangaRef}
              </p>
            )}
          </div>
        )}

        {/* Full description */}
        <p className="text-sm leading-relaxed text-white/85 whitespace-pre-line">
          {event.description}
        </p>

        {/* Character Ages at this Event */}
        {event.characterAges.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              {t("wikiTimeline.characterAges")}
            </h4>
            <div className="flex flex-wrap gap-2">
              {event.characterAges.map((ca) => (
                <span
                  key={`${ca.name}:${ca.age}`}
                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-200"
                >
                  <strong className="text-white">{ca.name}</strong> : {ca.age}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Official Databook & Manga Quotes (always shown as chronological proof) */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
            {t("wikiTimeline.officialQuotes")}
          </h4>
          <div className="space-y-2">
            {displayQuotes.map((q) => (
              <blockquote
                key={q.text}
                className="rounded-xl border-l-2 border-cyan-400 bg-white/[0.03] px-3.5 py-2.5 text-xs italic text-white/85 space-y-1"
              >
                <p>« {q.text} »</p>
                <footer className="not-italic text-[11px] text-white/50 flex flex-wrap items-center gap-2">
                  <span>
                    {q.speaker ? `${q.speaker} — ` : ""}
                    {q.source}
                  </span>
                  {resolveSourceLinks(q.source).map((sl) => (
                    <Link
                      key={sl.href}
                      href={sl.href}
                      className="text-cyan-300 underline hover:text-white"
                    >
                      {sl.label}
                    </Link>
                  ))}
                </footer>
              </blockquote>
            ))}
          </div>
        </div>

        {/* Sagas & Arcs */}
        {(event.resolvedSagas.length > 0 || event.resolvedArcs.length > 0) && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">
              {t("wikiTimeline.sagasAndArcs")}
            </h4>
            <div className="flex flex-wrap gap-2">
              {event.resolvedSagas.map((s) => (
                <Link
                  key={s.id}
                  href={`/wiki/sagas/${s.slug}`}
                  className="rounded-lg border border-orange-500/35 bg-orange-500/15 px-3 py-1.5 text-xs font-semibold text-orange-300 hover:bg-orange-500/25"
                >
                  {s.name} ({s.series}) →
                </Link>
              ))}
              {event.resolvedArcs.map((a) => (
                <Link
                  key={a.id}
                  href={`/wiki/arcs/${a.slug}`}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 hover:border-orange-400/50 hover:text-white"
                >
                  {a.name} →
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Linked Episodes & Films */}
        {event.resolvedMedia.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">
              {t("wikiTimeline.episodesAndFilms")} ({event.resolvedMedia.length})
            </h4>
            <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {event.resolvedMedia.slice(0, 24).map((m) => (
                <Link
                  key={`${m.kind}:${m.id}`}
                  href={m.href}
                  className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.03] p-2 hover:border-orange-400/50 hover:bg-white/[0.06] transition-colors"
                >
                  {m.image ? (
                    <div className="relative h-10 w-16 shrink-0 overflow-hidden rounded">
                      <Image
                        src={assetUrl(m.image)}
                        alt=""
                        fill
                        sizes="64px"
                        quality={65}
                        unoptimized={isEditableAsset(m.image)}
                        className="object-cover"
                      />
                    </div>
                  ) : (
                    <span className="flex h-10 w-16 shrink-0 items-center justify-center rounded bg-white/10 font-mono text-xs text-white/70">
                      #{m.number ?? "?"}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">{m.title}</p>
                    <p className="text-[10px] text-white/50">
                      {m.series} {m.number != null ? `#${m.number}` : ""}
                      {m.hasVf ? " · VF" : ""}
                      {m.hasVostfr ? " · VOSTFR" : ""}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Characters */}
        {event.characters_involved && event.characters_involved.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">
              {t("wikiTimeline.characters")}
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {event.characters_involved.map((ch) => (
                <span
                  key={ch}
                  className="rounded-md bg-white/[0.06] px-2.5 py-1 text-xs text-white/80"
                >
                  {ch}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Parallel Timelines linked to this divergence point */}
        {branches.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-white/10">
            <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
              {t("wikiTimeline.linkedBranches")}
            </h4>
            <div className="flex flex-wrap gap-2">
              {branches.map((br) => (
                <button
                  key={br.id}
                  type="button"
                  onClick={() => onJumpToBranch(br.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors hover:brightness-125"
                  style={{
                    color: br.color,
                    borderColor: `${br.color}66`,
                    backgroundColor: `${br.color}18`,
                  }}
                >
                  <span>↳</span>
                  <span>{br.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
