"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BookOpen, Clock, Flame, History, Layers, Search, Swords, Trophy, X } from "lucide-react";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { assetUrl } from "@/lib/assets";
import { onTablistKeyDown } from "@/lib/tablist-keys";
import type { Battle, Saga } from "@/lib/db-universe";
import { markdownToPlainText } from "@/lib/markdown-plain";
import {
  NarrativeEventsExplorer,
  type TimelineEventItem,
  type TournamentItem,
} from "./NarrativeEventsExplorer";

export type ArcLite = {
  id: number;
  slug: string;
  name: string;
  name_ja: string | null;
  order_idx: number;
  saga_slug: string | null;
};

type HubView = "sagas" | "events" | "chronology";

const SERIES_LABELS: Record<string, string> = {
  DB: "Dragon Ball",
  DBZ: "Dragon Ball Z",
  DBGT: "Dragon Ball GT",
  DBS: "Dragon Ball Super (anime)",
  DBS_MANGA: "Dragon Ball Super (manga)",
  DBS_MOVIE: "Films Dragon Ball Super",
  DB_DAIMA: "Dragon Ball Daima",
};

const SERIES_ORDER = ["DB", "DBZ", "DBGT", "DBS", "DBS_MANGA", "DBS_MOVIE", "DB_DAIMA"];

/**
 * Repères "FINAL BATTLE" du Daizenshuu 2 (Story Guide, p. 180-194) & Chōzenshū 1 (p. 5) :
 * les 7 grandes batailles décisives du manga original (42 tomes).
 */
const DAIZENSHUU2_FINAL_BATTLES = [
  {
    num: 1,
    title: "Son Goku vs Piccolo Daimaō",
    titleJa: "ピッコロ大魔王",
    mangaRef: "Tomes 13–14 · Ch. 154–161",
    query: "Piccolo",
  },
  {
    num: 2,
    title: "Son Goku vs Ma Junior (23e Tenkaichi)",
    titleJa: "マジュニア",
    mangaRef: "Tomes 16–17 · Ch. 187–194",
    query: "Ma Junior",
  },
  {
    num: 3,
    title: "Goku & Piccolo vs Raditz",
    titleJa: "ラディッツ",
    mangaRef: "Tome 17 · Ch. 198–203",
    query: "Raditz",
  },
  {
    num: 4,
    title: "Goku & alliés vs Vegeta",
    titleJa: "ベジータ",
    mangaRef: "Tomes 19–21 · Ch. 223–241",
    query: "Vegeta",
  },
  {
    num: 5,
    title: "Son Goku Super Saiyan vs Freezer",
    titleJa: "フリーザ",
    mangaRef: "Tomes 26–28 · Ch. 307–327",
    query: "Freezer",
  },
  {
    num: 6,
    title: "Son Gohan SSJ2 vs Cell Parfait",
    titleJa: "セル",
    mangaRef: "Tomes 34–35 · Ch. 408–416",
    query: "Cell",
  },
  {
    num: 7,
    title: "Genkidama ultime vs Majin Buu",
    titleJa: "魔人ブウ",
    mangaRef: "Tomes 41–42 · Ch. 497–516",
    query: "Buu",
  },
];

