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
  LayoutGrid,
  List,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import type {
  PowerConsensusTierMeta,
  ResolvedPowerConsensusEntry,
} from "@/lib/power-consensus";

type TierFilter = "ALL" | PowerConsensusTierMeta["id"];

const TIER_SHORT_LABELS: Record<PowerConsensusTierMeta["id"], string> = {
  "S+": "S+ · Divin",
  S: "S · Sommet DBS",
  A: "A · Multivers",
  B: "B · Daima",
  C: "C · Saga Buu",
  D: "D · Classique",
};

const TIER_RING_CLS: Record<PowerConsensusTierMeta["id"], string> = {
  "S+": "ring-amber-400/50 group-hover:ring-amber-300",
  S: "ring-cyan-400/50 group-hover:ring-cyan-300",
  A: "ring-purple-400/50 group-hover:ring-purple-300",
  B: "ring-rose-400/50 group-hover:ring-rose-300",
  C: "ring-orange-400/50 group-hover:ring-orange-300",
  D: "ring-emerald-400/50 group-hover:ring-emerald-300",
};

function ConsensusPortrait({ entry }: { entry: ResolvedPowerConsensusEntry }) {
  const [src, setSrc] = useState(entry.imageUrl);
  const [usedFallback, setUsedFallback] = useState(false);

  const originBadge = useMemo(() => {
    if (!usedFallback && entry.imageOrigin === "wiki") {
      return {
        label: "Wiki",
        cls: "border-emerald-400/40 bg-emerald-950/90 text-emerald-200",
      };
    }
    if (entry.imageOrigin === "legends" || entry.tempGameArtLabel === "DB Legends") {
      return {
        label: "Legends · temp.",
        cls: "border-cyan-400/40 bg-cyan-950/90 text-cyan-200",
      };
    }
    return {
      label: "Dokkan · temp.",
      cls: "border-amber-400/40 bg-amber-950/90 text-amber-200",
    };
  }, [entry.imageOrigin, entry.tempGameArtLabel, usedFallback]);

  return (
    <div className="relative shrink-0">
      <div
        className={`relative h-20 w-20 overflow-hidden rounded-xl bg-black/70 ring-1 transition sm:h-24 sm:w-24 ${TIER_RING_CLS[entry.tier]}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`${entry.name} — ${entry.formLabel}`}
          loading="lazy"
          onError={() => {
            if (!usedFallback && src !== entry.fallbackImageUrl) {
              setUsedFallback(true);
              setSrc(entry.fallbackImageUrl);
            }
          }}
          className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
        />
        <span className="absolute left-1 top-1 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-white backdrop-blur-sm">
          #{entry.rank}
        </span>
      </div>
      <span
        className={`mt-1.5 inline-flex w-full items-center justify-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-tight ${originBadge.cls}`}
        title={
          originBadge.label === "Wiki"
            ? "Portrait officiel issu du Wiki Personnages DBFR"
            : "Visuel temporaire issu de Dokkan Battle / DB Legends en attendant le portrait dédié sur le Wiki"
        }
      >
        {originBadge.label}
      </span>
    </div>
  );
}

export function PowerConsensusSection({
  entries,
  tiers,
}: {
  entries: ResolvedPowerConsensusEntry[];
  tiers: readonly PowerConsensusTierMeta[];
}) {
  const [activeTier, setActiveTier] = useState<TierFilter>("ALL");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "compact">("cards");
  const [showMethod, setShowMethod] = useState(false);

  const wikiCount = useMemo(
    () => entries.filter((e) => e.imageOrigin === "wiki").length,
    [entries],
  );
  const tempArtCount = entries.length - wikiCount;

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (activeTier !== "ALL" && entry.tier !== activeTier) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.formLabel.toLowerCase().includes(q) ||
        entry.justification.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q)
      );
    });
  }, [entries, activeTier, search]);

  const groupedByTier = useMemo(() => {
    return tiers
      .map((tier) => ({
        tier,
        items: filteredEntries.filter((e) => e.tier === tier.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [tiers, filteredEntries]);

  return (
    <section
      id="power-consensus"
      aria-labelledby="power-consensus-heading"
      className="space-y-6"
    >
      {/* Editorial Consensus Header */}
      <div className="pws-hero-panel rounded-3xl border border-amber-400/25 p-6 sm:p-8">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300">
                <Trophy className="h-3.5 w-3.5" />
                Consensus DBFR · Socle PWS
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-[11px] font-semibold text-cyan-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                100 % Sourcé · Manga, DBS, Daima &amp; Databooks
              </span>
            </div>

            <h1
              id="power-consensus-heading"
              className="text-[clamp(1.75rem,1.15rem+2.4vw,2.9rem)] font-[850] leading-[1.06] tracking-tight text-white"
            >
              Classement de Puissance Général{" "}
              <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-cyan-300 bg-clip-text text-transparent">
                de l&apos;Œuvre Dragon Ball
              </span>
            </h1>

            <p className="text-sm leading-relaxed text-white/75 sm:text-[0.98rem]">
              Référentiel éditorial établi par Dragon Ball FR pour servir de base factuelle à la
              future section <strong className="font-semibold text-white">Power Scaling (PWS)</strong>{" "}
              et aux débats de la FAQ. Chaque placement repose exclusivement sur les 42 tomes du
              manga original, le manga et les films supervisés{" "}
              <em className="not-italic text-white/90">Dragon Ball Super</em>,{" "}
              <em className="not-italic text-white/90">Dragon Ball Daima</em> et les databooks
              officiels.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:flex-col lg:items-end">
            <a
              href="#faq-hub"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-white transition hover:border-amber-400/50 hover:bg-amber-400/10"
            >
              <ArrowDown className="h-3.5 w-3.5 text-amber-300" />
              Aller aux Questions &amp; Dossiers FAQ
            </a>
            <button
              type="button"
              onClick={() => setShowMethod((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/20"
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

        {/* Compact telemetry strip */}
        <div className="relative z-10 mt-6 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-5 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-white/45">Profils classés</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-white">
              {entries.length}{" "}
              <span className="text-xs font-medium text-white/50">sur {tiers.length} strates</span>
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-white/45">Portraits Wiki</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-emerald-300">
              {wikiCount}{" "}
              <span className="text-xs font-medium text-white/50">fiches liées</span>
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-white/45">Visuels temporaires</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-amber-300">
              {tempArtCount}{" "}
              <span className="text-xs font-medium text-white/50">Dokkan / Legends</span>
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-white/45">Doctrine canon</p>
            <p className="mt-0.5 text-sm font-bold text-cyan-200">Zéro fanon · Zéro filler</p>
          </div>
        </div>

        {/* Collapsible Methodology & Sources Panel */}
        {showMethod && (
          <div className="relative z-10 mt-5 grid gap-4 rounded-2xl border border-white/12 bg-black/55 p-5 text-xs leading-relaxed text-white/75 backdrop-blur-md md:grid-cols-3">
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
                Au-delà de Namek, l&apos;ordre s&apos;appuie sur les combats directs, les
                déclarations explicites et les comparaisons entre personnages.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-emerald-300">
                <Info className="h-3.5 w-3.5" />
                3. Portraits Wiki &amp; visuels temporaires
              </p>
              <p>
                Chaque entrée renvoie directement vers la fiche du Wiki Personnages DBFR. Pour les
                transformations récentes ou variantes sans portrait personnalisé encore ajouté, un
                visuel officiel <em>Dokkan Battle</em> ou <em>Dragon Ball Legends</em> est utilisé à
                titre temporaire afin de faciliter le repérage visuel.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Controls Bar: Tier Pills + Search + View Switch */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.025] p-3.5 backdrop-blur-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          <button
            type="button"
            onClick={() => setActiveTier("ALL")}
            className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              activeTier === "ALL"
                ? "border-amber-400/60 bg-amber-400/20 text-amber-200"
                : "border-white/10 bg-white/[0.02] text-white/65 hover:border-white/25 hover:text-white"
            }`}
          >
            Toutes ({entries.length})
          </button>
          {tiers.map((tier) => {
            const count = entries.filter((e) => e.tier === tier.id).length;
            const active = activeTier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setActiveTier(tier.id)}
                className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-amber-400/60 bg-amber-400/20 text-amber-200"
                    : "border-white/10 bg-white/[0.02] text-white/65 hover:border-white/25 hover:text-white"
                }`}
              >
                {TIER_SHORT_LABELS[tier.id]}{" "}
                <span className="text-[11px] opacity-60">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 lg:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer un personnage, une forme..."
              aria-label="Filtrer le classement de puissance"
              className="w-full rounded-xl border border-white/12 bg-black/40 py-2 pl-9 pr-3 text-xs text-white placeholder:text-white/40 focus:border-amber-400/60 focus:outline-none"
            />
          </div>

          <div className="inline-flex shrink-0 rounded-xl border border-white/12 bg-black/40 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-label="Vue en cartes détaillées"
              className={`rounded-lg p-1.5 transition ${
                viewMode === "cards"
                  ? "bg-amber-400 text-black"
                  : "text-white/55 hover:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("compact")}
              aria-label="Vue compacte en liste"
              className={`rounded-lg p-1.5 transition ${
                viewMode === "compact"
                  ? "bg-amber-400 text-black"
                  : "text-white/55 hover:text-white"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tier Groups */}
      {groupedByTier.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center">
          <p className="text-sm font-semibold text-white">
            Aucun personnage ne correspond à ce filtre.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTier("ALL");
              setSearch("");
            }}
            className="mt-3 rounded-lg border border-amber-400/40 bg-amber-400/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="space-y-7">
          {groupedByTier.map(({ tier, items }) => (
            <div key={tier.id} className="space-y-3.5">
              {/* Tier Banner */}
              <div
                className={`flex flex-col gap-1 rounded-2xl border bg-gradient-to-r px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${tier.accent}`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex h-8 min-w-10 items-center justify-center rounded-lg px-2 text-sm font-black tracking-tight ${tier.badgeCls}`}
                  >
                    {tier.id}
                  </span>
                  <div>
                    <h2 className="text-sm font-extrabold text-white sm:text-base">
                      {tier.title}
                    </h2>
                    <p className="text-xs text-white/65">{tier.subtitle}</p>
                  </div>
                </div>
                <span className="text-xs font-semibold tabular-nums text-white/55">
                  {items.length} {items.length > 1 ? "entrées" : "entrée"}
                </span>
              </div>

              {viewMode === "cards" ? (
                <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                  {items.map((entry) => (
                    <article
                      key={entry.id}
                      className="pws-card group flex flex-col justify-between rounded-2xl border border-white/10 p-4 hover:border-amber-400/40"
                    >
                      <div className="flex items-start gap-3.5">
                        <ConsensusPortrait entry={entry} />

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate text-base font-extrabold leading-tight text-white group-hover:text-amber-300">
                                {entry.name}
                              </h3>
                              <p className="mt-0.5 text-xs font-medium text-amber-200/85">
                                {entry.formLabel}
                              </p>
                            </div>
                          </div>

                          {entry.officialPowerNote && (
                            <span className="inline-flex items-center rounded-md border border-emerald-400/35 bg-emerald-400/12 px-2 py-0.5 text-[11px] font-bold tabular-nums text-emerald-200">
                              {entry.officialPowerNote}
                            </span>
                          )}

                          <p className="text-xs leading-relaxed text-white/70">
                            {entry.justification}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                        <p
                          className="flex min-w-0 items-center gap-1.5 truncate text-[11px] text-white/50"
                          title={entry.source}
                        >
                          <BookOpen className="h-3 w-3 shrink-0 text-amber-300/80" />
                          <span className="truncate">{entry.source}</span>
                        </p>
                        <Link
                          href={`/wiki/characters/${entry.wikiSlug}`}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-white/85 transition hover:border-amber-400/50 hover:bg-amber-400/15 hover:text-amber-200"
                        >
                          Fiche Wiki
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/35">
                  <div className="divide-y divide-white/8">
                    {items.map((entry) => (
                      <div
                        key={entry.id}
                        className="group flex flex-col gap-3 px-4 py-3 transition hover:bg-white/[0.03] sm:flex-row sm:items-center"
                      >
                        <div className="flex items-center gap-3 sm:w-72 sm:shrink-0">
                          <span className="w-8 text-xs font-extrabold tabular-nums text-white/45">
                            #{entry.rank}
                          </span>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={entry.imageUrl}
                            alt={entry.name}
                            loading="lazy"
                            onError={(ev) => {
                              const img = ev.currentTarget;
                              if (img.src !== entry.fallbackImageUrl) {
                                img.src = entry.fallbackImageUrl;
                              }
                            }}
                            className="h-11 w-11 shrink-0 rounded-lg object-cover object-top ring-1 ring-white/15"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-white group-hover:text-amber-300">
                              {entry.name}
                            </p>
                            <p className="truncate text-[11px] text-amber-200/80">
                              {entry.formLabel}
                            </p>
                          </div>
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-xs leading-relaxed text-white/75">
                            {entry.justification}
                          </p>
                          <p className="flex items-center gap-1.5 text-[11px] text-white/45">
                            <BookOpen className="h-3 w-3 shrink-0 text-amber-300/70" />
                            <span>{entry.source}</span>
                            {entry.officialPowerNote && (
                              <span className="ml-1 rounded bg-emerald-400/15 px-1.5 py-0.5 font-semibold text-emerald-200">
                                {entry.officialPowerNote}
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 sm:shrink-0">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                              entry.imageOrigin === "wiki"
                                ? "border-emerald-400/35 bg-emerald-950/70 text-emerald-200"
                                : entry.imageOrigin === "legends"
                                  ? "border-cyan-400/35 bg-cyan-950/70 text-cyan-200"
                                  : "border-amber-400/35 bg-amber-950/70 text-amber-200"
                            }`}
                          >
                            {entry.imageOrigin === "wiki"
                              ? "Wiki"
                              : entry.imageOrigin === "legends"
                                ? "Legends · temp."
                                : "Dokkan · temp."}
                          </span>
                          <Link
                            href={`/wiki/characters/${entry.wikiSlug}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-white/85 transition hover:border-amber-400/50 hover:text-amber-200"
                          >
                            Wiki
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
