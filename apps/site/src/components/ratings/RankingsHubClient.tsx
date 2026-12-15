// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type {
  CommunityTopBoard,
  CommunityTopEntry,
  CommunityTopsPayload,
} from "@/lib/community-tops";
import type { TierlistConsensusResult } from "@/lib/tierlist-consensus";
import type { LegendsUnit } from "@/lib/legends-data";
import type { DokkanUnit } from "@/lib/dokkan-data";
import {
  getActiveDokkanMetaSeason,
  getActiveLegendsPvpSeason,
  getDokkanSeasonBonus,
  getLegendsSeasonBoost,
} from "@/lib/game-seasons";
import {
  DBL_ELEMENT_ICON,
  DBL_RARITY_ICON,
  DOKKAN_RARITY_ICON,
  getDokkanTypeIcon,
} from "@/lib/game-ui-assets";
import { scoreGameSearch } from "@/lib/game-extras";
import { assetUrl } from "@/lib/assets";

type RankingsTab = "works" | "meta" | "characters" | "exam";

const EXAM_SUBJECTS = [
  {
    id: "db",
    title: "Dragon Ball (Origine)",
    questions: 100,
    difficulty: "Modéré",
    accent: "from-amber-500/20 to-orange-500/10 border-amber-400/35 text-amber-200",
    blurb: "Quête des Dragon Balls, Red Ribbon, Tenkaichi Budokai et Piccolo Daimaō.",
  },
  {
    id: "dbz",
    title: "Dragon Ball Z",
    questions: 100,
    difficulty: "Modéré",
    accent: "from-orange-500/20 to-red-500/10 border-orange-400/35 text-orange-200",
    blurb: "Saiyans, Namek, Cyborgs, Cell Games et Saga Majin Boo.",
  },
  {
    id: "dbs",
    title: "Dragon Ball Super",
    questions: 100,
    difficulty: "Difficile",
    accent: "from-cyan-500/20 to-sky-500/10 border-cyan-400/35 text-cyan-200",
    blurb: "Dieux de la Destruction, Univers 6, Goku Black, Tournoi du Pouvoir, Moro & Granola.",
  },
  {
    id: "daima",
    title: "Dragon Ball Daima",
    questions: 100,
    difficulty: "Difficile",
    accent: "from-emerald-500/20 to-teal-500/10 border-emerald-400/35 text-emerald-200",
    blurb: "Royaume des Démons (Dai-Makaï), Tamagami, Neva, Glinds et Gomah.",
  },
  {
    id: "dbgt",
    title: "Dragon Ball GT",
    questions: 100,
    difficulty: "Difficile",
    accent: "from-pink-500/20 to-rose-500/10 border-pink-400/35 text-pink-200",
    blurb: "Dragon Balls aux étoiles noires, Baby, Super C-17 et Dragons Maléfiques.",
  },
  {
    id: "drslump",
    title: "Dr. Slump & Crossovers",
    questions: 100,
    difficulty: "Expert",
    accent: "from-fuchsia-500/20 to-purple-500/10 border-fuchsia-400/35 text-fuchsia-200",
    blurb: "Village Pingouin, Arale, Senbei Norimaki et apparitions chez Toriyama.",
  },
  {
    id: "games",
    title: "Jeux Vidéo & SDBH",
    questions: 100,
    difficulty: "Difficile",
    accent: "from-violet-500/20 to-indigo-500/10 border-violet-400/35 text-violet-200",
    blurb: "Budokai Tenkaichi, FighterZ, Xenoverse, Kakarot, Legends & Dokkan.",
  },
  {
    id: "interviews",
    title: "Interviews d'Akira Toriyama",
    questions: 100,
    difficulty: "Maître Kaiō",
    accent: "from-yellow-500/20 to-amber-500/10 border-yellow-400/35 text-yellow-200",
    blurb: "Déclarations directes, coulisses d'édition, Saikyō Jump et Q&A officiels.",
  },
  {
    id: "databooks",
    title: "Databooks Officiels",
    questions: 100,
    difficulty: "Maître Kaiō",
    accent: "from-red-500/20 to-amber-500/10 border-red-400/35 text-red-200",
    blurb: "Daizenshuu 1–7, Chōzenshū 1–4, Super Exciting Guide et Landmark/Forever.",
  },
  {
    id: "mix",
    title: "Examen Global (1 000 questions)",
    questions: 1000,
    difficulty: "Ultime",
    accent: "from-amber-400/25 to-rose-500/15 border-amber-300/50 text-amber-100",
    blurb: "Épreuve complète notée sur 10 avec questions pièges et chronomètre.",
  },
] as const;

