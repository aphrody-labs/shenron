"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { PowerLevel } from "@/lib/db-universe";
import { CHARACTER_CANONICAL_SLUGS } from "@/lib/wiki-slugs";
import { isPathPublic, type AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";
/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- the table scroller is focusable for horizontal keyboard scrolling */

const SOURCE_LABELS: Record<string, string> = {
  ALL: "Toutes les sources",
  scouter_manga: "Manga (Scouter & Dialogues)",
  daizenshuu_7: "Daizenshuu 7",
  seg_story: "Super Exciting Guide",
  v_jump: "V-Jump",
  wsj_1989: "Weekly Shōnen Jump (1989)",
  pamphlet_carddass: "Pamphlet Carddass",
  game_sbtk: "DBZ: Scouter Battle (SBTK)",
  game_sagas: "DBZ: Sagas",
  anime_special: "TV Special",
  kiri_babidi: "Unités Kiri (Babidi)",
  estimation: "Déclarations & Repères",
  databook: "Databook",
  manga: "Manga",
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
              Ôzaru (Singe Géant)
            </div>
            <div className="text-lg font-extrabold text-white mt-1">Multiplicateur ×10</div>
          </div>
          <p className="text-[11px] text-white/50 mt-2 leading-relaxed">
            L&apos;onde Blutz de la pleine lune stimule la queue saiyenne et décuple la force brute
            (Vegeta 18 000 → 180 000).
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-red-400">
              Technique Kaioken
            </div>
            <div className="text-lg font-extrabold text-white mt-1">Multiplicateur ×2 à ×20</div>
          </div>
          <p className="text-[11px] text-white/50 mt-2 leading-relaxed">
            Multiplie directement le ki de base. Poussé jusqu&apos;au Kaioken ×20 sur Namek (Goku 3M
            → 60M face à Freeza).
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-yellow-400">
              Super Saiyan 1
            </div>
            <div className="text-lg font-extrabold text-white mt-1">Multiplicateur ×50</div>
          </div>
          <p className="text-[11px] text-white/50 mt-2 leading-relaxed">
            Multiplie la force de base par 50 (Daizenshuu 7 & Toriyama : base 3M → 150M sur Namek).
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Super Saiyan 2 & 3
            </div>
            <div className="text-lg font-extrabold text-white mt-1">×100 et ×400</div>
          </div>
          <p className="text-[11px] text-white/50 mt-2 leading-relaxed">
            Super Exciting Guide : le SSJ2 double le SSJ1 (×100 de base), le SSJ3 quadruple le SSJ2
            (×400 de base).
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-purple-400">
              Unités Kiri (Babidi)
            </div>
            <div className="text-lg font-extrabold text-white mt-1">1 Kiri ≈ 50 000 BP</div>
          </div>
          <p className="text-[11px] text-white/50 mt-2 leading-relaxed">
            Dispositif magique de Babidi : Yakon = 800 Kiri ; Goku SSJ = 3 000 Kiri au minimum. La
            conversion en BP reste indicative, l&apos;échelle Kiri n&apos;étant pas strictement
            linéaire.
          </p>
        </div>
      </div>

      {/* Contrôles de filtrage */}
      <div className="flex flex-col gap-4 rounded-xl border border-white/10 bg-black/40 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <input
            type="search"
            aria-label="Rechercher un niveau de puissance"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un personnage, une forme, un chiffre (ex: Goku, 150 000 000, Raditz)..."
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
          {Object.entries(SOURCE_LABELS).map(([k, label]) => (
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
              {label}
            </button>
          ))}

          <button
            type="button"
            aria-pressed={sortBy === "asc"}
            onClick={() => setSortBy(sortBy === "desc" ? "asc" : "desc")}
            className="min-h-11 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
          >
            Tri : {sortBy === "desc" ? "Plus fort ↓" : "Plus faible ↑"}
          </button>
        </div>
      </div>

      {/* Tableau des Battle Powers */}
      <section
        className="max-w-full overflow-x-auto rounded-xl border border-white/10 bg-white/[0.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        aria-label="Tableau des niveaux de puissance"
        tabIndex={0}
      >
        <table className="w-full min-w-[44rem] text-left text-sm text-white/80 md:min-w-[60rem]">
          <thead className="border-b border-white/10 bg-white/[0.04] text-xs uppercase tracking-wider text-white/50">
            <tr>
              <th className="px-4 py-3">Guerrier & Forme</th>
              <th className="px-4 py-3">Période / Saga</th>
              <th className="px-4 py-3 text-right">Battle Power</th>
              <th className="px-4 py-3">Dispositif & Source</th>
              <th className="px-4 py-3 hidden md:table-cell">Contexte & Citation</th>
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
                    {p.saga_name ?? "Saga classique"}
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
                            ? "Puissance insondable (hors échelle numérique)"
                            : isKiri
                              ? `Échelle Kiri : ${p.battle_power} / ${maxKiri} Kiri`
                              : `Échelle logarithmique exacte (max ${Math.pow(10, maxLogBp).toLocaleString("fr-FR")})`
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
                        {p.scouter_device ?? "Mesure"}
                      </span>
                      <span
                        className={
                          p.source_kind === "estimation"
                            ? "rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300"
                            : "rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-white/65"
                        }
                      >
                        {SOURCE_LABELS[p.source_kind] ?? p.source_kind}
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
          <div className="p-8 text-center text-white/50 text-xs">
            Aucun niveau de puissance ne correspond à votre filtre.
          </div>
        )}
      </section>
    </div>
  );
}
