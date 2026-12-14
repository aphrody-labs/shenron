// SPDX-License-Identifier: Apache-2.0
/**
 * Pure builders for saga-version and saga-transformation Tierlist pools.
 *
 * Allows community & admin tierlists to distinguish every character's exact
 * era/saga (e.g. Vegeta Enfant vs Namek vs Cell vs Majin Boo vs DBS vs GT)
 * and their saga-specific transformations with distinct manga / form artwork.
 */
import type { TierlistItem } from "@/db/schema";
import { ALL_TEAM_PROFILES } from "@/lib/character-team-versions";
import {
  CHARACTER_SAGA_VISUALS,
  resolveCharacterSagaVisual,
} from "@/lib/character-manga-panels";

function eraCategory(series: string | null | undefined): string {
  switch (series) {
    case "DB":
    case "DB_ORIGIN":
      return "Dragon Ball";
    case "DBZ":
      return "Dragon Ball Z";
    case "DBS":
    case "DBS_MANGA":
    case "DBS_MOVIE":
      return "Dragon Ball Super";
    case "DB_DAIMA":
      return "Dragon Ball Daima";
    case "DBGT":
      return "Dragon Ball GT";
    default:
      return "Autres";
  }
}

const GOKU_TIERLIST_SAGAS: ReadonlyArray<{
  slug: string;
  label: string;
  series: string;
}> = [
  { slug: "goku-bardock", label: "Son Goku (Kakarot) — Origines", series: "DB_ORIGIN" },
  { slug: "goku-pilaf", label: "Son Goku (Enfant) — Saga Pilaf", series: "DB" },
  { slug: "goku-21e", label: "Son Goku (Enfant) — 21e Tournoi", series: "DB" },
  { slug: "goku-red-ribbon", label: "Son Goku (Enfant) — Ruban Rouge", series: "DB" },
  { slug: "goku-22e", label: "Son Goku — 22e Tournoi", series: "DB" },
  { slug: "goku-piccolo-daimao", label: "Son Goku — Piccolo Daimaō", series: "DB" },
  { slug: "goku-23e", label: "Son Goku (Ado) — 23e Tournoi", series: "DB" },
  { slug: "goku-saiyan", label: "Son Goku — Saga des Saiyans", series: "DBZ" },
  { slug: "goku-namek", label: "Son Goku — Saga Namek", series: "DBZ" },
  { slug: "goku-freezer", label: "Son Goku — Saga Freezer", series: "DBZ" },
  { slug: "goku-cell", label: "Son Goku — Saga Cell", series: "DBZ" },
  { slug: "goku-buu", label: "Son Goku — Saga Majin Boo", series: "DBZ" },
  { slug: "goku-dbs-bog", label: "Son Goku — Battle of Gods", series: "DBS" },
  { slug: "goku-dbs-u6", label: "Son Goku — Tournoi Univers 6", series: "DBS" },
  { slug: "goku-dbs-black", label: "Son Goku — Saga Goku Black", series: "DBS" },
  { slug: "goku-dbs-top", label: "Son Goku — Tournoi du Pouvoir", series: "DBS" },
  { slug: "goku-dbs-moro", label: "Son Goku — Saga Moro", series: "DBS_MANGA" },
  { slug: "goku-dbs-granolah", label: "Son Goku — Saga Granola", series: "DBS_MANGA" },
  { slug: "goku-dbs-super-hero", label: "Son Goku — DBS Super Hero", series: "DBS_MOVIE" },
  { slug: "goku-daima", label: "Son Goku (Mini) — Daima", series: "DB_DAIMA" },
  { slug: "goku-gt-black-star", label: "Son Goku (Enfant GT) — Black Star", series: "DBGT" },
  { slug: "goku-gt-baby", label: "Son Goku (GT) — Saga Baby", series: "DBGT" },
  { slug: "goku-gt-super-17", label: "Son Goku (GT) — Super C-17", series: "DBGT" },
  { slug: "goku-gt-shadow-dragons", label: "Son Goku (GT) — Dragons Maléfiques", series: "DBGT" },
];

/**
 * Pool of saga-specific character versions illustrated by distinct manga panels,
 * categorized by era (Dragon Ball, DBZ, DBS, Daima, DBGT).
 */
export function buildSagaVersionTierlistPool(limit = 220): TierlistItem[] {
  const items: TierlistItem[] = [];
  const seenIds = new Set<string>();

  for (const gokuSaga of GOKU_TIERLIST_SAGAS) {
    const visual = CHARACTER_SAGA_VISUALS[gokuSaga.slug];
    if (!visual) continue;
    const id = `saga:${gokuSaga.slug}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    items.push({
      id,
      label: gokuSaga.label,
      image: visual.image,
      category: eraCategory(gokuSaga.series),
    });
  }

  for (const profile of ALL_TEAM_PROFILES) {
    // Skip C-18 alias 64 to avoid duplicating C-18 (280) cards in tierlists
    if (profile.characterId === 64) continue;
    for (const saga of profile.sagas) {
      const visual = resolveCharacterSagaVisual(saga.slug, profile.characterId, saga.sagaSlug);
      if (!visual) continue;
      const id = `saga:${saga.slug}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      items.push({
        id,
        label: saga.displayName,
        image: visual.image,
        category: eraCategory(saga.sagaSeries),
      });
    }
  }

  return items.slice(0, limit);
}

/**
 * Pool of saga-specific transformed character states (e.g. Goku SSJ Namek,
 * Majin Vegeta, Gohan SSJ2 Cell, Ultra Ego, Gohan Beast, Orange Piccolo),
 * illustrated by their exact transformation artwork or manga panel.
 */
export function buildTransformationTierlistPool(limit = 160): TierlistItem[] {
  const items: TierlistItem[] = [];
  const seenKeys = new Set<string>();

  const pushAppearances = (
    variantSlug: string,
    ownerPrefix: string,
    category: string,
    characterId?: number,
    sagaSlug?: string,
  ) => {
    const visual = resolveCharacterSagaVisual(variantSlug, characterId, sagaSlug);
    if (!visual?.appearances?.length) return;
    visual.appearances.forEach((app, idx) => {
      const dedupeKey = `${ownerPrefix}|${app.label}|${app.image}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);
      items.push({
        id: `form:${variantSlug}:${idx}`,
        label: app.altText || `${ownerPrefix} — ${app.label}`,
        image: app.image,
        category,
      });
    });
  };

  for (const gokuSaga of GOKU_TIERLIST_SAGAS) {
    pushAppearances(gokuSaga.slug, "Son Goku", eraCategory(gokuSaga.series), 1);
  }

  for (const profile of ALL_TEAM_PROFILES) {
    if (profile.characterId === 64) continue;
    for (const saga of profile.sagas) {
      pushAppearances(
        saga.slug,
        saga.displayName,
        eraCategory(saga.sagaSeries),
        profile.characterId,
        saga.sagaSlug,
      );
    }
  }

  return items.slice(0, limit);
}
