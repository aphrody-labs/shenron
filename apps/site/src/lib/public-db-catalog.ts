// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { cache } from "react";
import { DEFAULT_PUBLIC_ORIGINS } from "@aphrody/shenron-config/public-urls";
import { API_URL, SITE_URL } from "@/lib/config";
import { dbUniverse } from "@/lib/db-universe";
import { getPublicCorpusStats, type PublicCorpusStats } from "@/lib/public-corpus-stats";

export type DbUniverseCounts = NonNullable<Awaited<ReturnType<typeof dbUniverse.counts>>>;
export type PublicDbTableKey = keyof DbUniverseCounts;

export interface PublicDbTableMeta {
  key: PublicDbTableKey;
  catalogCategory: string;
  wikiPath: string;
  v1Path: string | null;
}

/**
 * Exhaustive descriptor for every visible table counted by `dbUniverse.counts()`.
 * Used both by `/api/public/db` and by public open-data pages (`/assets`, `/catalog`, `/stats`, `/about`, `/credits`).
 */
export const PUBLIC_DB_TABLES: readonly PublicDbTableMeta[] = [
  {
    key: "characters",
    catalogCategory: "characters",
    wikiPath: "/wiki/characters",
    v1Path: "/api/v1/characters",
  },
  {
    key: "planets",
    catalogCategory: "planets",
    wikiPath: "/wiki/planets",
    v1Path: "/api/v1/planets",
  },
  { key: "sagas", catalogCategory: "sagas", wikiPath: "/wiki/sagas", v1Path: "/api/v1/sagas" },
  { key: "arcs", catalogCategory: "arcs", wikiPath: "/wiki/arcs", v1Path: "/api/v1/arcs" },
  { key: "movies", catalogCategory: "movies", wikiPath: "/wiki/movies", v1Path: "/api/v1/movies" },
  {
    key: "episodes",
    catalogCategory: "episodes",
    wikiPath: "/wiki/episodes",
    v1Path: "/api/v1/episodes",
  },
  { key: "games", catalogCategory: "games", wikiPath: "/wiki/games", v1Path: "/api/v1/games" },
  { key: "races", catalogCategory: "races", wikiPath: "/wiki/races", v1Path: "/api/v1/races" },
  {
    key: "techniques",
    catalogCategory: "techniques",
    wikiPath: "/wiki/techniques",
    v1Path: "/api/v1/techniques",
  },
  {
    key: "transformations",
    catalogCategory: "transformations",
    wikiPath: "/wiki/transformations",
    v1Path: "/api/v1/transformations",
  },
  {
    key: "mangaVolumes",
    catalogCategory: "manga",
    wikiPath: "/wiki/manga",
    v1Path: "/api/v1/manga",
  },
  {
    key: "mangaChapters",
    catalogCategory: "manga_chapters",
    wikiPath: "/wiki/manga",
    v1Path: "/api/v1/manga",
  },
  {
    key: "databooks",
    catalogCategory: "databooks",
    wikiPath: "/wiki/databooks",
    v1Path: "/api/v1/databooks",
  },
  { key: "news", catalogCategory: "news", wikiPath: "/news", v1Path: "/api/v1/news" },
  { key: "tools", catalogCategory: "tools", wikiPath: "/wiki/tools", v1Path: "/api/v1/tools" },
  {
    key: "battles",
    catalogCategory: "battles",
    wikiPath: "/wiki/battles",
    v1Path: "/api/v1/battles",
  },
  {
    key: "timelineEvents",
    catalogCategory: "timeline_events",
    wikiPath: "/wiki/timeline",
    v1Path: "/api/v1/timeline",
  },
  {
    key: "powerLevels",
    catalogCategory: "power_levels",
    wikiPath: "/wiki/power-levels",
    v1Path: "/api/v1/power-levels",
  },
  { key: "items", catalogCategory: "items", wikiPath: "/wiki/items", v1Path: "/api/v1/items" },
  {
    key: "dragons",
    catalogCategory: "dragons",
    wikiPath: "/wiki/dragons",
    v1Path: "/api/v1/dragons",
  },
  { key: "wishes", catalogCategory: "wishes", wikiPath: "/wiki/wishes", v1Path: "/api/v1/wishes" },
  {
    key: "locations",
    catalogCategory: "locations",
    wikiPath: "/wiki/locations",
    v1Path: "/api/v1/locations",
  },
  {
    key: "tournaments",
    catalogCategory: "tournaments",
    wikiPath: "/wiki/tournaments",
    v1Path: "/api/v1/tournaments",
  },
  {
    key: "voiceActors",
    catalogCategory: "voice_actors",
    wikiPath: "/wiki/staff",
    v1Path: "/api/v1/voice-actors",
  },
  {
    key: "soundtracks",
    catalogCategory: "soundtracks",
    wikiPath: "/wiki/music",
    v1Path: "/api/v1/soundtracks",
  },
] as const;

