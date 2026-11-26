"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Sparkles } from "lucide-react";
import { WikiImg } from "@/components/wiki/WikiImg";
import {
  CANON_BADGE_META,
  FAMILY_LABELS,
  type TransformationCanonStatus,
  type TransformationFamily,
} from "@/lib/transformations-lore";

export interface TransformationCatalogueItem {
  key: string;
  name: string;
  displayName: string;
  image: string | null;
  ki: string | null;
  href: string;
  canon: TransformationCanonStatus;
  family: TransformationFamily;
  hasGradesOrVariants: boolean;
  members: Array<{ id: number; slug: string; name: string; image: string | null }>;
}

const CANON_FILTERS: Array<{ value: "all" | TransformationCanonStatus; label: string }> = [
  { value: "all", label: "Toutes" },
  { value: "canon", label: "Canon Manga" },
  { value: "supervised", label: "Canon Supervisé" },
  { value: "anime_filler", label: "Anime / Filler" },
  { value: "non_canon", label: "Dérivé / GT & Jeux" },
];

const FAMILY_FILTERS: Array<{ value: "all" | TransformationFamily; label: string }> = [
  { value: "all", label: "Toutes les familles" },
  { value: "saiyan", label: FAMILY_LABELS.saiyan },
  { value: "divine", label: FAMILY_LABELS.divine },
  { value: "size_shape", label: FAMILY_LABELS.size_shape },
  { value: "fusion_absorption", label: FAMILY_LABELS.fusion_absorption },
  { value: "other", label: FAMILY_LABELS.other },
];

export function TransformationsCatalogueClient({
  items,
}: {
  items: TransformationCatalogueItem[];
}) {
  const [query, setQuery] = useState("");
  const [canonFilter, setCanonFilter] = useState<"all" | TransformationCanonStatus>("all");
  const [familyFilter, setFamilyFilter] = useState<"all" | TransformationFamily>("all");

  const filtered = useMemo(() => {
    const q = query
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

    return items.filter((item) => {
      if (canonFilter !== "all" && item.canon !== canonFilter) return false;
      if (familyFilter !== "all" && item.family !== familyFilter) return false;
      if (!q) return true;
      const inName = item.displayName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .includes(q);
      if (inName) return true;
      return item.members.some((m) =>
        m.name
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .includes(q),
      );
    });
  }, [items, query, canonFilter, familyFilter]);

  return (
    <div className="space-y-6">
      <div className="border-t border-white/10 pt-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h3 className="font-saiyan text-2xl text-white">
              TOUTES LES TRANSFORMATIONS &amp; FORMES
            </h3>
            <p className="text-xs text-white/60 mt-1">
              {filtered.length} sur {items.length} fiches répertoriées — les grades (Dankai 1 à 4),
              combinaisons et variations (ex. Forme Rapetissée 1/100e) sont détaillés dans leur
              fiche parente.
            </p>
          </div>

          <label className="relative block w-full md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrer par forme ou guerrier…"
              className="w-full rounded-xl border border-white/10 bg-zinc-950/70 py-2 pl-9 pr-3 text-xs text-white placeholder:text-white/40 focus:border-dbz-orange/70 focus:outline-none"
            />
          </label>
        </div>

        {/* Filtres Canon & Famille */}
        <div className="mt-4 flex flex-col gap-2.5">
          <div className="flex flex-wrap gap-1.5">
            {CANON_FILTERS.map((f) => {
              const active = canonFilter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setCanonFilter(f.value)}
                  aria-pressed={active}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    active
                      ? "border-dbz-orange bg-dbz-orange/20 text-dbz-orange"
                      : "border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FAMILY_FILTERS.map((f) => {
              const active = familyFilter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFamilyFilter(f.value)}
                  aria-pressed={active}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                      : "border-white/5 bg-white/[0.02] text-white/55 hover:border-white/20 hover:text-white"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-zinc-950/40 p-8 text-center text-sm text-white/60">
          Aucune transformation ou forme ne correspond à ces filtres.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((g, idx) => {
            const avatars = g.members.filter((m) => m.image).slice(0, 4);
            const canonBadge = CANON_BADGE_META[g.canon];
            return (
              <Link
                key={g.key}
                href={g.href}
                className="group relative overflow-hidden rounded-xl border border-amber-500/20 bg-zinc-950/40 transition-all duration-500 hover:scale-[1.02] hover:border-dbz-orange/70 hover:shadow-[0_0_30px_rgba(255,178,0,0.12)] flex flex-col reveal-up"
                style={{ animationDelay: `${Math.min(0.05 + idx * 0.02, 0.4)}s` }}
              >
                <div className="relative aspect-[4/3] bg-dbz-bg overflow-hidden">
                  <div className="absolute inset-0 halftone opacity-10 z-10 pointer-events-none" />
                  <WikiImg
                    src={g.image}
                    alt={g.displayName}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover object-top opacity-100 group-hover:scale-110 transition-all duration-700"
                    placeholderClassName="flex h-full w-full items-center justify-center bg-zinc-900 text-zinc-700 font-saiyan text-3xl"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent z-20 pointer-events-none" />
                  <span
                    className={`absolute top-2 left-2 z-30 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider backdrop-blur-sm ${canonBadge.className}`}
                  >
                    {canonBadge.shortLabel}
                  </span>
                  {g.ki && (
                    <span className="absolute top-2 right-2 z-30 scouter-text text-[9px] text-dbz-orange bg-black/70 px-1.5 py-0.5 rounded max-w-[55%] truncate">
                      KI {g.ki}
                    </span>
                  )}
                </div>

                <div className="relative z-10 p-4 flex flex-col gap-3 flex-1">
                  <div>
                    <h2 className="font-saiyan text-lg text-white uppercase tracking-wider leading-tight group-hover:text-dbz-orange transition-colors">
                      {g.displayName}
                    </h2>
                    {g.hasGradesOrVariants && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-amber-300/80">
                        <Sparkles className="h-3 w-3" />
                        Inclut grades / variations
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-auto pt-3 border-t border-white/5">
                    {avatars.length > 0 ? (
                      <div className="flex items-center gap-2.5">
                        <div className="flex -space-x-3">
                          {avatars.map((m) => (
                            <div
                              key={m.id}
                              className="relative w-7 h-7 rounded-full border border-zinc-900 overflow-hidden bg-zinc-800"
                              title={m.name}
                            >
                              <WikiImg
                                src={m.image}
                                alt={m.name}
                                loading="lazy"
                                className="w-full h-full object-cover object-top"
                                placeholderClassName="w-full h-full bg-zinc-800"
                              />
                            </div>
                          ))}
                        </div>
                        <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest">
                          {g.members.length} guerrier{g.members.length > 1 ? "s" : ""}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest">
                        {g.members.length} guerrier{g.members.length > 1 ? "s" : ""}
                      </span>
                    )}
                    <span className="text-dbz-orange opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all">
                      →
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
