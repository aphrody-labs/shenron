"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { SITE_URL } from "@/lib/config";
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
  const tUi = useTranslations("uiInline");
  const t = useT();
  const { locale } = useLangue();
  const trackRef = useRef<HTMLDivElement | null>(null);

  const [query, setQuery] = useState("");
  const [selectedSeries, setSelectedSeries] = useState<Set<SeriesKey>>(() => new Set(SERIES_ORDER));
  const [viewMode, setViewMode] = useState<"horizontal" | "vertical">("horizontal");
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeEra, setActiveEra] = useState<string>("pre-history");
  const [selectedEvent, setSelectedEvent] = useState<EnrichedTimelineEvent | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const dragRef = useRef<{ active: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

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
  }, [enriched, selectedSeries, query]);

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

  const selectedIndex = useMemo(
    () => (selectedEvent ? filtered.findIndex((e) => e.id === selectedEvent.id) : -1),
    [filtered, selectedEvent],
  );

  useEffect(() => {
    if (!selectedEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedEvent(null);
      } else if (e.key === "ArrowLeft" && selectedIndex > 0) {
        setSelectedEvent(filtered[selectedIndex - 1]!);
      } else if (
        e.key === "ArrowRight" &&
        selectedIndex >= 0 &&
        selectedIndex < filtered.length - 1
      ) {
        setSelectedEvent(filtered[selectedIndex + 1]!);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedEvent, selectedIndex, filtered]);

  function handleTrackScroll() {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    setScrollProgress(max > 0 ? Math.min(100, Math.max(0, (track.scrollLeft / max) * 100)) : 0);

    const eraNodes = track.querySelectorAll<HTMLElement>("[data-era]");
    const trackLeft = track.getBoundingClientRect().left;
    let current = activeEra;
    for (const node of eraNodes) {
      if (node.getBoundingClientRect().left - trackLeft <= 180) {
        current = node.dataset.era || current;
      }
    }
    if (current !== activeEra) setActiveEra(current);
  }

  function scrubTo(pct: number) {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    if (max > 0) track.scrollLeft = (pct / 100) * max;
  }

  function resetAllFilters() {
    setQuery("");
    setSelectedSeries(new Set(SERIES_ORDER));
  }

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
    setActiveEra(eraKey);
    if (viewMode === "vertical") {
      document
        .getElementById(`era-section-${eraKey}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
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
      {/* Compact Unified Controls: Series Colors + View Switcher + Search + Era Jump */}
      <div className="rounded-2xl border border-white/10 bg-black/50 p-3 backdrop-blur-md space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/45 mr-0.5">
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
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-all ${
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
            className="text-[11px] text-white/50 hover:text-orange-400 transition-colors px-1.5"
          >
            {selectedSeries.size === SERIES_ORDER.length
              ? t("wikiTimeline.uncheckAll")
              : t("wikiTimeline.checkAll")}
          </button>

          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            {/* Horizontal / Vertical View Switcher */}
            <div className="flex rounded-lg border border-white/10 bg-white/[0.03] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode("horizontal")}
                className={`rounded-md px-2.5 py-0.5 font-semibold transition-colors ${
                  viewMode === "horizontal"
                    ? "bg-orange-600 text-white"
                    : "text-white/55 hover:text-white"
                }`}
              >
                ↔ {t("wikiTimeline.viewHorizontal")}
              </button>
              <button
                type="button"
                onClick={() => setViewMode("vertical")}
                className={`rounded-md px-2.5 py-0.5 font-semibold transition-colors ${
                  viewMode === "vertical"
                    ? "bg-orange-600 text-white"
                    : "text-white/55 hover:text-white"
                }`}
              >
                ↕ {t("wikiTimeline.viewVertical")}
              </button>
            </div>

            <a
              href="#timelines-paralleles"
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20 transition-colors"
            >
              <span>↳</span>
              {t("wikiTimeline.jumpToBranches")}
            </a>
          </div>
        </div>

        {/* Search + Era Quick-Jump + Counter + Horizontal Scroll Arrows */}
        <div className="flex flex-col gap-2 pt-2 border-t border-white/10 lg:flex-row lg:items-center">
          <div className="relative w-full lg:w-64 shrink-0">
            <input
              type="search"
              aria-label={t("wikiTimeline.search")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("wikiTimeline.placeholder")}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-white placeholder-white/40 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1 text-[11px] text-white/50 hover:text-white"
              >
                {t("wikiTimeline.clear")}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 flex-1">
            {eraCounts.map(([eraKey, count]) => (
              <button
                key={eraKey}
                type="button"
                onClick={() => jumpToEra(eraKey)}
                className={`rounded-md px-2 py-0.5 text-[11px] transition-colors ${
                  activeEra === eraKey
                    ? "bg-orange-500/25 text-orange-200 border border-orange-500/40 font-semibold"
                    : "bg-white/[0.04] text-white/75 hover:bg-orange-500/20 hover:text-orange-300"
                }`}
              >
                {t(`wikiTimeline.eras.${eraKey}`)} ({count})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <span className="font-mono text-[11px] text-white/50">
              {t("wikiTimeline.eventsShown", { shown: filtered.length, total: enriched.length })}
            </span>
            {viewMode === "horizontal" && (
              <div className="hidden sm:flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollTrackBy(-520)}
                  aria-label={t("wikiTimeline.scrollLeft")}
                  className="rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-xs font-bold text-white/80 hover:border-orange-400 hover:text-white"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => scrollTrackBy(520)}
                  aria-label={t("wikiTimeline.scrollRight")}
                  className="rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-xs font-bold text-white/80 hover:border-orange-400 hover:text-white"
                >
                  →
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Horizontal Interactive Timeline Track OR Vertical Detailed View */}
      {columns.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-8 text-center text-white/50 text-sm space-y-3">
          <p>{t("wikiTimeline.empty")}</p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="rounded-lg border border-orange-500/40 bg-orange-500/15 px-3.5 py-1.5 text-xs font-bold text-orange-300 hover:bg-orange-500/25 transition-colors"
          >
            {t("wikiTimeline.resetFilters")}
          </button>
        </div>
      ) : viewMode === "vertical" ? (
        <div className="space-y-6">
          {eraCounts.map(([eraKey]) => {
            const eraCols = columns.filter((c) => c.era === eraKey);
            if (eraCols.length === 0) return null;
            return (
              <section
                key={eraKey}
                id={`era-section-${eraKey}`}
                className="rounded-2xl border border-white/10 bg-[#0b0d12]/90 p-4 sm:p-5 space-y-4 scroll-mt-24"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <h3 className="font-saiyan text-lg sm:text-xl uppercase tracking-wider text-orange-300">
                    {t(`wikiTimeline.eras.${eraKey}`)}
                  </h3>
                  <span className="font-mono text-xs text-white/45">
                    {eraCols.reduce((acc, c) => acc + c.events.length, 0)}
                  </span>
                </div>
                <div className="relative">
                  {/* Central vertical continuity spine + bottom arrowhead (desktop md+) */}
                  <div
                    aria-hidden
                    className="hidden md:flex flex-col items-center pointer-events-none absolute left-1/2 -translate-x-1/2 top-0 bottom-0 z-0"
                  >
                    <div className="w-1 flex-1 rounded-full bg-gradient-to-b from-purple-500/70 via-orange-500/80 to-cyan-500/70" />
                    <svg viewBox="0 0 16 14" className="h-3.5 w-4 -mt-0.5 text-cyan-400">
                      <polygon points="8,14 0,0 16,0" fill="currentColor" />
                    </svg>
                  </div>

                  {/* Helper to render an event group's cards */}
                  {(() => {
                    const renderCardsBlock = (col: (typeof eraCols)[number]) => (
                      <div className="space-y-2">
                        {col.events.map((ev) => {
                          const style = SERIES_STYLES[ev.seriesKey];
                          const bgImg = ev.resolvedMedia.find((m) => m.image)?.image;
                          return (
                            <article
                              key={ev.id}
                              onClick={() => setSelectedEvent(ev)}
                              className={`group relative overflow-hidden cursor-pointer rounded-xl border bg-[#11141d]/95 p-3 transition-all hover:bg-[#171b28] hover:shadow-xl flex flex-col justify-between ${style.borderClass}`}
                            >
                              {bgImg && (
                                <div
                                  aria-hidden
                                  className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
                                >
                                  <img
                                    src={assetUrl(bgImg)}
                                    alt=""
                                    loading="lazy"
                                    className="h-full w-full object-cover opacity-20 group-hover:opacity-35 transition-opacity duration-300 scale-105"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-[#0d1017] via-[#0d1017]/80 to-[#0d1017]/45" />
                                </div>
                              )}
                              <div className="relative z-10">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${style.badgeClass}`}
                                    >
                                      {t(`wikiTimeline.series.${ev.seriesKey}`)}
                                    </span>
                                    {ev.dateNote && (
                                      <span className="text-[10px] font-mono text-white/55">
                                        {ev.dateNote}
                                      </span>
                                    )}
                                  </div>
                                  {ev.resolvedMedia.length > 0 && (
                                    <span className="rounded border border-blue-400/30 bg-blue-500/15 px-1.5 py-0.5 font-mono text-[10px] text-blue-300">
                                      📺 {ev.resolvedMedia.length}
                                    </span>
                                  )}
                                </div>
                                <h4 className="mt-1.5 text-xs sm:text-sm font-bold text-white group-hover:text-orange-300 transition-colors leading-snug">
                                  {ev.title}
                                </h4>
                                {ev.title_ja && (
                                  <p className="font-jp text-[10px] text-white/45 mt-0.5">
                                    {ev.title_ja}
                                  </p>
                                )}
                                <p className="mt-1.5 text-[11px] leading-relaxed text-white/75 line-clamp-3">
                                  {ev.description}
                                </p>
                                {(ev.resolvedSagas.length > 0 || ev.characterAges.length > 0) && (
                                  <div className="mt-2 flex flex-wrap items-center gap-1 text-[10px]">
                                    {ev.resolvedSagas.slice(0, 2).map((s) => (
                                      <a
                                        key={s.id}
                                        href={`${SITE_URL}/wiki/sagas/${s.slug}`}
                                        onClick={(e) => e.stopPropagation()}
                                        className="rounded bg-white/[0.09] px-1.5 py-0.5 text-white/85 hover:bg-orange-500/25 hover:text-orange-200"
                                      >
                                        {s.name}
                                      </a>
                                    ))}
                                    {ev.characterAges.slice(0, 2).map((ca) => (
                                      <span
                                        key={`${ca.name}:${ca.age}`}
                                        className="rounded border border-amber-400/25 bg-amber-500/10 px-1.5 py-0.5 text-amber-200"
                                      >
                                        🎂 {ca.name}: {ca.age}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <div className="relative z-10 mt-2 flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10 text-[10px]">
                                <span className="text-white/50 truncate">
                                  {ev.source_ref ?? ""}
                                </span>
                                <span className="font-semibold text-orange-400 group-hover:text-orange-300 shrink-0">
                                  {t("wikiTimeline.moreDetails")} →
                                </span>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    );

                    const renderDesktopItem = (
                      col: (typeof eraCols)[number],
                      side: "left" | "right",
                    ) => {
                      const primaryStyle = SERIES_STYLES[col.events[0]!.seriesKey];
                      const dateText = formatAgeDate(
                        col.age_year,
                        col.age_month,
                        col.age_day,
                        locale,
                        t("wikiTimeline.age"),
                      );
                      const isLeft = side === "left";
                      return (
                        <div key={col.key} className="relative">
                          <div className="mb-1 flex items-center gap-2">
                            <span
                              className="rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold shadow-sm"
                              style={{
                                color: primaryStyle.color,
                                borderColor: `${primaryStyle.color}66`,
                                backgroundColor: "#0b0d12",
                              }}
                            >
                              {dateText}
                            </span>
                          </div>
                          <div className="relative">
                            {/* Connector arrow + dot on the central spine */}
                            <div
                              aria-hidden
                              className={`pointer-events-none absolute top-5 z-10 flex items-center ${
                                isLeft ? "-right-[35px] flex-row-reverse" : "-left-[35px]"
                              }`}
                            >
                              <span
                                className="h-3 w-3 shrink-0 rounded-full border-2 border-[#0b0d12]"
                                style={{
                                  backgroundColor: primaryStyle.color,
                                  boxShadow: `0 0 10px ${primaryStyle.glowColor}`,
                                }}
                              />
                              <svg
                                viewBox="0 0 28 12"
                                className="h-3 w-6 -mx-0.5 shrink-0"
                                style={{ color: primaryStyle.color }}
                              >
                                {isLeft ? (
                                  <>
                                    <line
                                      x1="28"
                                      y1="6"
                                      x2="6"
                                      y2="6"
                                      stroke="currentColor"
                                      strokeWidth="2"
                                    />
                                    <polygon points="0,6 8,2 8,10" fill="currentColor" />
                                  </>
                                ) : (
                                  <>
                                    <line
                                      x1="0"
                                      y1="6"
                                      x2="22"
                                      y2="6"
                                      stroke="currentColor"
                                      strokeWidth="2"
                                    />
                                    <polygon points="28,6 20,2 20,10" fill="currentColor" />
                                  </>
                                )}
                              </svg>
                            </div>
                            {renderCardsBlock(col)}
                          </div>
                        </div>
                      );
                    };

                    return (
                      <>
                        {/* Mobile chronological list */}
                        <div className="space-y-3 md:hidden">
                          {eraCols.map((col) => {
                            const primaryStyle = SERIES_STYLES[col.events[0]!.seriesKey];
                            const dateText = formatAgeDate(
                              col.age_year,
                              col.age_month,
                              col.age_day,
                              locale,
                              t("wikiTimeline.age"),
                            );
                            return (
                              <div key={col.key} className="space-y-1.5">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full"
                                    style={{ backgroundColor: primaryStyle.color }}
                                  />
                                  <span
                                    className="rounded border px-2 py-0.5 font-mono text-[10px] font-bold"
                                    style={{
                                      color: primaryStyle.color,
                                      borderColor: `${primaryStyle.color}66`,
                                      backgroundColor: `${primaryStyle.color}18`,
                                    }}
                                  >
                                    {dateText}
                                  </span>
                                </div>
                                {renderCardsBlock(col)}
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop staggered 2-column grid around central spine (zero overlap) */}
                        <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_56px_minmax(0,1fr)] items-start">
                          <div className="flex flex-col gap-3 pr-1">
                            {eraCols
                              .filter((_, idx) => idx % 2 === 0)
                              .map((col) => renderDesktopItem(col, "left"))}
                          </div>
                          <div aria-hidden />
                          <div className="flex flex-col gap-3 pl-1 pt-12">
                            {eraCols
                              .filter((_, idx) => idx % 2 === 1)
                              .map((col) => renderDesktopItem(col, "right"))}
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="relative rounded-3xl border border-orange-500/20 bg-gradient-to-b from-[#0f131d]/95 via-[#0a0d14]/98 to-[#0d1018]/95 p-3 sm:p-4 space-y-3 shadow-[0_24px_70px_rgba(0,0,0,0.55)] overflow-hidden">
          {/* Subtle Dragon Ball ambient aura behind the track */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-40 bg-gradient-to-r from-purple-600/10 via-orange-500/12 via-cyan-500/10 to-pink-500/10 blur-3xl"
          />

          {/* Floating Left / Right navigation arrows + edge fades */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 z-20 w-10 sm:w-14 bg-gradient-to-r from-[#0a0d14] to-transparent"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 z-20 w-10 sm:w-14 bg-gradient-to-l from-[#0a0d14] to-transparent"
          />
          <button
            type="button"
            onClick={() => scrollTrackBy(-540)}
            aria-label={tUi("defiler_vers_la_gauche_1yirw2g")}
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-30 h-11 w-11 items-center justify-center rounded-full border border-orange-400/40 bg-[#0b0e16]/90 text-orange-300 shadow-[0_0_20px_rgba(0,0,0,0.7)] backdrop-blur-md transition-all hover:scale-105 hover:border-orange-400 hover:bg-orange-500/20 hover:text-white cursor-pointer"
          >
            ◀
          </button>
          <button
            type="button"
            onClick={() => scrollTrackBy(540)}
            aria-label={tUi("defiler_vers_la_droite_dmc7i9b")}
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-30 h-11 w-11 items-center justify-center rounded-full border border-orange-400/40 bg-[#0b0e16]/90 text-orange-300 shadow-[0_0_20px_rgba(0,0,0,0.7)] backdrop-blur-md transition-all hover:scale-105 hover:border-orange-400 hover:bg-orange-500/20 hover:text-white cursor-pointer"
          >
            ▶
          </button>

          <div
            ref={trackRef}
            onScroll={handleTrackScroll}
            onWheel={(e) => {
              const track = trackRef.current;
              if (!track) return;
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.shiftKey) {
                e.preventDefault();
                track.scrollLeft += e.deltaY * 1.4;
              }
            }}
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).closest("button, a, input")) return;
              const track = trackRef.current;
              if (!track) return;
              dragRef.current = {
                active: true,
                startX: e.pageX,
                scrollLeft: track.scrollLeft,
                moved: false,
              };
            }}
            onMouseMove={(e) => {
              if (!dragRef.current.active || !trackRef.current) return;
              const dx = e.pageX - dragRef.current.startX;
              if (Math.abs(dx) > 4) dragRef.current.moved = true;
              trackRef.current.scrollLeft = dragRef.current.scrollLeft - dx;
            }}
            onMouseUp={() => {
              dragRef.current.active = false;
            }}
            onMouseLeave={() => {
              dragRef.current.active = false;
            }}
            className="relative overflow-x-auto pb-2 scroll-smooth cursor-grab active:cursor-grabbing select-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            <div className="relative inline-flex min-w-full items-stretch gap-0 py-2 px-5 sm:px-12">
              {/* Continuous luminous central horizontal energy rail */}
              <div
                aria-hidden
                className="pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[3px] rounded-full bg-gradient-to-r from-purple-500 via-amber-400 via-orange-500 via-emerald-400 via-cyan-400 to-pink-500 shadow-[0_0_16px_rgba(249,115,22,0.55)] z-0"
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
                  <div className="space-y-1.5 max-h-[168px] overflow-y-auto pr-0.5 [scrollbar-width:thin]">
                    {col.events.map((ev) => {
                      const style = SERIES_STYLES[ev.seriesKey];
                      const bgImg = ev.resolvedMedia.find((m) => m.image)?.image;
                      return (
                        <div
                          key={ev.id}
                          id={`age-${ev.age_year}`}
                          onClick={() => {
                            if (!dragRef.current.moved) setSelectedEvent(ev);
                          }}
                          className={`group relative overflow-hidden cursor-pointer rounded-xl border bg-[#10141f]/95 backdrop-blur-md p-2.5 transition-all duration-150 hover:z-30 hover:bg-[#171d2e] hover:shadow-[0_10px_28px_rgba(0,0,0,0.7)] ${style.borderClass}`}
                        >
                          {bgImg && (
                            <div
                              aria-hidden
                              className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
                            >
                              <img
                                src={assetUrl(bgImg)}
                                alt=""
                                loading="lazy"
                                className="h-full w-full object-cover opacity-22 group-hover:opacity-38 transition-opacity duration-300 scale-105"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#0c1018] via-[#0c1018]/84 to-[#0c1018]/35" />
                            </div>
                          )}
                          <div className="relative z-10 space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[8.5px] font-black uppercase tracking-wider leading-none ${style.badgeClass}`}
                              >
                                {t(`wikiTimeline.series.${ev.seriesKey}`)}
                              </span>
                              <div className="flex items-center gap-1">
                                {ev.resolvedMedia.length > 0 && (
                                  <span className="rounded border border-sky-400/35 bg-sky-500/15 px-1 py-0.5 font-mono text-[8.5px] font-bold text-sky-200 leading-none">
                                    📺 {ev.resolvedMedia.length}
                                  </span>
                                )}
                                <span className="text-[10px] font-bold text-orange-400">→</span>
                              </div>
                            </div>

                            <h5 className="line-clamp-2 text-[12px] font-extrabold text-white group-hover:text-amber-300 transition-colors leading-snug">
                              {ev.title}
                            </h5>

                            <p className="line-clamp-2 text-[10.5px] leading-snug text-zinc-300/85">
                              {ev.description}
                            </p>

                            {/* Metadata pills: Character ages + saga + source */}
                            <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-white/10 text-[8.5px]">
                              <div className="flex flex-wrap items-center gap-1 min-w-0">
                                {ev.characterAges.slice(0, 1).map((ca) => (
                                  <span
                                    key={`${ca.name}:${ca.age}`}
                                    className="rounded border border-amber-400/30 bg-amber-500/12 px-1 py-0.5 font-semibold text-amber-200 leading-none"
                                  >
                                    🎂 {ca.name} ({ca.age})
                                  </span>
                                ))}
                                {ev.resolvedSagas.slice(0, 1).map((s) => (
                                  <span
                                    key={s.id}
                                    className="rounded bg-white/[0.08] px-1 py-0.5 text-zinc-200 truncate max-w-[95px] leading-none"
                                  >
                                    {s.name}
                                  </span>
                                ))}
                              </div>
                              <span className="truncate max-w-[105px] text-zinc-400">
                                {ev.source_ref ?? ""}
                              </span>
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
                    className={`relative flex items-stretch shrink-0 hover:z-30 ${
                      idx > 0 ? (isNewEra ? "ml-4 sm:ml-5" : "-ml-[96px] sm:-ml-[108px]") : ""
                    }`}
                  >
                    {/* Compact Era Divider Pillar */}
                    {isNewEra && (
                      <div className="relative z-10 mr-2.5 flex flex-col items-center justify-center">
                        <div className="h-full w-px bg-gradient-to-b from-transparent via-orange-400/55 to-transparent" />
                        <div className="absolute top-1 whitespace-nowrap rounded-full border border-orange-400/50 bg-[#14101a]/95 px-2.5 py-0.5 font-saiyan text-[10px] font-bold uppercase tracking-widest text-amber-300 shadow-[0_0_12px_rgba(249,115,22,0.3)]">
                          {t(`wikiTimeline.eras.${col.era}`)}
                        </div>
                      </div>
                    )}

                    <div className="relative flex w-[228px] sm:w-[244px] shrink-0 flex-col items-stretch">
                      {/* TOP HALF */}
                      <div className="relative z-20 flex h-[212px] flex-col justify-end pb-0">
                        {isTop && (
                          <>
                            <div className="mb-1 flex items-center justify-between gap-1.5">
                              <span
                                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-extrabold shadow-sm leading-none"
                                style={{
                                  color: primaryStyle.color,
                                  borderColor: `${primaryStyle.color}70`,
                                  backgroundColor: `${primaryStyle.color}16`,
                                }}
                              >
                                {dateText}
                              </span>
                              {col.events.length > 1 && (
                                <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[8.5px] font-bold text-zinc-300 leading-none">
                                  {col.events.length} {tUi("evts_2gy5jlw")}
                                </span>
                              )}
                            </div>
                            {renderCards()}
                            <div className="flex justify-center">
                              <span
                                aria-hidden
                                className="h-5 w-[2px]"
                                style={{
                                  background: `linear-gradient(to bottom, ${primaryStyle.color}, ${primaryStyle.color}33)`,
                                }}
                              />
                            </div>
                          </>
                        )}
                      </div>

                      {/* CENTRAL AXIS NODE */}
                      <div className="relative z-10 flex items-center justify-center py-1">
                        <span
                          aria-hidden
                          className="h-3.5 w-3.5 shrink-0 rounded-full border-[2.5px] transition-transform duration-150 hover:scale-125"
                          style={{
                            backgroundColor: primaryStyle.color,
                            borderColor: "#0a0d14",
                            boxShadow: `0 0 12px ${primaryStyle.glowColor}`,
                          }}
                        />
                      </div>

                      {/* BOTTOM HALF */}
                      <div className="relative z-20 flex h-[212px] flex-col justify-start pt-0">
                        {!isTop && (
                          <>
                            <div className="flex justify-center">
                              <span
                                aria-hidden
                                className="h-5 w-[2px]"
                                style={{
                                  background: `linear-gradient(to top, ${primaryStyle.color}, ${primaryStyle.color}33)`,
                                }}
                              />
                            </div>
                            <div className="mb-1 flex items-center justify-between gap-1.5">
                              <span
                                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-extrabold shadow-sm leading-none"
                                style={{
                                  color: primaryStyle.color,
                                  borderColor: `${primaryStyle.color}70`,
                                  backgroundColor: `${primaryStyle.color}16`,
                                }}
                              >
                                {dateText}
                              </span>
                              {col.events.length > 1 && (
                                <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[8.5px] font-bold text-zinc-300 leading-none">
                                  {col.events.length} {tUi("evts_2gy5jlw")}
                                </span>
                              )}
                            </div>
                            {renderCards()}
                          </>
                        )}

                        {/* Parallel Timeline Divergence Chip(s) */}
                        {colBranches.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1 justify-center">
                            {colBranches.map((br) => (
                              <button
                                key={br.id}
                                type="button"
                                onClick={() => jumpToBranch(br.id)}
                                className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[8.5px] font-bold transition-all hover:brightness-125 cursor-pointer leading-none"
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
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Timeline Scrubber */}
          <div className="flex items-center gap-3 px-2 pt-1 border-t border-white/5">
            <span className="text-[10px] font-mono text-white/40 shrink-0">
              {Math.round(scrollProgress)}%
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(scrollProgress)}
              aria-label={t("wikiTimeline.viewHorizontal")}
              onChange={(e) => scrubTo(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/10 accent-orange-500"
            />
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
          onPrev={
            selectedIndex > 0 ? () => setSelectedEvent(filtered[selectedIndex - 1]!) : undefined
          }
          onNext={
            selectedIndex >= 0 && selectedIndex < filtered.length - 1
              ? () => setSelectedEvent(filtered[selectedIndex + 1]!)
              : undefined
          }
          positionLabel={
            selectedIndex >= 0 ? `${selectedIndex + 1} / ${filtered.length}` : undefined
          }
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
  onPrev,
  onNext,
  positionLabel,
}: {
  event: EnrichedTimelineEvent;
  locale: string;
  onClose: () => void;
  onJumpToBranch: (id: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
  positionLabel?: string;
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
                  <a
                    key={sl.href}
                    href={`${SITE_URL}${sl.href}`}
                    className="rounded-md border border-orange-500/40 bg-orange-500/15 px-2 py-0.5 text-[11px] font-semibold text-orange-300 hover:bg-orange-500/25"
                  >
                    {sl.label} →
                  </a>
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
                    <a
                      key={sl.href}
                      href={`${SITE_URL}${sl.href}`}
                      className="text-cyan-300 underline hover:text-white"
                    >
                      {sl.label}
                    </a>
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
                <a
                  key={s.id}
                  href={`${SITE_URL}/wiki/sagas/${s.slug}`}
                  className="rounded-lg border border-orange-500/35 bg-orange-500/15 px-3 py-1.5 text-xs font-semibold text-orange-300 hover:bg-orange-500/25"
                >
                  {s.name} ({s.series}) →
                </a>
              ))}
              {event.resolvedArcs.map((a) => (
                <a
                  key={a.id}
                  href={`${SITE_URL}/wiki/arcs/${a.slug}`}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 hover:border-orange-400/50 hover:text-white"
                >
                  {a.name} →
                </a>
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
                <a
                  key={`${m.kind}:${m.id}`}
                  href={`${SITE_URL}${m.href}`}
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
                      {m.hasVf ? ` · ${t("mediaPlayback.vf")}` : ""}
                      {m.hasVostfr ? ` · ${t("mediaPlayback.vostfr")}` : ""}
                    </p>
                  </div>
                </a>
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

        {/* Previous / Next Event Navigation */}
        {(onPrev || onNext) && (
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10 text-xs">
            <button
              type="button"
              disabled={!onPrev}
              onClick={onPrev}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-white/80 hover:border-orange-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              ← {t("wikiTimeline.prevEvent")}
            </button>
            {positionLabel && (
              <span className="font-mono text-[11px] text-white/45">{positionLabel}</span>
            )}
            <button
              type="button"
              disabled={!onNext}
              onClick={onNext}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-white/80 hover:border-orange-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              {t("wikiTimeline.nextEvent")} →
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
