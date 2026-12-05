// SPDX-License-Identifier: Apache-2.0
import "server-only";
import fichesData from "@/data/characters/fiches.json";
import type { CharacterFicheRecord } from "@/lib/character-fiches-enrichment";

const FICHES_BY_ID = fichesData as unknown as Record<string, CharacterFicheRecord>;

/** Return the curated/generated 7-section fiche record for a character ID, if present. */
export function getCharacterFicheRecord(id: number): CharacterFicheRecord | null {
  return FICHES_BY_ID[String(id)] ?? null;
}
