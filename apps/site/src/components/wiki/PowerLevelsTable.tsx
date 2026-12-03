"use client";

import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import type { PowerLevel } from "@/lib/db-universe";
import { CHARACTER_CANONICAL_SLUGS } from "@/lib/wiki-slugs";
import { isPathPublic, type AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- the table scroller is focusable for horizontal keyboard scrolling */

/** Source kind -> catalogue key under `wikiPower.table.sources`. */
const SOURCE_KEYS: Record<string, string> = {
  ALL: "all",
  scouter_manga: "scouterManga",
  daizenshuu_7: "daizenshuu7",
  seg_story: "segStory",
  v_jump: "vJump",
  wsj_1989: "wsj1989",
  pamphlet_carddass: "pamphletCarddass",
  game_sbtk: "gameSbtk",
  game_sagas: "gameSagas",
  anime_special: "animeSpecial",
  kiri_babidi: "kiriBabidi",
  estimation: "estimation",
  databook: "databook",
  manga: "manga",
};

export type PowerLevelRow = PowerLevel & { image?: string | null };

function sortWeight(p: PowerLevelRow): number {
  if (p.battle_power != null) return p.battle_power;
  if (/insondable/i.test(p.battle_power_display)) return Number.MAX_SAFE_INTEGER;
  return 0;
}

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function isKiriEntry(p: PowerLevelRow): boolean {
  return p.source_kind === "kiri_babidi" || /kiri|kili/i.test(p.battle_power_display);
}

/** `access` : instantané de lancement résolu par la page serveur (cf. `ClientGatedWrap`). */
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
  const [sortBy, setSortBy] = useState<"asc" | "desc">("desc");

  const { maxLogBp, maxKiri } = useMemo(() => {
    let maxBp = 1;
    let maxK = 3000;
    for (const p of powers) {
      if (p.battle_power == null || p.battle_power <= 0) continue;
      if (isKiriEntry(p)) {
        if (p.battle_power > maxK) maxK = p.battle_power;
      } else if (p.battle_power > maxBp) {
        maxBp = p.battle_power;
      }
    }
    return {
      maxLogBp: Math.max(Math.log10(maxBp), 9.3),
      maxKiri: maxK,
    };
  }, [powers]);

  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    const qCompact = q.replace(/\s+/g, "");
    const list = powers.filter((p) => {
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
      const valA = sortWeight(a);
      const valB = sortWeight(b);
      return sortBy === "desc" ? valB - valA : valA - valB;
    });
  }, [powers, query, sourceFilter, sortBy]);

  return (
    <div className="space-y-6">
      {/* Multiplicateurs Officiels Toriyama, Daizenshuu 7 & Super Exciting Guide */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              {tp("oozaruLabel")}
            </div>
            <div className="text-lg font-extrabold text-white mt-1">{tp("oozaruValue")}</div>
          </div>
          <p className="text-[11px] text-white/50 mt-2 leading-relaxed">{tp("oozaruText")}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-red-400">
              {tp("kaiokenLabel")}
            </div>
            <div className="text-lg font-extrabold text-white mt-1">{tp("kaiokenValue")}</div>
          </div>
          <p className="text-[11px] text-white/50 mt-2 leading-relaxed">{tp("kaiokenText")}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-yellow-400">
              {tp("ssj1Label")}
            </div>
            <div className="text-lg font-extrabold text-white mt-1">{tp("ssj1Value")}</div>
          </div>
          <p className="text-[11px] text-white/50 mt-2 leading-relaxed">{tp("ssj1Text")}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              {tp("ssj23Label")}
            </div>
            <div className="text-lg font-extrabold text-white mt-1">{tp("ssj23Value")}</div>
          </div>
          <p className="text-[11px] text-white/50 mt-2 leading-relaxed">{tp("ssj23Text")}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-purple-400">
              {tp("sources.kiriBabidi")}
            </div>
            <div className="text-lg font-extrabold text-white mt-1">{tp("kiriValue")}</div>
          </div>
          <p className="text-[11px] text-white/50 mt-2 leading-relaxed">{tp("kiriText")}</p>
        </div>
      </div>

      {/* Contrôles de filtrage */}
      <div className="flex flex-col gap-4 rounded-xl border border-white/10 bg-black/40 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <input
            type="search"
            aria-label={tp("searchLabel")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tp("searchPlaceholder")}
            className="min-h-11 w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 pr-16 text-sm text-white placeholder-white/40 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("clear")}
              className="absolute right-1 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-lg px-2 text-xs text-white/70 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-orange-400"
            >
              {t("clear")}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {Object.keys(SOURCE_KEYS).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={sourceFilter === k}
              onClick={() => setSourceFilter(k)}
              className={`inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400 ${
                sourceFilter === k
                  ? "bg-orange-600 text-white shadow-md shadow-orange-950/40"
                  : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              {sourceLabel(k)}
            </button>
          ))}

          <button
            type="button"
            aria-pressed={sortBy === "asc"}
            onClick={() => setSortBy(sortBy === "desc" ? "asc" : "desc")}
            className="min-h-11 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            {tp("sort", { order: sortBy })}
          </button>
        </div>
      </div>

      {/* Tableau des Battle Powers */}
      <section
        className="max-w-full overflow-x-auto rounded-xl border border-white/10 bg-white/[0.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        aria-label={tp("tableLabel")}
        tabIndex={0}
      >
        <table className="w-full min-w-[44rem] text-left text-sm text-white/80 md:min-w-[60rem]">
          <thead className="border-b border-white/10 bg-white/[0.04] text-xs uppercase tracking-wider text-white/50">
            <tr>
              <th className="px-4 py-3">{tp("colWarrior")}</th>
              <th className="px-4 py-3">{tp("colPeriod")}</th>
              <th className="px-4 py-3 text-right">{tp("colBattlePower")}</th>
              <th className="px-4 py-3">{tp("colDevice")}</th>
              <th className="px-4 py-3 hidden md:table-cell">{tp("colContext")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.map((p) => {
              const isUnfathomable = /insondable/i.test(p.battle_power_display);
              const isKiri = isKiriEntry(p);
              const barPct = isUnfathomable
                ? 100
                : p.battle_power != null && p.battle_power > 0
                  ? isKiri
                    ? Math.min(100, Math.max(6, (p.battle_power / maxKiri) * 100))
                    : Math.min(100, Math.max(4, (Math.log10(p.battle_power) / maxLogBp) * 100))
                  : 0;

              return (
                <tr
                  key={p.id}
                  id={`niveau-${p.id}`}
                  className="transition-colors hover:bg-white/[0.04]"
                >
                  <td className="relative px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      {p.image && (
                        <div
                          className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-black/30"
                          style={{
                            WebkitMaskImage:
                              "linear-gradient(to right, rgba(0,0,0,0.98) 55%, rgba(0,0,0,0) 100%)",
                            maskImage:
                              "linear-gradient(to right, rgba(0,0,0,0.98) 55%, rgba(0,0,0,0) 100%)",
                          }}
                        >
                          <img
                            src={p.image}
                            alt={p.form ? `${p.character_name} — ${p.form}` : p.character_name}
                            loading="lazy"
                            className="h-full w-full object-contain object-left"
                          />
                        </div>
                      )}
                      <div className="min-w-0">
                        {p.character_id &&
                        ouvert(
                          `/wiki/characters/${CHARACTER_CANONICAL_SLUGS[p.character_id] ?? p.character_id}`,
                        ) ? (
                          <Link
                            href={`/wiki/characters/${CHARACTER_CANONICAL_SLUGS[p.character_id] ?? p.character_id}`}
                            className="font-bold text-white hover:text-orange-400 hover:underline transition-colors"
                          >
                            {p.character_name}
                          </Link>
                        ) : (
                          <div className="font-bold text-white">{p.character_name}</div>
                        )}
                        {p.form && <div className="text-xs text-orange-400/90">{p.form}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-white/70">
                    {p.saga_name ?? tp("classicSaga")}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-bold">
                    <div
                      className={
                        isUnfathomable
                          ? "inline-flex items-center rounded-full border border-fuchsia-400/40 bg-fuchsia-500/15 px-2.5 py-1 text-xs font-bold text-fuchsia-300"
                          : "text-base text-amber-400"
                      }
                    >
                      {p.battle_power_display}
                    </div>
                    {barPct > 0 && (
                      <div
                        className="ml-auto mt-1.5 h-1.5 w-32 overflow-hidden rounded-full bg-white/10"
                        title={
                          isUnfathomable
                            ? tp("unfathomableTitle")
                            : isKiri
                              ? tp("kiriScaleTitle", { value: p.battle_power ?? 0, max: maxKiri })
                              : tp("logScaleTitle", {
                                  max: format.number(Math.pow(10, maxLogBp)),
                                })
                        }
                      >
                        <div
                          className={
                            isUnfathomable
                              ? "h-full rounded-full bg-gradient-to-r from-fuchsia-500 via-purple-400 to-amber-300"
                              : isKiri
                                ? "h-full rounded-full bg-gradient-to-r from-purple-500 to-fuchsia-400"
                                : "h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
                          }
                          style={{ width: `${barPct.toFixed(1)}%` }}
                        />
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-white/85">
                        {p.scouter_device ?? tp("measure")}
                      </span>
                      <span
                        className={
                          p.source_kind === "estimation"
                            ? "rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300"
                            : "rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-white/65"
                        }
                      >
                        {sourceLabel(p.source_kind)}
                      </span>
                    </div>
                    {p.source_page && (
                      <div className="mt-1 text-[11px] text-white/55">{p.source_page}</div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-white/70 hidden md:table-cell max-w-xs">
                    {p.notes ?? "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filtered.length === 0 && (
          <div className="p-8 text-center text-white/50 text-xs">{tp("empty")}</div>
        )}
      </section>
    </div>
  );
}
