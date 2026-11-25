"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { TimelineEvent, TimelineAtlas } from "@aphrody/shenron-api/contract";
import type { TimelineItem } from "@aphrody/shenron-config/chronology";
import { GatedLink } from "@/components/GatedLink";
import { useT } from "@/components/T";
import { useLangue } from "@/lib/i18n/client";
import { assetUrl } from "@/lib/assets";
import { isEditableAsset } from "@/lib/images";
import {
  buildEnrichedTimeline,
  formatAgeDate,
  PARALLEL_TIMELINES,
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

  const groupedByEra = useMemo(() => {
    const map = new Map<string, EnrichedTimelineEvent[]>();
    for (const era of ERA_ORDER) map.set(era, []);
    for (const ev of filtered) {
      const bucket = map.get(ev.era) ?? [];
      bucket.push(ev);
      map.set(ev.era, bucket);
    }
    return [...map.entries()].filter(([, list]) => list.length > 0);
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

  function jumpToBranch(branchId: string) {
    setSelectedBranchId(branchId);
    setSelectedEvent(null);
    document.getElementById("timelines-paralleles")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="space-y-8">
      {/* Header explaining Chōzenshū 4 & Daizenshuu 7 base */}
      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.04] to-transparent p-5 sm:p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-orange-400">
            {t("wikiTimeline.title")}
          </h3>
          <a
            href="#timelines-paralleles"
            className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20 transition-colors"
          >
            <span>↳</span>
            {t("wikiTimeline.jumpToBranches")}
          </a>
        </div>
        <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
          {t("wikiTimeline.intro")}
        </p>
      </div>

      {/* Unified Series Color Legend + Search + Canon Filter */}
      <div className="rounded-2xl border border-white/10 bg-black/50 p-4 sm:p-5 backdrop-blur-md space-y-4">
        {/* Series color pills */}
        <div className="flex flex-wrap items-center gap-2">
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
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                  active
                    ? "text-white shadow-sm"
                    : "border-white/10 bg-white/[0.03] text-white/45 hover:text-white/80"
                }`}
                style={
                  active
                    ? {
                        borderColor: style.color,
                        backgroundColor: `${style.color}24`,
                      }
                    : undefined
                }
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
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

        {/* Search + Canon + Quick Era Jump */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <input
              type="search"
              aria-label={t("wikiTimeline.search")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("wikiTimeline.placeholder")}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder-white/40 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-2 text-xs text-white/50 hover:text-white"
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
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  canonFilter === mode
                    ? "bg-orange-600 text-white"
                    : "bg-white/5 text-white/65 hover:bg-white/10 hover:text-white"
                }`}
              >
                {t(`wikiTimeline.canonFilter.${mode}`)}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Era Jump Bar */}
        {groupedByEra.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
            <span className="text-[11px] font-semibold text-white/40 mr-1">
              {t("wikiTimeline.jumpEra")}
            </span>
            {groupedByEra.map(([eraKey, list]) => (
              <a
                key={eraKey}
                href={`#era-${eraKey}`}
                className="rounded-md bg-white/[0.04] px-2.5 py-1 text-[11px] text-white/70 hover:bg-orange-500/20 hover:text-orange-300 transition-colors"
              >
                {t(`wikiTimeline.eras.${eraKey}`)} ({list.length})
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Unified Chronological Timeline */}
      {groupedByEra.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-8 text-center text-white/50 text-sm">
          {t("wikiTimeline.empty")}
        </div>
      ) : (
        <div className="space-y-10">
          {groupedByEra.map(([eraKey, list]) => (
            <section key={eraKey} id={`era-${eraKey}`} className="scroll-mt-24 space-y-4">
              <div className="flex items-center gap-3">
                <h4 className="font-saiyan text-xl sm:text-2xl uppercase tracking-wide text-orange-400">
                  {t(`wikiTimeline.eras.${eraKey}`)}
                </h4>
                <span className="rounded-full bg-white/5 px-2.5 py-0.5 font-mono text-[11px] text-white/55">
                  {list.length}
                </span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <div className="relative pl-6 sm:pl-8 space-y-3 before:absolute before:left-2 sm:before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-gradient-to-b before:from-orange-500/70 before:via-cyan-500/40 to-pink-500/40">
                {list.map((ev) => {
                  const style = SERIES_STYLES[ev.seriesKey];
                  const dateText = formatAgeDate(
                    ev.age_year,
                    ev.age_month,
                    ev.age_day,
                    locale,
                    t("wikiTimeline.age"),
                  );
                  const branches = ev.branchIds
                    .map((bid) => PARALLEL_TIMELINES.find((b) => b.id === bid))
                    .filter((b): b is NonNullable<typeof b> => Boolean(b));

                  return (
                    <div key={ev.id} id={`age-${ev.age_year}`} className="relative group">
                      {/* Series-colored node */}
                      <span
                        aria-hidden
                        className="absolute -left-[25px] sm:-left-[29px] top-4 h-3.5 w-3.5 rounded-full border-2 transition-transform duration-200 group-hover:scale-125"
                        style={{
                          backgroundColor: style.color,
                          borderColor: "#0b0d12",
                          boxShadow: `0 0 10px ${style.glowColor}`,
                        }}
                      />

                      <div
                        className={`rounded-xl border bg-white/[0.025] p-3.5 sm:p-4 transition-all ${style.borderClass} group-hover:bg-white/[0.06] group-hover:shadow-lg`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="rounded-md border px-2 py-0.5 font-mono text-xs font-bold"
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
                              {t(`wikiTimeline.series.${ev.seriesKey}`)}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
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
                            className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/85 hover:border-orange-400 hover:text-orange-300 transition-colors"
                          >
                            {t("wikiTimeline.moreDetails")} →
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          className="mt-2 block w-full text-left group/btn"
                        >
                          <h5 className="text-sm sm:text-base font-bold text-white group-hover/btn:text-orange-300 transition-colors">
                            {ev.title}
                          </h5>
                        </button>

                        {/* Compact metadata row: Sagas, Arcs, Episodes count */}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {ev.resolvedSagas.map((s) => (
                            <GatedLink
                              key={s.id}
                              href={`/wiki/sagas/${s.slug}`}
                              className="rounded bg-white/[0.07] px-2 py-0.5 text-white/80 hover:bg-orange-500/20 hover:text-orange-300 transition-colors"
                            >
                              {s.name}
                            </GatedLink>
                          ))}
                          {ev.resolvedArcs.map((a) => (
                            <GatedLink
                              key={a.id}
                              href={`/wiki/arcs/${a.slug}`}
                              className="rounded bg-white/[0.04] border border-white/10 px-2 py-0.5 text-white/65 hover:border-orange-400/50 hover:text-white transition-colors"
                            >
                              {a.name}
                            </GatedLink>
                          ))}
                          {ev.resolvedMedia.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedEvent(ev)}
                              className="rounded bg-blue-500/15 border border-blue-400/30 px-2 py-0.5 font-mono text-[10px] text-blue-300 hover:bg-blue-500/25"
                            >
                              📺 {ev.resolvedMedia.length} {t("wikiTimeline.episodesLinked")}
                            </button>
                          )}
                          {branches.map((br) => (
                            <button
                              key={br.id}
                              type="button"
                              onClick={() => jumpToBranch(br.id)}
                              className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors hover:brightness-125"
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

                        {/* Hover / Focus Explanation Preview */}
                        <div className="hidden group-hover:block group-focus-within:block mt-3 rounded-lg border border-white/15 bg-black/80 p-3 text-xs leading-relaxed text-white/85 space-y-1.5">
                          <p>{ev.description}</p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-white/50">
                            <span>
                              {ev.dateNote ? `📅 ${ev.dateNote}` : ""}
                              {ev.source_ref ? ` · 📖 ${ev.source_ref}` : ""}
                            </span>
                            <span className="text-orange-400 font-semibold">
                              {t("wikiTimeline.clickHint")}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Parallel Timelines Diagram with SVG Arrows */}
      <ParallelTimelinesDiagram
        selectedBranchId={selectedBranchId}
        onSelectBranch={setSelectedBranchId}
      />

      {/* Click Detail Modal / Drawer */}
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
              <p>
                <strong className="text-white">{t("wikiTimeline.databookSource")} :</strong> 📖{" "}
                {event.source_ref}
              </p>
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
        <p className="text-sm leading-relaxed text-white/85">{event.description}</p>

        {/* Sagas & Arcs */}
        {(event.resolvedSagas.length > 0 || event.resolvedArcs.length > 0) && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">
              {t("wikiTimeline.sagasAndArcs")}
            </h4>
            <div className="flex flex-wrap gap-2">
              {event.resolvedSagas.map((s) => (
                <GatedLink
                  key={s.id}
                  href={`/wiki/sagas/${s.slug}`}
                  className="rounded-lg border border-orange-500/35 bg-orange-500/15 px-3 py-1.5 text-xs font-semibold text-orange-300 hover:bg-orange-500/25"
                >
                  {s.name} ({s.series}) →
                </GatedLink>
              ))}
              {event.resolvedArcs.map((a) => (
                <GatedLink
                  key={a.id}
                  href={`/wiki/arcs/${a.slug}`}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 hover:border-orange-400/50 hover:text-white"
                >
                  {a.name} →
                </GatedLink>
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