export function SagasEventsHub({
  sagas,
  arcs,
  battles,
  tournaments,
  timelineEvents,
  combatsHero,
}: {
  sagas: Saga[];
  arcs: ArcLite[];
  battles: Battle[];
  tournaments: TournamentItem[];
  timelineEvents: TimelineEventItem[];
  combatsHero?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const resolveInitialView = useCallback((): HubView => {
    const v = searchParams.get("view");
    if (v === "sagas" || v === "events" || v === "chronology") return v;
    if (
      searchParams.get("type") ||
      searchParams.get("timeline") ||
      searchParams.get("canon") ||
      searchParams.get("q")
    ) {
      return "events";
    }
    return "sagas";
  }, [searchParams]);

  const [view, setView] = useState<HubView>(resolveInitialView);
  const [selectedSeries, setSelectedSeries] = useState<string>("all");
  const [sagaQuery, setSagaQuery] = useState<string>("");

  useEffect(() => {
    setView(resolveInitialView());
  }, [resolveInitialView]);

  const switchView = useCallback(
    (next: HubView, extraParams?: Record<string, string>) => {
      setView(next);
      const params = new URLSearchParams(window.location.search);
      if (next === "sagas") {
        params.delete("view");
      } else {
        params.set("view", next);
      }
      if (extraParams) {
        for (const [k, val] of Object.entries(extraParams)) {
          if (val && val !== "all") params.set(k, val);
          else params.delete(k);
        }
      }
      const qs = params.toString();
      window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname],
  );

  // Regroupement des arcs par saga
  const arcsBySaga = useMemo(() => {
    const map = new Map<string, ArcLite[]>();
    for (const a of arcs) {
      if (!a.saga_slug) continue;
      const list = map.get(a.saga_slug) ?? [];
      list.push(a);
      map.set(a.saga_slug, list);
    }
    for (const [k, list] of map.entries()) {
      map.set(
        k,
        list.toSorted((a, b) => a.order_idx - b.order_idx),
      );
    }
    return map;
  }, [arcs]);

  // Rattachement combats + tournois par saga
  const eventsBySaga = useMemo(() => {
    const byId = new Map<number, { battles: Battle[]; tournaments: TournamentItem[] }>();
    const sagaBySlugOrName = new Map<string, number>();
    for (const s of sagas) {
      byId.set(s.id, { battles: [], tournaments: [] });
      sagaBySlugOrName.set(s.slug.toLowerCase(), s.id);
      sagaBySlugOrName.set(s.name.toLowerCase(), s.id);
    }
    for (const b of battles) {
      if (b.saga_id && byId.has(b.saga_id)) {
        byId.get(b.saga_id)!.battles.push(b);
      }
    }
    for (const t of tournaments) {
      if (!t.saga) continue;
      const needle = t.saga.toLowerCase();
      let matchedId = sagaBySlugOrName.get(needle);
      if (!matchedId) {
        const found = sagas.find(
          (s) => s.slug.toLowerCase() === needle || s.name.toLowerCase().includes(needle),
        );
        matchedId = found?.id;
      }
      if (matchedId && byId.has(matchedId)) {
        byId.get(matchedId)!.tournaments.push(t);
      }
    }
    return byId;
  }, [battles, sagas, tournaments]);

  // Groupes de séries filtrés
  const bySeries = useMemo(() => {
    const q = sagaQuery.trim().toLowerCase();
    return SERIES_ORDER.filter((s) => selectedSeries === "all" || selectedSeries === s)
      .map((s) => ({
        key: s,
        label: SERIES_LABELS[s] ?? s,
        sagas: sagas
          .filter((sg) => sg.series === s)
          .filter((sg) => {
            if (!q) return true;
            const sagaArcs = arcsBySaga.get(sg.slug) ?? [];
            const inSaga =
              sg.name.toLowerCase().includes(q) ||
              (sg.name_ja?.toLowerCase().includes(q) ?? false) ||
              (sg.description?.toLowerCase().includes(q) ?? false);
            const inArc = sagaArcs.some(
              (a) =>
                a.name.toLowerCase().includes(q) || (a.name_ja?.toLowerCase().includes(q) ?? false),
            );
            return inSaga || inArc;
          })
          .toSorted((a, b) => a.order_idx - b.order_idx),
      }))
      .filter((g) => g.sagas.length > 0);
  }, [arcsBySaga, sagaQuery, sagas, selectedSeries]);

  const availableSeries = useMemo(
    () => SERIES_ORDER.filter((s) => sagas.some((sg) => sg.series === s)),
    [sagas],
  );

  // Regroupement des repères chronologiques par ère
  const timelineByEra = useMemo(() => {
    const groups = new Map<string, TimelineEventItem[]>();
    for (const ev of timelineEvents) {
      const era = ev.era || "Âges officiels";
      const list = groups.get(era) ?? [];
      list.push(ev);
      groups.set(era, list);
    }
    return [...groups.entries()];
  }, [timelineEvents]);

  return (
    <div className="space-y-6">
      {/* Bandeau synthétique unifié (Sagas + Événements) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-black/40 p-3.5 backdrop-blur-md">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/45">
            Sagas &amp; Arcs
          </div>
          <div className="mt-1 font-saiyan text-2xl text-dbz-orange">
            {sagas.length}{" "}
            <span className="font-sans text-xs font-semibold text-white/50">
              · {arcs.length} arcs
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/40 p-3.5 backdrop-blur-md">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/45">
            Combats répertoriés
          </div>
          <div className="mt-1 font-saiyan text-2xl text-white">{battles.length}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/40 p-3.5 backdrop-blur-md">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/45">
            Tournois martiaux
          </div>
          <div className="mt-1 font-saiyan text-2xl text-amber-400">{tournaments.length}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/40 p-3.5 backdrop-blur-md">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/45">
            Jalons chronologiques
          </div>
          <div className="mt-1 font-saiyan text-2xl text-cyan-400">{timelineEvents.length}</div>
        </div>
      </div>

      {/* Sélecteur d'espace unifié (Adventure History / Battle History / Chronologie) */}
      <div
        role="tablist"
        aria-label="Modes d'exploration Sagas et Événements"
        onKeyDown={onTablistKeyDown}
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/60 p-2 backdrop-blur-xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={view === "sagas"}
          onClick={() => switchView("sagas")}
          className={`inline-flex min-h-11 flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            view === "sagas"
              ? "bg-dbz-orange text-black shadow-lg shadow-orange-950/40"
              : "text-white/70 hover:bg-white/5 hover:text-white"
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Sagas &amp; Arcs</span>
          <span className="rounded-md bg-black/20 px-1.5 py-0.5 text-[10px]">{sagas.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={view === "events"}
          onClick={() => switchView("events")}
          className={`inline-flex min-h-11 flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            view === "events"
              ? "bg-dbz-orange text-black shadow-lg shadow-orange-950/40"
              : "text-white/70 hover:bg-white/5 hover:text-white"
          }`}
        >
          <Swords className="h-4 w-4" />
          <span>Combats, Tournois &amp; Événements</span>
          <span className="rounded-md bg-black/20 px-1.5 py-0.5 text-[10px]">
            {battles.length + tournaments.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={view === "chronology"}
          onClick={() => switchView("chronology")}
          className={`inline-flex min-h-11 flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            view === "chronology"
              ? "bg-dbz-orange text-black shadow-lg shadow-orange-950/40"
              : "text-white/70 hover:bg-white/5 hover:text-white"
          }`}
        >
          <Clock className="h-4 w-4" />
          <span>Chronologie &amp; Databooks</span>
          <span className="rounded-md bg-black/20 px-1.5 py-0.5 text-[10px]">
            {timelineEvents.length}
          </span>
        </button>

        <Link
          href="/wiki/timeline"
          className="ml-auto hidden md:inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-semibold text-white/75 hover:border-cyan-400/40 hover:text-white transition-colors"
        >
          <History className="h-3.5 w-3.5 text-cyan-400" />
          <span>Frise complète (Âges) →</span>
        </Link>
      </div>

      {/* VUE 1 : SAGAS & ARCS (Adventure History + événements intégrés) */}
      {view === "sagas" && (
        <div className="space-y-8">
          {/* Barre de filtre série + recherche saga/arc */}
          <div className="rounded-2xl border border-white/10 bg-black/50 p-4 backdrop-blur-xl space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                <input
                  type="search"
                  aria-label="Rechercher une saga ou un arc narratif"
                  value={sagaQuery}
                  onChange={(e) => setSagaQuery(e.target.value)}
                  placeholder="Filtrer une saga ou un arc (ex: Namek, Cell, Red Ribbon, Daima)..."
                  className="w-full rounded-xl border border-white/10 bg-white/5 pl-10 pr-10 py-2.5 text-xs text-white placeholder-white/40 focus:border-dbz-orange focus:outline-none focus:ring-1 focus:ring-dbz-orange"
                />
                {sagaQuery && (
                  <button
                    type="button"
                    onClick={() => setSagaQuery("")}
                    aria-label="Effacer"
                    className="absolute right-1 top-1/2 inline-flex min-h-9 min-w-9 -translate-y-1/2 items-center justify-center rounded-lg text-white/60 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedSeries("all")}
                  className={`min-h-9 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                    selectedSeries === "all"
                      ? "bg-dbz-orange text-black"
                      : "bg-white/5 text-white/65 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  Toutes ({sagas.length})
                </button>
                {availableSeries.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSelectedSeries(s)}
                    className={`min-h-9 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                      selectedSeries === s
                        ? "bg-dbz-orange text-black"
                        : "bg-white/5 text-white/65 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {SERIES_LABELS[s] ?? s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Spotlight Daizenshuu 2 : Les 7 Batailles Finales (Final Battle, p. 180-194) */}
          <section className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-950/20 via-black/50 to-black/70 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-400" />
                <h2 className="font-display text-sm font-bold uppercase tracking-wider text-amber-300">
                  Daizenshuu 2 · Les 7 Batailles Finales (地球をかけた最終決戦)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => switchView("events", { type: "battles", timeline: "manga-canon" })}
                className="text-xs font-semibold text-amber-300 hover:text-white transition-colors"
              >
                Voir tous les combats canon →
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              {DAIZENSHUU2_FINAL_BATTLES.map((fb) => (
                <button
                  key={fb.num}
                  type="button"
                  onClick={() =>
                    switchView("events", { type: "battles", q: fb.query, timeline: "manga-canon" })
                  }
                  className="group text-left rounded-xl border border-white/10 bg-black/40 p-3 transition-all hover:border-amber-400/50 hover:bg-amber-950/30"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-amber-400">
                    <span>FINAL #{fb.num}</span>
                    <span className="font-jp text-white/40">{fb.titleJa}</span>
                  </div>
                  <div className="mt-1 text-xs font-bold text-white group-hover:text-amber-300 transition-colors line-clamp-2">
                    {fb.title}
                  </div>
                  <div className="mt-1.5 text-[10px] text-white/50">{fb.mangaRef}</div>
                </button>
              ))}
            </div>
          </section>

          {/* Liste des sagas par série */}
          {bySeries.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-black/40 p-10 text-center text-sm text-white/60">
              Aucune saga ou arc ne correspond à « {sagaQuery} ».
            </div>
          ) : (
            bySeries.map((g) => (
              <section key={g.key} className="space-y-4">
                <h2 className="font-display font-bold text-xl sm:text-2xl text-white border-b border-white/10 pb-2.5 flex items-baseline justify-between">
                  <span>{g.label}</span>
                  <span className="text-xs font-semibold text-white/50">
                    {g.sagas.length} saga{g.sagas.length > 1 ? "s" : ""}
                  </span>
                </h2>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {g.sagas.map((s) => {
                    const sagaArcs = arcsBySaga.get(s.slug) ?? [];
                    const linked = eventsBySaga.get(s.id) ?? { battles: [], tournaments: [] };
                    const linkedCount = linked.battles.length + linked.tournaments.length;

                    return (
                      <article
                        key={s.id}
                        id={`saga-${s.slug}`}
                        className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-white/[0.03] overflow-hidden transition-colors hover:border-white/20"
                      >
                        <div>
                          <ClientGatedWrap
                            access={undefined}
                            href={`/wiki/sagas/${s.slug}`}
                            className="group flex flex-col sm:flex-row sm:items-stretch gap-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dbz-orange"
                          >
                            {s.image && (
                              <div className="relative sm:w-44 shrink-0 aspect-[16/7] sm:aspect-auto overflow-hidden">
                                <img
                                  src={assetUrl(s.image)}
                                  alt={s.name}
                                  className="h-full w-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
                                  loading="lazy"
                                />
                                <div className="absolute inset-0 bg-gradient-to-r from-transparent to-black/40 hidden sm:block" />
                              </div>
                            )}
                            <div className="flex-1 p-4 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-dbz-orange">
                                <span>Saga {s.order_idx}</span>
                                {sagaArcs.length > 0 && (
                                  <span className="text-white/50">
                                    · {sagaArcs.length} arc{sagaArcs.length > 1 ? "s" : ""}
                                  </span>
                                )}
                                {linkedCount > 0 && (
                                  <span className="text-amber-300">
                                    · {linkedCount} événement{linkedCount > 1 ? "s" : ""}
                                  </span>
                                )}
                              </div>
                              <h3 className="mt-1 font-saiyan text-xl sm:text-2xl text-white tracking-wider group-hover:text-dbz-orange transition-colors">
                                {s.name}
                              </h3>
                              {s.name_ja && (
                                <p className="font-jp text-xs text-dbz-orange/80">{s.name_ja}</p>
                              )}
                              {s.description && (
                                <p className="mt-2 text-xs leading-relaxed text-white/60 line-clamp-2">
                                  {markdownToPlainText(s.description)}
                                </p>
                              )}
                            </div>
                          </ClientGatedWrap>

                          {/* Arcs compacts en puces */}
                          {sagaArcs.length > 0 && (
                            <div className="border-t border-white/[0.06] px-4 py-2.5 flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-white/40 mr-1">
                                Arcs :
                              </span>
                              {sagaArcs.map((a) => (
                                <ClientGatedWrap
                                  key={a.id}
                                  access={undefined}
                                  href={`/wiki/arcs/${a.slug}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-white/80 hover:border-dbz-orange/50 hover:text-white transition-colors"
                                >
                                  <span className="font-mono text-[10px] text-dbz-orange/80">
                                    #{String(a.order_idx).padStart(2, "0")}
                                  </span>
                                  <span>{a.name}</span>
                                </ClientGatedWrap>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Événements clés de la saga (combats & tournois) */}
                        {linkedCount > 0 && (
                          <div className="border-t border-white/[0.06] bg-black/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {linked.tournaments.slice(0, 2).map((t) => (
                                <button
                                  key={`t-${t.id}`}
                                  type="button"
                                  onClick={() =>
                                    switchView("events", { type: "tournaments", saga: s.slug })
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-950/30 px-2 py-0.5 text-[11px] text-amber-200 hover:border-amber-400 transition-colors"
                                >
                                  <Trophy className="h-3 w-3 text-amber-400" />
                                  <span className="truncate max-w-[160px]">{t.name}</span>
                                </button>
                              ))}
                              {linked.battles.slice(0, 3).map((b) => (
                                <button
                                  key={`b-${b.id}`}
                                  type="button"
                                  onClick={() =>
                                    switchView("events", { type: "battles", saga: s.slug })
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-orange-500/25 bg-orange-950/30 px-2 py-0.5 text-[11px] text-orange-200 hover:border-orange-400 transition-colors"
                                >
                                  <Swords className="h-3 w-3 text-orange-400" />
                                  <span className="truncate max-w-[160px]">{b.title}</span>
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => switchView("events", { saga: s.slug })}
                              className="text-[11px] font-semibold text-dbz-orange hover:text-white transition-colors ml-auto"
                            >
                              Tous les événements ({linkedCount}) →
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {/* VUE 2 : ÉVÉNEMENTS, COMBATS & TOURNOIS (Battle History) */}
      {view === "events" && (
        <div className="space-y-5">
          {combatsHero && (
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/50 p-4 sm:p-5">
              <img
                src={combatsHero}
                alt="Combats et tournois Dragon Ball"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
              />
              <div className="relative z-10 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 text-[11px]">
                <div className="rounded-xl border border-amber-500/30 bg-black/60 p-3 backdrop-blur-sm">
                  <div className="font-bold text-amber-300">📖 Canon Manga</div>
                  <p className="mt-1 text-white/70">42 tomes originaux d&apos;Akira Toriyama.</p>
                </div>
                <div className="rounded-xl border border-blue-500/30 bg-black/60 p-3 backdrop-blur-sm">
                  <div className="font-bold text-blue-300">📺 Toei Animation</div>
                  <p className="mt-1 text-white/70">Séries TV (DB, DBZ, DBGT, DBS, Daima).</p>
                </div>
                <div className="rounded-xl border border-rose-500/30 bg-black/60 p-3 backdrop-blur-sm">
                  <div className="font-bold text-rose-300">🎬 Films DBZ</div>
                  <p className="mt-1 text-white/70">Longs-métrages cinéma hors-série.</p>
                </div>
                <div className="rounded-xl border border-purple-500/30 bg-black/60 p-3 backdrop-blur-sm">
                  <div className="font-bold text-purple-300">⚡ Time Patrol</div>
                  <p className="mt-1 text-white/70">Xenoverse &amp; Heroes (hors canon).</p>
                </div>
              </div>
            </div>
          )}

          <NarrativeEventsExplorer
            battles={battles}
            tournaments={tournaments}
            timelineEvents={timelineEvents}
            sagas={sagas}
            arcs={arcs}
            hideSummaryCards
          />
        </div>
      )}

      {/* VUE 3 : CHRONOLOGIE & DATABOOKS DE RÉFÉRENCE */}
      {view === "chronology" && (
        <div className="space-y-6">
          {/* Sources Databooks officielles */}
          <section className="rounded-2xl border border-white/10 bg-black/50 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-dbz-orange" />
                <h2 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                  Architecture éditoriale inspirée des Databooks officiels
                </h2>
              </div>
              <ClientGatedWrap
                access={undefined}
                href="/wiki/databooks"
                className="text-xs font-semibold text-dbz-orange hover:text-white transition-colors"
              >
                Ouvrir les Databooks →
              </ClientGatedWrap>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                <div className="font-bold text-amber-300">Daizenshuu 2 — Story Guide</div>
                <p className="mt-1 text-[11px] text-white/65 leading-relaxed">
                  Structure le récit en <em>Adventure History</em> (42 tomes), <em>Final Battle</em>{" "}
                  (7 batailles décisives) et <em>All Battles</em> (187 combats).
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                <div className="font-bold text-cyan-300">Daizenshuu 7 — Daijiten</div>
                <p className="mt-1 text-[11px] text-white/65 leading-relaxed">
                  Référentiel chronologique des Âges (Age), événements cosmiques et encyclopédie
                  complète des termes.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                <div className="font-bold text-orange-300">Chōzenshū 1 — Story &amp; World</div>
                <p className="mt-1 text-[11px] text-white/65 leading-relaxed">
                  Synthèse modernisée des guides d&apos;histoire et du monde avec la chronologie
                  étendue.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                <div className="font-bold text-purple-300">Chōzenshū 4 — Super Encyclopedia</div>
                <p className="mt-1 text-[11px] text-white/65 leading-relaxed">
                  Complète la datation officielle en Âges (mois et jours attestés) et les fiches
                  d&apos;événements.
                </p>
              </div>
            </div>
          </section>

          {/* Jalons chronologiques par ère */}
          <div className="space-y-4">
            {timelineByEra.map(([era, items]) => (
              <section
                key={era}
                className="rounded-2xl border border-white/10 bg-black/40 p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <h3 className="font-display text-base font-bold text-white">{era}</h3>
                  <span className="text-xs text-white/50">{items.length} repères</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                  {items.map((ev) => (
                    <Link
                      key={ev.id}
                      href={`/wiki/timeline#age-${ev.age_year}`}
                      className="group rounded-xl border border-white/10 bg-white/[0.02] p-3.5 hover:border-cyan-400/40 hover:bg-cyan-950/15 transition-colors"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-bold text-cyan-300">
                          Age {ev.age_year}
                        </span>
                        <span className="text-white/40">{ev.canon ? "Canon" : "Dérivé"}</span>
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-white group-hover:text-cyan-300 transition-colors">
                        {ev.title}
                      </div>
                      {ev.title_ja && (
                        <div className="font-jp text-[10px] text-white/40">{ev.title_ja}</div>
                      )}
                      <p className="mt-1.5 text-[11px] text-white/60 line-clamp-2">
                        {ev.description}
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
