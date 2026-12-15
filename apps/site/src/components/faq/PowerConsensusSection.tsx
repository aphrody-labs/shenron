// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Info,
  Layers,
  ListOrdered,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import type {
  PowerConsensusSagaId,
  PowerConsensusSagaMeta,
  ResolvedPowerConsensusEntry,
} from "@/lib/power-consensus";

type SagaFilter = "ALL" | PowerConsensusSagaId;
type DisplayMode = "general_list" | "by_saga";

function RankMedallion({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="inline-flex h-8 min-w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-400 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-amber-400/40">
        #1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex h-8 min-w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-200 via-sky-300 to-indigo-300 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-cyan-400/35">
        #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex h-8 min-w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-300 via-amber-400 to-rose-400 px-2 text-xs font-black tabular-nums text-black shadow-md shadow-orange-400/35">
        #3
      </span>
    );
  }
  return (
    <span className="inline-flex h-8 min-w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-2 text-xs font-extrabold tabular-nums text-white/85">
      #{rank}
    </span>
  );
}

function ConsensusPortrait({
  entry,
  saga,
  size = "card",
}: {
  entry: ResolvedPowerConsensusEntry;
  saga: PowerConsensusSagaMeta;
  size?: "card" | "row";
}) {
  const [src, setSrc] = useState<string | null>(entry.imageUrl);
  const [usedFallback, setUsedFallback] = useState(false);

  const originBadge = useMemo(() => {
    if (!usedFallback && entry.imageOrigin === "wiki") {
      return {
        label: "Wiki",
        cls: "border-emerald-400/45 bg-emerald-950/90 text-emerald-200",
      };
    }
    if (entry.imageOrigin === "legends" || entry.tempGameArtLabel === "DB Legends") {
      return {
        label: "Legends · temp.",
        cls: "border-cyan-400/45 bg-cyan-950/90 text-cyan-200",
      };
    }
    if (entry.imageOrigin === "dokkan" || entry.tempGameArtLabel === "Dokkan Battle") {
      return {
        label: "Dokkan · temp.",
        cls: "border-amber-400/45 bg-amber-950/90 text-amber-200",
      };
    }
    return {
      label: "Wiki",
      cls: "border-white/20 bg-black/70 text-white/70",
    };
  }, [entry.imageOrigin, entry.tempGameArtLabel, usedFallback]);

  const dimCls =
    size === "row"
      ? "h-14 w-14 sm:h-16 sm:w-16 rounded-xl"
      : "h-20 w-20 sm:h-24 sm:w-24 rounded-xl";

  const initials = entry.name
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <div className="relative shrink-0">
      <div
        className={`relative overflow-hidden bg-black/75 ring-2 transition ${dimCls} ${saga.ringCls}`}
      >
        {src ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={src}
            alt={`${entry.name} — ${entry.formLabel}`}
            loading="lazy"
            onError={() => {
              if (!usedFallback && entry.fallbackImageUrl && src !== entry.fallbackImageUrl) {
                setUsedFallback(true);
                setSrc(entry.fallbackImageUrl);
              } else {
                setSrc(null);
              }
            }}
            className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center text-sm font-black text-white/80"
            style={{ background: `linear-gradient(135deg, ${saga.accentHex}33, #0b0c12)` }}
          >
            {initials}
          </div>
        )}
        {size === "card" && (
          <span className="absolute left-1 top-1 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] font-black tabular-nums text-white backdrop-blur-sm">
            #{entry.rank}
          </span>
        )}
      </div>
      {size === "card" && (
        <span
          className={`mt-1.5 inline-flex w-full items-center justify-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-tight ${originBadge.cls}`}
          title={
            originBadge.label === "Wiki"
              ? "Portrait issu du Wiki Personnages DBFR"
              : "Visuel temporaire issu de Dokkan Battle / DB Legends en attendant le portrait dédié sur le Wiki"
          }
        >
          {originBadge.label}
        </span>
      )}
    </div>
  );
}

