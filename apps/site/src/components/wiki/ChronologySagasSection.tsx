"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Flame, Layers, Search, Swords, Trophy, X } from "lucide-react";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
import type { Battle, Saga } from "@/lib/db-universe";
import type { ArcLite } from "@/components/wiki/SagasEventsHub";
import type { TournamentItem } from "@/components/wiki/NarrativeEventsExplorer";
import { markdownToPlainText } from "@/lib/markdown-plain";

const SERIES_LABELS: Record<string, string> = {
  DB: "Dragon Ball",
  DBZ: "Dragon Ball Z",
  DB_DAIMA: "Daima",
  DBS: "Super (Anime)",
  DBS_MANGA: "Super (Manga)",
  DBS_MOVIE: "Super (Films)",
  DBGT: "Dragon Ball GT",
  SDBH: "SDBH",
};

const SERIES_ORDER = ["DB", "DBZ", "DB_DAIMA", "DBS", "DBS_MANGA", "DBS_MOVIE", "DBGT", "SDBH"];

const DAIZENSHUU2_FINAL_BATTLES = [
  {
    num: 1,
    title: "Son Goku vs Piccolo Daimaō",
    titleJa: "ピッコロ大魔王",
    mangaRef: "Tomes 13–14 · Ch. 154–161",
    query: "Piccolo Daima",
  },
  {
    num: 2,
    title: "Son Goku vs Ma Junior (23e Tenkaichi)",
    titleJa: "マジュニア",
    mangaRef: "Tomes 16–17 · Ch. 187–194",
    query: "23e",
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
    title: "Son Goku Super Saiyan vs Freeza",
    titleJa: "フリーザ",
    mangaRef: "Tomes 26–28 · Ch. 307–327",
    query: "Freeza",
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
    query: "Kid Buu",
  },
];

