// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { DragonBall } from "@aphrody/shenron-ui/toriyama";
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
    levelPct: 45,
    accent: "from-amber-500/20 to-orange-500/5 border-amber-400/40",
    pill: "bg-amber-400/20 text-amber-200 border-amber-400/40",
    bar: "bg-amber-400",
    blurb: "Quête des Dragon Balls, Red Ribbon, Tenkaichi Budokai et Piccolo Daimaō.",
  },
  {
    id: "dbz",
    title: "Dragon Ball Z",
    questions: 100,
    difficulty: "Modéré",
    levelPct: 55,
    accent: "from-orange-500/20 to-red-500/5 border-orange-400/40",
    pill: "bg-orange-400/20 text-orange-200 border-orange-400/40",
    bar: "bg-orange-400",
    blurb: "Saiyans, Namek, Cyborgs, Cell Games et Saga Majin Boo.",
  },
  {
    id: "dbs",
    title: "Dragon Ball Super",
    questions: 100,
    difficulty: "Difficile",
    levelPct: 72,
    accent: "from-cyan-500/20 to-sky-500/5 border-cyan-400/40",
    pill: "bg-cyan-400/20 text-cyan-200 border-cyan-400/40",
    bar: "bg-cyan-400",
    blurb: "Dieux de la Destruction, Univers 6, Goku Black, Tournoi du Pouvoir, Moro & Granola.",
  },
  {
    id: "daima",
    title: "Dragon Ball Daima",
    questions: 100,
    difficulty: "Difficile",
    levelPct: 70,
    accent: "from-emerald-500/20 to-teal-500/5 border-emerald-400/40",
    pill: "bg-emerald-400/20 text-emerald-200 border-emerald-400/40",
    bar: "bg-emerald-400",
    blurb: "Royaume des Démons (Dai-Makaï), Tamagami, Neva, Glinds et Gomah.",
  },
  {
    id: "dbgt",
    title: "Dragon Ball GT",
    questions: 100,
    difficulty: "Difficile",
    levelPct: 74,
    accent: "from-pink-500/20 to-rose-500/5 border-pink-400/40",
    pill: "bg-pink-400/20 text-pink-200 border-pink-400/40",
    bar: "bg-pink-400",
    blurb: "Dragon Balls aux étoiles noires, Baby, Super C-17 et Dragons Maléfiques.",
  },
  {
    id: "drslump",
    title: "Dr. Slump & Crossovers",
    questions: 100,
    difficulty: "Expert",
    levelPct: 86,
    accent: "from-fuchsia-500/20 to-purple-500/5 border-fuchsia-400/40",
    pill: "bg-fuchsia-400/20 text-fuchsia-200 border-fuchsia-400/40",
    bar: "bg-fuchsia-400",
    blurb: "Village Pingouin, Arale, Senbei Norimaki et apparitions chez Toriyama.",
  },
  {
    id: "games",
    title: "Jeux Vidéo & SDBH",
    questions: 100,
    difficulty: "Difficile",
    levelPct: 76,
    accent: "from-violet-500/20 to-indigo-500/5 border-violet-400/40",
    pill: "bg-violet-400/20 text-violet-200 border-violet-400/40",
    bar: "bg-violet-400",
    blurb: "Budokai Tenkaichi, FighterZ, Xenoverse, Kakarot, Legends & Dokkan.",
  },
  {
    id: "interviews",
    title: "Interviews d'Akira Toriyama",
    questions: 100,
    difficulty: "Maître Kaiō",
    levelPct: 92,
    accent: "from-yellow-500/20 to-amber-500/5 border-yellow-400/40",
    pill: "bg-yellow-400/20 text-yellow-200 border-yellow-400/40",
    bar: "bg-yellow-400",
    blurb: "Déclarations directes, coulisses d'édition, Saikyō Jump et Q&A officiels.",
  },
  {
    id: "databooks",
    title: "Databooks Officiels",
    questions: 100,
    difficulty: "Maître Kaiō",
    levelPct: 94,
    accent: "from-red-500/20 to-amber-500/5 border-red-400/40",
    pill: "bg-red-400/20 text-red-200 border-red-400/40",
    bar: "bg-red-400",
    blurb: "Daizenshuu 1–7, Chōzenshū 1–4, Super Exciting Guide et Landmark/Forever.",
  },
  {
    id: "mix",
    title: "Examen Global (1 000 questions)",
    questions: 1000,
    difficulty: "Ultime",
    levelPct: 100,
    accent: "from-amber-400/25 to-rose-500/10 border-amber-300/60",
    pill: "bg-amber-400 text-zinc-950 border-amber-300",
    bar: "bg-gradient-to-r from-amber-400 to-rose-500",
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

const PODIUM_STYLES = {
  1: {
    ring: "border-amber-400/80 shadow-[0_0_40px_rgba(251,191,36,0.28)]",
    badge: "bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 text-zinc-950",
    label: "1er · OR",
    bar: "bg-gradient-to-r from-amber-300 to-orange-400",
    cardBg: "from-[#22190a] via-[#121016] to-[#0d0f16]",
  },
  2: {
    ring: "border-slate-300/60 shadow-[0_0_24px_rgba(203,213,225,0.16)]",
    badge: "bg-gradient-to-r from-slate-200 to-slate-400 text-zinc-950",
    label: "2e · ARGENT",
    bar: "bg-gradient-to-r from-slate-200 to-slate-400",
    cardBg: "from-[#181b24] via-[#11131b] to-[#0c0e14]",
  },
  3: {
    ring: "border-orange-500/60 shadow-[0_0_24px_rgba(249,115,22,0.18)]",
    badge: "bg-gradient-to-r from-orange-400 to-amber-600 text-zinc-950",
    label: "3e · BRONZE",
    bar: "bg-gradient-to-r from-orange-400 to-amber-600",
    cardBg: "from-[#21140d] via-[#131118] to-[#0c0e14]",
  },
} as const;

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

  // Olympic podium visual order on desktop: #2 left, #1 center (elevated), #3 right
  const podiumTop3 = filteredBoardEntries.slice(0, 3);

  return (
    <div className="space-y-6 pb-10">
      {/* HERO CINÉMATIQUE DRAGON BALL */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-br from-[#191124] via-[#0d1019] to-[#1e1207] p-5 sm:p-7 shadow-[0_28px_80px_rgba(0,0,0,0.6)]">
        {/* Ambient Ki Glows */}
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-500/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-20 -bottom-24 h-64 w-64 rounded-full bg-orange-600/15 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/55 bg-amber-500/20 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-amber-200">
                <DragonBall stars={4} size={14} />
                Palais des Classements
              </span>
              <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-[10px] font-bold text-sky-200">
                Saison PvP #{legendsSeason.seasonNumber} · Auto
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-white">
              Classements Dragon Ball
            </h1>
            <p className="max-w-2xl text-xs sm:text-sm text-zinc-300 leading-relaxed">
              Podiums des meilleurs épisodes, films et jeux vidéo votés sur DBFR, Méta auto-actualisée
              DB Legends &amp; Dokkan Battle, Consensus des Tier Lists de personnages et Matières de
              l&apos;Examen.
            </p>
          </div>

          <div className="w-full lg:w-80">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un épisode, film, jeu, personnage..."
              className="min-h-11 w-full rounded-2xl border border-white/15 bg-black/60 px-4 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
            />
          </div>
        </div>

        {/* Scouter KPI Strip */}
        <div className="relative z-10 mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-2xl border border-amber-400/20 bg-black/45 px-3.5 py-2.5 backdrop-blur-sm">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Votes Œuvres
            </div>
            <div className="text-lg sm:text-2xl font-black text-amber-300 tabular-nums">
              {tops.globalVotes.toLocaleString("fr-FR")}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/45 px-3.5 py-2.5 backdrop-blur-sm">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Fiches classées
            </div>
            <div className="text-lg sm:text-2xl font-black text-white tabular-nums">
              {totalRatedWorks.toLocaleString("fr-FR")}
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-400/20 bg-black/45 px-3.5 py-2.5 backdrop-blur-sm">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Tier Lists agrégées
            </div>
            <div className="text-lg sm:text-2xl font-black text-emerald-300 tabular-nums">
              {consensus.totalLists.toLocaleString("fr-FR")}
            </div>
          </div>
          <div className="rounded-2xl border border-sky-400/20 bg-black/45 px-3.5 py-2.5 backdrop-blur-sm">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Saison PvP Active
            </div>
            <div className="text-lg sm:text-2xl font-black text-sky-300 tabular-nums">
              #{legendsSeason.seasonNumber}{" "}
              <span className="text-xs font-semibold text-zinc-400">
                ({legendsSeason.daysRemaining}j)
              </span>
            </div>
          </div>
        </div>

        {/* 4 Main Tabs */}
        <div className="relative z-10 mt-5 flex overflow-x-auto no-scrollbar gap-2 pb-0.5">
          {(
            [
              { id: "works", label: "Œuvres & TV (Top 10)" },
              { id: "meta", label: "Méta Legends & Dokkan" },
              { id: "characters", label: "Consensus Personnages" },
              { id: "exam", label: "Matières Examen" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 min-h-10 rounded-xl px-4 text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                tab === t.id
                  ? "bg-gradient-to-r from-amber-400 to-orange-400 text-zinc-950 shadow-[0_0_24px_rgba(251,191,36,0.45)]"
                  : "border border-white/15 bg-white/[0.05] text-zinc-200 hover:border-amber-400/40 hover:bg-white/10"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: ŒUVRES & TV — VRAI PODIUM 16:9 PLEINE CLARTÉ */}
      {tab === "works" && activeBoard && (
        <section className="space-y-6">
          {/* Board switcher */}
          <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-1">
            {tops.boards.map((board) => {
              const active = board.def.id === activeBoard.def.id;
              return (
                <button
                  key={board.def.id}
                  type="button"
                  onClick={() => setSelectedBoardId(board.def.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? "border-amber-400 bg-amber-400/20 text-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.3)]"
                      : "border-white/12 bg-zinc-950/70 text-zinc-300 hover:border-white/30 hover:text-white"
                  }`}
                >
                  <span className="font-jp text-[11px] opacity-80">{board.def.kanji}</span>
                  <span>{tb(`${board.def.id}.label`)}</span>
                  <span className="rounded-full bg-black/50 px-1.5 py-0.5 text-[10px] font-mono text-zinc-400">
                    {board.entries.length}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                {tb(`${activeBoard.def.id}.title`)}
              </h2>
              <p className="text-xs text-zinc-400">
                {activeBoard.totalVotes.toLocaleString("fr-FR")} votes · {activeBoard.ratedCount}{" "}
                fiches notées
              </p>
            </div>
            <Link
              href={safeBoardHref(activeBoard)}
              className="inline-flex min-h-10 items-center rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25 transition-colors"
            >
              Explorer &amp; Noter →
            </Link>
          </div>

          {filteredBoardEntries.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-zinc-950/75 p-10 text-center space-y-3">
              <p className="text-sm font-bold text-zinc-300">
                Aucune œuvre classée ne correspond à cette sélection.
              </p>
              <Link
                href={safeBoardHref(activeBoard)}
                className="inline-flex min-h-10 items-center rounded-xl bg-amber-400 px-5 text-xs font-black text-zinc-950"
              >
                Soyez le premier à noter →
              </Link>
            </div>
          ) : (
            <>
              {/* PODIUM TOP 3 — IMAGES 16:9 PLEINE LUMINOSITÉ AU-DESSUS DU CARTOUCHE */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:items-end">
                {podiumTop3.map((entry, idx) => {
                  const pos = (idx + 1) as 1 | 2 | 3;
                  const st = PODIUM_STYLES[pos];
                  // On desktop: #2 left (order-1), #1 center & taller (order-2), #3 right (order-3)
                  const orderClass =
                    pos === 1
                      ? "md:order-2 md:-translate-y-2"
                      : pos === 2
                        ? "md:order-1"
                        : "md:order-3";
                  const pct = Math.min(100, Math.round((entry.average / 5) * 100));

                  return (
                    <Link
                      key={entry.id}
                      href={entry.href}
                      className={`group overflow-hidden rounded-2xl border bg-gradient-to-b transition-all duration-200 hover:-translate-y-1.5 ${st.cardBg} ${st.ring} ${orderClass}`}
                    >
                      {/* Full-clarity 16:9 visual — ZERO dark wash over the image */}
                      <div className="relative aspect-video w-full overflow-hidden bg-zinc-900">
                        {entry.image ? (
                          <img
                            src={assetUrl(entry.image)}
                            alt={entry.title || entrySubtitleText(entry)}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-900 to-zinc-950 text-xs font-bold text-zinc-500">
                            {entrySubtitleText(entry)}
                          </div>
                        )}
                        {/* Crisp corner pills only */}
                        <span
                          className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider shadow-lg ${st.badge}`}
                        >
                          {st.label}
                        </span>
                        <span className="absolute right-2.5 top-2.5 rounded-full border border-amber-300/60 bg-black/80 px-2.5 py-0.5 font-mono text-xs font-black text-amber-300 backdrop-blur-sm shadow-lg">
                          ★ {entry.average.toFixed(2)}
                        </span>
                      </div>

                      {/* Clean readable footer below the image */}
                      <div className="p-3.5 sm:p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
                          <span className="truncate">{entrySubtitleText(entry)}</span>
                          <span className="shrink-0 text-zinc-400 font-mono">
                            {entry.count} vote{entry.count > 1 ? "s" : ""}
                          </span>
                        </div>
                        <h3
                          className={`line-clamp-2 font-extrabold text-white group-hover:text-amber-300 transition-colors leading-snug ${
                            pos === 1 ? "text-base sm:text-lg" : "text-sm sm:text-base"
                          }`}
                        >
                          {entry.title || entrySubtitleText(entry)}
                        </h3>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full rounded-full ${st.bar}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* RANKS #4 -> #10 — VIGNETTES 16:9 NETTES + BARRE DE NOTE */}
              {filteredBoardEntries.length > 3 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {filteredBoardEntries.slice(3).map((entry) => {
                    const pct = Math.min(100, Math.round((entry.average / 5) * 100));
                    return (
                      <Link
                        key={entry.id}
                        href={entry.href}
                        className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-zinc-950/85 p-2.5 hover:border-amber-400/50 hover:bg-zinc-900/90 transition-all"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-black/60 font-mono text-sm font-black text-amber-300">
                          #{entry.rank}
                        </span>
                        {entry.image && (
                          <div className="h-14 w-24 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-zinc-900">
                            <img
                              src={assetUrl(entry.image)}
                              alt=""
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="truncate text-sm font-extrabold text-white group-hover:text-amber-300 transition-colors">
                            {entry.title || entrySubtitleText(entry)}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-zinc-400">
                            <span className="truncate">{entrySubtitleText(entry)}</span>
                            <span>·</span>
                            <span className="shrink-0">
                              {entry.count} vote{entry.count > 1 ? "s" : ""}
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-amber-400/80"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <span className="shrink-0 rounded-xl border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-black text-amber-200">
                          ★ {entry.average.toFixed(2)}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 2: MÉTA AUTO-ACTUALISÉE (DB LEGENDS & DOKKAN BATTLE) */}
      {tab === "meta" && (
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* DB Legends */}
          <div className="rounded-3xl border border-amber-400/35 bg-zinc-950/90 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                  Saison PvP #{legendsSeason.seasonNumber} · Fin dans {legendsSeason.daysRemaining}j
                </span>
                <h2 className="text-lg sm:text-xl font-black text-white">Top 12 Méta DB Legends</h2>
                <p className="text-xs text-zinc-400">{legendsSeason.title}</p>
              </div>
              <Link
                href="/legends"
                className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-zinc-950 hover:bg-amber-300"
              >
                Ouvrir QG Legends →
              </Link>
            </div>

            {filteredLegends.length === 0 ? (
              <p className="text-xs text-zinc-400 animate-pulse">
                Calcul automatique du Top Méta PvP en cours…
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {filteredLegends.map((u, idx) => {
                  const boost = getLegendsSeasonBoost(u, legendsSeason);
                  const isTop3 = idx < 3;
                  return (
                    <Link
                      key={u.id}
                      href="/legends"
                      className={`group overflow-hidden rounded-2xl border bg-zinc-900/90 transition-all hover:-translate-y-0.5 ${
                        isTop3
                          ? "border-amber-400/75 shadow-[0_0_16px_rgba(251,191,36,0.2)]"
                          : "border-white/12 hover:border-amber-400/50"
                      }`}
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-black">
                        {u.imageUrl && (
                          <img
                            src={u.imageUrl}
                            alt={u.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                          />
                        )}
                        <span
                          className={`absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-black shadow ${
                            idx === 0
                              ? "bg-amber-400 text-zinc-950"
                              : "bg-black/80 text-amber-300"
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <img
                          src={DBL_ELEMENT_ICON[u.element]}
                          alt={u.element}
                          referrerPolicy="no-referrer"
                          className="absolute right-1.5 top-1.5 h-5 w-5 object-contain drop-shadow"
                        />
                        <img
                          src={DBL_RARITY_ICON[u.rarity]}
                          alt={u.rarity}
                          referrerPolicy="no-referrer"
                          className="absolute left-1.5 bottom-1.5 h-3.5 w-auto object-contain drop-shadow"
                        />
                      </div>
                      <div className="p-2 space-y-0.5">
                        <div className="truncate text-[11px] font-extrabold text-white group-hover:text-amber-300">
                          {u.name}
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[9px]">
                          <span className="truncate text-zinc-400">{u.episode}</span>
                          {boost.tier !== "Standard" && (
                            <span className="shrink-0 rounded bg-amber-400/20 px-1 font-black text-amber-300">
                              {boost.tier}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dokkan Battle */}
          <div className="rounded-3xl border border-red-400/35 bg-zinc-950/90 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-red-300">
                  Méta Célébration Active · Auto
                </span>
                <h2 className="text-lg sm:text-xl font-black text-white">Top 12 Méta Dokkan Battle</h2>
                <p className="text-xs text-zinc-400">{dokkanSeason.title}</p>
              </div>
              <Link
                href="/dokkan"
                className="rounded-xl bg-red-500 px-3.5 py-2 text-xs font-black text-white hover:bg-red-400"
              >
                Ouvrir QG Dokkan →
              </Link>
            </div>

            {filteredDokkan.length === 0 ? (
              <p className="text-xs text-zinc-400 animate-pulse">
                Calcul automatique du Top Méta Dokkan en cours…
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {filteredDokkan.map((u, idx) => {
                  const isTop3 = idx < 3;
                  return (
                    <Link
                      key={u.id}
                      href="/dokkan"
                      className={`group overflow-hidden rounded-2xl border bg-zinc-900/90 transition-all hover:-translate-y-0.5 ${
                        isTop3
                          ? "border-red-400/75 shadow-[0_0_16px_rgba(239,68,68,0.22)]"
                          : "border-white/12 hover:border-red-400/50"
                      }`}
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-black">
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
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        )}
                        <span
                          className={`absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-black shadow ${
                            idx === 0 ? "bg-amber-400 text-zinc-950" : "bg-black/80 text-amber-300"
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <img
                          src={getDokkanTypeIcon(u.type, u.alignment)}
                          alt={u.type}
                          referrerPolicy="no-referrer"
                          className="absolute right-1.5 top-1.5 h-5 w-5 object-contain drop-shadow"
                        />
                        <img
                          src={DOKKAN_RARITY_ICON[u.rarity]}
                          alt={u.rarity}
                          referrerPolicy="no-referrer"
                          className="absolute left-1.5 bottom-1.5 h-3.5 w-auto object-contain drop-shadow"
                        />
                      </div>
                      <div className="p-2 space-y-0.5">
                        <div className="truncate text-[11px] font-extrabold text-white group-hover:text-red-300">
                          {u.name}
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[9px]">
                          <span className="truncate text-zinc-400">{u.saga ?? u.rarity}</span>
                          {u.sezaAvailable ? (
                            <span className="shrink-0 rounded bg-fuchsia-500 px-1 font-black text-white">
                              SEZA
                            </span>
                          ) : u.ezaAvailable ? (
                            <span className="shrink-0 rounded bg-amber-400 px-1 font-black text-zinc-950">
                              EZA
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 3: CONSENSUS PERSONNAGES — PORTRAITS NETS & LUMINEUX */}
      {tab === "characters" && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                Consensus DBFR — Personnages les mieux classés
              </h2>
              <p className="text-xs text-zinc-400">
                Agrégé automatiquement depuis {consensus.totalLists} tier lists publiées (
                {consensus.totalVotes.toLocaleString("fr-FR")} placements).
              </p>
            </div>
            <Link
              href="/tierlists"
              className="inline-flex min-h-10 items-center rounded-xl bg-amber-400 px-4 text-xs font-black text-zinc-950 hover:bg-amber-300"
            >
              Créer ma Tier List →
            </Link>
          </div>

          {filteredConsensus.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-zinc-950/80 p-10 text-center space-y-3">
              <p className="text-sm text-zinc-300">
                Aucune tier list publiée ne correspond à cette recherche pour le moment.
              </p>
              <Link
                href="/tierlists"
                className="inline-flex min-h-10 items-center rounded-xl bg-amber-400 px-5 text-xs font-black text-zinc-950"
              >
                Ouvrir les Tier Lists →
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {filteredConsensus.slice(0, 20).map((entry, idx) => {
                const isTop3 = idx < 3;
                return (
                  <div
                    key={entry.id}
                    className={`group overflow-hidden rounded-2xl border bg-zinc-950/90 transition-all hover:-translate-y-0.5 ${
                      idx === 0
                        ? "border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.22)]"
                        : isTop3
                          ? "border-orange-400/50"
                          : "border-white/12 hover:border-amber-400/50"
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-900">
                      {entry.image ? (
                        <img
                          src={assetUrl(entry.image)}
                          alt={entry.label}
                          loading="lazy"
                          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs font-bold text-zinc-500">
                          {entry.label}
                        </div>
                      )}
                      <span
                        className={`absolute left-2 top-2 rounded-full px-2 py-0.5 font-mono text-[10px] font-black shadow ${
                          idx === 0
                            ? "bg-amber-400 text-zinc-950"
                            : "bg-black/80 text-amber-300 border border-white/15"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <span className="absolute right-2 top-2 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white shadow">
                        {Math.round(entry.sPercent)}% S
                      </span>
                    </div>
                    <div className="p-3 space-y-1.5">
                      <div className="truncate text-sm font-extrabold text-white">
                        {entry.label}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-zinc-400">
                        <span>
                          {entry.votes} classement{entry.votes > 1 ? "s" : ""}
                        </span>
                        <span className="font-mono font-bold text-amber-300">
                          {(entry.score * 10).toFixed(1)}/10
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
                          style={{ width: `${Math.min(100, Math.round(entry.score * 100))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: MATIÈRES DE L'EXAMEN DRAGON BALL */}
      {tab === "exam" && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                Les 10 Matières de l&apos;Examen Dragon Ball
              </h2>
              <p className="text-xs text-zinc-400">
                1 000 questions sourcées (manga, databooks, interviews) classées par thématique et
                niveau de difficulté.
              </p>
            </div>
            <Link
              href="/quiz"
              className="inline-flex min-h-10 items-center rounded-xl bg-amber-400 px-4 text-xs font-black text-zinc-950 hover:bg-amber-300"
            >
              Passer l&apos;Examen /10 →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {EXAM_SUBJECTS.map((subj) => (
              <Link
                key={subj.id}
                href={`/quiz?subject=${subj.id}`}
                className={`group rounded-2xl border bg-gradient-to-br p-4 space-y-3 transition-all hover:-translate-y-0.5 ${subj.accent}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${subj.pill}`}
                  >
                    {subj.difficulty}
                  </span>
                  <span className="font-mono text-xs font-extrabold text-white">
                    {subj.questions} Q
                  </span>
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-white group-hover:text-amber-300 transition-colors">
                    {subj.title}
                  </h3>
                  <p className="text-xs text-zinc-300/90 leading-relaxed">{subj.blurb}</p>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                  <div
                    className={`h-full rounded-full ${subj.bar}`}
                    style={{ width: `${subj.levelPct}%` }}
                  />
                </div>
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
