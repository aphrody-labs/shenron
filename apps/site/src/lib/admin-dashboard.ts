import { z } from "zod";

const measurement = z.number().finite().nonnegative();

export const CatalogCounts = z.object({
  episodes: measurement,
  movies: measurement,
  sagas: measurement,
  games: measurement,
  characters: measurement,
  mangaVolumes: measurement,
  mangaChapters: measurement,
  databooks: measurement,
  timeline: measurement,
});
export type CatalogCountsData = z.infer<typeof CatalogCounts>;

export const DatabaseHealth = z.object({
  configured: z.boolean(),
  connected: z.boolean(),
  latencyMs: measurement,
});

export const CacheHealth = z.object({
  backend: z.string(),
  connected: z.boolean(),
  memoryEntries: measurement,
});

export const DashboardMonitoring = z.object({
  ok: z.boolean(),
  status: z.string(),
  runtime: z.string(),
  version: z.string(),
  database: DatabaseHealth,
  cache: CacheHealth,
  catalog: CatalogCounts,
});
export type DashboardMonitoringData = z.infer<typeof DashboardMonitoring>;

export const DashboardTotals = z.object({
  users: measurement,
  shopItems: measurement,
  tickets: measurement,
  catalog: CatalogCounts,
});
export type DashboardTotalsData = z.infer<typeof DashboardTotals>;

export const DashboardPipeline = z.object({
  ok: z.boolean(),
  runtime: z.string(),
  ragChunks: measurement,
  mangaPages: measurement,
  catalog: CatalogCounts,
});
export type DashboardPipelineData = z.infer<typeof DashboardPipeline>;

export const DashboardBotEntry = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(["online", "degraded", "offline"]),
  runtime: z.string(),
  users: measurement,
});
export type DashboardBot = z.infer<typeof DashboardBotEntry>;

export const DashboardBots = z.object({
  bots: z.array(DashboardBotEntry),
  total: measurement,
});
export type DashboardBotsData = z.infer<typeof DashboardBots>;

export const LIVE_SERVICE_IDS = [
  "api",
  "database",
  "redis",
  "bot",
  "mcp",
  "docs",
  "cdn",
  "arena",
] as const;
export type LiveServiceId = (typeof LIVE_SERVICE_IDS)[number];

export const LiveServiceSchema = z.object({
  id: z.enum(LIVE_SERVICE_IDS),
  label: z.string(),
  state: z.enum(["ok", "degraded", "down", "unknown"]),
  latencyMs: measurement.nullable(),
  detail: z.string(),
});

export const LiveRuntimeSchema = z.object({
  runtime: z.string(),
  version: z.string(),
  cacheBackend: z.string(),
  cacheEntries: measurement,
  corpusDocs: measurement.nullable(),
});

export const DashboardLive = z.object({
  services: z.array(LiveServiceSchema),
  runtime: LiveRuntimeSchema.nullable(),
  sampledAt: z.iso.datetime({ offset: true }),
  refreshAfterMs: measurement,
});
export type LiveDashboardResponse = z.infer<typeof DashboardLive>;
export type LiveService = LiveDashboardResponse["services"][number];

export function dashboardHealthy(data: LiveDashboardResponse | undefined): boolean {
  if (!data || data.services.length !== LIVE_SERVICE_IDS.length) return false;
  const ids = new Set(data.services.map((service) => service.id));
  return (
    ids.size === LIVE_SERVICE_IDS.length &&
    data.services.every((service) => service.state === "ok")
  );
}

export function totalCatalogItems(catalog: CatalogCountsData | undefined): number | null {
  if (!catalog) return null;
  return (
    catalog.episodes +
    catalog.movies +
    catalog.sagas +
    catalog.games +
    catalog.characters +
    catalog.mangaVolumes +
    catalog.mangaChapters +
    catalog.databooks +
    catalog.timeline
  );
}
