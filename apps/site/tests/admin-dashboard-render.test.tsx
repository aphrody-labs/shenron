import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import DashboardPage from "../src/app/admin/dashboard/page";
import { LIVE_SERVICE_IDS } from "../src/lib/admin-dashboard";
import fr from "../messages/fr.json";
import en from "../messages/en.json";
import ja from "../messages/ja.json";

const catalog = {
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

const monitoring = {
  ok: true,
  status: "healthy",
  runtime: "rust",
  version: "1.4.6",
  database: { configured: true, connected: true, latencyMs: 1 },
  cache: { backend: "redis-8", connected: true, memoryEntries: 13 },
  catalog,
};

const bot = {
  id: "shenron-bot",
  name: "Shenron",
  status: "online" as const,
  runtime: "bun-gateway-rust-api",
  users: 8675,
};

function render(
  locale: "fr" | "en" | "ja",
  options: {
    unknown?: boolean;
    botsMissing?: boolean;
    offline?: boolean;
    monitoringError?: boolean;
    statsError?: boolean;
    botsError?: boolean;
    liveError?: boolean;
  } = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  if (!options.botsMissing)
    client.setQueryData(["admin", "dashboard-bots"], {
      bots: [{ ...bot, status: options.offline ? "offline" : "online" }],
      total: 1,
    });
  client.setQueryData(["admin", "dashboard-monitoring"], monitoring);
  client.setQueryData(["admin", "dashboard-totals"], {
    users: 8675,
    shopItems: 67,
    tickets: 34,
    catalog,
  });
  client.setQueryData(["admin", "dashboard-pipeline"], {
    ok: true,
    runtime: "rust",
    ragChunks: 2,
    mangaPages: 12593,
    catalog,
  });
  client.setQueryData(["admin", "dashboard-live"], {
    services: LIVE_SERVICE_IDS.map((id) => ({
      id,
      label: id,
      state: options.unknown && id === "redis" ? "unknown" : "ok",
      latencyMs: 4,
      detail: "response_ok",
    })),
    runtime: {
      runtime: "rust",
      version: "1.4.6",
      cacheBackend: "redis-8",
      cacheEntries: 13,
      corpusDocs: 2,
    },
    sampledAt: "2026-10-10T12:00:00Z",
    refreshAfterMs: 10000,
  });
  for (const [key, failed] of [
    ["dashboard-monitoring", options.monitoringError],
    ["dashboard-totals", options.statsError],
    ["dashboard-bots", options.botsError],
    ["dashboard-live", options.liveError],
  ] as const) {
    if (failed)
      client
        .getQueryCache()
        .find({ queryKey: ["admin", key] })
        ?.setState({ status: "error", error: new Error("Probe failed") });
  }
  try {
    return renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <NextIntlClientProvider
          locale={locale}
          messages={{ fr, en, ja }[locale]}
          timeZone="Europe/Paris"
        >
          <DashboardPage />
        </NextIntlClientProvider>
      </QueryClientProvider>,
    );
  } finally {
    client.clear();
  }
}

describe("admin dashboard rendered evidence", () => {
  test("failed metric refreshes stop presenting cached values as current", () => {
    const unavailableMonitoring = render("fr", { monitoringError: true });
    expect(unavailableMonitoring).toContain(fr.adminDashboard.hostUnavailable);
    expect(unavailableMonitoring).not.toContain("v1.4.6");
    const stats = render("en", { statsError: true });
    expect(stats).not.toContain("67 shop items");
    const bots = render("fr", { botsError: true });
    expect(bots).toContain(fr.adminDashboard.botsUnavailable);
    expect(bots).not.toContain("bun-gateway-rust-api");
  });

  test("failed live refresh hides cached service evidence", () => {
    const html = render("fr", { liveError: true });
    expect(html).toContain(fr.adminDashboard.liveError);
    expect(html).not.toContain(fr.adminDashboard.healthy);
    expect(html).not.toContain(fr.adminDashboard.technical);
  });

  for (const locale of ["fr", "en", "ja"] as const) {
    test(`renders real metrics and all dictionary keys in ${locale}`, () => {
      const html = render(locale);
      const messages = { fr, en, ja }[locale].adminDashboard;
      expect(html).toContain(messages.title);
      expect(html).toContain(messages.healthy);
      expect(html).toContain("Shenron");
      expect(html).toContain("rust");
      expect(html).toContain("redis-8");
      expect(html).not.toContain("adminDashboard.");
      expect(html).not.toContain("MISSING_MESSAGE");
    });
  }

  test("unknown service and offline Discord never render an all-healthy summary", () => {
    expect(render("fr", { unknown: true })).not.toContain(fr.adminDashboard.healthy);
    expect(render("fr", { offline: true })).not.toContain(fr.adminDashboard.healthy);
  });

  test("missing bots stay unmeasured", () => {
    const missing = render("fr", { botsMissing: true });
    expect(missing).not.toContain(fr.adminDashboard.healthy);
  });
});
