// SPDX-License-Identifier: Apache-2.0
"use client";

import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import {
  Croix,
  DragonBall,
  DragonRadar,
  Eclair,
  Etincelle,
  Flamme,
  LienExterne,
  Recherche,
  Scouter,
} from "@aphrody/shenron-ui/icones";
import { CanonicalEscalationChart } from "@/components/wiki/CanonicalEscalationChart";
import { PowerMultiplierSimulator } from "@/components/wiki/PowerMultiplierSimulator";
import { PowerDuelDrawer, ScouterDetailModal } from "@/components/wiki/PowerScouterOverlays";
import type { PowerLevel } from "@/lib/db-universe";
import {
  chronologicalSortKey,
  classifyPowerEra,
  isKiriReading,
  isUnfathomableReading,
  POWER_ERA_ORDER,
  type CanonicalMultiplierOption,
  type PowerEraId,
} from "@/lib/power-level-analytics";
import { parseInlineWikiLinks, warriorMonogram } from "@/lib/power-level-links";
import { CHARACTER_CANONICAL_SLUGS } from "@/lib/wiki-slugs";
import { isPathPublic, type AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

/** Source kind -> catalogue key under `wikiPower.table.sources`. */
const SOURCE_KEYS: Record<string, string> = {
  ALL: "all",
  scouter_manga: "scouterManga",
  daizenshuu_7: "daizenshuu7",
  seg_story: "segStory",
  kiri_babidi: "kiriBabidi",
  wsj_1989: "wsj1989",
  v_jump: "vJump",
  pamphlet_carddass: "pamphletCarddass",
  anime_special: "animeSpecial",
  game_sbtk: "gameSbtk",
  game_sagas: "gameSagas",
  estimation: "estimation",
  databook: "databook",
  manga: "manga",
};

type CanonFilter = "all" | "canon" | "derived";
type SortMode = "desc" | "asc" | "chrono";
type EraFilter = "all" | PowerEraId;

export type PowerLevelRow = PowerLevel & { image?: string | null };

function sortWeight(p: PowerLevelRow): number {
  if (p.battle_power != null) return p.battle_power;
  if (isUnfathomableReading(p)) return Number.MAX_SAFE_INTEGER;
  return 0;
}

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function powerValueTone(p: PowerLevelRow, isUnfathomable: boolean, isKiri: boolean): string {
  if (isUnfathomable) return "text-fuchsia-200";
  if (isKiri) return "text-purple-300";
  const bp = p.battle_power ?? 0;
  if (bp >= 100_000_000) return "text-amber-300";
  if (bp >= 1_000_000) return "text-orange-300";
  return "text-emerald-300";
}

function powerBarGradient(p: PowerLevelRow, isUnfathomable: boolean, isKiri: boolean): string {
  if (isUnfathomable) {
    return "bg-gradient-to-r from-fuchsia-500 via-purple-400 to-amber-300 shadow-[0_0_12px_rgba(217,70,239,0.45)]";
  }
  if (isKiri) {
    return "bg-gradient-to-r from-purple-500 to-fuchsia-400 shadow-[0_0_10px_rgba(168,85,247,0.35)]";
  }
  const bp = p.battle_power ?? 0;
  if (bp >= 100_000_000) {
    return "bg-gradient-to-r from-dbz-orange via-amber-400 to-yellow-200 shadow-[0_0_10px_rgba(251,191,36,0.35)]";
  }
  if (bp >= 1_000_000) {
    return "bg-gradient-to-r from-orange-500 to-amber-400";
  }
  return "bg-gradient-to-r from-emerald-500 to-lime-300";
}

function RichWikiText({
  text,
  ouvert,
  linkTitle,
}: {
  text: string;
  ouvert: (href: string) => boolean;
  linkTitle: (label: string) => string;
}) {
  const segments = parseInlineWikiLinks(text);
  return (
    <>
      {segments.map((seg) => {
        if (seg.kind === "text") {
          return <span key={seg.key}>{seg.text}</span>;
        }
        if (ouvert(seg.href)) {
          return (
            <Link
              key={seg.key}
              href={seg.href}
              title={linkTitle(seg.label)}
              className="inline-flex items-baseline gap-1 font-medium text-dbz-blue-light underline decoration-white/25 underline-offset-2 transition-colors hover:text-dbz-orange hover:decoration-dbz-orange"
            >
              <span>{seg.label}</span>
              <LienExterne
                size={11}
                className="inline shrink-0 self-center opacity-70"
                aria-hidden
              />
            </Link>
          );
        }
        return <span key={seg.key}>{seg.label}</span>;
      })}
    </>
  );
}

function WarriorPortrait({
  row,
  isKiri,
  isUnfathomable,
}: {
  row: PowerLevelRow;
  isKiri: boolean;
  isUnfathomable: boolean;
}) {
  const frameTone = isUnfathomable
    ? "border-fuchsia-400/35 bg-gradient-to-br from-fuchsia-950/60 via-zinc-950 to-purple-950/40"
    : isKiri
      ? "border-purple-400/30 bg-gradient-to-br from-purple-950/50 via-zinc-950 to-black"
      : row.canon
        ? "border-emerald-400/25 bg-gradient-to-br from-emerald-950/40 via-zinc-950 to-black"
        : "border-white/12 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black";

  if (row.image) {
    return (
      <div
        className={`relative flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-xl border ${frameTone} p-1`}
      >
        <img
          src={row.image}
          alt={row.form ? `${row.character_name} — ${row.form}` : row.character_name}
          loading="lazy"
          className="h-full w-full object-contain object-center"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden
      className={`relative flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-xl border ${frameTone}`}
    >
      <span className="toriyama-halftone pointer-events-none absolute inset-0 opacity-20" />
      <span className="relative font-scouter text-sm font-extrabold tracking-wider text-white/70">
        {warriorMonogram(row.character_name)}
      </span>
    </div>
  );
}

/** `access`: resolved launch snapshot from the server page (see `ClientGatedWrap`). */
export function PowerLevelsTable({
  powers,
  access,
}: {
  powers: PowerLevelRow[];
  access?: AccessSnapshot | null;
}) {
  const t = useTranslations("wikiExplorer.list");
  const tp = useTranslations("wikiPower.table");
  const format = useFormatter();

  const sourceLabel = (kind: string) => {
    const key = SOURCE_KEYS[kind];
    return key ? tp(`sources.${key}`) : kind;
  };
  const ouvert = (href: string) => !access || isPathPublic(href, access);

  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [canonFilter, setCanonFilter] = useState<CanonFilter>("all");
  const [eraFilter, setEraFilter] = useState<EraFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("desc");

  // Interactive simulator state
  const [simBase, setSimBase] = useState<number>(3_000_000);
  const [simMultiplier, setSimMultiplier] = useState<CanonicalMultiplierOption["id"]>("ssj1");

  // Interactive 1v1 duel & Scouter modal state
  const [duelIds, setDuelIds] = useState<number[]>([]);
  const [inspectedRow, setInspectedRow] = useState<PowerLevelRow | null>(null);

  const { maxLogBp, maxKiri, sourceCounts, availableSources, eraCounts } = useMemo(() => {
    let maxBp = 1;
    let maxK = 3000;
    const sCounts = new Map<string, number>();
    const eCounts = new Map<PowerEraId, number>();

    for (const p of powers) {
      sCounts.set(p.source_kind, (sCounts.get(p.source_kind) ?? 0) + 1);
      const era = classifyPowerEra(
        p.saga_name,
        p.source_kind,
        `${p.character_name} ${p.form ?? ""}`,
      );
      eCounts.set(era, (eCounts.get(era) ?? 0) + 1);
      if (p.battle_power == null || p.battle_power <= 0) continue;
      if (isKiriReading(p)) {
        if (p.battle_power > maxK) maxK = p.battle_power;
      } else if (p.battle_power > maxBp) {
        maxBp = p.battle_power;
      }
    }

    const orderedKnown = Object.keys(SOURCE_KEYS).filter(
      (k) => k === "ALL" || (sCounts.get(k) ?? 0) > 0,
    );
    const extras = [...sCounts.keys()].filter((k) => !(k in SOURCE_KEYS));

    return {
      maxLogBp: Math.max(Math.log10(maxBp), 9.3),
      maxKiri: maxK,
      sourceCounts: sCounts,
      availableSources: [...orderedKnown, ...extras],
      eraCounts: eCounts,
    };
  }, [powers]);

  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    const qCompact = q.replace(/\s+/g, "");
    const list = powers.filter((p) => {
      if (canonFilter === "canon" && !p.canon) return false;
      if (canonFilter === "derived" && p.canon) return false;
      if (
        eraFilter !== "all" &&
        classifyPowerEra(p.saga_name, p.source_kind, `${p.character_name} ${p.form ?? ""}`) !==
          eraFilter
      ) {
        return false;
      }
      if (sourceFilter !== "ALL" && p.source_kind !== sourceFilter) return false;
      if (!q) return true;

      const haystack = [
        p.character_name,
        p.form,
        p.saga_name,
        p.battle_power_display,
        p.battle_power != null ? String(p.battle_power) : null,
        p.scouter_device,
        p.source_page,
        p.notes,
      ]
        .filter((v): v is string => Boolean(v))
        .map(normalizeSearch);

      return haystack.some(
        (text) =>
          text.includes(q) || (qCompact.length > 0 && text.replace(/\s+/g, "").includes(qCompact)),
      );
    });

    return list.toSorted((a, b) => {
      if (sortMode === "chrono") {
        const diff = chronologicalSortKey(a) - chronologicalSortKey(b);
        if (Math.abs(diff) > 0.0001) return diff;
        return sortWeight(a) - sortWeight(b);
      }
      const valA = sortWeight(a);
      const valB = sortWeight(b);
      return sortMode === "desc" ? valB - valA : valA - valB;
    });
  }, [powers, query, sourceFilter, canonFilter, eraFilter, sortMode]);

  const duelRows = useMemo(
    () =>
      duelIds
        .map((id) => powers.find((p) => p.id === id))
        .filter((row): row is PowerLevelRow => Boolean(row)),
    [duelIds, powers],
  );

  const toggleDuel = (row: PowerLevelRow) => {
    setDuelIds((prev) => {
      if (prev.includes(row.id)) return prev.filter((id) => id !== row.id);
      if (prev.length >= 2) return [prev[1], row.id];
      return [...prev, row.id];
    });
  };

  const hasActiveFilters =
    query.trim().length > 0 ||
    sourceFilter !== "ALL" ||
    canonFilter !== "all" ||
    eraFilter !== "all";

  const resetAllFilters = () => {
    setQuery("");
    setSourceFilter("ALL");
    setCanonFilter("all");
    setEraFilter("all");
  };

  const activateSimulatorPreset = (
    multId: CanonicalMultiplierOption["id"],
    recommendedBase: number,
  ) => {
    setSimBase(recommendedBase);
    setSimMultiplier(multId);
    const el = document.getElementById("simulateur-multiplicateurs");
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const multiplierCards = [
    {
      id: "oozaru",
      label: tp("oozaruLabel"),
      factor: tp("oozaruFactor"),
      value: tp("oozaruValue"),
      text: tp("oozaruText"),
      pct: 28,
      simPreset: { multId: "oozaru" as const, base: 18_000 },
      icon: <DragonBall size={15} />,
      topBar: "from-amber-500 to-orange-400",
      borderHover: "hover:border-amber-400/45",
      accentText: "text-amber-400",
      factorText: "text-amber-200",
      iconWrap: "border-amber-400/35 bg-amber-500/12 text-amber-300",
      meterBar: "from-amber-500 to-orange-300",
      glowBg: "from-amber-500/[0.09] via-transparent to-transparent",
    },
    {
      id: "kaioken",
      label: tp("kaiokenLabel"),
      factor: tp("kaiokenFactor"),
      value: tp("kaiokenValue"),
      text: tp("kaiokenText"),
      pct: 42,
      simPreset: { multId: "kaioken20" as const, base: 3_000_000 },
      icon: <Flamme size={15} />,
      topBar: "from-red-500 to-rose-400",
      borderHover: "hover:border-red-400/45",
      accentText: "text-red-400",
      factorText: "text-rose-200",
      iconWrap: "border-red-400/35 bg-red-500/12 text-red-300",
      meterBar: "from-red-500 to-rose-300",
      glowBg: "from-red-500/[0.09] via-transparent to-transparent",
    },
    {
      id: "ssj1",
      label: tp("ssj1Label"),
      factor: tp("ssj1Factor"),
      value: tp("ssj1Value"),
      text: tp("ssj1Text"),
      pct: 62,
      simPreset: { multId: "ssj1" as const, base: 3_000_000 },
      icon: <Eclair size={15} />,
      topBar: "from-yellow-400 to-amber-300",
      borderHover: "hover:border-yellow-400/45",
      accentText: "text-yellow-300",
      factorText: "text-yellow-200",
      iconWrap: "border-yellow-400/35 bg-yellow-400/12 text-yellow-200",
      meterBar: "from-amber-400 to-yellow-200",
      glowBg: "from-yellow-400/[0.09] via-transparent to-transparent",
    },
    {
      id: "ssj23",
      label: tp("ssj23Label"),
      factor: tp("ssj23Factor"),
      value: tp("ssj23Value"),
      text: tp("ssj23Text"),
      pct: 92,
      simPreset: { multId: "ssj3" as const, base: 3_000_000 },
      icon: <Etincelle size={15} />,
      topBar: "from-amber-300 via-yellow-200 to-orange-400",
      borderHover: "hover:border-amber-300/45",
      accentText: "text-amber-300",
      factorText: "text-amber-100",
      iconWrap: "border-amber-300/35 bg-amber-400/12 text-amber-200",
      meterBar: "from-orange-400 via-amber-300 to-yellow-100",
      glowBg: "from-amber-300/[0.09] via-transparent to-transparent",
    },
    {
      id: "kiri",
      label: tp("sources.kiriBabidi"),
      factor: tp("kiriFactor"),
      value: tp("kiriValue"),
      text: tp("kiriText"),
      pct: 72,
      simPreset: null,
      icon: <DragonRadar size={15} />,
      topBar: "from-purple-500 to-fuchsia-400",
      borderHover: "hover:border-purple-400/45",
      accentText: "text-purple-300",
      factorText: "text-fuchsia-200",
      iconWrap: "border-purple-400/35 bg-purple-500/12 text-purple-300",
      meterBar: "from-purple-500 to-fuchsia-300",
      glowBg: "from-purple-500/[0.09] via-transparent to-transparent",
    },
  ];

  const computeBarPct = (p: PowerLevelRow, isUnfathomable: boolean, isKiri: boolean) =>
    isUnfathomable
      ? 100
      : p.battle_power != null && p.battle_power > 0
        ? isKiri
          ? Math.min(100, Math.max(6, (p.battle_power / maxKiri) * 100))
          : Math.min(100, Math.max(4, (Math.log10(p.battle_power) / maxLogBp) * 100))
        : 0;

  const scaleTitle = (p: PowerLevelRow, isUnfathomable: boolean, isKiri: boolean) =>
    isUnfathomable
      ? tp("unfathomableTitle")
      : isKiri
        ? tp("kiriScaleTitle", { value: p.battle_power ?? 0, max: maxKiri })
        : tp("logScaleTitle", {
            max: format.number(Math.pow(10, maxLogBp)),
          });

  return (
    <div className="min-w-0 space-y-6">
      {/* Official Multipliers Grid */}
      <section aria-label={tp("multipliersHeading")} className="min-w-0">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {multiplierCards.map((card) => (
            <article
              key={card.id}
              className={`group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/80 p-4 transition-colors ${card.borderHover}`}
            >
              <div
                aria-hidden
                className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${card.topBar}`}
              />
              <div
                aria-hidden
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${card.glowBg}`}
              />

              <div className="relative space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-scouter text-[10px] font-bold uppercase tracking-[0.14em] ${card.accentText}`}
                  >
                    {card.label}
                  </span>
                  <span
                    aria-hidden
                    className={`inline-flex size-7 shrink-0 items-center justify-center rounded-lg border ${card.iconWrap}`}
                  >
                    {card.icon}
                  </span>
                </div>

                <div>
                  <div
                    className={`font-scouter text-xl font-black tracking-tight tabular-nums whitespace-nowrap sm:text-2xl ${card.factorText}`}
                  >
                    {card.factor}
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-white/65">{card.value}</div>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${card.meterBar}`}
                    style={{ width: `${card.pct}%` }}
                  />
                </div>
              </div>

              <div className="relative mt-3 space-y-2.5">
                <p className="text-[11px] leading-relaxed text-white/65">{card.text}</p>
                {card.simPreset && (
                  <button
                    type="button"
                    onClick={() =>
                      activateSimulatorPreset(card.simPreset.multId, card.simPreset.base)
                    }
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/12 bg-black/50 px-2.5 py-1 font-scouter text-[10px] font-bold uppercase tracking-wider text-white/80 transition-colors hover:border-amber-400/55 hover:text-amber-200"
                  >
                    <Eclair size={11} aria-hidden />
                    <span>{tp("simulator.tryCard")}</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Interactive Canonical Multiplier Simulator */}
      <PowerMultiplierSimulator
        powers={powers}
        baseBp={simBase}
        multiplierId={simMultiplier}
        onBaseChange={setSimBase}
        onMultiplierChange={setSimMultiplier}
        onInspectRow={setInspectedRow}
      />

      {/* Logarithmic Canonical Escalation Curve */}
      <CanonicalEscalationChart powers={powers} onSelectRow={setInspectedRow} />

      {/* Filter & Search Console */}
      <div className="min-w-0 space-y-3.5 rounded-2xl border border-white/12 bg-zinc-950/85 p-4 shadow-md shadow-black/40 sm:p-5">
        {/* Row 1: Full-width search + Canon segment + 3-mode Sort */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Recherche
              size={16}
              aria-hidden
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/45"
            />
            <input
              type="search"
              aria-label={tp("searchLabel")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tp("searchPlaceholder")}
              className="min-h-11 w-full rounded-xl border border-white/12 bg-black/55 py-2.5 pl-10 pr-16 text-sm text-white placeholder-white/40 transition-colors focus:border-dbz-orange focus:outline-none focus:ring-2 focus:ring-dbz-orange/50"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("clear")}
                className="absolute right-1.5 top-1/2 inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-orange-400"
              >
                <Croix size={13} aria-hidden />
                <span>{t("clear")}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Canon / Derived Segmented Filter */}
            <fieldset
              aria-label={tp("canonFilterLabel")}
              className="m-0 inline-flex min-h-11 items-center rounded-xl border border-white/12 bg-black/55 p-1"
            >
              {(
                [
                  { id: "all", label: tp("canonAll") },
                  { id: "canon", label: tp("canonOnly") },
                  { id: "derived", label: tp("derivedOnly") },
                ] as const
              ).map((opt) => {
                const active = canonFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCanonFilter(opt.id)}
                    className={`min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? opt.id === "canon"
                          ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50"
                          : opt.id === "derived"
                            ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/45"
                            : "bg-white/15 text-white"
                        : "text-white/65 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </fieldset>

            {/* 3-Mode Sort Selector */}
            <fieldset
              aria-label={tp("sortModeLabel")}
              className="m-0 inline-flex min-h-11 items-center rounded-xl border border-white/12 bg-black/55 p-1"
            >
              {(
                [
                  { id: "desc", label: tp("sortDesc") },
                  { id: "asc", label: tp("sortAsc") },
                  { id: "chrono", label: tp("sortChrono") },
                ] as const
              ).map((opt) => {
                const active = sortMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSortMode(opt.id)}
                    className={`min-h-9 rounded-lg px-2.5 py-1.5 font-scouter text-xs font-semibold transition-all ${
                      active
                        ? "bg-dbz-orange/25 text-amber-200 ring-1 ring-dbz-orange/60"
                        : "text-white/65 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </fieldset>
          </div>
        </div>

        {/* Row 2: Era / Saga quick pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/8 pt-3">
          <fieldset
            aria-label={tp("eraFilterLabel")}
            className="m-0 flex min-w-0 flex-wrap items-center gap-1.5 border-0 p-0"
          >
            {(["all", ...POWER_ERA_ORDER] as const).map((eraId) => {
              const count = eraId === "all" ? powers.length : (eraCounts.get(eraId) ?? 0);
              if (eraId !== "all" && count === 0) return null;
              const isSelected = eraFilter === eraId;
              return (
                <button
                  key={eraId}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setEraFilter(eraId)}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                    isSelected
                      ? "border-emerald-400/75 bg-emerald-500/20 text-emerald-100"
                      : "border-white/10 bg-black/45 text-white/70 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span>{tp(`eras.${eraId}`)}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-scouter text-[10px] tabular-nums ${
                      isSelected
                        ? "bg-emerald-400 text-black font-bold"
                        : "bg-white/5 text-white/55"
                    }`}
                  >
                    {format.number(count)}
                  </span>
                </button>
              );
            })}
          </fieldset>
        </div>

        {/* Row 3: Active source pills with real counts + live results counter */}
        <div className="flex flex-col gap-3 border-t border-white/8 pt-3 sm:flex-row sm:items-start sm:justify-between">
          <fieldset
            aria-label={tp("sourceFilterLabel")}
            className="m-0 flex min-w-0 flex-wrap items-center gap-1.5 border-0 p-0"
          >
            {availableSources.map((k) => {
              const count = k === "ALL" ? powers.length : (sourceCounts.get(k) ?? 0);
              const isSelected = sourceFilter === k;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSourceFilter(k)}
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                    isSelected
                      ? "border-dbz-orange bg-dbz-orange/20 text-white shadow-sm shadow-orange-950/40"
                      : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25 hover:bg-white/[0.07] hover:text-white"
                  }`}
                >
                  <span>{sourceLabel(k)}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-scouter text-[10px] tabular-nums ${
                      isSelected
                        ? "bg-dbz-orange text-black font-bold"
                        : "bg-black/50 text-white/55"
                    }`}
                  >
                    {format.number(count)}
                  </span>
                </button>
              );
            })}
          </fieldset>

          <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
            <span className="font-scouter text-xs font-semibold tabular-nums text-emerald-300/90">
              {tp("resultsCount", {
                shown: format.number(filtered.length),
                total: format.number(powers.length),
              })}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white/80 transition-colors hover:border-dbz-orange/50 hover:text-white"
              >
                <Croix size={12} aria-hidden />
                <span>{tp("resetFilters")}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Desktop Scouter Table (lg+) */}
      <section
        className="hidden min-w-0 overflow-hidden rounded-2xl border border-white/12 bg-zinc-950/80 shadow-lg shadow-black/40 lg:block"
        aria-label={tp("tableLabel")}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-white/10 bg-black/55 font-scouter text-[11px] font-bold uppercase tracking-[0.14em] text-white/60">
                <th scope="col" className="w-[24%] px-4 py-3.5">
                  {tp("colWarrior")}
                </th>
                <th scope="col" className="w-[13%] px-3 py-3.5">
                  {tp("colPeriod")}
                </th>
                <th scope="col" className="w-[18%] px-3 py-3.5 text-right">
                  {tp("colBattlePower")}
                </th>
                <th scope="col" className="w-[18%] px-3 py-3.5">
                  {tp("colDevice")}
                </th>
                <th scope="col" className="w-[17%] px-3 py-3.5">
                  {tp("colContext")}
                </th>
                <th scope="col" className="w-[10%] px-3 py-3.5 text-right">
                  {tp("colActions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((p) => {
                const isUnfathomable = isUnfathomableReading(p);
                const isKiri = isKiriReading(p);
                const barPct = computeBarPct(p, isUnfathomable, isKiri);
                const charHref = p.character_id
                  ? `/wiki/characters/${CHARACTER_CANONICAL_SLUGS[p.character_id] ?? p.character_id}`
                  : null;
                const duelSlot = duelIds.indexOf(p.id) + 1;

                return (
                  <tr
                    key={p.id}
                    id={`niveau-${p.id}`}
                    className={`group transition-colors ${
                      duelSlot > 0 ? "bg-emerald-500/[0.06]" : "hover:bg-white/[0.035]"
                    }`}
                  >
                    {/* Warrior & Form */}
                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex items-center gap-3">
                        <WarriorPortrait row={p} isKiri={isKiri} isUnfathomable={isUnfathomable} />
                        <div className="min-w-0 flex-1">
                          {charHref && ouvert(charHref) ? (
                            <Link
                              href={charHref}
                              className="block font-bold leading-snug text-white transition-colors hover:text-dbz-orange hover:underline"
                            >
                              {p.character_name}
                            </Link>
                          ) : (
                            <div className="font-bold leading-snug text-white">
                              {p.character_name}
                            </div>
                          )}
                          {p.form && (
                            <div className="mt-0.5 text-xs leading-snug text-amber-300/85">
                              {p.form}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Period / Saga */}
                    <td className="px-3 py-3.5 align-middle">
                      <span className="inline-block rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs leading-snug text-white/75">
                        {p.saga_name ?? tp("classicSaga")}
                      </span>
                    </td>

                    {/* Battle Power + Scouter Gauge */}
                    <td className="px-3 py-3.5 align-middle text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        {isUnfathomable ? (
                          <span className="inline-flex items-center rounded-full border border-fuchsia-400/45 bg-fuchsia-500/15 px-3 py-1 font-scouter text-xs font-bold whitespace-nowrap text-fuchsia-200">
                            {p.battle_power_display}
                          </span>
                        ) : (
                          <div
                            className={`font-scouter text-base font-extrabold tracking-tight tabular-nums whitespace-nowrap ${powerValueTone(p, isUnfathomable, isKiri)}`}
                          >
                            {p.battle_power_display}
                          </div>
                        )}
                        {barPct > 0 && (
                          <div
                            className="relative h-2 w-32 overflow-hidden rounded-full border border-white/10 bg-black/60"
                            title={scaleTitle(p, isUnfathomable, isKiri)}
                          >
                            <div
                              className={`h-full rounded-full transition-all ${powerBarGradient(p, isUnfathomable, isKiri)}`}
                              style={{ width: `${barPct.toFixed(1)}%` }}
                            />
                            <div
                              aria-hidden
                              className="pointer-events-none absolute inset-0 grid grid-cols-4 divide-x divide-black/45"
                            >
                              <span />
                              <span />
                              <span />
                              <span />
                            </div>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Device & Source */}
                    <td className="px-3 py-3.5 align-middle">
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold leading-snug text-white/90">
                          {p.scouter_device ?? tp("measure")}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={
                              p.canon
                                ? "rounded-md border border-emerald-400/35 bg-emerald-500/12 px-1.5 py-0.5 font-scouter text-[10px] font-bold uppercase tracking-wider text-emerald-300"
                                : "rounded-md border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 font-scouter text-[10px] font-bold uppercase tracking-wider text-amber-300/90"
                            }
                          >
                            {p.canon ? tp("badgeCanon") : tp("badgeDerived")}
                          </span>
                          <span className="rounded-md border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-white/70">
                            {sourceLabel(p.source_kind)}
                          </span>
                        </div>
                        {p.source_page && (
                          <div className="text-[11px] leading-relaxed text-white/55">
                            <RichWikiText
                              text={p.source_page}
                              ouvert={ouvert}
                              linkTitle={(label) => tp("sourceLinkTitle", { label })}
                            />
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Context & Quote */}
                    <td className="px-3 py-3.5 align-middle">
                      <div className="text-xs leading-relaxed text-white/75">
                        {p.notes ? (
                          <RichWikiText
                            text={p.notes}
                            ouvert={ouvert}
                            linkTitle={(label) => tp("sourceLinkTitle", { label })}
                          />
                        ) : (
                          "—"
                        )}
                      </div>
                    </td>

                    {/* Scouter Actions (Compare + Inspect) */}
                    <td className="px-3 py-3.5 align-middle text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        <button
                          type="button"
                          aria-pressed={duelSlot > 0}
                          aria-label={tp("compareAria", { name: p.character_name })}
                          onClick={() => toggleDuel(p)}
                          className={`inline-flex min-h-8 items-center justify-center rounded-lg border px-2.5 py-1 font-scouter text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors ${
                            duelSlot > 0
                              ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                              : "border-white/12 bg-white/[0.03] text-white/75 hover:border-emerald-400/50 hover:text-emerald-200"
                          }`}
                        >
                          {duelSlot > 0
                            ? tp("comparePinned", { slot: duelSlot })
                            : tp("compareBtn")}
                        </button>
                        <button
                          type="button"
                          aria-label={tp("inspectAria", { name: p.character_name })}
                          onClick={() => setInspectedRow(p)}
                          className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg border border-white/10 bg-black/45 px-2.5 py-1 font-scouter text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap text-white/70 transition-colors hover:border-amber-400/50 hover:text-amber-200"
                        >
                          <Scouter size={11} aria-hidden />
                          <span>{tp("inspectBtn")}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="p-10 text-center text-sm text-white/55">{tp("empty")}</div>
        )}
      </section>

      {/* Mobile & Tablet Scouter Cards (< lg) */}
      <section
        aria-label={tp("tableLabel")}
        className="grid min-w-0 gap-3 sm:grid-cols-2 lg:hidden"
      >
        {filtered.map((p) => {
          const isUnfathomable = isUnfathomableReading(p);
          const isKiri = isKiriReading(p);
          const barPct = computeBarPct(p, isUnfathomable, isKiri);
          const charHref = p.character_id
            ? `/wiki/characters/${CHARACTER_CANONICAL_SLUGS[p.character_id] ?? p.character_id}`
            : null;
          const duelSlot = duelIds.indexOf(p.id) + 1;

          return (
            <article
              key={p.id}
              id={`niveau-mobile-${p.id}`}
              className={`flex min-w-0 flex-col justify-between gap-3.5 rounded-2xl border p-4 ${
                duelSlot > 0
                  ? "border-emerald-400/55 bg-emerald-950/20"
                  : "border-white/12 bg-zinc-950/85"
              }`}
            >
              {/* Card header */}
              <div className="flex min-w-0 items-start gap-3">
                <WarriorPortrait row={p} isKiri={isKiri} isUnfathomable={isUnfathomable} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    {charHref && ouvert(charHref) ? (
                      <Link
                        href={charHref}
                        className="font-bold leading-snug text-white transition-colors hover:text-dbz-orange hover:underline"
                      >
                        {p.character_name}
                      </Link>
                    ) : (
                      <div className="font-bold leading-snug text-white">{p.character_name}</div>
                    )}
                    <span
                      className={
                        p.canon
                          ? "shrink-0 rounded-md border border-emerald-400/35 bg-emerald-500/12 px-1.5 py-0.5 font-scouter text-[10px] font-bold uppercase tracking-wider text-emerald-300"
                          : "shrink-0 rounded-md border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 font-scouter text-[10px] font-bold uppercase tracking-wider text-amber-300/90"
                      }
                    >
                      {p.canon ? tp("badgeCanon") : tp("badgeDerived")}
                    </span>
                  </div>
                  {p.form && (
                    <div className="mt-0.5 text-xs leading-snug text-amber-300/85">{p.form}</div>
                  )}
                  <div className="mt-1 text-[11px] text-white/55">
                    {p.saga_name ?? tp("classicSaga")}
                  </div>
                </div>
              </div>

              {/* Scouter readout strip */}
              <div className="space-y-2 rounded-xl border border-white/8 bg-black/50 px-3.5 py-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-scouter text-[10px] uppercase tracking-wider text-white/45">
                    {tp("colBattlePower")}
                  </span>
                  {isUnfathomable ? (
                    <span className="inline-flex items-center rounded-full border border-fuchsia-400/45 bg-fuchsia-500/15 px-2.5 py-0.5 font-scouter text-xs font-bold text-fuchsia-200">
                      {p.battle_power_display}
                    </span>
                  ) : (
                    <span
                      className={`font-scouter text-base font-extrabold tabular-nums ${powerValueTone(p, isUnfathomable, isKiri)}`}
                    >
                      {p.battle_power_display}
                    </span>
                  )}
                </div>
                {barPct > 0 && (
                  <div
                    className="relative h-2 w-full overflow-hidden rounded-full border border-white/10 bg-white/[0.06]"
                    title={scaleTitle(p, isUnfathomable, isKiri)}
                  >
                    <div
                      className={`h-full rounded-full ${powerBarGradient(p, isUnfathomable, isKiri)}`}
                      style={{ width: `${barPct.toFixed(1)}%` }}
                    />
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-0 grid grid-cols-4 divide-x divide-black/45"
                    >
                      <span />
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                )}
              </div>

              {/* Source & notes */}
              <div className="space-y-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-white/85">
                    {p.scouter_device ?? tp("measure")}
                  </span>
                  <span className="rounded-md border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-white/65">
                    {sourceLabel(p.source_kind)}
                  </span>
                </div>
                {p.source_page && (
                  <div className="text-[11px] leading-relaxed text-white/55">
                    <RichWikiText
                      text={p.source_page}
                      ouvert={ouvert}
                      linkTitle={(label) => tp("sourceLinkTitle", { label })}
                    />
                  </div>
                )}
                {p.notes && (
                  <p className="border-t border-white/8 pt-2 text-xs leading-relaxed text-white/75">
                    <RichWikiText
                      text={p.notes}
                      ouvert={ouvert}
                      linkTitle={(label) => tp("sourceLinkTitle", { label })}
                    />
                  </p>
                )}
              </div>

              {/* Card footer actions */}
              <div className="flex items-center gap-2 border-t border-white/8 pt-2.5">
                <button
                  type="button"
                  aria-pressed={duelSlot > 0}
                  aria-label={tp("compareAria", { name: p.character_name })}
                  onClick={() => toggleDuel(p)}
                  className={`inline-flex min-h-9 flex-1 items-center justify-center rounded-xl border px-3 py-1.5 font-scouter text-[11px] font-bold uppercase tracking-wider transition-colors ${
                    duelSlot > 0
                      ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                      : "border-white/12 bg-white/[0.03] text-white/80 hover:border-emerald-400/50"
                  }`}
                >
                  {duelSlot > 0 ? tp("comparePinned", { slot: duelSlot }) : tp("compareBtn")}
                </button>
                <button
                  type="button"
                  aria-label={tp("inspectAria", { name: p.character_name })}
                  onClick={() => setInspectedRow(p)}
                  className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-black/50 px-3 py-1.5 font-scouter text-[11px] font-semibold uppercase tracking-wider text-white/80 hover:border-amber-400/50 hover:text-amber-200"
                >
                  <Scouter size={12} aria-hidden />
                  <span>{tp("inspectBtn")}</span>
                </button>
              </div>
            </article>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full rounded-2xl border border-white/10 bg-zinc-950/70 p-8 text-center text-sm text-white/55">
            {tp("empty")}
          </div>
        )}
      </section>

      {/* 1v1 Scouter Comparator Drawer */}
      <PowerDuelDrawer
        duelRows={duelRows}
        onSwap={() => setDuelIds((prev) => (prev.length === 2 ? [prev[1], prev[0]] : prev))}
        onRemove={(id) => setDuelIds((prev) => prev.filter((item) => item !== id))}
        onClear={() => setDuelIds([])}
        onInspect={setInspectedRow}
      />

      {/* Scouter Tactical Detail Modal */}
      <ScouterDetailModal
        row={inspectedRow}
        allPowers={powers}
        isPinned={inspectedRow ? duelIds.includes(inspectedRow.id) : false}
        ouvert={ouvert}
        sourceLabel={sourceLabel}
        onClose={() => setInspectedRow(null)}
        onSelectRow={setInspectedRow}
        onToggleCompare={toggleDuel}
      />
    </div>
  );
}
