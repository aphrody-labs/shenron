// SPDX-License-Identifier: Apache-2.0
/**
 * Pure client-safe types and smart/fuzzy search scoring for the TV Gallery.
 */
export type GalleryMediaKind = "image" | "video" | "svg" | "community";
export type GallerySort = "relevance" | "newest" | "oldest" | "title_asc" | "title_desc";

export interface GalleryItem {
  id: string;
  title: string;
  titleJa?: string | null;
  kind: GalleryMediaKind;
  entityType: "character" | "episode" | "movie" | "manga" | "databook" | "svg" | "community";
  entityId: string;
  series: string;
  mimeType: string;
  thumbnailUrl: string;
  url: string;
  downloadUrl: string;
  contextUrl: string;
  composeUrl: string;
  tags: string[];
  author?: string | null;
  createdAt: string;
  score?: number;
}

export interface GallerySearchResponse {
  total: number;
  limit: number;
  offset: number;
  query: string;
  sort: GallerySort;
  counts: Record<GalleryMediaKind | "all", number>;
  items: GalleryItem[];
}

export function normalizeFuzzy(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, " ")
    .trim();
}

/** Bounded Levenshtein distance (early exit past `maxDist`). */
export function boundedLevenshtein(a: string, b: string, maxDist = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j]!;
  }
  return prev[b.length]!;
}

export function scoreGalleryItem(item: GalleryItem, rawQuery: string): number {
  const q = normalizeFuzzy(rawQuery);
  if (!q) return 1;
  const titleNorm = normalizeFuzzy(item.title);
  const haystack = normalizeFuzzy(
    [item.title, item.titleJa ?? "", item.series, item.entityType, item.kind, ...item.tags].join(
      " ",
    ),
  );
  let score = 0;
  if (titleNorm === q) score += 120;
  else if (titleNorm.startsWith(q)) score += 85;
  else if (titleNorm.includes(q)) score += 55;
  else if (haystack.includes(q)) score += 40;

  const queryTokens = q.split(" ").filter(Boolean);
  const hayTokens = haystack.split(" ").filter(Boolean);
  for (const qt of queryTokens) {
    if (hayTokens.some((ht) => ht === qt)) {
      score += 32;
    } else if (hayTokens.some((ht) => ht.startsWith(qt) || ht.includes(qt))) {
      score += 20;
    } else if (qt.length >= 3) {
      const bestDist = hayTokens.reduce(
        (best, ht) => Math.min(best, boundedLevenshtein(qt, ht, 2)),
        3,
      );
      if (bestDist === 1) score += 16;
      else if (bestDist === 2 && qt.length >= 5) score += 9;
    }
  }
  return score;
}
