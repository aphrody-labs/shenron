// SPDX-License-Identifier: Apache-2.0
/**
 * Pure client-safe types, smart/fuzzy search scoring, faceted filtering, and pagination
 * for the TV Gallery.
 */
export type GalleryMediaKind = "image" | "video" | "svg" | "community";

export type GalleryEntityType =
  | "character"
  | "variant"
  | "episode"
  | "movie"
  | "manga"
  | "chapter"
  | "databook"
  | "interview"
  | "transformation"
  | "technique"
  | "battle"
  | "saga"
  | "planet"
  | "game"
  | "item"
  | "dragon"
  | "location"
  | "voice_actor"
  | "contributor"
  | "card"
  | "news"
  | "post"
  | "asset"
  | "orphan"
  | "svg"
  | "community";

export type GalleryLinkedFilter = "all" | "linked" | "orphan";

export type GallerySort =
  | "relevance"
  | "newest"
  | "oldest"
  | "title_asc"
  | "title_desc"
  | "series"
  | "entity";

export interface GalleryItem {
  id: string;
  title: string;
  titleJa?: string | null;
  kind: GalleryMediaKind;
  entityType: string;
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
  linked?: boolean;
  bucket?: string;
  score?: number;
}

export interface GalleryFacets {
  byKind: Record<GalleryMediaKind | "all", number>;
  byEntity: Record<string, number>;
  bySeries: Record<string, number>;
  byLinked: Record<GalleryLinkedFilter, number>;
  byBucket: Record<string, number>;
}

export interface GallerySearchResponse {
  total: number;
  limit: number;
  offset: number;
  page: number;
  totalPages: number;
  hasMore: boolean;
  query: string;
  sort: GallerySort;
  counts: Record<GalleryMediaKind | "all", number>;
  facets: GalleryFacets;
  items: GalleryItem[];
}

export interface GalleryFilterOptions {
  q?: string | null;
  kind?: string | null;
  series?: string | null;
  entity?: string | null;
  linked?: string | null;
  bucket?: string | null;
  sort?: string | null;
  page?: number | null;
  limit?: number;
  offset?: number;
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
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  const curr = Array.from({ length: b.length + 1 }, () => 0);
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
    [
      item.title,
      item.titleJa ?? "",
      item.series,
      item.entityType,
      item.kind,
      item.bucket ?? "",
      ...item.tags,
    ].join(" "),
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

export function isItemOrphan(item: GalleryItem): boolean {
  return item.linked === false || item.entityType === "orphan";
}

export function computeGalleryFacets(items: readonly GalleryItem[]): GalleryFacets {
  const byKind: Record<GalleryMediaKind | "all", number> = {
    all: items.length,
    image: 0,
    video: 0,
    svg: 0,
    community: 0,
  };
  const byEntity: Record<string, number> = {};
  const bySeries: Record<string, number> = {};
  const byLinked: Record<GalleryLinkedFilter, number> = {
    all: items.length,
    linked: 0,
    orphan: 0,
  };
  const byBucket: Record<string, number> = {};

  for (const item of items) {
    byKind[item.kind] = (byKind[item.kind] ?? 0) + 1;
    byEntity[item.entityType] = (byEntity[item.entityType] ?? 0) + 1;
    const seriesKey = (item.series || "DB").toUpperCase();
    bySeries[seriesKey] = (bySeries[seriesKey] ?? 0) + 1;
    if (isItemOrphan(item)) byLinked.orphan += 1;
    else byLinked.linked += 1;
    const bucketKey = item.bucket || item.entityType;
    byBucket[bucketKey] = (byBucket[bucketKey] ?? 0) + 1;
  }

  return { byKind, byEntity, bySeries, byLinked, byBucket };
}

export function filterAndPaginateGallery(
  allItems: readonly GalleryItem[],
  opts: GalleryFilterOptions,
): GallerySearchResponse {
  const q = (opts.q ?? "").trim();
  const kind = (opts.kind ?? "all").toLowerCase();
  const series = (opts.series ?? "all").toUpperCase();
  const entity = (opts.entity ?? "all").toLowerCase();
  const linkedRaw = (opts.linked ?? "all").toLowerCase();
  const linked: GalleryLinkedFilter =
    linkedRaw === "linked" || linkedRaw === "orphan" ? linkedRaw : "all";
  const bucket = (opts.bucket ?? "all").toLowerCase();

  const rawSort = (opts.sort ?? (q ? "relevance" : "newest")).toLowerCase();
  const sort: GallerySort =
    rawSort === "relevance" ||
    rawSort === "newest" ||
    rawSort === "oldest" ||
    rawSort === "title_asc" ||
    rawSort === "title_desc" ||
    rawSort === "series" ||
    rawSort === "entity"
      ? rawSort
      : "relevance";

  const scored = q
    ? allItems
        .map((item) => ({ ...item, score: scoreGalleryItem(item, q) }))
        .filter((item) => (item.score ?? 0) > 0)
    : allItems.map((item) => ({ ...item, score: 1 }));

  const facets = computeGalleryFacets(scored);

  let filtered = scored;
  if (kind !== "all") {
    filtered = filtered.filter((item) => item.kind === kind);
  }
  if (series !== "ALL") {
    filtered = filtered.filter((item) => (item.series || "").toUpperCase() === series);
  }
  if (entity !== "all") {
    filtered = filtered.filter((item) => item.entityType === entity);
  }
  if (linked === "orphan") {
    filtered = filtered.filter((item) => isItemOrphan(item));
  } else if (linked === "linked") {
    filtered = filtered.filter((item) => !isItemOrphan(item));
  }
  if (bucket !== "all") {
    filtered = filtered.filter((item) => (item.bucket ?? item.entityType).toLowerCase() === bucket);
  }

  if (sort === "relevance") {
    filtered.sort(
      (a, b) => (b.score ?? 0) - (a.score ?? 0) || b.createdAt.localeCompare(a.createdAt),
    );
  } else if (sort === "newest") {
    filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } else if (sort === "oldest") {
    filtered.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } else if (sort === "title_asc") {
    filtered.sort((a, b) => a.title.localeCompare(b.title));
  } else if (sort === "title_desc") {
    filtered.sort((a, b) => b.title.localeCompare(a.title));
  } else if (sort === "series") {
    filtered.sort((a, b) => a.series.localeCompare(b.series) || a.title.localeCompare(b.title));
  } else if (sort === "entity") {
    filtered.sort(
      (a, b) => a.entityType.localeCompare(b.entityType) || a.title.localeCompare(b.title),
    );
  }

  const limit = Math.min(Math.max(Number(opts.limit ?? 60) || 60, 1), 120);
  const hasExplicitPage =
    opts.page !== undefined && opts.page !== null && Number.isFinite(opts.page) && opts.page >= 1;
  const page = hasExplicitPage
    ? Math.floor(opts.page!)
    : Math.floor(Math.max(Number(opts.offset ?? 0) || 0, 0) / limit) + 1;
  const offset = hasExplicitPage ? (page - 1) * limit : Math.max(Number(opts.offset ?? 0) || 0, 0);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const items = filtered.slice(offset, offset + limit);

  return {
    total,
    limit,
    offset,
    page,
    totalPages,
    hasMore: offset + items.length < total,
    query: q,
    sort,
    counts: facets.byKind,
    facets,
    items,
  };
}