function entrySubtitleText(entry: CommunityTopEntry): string {
  const s = entry.subtitle;
  if (s.kind === "episode") return `${s.series}${s.number ? ` · Ép. ${s.number}` : ""}`;
  if (s.kind === "movie") return s.series ? `Film · ${s.series}` : "Film";
  if (s.kind === "game") return s.platforms ? `Jeu · ${s.platforms}` : "Jeu vidéo";
  return s.nameJa ? `Arc · ${s.nameJa}` : "Arc";
}

function safeBoardHref(board: CommunityTopBoard): string {
  if (board.def.browseHref === "/wiki/sagas") return "https://tv.dragonballfr.com/timeline";
  return board.def.browseHref;
}

export function RankingsHubClient({
  tops,
  consensus,
}: {
  tops: CommunityTopsPayload;
  consensus: TierlistConsensusResult;
}) {
  const tb = useTranslations("communaute.classements.boards");

  const [tab, setTab] = useState<RankingsTab>("works");
  const [selectedBoardId, setSelectedBoardId] = useState<string>(tops.boards[0]?.def.id ?? "global");
  const [search, setSearch] = useState("");
  const [legendsMeta, setLegendsMeta] = useState<LegendsUnit[]>([]);
  const [dokkanMeta, setDokkanMeta] = useState<DokkanUnit[]>([]);
  const [metaLoaded, setMetaLoaded] = useState(false);

  const legendsSeason = useMemo(() => getActiveLegendsPvpSeason(), []);
  const dokkanSeason = useMemo(() => getActiveDokkanMetaSeason(), []);

  // Load official game catalogues on demand for the live auto-updating Game Meta tab
  useEffect(() => {
    if (metaLoaded) return;
    let active = true;
    Promise.all([
      fetch("/data/legends-catalog.json")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch("/data/dokkan-catalog.json")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([lg, dk]: [{ units?: LegendsUnit[] } | null, { units?: DokkanUnit[] } | null]) => {
      if (!active) return;
      if (lg?.units?.length) {
        const sortedLg = [...lg.units]
          .map((u) => {
            const b = getLegendsSeasonBoost(u, legendsSeason);
            return { u, score: u.basePower * 10 + b.aiScoreBonus };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 18)
          .map((x) => x.u);
        setLegendsMeta(sortedLg);
      }
      if (dk?.units?.length) {
        const sortedDk = [...dk.units]
          .map((u) => {
            const b = getDokkanSeasonBonus(u, dokkanSeason);
            return { u, score: u.basePower * 10 + b };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 18)
          .map((x) => x.u);
        setDokkanMeta(sortedDk);
      }
      setMetaLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [metaLoaded, legendsSeason, dokkanSeason]);

  const activeBoard = useMemo(
    () => tops.boards.find((b) => b.def.id === selectedBoardId) ?? tops.boards[0],
    [tops.boards, selectedBoardId],
  );

  const filteredBoardEntries = useMemo(() => {
    const entries = activeBoard?.entries ?? [];
    const q = search.trim();
    if (!q) return entries;
    return entries.filter((e) => scoreGameSearch(q, e.title, entrySubtitleText(e)) >= 0);
  }, [activeBoard, search]);

  const filteredConsensus = useMemo(() => {
    const q = search.trim();
    if (!q) return consensus.topFavorites;
    return consensus.topFavorites.filter((c) => scoreGameSearch(q, c.label) >= 0);
  }, [consensus.topFavorites, search]);

  const filteredLegends = useMemo(() => {
    const q = search.trim();
    if (!q) return legendsMeta.slice(0, 12);
    return legendsMeta
      .filter((u) => scoreGameSearch(q, u.name, `${u.episode} ${u.tags.join(" ")}`) >= 0)
      .slice(0, 12);
  }, [legendsMeta, search]);

  const filteredDokkan = useMemo(() => {
    const q = search.trim();
    if (!q) return dokkanMeta.slice(0, 12);
    return dokkanMeta
      .filter((u) => scoreGameSearch(q, u.name, `${u.saga ?? ""} ${u.categories.join(" ")}`) >= 0)
      .slice(0, 12);
  }, [dokkanMeta, search]);

  const totalRatedWorks = useMemo(
    () => tops.boards.reduce((sum, b) => sum + (b.def.id === "global" ? 0 : b.ratedCount), 0),
    [tops.boards],
  );

  return (
    <div className="space-y-6 pb-8">
      {/* HERO DRAGON BALL */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-400/35 bg-gradient-to-br from-[#14101d] via-[#0c0f18] to-[#1a1109] p-4 sm:p-6 shadow-[0_24px_70px_rgba(0,0,0,0.5)]">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-500/15 blur-3xl"
        />
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-200">
                Palais des Classements
              </span>
              <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-200">
                Saison PvP #{legendsSeason.seasonNumber} · Auto
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              Classements Dragon Ball
            </h1>
            <p className="max-w-2xl text-xs sm:text-sm text-zinc-300 leading-relaxed">
              Top 10 des épisodes, films et jeux vidéo notés par les fans, Méta auto-actualisée DB
              Legends &amp; Dokkan Battle, Consensus des Tier Lists de personnages et matières de
              l&apos;Examen Dragon Ball.
            </p>
          </div>

          {/* Search input */}
          <div className="w-full lg:w-72">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer un épisode, film, perso, jeu..."
              className="min-h-10 w-full rounded-xl border border-white/15 bg-black/55 px-3.5 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Compact KPI Strip */}
        <div className="relative z-10 mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-2xl border border-white/10 bg-black/40 px-3 py-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">Votes Œuvres</div>
            <div className="text-base sm:text-xl font-black text-amber-300 tabular-nums">
              {tops.globalVotes.toLocaleString("fr-FR")}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/40 px-3 py-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">Œuvres notées</div>
            <div className="text-base sm:text-xl font-black text-white tabular-nums">
              {totalRatedWorks.toLocaleString("fr-FR")}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/40 px-3 py-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">
              Tier Lists agrégées
            </div>
            <div className="text-base sm:text-xl font-black text-emerald-300 tabular-nums">
              {consensus.totalLists.toLocaleString("fr-FR")}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/40 px-3 py-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">
              Saison PvP Active
            </div>
            <div className="text-base sm:text-xl font-black text-sky-300 tabular-nums">
              #{legendsSeason.seasonNumber}{" "}
              <span className="text-[11px] font-semibold text-zinc-400">
                ({legendsSeason.daysRemaining}j)
              </span>
            </div>
          </div>
        </div>

        {/* 4 Main Hub Tabs */}
        <div className="relative z-10 mt-4 flex overflow-x-auto no-scrollbar gap-1.5 sm:gap-2 pb-0.5">
          {(
            [
              { id: "works", label: "Œuvres & TV (Top 10)" },
              { id: "meta", label: "Méta Legends & Dokkan" },
              { id: "characters", label: "Consensus Personnages" },
              { id: "exam", label: "Matières Examen (1 000 Q)" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 min-h-10 rounded-xl px-3.5 sm:px-4 text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                tab === t.id
                  ? "bg-amber-400 text-zinc-950 shadow-[0_0_20px_rgba(251,191,36,0.4)]"
                  : "border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: ŒUVRES & TV (TOP 10) */}
      {tab === "works" && activeBoard && (
        <section className="space-y-5">
          {/* Category pills */}
          <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-1">
            {tops.boards.map((board) => {
              const active = board.def.id === activeBoard.def.id;
              return (
                <button
                  key={board.def.id}
                  type="button"
                  onClick={() => setSelectedBoardId(board.def.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? "border-amber-400 bg-amber-400/20 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.25)]"
                      : "border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/30 hover:text-white"
                  }`}
                >
                  <span className="font-jp text-[11px] opacity-80">{board.def.kanji}</span>
                  <span>{tb(`${board.def.id}.label`)}</span>
                  <span className="rounded-full bg-black/40 px-1.5 py-0.5 text-[10px] font-mono text-zinc-400">
                    {board.entries.length}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white">
                {tb(`${activeBoard.def.id}.title`)}
              </h2>
              <p className="text-xs text-zinc-400">
                {activeBoard.totalVotes.toLocaleString("fr-FR")} votes répartis sur{" "}
                {activeBoard.ratedCount} fiches notées
              </p>
            </div>
            <Link
              href={safeBoardHref(activeBoard)}
              className="inline-flex min-h-9 items-center rounded-xl border border-amber-400/45 bg-amber-500/15 px-3.5 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25 transition-colors"
            >
              Explorer &amp; Noter →
            </Link>
          </div>

          {filteredBoardEntries.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-zinc-950/75 p-8 text-center space-y-2">
              <p className="text-sm font-bold text-zinc-300">
                Aucune œuvre classée ne correspond encore à ce filtre.
              </p>
              <Link
                href={safeBoardHref(activeBoard)}
                className="inline-flex min-h-10 items-center rounded-xl bg-amber-400 px-4 text-xs font-black text-zinc-950"
              >
                Soyez le premier à noter →
              </Link>
            </div>
          ) : (
            <>
              {/* Podium Top 3 */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {filteredBoardEntries.slice(0, 3).map((entry, idx) => {
                  const rank = idx + 1;
                  const medal =
                    rank === 1
                      ? "border-amber-400/60 bg-gradient-to-b from-amber-500/20 to-zinc-950 shadow-[0_0_28px_rgba(251,191,36,0.2)]"
                      : rank === 2
                        ? "border-slate-300/45 bg-gradient-to-b from-slate-400/15 to-zinc-950"
                        : "border-orange-400/45 bg-gradient-to-b from-orange-500/15 to-zinc-950";
                  return (
                    <Link
                      key={entry.id}
                      href={entry.href}
                      className={`group relative overflow-hidden rounded-2xl border p-4 flex flex-col justify-between min-h-[175px] transition-all hover:-translate-y-0.5 ${medal}`}
                    >
                      {entry.image && (
                        <div
                          aria-hidden
                          className="pointer-events-none absolute inset-0 overflow-hidden"
                        >
                          <img
                            src={assetUrl(entry.image)}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-cover opacity-28 group-hover:opacity-45 transition-opacity duration-300 scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/75 to-zinc-950/25" />
                        </div>
                      )}
                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-black/70 border border-white/20 px-2.5 py-0.5 text-xs font-black text-amber-300">
                          #{entry.rank}
                        </span>
                        <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-zinc-950 tabular-nums">
                          ★ {entry.average.toFixed(2)}
                        </span>
                      </div>
                      <div className="relative z-10 mt-auto pt-8 space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200/90">
                          {entrySubtitleText(entry)}
                        </div>
                        <h3 className="line-clamp-2 text-sm sm:text-base font-extrabold text-white group-hover:text-amber-300 transition-colors">
                          {entry.title || entrySubtitleText(entry)}
                        </h3>
                        <div className="text-[11px] text-zinc-400">
                          {entry.count} vote{entry.count > 1 ? "s" : ""}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* Ranks #4 -> #10 */}
              {filteredBoardEntries.length > 3 && (
                <div className="divide-y divide-white/8 overflow-hidden rounded-2xl border border-white/12 bg-zinc-950/80">
                  {filteredBoardEntries.slice(3).map((entry) => (
                    <Link
                      key={entry.id}
                      href={entry.href}
                      className="flex items-center gap-3 p-3 hover:bg-white/[0.04] transition-colors"
                    >
                      <span className="w-8 shrink-0 text-center font-mono text-sm font-black text-zinc-400">
                        #{entry.rank}
                      </span>
                      {entry.image && (
                        <img
                          src={assetUrl(entry.image)}
                          alt=""
                          loading="lazy"
                          className="h-11 w-16 shrink-0 rounded-lg border border-white/12 object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-white">
                          {entry.title || entrySubtitleText(entry)}
                        </div>
                        <div className="truncate text-[11px] text-zinc-400">
                          {entrySubtitleText(entry)} · {entry.count} vote
                          {entry.count > 1 ? "s" : ""}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-black text-amber-200">
                        ★ {entry.average.toFixed(2)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 2: MÉTA AUTO-ACTUALISÉE (DB LEGENDS & DOKKAN BATTLE) */}
      {tab === "meta" && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* DB Legends PvP Season Meta */}
          <div className="rounded-2xl border border-amber-400/30 bg-zinc-950/85 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                  Saison PvP #{legendsSeason.seasonNumber} · Fin dans {legendsSeason.daysRemaining}j
                </span>
                <h2 className="text-lg font-extrabold text-white">Top Méta DB Legends</h2>
                <p className="text-xs text-zinc-400">{legendsSeason.title}</p>
              </div>
              <Link
                href="/legends"
                className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-zinc-950 hover:bg-amber-300"
              >
                Ouvrir QG Legends →
              </Link>
            </div>

            {filteredLegends.length === 0 ? (
              <p className="text-xs text-zinc-400 animate-pulse">
                Calcul automatique du Top Méta PvP en cours…
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {filteredLegends.map((u, idx) => {
                  const boost = getLegendsSeasonBoost(u, legendsSeason);
                  return (
                    <Link
                      key={u.id}
                      href="/legends"
                      className="group relative overflow-hidden rounded-xl border border-white/12 bg-black/60 p-2 flex flex-col justify-between aspect-square hover:border-amber-400 transition-colors"
                    >
                      {u.imageUrl && (
                        <img
                          src={u.imageUrl}
                          alt={u.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 h-full w-full object-cover opacity-70 group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/20" />
                      <div className="relative z-10 flex items-start justify-between gap-1">
                        <span className="rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-300">
                          #{idx + 1}
                        </span>
                        <div className="flex items-center gap-0.5">
                          <img
                            src={DBL_RARITY_ICON[u.rarity]}
                            alt={u.rarity}
                            referrerPolicy="no-referrer"
                            className="h-3.5 w-auto object-contain"
                          />
                          <img
                            src={DBL_ELEMENT_ICON[u.element]}
                            alt={u.element}
                            referrerPolicy="no-referrer"
                            className="h-4 w-4 object-contain"
                          />
                        </div>
                      </div>
                      <div className="relative z-10 mt-auto space-y-0.5">
                        {boost.tier !== "Standard" && (
                          <span className="inline-block rounded bg-amber-400 px-1 py-0 text-[8px] font-black text-zinc-950">
                            {boost.tier}
                          </span>
                        )}
                        <div className="truncate text-[11px] font-extrabold text-white drop-shadow">
                          {u.name}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dokkan Battle Celebration Meta */}
          <div className="rounded-2xl border border-red-400/30 bg-zinc-950/85 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-red-300">
                  Méta Célébration Active · Auto
                </span>
                <h2 className="text-lg font-extrabold text-white">Top Méta Dokkan Battle</h2>
                <p className="text-xs text-zinc-400">{dokkanSeason.title}</p>
              </div>
              <Link
                href="/dokkan"
                className="rounded-xl bg-red-500 px-3 py-1.5 text-xs font-black text-white hover:bg-red-400"
              >
                Ouvrir QG Dokkan →
              </Link>
            </div>

            {filteredDokkan.length === 0 ? (
              <p className="text-xs text-zinc-400 animate-pulse">
                Calcul automatique du Top Méta Dokkan en cours…
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {filteredDokkan.map((u, idx) => (
                  <Link
                    key={u.id}
                    href="/dokkan"
                    className="group relative overflow-hidden rounded-xl border border-white/12 bg-black/60 p-2 flex flex-col justify-between aspect-square hover:border-red-400 transition-colors"
                  >
                    {u.imageUrl && (
                      <img
                        src={u.imageUrl}
                        alt={u.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          if (u.fallbackImageUrl && e.currentTarget.src !== u.fallbackImageUrl) {
                            e.currentTarget.src = u.fallbackImageUrl;
                          }
                        }}
                        className="absolute inset-0 h-full w-full object-cover opacity-75 group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/20" />
                    <div className="relative z-10 flex items-start justify-between gap-1">
                      <span className="rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-300">
                        #{idx + 1}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <img
                          src={DOKKAN_RARITY_ICON[u.rarity]}
                          alt={u.rarity}
                          referrerPolicy="no-referrer"
                          className="h-3.5 w-auto object-contain"
                        />
                        <img
                          src={getDokkanTypeIcon(u.type, u.alignment)}
                          alt={u.type}
                          referrerPolicy="no-referrer"
                          className="h-4 w-4 object-contain"
                        />
                      </div>
                    </div>
                    <div className="relative z-10 mt-auto space-y-0.5">
                      {u.sezaAvailable ? (
                        <span className="inline-block rounded bg-fuchsia-500 px-1 py-0 text-[8px] font-black text-white">
                          SEZA
                        </span>
                      ) : u.ezaAvailable ? (
                        <span className="inline-block rounded bg-amber-400 px-1 py-0 text-[8px] font-black text-zinc-950">
                          EZA
                        </span>
                      ) : null}
                      <div className="truncate text-[11px] font-extrabold text-white drop-shadow">
                        {u.name}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 3: CONSENSUS PERSONNAGES (TIER LISTS) */}
      {tab === "characters" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white">
                Consensus DBFR — Personnages les mieux classés
              </h2>
              <p className="text-xs text-zinc-400">
                Agrégé automatiquement depuis {consensus.totalLists} tier lists publiées (
                {consensus.totalVotes.toLocaleString("fr-FR")} placements de personnages).
              </p>
            </div>
            <Link
              href="/tierlists"
              className="inline-flex min-h-9 items-center rounded-xl bg-amber-400 px-3.5 text-xs font-black text-zinc-950 hover:bg-amber-300"
            >
              Créer ma Tier List →
            </Link>
          </div>

          {filteredConsensus.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-8 text-center space-y-2">
              <p className="text-sm text-zinc-300">
                Aucune tier list publiée ne correspond à cette recherche pour le moment.
              </p>
              <Link
                href="/tierlists"
                className="inline-flex min-h-10 items-center rounded-xl bg-amber-400 px-4 text-xs font-black text-zinc-950"
              >
                Ouvrir les Tier Lists →
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
              {filteredConsensus.slice(0, 20).map((entry, idx) => (
                <div
                  key={entry.id}
                  className="group relative overflow-hidden rounded-2xl border border-white/12 bg-zinc-950/90 p-3 flex flex-col justify-between min-h-[156px] hover:border-amber-400/60 transition-colors"
                >
                  {entry.image && (
                    <div aria-hidden className="pointer-events-none absolute inset-0">
                      <img
                        src={assetUrl(entry.image)}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover opacity-35 group-hover:opacity-50 transition-opacity"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/70 to-zinc-950/20" />
                    </div>
                  )}
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="rounded-full bg-black/75 border border-amber-400/40 px-2 py-0.5 font-mono text-[10px] font-black text-amber-300">
                      #{idx + 1}
                    </span>
                    <span className="rounded-full bg-rose-500/85 px-2 py-0.5 text-[10px] font-black text-white">
                      {Math.round(entry.sPercent)}% S
                    </span>
                  </div>
                  <div className="relative z-10 mt-auto pt-8 space-y-0.5">
                    <div className="truncate text-sm font-extrabold text-white">{entry.label}</div>
                    <div className="text-[10px] text-zinc-400">
                      {entry.votes} classement{entry.votes > 1 ? "s" : ""} · Score{" "}
                      {(entry.score * 10).toFixed(1)}/10
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: MATIÈRES DE L'EXAMEN DRAGON BALL */}
      {tab === "exam" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white">
                Les 10 Matières de l&apos;Examen Dragon Ball
              </h2>
              <p className="text-xs text-zinc-400">
                1 000 questions sourcées (manga, databooks, interviews) classées par thématique et
                niveau de difficulté.
              </p>
            </div>
            <Link
              href="/quiz"
              className="inline-flex min-h-9 items-center rounded-xl bg-amber-400 px-3.5 text-xs font-black text-zinc-950 hover:bg-amber-300"
            >
              Passer l&apos;Examen /10 →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {EXAM_SUBJECTS.map((subj) => (
              <Link
                key={subj.id}
                href={`/quiz?subject=${subj.id}`}
                className={`group rounded-2xl border bg-gradient-to-br p-4 space-y-2 transition-all hover:-translate-y-0.5 ${subj.accent}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-black/50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
                    {subj.difficulty}
                  </span>
                  <span className="font-mono text-xs font-extrabold text-white/90">
                    {subj.questions} Q
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-white group-hover:text-amber-300 transition-colors">
                  {subj.title}
                </h3>
                <p className="text-xs text-zinc-300/90 leading-relaxed">{subj.blurb}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* DISCREET REDIRECT TO COMMUNITY HUB FOR MEMBER LEADERBOARDS */}
      <section className="rounded-2xl border border-white/12 bg-zinc-950/75 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-extrabold text-white">
            Tu cherches les classements des membres &amp; du Discord ?
          </h3>
          <p className="text-xs text-zinc-400">
            Le Panthéon des Guerriers (XP), le Top Zeni, la Guerre des Races et les cartes de
            membres sont rassemblés dans le Hub Communauté.
          </p>
        </div>
        <Link
          href="/community"
          className="shrink-0 inline-flex min-h-10 items-center justify-center rounded-xl border border-amber-400/45 bg-amber-500/15 px-4 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25 transition-colors"
        >
          Ouvrir le Hub Communauté →
        </Link>
      </section>
    </div>
  );
}
