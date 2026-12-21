// SPDX-License-Identifier: Apache-2.0

/**
 * Canonical saga ranges by manga edition (Tankōbon 42 vols, Kanzenban 34 vols,
 * Dragon Ball Super 24+ vols). Used for quick arc filtering and the collector strip.
 */
export interface MangaSagaRange {
  id: string;
  start: number;
  end: number;
  /** Tailwind accent token for the saga bar in the collector strip. */
  accentClass: string;
}

const DB_TANKOBON_SAGAS: readonly MangaSagaRange[] = [
  { id: "pilaf", start: 1, end: 5, accentClass: "bg-amber-400" },
  { id: "redRibbon", start: 6, end: 11, accentClass: "bg-red-500" },
  { id: "piccolo", start: 12, end: 16, accentClass: "bg-emerald-500" },
  { id: "saiyan", start: 17, end: 20, accentClass: "bg-orange-500" },
  { id: "namek", start: 21, end: 28, accentClass: "bg-purple-500" },
  { id: "cell", start: 29, end: 35, accentClass: "bg-lime-500" },
  { id: "buu", start: 36, end: 42, accentClass: "bg-pink-500" },
];

const DB_KANZENBAN_SAGAS: readonly MangaSagaRange[] = [
  { id: "childhood", start: 1, end: 8, accentClass: "bg-amber-400" },
  { id: "piccolo", start: 9, end: 13, accentClass: "bg-emerald-500" },
  { id: "saiyan", start: 14, end: 16, accentClass: "bg-orange-500" },
  { id: "namek", start: 17, end: 22, accentClass: "bg-purple-500" },
  { id: "cell", start: 23, end: 28, accentClass: "bg-lime-500" },
  { id: "buu", start: 29, end: 34, accentClass: "bg-pink-500" },
];

const DBS_SAGAS: readonly MangaSagaRange[] = [
  { id: "gods", start: 1, end: 2, accentClass: "bg-sky-400" },
  { id: "gokuBlack", start: 3, end: 5, accentClass: "bg-fuchsia-500" },
  { id: "top", start: 5, end: 9, accentClass: "bg-indigo-500" },
  { id: "moro", start: 9, end: 15, accentClass: "bg-emerald-500" },
  { id: "granolah", start: 16, end: 20, accentClass: "bg-amber-400" },
  { id: "superHero", start: 21, end: 26, accentClass: "bg-red-500" },
];

export function sagasForMangaCollection(collection: string): readonly MangaSagaRange[] {
  if (collection === "DB" || collection === "DBJP" || collection === "color" || collection === "DBFC") {
    return DB_TANKOBON_SAGAS;
  }
  if (collection === "DBKZ") {
    return DB_KANZENBAN_SAGAS;
  }
  if (collection === "DBS" || collection === "DBSJP") {
    return DBS_SAGAS;
  }
  return [];
}

export function sagaAccentForVolume(collection: string, volumeNumber: number): string | null {
  const sagas = sagasForMangaCollection(collection);
  const match = sagas.find((s) => volumeNumber >= s.start && volumeNumber <= s.end);
  return match?.accentClass ?? null;
}
