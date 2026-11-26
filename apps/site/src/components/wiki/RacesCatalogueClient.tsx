"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { RACE_CATEGORY_LABELS, type RaceCategory } from "@/lib/races-lore";

export interface RaceCatalogueCardItem {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  description: string | null;
  category: RaceCategory;
  categoryLabel: string;
  traits: string[];
  memberCount: number;
  avatars: Array<{ id: number; name: string; imageUrl: string }>;
  theme: {
    glow: string;
    border: string;
    hoverBorder: string;
    text: string;
    bgGrad: string;
    badge: string;
  };
}

const CATEGORY_FILTERS: Array<{ value: "all" | RaceCategory; label: string }> = [
  { value: "all", label: "Toutes les races" },
  { value: "mortal", label: RACE_CATEGORY_LABELS.mortal },
  { value: "divine", label: RACE_CATEGORY_LABELS.divine },
  { value: "demon_dragon", label: RACE_CATEGORY_LABELS.demon_dragon },
];

export function RacesCatalogueClient({
  races,
  heroImage,
}: {
  races: RaceCatalogueCardItem[];
  heroImage?: string;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | RaceCategory>("all");

  const filtered = useMemo(() => {
    const q = query
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

    return races.filter((r) => {
      if (category !== "all" && r.category !== category) return false;
      if (!q) return true;
      const inName = r.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .includes(q);
      if (inName) return true;
      return r.traits.some((t) =>
        t
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .includes(q),
      );
    });
  }, [races, query, category]);

  return (
    <div className="space-y-8">
      {/* Barre de recherche & filtres par classification */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-zinc-950/50 p-4">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_FILTERS.map((f) => {
            const active = category === f.value;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => setCategory(f.value)}
                aria-pressed={active}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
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

        <label className="relative block w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une race ou un trait…"
            className="w-full rounded-xl border border-white/10 bg-black/50 py-2 pl-9 pr-3 text-xs text-white placeholder:text-white/40 focus:border-dbz-orange/70 focus:outline-none"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-zinc-950/40 p-8 text-center text-sm text-white/60">
          Aucune race ne correspond à cette recherche.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filtered.map((race, idx) => (
            <Link
              key={race.id}
              href={`/wiki/races/${race.slug}`}
              className={`group relative flex min-h-[20rem] h-full flex-col justify-between overflow-hidden rounded-xl border bg-zinc-950/40 p-6 sm:p-8 transition-all duration-500 hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-dbz-orange motion-reduce:transition-none motion-reduce:hover:scale-100 ${race.theme.border} ${race.theme.hoverBorder} ${race.theme.glow} reveal-up`}
              style={{ animationDelay: `${Math.min(0.05 + idx * 0.03, 0.4)}s` }}
            >
              {heroImage && (
                <div className="pointer-events-none absolute inset-0 opacity-10">
                  <img
                    src={heroImage}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div
                className={`absolute inset-0 bg-gradient-to-br ${race.theme.bgGrad} opacity-40 transition-opacity group-hover:opacity-60 pointer-events-none`}
              />

              {race.nameJa && (
                <div className="absolute right-[-20px] bottom-[-20px] font-jp text-[130px] font-bold text-white/[0.02] group-hover:text-white/[0.04] transition-colors duration-500 select-none pointer-events-none z-0">
                  {race.nameJa}
                </div>
              )}

              <div className="relative z-10 space-y-4">
                <header className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-white/45 mb-1">
                      {race.categoryLabel}
                    </span>
                    <h2
                      className={`break-words text-2xl sm:text-3xl font-saiyan tracking-wider leading-tight ${race.theme.text} mb-1`}
                    >
                      {race.name}
                    </h2>
                    {race.nameJa && (
                      <p className="font-jp text-xs text-white/50 tracking-wider">{race.nameJa}</p>
                    )}
                  </div>
                  <span
                    className={`inline-flex shrink-0 min-h-8 items-center rounded border px-2.5 py-1 text-xs font-bold uppercase tracking-wider ${race.theme.badge}`}
                  >
                    {race.memberCount} Guerrier{race.memberCount > 1 ? "s" : ""}
                  </span>
                </header>

                {race.description && (
                  <p className="text-gray-400 line-clamp-3 font-sans leading-relaxed text-sm">
                    {race.description}
                  </p>
                )}

                {race.traits.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {race.traits.slice(0, 3).map((trait) => (
                      <span
                        key={trait}
                        className="rounded-md border border-white/10 bg-black/40 px-2 py-0.5 text-[10px] font-medium text-white/75"
                      >
                        {trait}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative z-10 flex items-center justify-between mt-auto pt-6 border-t border-white/5">
                {race.avatars.length > 0 ? (
                  <div className="flex items-center gap-3">
                    <div className="flex -space-x-3">
                      {race.avatars.map((c) => (
                        <div
                          key={c.id}
                          className="relative w-8 h-8 rounded-full border border-zinc-900 overflow-hidden bg-zinc-800"
                          title={c.name}
                        >
                          <img
                            src={c.imageUrl}
                            alt={c.name}
                            width={32}
                            height={32}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                      ))}
                      {race.memberCount > 4 && (
                        <div className="w-8 h-8 rounded-full border border-zinc-900 bg-zinc-900 flex items-center justify-center text-[10px] font-bold text-white">
                          +{race.memberCount - 4}
                        </div>
                      )}
                    </div>
                    <span className="text-xs font-bold text-white/55 group-hover:text-white/70 transition-colors uppercase tracking-wider font-sans">
                      Membres
                    </span>
                  </div>
                ) : (
                  <span className="text-xs font-bold text-white/55 uppercase tracking-wider font-sans">
                    Aucun membre répertorié
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className={`text-xl ${race.theme.text} translate-x-[-5px] opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 transition-all duration-300 motion-reduce:transition-none`}
                >
                  →
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