export function PowerConsensusSection({
  entries,
  sagas,
}: {
  entries: ResolvedPowerConsensusEntry[];
  sagas: readonly PowerConsensusSagaMeta[];
}) {
  const [displayMode, setDisplayMode] = useState<DisplayMode>("by_saga");
  const [activeSaga, setActiveSaga] = useState<SagaFilter>("ALL");
  const [search, setSearch] = useState("");
  const [showMethod, setShowMethod] = useState(false);

  const sagaMap = useMemo(() => {
    const map = new Map<PowerConsensusSagaId, PowerConsensusSagaMeta>();
    for (const s of sagas) map.set(s.id, s);
    return map;
  }, [sagas]);

  const wikiCount = useMemo(
    () => entries.filter((e) => e.imageOrigin === "wiki").length,
    [entries],
  );
  const tempArtCount = useMemo(
    () => entries.filter((e) => e.imageOrigin === "dokkan" || e.imageOrigin === "legends").length,
    [entries],
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (activeSaga !== "ALL" && entry.sagaId !== activeSaga) return false;
      if (!q) return true;
      const saga = sagaMap.get(entry.sagaId);
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.formLabel.toLowerCase().includes(q) ||
        entry.justification.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q) ||
        (saga?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [entries, activeSaga, search, sagaMap]);

  const groupedBySaga = useMemo(() => {
    return sagas
      .map((saga) => ({
        saga,
        items: filteredEntries.filter((e) => e.sagaId === saga.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [sagas, filteredEntries]);

  return (
    <section
      id="power-consensus"
      aria-labelledby="power-consensus-heading"
      className="space-y-6"
    >
      {/* Colorful Editorial Consensus Header */}
      <div className="pws-hero-panel rounded-3xl border border-amber-400/35 p-6 sm:p-8">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-gradient-to-r from-amber-400/25 to-orange-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-200">
                <Trophy className="h-3.5 w-3.5 text-amber-300" />
                Consensus Officiel DBFR · Base PWS
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-400/15 px-3 py-1 text-[11px] font-semibold text-cyan-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                100 % Sourcé · Manga, DBS, Daima &amp; Databooks
              </span>
            </div>

            <h1
              id="power-consensus-heading"
              className="text-[clamp(1.8rem,1.2rem+2.4vw,3rem)] font-[900] leading-[1.06] tracking-tight text-white"
            >
              Classement de Puissance Général{" "}
              <span className="bg-gradient-to-r from-amber-300 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
                de l&apos;Œuvre Dragon Ball
              </span>
            </h1>

            <p className="text-sm leading-relaxed text-white/80 sm:text-[0.98rem]">
              Référentiel éditorial établi par Dragon Ball FR pour servir de socle factuel à la
              future section <strong className="font-semibold text-white">Power Scaling (PWS)</strong>{" "}
              et aux débats de la FAQ. Consulte la hiérarchie{" "}
              <strong className="font-semibold text-amber-200">par Saga</strong> ou dans un{" "}
              <strong className="font-semibold text-cyan-200">
                Classement Général unifié en liste
              </strong>{" "}
              rassemblant tous les personnages.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:flex-col lg:items-end">
            <a
              href="#faq-hub"
              className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-400/40 bg-gradient-to-r from-fuchsia-500/20 to-amber-500/20 px-4 py-2.5 text-xs font-bold text-white transition hover:brightness-125"
            >
              <ArrowDown className="h-3.5 w-3.5 text-amber-300" />
              Aller aux Questions &amp; Dossiers FAQ
            </a>
            <button
              type="button"
              onClick={() => setShowMethod((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/15 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25"
            >
              <Scale className="h-3.5 w-3.5" />
              Méthodologie &amp; Sources
              {showMethod ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Vibrant telemetry strip */}
        <div className="relative z-10 mt-6 grid grid-cols-2 gap-2.5 border-t border-white/15 pt-5 sm:grid-cols-4">
          <div className="rounded-xl border border-amber-400/25 bg-gradient-to-br from-amber-400/12 to-black/45 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-amber-200/75">
              Profils classés
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-white">
              {entries.length}{" "}
              <span className="text-xs font-medium text-white/60">sur {sagas.length} sagas</span>
            </p>
          </div>
          <div className="rounded-xl border border-emerald-400/25 bg-gradient-to-br from-emerald-400/12 to-black/45 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-200/75">
              Portraits Wiki
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-emerald-300">
              {wikiCount}{" "}
              <span className="text-xs font-medium text-white/60">fiches liées</span>
            </p>
          </div>
          <div className="rounded-xl border border-cyan-400/25 bg-gradient-to-br from-cyan-400/12 to-black/45 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-cyan-200/75">
              Visuels temporaires
            </p>
            <p className="mt-0.5 text-lg font-black tabular-nums text-cyan-300">
              {tempArtCount}{" "}
              <span className="text-xs font-medium text-white/60">Dokkan / Legends</span>
            </p>
          </div>
          <div className="rounded-xl border border-fuchsia-400/25 bg-gradient-to-br from-fuchsia-400/12 to-black/45 px-3.5 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-fuchsia-200/75">
              Doctrine canon
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-fuchsia-200">
              Zéro fanon · Zéro filler
            </p>
          </div>
        </div>

        {/* Collapsible Methodology & Sources Panel */}
        {showMethod && (
          <div className="relative z-10 mt-5 grid gap-4 rounded-2xl border border-white/15 bg-black/60 p-5 text-xs leading-relaxed text-white/80 backdrop-blur-md md:grid-cols-3">
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                1. Hiérarchie des sources
              </p>
              <p>
                <strong className="text-white">Canon Absolu :</strong> les 42 tomes du manga
                original d&apos;Akira Toriyama priment sur toute adaptation.{" "}
                <strong className="text-white">Canon Supervisé :</strong> manga DBS, films{" "}
                <em>Broly</em> / <em>Super Hero</em> et <em>Dragon Ball Daima</em>.{" "}
                <strong className="text-white">Extensions :</strong> <em>Daizenshuu 7</em> et{" "}
                <em>Super Exciting Guide</em>.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-cyan-300">
                <Scale className="h-3.5 w-3.5" />
                2. Règles du consensus PWS
              </p>
              <p>
                Les puissances chiffrées ne sont affichées que lorsqu&apos;elles existent
                officiellement dans le manga ou les databooks (ex. Goku SSJ Namek à 150 000 000).
                Au-delà de Namek, le classement s&apos;appuie sur les combats directs et les
                déclarations canoniques explicites.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-emerald-300">
                <Info className="h-3.5 w-3.5" />
                3. Portraits Wiki &amp; visuels temporaires
              </p>
              <p>
                Chaque entrée renvoie vers sa fiche du Wiki Personnages DBFR. Pour les formes
                spécifiques sans portrait dédié encore ajouté sur le wiki (ex. Gohan Beast, Goku
                SSJ4 Daima, Roi Gomah Troisième Œil), un visuel officiel vérifié{" "}
                <em>Dokkan Battle</em> ou <em>DB Legends</em> est affiché temporairement.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Primary Mode Switcher (Par Saga vs Classement Général Liste) + Search */}
      <div className="space-y-3 rounded-2xl border border-white/12 bg-gradient-to-r from-white/[0.04] via-white/[0.025] to-white/[0.04] p-4 backdrop-blur-md">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Two clear prominent view buttons */}
          <div className="inline-flex w-full rounded-xl border border-white/15 bg-black/50 p-1 lg:w-auto">
            <button
              type="button"
              onClick={() => setDisplayMode("by_saga")}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-extrabold transition lg:flex-initial ${
                displayMode === "by_saga"
                  ? "bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-black shadow-md shadow-orange-500/30"
                  : "text-white/70 hover:text-white"
              }`}
            >
              <Layers className="h-4 w-4" />
              Strates par Saga ({sagas.length})
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode("general_list")}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-extrabold transition lg:flex-initial ${
                displayMode === "general_list"
                  ? "bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 text-black shadow-md shadow-cyan-500/30"
                  : "text-white/70 hover:text-white"
              }`}
            >
              <ListOrdered className="h-4 w-4" />
              Classement Général · Liste ({entries.length})
            </button>
          </div>

          <div className="relative flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un personnage, une saga..."
              aria-label="Filtrer le classement de puissance"
              className="w-full rounded-xl border border-white/15 bg-black/45 py-2 pl-9 pr-3 text-xs text-white placeholder:text-white/45 focus:border-cyan-400/70 focus:outline-none"
            />
          </div>
        </div>

        {/* Colorful Saga Filter Strip */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setActiveSaga("ALL")}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              activeSaga === "ALL"
                ? "border-amber-300 bg-gradient-to-r from-amber-400 to-orange-400 text-black shadow-sm"
                : "border-white/12 bg-white/[0.03] text-white/70 hover:border-white/30 hover:text-white"
            }`}
          >
            Toutes les Sagas ({entries.length})
          </button>
          {sagas.map((saga) => {
            const count = entries.filter((e) => e.sagaId === saga.id).length;
            const active = activeSaga === saga.id;
            return (
              <button
                key={saga.id}
                type="button"
                onClick={() => setActiveSaga(saga.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? `${saga.pillCls} border-transparent shadow-sm`
                    : "border-white/12 bg-white/[0.03] text-white/75 hover:border-white/30 hover:text-white"
                }`}
              >
                {!active && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: saga.accentHex }}
                    aria-hidden="true"
                  />
                )}
                {saga.shortLabel}
                <span className="text-[11px] opacity-70">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Area */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center">
          <p className="text-sm font-semibold text-white">
            Aucun personnage ne correspond à ce filtre.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveSaga("ALL");
              setSearch("");
            }}
            className="mt-3 rounded-lg border border-amber-400/40 bg-amber-400/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : displayMode === "general_list" ? (
        /* ── UNIFIED GENERAL RANKING LIST (ALL CHARACTERS TOGETHER) ── */
        <div className="overflow-hidden rounded-3xl border border-cyan-400/30 bg-black/45 shadow-2xl">
          <div className="flex flex-col gap-1 border-b border-white/12 bg-gradient-to-r from-cyan-500/20 via-violet-500/15 to-amber-500/15 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-black text-white sm:text-lg">
                Classement Général Unifié — Tous les personnages ({filteredEntries.length})
              </h2>
              <p className="text-xs text-white/70">
                Vue globale continue du rang #1 au rang #{entries.length}, toutes sagas confondues.
              </p>
            </div>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-cyan-300/40 bg-cyan-400/15 px-3 py-1 text-[11px] font-bold text-cyan-200">
              <ListOrdered className="h-3.5 w-3.5" />
              Ordre canonique décroissant
            </span>
          </div>

          <ol className="divide-y divide-white/8">
            {filteredEntries.map((entry) => {
              const saga = sagaMap.get(entry.sagaId)!;
              return (
                <li
                  key={entry.id}
                  className="pws-list-row group flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                  style={{ borderLeft: `4px solid ${saga.accentHex}` }}
                >
                  {/* Rank + Portrait + Identity */}
                  <div className="flex items-center gap-3 sm:w-80 sm:shrink-0">
                    <RankMedallion rank={entry.rank} />
                    <ConsensusPortrait entry={entry} saga={saga} size="row" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold text-white group-hover:text-amber-300 sm:text-[0.95rem]">
                        {entry.name}
                      </p>
                      <p className="truncate text-xs font-medium text-white/70">
                        {entry.formLabel}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${saga.tagCls}`}
                        >
                          {saga.shortLabel}
                        </span>
                        {entry.officialPowerNote && (
                          <span className="inline-flex items-center rounded-md border border-emerald-400/40 bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-emerald-200">
                            {entry.officialPowerNote}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Justification + Source */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs leading-relaxed text-white/80">
                      {entry.justification}
                    </p>
                    <p className="flex items-center gap-1.5 text-[11px] text-white/50">
                      <BookOpen className="h-3 w-3 shrink-0 text-amber-300/85" />
                      <span className="truncate">{entry.source}</span>
                    </p>
                  </div>

                  {/* Origin pill + Wiki Link */}
                  <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end sm:shrink-0">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                        entry.imageOrigin === "wiki"
                          ? "border-emerald-400/40 bg-emerald-950/80 text-emerald-200"
                          : entry.imageOrigin === "legends"
                            ? "border-cyan-400/40 bg-cyan-950/80 text-cyan-200"
                            : "border-amber-400/40 bg-amber-950/80 text-amber-200"
                      }`}
                    >
                      {entry.imageOrigin === "wiki"
                        ? "Portrait Wiki"
                        : entry.imageOrigin === "legends"
                          ? "Legends · temp."
                          : "Dokkan · temp."}
                    </span>
                    <Link
                      href={`/wiki/characters/${entry.wikiSlug}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white transition hover:border-amber-400/60 hover:bg-amber-400/20 hover:text-amber-200"
                    >
                      Fiche Wiki
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        /* ── STRATA BY SAGA (COLORFUL CARDS) ── */
        <div className="space-y-8">
          {groupedBySaga.map(({ saga, items }) => (
            <div key={saga.id} className="space-y-4">
              {/* Vibrant Saga Banner */}
              <div
                className={`flex flex-col gap-2 rounded-2xl border bg-gradient-to-r px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between ${saga.bannerCls}`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex shrink-0 items-center rounded-xl px-3 py-1 text-xs font-black uppercase tracking-wider ${saga.pillCls}`}
                  >
                    {saga.shortLabel}
                  </span>
                  <div>
                    <h2 className="text-sm font-black text-white sm:text-base">{saga.title}</h2>
                    <p className="text-xs text-white/75">{saga.subtitle}</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-white/15 bg-black/35 px-3 py-1 text-xs font-bold tabular-nums text-white/85">
                  {items.length} {items.length > 1 ? "personnages" : "personnage"}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((entry) => (
                  <article
                    key={entry.id}
                    className="pws-card group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 p-4 hover:border-white/30"
                    style={{ borderTop: `3px solid ${saga.accentHex}` }}
                  >
                    <div className="flex items-start gap-3.5">
                      <ConsensusPortrait entry={entry} saga={saga} size="card" />

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div>
                          <h3 className="truncate text-base font-extrabold leading-tight text-white group-hover:text-amber-300">
                            {entry.name}
                          </h3>
                          <p
                            className="mt-0.5 text-xs font-semibold"
                            style={{ color: saga.accentHex }}
                          >
                            {entry.formLabel}
                          </p>
                        </div>

                        {entry.officialPowerNote && (
                          <span className="inline-flex items-center rounded-md border border-emerald-400/40 bg-emerald-400/15 px-2 py-0.5 text-[11px] font-bold tabular-nums text-emerald-200">
                            {entry.officialPowerNote}
                          </span>
                        )}

                        <p className="text-xs leading-relaxed text-white/75">
                          {entry.justification}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                      <p
                        className="flex min-w-0 items-center gap-1.5 truncate text-[11px] text-white/55"
                        title={entry.source}
                      >
                        <BookOpen className="h-3 w-3 shrink-0 text-amber-300/85" />
                        <span className="truncate">{entry.source}</span>
                      </p>
                      <Link
                        href={`/wiki/characters/${entry.wikiSlug}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-bold text-white transition hover:border-amber-400/60 hover:bg-amber-400/20 hover:text-amber-200"
                      >
                        Fiche Wiki
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
