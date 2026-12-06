"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Item } from "@/lib/db-universe";
import { ItemVisualFallback, itemPalette } from "@/components/wiki/ItemVisualCard";
import { assetUrl } from "@/lib/assets";

const CATEGORY_LABELS: Record<string, string> = {
  ALL: "Toutes les catégories",
  technologie: "Technologie & Science",
  relique_magique: "Reliques Magiques",
  vehicule: "Véhicules & Vaisseaux",
  armement: "Armement & Équipement",
  medical: "Médical & Soins",
};

export function ItemsGrid({ items, fallbackImage }: { items: Item[]; fallbackImage?: string }) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    return items.filter((it) => {
      if (selectedCategory !== "ALL" && it.category !== selectedCategory) return false;
      if (!q) return true;

      const inName =
        it.name.toLowerCase().includes(q) || (it.name_ja?.toLowerCase().includes(q) ?? false);
      const inCreator = it.creator?.toLowerCase().includes(q) ?? false;
      const inDesc = it.description.toLowerCase().includes(q);

      return inName || inCreator || inDesc;
    });
  }, [items, query, selectedCategory]);

  return (
    <div className="space-y-6">
      {/* Filtres & Recherche */}
      <div className="flex flex-col gap-4 rounded-xl border border-white/10 bg-black/40 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <input
            type="search"
            aria-label="Rechercher un objet ou une technologie"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un objet, un inventeur, un véhicule (ex: Radar, Senzu, Bulma, Capsule)..."
            className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-white/40 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3 top-2.5 text-xs text-white/50 hover:text-white"
            >
              Effacer
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {Object.entries(CATEGORY_LABELS).map(([cat, label]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory === cat
                  ? "bg-orange-600 text-white shadow-md shadow-orange-950/40"
                  : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Compteur */}
      <div className="flex items-center justify-between text-xs text-white/50">
        <span>
          {filtered.length} {filtered.length > 1 ? "objets répertoriés" : "objet répertorié"}
        </span>
      </div>

      {/* Grille des objets */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((it) => {
          const palette = itemPalette(it.category);
          return (
            <Link
              key={it.slug}
              href={`/wiki/items/${it.slug}`}
              className={`group relative flex flex-col justify-between rounded-xl border ${palette.border} ${palette.hoverBorder} bg-white/[0.03] p-5 transition-all duration-300 hover:-translate-y-1 hover:bg-white/[0.06] hover:shadow-xl motion-reduce:transition-none`}
            >
              <div className="space-y-3">
                <div className="aspect-[5/2] w-full overflow-hidden rounded-lg border border-white/10 bg-black/25">
                  {it.image ? (
                    <img
                      src={assetUrl(it.image)}
                      alt={it.name}
                      loading="lazy"
                      className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                    />
                  ) : (
                    <ItemVisualFallback category={it.category} slug={it.slug} nameJa={it.name_ja} />
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${palette.badge}`}
                  >
                    {CATEGORY_LABELS[it.category] ?? it.category}
                  </span>
                  {it.creator && (
                    <span className="truncate max-w-[150px] text-[11px] text-white/55">
                      {it.creator}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-bold text-white transition-colors group-hover:text-dbz-orange">
                    {it.name}
                  </h3>
                  {it.name_ja && (
                    <p className="mt-0.5 font-mono text-xs text-white/45">{it.name_ja}</p>
                  )}
                </div>

                <p className="line-clamp-3 text-xs leading-relaxed text-white/70">
                  {it.description}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3 text-[11px] text-white/45">
                <span className="truncate max-w-[180px]">
                  {it.debut_chapter ? it.debut_chapter : "Apparition manga"}
                </span>
                <span
                  className={`font-bold transition-transform group-hover:translate-x-0.5 ${palette.accent}`}
                >
                  Explorer →
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-xl border border-white/10 bg-white/5 p-12 text-center text-white/50">
          Aucun objet ne correspond à votre recherche.
        </div>
      )}
    </div>
  );
}
