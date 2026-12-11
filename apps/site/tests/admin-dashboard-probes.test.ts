import { describe, expect, test } from "bun:test";
import {
  DashboardBots,
  DashboardMonitoring,
  DashboardPipeline,
  DashboardTotals,
  LIVE_SERVICE_IDS,
  dashboardHealthy,
  totalCatalogItems,
} from "../src/lib/admin-dashboard";

const sampleCatalog = {
  episodes: 881,
  movies: 28,
  sagas: 41,
  games: 70,
  characters: 683,
  mangaVolumes: 329,
  mangaChapters: 979,
  databooks: 448,
  timeline: 32,
};

describe("dashboard contracts", () => {
  test("accepts real Rust API monitoring, totals, pipeline, and bots payloads", () => {
    expect(
      DashboardMonitoring.safeParse({
        ok: true,
        status: "healthy",
        runtime: "rust",
        version: "1.4.6",
        database: { configured: true, connected: true, latencyMs: 1 },
        cache: { backend: "redis-8", connected: true, memoryEntries: 13 },
        catalog: sampleCatalog,
      }).success,
    ).toBe(true);

    expect(
      DashboardTotals.safeParse({
        users: 8675,
        shopItems: 67,
        tickets: 34,
        catalog: sampleCatalog,
      }).success,
    ).toBe(true);

    expect(
      DashboardPipeline.safeParse({
        ok: true,
        runtime: "rust",
        ragChunks: 2,
        mangaPages: 12593,
        catalog: sampleCatalog,
      }).success,
    ).toBe(true);

    expect(
      DashboardBots.safeParse({
        bots: [
          {
            id: "shenron-bot",
            name: "Shenron",
            status: "online",
            runtime: "bun-gateway-rust-api",
            users: 8675,
          },
        ],
        total: 1,
      }).success,
    ).toBe(true);

    expect(totalCatalogItems(sampleCatalog)).toBe(3491);
  });

  test("unknown, missing and duplicate services cannot produce an all-healthy summary", () => {
    const base = {
      runtime: {
        runtime: "rust",
        version: "1.4.6",
        cacheBackend: "redis-8",
        cacheEntries: 13,
        corpusDocs: 2,
      },
      sampledAt: "2026-10-13T12:00:00Z",
      refreshAfterMs: 10000,
    };
    const services = LIVE_SERVICE_IDS.map((id) => ({
      id,
      label: id,
      state: "ok" as const,
      latencyMs: 1,
      detail: "response_ok",
    }));
    expect(dashboardHealthy({ ...base, services })).toBe(true);
    expect(dashboardHealthy(undefined)).toBe(false);
    expect(dashboardHealthy({ ...base, services: services.slice(1) })).toBe(false);
    expect(
      dashboardHealthy({
        ...base,
        services: services.map((service) => Object.assign({}, service, { id: "api" as const })),
      }),
    ).toBe(false);
    expect(
      dashboardHealthy({
        ...base,
        services: services.map((service) =>
          Object.assign({}, service, { state: "unknown" as const }),
        ),
      }),
    ).toBe(false);
  });

  test("a liveness or HTML response is insufficient for monitoring", () => {
    expect(DashboardMonitoring.safeParse({ status: "ok" }).success).toBe(false);
    expect(DashboardMonitoring.safeParse("<html>login</html>").success).toBe(false);
  });
});