export function ChronologySagasSection({
  sagas,
  arcs,
  battles,
  tournaments,
  access,
}: {
  sagas: Saga[];
  arcs: ArcLite[];
  battles: Battle[];
  tournaments: TournamentItem[];
  access?: AccessSnapshot | null;
}) {
  const [tab, setTab] = useState<"sagas" | "battles" | "tournaments">("sagas");
  const [activeSeries, setActiveSeries] = useState<string>("DB");
  const [query, setQuery] = useState("");
  const [expandedSagaId, setExpandedSagaId] = useState<number | null>(null);
  const [expandedBattleSlug, setExpandedBattleSlug] = useState<string | null>(null);

  const arcsBySagaSlug = useMemo(() => {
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

  const battlesBySagaId = useMemo(() => {
    const map = new Map<number, Battle[]>();
    for (const b of battles) {
      if (!b.saga_id) continue;
      const list = map.get(b.saga_id) ?? [];
      list.push(b);
      map.set(b.saga_id, list);
    }
    return map;
  }, [battles]);

  const tournamentsBySagaId = useMemo(() => {
    const map = new Map<number, TournamentItem[]>();
    const bySlug = new Map(sagas.map((s) => [s.slug.toLowerCase(), s.id]));
    for (const t of tournaments) {
      if (!t.saga) continue;
      const needle = t.saga.toLowerCase();
      const id =
        bySlug.get(needle) ??
        sagas.find((s) => s.slug.toLowerCase() === needle || s.name.toLowerCase().includes(needle))
          ?.id;
      if (id) {
        const list = map.get(id) ?? [];
        list.push(t);
        map.set(id, list);
      }
    }
    return map;
  }, [sagas, tournaments]);

  const availableSeries = useMemo(
    () => SERIES_ORDER.filter((code) => sagas.some((s) => s.series === code)),
    [sagas],
  );

  const q = query.trim().toLowerCase();

  const visibleSagas = useMemo(() => {
    return sagas
      .filter((s) => {
        if (!q) return s.series === activeSeries;
        const sagaArcs = arcsBySagaSlug.get(s.slug) ?? [];
        const sagaBattles = battlesBySagaId.get(s.id) ?? [];
        return (
          s.name.toLowerCase().includes(q) ||
          (s.name_ja?.toLowerCase().includes(q) ?? false) ||
          (s.description?.toLowerCase().includes(q) ?? false) ||
          sagaArcs.some((a) => a.name.toLowerCase().includes(q)) ||
          sagaBattles.some(
            (b) =>
              b.title.toLowerCase().includes(q) ||
              b.combatants.some((c) => c.name.toLowerCase().includes(q)) ||
              (b.techniques_used?.some((tech) => tech.toLowerCase().includes(q)) ?? false),
          )
        );
      })
      .toSorted((a, b) => a.order_idx - b.order_idx);
  }, [activeSeries, arcsBySagaSlug, battlesBySagaId, q, sagas]);

  const visibleBattles = useMemo(() => {
    return battles.filter((b) => {
      if (!q && activeSeries !== "ALL" && b.series !== activeSeries) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        (b.title_ja?.toLowerCase().includes(q) ?? false) ||
        (b.location?.toLowerCase().includes(q) ?? false) ||
        (b.winner_name?.toLowerCase().includes(q) ?? false) ||
        (b.climax_summary?.toLowerCase().includes(q) ?? false) ||
        b.combatants.some((c) => c.name.toLowerCase().includes(q)) ||
        (b.techniques_used?.some((t) => t.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [activeSeries, battles, q]);

  const visibleTournaments = useMemo(() => {
    if (!q) return tournaments;
    return tournaments.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.winner_name?.toLowerCase().includes(q) ?? false) ||
        (t.location?.toLowerCase().includes(q) ?? false),
    );
  }, [q, tournaments]);

  return (
    <section
      id="encyclopedie-sagas"
      aria-label="Encyclopédie des Sagas, Arcs & Combats"
      className="mt-6 rounded-2xl border border-white/10 bg-black/50 p-4 sm:p-5 backdrop-blur-xl space-y-3"
    >
      {/* En-tête compact sur 1 ligne */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-orange-500/15 border border-orange-500/35 text-orange-400">
            <Layers className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-white leading-tight">
              Encyclopédie · Sagas, Arcs &amp; Combats
            </h2>
            <p className="text-[11px] text-white/50">
              {sagas.length} sagas · {arcs.length} arcs · {battles.length} combats ·{" "}
              {tournaments.length} tournois
            </p>
          </div>
        </div>

        <ClientGatedWrap
          access={access}
          href="/wiki/sagas"
          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/75 hover:border-orange-400/50 hover:text-white transition-colors"
        >
          Ouvrir la vue complète →
        </ClientGatedWrap>
      </div>

      {/* Onglets + Recherche sur une barre compacte */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2">
        <div className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
          <button
            type="button"
            onClick={() => setTab("sagas")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              tab === "sagas" ? "bg-orange-600 text-white" : "text-white/65 hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Sagas &amp; Arcs ({sagas.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("battles")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              tab === "battles" ? "bg-orange-600 text-white" : "text-white/65 hover:text-white"
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            <span>Combats ({battles.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("tournaments")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              tab === "tournaments" ? "bg-orange-600 text-white" : "text-white/65 hover:text-white"
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>Tournois &amp; Finales ({tournaments.length + 7})</span>
          </button>
        </div>

        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
          <input
            type="search"
            aria-label="Rechercher saga, arc, combat ou technique"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher saga, arc, combat, technique (ex: Tamagami, Marba, Gas, SSJ4)..."
            className="w-full rounded-xl border border-white/10 bg-white/5 pl-8 pr-8 py-1.5 text-xs text-white placeholder-white/40 focus:border-orange-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Effacer"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-white/50 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Pilules de séries (1 seule série active à la fois pour garder la page ultra-condensée) */}
      {tab !== "tournaments" && !q && (
        <div className="flex flex-wrap gap-1.5">
          {tab === "battles" && (
            <button
              type="button"
              onClick={() => setActiveSeries("ALL")}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                activeSeries === "ALL"
                  ? "bg-white text-black"
                  : "bg-white/5 text-white/65 hover:bg-white/10 hover:text-white"
              }`}
            >
              Toutes ({battles.length})
            </button>
          )}
          {availableSeries.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setActiveSeries(code);
                setExpandedSagaId(null);
              }}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                activeSeries === code
                  ? "bg-orange-500 text-black font-bold"
                  : "bg-white/5 text-white/65 hover:bg-white/10 hover:text-white"
              }`}
            >
              {SERIES_LABELS[code] ?? code}
            </button>
          ))}
        </div>
      )}

      {/* ONGLET 1 : SAGAS & ARCS EN ACCORDÉON COMPACT */}
      {tab === "sagas" && (
        <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
          {visibleSagas.length === 0 ? (
            <p className="py-6 text-center text-xs text-white/50">
              Aucune saga ou combat ne correspond à « {query} ».
            </p>
          ) : (
            visibleSagas.map((saga) => {
              const sagaArcs = arcsBySagaSlug.get(saga.slug) ?? [];
              const sagaBattles = battlesBySagaId.get(saga.id) ?? [];
              const sagaTournaments = tournamentsBySagaId.get(saga.id) ?? [];
              const isOpen = expandedSagaId === saga.id || Boolean(q);
              const summary = saga.description ? markdownToPlainText(saga.description) : "";

              return (
                <div
                  key={saga.id}
                  className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedSagaId(isOpen && !q ? null : saga.id)}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-white/[0.04] transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-orange-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-white/40" />
                      )}
                      <span className="truncate text-xs sm:text-sm font-bold text-white">
                        {saga.name}
                      </span>
                      {saga.name_ja && (
                        <span className="hidden sm:inline font-mono text-[10px] text-white/40">
                          {saga.name_ja}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-mono">
                      {sagaArcs.length > 0 && (
                        <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-cyan-300">
                          {sagaArcs.length} arc{sagaArcs.length > 1 ? "s" : ""}
                        </span>
                      )}
                      <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-orange-300">
                        {sagaBattles.length} combat{sagaBattles.length > 1 ? "s" : ""}
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-white/10 bg-black/35 px-3.5 py-3 space-y-3 text-xs">
                      {summary && (
                        <p className="text-white/75 leading-relaxed line-clamp-4">{summary}</p>
                      )}

                      {/* Arcs de la saga */}
                      {sagaArcs.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-white/45 mr-1">
                            Arcs :
                          </span>
                          {sagaArcs.map((arc) => (
                            <ClientGatedWrap
                              access={access}
                              key={arc.id}
                              href={`/wiki/arcs/${arc.slug}`}
                              className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/25 transition-colors"
                            >
                              {arc.name}
                            </ClientGatedWrap>
                          ))}
                        </div>
                      )}

                      {/* Combats clés de la saga */}
                      {sagaBattles.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
                            Combats majeurs ({sagaBattles.length})
                          </div>
                          <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
                            {sagaBattles.map((b) => (
                              <div
                                key={b.slug}
                                className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 space-y-1"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <span className="font-semibold text-white leading-snug">
                                    ⚔️ {b.title}
                                  </span>
                                  {b.winner_name && (
                                    <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                      🏆 {b.winner_name}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-white/50">
                                  {b.location && <span>📍 {b.location}</span>}
                                  {b.manga_chapter_start != null && (
                                    <span>
                                      📖 Ch. {b.manga_chapter_start}
                                      {b.manga_chapter_end &&
                                      b.manga_chapter_end !== b.manga_chapter_start
                                        ? `–${b.manga_chapter_end}`
                                        : ""}
                                    </span>
                                  )}
                                  {b.episode_start != null && <span>📺 Ép. {b.episode_start}</span>}
                                </div>
                                {b.climax_summary && (
                                  <p className="text-[11px] text-white/70 leading-snug line-clamp-2">
                                    {b.climax_summary}
                                  </p>
                                )}
                                {b.techniques_used && b.techniques_used.length > 0 && (
                                  <div className="flex flex-wrap gap-1 pt-0.5">
                                    {b.techniques_used.slice(0, 4).map((tech) => (
                                      <span
                                        key={tech}
                                        className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] text-amber-200/80"
                                      >
                                        {tech}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Tournois de la saga + lien fiche complète */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5">
                        <div className="flex flex-wrap gap-1.5">
                          {sagaTournaments.map((t) => (
                            <span
                              key={t.slug}
                              className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-200"
                            >
                              🏆 {t.name}
                              {t.winner_name ? ` (${t.winner_name})` : ""}
                            </span>
                          ))}
                        </div>
                        <ClientGatedWrap
                          access={access}
                          href={`/wiki/sagas/${saga.slug}`}
                          className="text-[11px] font-semibold text-orange-400 hover:text-white transition-colors"
                        >
                          Fiche complète de la saga →
                        </ClientGatedWrap>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ONGLET 2 : LISTE COMPACTE DES COMBATS */}
      {tab === "battles" && (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 max-h-[480px] overflow-y-auto pr-1">
          {visibleBattles.map((b) => {
            const isOpen = expandedBattleSlug === b.slug;
            return (
              <div
                key={b.slug}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs space-y-1.5"
              >
                <button
                  type="button"
                  onClick={() => setExpandedBattleSlug(isOpen ? null : b.slug)}
                  className="flex w-full items-start justify-between gap-2 text-left"
                >
                  <div>
                    <div className="font-bold text-white leading-snug">⚔️ {b.title}</div>
                    {b.title_ja && (
                      <div className="font-mono text-[10px] text-white/40">{b.title_ja}</div>
                    )}
                  </div>
                  <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-white/70">
                    {b.series}
                  </span>
                </button>
                <div className="flex flex-wrap items-center gap-2 text-[10px] text-white/55">
                  {b.winner_name && <span className="text-emerald-300">🏆 {b.winner_name}</span>}
                  {b.location && <span>📍 {b.location}</span>}
                  {b.manga_chapter_start != null && (
                    <span>
                      📖 T.{b.manga_volume_start ?? "?"} Ch.{b.manga_chapter_start}
                    </span>
                  )}
                </div>
                {b.climax_summary && (
                  <p className={`text-[11px] text-white/70 ${isOpen ? "" : "line-clamp-2"}`}>
                    {b.climax_summary}
                  </p>
                )}
                {isOpen && b.techniques_used && b.techniques_used.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {b.techniques_used.map((tech) => (
                      <span
                        key={tech}
                        className="rounded bg-amber-500/10 border border-amber-500/25 px-1.5 py-0.5 text-[10px] text-amber-200"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ONGLET 3 : TOURNOIS & 7 BATAILLES FINALES */}
      {tab === "tournaments" && (
        <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
          <div className="rounded-xl border border-amber-500/25 bg-amber-950/15 p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300 mb-2">
              <Flame className="h-3.5 w-3.5" />
              <span>Daizenshuu 2 · Les 7 Batailles Finales (地球をかけた最終決戦)</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              {DAIZENSHUU2_FINAL_BATTLES.map((fb) => (
                <button
                  key={fb.num}
                  type="button"
                  onClick={() => {
                    setTab("battles");
                    setQuery(fb.query);
                  }}
                  className="text-left rounded-lg border border-white/10 bg-black/40 p-2 hover:border-amber-400/50 transition-colors"
                >
                  <div className="text-[10px] font-mono text-amber-400">FINAL #{fb.num}</div>
                  <div className="mt-0.5 text-[11px] font-bold text-white line-clamp-2">
                    {fb.title}
                  </div>
                  <div className="mt-0.5 text-[9px] text-white/50">{fb.mangaRef}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {visibleTournaments.map((t) => (
              <div
                key={t.slug}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs space-y-1"
              >
                <div className="font-bold text-white">🏆 {t.name}</div>
                {t.name_ja && (
                  <div className="font-mono text-[10px] text-white/40">{t.name_ja}</div>
                )}
                <div className="text-[11px] text-white/70">
                  {t.winner_name && (
                    <span>
                      Vainqueur : <strong className="text-amber-300">{t.winner_name}</strong>
                    </span>
                  )}
                  {t.runner_up_name && (
                    <span className="text-white/55"> · Finaliste : {t.runner_up_name}</span>
                  )}
                </div>
                {t.location && <div className="text-[10px] text-white/50">📍 {t.location}</div>}
                {t.rules_summary && (
                  <p className="text-[10px] text-white/60 line-clamp-2">{t.rules_summary}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
