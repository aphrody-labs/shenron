// SPDX-License-Identifier: Apache-2.0

import "server-only";
import { dbUniverse } from "@/lib/db-universe";
import { ENCYCLOPEDIA_CATEGORIES } from "@/lib/wiki-categories";
import { isPathPublic } from "@aphrody/shenron-config/wiki-launch";
import { getLaunchConfig } from "@/lib/wiki-launch-config";
import { getPublishedCardCount } from "@/lib/card-catalog";
import { WikiCategoryNavClient, type WikiCategoryNavEntry } from "./WikiCategoryNavClient";

/**
 * Onglets de l'encyclopédie (Personnages, Races, Transformations, Techniques,
 * Sagas, Puissances, Objets, Lieux) — le passage latéral d'un index à l'autre.
 *
 * Rendu par la barre d'onglets en liens du kit (`TabNav`, `@aphrody/shenron-ui`) : une
 * URL par onglet, défilement horizontal au téléphone, cibles de 44 px. Deux
 * barres maison faisaient la même chose (puces ici, onglets soulignés dans
 * `UniverseTabs`) ; il n'en reste qu'une.
 *
 * Une rubrique fermée depuis `/admin/launch` n'est pas listée : un onglet
 * inerte au milieu d'une barre de navigation se lit comme un bug. Compteurs
 * réels, jamais codés en dur. Server component, sans cookie ni en-tête → cache
 * CDN/ISR préservé ; la traduction vit dans la feuille cliente `WikiCategoryNavClient`.
 */
export async function WikiCategoryNav({
  active,
  className = "",
}: {
  /** Clé de la catégorie courante (`personnages`, `sagas`…). */
  active?: string;
  className?: string;
}) {
  const [counts, cardCount, cfg] = await Promise.all([
    dbUniverse.counts().catch(() => null),
    getPublishedCardCount().catch(() => 0),
    // Config illisible → tout reste ouvert, comme `GatedLink` : mieux vaut une
    // redirection qu'une navigation éteinte parce que PostgreSQL a hoqueté.
    getLaunchConfig().catch(() => null),
  ]);
  const entries: WikiCategoryNavEntry[] = ENCYCLOPEDIA_CATEGORIES.filter(
    (c) => !cfg || isPathPublic(c.href, cfg),
  ).map((c) => {
    const n =
      c.countKey === "cardCatalogCards"
        ? cardCount
        : (counts as Record<string, number> | null)?.[c.countKey];
    return {
      key: c.key,
      href: c.href,
      count: typeof n === "number" && n > 0 ? n : null,
    };
  });
  const courant = ENCYCLOPEDIA_CATEGORIES.find((c) => c.key === active)?.href ?? "";
  if (entries.length < 2) return null;
  return <WikiCategoryNavClient entries={entries} activeHref={courant} className={className} />;
}
