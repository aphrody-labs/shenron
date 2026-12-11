import { expect, test } from "bun:test";
import { DashboardLive, LIVE_SERVICE_IDS } from "../src/lib/admin-dashboard";

const live = {
  services: LIVE_SERVICE_IDS.map((id) => ({
    id,
    label: id,
    state: "ok" as const,
    latencyMs: 5,
    detail: "response_ok",
  })),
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

test("live dashboard rejects invalid timestamps before rendering them", () => {
  expect(DashboardLive.safeParse(live).success).toBe(true);
  expect(DashboardLive.safeParse({ ...live, sampledAt: "invalid" }).success).toBe(false);
});

test("live dashboard accepts ISO timestamps with timezone offsets", () => {
  expect(
    DashboardLive.safeParse({
      ...live,
      sampledAt: "2026-10-13T14:00:00+02:00",
    }).success,
  ).toBe(true);
});
