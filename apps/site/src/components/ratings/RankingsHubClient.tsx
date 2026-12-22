// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import { useFormatter, useTranslations } from "next-intl";
import { DragonBall } from "@aphrody/shenron-ui/toriyama";
import {
  COMMUNITY_TOP_LIMIT,
  type CommunityBoardFullPayload,
  type CommunityTopBoard,
  type CommunityTopEntry,
  type CommunityTopsPayload,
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

export interface RankedCharacterRow {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  image: string | null;
  race: string;
  affiliation: string | null;
  score: number;
  votes: number;
  sPercent: number;
}

export interface RankedTechniqueRow {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  type: string;
  image: string | null;
  description: string | null;
  score: number;
  votes: number;
  sPercent: number;
}

type RankingsTab = "works" | "characters" | "techniques" | "meta" | "exam";
type WorksSort = "rank" | "best" | "lowest" | "votes" | "chrono";

const WORKS_PAGE_STEP = 50;

function entryChronoOrder(entry: CommunityTopEntry): number {
  if (entry.subtitle.kind === "episode") return entry.subtitle.number ?? Number.MAX_SAFE_INTEGER;
  if (entry.subtitle.kind === "arc") return entry.subtitle.order ?? Number.MAX_SAFE_INTEGER;
  return entry.rank;
}

function entryTotalVotes(entry: CommunityTopEntry): number {
  return entry.reference ? entry.reference.votes : entry.count;
}

const TAB_THEMES: Record<
  RankingsTab,
  {
    heroBorder: string;
    heroBg: string;
    glowA: string;
    glowB: string;
    orbColor: string;
    pillActive: string;
    badge: string;
    subtitle: string;
  }
> = {
  works: {
    heroBorder: "border-amber-400/50",
    heroBg: "from-[#251506] via-[#10111a] to-[#1a0d1c]",
    glowA: "bg-amber-500/25",
    glowB: "bg-orange-600/20",
    orbColor: "#fbbf24",
    pillActive:
      "bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 text-zinc-950 shadow-[0_0_26px_rgba(251,191,36,0.5)]",
    badge: "border-amber-400/60 bg-amber-500/20 text-amber-200",
    subtitle: "Aura Goku · Top 10 des épisodes, films et jeux vidéo",
  },
  characters: {
    heroBorder: "border-yellow-400/55",
    heroBg: "from-[#271a04] via-[#140e12] to-[#23090e]",
    glowA: "bg-yellow-400/25",
    glowB: "bg-rose-500/22",
    orbColor: "#facc15",
    pillActive:
      "bg-gradient-to-r from-yellow-300 via-amber-400 to-rose-500 text-zinc-950 shadow-[0_0_26px_rgba(250,204,21,0.5)]",
    badge: "border-yellow-400/60 bg-yellow-500/20 text-yellow-200",
    subtitle: "Aura Super Saiyan · Classement & votes en direct des personnages",
  },
  techniques: {
    heroBorder: "border-cyan-400/55",
    heroBg: "from-[#061d2e] via-[#0b1120] to-[#140b2e]",
    glowA: "bg-cyan-400/28",
    glowB: "bg-indigo-500/25",
    orbColor: "#38bdf8",
    pillActive:
      "bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-500 text-zinc-950 shadow-[0_0_26px_rgba(56,189,248,0.55)]",
    badge: "border-cyan-400/60 bg-cyan-500/20 text-cyan-200",
    subtitle: "Vague Kamehameha · Classement des techniques légendaires",
  },
  meta: {
    heroBorder: "border-fuchsia-400/50",
    heroBg: "from-[#1e0b2b] via-[#100e1a] to-[#290a10]",
    glowA: "bg-fuchsia-500/25",
    glowB: "bg-red-500/22",
    orbColor: "#e879f9",
    pillActive:
      "bg-gradient-to-r from-fuchsia-400 via-purple-400 to-red-500 text-white shadow-[0_0_26px_rgba(217,70,239,0.5)]",
    badge: "border-fuchsia-400/60 bg-fuchsia-500/20 text-fuchsia-200",
    subtitle: "Ultra Instinct & Dokkan · Méta saisonnière 100 % automatique",
  },
  exam: {
    heroBorder: "border-emerald-400/50",
    heroBg: "from-[#062118] via-[#0b1316] to-[#1c1708]",
    glowA: "bg-emerald-400/25",
    glowB: "bg-amber-400/20",
    orbColor: "#34d399",
    pillActive:
      "bg-gradient-to-r from-emerald-400 via-teal-400 to-amber-400 text-zinc-950 shadow-[0_0_26px_rgba(52,211,153,0.45)]",
    badge: "border-emerald-400/60 bg-emerald-500/20 text-emerald-200",
    subtitle: "Aura Shenron · Les 10 matières de l'Examen Dragon Ball",
  },
};

const EXAM_SUBJECTS = [
  {
    id: "db",
    title: "Dragon Ball (Origine)",
    questions: 100,
    difficulty: "Modéré",
    levelPct: 45,
    accent: "from-amber-500/25 to-orange-500/5 border-amber-400/45",
    pill: "bg-amber-400/20 text-amber-200 border-amber-400/45",
    bar: "bg-amber-400",
    blurb: "Quête des Dragon Balls, Red Ribbon, Tenkaichi Budokai et Piccolo Daimaō.",
  },
  {
    id: "dbz",
    title: "Dragon Ball Z",
    questions: 100,
    difficulty: "Modéré",
    levelPct: 55,
    accent: "from-orange-500/25 to-red-500/5 border-orange-400/45",
    pill: "bg-orange-400/20 text-orange-200 border-orange-400/45",
    bar: "bg-orange-400",
    blurb: "Saiyans, Namek, Cyborgs, Cell Games et Saga Majin Boo.",
  },
  {
    id: "dbs",
    title: "Dragon Ball Super",
    questions: 100,
    difficulty: "Difficile",
    levelPct: 72,
    accent: "from-cyan-500/25 to-sky-500/5 border-cyan-400/45",
    pill: "bg-cyan-400/20 text-cyan-200 border-cyan-400/45",
    bar: "bg-cyan-400",
    blurb: "Dieux de la Destruction, Univers 6, Goku Black, Tournoi du Pouvoir, Moro & Granola.",
  },
  {
    id: "daima",
    title: "Dragon Ball Daima",
    questions: 100,
    difficulty: "Difficile",
    levelPct: 70,
    accent: "from-emerald-500/25 to-teal-500/5 border-emerald-400/45",
    pill: "bg-emerald-400/20 text-emerald-200 border-emerald-400/45",
    bar: "bg-emerald-400",
    blurb: "Royaume des Démons (Dai-Makaï), Tamagami, Neva, Glinds et Gomah.",
  },
  {
    id: "dbgt",
    title: "Dragon Ball GT",
    questions: 100,
    difficulty: "Difficile",
    levelPct: 74,
    accent: "from-pink-500/25 to-rose-500/5 border-pink-400/45",
    pill: "bg-pink-400/20 text-pink-200 border-pink-400/45",
    bar: "bg-pink-400",
    blurb: "Dragon Balls aux étoiles noires, Baby, Super C-17 et Dragons Maléfiques.",
  },
  {
    id: "drslump",
    title: "Dr. Slump & Crossovers",
    questions: 100,
    difficulty: "Expert",
    levelPct: 86,
    accent: "from-fuchsia-500/25 to-purple-500/5 border-fuchsia-400/45",
    pill: "bg-fuchsia-400/20 text-fuchsia-200 border-fuchsia-400/45",
    bar: "bg-fuchsia-400",
    blurb: "Village Pingouin, Arale, Senbei Norimaki et apparitions chez Toriyama.",
  },
  {
    id: "games",
    title: "Jeux Vidéo & SDBH",
    questions: 100,
    difficulty: "Difficile",
    levelPct: 76,
    accent: "from-violet-500/25 to-indigo-500/5 border-violet-400/45",
    pill: "bg-violet-400/20 text-violet-200 border-violet-400/45",
    bar: "bg-violet-400",
    blurb: "Budokai Tenkaichi, FighterZ, Xenoverse, Kakarot, Legends & Dokkan.",
  },
  {
    id: "interviews",
    title: "Interviews d'Akira Toriyama",
    questions: 100,
    difficulty: "Maître Kaiō",
    levelPct: 92,
    accent: "from-yellow-500/25 to-amber-500/5 border-yellow-400/45",
    pill: "bg-yellow-400/20 text-yellow-200 border-yellow-400/45",
    bar: "bg-yellow-400",
    blurb: "Déclarations directes, coulisses d'édition, Saikyō Jump et Q&A officiels.",
  },
  {
    id: "databooks",
    title: "Databooks Officiels",
    questions: 100,
    difficulty: "Maître Kaiō",
    levelPct: 94,
    accent: "from-red-500/25 to-amber-500/5 border-red-400/45",
    pill: "bg-red-400/20 text-red-200 border-red-400/45",
    bar: "bg-red-400",
    blurb: "Daizenshuu 1–7, Chōzenshū 1–4, Super Exciting Guide et Landmark/Forever.",
  },
  {
    id: "mix",
    title: "Examen Global (900 questions)",
    questions: 900,
    difficulty: "Ultime",
    levelPct: 100,
    accent: "from-amber-400/30 to-rose-500/10 border-amber-300/65",
    pill: "bg-amber-400 text-zinc-950 border-amber-300",
    bar: "bg-gradient-to-r from-amber-400 to-rose-500",
    blurb: "Épreuve complète notée sur 10 avec questions pièges et chronomètre.",
  },
] as const;

const PODIUM_STYLES = {
  1: {
    ring: "border-amber-400 shadow-[0_0_45px_rgba(251,191,36,0.34)]",
    badge:
      "db-medal-shimmer bg-gradient-to-r from-amber-300 via-yellow-100 via-amber-400 to-orange-400 text-zinc-950",
    label: "1er · OR",
    bar: "bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-500",
    cardBg: "from-[#281c06] via-[#131119] to-[#0c0e16]",
    pedestal:
      "h-12 bg-gradient-to-b from-amber-400/40 via-amber-500/20 to-amber-950/10 border-t-2 border-amber-300 text-amber-200",
  },
  2: {
    ring: "border-slate-300/75 shadow-[0_0_28px_rgba(203,213,225,0.2)]",
    badge:
      "db-medal-shimmer bg-gradient-to-r from-slate-300 via-white via-slate-300 to-slate-400 text-zinc-950",
    label: "2e · ARGENT",
    bar: "bg-gradient-to-r from-slate-200 to-slate-400",
    cardBg: "from-[#1a1f2d] via-[#11141e] to-[#0c0e15]",
    pedestal:
      "h-9 bg-gradient-to-b from-slate-300/35 via-slate-400/15 to-slate-950/10 border-t-2 border-slate-200 text-slate-200",
  },
  3: {
    ring: "border-orange-500/75 shadow-[0_0_28px_rgba(249,115,22,0.22)]",
    badge:
      "db-medal-shimmer bg-gradient-to-r from-orange-400 via-amber-200 via-orange-400 to-amber-700 text-zinc-950",
    label: "3e · BRONZE",
    bar: "bg-gradient-to-r from-orange-400 to-amber-600",
    cardBg: "from-[#261409] via-[#141118] to-[#0c0e15]",
    pedestal:
      "h-6 bg-gradient-to-b from-orange-500/35 via-orange-600/15 to-orange-950/10 border-t-2 border-orange-400 text-orange-200",
  },
} as const;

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

const LOCAL_VOTES_KEY = "shenron.rankings.funvotes.v1";

export function RankingsHubClient({
  tops,
  consensus,
  characters,
  techniques,
}: {
  tops: CommunityTopsPayload;
  consensus: TierlistConsensusResult;
  characters: RankedCharacterRow[];
  techniques: RankedTechniqueRow[];
}) {
  const tUi = useTranslations("uiInline");
  const tc = useTranslations("communaute.classements");
  const tb = useTranslations("communaute.classements.boards");
  const format = useFormatter();

  const [tab, setTab] = useState<RankingsTab>("works");
  const [worksSourceFilter, setWorksSourceFilter] = useState<"all" | "community" | "imdb">("all");
  const [worksSort, setWorksSort] = useState<WorksSort>("rank");
  const [communityVisibleLimit, setCommunityVisibleLimit] = useState<number>(WORKS_PAGE_STEP);
  const [imdbVisibleLimit, setImdbVisibleLimit] = useState<number>(WORKS_PAGE_STEP);
  const [fullBoards, setFullBoards] = useState<Record<string, CommunityBoardFullPayload>>({});
  const [failedFullBoards, setFailedFullBoards] = useState<Record<string, boolean>>({});
  const [selectedBoardId, setSelectedBoardId] = useState<string>(
    tops.boards[0]?.def.id ?? "global",
  );
  const [raceFilter, setRaceFilter] = useState<string>("ALL");
  const [techTypeFilter, setTechTypeFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [funVotes, setFunVotes] = useState<Record<string, boolean>>({});
  const [legendsMeta, setLegendsMeta] = useState<LegendsUnit[]>([]);
  const [dokkanMeta, setDokkanMeta] = useState<DokkanUnit[]>([]);
  const [metaLoaded, setMetaLoaded] = useState(false);

  const legendsSeason = useMemo(() => getActiveLegendsPvpSeason(), []);
  const dokkanSeason = useMemo(() => getActiveDokkanMetaSeason(), []);
  const theme = TAB_THEMES[tab];

  // Restore local fun votes
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOCAL_VOTES_KEY);
      if (raw) setFunVotes(JSON.parse(raw) as Record<string, boolean>);
    } catch {
      // ignore
    }
  }, []);

  const toggleFunVote = (key: string) => {
    setFunVotes((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(LOCAL_VOTES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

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

  const activeBoardId = activeBoard?.def.id;
  const activeFullBoard = activeBoardId ? fullBoards[activeBoardId] : undefined;
  const isLoadingFullBoard =
    tab === "works" &&
    Boolean(activeBoardId) &&
    !activeFullBoard &&
    !failedFullBoards[activeBoardId ?? ""];

  useEffect(() => {
    if (tab !== "works" || !activeBoardId) return;
    if (fullBoards[activeBoardId] || failedFullBoards[activeBoardId]) return;
    let active = true;
    void fetch(`/api/rankings/works?board=${encodeURIComponent(activeBoardId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: (CommunityBoardFullPayload & { ok?: boolean }) | null) => {
        if (!active) return undefined;
        if (data?.ok && Array.isArray(data.entries)) {
          setFullBoards((prev) => ({ ...prev, [activeBoardId]: data }));
        } else {
          setFailedFullBoards((prev) => ({ ...prev, [activeBoardId]: true }));
        }
        return undefined;
      })
      .catch(() => {
        if (!active) return undefined;
        setFailedFullBoards((prev) => ({ ...prev, [activeBoardId]: true }));
        return undefined;
      });
    return () => {
      active = false;
    };
  }, [tab, activeBoardId, fullBoards, failedFullBoards]);

  const supportsChronoSort = activeBoard?.def.kind === "episode" || activeBoard?.def.kind === "arc";
  const effectiveWorksSort: WorksSort =
    worksSort === "chrono" && !supportsChronoSort ? "rank" : worksSort;

  const sortWorksList = useMemo(() => {
    return (list: CommunityTopEntry[]): CommunityTopEntry[] => {
      const q = search.trim();
      const matched = q
        ? list.filter((e) => scoreGameSearch(q, e.title, entrySubtitleText(e)) >= 0)
        : list;
      if (effectiveWorksSort === "rank") return matched;
      return matched.toSorted((a, b) => {
        if (effectiveWorksSort === "best") {
          return (
            b.average - a.average || entryTotalVotes(b) - entryTotalVotes(a) || a.rank - b.rank
          );
        }
        if (effectiveWorksSort === "lowest") {
          return (
            a.average - b.average || entryTotalVotes(b) - entryTotalVotes(a) || a.rank - b.rank
          );
        }
        if (effectiveWorksSort === "votes") {
          return (
            entryTotalVotes(b) - entryTotalVotes(a) || b.average - a.average || a.rank - b.rank
          );
        }
        return entryChronoOrder(a) - entryChronoOrder(b) || a.rank - b.rank;
      });
    };
  }, [search, effectiveWorksSort]);

  const filteredCommunityEntries = useMemo(() => {
    const base =
      activeFullBoard?.communityEntries ??
      activeBoard?.communityEntries ??
      activeBoard?.entries.filter((e) => !e.reference) ??
      [];
    return sortWorksList(base);
  }, [activeBoard, activeFullBoard, sortWorksList]);

  const filteredImdbEntries = useMemo(() => {
    const base =
      activeFullBoard?.referenceEntries ??
      activeBoard?.referenceEntries ??
      activeBoard?.entries.filter((e) => Boolean(e.reference)) ??
      [];
    return sortWorksList(base);
  }, [activeBoard, activeFullBoard, sortWorksList]);

  const showCommunitySection = worksSourceFilter !== "imdb";
  const showImdbSection = worksSourceFilter !== "community" && filteredImdbEntries.length > 0;
  const showCommunityPodium =
    (effectiveWorksSort === "rank" || effectiveWorksSort === "best") &&
    filteredCommunityEntries.length > 0;
  const visibleCommunityEntries = useMemo(
    () => filteredCommunityEntries.slice(0, communityVisibleLimit),
    [filteredCommunityEntries, communityVisibleLimit],
  );
  const communityListEntries = useMemo(
    () => (showCommunityPodium ? visibleCommunityEntries.slice(3) : visibleCommunityEntries),
    [showCommunityPodium, visibleCommunityEntries],
  );
  const visibleImdbEntries = useMemo(
    () => filteredImdbEntries.slice(0, imdbVisibleLimit),
    [filteredImdbEntries, imdbVisibleLimit],
  );
  const hasAnyWorksResult =
    (showCommunitySection && filteredCommunityEntries.length > 0) ||
    (showImdbSection && filteredImdbEntries.length > 0);

  const characterRaces = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of characters) counts.set(c.race, (counts.get(c.race) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([r]) => r);
  }, [characters]);

  const rankedCharacters = useMemo(() => {
    const q = search.trim();
    return characters
      .map((c) => {
        const bonus = funVotes[`char:${c.id}`] ? 1 : 0;
        return { ...c, liveVotes: c.votes + bonus, voted: Boolean(bonus) };
      })
      .filter((c) => {
        if (raceFilter !== "ALL" && c.race !== raceFilter) return false;
        if (q && scoreGameSearch(q, c.name, `${c.race} ${c.affiliation ?? ""}`) < 0) return false;
        return true;
      })
      .sort((a, b) => b.liveVotes - a.liveVotes || b.score - a.score || a.id - b.id);
  }, [characters, funVotes, raceFilter, search]);

  const techniqueTypes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tk of techniques) counts.set(tk.type, (counts.get(tk.type) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tp]) => tp);
  }, [techniques]);

  const rankedTechniques = useMemo(() => {
    const q = search.trim();
    return techniques
      .map((tk) => {
        const bonus = funVotes[`tech:${tk.id}`] ? 1 : 0;
        return { ...tk, liveVotes: tk.votes + bonus, voted: Boolean(bonus) };
      })
      .filter((tk) => {
        if (techTypeFilter !== "ALL" && tk.type !== techTypeFilter) return false;
        if (q && scoreGameSearch(q, tk.name, `${tk.type} ${tk.description ?? ""}`) < 0)
          return false;
        return true;
      })
      .sort((a, b) => b.liveVotes - a.liveVotes || b.score - a.score || a.id - b.id);
  }, [techniques, funVotes, techTypeFilter, search]);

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
    <div className="space-y-7 pb-10">
      {/* HERO CINÉMATIQUE À PALETTE DYNAMIQUE + PARTICULES KI */}
      <section
        className={`relative overflow-hidden rounded-3xl border bg-gradient-to-br p-5 sm:p-7 shadow-[0_28px_80px_rgba(0,0,0,0.65)] transition-colors duration-500 ${theme.heroBorder} ${theme.heroBg}`}
      >
        {/* Dynamic Ki Glows */}
        <div
          aria-hidden
          className={`pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl transition-colors duration-500 ${theme.glowA}`}
        />
        <div
          aria-hidden
          className={`pointer-events-none absolute -left-24 -bottom-24 h-64 w-64 rounded-full blur-3xl transition-colors duration-500 ${theme.glowB}`}
        />
        {/* Floating Ki Energy Particles */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {[
            { left: "12%", bottom: "8%", delay: "0s", size: 6 },
            { left: "34%", bottom: "14%", delay: "1.1s", size: 5 },
            { left: "58%", bottom: "6%", delay: "2.2s", size: 7 },
            { left: "78%", bottom: "16%", delay: "0.7s", size: 5 },
            { left: "91%", bottom: "10%", delay: "1.8s", size: 6 },
          ].map((p, i) => (
            <span
              key={i}
              className="db-ki-particle absolute rounded-full"
              style={{
                left: p.left,
                bottom: p.bottom,
                width: p.size,
                height: p.size,
                backgroundColor: theme.orbColor,
                boxShadow: `0 0 12px ${theme.orbColor}`,
                animationDelay: p.delay,
              }}
            />
          ))}
        </div>

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-widest transition-colors duration-300 ${theme.badge}`}
              >
                <DragonBall stars={4} size={14} />
                {tUi("palais_des_classements_18p8ql2")}
              </span>
              <span className="rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[10px] font-bold text-zinc-200">
                {theme.subtitle}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-white">
              {tUi("classements_dragon_ball_bwh4cml")}
            </h1>
            <p className="max-w-2xl text-xs sm:text-sm text-zinc-300 leading-relaxed">
              {tUi("podiums_3d_des_meilleurs_e_16qmll6")}
            </p>
          </div>

          <div className="w-full lg:w-80">
            <input
              aria-label={tUi("rechercher_un_perso_une_te_1rjmen1")}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tUi("rechercher_un_perso_une_te_1rjmen1")}
              className="min-h-11 w-full rounded-2xl border border-white/20 bg-black/60 px-4 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
            />
          </div>
        </div>

        {/* Scouter KPI Strip */}
        <div className="relative z-10 mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-2xl border border-amber-400/25 bg-black/45 px-3.5 py-2.5 backdrop-blur-sm">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              {tUi("votes_uvres_2m5aln6")}
            </div>
            <div className="text-lg sm:text-2xl font-black text-amber-300 tabular-nums">
              {format.number(tops.globalVotes)}
            </div>
          </div>
          <div className="rounded-2xl border border-yellow-400/25 bg-black/45 px-3.5 py-2.5 backdrop-blur-sm">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              {tUi("personnages_classes_v8h5f59")}
            </div>
            <div className="text-lg sm:text-2xl font-black text-yellow-300 tabular-nums">
              {characters.length}{" "}
              <span className="text-xs font-semibold text-zinc-400">
                ({consensus.totalLists} {tUi("lists_29zw2rv")}
              </span>
            </div>
          </div>
          <div className="rounded-2xl border border-cyan-400/25 bg-black/45 px-3.5 py-2.5 backdrop-blur-sm">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              {tUi("techniques_classees_12dreg6")}
            </div>
            <div className="text-lg sm:text-2xl font-black text-cyan-300 tabular-nums">
              {techniques.length}
            </div>
          </div>
          <div className="rounded-2xl border border-fuchsia-400/25 bg-black/45 px-3.5 py-2.5 backdrop-blur-sm">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              {tUi("uvres_notees_1hcsk3t")}
            </div>
            <div className="text-lg sm:text-2xl font-black text-fuchsia-300 tabular-nums">
              {format.number(totalRatedWorks)}
            </div>
          </div>
        </div>

        {/* 5 Colorful Tabs */}
        <div className="relative z-10 mt-5 flex overflow-x-auto no-scrollbar gap-2 pb-0.5">
          {(
            [
              { id: "works", label: "Œuvres & TV" },
              { id: "characters", label: "Personnages" },
              { id: "techniques", label: "Techniques" },
              { id: "meta", label: "Méta Legends & Dokkan" },
              { id: "exam", label: "Matières Examen" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 whitespace-nowrap min-h-10 rounded-xl px-4 text-xs sm:text-sm font-extrabold transition-all duration-200 cursor-pointer ${
                tab === t.id
                  ? TAB_THEMES[t.id].pillActive
                  : "border border-white/15 bg-black/35 text-zinc-200 hover:border-white/35 hover:bg-white/10"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB 1: ŒUVRES & TV — PODIUM 3D ÉTAGÉ 16:9 + CLASSEMENT COMPLET */}
      {tab === "works" && activeBoard && (
        <section className="space-y-6">
          {/* Category Pill Rail */}
          <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1">
            {tops.boards.map((board) => {
              const active = board.def.id === activeBoard.def.id;
              const boardCount =
                worksSourceFilter === "community"
                  ? board.ratedCount
                  : worksSourceFilter === "imdb"
                    ? (board.referenceCount ?? 0)
                    : board.ratedCount + (board.referenceCount ?? 0) || board.entries.length;
              return (
                <button
                  key={board.def.id}
                  type="button"
                  onClick={() => {
                    setSelectedBoardId(board.def.id);
                    setCommunityVisibleLimit(WORKS_PAGE_STEP);
                    setImdbVisibleLimit(WORKS_PAGE_STEP);
                    if (
                      worksSort === "chrono" &&
                      board.def.kind !== "episode" &&
                      board.def.kind !== "arc"
                    ) {
                      setWorksSort("rank");
                    }
                  }}
                  className={`shrink-0 whitespace-nowrap inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? "border-amber-400/90 bg-gradient-to-r from-amber-400/20 to-orange-500/15 text-amber-50 shadow-[0_0_20px_rgba(251,191,36,0.28)]"
                      : "border-white/10 bg-zinc-950/75 text-zinc-300 hover:border-white/25 hover:bg-zinc-900/80 hover:text-white"
                  }`}
                >
                  <span
                    aria-hidden
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: board.def.accent }}
                  />
                  <span>{tb(`${board.def.id}.label`)}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      active ? "bg-amber-400/25 text-amber-100" : "bg-white/8 text-zinc-400"
                    }`}
                  >
                    {format.number(boardCount)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Board Header Glass Panel */}
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-900/85 via-zinc-950/90 to-black/85 p-4 sm:p-5 shadow-[0_14px_40px_rgba(0,0,0,0.45)] space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5">
                <h2 className="font-display text-xl sm:text-2xl font-black tracking-tight text-white">
                  {tb(`${activeBoard.def.id}.title`, { limit: COMMUNITY_TOP_LIMIT })}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-block rounded-full border border-orange-400/40 bg-orange-500/15 px-3 py-1 font-semibold text-orange-100 tabular-nums">
                    {`${format.number(activeBoard.totalVotes)} ${tUi("votes_2vlw6fa")} ${activeBoard.ratedCount} ${tUi("fiches_notees_1tt9aeu")}`}
                  </span>
                  {(activeBoard.referenceCount ?? 0) > 0 && worksSourceFilter !== "community" && (
                    <span className="inline-block rounded-full border border-slate-600/80 bg-slate-900/90 px-3 py-1 font-mono text-[11px] font-bold text-[#f5c518] tabular-nums">
                      {tc("referenceCountLabel", {
                        count: format.number(activeBoard.referenceCount ?? 0),
                      })}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(activeBoard.referenceCount ?? 0) > 0 && (
                  <div className="inline-flex flex-wrap rounded-xl border border-white/12 bg-black/65 p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setWorksSourceFilter("all");
                        setCommunityVisibleLimit(WORKS_PAGE_STEP);
                        setImdbVisibleLimit(WORKS_PAGE_STEP);
                      }}
                      className={`min-h-9 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-all cursor-pointer ${
                        worksSourceFilter === "all"
                          ? "bg-white text-black shadow-sm"
                          : "text-zinc-300 hover:text-white"
                      }`}
                    >
                      {tc("filterAll")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWorksSourceFilter("community");
                        setCommunityVisibleLimit(WORKS_PAGE_STEP);
                      }}
                      className={`min-h-9 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-all cursor-pointer ${
                        worksSourceFilter === "community"
                          ? "bg-orange-500 text-black shadow-sm"
                          : "text-orange-200/85 hover:text-orange-100"
                      }`}
                    >
                      {tc("filterCommunityOnly")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWorksSourceFilter("imdb");
                        setImdbVisibleLimit(WORKS_PAGE_STEP);
                      }}
                      className={`min-h-9 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-all cursor-pointer ${
                        worksSourceFilter === "imdb"
                          ? "bg-[#f5c518] text-black shadow-sm"
                          : "text-[#f5c518]/85 hover:text-[#f5c518]"
                      }`}
                    >
                      {tc("filterImdbOnly")}
                    </button>
                  </div>
                )}
                <Link
                  href={safeBoardHref(activeBoard)}
                  className="inline-flex min-h-10 items-center whitespace-nowrap rounded-xl border border-orange-400/50 bg-orange-500/15 px-4 text-xs font-extrabold text-orange-200 hover:bg-orange-500/25 transition-colors"
                >
                  {tUi("explorer_noter_5tha9mq")}
                </Link>
              </div>
            </div>

            {/* Distinct Visual Legend + Shared Sort Controls */}
            <div className="flex flex-col gap-3 border-t border-white/8 pt-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-2 text-zinc-200">
                  <span className="rounded-md bg-orange-500 px-1.5 py-0.5 font-mono text-[10px] font-black text-black">
                    {tc("communityBadge")}
                  </span>
                  <span>{tc("legendDbfr")}</span>
                </span>
                {(activeBoard.referenceCount ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-2 text-slate-300">
                    <span className="rounded-md bg-[#f5c518] px-1.5 py-0.5 font-mono text-[10px] font-black text-black">
                      {tc("imdbTag")}
                    </span>
                    <span>{tc("legendImdb")}</span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  {tc("sortLabel")}
                </span>
                {(
                  [
                    { id: "rank", label: tc("sortRank") },
                    { id: "best", label: tc("sortBest") },
                    { id: "lowest", label: tc("sortLowest") },
                    { id: "votes", label: tc("sortVotes") },
                    ...(supportsChronoSort ? [{ id: "chrono", label: tc("sortChrono") }] : []),
                  ] as { id: WorksSort; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setWorksSort(opt.id);
                      setCommunityVisibleLimit(WORKS_PAGE_STEP);
                      setImdbVisibleLimit(WORKS_PAGE_STEP);
                    }}
                    className={`whitespace-nowrap rounded-full border px-3 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                      effectiveWorksSort === opt.id
                        ? "border-amber-400 bg-amber-400/20 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.2)]"
                        : "border-white/10 bg-black/50 text-zinc-300 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!hasAnyWorksResult ? (
            <div className="rounded-2xl border border-white/10 bg-zinc-950/75 p-10 text-center space-y-3">
              <p className="text-sm font-bold text-zinc-300">
                {tUi("aucune_uvre_classee_ne_cor_3pm8jum")}
              </p>
              <Link
                href={safeBoardHref(activeBoard)}
                className="inline-flex min-h-10 items-center rounded-xl bg-amber-400 px-5 text-xs font-black text-black"
              >
                {tUi("soyez_le_premier_a_noter_22955rm")}
              </Link>
            </div>
          ) : (
            <div className="space-y-8">
              {/* SECTION 1: NOTES DE LA COMMUNAUTÉ DBFR (ORANGE / AMBRE) */}
              {showCommunitySection && (
                <div className="space-y-5 rounded-3xl border border-orange-500/30 bg-gradient-to-b from-orange-500/[0.08] via-zinc-950/75 to-zinc-950/55 p-4 sm:p-6 shadow-[0_18px_50px_rgba(249,115,22,0.08)]">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-orange-400/15 pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-orange-500 px-2 py-0.5 font-mono text-[11px] font-black uppercase tracking-wider text-black">
                          {tc("communityBadge")}
                        </span>
                        <h3 className="font-display text-lg sm:text-xl font-black text-white">
                          {tc("communitySectionTitle", {
                            count: format.number(filteredCommunityEntries.length),
                          })}
                        </h3>
                        {isLoadingFullBoard && (
                          <span className="animate-pulse rounded-full border border-orange-400/30 bg-orange-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-orange-200">
                            {tc("loadingAllWorks")}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-300/85">{tc("communitySectionSubtitle")}</p>
                    </div>
                  </div>

                  {filteredCommunityEntries.length === 0 ? (
                    <div className="rounded-2xl border border-orange-400/20 bg-black/35 p-6 text-center space-y-3">
                      <p className="text-sm font-bold text-zinc-300">
                        {tUi("aucune_uvre_classee_ne_cor_3pm8jum")}
                      </p>
                      <Link
                        href={safeBoardHref(activeBoard)}
                        className="inline-flex min-h-10 items-center rounded-xl bg-orange-500 px-5 text-xs font-black text-black"
                      >
                        {tUi("soyez_le_premier_a_noter_22955rm")}
                      </Link>
                    </div>
                  ) : (
                    <>
                      {/* 3D STAGED OLYMPIC PODIUM — EXCLUSIVEMENT COMMUNAUTÉ DBFR */}
                      {showCommunityPodium && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:items-end pt-1">
                          {visibleCommunityEntries.slice(0, 3).map((entry, idx) => {
                            const pos = (idx + 1) as 1 | 2 | 3;
                            const st = PODIUM_STYLES[pos];
                            const orderClass =
                              pos === 1 ? "md:order-2" : pos === 2 ? "md:order-1" : "md:order-3";
                            const pct = Math.min(100, Math.round((entry.average / 10) * 100));

                            return (
                              <div
                                key={`${entry.subtitle.kind}:${entry.id}`}
                                className={`relative flex flex-col ${orderClass}`}
                              >
                                {pos === 1 && (
                                  <div
                                    aria-hidden
                                    className="db-champion-aura pointer-events-none absolute -inset-2 rounded-3xl bg-orange-500/20 blur-xl"
                                  />
                                )}
                                <Link
                                  href={entry.href}
                                  className={`relative z-10 group overflow-hidden rounded-t-2xl md:rounded-b-none rounded-b-2xl border bg-gradient-to-b transition-all duration-200 hover:-translate-y-1 ${st.cardBg} ${st.ring}`}
                                >
                                  <div className="relative aspect-video w-full overflow-hidden bg-zinc-900">
                                    {entry.image ? (
                                      <img
                                        src={assetUrl(entry.image)}
                                        alt={entry.title || entrySubtitleText(entry)}
                                        loading="lazy"
                                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                      />
                                    ) : (
                                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-orange-500/25 via-zinc-900 to-zinc-950 px-4 text-center">
                                        <span className="font-display text-2xl font-black text-orange-300/90">
                                          #{entry.rank}
                                        </span>
                                        <span className="text-xs font-bold text-zinc-300 line-clamp-1">
                                          {entrySubtitleText(entry)}
                                        </span>
                                      </div>
                                    )}
                                    <div
                                      aria-hidden
                                      className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/35 to-transparent"
                                    />
                                    <span
                                      className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider shadow-lg ${st.badge}`}
                                    >
                                      {st.label}
                                    </span>
                                    <span className="absolute right-2.5 top-2.5 rounded-full border border-orange-400/75 bg-black/85 px-2.5 py-0.5 font-mono text-xs font-black text-orange-300 backdrop-blur-sm shadow-lg tabular-nums">
                                      ★ {entry.average.toFixed(1)}/10
                                    </span>
                                    <span className="absolute bottom-2.5 left-2.5 rounded-md bg-orange-500 px-2 py-0.5 font-mono text-[10px] font-black text-black shadow-md">
                                      {tc("communityBadge")}
                                    </span>
                                  </div>
                                  <div className="p-4 space-y-2.5">
                                    <h4 className="line-clamp-2 min-h-[2.5rem] text-sm sm:text-base font-extrabold text-white group-hover:text-orange-300 transition-colors leading-snug">
                                      {entry.title || entrySubtitleText(entry)}
                                    </h4>
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                      <span className="truncate font-semibold text-orange-300/90">
                                        {entrySubtitleText(entry)}
                                      </span>
                                      <span className="shrink-0 font-mono text-[10px] font-semibold text-orange-100/80 tabular-nums">
                                        {entry.count} {tUi("vote_1embaz2")}
                                        {entry.count > 1 ? tUi("s_nvxhlyt") : ""}
                                      </span>
                                    </div>
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                                      <div
                                        className={`h-full rounded-full ${st.bar}`}
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </div>
                                </Link>
                                <div
                                  className={`hidden md:flex items-center justify-center rounded-b-2xl font-display text-lg font-black tracking-widest ${st.pedestal}`}
                                >
                                  #{pos}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {communityListEntries.length > 0 && (
                        <ol className="flex flex-col gap-2.5">
                          {communityListEntries.map((entry) => {
                            const pct = Math.min(100, Math.round((entry.average / 10) * 100));
                            return (
                              <li key={`${entry.subtitle.kind}:${entry.id}`}>
                                <Link
                                  href={entry.href}
                                  className="group flex items-center gap-3.5 sm:gap-5 rounded-2xl border border-orange-400/20 bg-gradient-to-r from-zinc-950/95 via-orange-950/15 to-zinc-900/75 px-3.5 py-3 sm:px-5 sm:py-3.5 hover:border-orange-400/65 hover:from-zinc-900/95 hover:via-orange-950/25 hover:to-zinc-900/90 hover:shadow-[0_10px_28px_rgba(249,115,22,0.12)] transition-all"
                                >
                                  <span className="flex h-11 min-w-12 px-2 shrink-0 items-center justify-center rounded-xl border border-orange-400/40 bg-orange-500/15 font-mono text-sm font-black text-orange-200 tabular-nums">
                                    #{entry.rank}
                                  </span>
                                  <div className="relative h-14 w-24 sm:h-[4.5rem] sm:w-32 shrink-0 overflow-hidden rounded-xl border border-orange-400/25 bg-zinc-900 shadow-md">
                                    {entry.image ? (
                                      <img
                                        src={assetUrl(entry.image)}
                                        alt=""
                                        loading="lazy"
                                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                      />
                                    ) : (
                                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-orange-500/25 via-zinc-900 to-zinc-950 px-2 text-center font-mono">
                                        <span className="text-xs font-black tracking-wider text-orange-300">
                                          {entry.subtitle.kind === "arc" &&
                                          entry.subtitle.order != null
                                            ? `#${String(entry.subtitle.order).padStart(2, "0")}`
                                            : `#${entry.rank}`}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1 space-y-1.5">
                                    <div className="line-clamp-2 sm:line-clamp-1 text-sm sm:text-base font-extrabold text-white group-hover:text-orange-300 transition-colors">
                                      {entry.title || entrySubtitleText(entry)}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                                      <span className="rounded bg-orange-500/20 px-1.5 py-0.5 font-mono text-[10px] font-black text-orange-300">
                                        {tc("communityBadge")}
                                      </span>
                                      <span className="truncate font-medium">
                                        {entrySubtitleText(entry)}
                                      </span>
                                    </div>
                                    <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-white/10">
                                      <div
                                        className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-3 sm:gap-4">
                                    <div className="flex min-w-[6.5rem] flex-col items-end gap-1 text-right tabular-nums">
                                      <span className="rounded-lg border border-orange-400/50 bg-orange-500/20 px-3 py-1 font-mono text-xs sm:text-sm font-black text-orange-200">
                                        ★ {entry.average.toFixed(1)}/10
                                      </span>
                                      <span className="font-mono text-[11px] font-semibold text-orange-200/80">
                                        {entry.count} {tUi("vote_1embaz2")}
                                        {entry.count > 1 ? tUi("s_nvxhlyt") : ""}
                                      </span>
                                    </div>
                                    <span
                                      aria-hidden
                                      className="hidden sm:inline-block text-lg font-bold text-orange-400/50 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-300"
                                    >
                                      ›
                                    </span>
                                  </div>
                                </Link>
                              </li>
                            );
                          })}
                        </ol>
                      )}

                      {filteredCommunityEntries.length > 3 && (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-orange-400/20 bg-black/45 px-4 py-3">
                          <div className="space-y-1.5 min-w-0 flex-1 max-w-sm">
                            <span className="block text-xs font-bold text-orange-100 tabular-nums">
                              {tc("showingCount", {
                                shown: format.number(visibleCommunityEntries.length),
                                total: format.number(filteredCommunityEntries.length),
                              })}
                            </span>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-300"
                                style={{
                                  width: `${Math.min(100, Math.round((visibleCommunityEntries.length / Math.max(1, filteredCommunityEntries.length)) * 100))}%`,
                                }}
                              />
                            </div>
                          </div>
                          {visibleCommunityEntries.length < filteredCommunityEntries.length && (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setCommunityVisibleLimit((prev) => prev + WORKS_PAGE_STEP)
                                }
                                className="min-h-10 whitespace-nowrap rounded-xl border border-orange-400/50 bg-orange-500/15 px-4 text-xs font-extrabold text-orange-200 hover:bg-orange-500/25 transition-colors cursor-pointer"
                              >
                                {tc("loadMoreWorks", {
                                  count: Math.min(
                                    WORKS_PAGE_STEP,
                                    filteredCommunityEntries.length -
                                      visibleCommunityEntries.length,
                                  ),
                                })}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setCommunityVisibleLimit(filteredCommunityEntries.length)
                                }
                                className="min-h-10 whitespace-nowrap rounded-xl bg-orange-500 px-4 text-xs font-black text-black hover:bg-orange-400 transition-colors cursor-pointer"
                              >
                                {tc("showAllWorks", {
                                  total: format.number(filteredCommunityEntries.length),
                                })}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* SECTION 2: RÉFÉRENCES EXTERNES IMDb — ŒUVRES NON ENCORE NOTÉES SUR DBFR (ARDOISE / OR IMDb) */}
              {showImdbSection && (
                <div className="space-y-5 rounded-3xl border border-dashed border-slate-600/70 bg-gradient-to-b from-slate-900/75 via-slate-950/90 to-black/85 p-4 sm:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-700/60 pb-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#f5c518] px-2 py-0.5 font-mono text-[11px] font-black tracking-wide text-black">
                          {tc("imdbTag")}
                        </span>
                        <h3 className="font-display text-lg sm:text-xl font-black text-slate-100">
                          {tc("imdbSectionTitle", {
                            count: format.number(filteredImdbEntries.length),
                          })}
                        </h3>
                        {isLoadingFullBoard && (
                          <span className="animate-pulse rounded-full border border-slate-600 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200">
                            {tc("loadingAllWorks")}
                          </span>
                        )}
                      </div>
                      <p className="max-w-3xl text-xs text-slate-400 leading-relaxed">
                        {tc("imdbSectionSubtitle")}
                      </p>
                    </div>
                  </div>

                  <ol className="flex flex-col gap-2.5">
                    {visibleImdbEntries.map((entry) => {
                      const score10 = entry.reference?.score10 ?? entry.average;
                      const imdbVotes = entry.reference?.votes ?? 0;
                      const pct = Math.min(100, Math.round((score10 / 10) * 100));
                      const imdbRankTone =
                        entry.rank <= 3
                          ? "border-[#f5c518]/60 bg-[#f5c518]/15 text-[#f5c518]"
                          : "border-slate-700/80 bg-slate-900 text-slate-300";
                      return (
                        <li key={`imdb:${entry.subtitle.kind}:${entry.id}`}>
                          <Link
                            href={entry.href}
                            className="group flex items-center gap-3.5 sm:gap-5 rounded-2xl border border-slate-800/90 bg-gradient-to-r from-slate-950/95 via-slate-900/55 to-slate-950/90 px-3.5 py-3 sm:px-5 sm:py-3.5 hover:border-[#f5c518]/55 hover:from-slate-900/95 hover:to-slate-900/80 hover:shadow-[0_10px_28px_rgba(245,197,24,0.08)] transition-all"
                          >
                            <span
                              className={`flex h-11 min-w-12 px-2 shrink-0 items-center justify-center rounded-xl border font-mono text-sm font-black tabular-nums ${imdbRankTone}`}
                            >
                              #{entry.rank}
                            </span>
                            <div className="relative h-14 w-24 sm:h-[4.5rem] sm:w-32 shrink-0 overflow-hidden rounded-xl border border-slate-700/70 bg-slate-900 shadow-md">
                              {entry.image ? (
                                <img
                                  src={assetUrl(entry.image)}
                                  alt=""
                                  loading="lazy"
                                  className="h-full w-full object-cover opacity-90 transition-all duration-300 group-hover:scale-105 group-hover:opacity-100"
                                />
                              ) : (
                                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 px-2 text-center font-mono">
                                  <span className="text-xs font-black tracking-wider text-slate-300">
                                    {entry.subtitle.kind === "arc" && entry.subtitle.order != null
                                      ? `#${String(entry.subtitle.order).padStart(2, "0")}`
                                      : `#${entry.rank}`}
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="line-clamp-2 sm:line-clamp-1 text-sm sm:text-base font-bold text-slate-100 group-hover:text-[#f5c518] transition-colors">
                                {entry.title || entrySubtitleText(entry)}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                                <span className="truncate font-medium">
                                  {entrySubtitleText(entry)}
                                </span>
                                <span>·</span>
                                <span className="shrink-0 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                                  {tc("imdbUnratedTag")}
                                </span>
                              </div>
                              <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-800">
                                <div
                                  className="h-full rounded-full bg-[#f5c518]/85"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-3 sm:gap-4">
                              <div className="flex min-w-[7.25rem] flex-col items-end gap-1 text-right tabular-nums">
                                <span className="inline-flex items-center rounded-md bg-[#f5c518] px-2.5 py-1 font-mono text-xs sm:text-sm font-black text-black shadow-sm">
                                  {tc("imdbBadge", { score: score10.toFixed(1) })}
                                </span>
                                <span className="font-mono text-[11px] font-semibold text-slate-400">
                                  {tc("imdbVotes", { count: format.number(imdbVotes) })}
                                </span>
                              </div>
                              <span
                                aria-hidden
                                className="hidden sm:inline-block text-lg font-bold text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-[#f5c518]"
                              >
                                ›
                              </span>
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ol>

                  {filteredImdbEntries.length > 0 && (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-800 bg-slate-950/90 px-4 py-3.5">
                      <div className="space-y-1.5 min-w-0 flex-1 max-w-sm">
                        <span className="block text-xs font-bold text-slate-200 tabular-nums">
                          {tc("showingCount", {
                            shown: format.number(visibleImdbEntries.length),
                            total: format.number(filteredImdbEntries.length),
                          })}
                        </span>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-[#f5c518] transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.round((visibleImdbEntries.length / Math.max(1, filteredImdbEntries.length)) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                      {visibleImdbEntries.length < filteredImdbEntries.length && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setImdbVisibleLimit((prev) => prev + WORKS_PAGE_STEP)}
                            className="min-h-10 whitespace-nowrap rounded-xl border border-[#f5c518]/50 bg-[#f5c518]/12 px-4 text-xs font-extrabold text-[#f5c518] hover:bg-[#f5c518]/22 transition-colors cursor-pointer"
                          >
                            {tc("loadMoreWorks", {
                              count: Math.min(
                                WORKS_PAGE_STEP,
                                filteredImdbEntries.length - visibleImdbEntries.length,
                              ),
                            })}
                          </button>
                          <button
                            type="button"
                            onClick={() => setImdbVisibleLimit(filteredImdbEntries.length)}
                            className="min-h-10 whitespace-nowrap rounded-xl bg-[#f5c518] px-4 text-xs font-black text-black hover:brightness-110 transition-all cursor-pointer"
                          >
                            {tc("showAllWorks", {
                              total: format.number(filteredImdbEntries.length),
                            })}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: CLASSEMENT DES PERSONNAGES — PODIUM 3D + VOTE DIRECT 🔥 */}
      {tab === "characters" && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                {tUi("classement_des_personnages_2tfgt96")}
              </h2>
              <p className="text-xs text-zinc-400">
                {tUi("base_sur_le_consensus_des__19m3i6n")}
                {consensus.totalLists} {tUi("lists_et_tes_coups_de_c_ur_11edss9")}
              </p>
            </div>
            <Link
              href="/tierlists"
              className="inline-flex min-h-10 items-center rounded-xl bg-gradient-to-r from-yellow-400 to-rose-500 px-4 text-xs font-black text-zinc-950 hover:brightness-110 transition-all"
            >
              {tUi("creer_ma_tier_list_v8dnpsp")}
            </Link>
          </div>

          {/* Race filter chips */}
          <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-1">
            <button
              type="button"
              onClick={() => setRaceFilter("ALL")}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                raceFilter === "ALL"
                  ? "border-yellow-400 bg-yellow-400/20 text-yellow-100"
                  : "border-white/12 bg-zinc-950/70 text-zinc-300 hover:border-white/30"
              }`}
            >
              {tUi("toutes_les_races_3jt0rbm")}
              {characters.length})
            </button>
            {characterRaces.map((race) => (
              <button
                key={race}
                type="button"
                onClick={() => setRaceFilter(race)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                  raceFilter === race
                    ? "border-yellow-400 bg-yellow-400/20 text-yellow-100"
                    : "border-white/12 bg-zinc-950/70 text-zinc-300 hover:border-white/30"
                }`}
              >
                {race}
              </button>
            ))}
          </div>

          {/* Top 3 Characters 3D Podium */}
          {rankedCharacters.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:items-end pt-2">
              {rankedCharacters.slice(0, 3).map((c, idx) => {
                const pos = (idx + 1) as 1 | 2 | 3;
                const st = PODIUM_STYLES[pos];
                const orderClass =
                  pos === 1 ? "md:order-2" : pos === 2 ? "md:order-1" : "md:order-3";
                return (
                  <div key={c.id} className={`relative flex flex-col ${orderClass}`}>
                    {pos === 1 && (
                      <div
                        aria-hidden
                        className="db-champion-aura pointer-events-none absolute -inset-2 rounded-3xl bg-yellow-400/20 blur-xl"
                      />
                    )}
                    <div
                      className={`relative z-10 group overflow-hidden rounded-t-2xl md:rounded-b-none rounded-b-2xl border bg-gradient-to-b ${st.cardBg} ${st.ring}`}
                    >
                      <ClientGatedWrap
                        access={null}
                        href={`/wiki/characters/${c.slug}`}
                        className="relative block aspect-[4/3] w-full overflow-hidden bg-zinc-900"
                      >
                        {c.image && (
                          <img
                            src={assetUrl(c.image)}
                            alt={c.name}
                            loading="lazy"
                            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                          />
                        )}
                        <span
                          className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase shadow-lg ${st.badge}`}
                        >
                          {st.label}
                        </span>
                        {c.sPercent > 0 && (
                          <span className="absolute right-2.5 top-2.5 rounded-full bg-rose-500 px-2.5 py-0.5 text-[10px] font-black text-white shadow-lg">
                            {Math.round(c.sPercent)}
                            {tUi("rang_s_pvtyt8l")}
                          </span>
                        )}
                      </ClientGatedWrap>
                      <div className="p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full border border-yellow-400/35 bg-yellow-400/15 px-2 py-0.5 text-[10px] font-bold text-yellow-200">
                            {c.race}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleFunVote(`char:${c.id}`)}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-black transition-all cursor-pointer ${
                              c.voted
                                ? "border-rose-400 bg-rose-500 text-white scale-105 shadow-[0_0_12px_rgba(244,63,94,0.6)]"
                                : "border-white/20 bg-white/5 text-zinc-200 hover:border-rose-400 hover:text-rose-200"
                            }`}
                          >
                            <span>🔥</span>
                            <span>{c.liveVotes}</span>
                          </button>
                        </div>
                        <ClientGatedWrap
                          access={null}
                          href={`/wiki/characters/${c.slug}`}
                          className="block truncate text-base font-black text-white hover:text-yellow-300"
                        >
                          {c.name}
                        </ClientGatedWrap>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full rounded-full ${st.bar}`}
                            style={{ width: `${Math.min(100, Math.round(c.score * 100))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    <div
                      className={`hidden md:flex items-center justify-center rounded-b-2xl font-display text-xl font-black tracking-widest ${st.pedestal}`}
                    >
                      {pos}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Grid #4 -> #36 */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {rankedCharacters.slice(3).map((c, idx) => (
              <div
                key={c.id}
                className="group overflow-hidden rounded-2xl border border-white/12 bg-zinc-950/90 hover:border-yellow-400/60 transition-all hover:-translate-y-0.5"
              >
                <ClientGatedWrap
                  access={null}
                  href={`/wiki/characters/${c.slug}`}
                  className="relative block aspect-square w-full overflow-hidden bg-zinc-900"
                >
                  {c.image && (
                    <img
                      src={assetUrl(c.image)}
                      alt={c.name}
                      loading="lazy"
                      className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                  <span className="absolute left-1.5 top-1.5 rounded-md bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-black text-yellow-300">
                    #{idx + 4}
                  </span>
                </ClientGatedWrap>
                <div className="p-2.5 space-y-1.5">
                  <ClientGatedWrap
                    access={null}
                    href={`/wiki/characters/${c.slug}`}
                    className="block truncate text-xs font-extrabold text-white hover:text-yellow-300"
                  >
                    {c.name}
                  </ClientGatedWrap>
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[9px] font-semibold text-zinc-400">
                      {c.race}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleFunVote(`char:${c.id}`)}
                      className={`inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-black transition-all cursor-pointer ${
                        c.voted
                          ? "border-rose-400 bg-rose-500 text-white"
                          : "border-white/15 bg-white/5 text-zinc-300 hover:border-rose-400"
                      }`}
                    >
                      🔥 {c.liveVotes}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: CLASSEMENT DES TECHNIQUES — PODIUM 3D KAMEHAMEHA + VOTE DIRECT ⚡ */}
      {tab === "techniques" && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                {tUi("classement_des_techniques__3dp638j")}
              </h2>
              <p className="text-xs text-zinc-400">{tUi("vote_en_1_clic_pour_propul_i1re9iu")}</p>
            </div>
            <ClientGatedWrap
              access={null}
              href="/wiki/techniques"
              className="inline-flex min-h-10 items-center rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-4 text-xs font-black text-zinc-950 hover:brightness-110 transition-all"
            >
              {tUi("voir_toutes_les_techniques_1j6uuhl")}
            </ClientGatedWrap>
          </div>

          {/* Technique type chips */}
          <div className="flex overflow-x-auto no-scrollbar gap-1.5 pb-1">
            <button
              type="button"
              onClick={() => setTechTypeFilter("ALL")}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                techTypeFilter === "ALL"
                  ? "border-cyan-400 bg-cyan-400/20 text-cyan-100"
                  : "border-white/12 bg-zinc-950/70 text-zinc-300 hover:border-white/30"
              }`}
            >
              {tUi("tous_les_types_2gr3hvu")}
              {techniques.length})
            </button>
            {techniqueTypes.map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setTechTypeFilter(tp)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                  techTypeFilter === tp
                    ? "border-cyan-400 bg-cyan-400/20 text-cyan-100"
                    : "border-white/12 bg-zinc-950/70 text-zinc-300 hover:border-white/30"
                }`}
              >
                {tp}
              </button>
            ))}
          </div>

          {/* Top 3 Techniques 3D Podium */}
          {rankedTechniques.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:items-end pt-2">
              {rankedTechniques.slice(0, 3).map((tk, idx) => {
                const pos = (idx + 1) as 1 | 2 | 3;
                const st = PODIUM_STYLES[pos];
                const orderClass =
                  pos === 1 ? "md:order-2" : pos === 2 ? "md:order-1" : "md:order-3";
                return (
                  <div key={tk.id} className={`relative flex flex-col ${orderClass}`}>
                    {pos === 1 && (
                      <div
                        aria-hidden
                        className="db-champion-aura pointer-events-none absolute -inset-2 rounded-3xl bg-cyan-400/20 blur-xl"
                      />
                    )}
                    <div
                      className={`relative z-10 group overflow-hidden rounded-t-2xl md:rounded-b-none rounded-b-2xl border bg-gradient-to-b ${st.cardBg} ${st.ring}`}
                    >
                      <ClientGatedWrap
                        access={null}
                        href={`/wiki/techniques/${tk.slug}`}
                        className="relative block aspect-video w-full overflow-hidden bg-zinc-900"
                      >
                        {tk.image && (
                          <img
                            src={assetUrl(tk.image)}
                            alt={tk.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        )}
                        <span
                          className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase shadow-lg ${st.badge}`}
                        >
                          {st.label}
                        </span>
                        <span className="absolute right-2.5 top-2.5 rounded-full border border-cyan-300/60 bg-black/80 px-2.5 py-0.5 text-[10px] font-black text-cyan-200 backdrop-blur-sm">
                          {tk.type}
                        </span>
                      </ClientGatedWrap>
                      <div className="p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <ClientGatedWrap
                            access={null}
                            href={`/wiki/techniques/${tk.slug}`}
                            className="truncate text-base font-black text-white hover:text-cyan-300"
                          >
                            {tk.name}
                          </ClientGatedWrap>
                          <button
                            type="button"
                            onClick={() => toggleFunVote(`tech:${tk.id}`)}
                            className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-black transition-all cursor-pointer ${
                              tk.voted
                                ? "border-cyan-300 bg-cyan-400 text-zinc-950 scale-105 shadow-[0_0_14px_rgba(56,189,248,0.65)]"
                                : "border-white/20 bg-white/5 text-zinc-200 hover:border-cyan-400 hover:text-cyan-200"
                            }`}
                          >
                            <span>⚡</span>
                            <span>{tk.liveVotes}</span>
                          </button>
                        </div>
                        {tk.description && (
                          <p className="line-clamp-2 text-[11px] text-zinc-300/85 leading-relaxed">
                            {tk.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div
                      className={`hidden md:flex items-center justify-center rounded-b-2xl font-display text-xl font-black tracking-widest ${st.pedestal}`}
                    >
                      {pos}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Grid #4 -> #36 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {rankedTechniques.slice(3).map((tk, idx) => (
              <div
                key={tk.id}
                className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-zinc-950/90 p-2.5 hover:border-cyan-400/60 hover:bg-zinc-900/90 transition-all"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-950/40 font-mono text-xs font-black text-cyan-300">
                  #{idx + 4}
                </span>
                {tk.image && (
                  <ClientGatedWrap
                    access={null}
                    href={`/wiki/techniques/${tk.slug}`}
                    className="h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-zinc-900"
                  >
                    <img
                      src={assetUrl(tk.image)}
                      alt={tk.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </ClientGatedWrap>
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <ClientGatedWrap
                    access={null}
                    href={`/wiki/techniques/${tk.slug}`}
                    className="block truncate text-sm font-extrabold text-white hover:text-cyan-300"
                  >
                    {tk.name}
                  </ClientGatedWrap>
                  <div className="truncate text-[10px] font-semibold text-cyan-200/80">
                    {tk.type}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFunVote(`tech:${tk.id}`)}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-black transition-all cursor-pointer ${
                    tk.voted
                      ? "border-cyan-300 bg-cyan-400 text-zinc-950"
                      : "border-white/15 bg-white/5 text-zinc-200 hover:border-cyan-400"
                  }`}
                >
                  ⚡ {tk.liveVotes}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: MÉTA AUTO-ACTUALISÉE (DB LEGENDS & DOKKAN BATTLE) */}
      {tab === "meta" && (
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* DB Legends */}
          <div className="rounded-3xl border border-amber-400/35 bg-zinc-950/90 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                  {tUi("saison_pvp_ssxways")}
                  {legendsSeason.seasonNumber} {tUi("fin_dans_27pxc44")}{" "}
                  {legendsSeason.daysRemaining}
                  {tUi("j_ryreqxu")}
                </span>
                <h2 className="text-lg sm:text-xl font-black text-white">
                  {tUi("top_12_meta_db_legends_3vm9yac")}
                </h2>
                <p className="text-xs text-zinc-400">{legendsSeason.title}</p>
              </div>
              <Link
                href="/legends"
                className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-zinc-950 hover:bg-amber-300"
              >
                {tUi("ouvrir_qg_legends_3bfoj63")}
              </Link>
            </div>

            {filteredLegends.length === 0 ? (
              <p className="text-xs text-zinc-400 animate-pulse">
                {tUi("calcul_automatique_du_top__3v7wvre")}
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
                          ? "border-amber-400/75 shadow-[0_0_16px_rgba(251,191,36,0.22)]"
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
                            idx === 0 ? "bg-amber-400 text-zinc-950" : "bg-black/80 text-amber-300"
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
                  {tUi("meta_celebration_active_au_19x9pi4")}
                </span>
                <h2 className="text-lg sm:text-xl font-black text-white">
                  {tUi("top_12_meta_dokkan_battle_aphi1qo")}
                </h2>
                <p className="text-xs text-zinc-400">{dokkanSeason.title}</p>
              </div>
              <Link
                href="/dokkan"
                className="rounded-xl bg-red-500 px-3.5 py-2 text-xs font-black text-white hover:bg-red-400"
              >
                {tUi("ouvrir_qg_dokkan_kotmfih")}
              </Link>
            </div>

            {filteredDokkan.length === 0 ? (
              <p className="text-xs text-zinc-400 animate-pulse">
                {tUi("calcul_automatique_du_top__2fcbtb8")}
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
                              if (
                                u.fallbackImageUrl &&
                                e.currentTarget.src !== u.fallbackImageUrl
                              ) {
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
                              {tUi("seza_2hcfyqx")}
                            </span>
                          ) : u.ezaAvailable ? (
                            <span className="shrink-0 rounded bg-amber-400 px-1 font-black text-zinc-950">
                              {tUi("eza_vam54m7")}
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

      {/* TAB 5: MATIÈRES DE L'EXAMEN DRAGON BALL */}
      {tab === "exam" && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                {tUi("les_10_matieres_de_l_exame_16ybutd")}
              </h2>
              <p className="text-xs text-zinc-400">{tUi("1_000_questions_sourcees_m_1hzmnzs")}</p>
            </div>
            <Link
              href="/quiz"
              className="inline-flex min-h-10 items-center rounded-xl bg-gradient-to-r from-emerald-400 to-amber-400 px-4 text-xs font-black text-zinc-950 hover:brightness-110"
            >
              {tUi("passer_l_examen_10_2ccfsyt")}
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
                    {subj.questions} {tUi("q_m4cigpq")}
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
            {tUi("tu_cherches_les_classement_svzyd52")}
          </h3>
          <p className="text-xs text-zinc-400">{tUi("le_pantheon_des_guerriers__2qqp6lu")}</p>
        </div>
        <Link
          href="/community"
          className="shrink-0 inline-flex min-h-10 items-center justify-center rounded-xl border border-amber-400/45 bg-amber-500/15 px-4 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25 transition-colors"
        >
          {tUi("ouvrir_le_hub_communaute_1q9t6hn")}
        </Link>
      </section>
    </div>
  );
}