export interface PublicDbTableEntry {
  key: PublicDbTableKey;
  catalogCategory: string;
  count: number | null;
  wikiUrl: string;
  catalogUrl: string;
  catalogApiUrl: string;
  publicApiUrl: string | null;
  v1ApiUrl: string | null;
}

export interface PublicDbCatalogPayload {
  generatedAt: string;
  available: boolean;
  origins: {
    site: string;
    api: string;
    cdn: string;
  };
  tableCount: number;
  totalRecords: number | null;
  tables: PublicDbTableEntry[];
  corpus: PublicCorpusStats;
  endpoints: {
    publicDb: string;
    catalog: string;
    openapi: string;
    v1Base: string;
    publicV1Base: string;
    assetsContext: string;
    assetsCompose: string;
    toriyamaSvg: string;
    gallery: string;
    mcp: string;
    cdn: string;
    cdnCatalog: string;
  };
}

export const getPublicDbCatalog = cache(async (): Promise<PublicDbCatalogPayload> => {
  const [counts, corpus] = await Promise.all([dbUniverse.counts(), getPublicCorpusStats()]);
  const siteOrigin = SITE_URL.replace(/\/+$/, "");
  const rawApiOrigin = API_URL.replace(/\/+$/, "");
  const apiOrigin =
    rawApiOrigin === "https://bot.dragonballfr.com" ? "https://api.dragonballfr.com" : rawApiOrigin;
  const cdnOrigin = DEFAULT_PUBLIC_ORIGINS.cdn.replace(/\/+$/, "");

  const tables: PublicDbTableEntry[] = PUBLIC_DB_TABLES.map((meta) => {
    const count = counts ? counts[meta.key] : null;
    const catalogUrl = `/catalog/${meta.catalogCategory}`;
    const catalogApiUrl = `/api/catalog?category=${encodeURIComponent(meta.catalogCategory)}`;
    return {
      key: meta.key,
      catalogCategory: meta.catalogCategory,
      count,
      wikiUrl: meta.wikiPath,
      catalogUrl,
      catalogApiUrl,
      publicApiUrl: meta.v1Path
        ? `${siteOrigin}/api/public${meta.v1Path.replace(/^\/api/, "")}`
        : null,
      v1ApiUrl: meta.v1Path ? `${apiOrigin}${meta.v1Path}` : null,
    };
  });

  const totalRecords = counts ? tables.reduce((sum, entry) => sum + (entry.count ?? 0), 0) : null;

  return {
    generatedAt: new Date().toISOString(),
    available: counts !== null,
    origins: {
      site: siteOrigin,
      api: apiOrigin,
      cdn: `${cdnOrigin}/`,
    },
    tableCount: tables.length,
    totalRecords,
    tables,
    corpus,
    endpoints: {
      publicDb: `${siteOrigin}/api/catalog/db`,
      catalog: `${siteOrigin}/api/catalog`,
      openapi: `${siteOrigin}/api/openapi.json`,
      v1Base: `${apiOrigin}/api/v1/`,
      publicV1Base: `${siteOrigin}/api/public/v1/`,
      assetsContext: `${siteOrigin}/api/assets/context`,
      assetsCompose: `${siteOrigin}/api/assets/compose`,
      toriyamaSvg: `${siteOrigin}/api/assets/toriyama-svg`,
      gallery: `${siteOrigin}/api/gallery`,
      mcp: `${siteOrigin}/mcp`,
      cdn: `${cdnOrigin}/`,
      cdnCatalog: `${siteOrigin}/catalog/assets`,
    },
  };
});
