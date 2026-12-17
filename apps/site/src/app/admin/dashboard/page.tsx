"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Bot,
  CircleAlert,
  Coins,
  Command,
  Database,
  Globe,
  HardDrive,
  Layers,
  MessageSquare,
  Palette,
  PanelsTopLeft,
  Radio,
  RefreshCw,
  Server,
  Settings,
  Shield,
  Swords,
  TrendingUp,
  Users,
} from "lucide-react";
import { api } from "@/lib/admin-api";
import { AdminPageHeader } from "@aphrody/shenron-ui/admin";
import styles from "./Dashboard.module.css";
import {
  DashboardBots,
  DashboardLive,
  DashboardMonitoring,
  DashboardPipeline,
  DashboardTotals,
  dashboardHealthy,
  totalCatalogItems,
  type CatalogCountsData,
  type DashboardBot,
  type LiveDashboardResponse,
  type LiveService,
} from "@/lib/admin-dashboard";

async function getLiveDashboard(
  signal: AbortSignal,
  fresh = false,
): Promise<LiveDashboardResponse> {
  const url = fresh ? "/api/admin/dashboard-live?fresh=1" : "/api/admin/dashboard-live";
  const response = await fetch(url, { cache: "no-store", signal });
  if (!response.ok) throw new Error(`Live dashboard probe unavailable (HTTP ${response.status})`);
  return DashboardLive.parse(await response.json());
}

type QuickActionItem = {
  href: string;
  namespace: "adminDashboard" | "adminDesign";
  label: string;
  description: string;
  icon: typeof PanelsTopLeft;
};

const QUICK_ACTIONS: readonly QuickActionItem[] = [
  {
    href: "/studio",
    namespace: "adminDashboard",
    label: "studio",
    description: "studioDescription",
    icon: PanelsTopLeft,
  },
  {
    href: "/admin/wiki",
    namespace: "adminDashboard",
    label: "wiki",
    description: "wikiDescription",
    icon: BookOpen,
  },
  {
    href: "/admin/cards",
    namespace: "adminDashboard",
    label: "cards",
    description: "cardsDescription",
    icon: Layers,
  },
  {
    href: "/admin/levels",
    namespace: "adminDashboard",
    label: "levels",
    description: "levelsDescription",
    icon: TrendingUp,
  },
  {
    href: "/admin/moderation",
    namespace: "adminDashboard",
    label: "moderation",
    description: "moderationDescription",
    icon: Shield,
  },
  {
    href: "/admin/economy",
    namespace: "adminDashboard",
    label: "economy",
    description: "economyDescription",
    icon: Coins,
  },
  {
    href: "/admin/send",
    namespace: "adminDashboard",
    label: "send",
    description: "sendDescription",
    icon: MessageSquare,
  },
  {
    href: "/admin/settings",
    namespace: "adminDashboard",
    label: "settings",
    description: "settingsDescription",
    icon: Settings,
  },
  {
    href: "/admin/design",
    namespace: "adminDesign",
    label: "title",
    description: "designDescription",
    icon: Palette,
  },
  {
    href: "/admin/home",
    namespace: "adminDesign",
    label: "homeLayout",
    description: "homeLayoutDescription",
    icon: PanelsTopLeft,
  },
];

const SERVICE_COPY: Record<LiveService["id"], { label: string; description: string }> = {
  api: { label: "apiLabel", description: "apiDescription" },
  database: { label: "databaseLabel", description: "databaseDescription" },
  redis: { label: "redisLabel", description: "redisDescription" },
  bot: { label: "botLabel", description: "botDescription" },
  mcp: { label: "mcpLabel", description: "mcpDescription" },
  docs: { label: "docsLabel", description: "docsDescription" },
  cdn: { label: "cdnLabel", description: "cdnDescription" },
  arena: { label: "arenaLabel", description: "arenaDescription" },
};

const CATALOG_TILES: readonly {
  key: keyof CatalogCountsData | "mangaPages";
  href: string;
  labelKey: string;
}[] = [
  { key: "characters", href: "/admin/wiki/characters", labelKey: "catalog.characters" },
  { key: "episodes", href: "/admin/db-universe/episodes", labelKey: "catalog.episodes" },
  { key: "movies", href: "/admin/db-universe/movies", labelKey: "catalog.movies" },
  { key: "sagas", href: "/admin/db-universe/sagas", labelKey: "catalog.sagas" },
  { key: "games", href: "/admin/db-universe/games", labelKey: "catalog.games" },
  { key: "mangaVolumes", href: "/admin/wiki", labelKey: "catalog.mangaVolumes" },
  { key: "mangaChapters", href: "/admin/wiki", labelKey: "catalog.mangaChapters" },
  { key: "mangaPages", href: "/workshop/transcription", labelKey: "catalog.mangaPages" },
  { key: "databooks", href: "/admin/db-universe/databooks", labelKey: "catalog.databooks" },
  { key: "timeline", href: "/admin/timeline", labelKey: "catalog.timeline" },
];

export default function DashboardPage() {
  const tUi = useTranslations("uiInline");
  const queryClient = useQueryClient();
  const t = useTranslations("adminDashboard");
  const tDesign = useTranslations("adminDesign");
  const locale = useLocale();

  const bots = useQuery({
    queryKey: ["admin", "dashboard-bots"],
    queryFn: async ({ signal }) => DashboardBots.parse(await api.get("/bots", { signal })),
    refetchInterval: 30_000,
  });
  const health = useQuery({
    queryKey: ["admin", "dashboard-monitoring"],
    queryFn: async ({ signal }) =>
      DashboardMonitoring.parse(await api.get("/health/monitoring", { signal })),
    refetchInterval: 30_000,
  });
  const stats = useQuery({
    queryKey: ["admin", "dashboard-totals"],
    queryFn: async ({ signal }) =>
      DashboardTotals.parse(await api.get("/stats/totals", { signal })),
    refetchInterval: 60_000,
  });
  const pipeline = useQuery({
    queryKey: ["admin", "dashboard-pipeline"],
    queryFn: async ({ signal }) =>
      DashboardPipeline.parse(await api.get("/admin/pipeline", { signal })),
    refetchInterval: 60_000,
  });
  const live = useQuery({
    queryKey: ["admin", "dashboard-live"],
    queryFn: ({ signal }) => getLiveDashboard(signal),
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
  });
  const quizAudit = useQuery({
    queryKey: ["admin", "quiz-audit-summary"],
    queryFn: async ({ signal }) => {
      const res = await fetch("/api/admin/quiz-audit?summaryOnly=1", {
        cache: "no-store",
        signal,
      });
      if (!res.ok) return null;
      return (await res.json()) as {
        ok: boolean;
        summary: {
          totalPlayers: number;
          flaggedCount: number;
          criticalCount: number;
          suspectCount: number;
          watchCount: number;
        };
        flagged: Array<{
          discordId: string;
          username: string;
          score10: number;
          level: string;
          score: number;
          reasons: string[];
        }>;
      };
    },
    refetchInterval: 60_000,
  });

  const liveData = live.isError ? undefined : live.data;
  const botData = bots.isError ? undefined : bots.data;
  const monitoringData = health.isError ? undefined : health.data;
  const totalsData = stats.isError ? undefined : stats.data;
  const pipelineData = pipeline.isError ? undefined : pipeline.data;

  const catalog = monitoringData?.catalog ?? totalsData?.catalog ?? pipelineData?.catalog;
  const totalEntities = totalCatalogItems(catalog);
  const totalServices = liveData?.services.length ?? 0;
  const onlineServices = liveData?.services.filter((service) => service.state === "ok").length ?? 0;
  const unavailableServices = liveData?.services.filter((service) => service.state !== "ok") ?? [];
  const onlineBotsCount = botData?.bots.filter((bot) => bot.status === "online").length ?? 0;
  const totalBotsCount = botData?.bots.length ?? 0;

  const hasError =
    bots.isError || health.isError || stats.isError || pipeline.isError || live.isError;
  const isFetching =
    bots.isFetching ||
    health.isFetching ||
    stats.isFetching ||
    pipeline.isFetching ||
    live.isFetching;

  const allLiveServicesHealthy =
    dashboardHealthy(liveData) &&
    !hasError &&
    !bots.isPending &&
    !health.isPending &&
    !stats.isPending &&
    totalBotsCount > 0 &&
    onlineBotsCount === totalBotsCount &&
    monitoringData?.ok === true &&
    monitoringData.database.connected === true;

  const refresh = () => {
    void queryClient.fetchQuery({
      queryKey: ["admin", "dashboard-live"],
      queryFn: ({ signal }) => getLiveDashboard(signal, true),
    });
    void bots.refetch();
    void health.refetch();
    void stats.refetch();
    void pipeline.refetch();
  };

  return (
    <div className={styles.dashboard} data-admin-dashboard>
      <AdminPageHeader
        title={t("title")}
        description={t("intro")}
        actions={
          <>
            <button
              type="button"
              onClick={refresh}
              className={styles.toolbarButton}
              aria-busy={isFetching}
            >
              <RefreshCw
                className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {t("refresh")}
            </button>
            <Link href="/admin/services" className={styles.toolbarButton}>
              <Server className="h-4 w-4" aria-hidden="true" />
              {t("servicesLink")}
            </Link>
            <Link href="/admin/live" className={styles.toolbarButton}>
              {t("liveLink")}
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/admin/quiz" className={styles.toolbarButton}>
              <Shield className="h-4 w-4" aria-hidden="true" />
              {tUi("audit_examen_35hlrtx")}
              {(quizAudit.data?.summary.flaggedCount ?? 0) > 0 && (
                <span className="ml-1 rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-black text-white">
                  {quizAudit.data!.summary.flaggedCount}
                </span>
              )}
            </Link>
            <Link href="/admin/console" className={styles.toolbarButton}>
              <Command className="h-4 w-4" aria-hidden="true" />
              {t("console")}
            </Link>
          </>
        }
      />

      {(quizAudit.data?.summary.flaggedCount ?? 0) > 0 && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-rose-500/45 bg-rose-500/10 p-4 text-sm text-foreground sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <p className="flex items-center gap-2 font-bold text-rose-300">
              <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              {tUi("alerte_anti_triche_examen__3qhliwj")} {quizAudit.data!.summary.flaggedCount}{" "}
              {tUi("compte_s_suspect_s_detecte_24kfwfb")}
            </p>
            <p className="text-xs text-muted-foreground">
              {(quizAudit.data?.flagged ?? [])
                .map(
                  (f) =>
                    `${f.username} (${f.score}/100 : ${f.reasons[0] ?? "comportement suspect"})`,
                )
                .join(" · ")}
            </p>
          </div>
          <Link
            href="/admin/quiz"
            className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-rose-500 px-4 text-xs font-extrabold text-white hover:bg-rose-400"
          >
            {tUi("inspecter_le_classement_1gsybcy")}
          </Link>
        </div>
      )}

      {hasError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-amber-300/25 bg-amber-300/[.08] p-4 text-sm text-foreground sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-start gap-2">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {t("metricsError")}
          </p>
          <button
            type="button"
            onClick={refresh}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-border px-4 font-medium hover:bg-muted"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("retry")}
          </button>
        </div>
      )}

      <section aria-labelledby="system-health-title">
        <div className={styles.sectionHead}>
          <div>
            <h2 id="system-health-title" className="text-lg font-semibold text-foreground">
              {t("communityTitle")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("communityDescription")}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t("autoUpdate")}
          </span>
        </div>

        <div className={styles.metricGrid}>
          <KpiCard
            label={t("activeServices")}
            icon={<Server className="h-5 w-5" aria-hidden="true" />}
          >
            <Metric
              value={liveData ? onlineServices : "—"}
              suffix={liveData ? ` / ${totalServices}` : ""}
            />
            <MetricHelp>
              {totalServices > 0
                ? unavailableServices.length === 0
                  ? t("operational")
                  : t("offlineCount", { count: unavailableServices.length })
                : "—"}
            </MetricHelp>
          </KpiCard>

          <KpiCard label={t("users")} icon={<Users className="h-5 w-5" aria-hidden="true" />}>
            <Metric value={totalsData ? totalsData.users.toLocaleString(locale) : "—"} />
            <MetricHelp>
              {totalsData
                ? t("totals", {
                    shopItems: totalsData.shopItems.toLocaleString(locale),
                    tickets: totalsData.tickets.toLocaleString(locale),
                  })
                : "—"}
            </MetricHelp>
          </KpiCard>

          <KpiCard label={t("latency")} icon={<Activity className="h-5 w-5" aria-hidden="true" />}>
            <Metric
              value={monitoringData ? monitoringData.database.latencyMs : "—"}
              suffix={monitoringData ? " ms" : ""}
            />
            <MetricHelp>
              {monitoringData
                ? t("cacheSummary", {
                    backend: monitoringData.cache.backend,
                    entries: monitoringData.cache.memoryEntries.toLocaleString(locale),
                  })
                : t("measuring")}
            </MetricHelp>
          </KpiCard>

          <KpiCard
            label={t("catalogTotal")}
            icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
          >
            <Metric value={totalEntities !== null ? totalEntities.toLocaleString(locale) : "—"} />
            <MetricHelp>
              {pipelineData
                ? t("pipelineSummary", {
                    pages: pipelineData.mangaPages.toLocaleString(locale),
                    chunks: pipelineData.ragChunks.toLocaleString(locale),
                  })
                : "—"}
            </MetricHelp>
          </KpiCard>
        </div>
      </section>

      <div className={styles.workbench}>
        <div className={styles.operations}>
          <section
            aria-labelledby="catalog-overview-title"
            className="rounded-xl border border-border bg-card p-4"
          >
            <div className={styles.sectionHead}>
              <div>
                <h2 id="catalog-overview-title" className="text-lg font-semibold text-foreground">
                  {t("catalogTitle")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("catalogDescription")}</p>
              </div>
              {monitoringData && (
                <span className="font-mono text-xs text-muted-foreground">
                  {monitoringData.runtime}
                  {" · "}
                  {t("versionValue", { version: monitoringData.version })}
                </span>
              )}
            </div>
            {health.isError && stats.isError && pipeline.isError ? (
              <EmptyState text={t("catalogUnavailable")} />
            ) : (
              <div className={styles.catalogGrid}>
                {CATALOG_TILES.map((tile) => {
                  const value =
                    tile.key === "mangaPages" ? pipelineData?.mangaPages : catalog?.[tile.key];
                  return (
                    <Link key={tile.key} href={tile.href} className={styles.catalogTile}>
                      <span className="text-xs text-muted-foreground">{t(tile.labelKey)}</span>
                      <span className="font-mono text-xl font-semibold text-foreground tabular-nums">
                        {typeof value === "number" ? value.toLocaleString(locale) : "—"}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section aria-labelledby="quick-actions-title">
            <div className={styles.sectionHead}>
              <div>
                <h2 id="quick-actions-title" className="text-lg font-semibold text-foreground">
                  {t("quickTitle")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("quickDescription")}</p>
              </div>
              <span className="hidden text-sm text-muted-foreground sm:inline-flex sm:items-center sm:gap-1">
                {t("shortcuts", { count: QUICK_ACTIONS.length })}{" "}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className={styles.tools}>
              {QUICK_ACTIONS.map(({ href, namespace, label, description, icon: Icon }) => {
                const titleText = namespace === "adminDesign" ? tDesign(label) : t(label);
                const descText =
                  namespace === "adminDesign" ? tDesign(description) : t(description);
                return (
                  <Link
                    key={href}
                    href={href}
                    className="group flex min-h-12 items-start gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span
                      className={`${styles.toolIcon} grid shrink-0 place-items-center rounded-xl bg-muted text-primary`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground">{titleText}</p>
                      <p className="mt-1 text-sm leading-5 text-muted-foreground">{descText}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="bots-title">
            <h2 id="bots-title" className="text-lg font-semibold text-foreground">
              {t("botsTitle")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("botsDescription")}</p>
            <div className={styles.botGrid}>
              {bots.isPending ? (
                <div className="h-28 animate-pulse rounded-xl bg-muted" />
              ) : bots.isError ? (
                <EmptyState text={t("botsUnavailable")} />
              ) : botData?.bots.length ? (
                botData.bots.map((bot) => <BotCard key={bot.id} bot={bot} />)
              ) : (
                <EmptyState text={t("botsEmpty")} />
              )}
            </div>
          </section>
        </div>

        <aside className={styles.observability} aria-label={t("healthTitle")}>
          <section
            aria-labelledby="live-operations-title"
            className="rounded-xl border border-border bg-card p-4"
          >
            <div className="flex flex-col gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-primary">
                  {t("automatic")}
                </p>
                <h2
                  id="live-operations-title"
                  className="mt-1 text-lg font-semibold text-foreground"
                >
                  {t("healthTitle")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("healthDescription")}</p>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Radio
                  className={`h-3.5 w-3.5 ${live.isFetching ? "animate-pulse text-primary" : ""}`}
                  aria-hidden="true"
                />
                {liveData
                  ? t("sampledAt", {
                      time: new Date(liveData.sampledAt).toLocaleTimeString(locale),
                    })
                  : t("probeLoading")}
              </div>
            </div>

            {live.isError ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-amber-300/25 bg-amber-300/[.08] p-3 text-sm text-foreground"
              >
                {t("liveError")}
              </p>
            ) : (
              <>
                <LiveSummary
                  healthy={allLiveServicesHealthy}
                  unavailableCount={unavailableServices.length}
                  loading={!liveData}
                />
                <div className={styles.serviceGrid}>
                  {liveData?.services.map((service) => (
                    <LiveServiceCard key={service.id} service={service} />
                  )) ??
                    Array.from({ length: 8 }, (_, index) => (
                      <div key={index} className="h-24 animate-pulse rounded-xl bg-muted" />
                    ))}
                </div>
              </>
            )}
          </section>

          <section
            aria-labelledby="host-title"
            className="rounded-xl border border-border bg-card p-4"
          >
            <h2 id="host-title" className="text-lg font-semibold text-foreground">
              {t("hostTitle")}
            </h2>
            {monitoringData ? (
              <dl className={styles.hostMetrics}>
                <HostMetric label={t("runtime")} value={monitoringData.runtime} />
                <HostMetric
                  label={t("version")}
                  value={t("versionValue", { version: monitoringData.version })}
                />
                <HostMetric
                  label={t("databaseMetric")}
                  value={
                    monitoringData.database.connected
                      ? t("dbConnected", { latency: monitoringData.database.latencyMs })
                      : t("down")
                  }
                />
                <HostMetric
                  label={t("cacheMetric")}
                  value={t("cacheSummary", {
                    backend: monitoringData.cache.backend,
                    entries: monitoringData.cache.memoryEntries.toLocaleString(locale),
                  })}
                />
                {pipelineData && (
                  <HostMetric
                    label={t("ragMetric")}
                    value={t("pipelineSummary", {
                      pages: pipelineData.mangaPages.toLocaleString(locale),
                      chunks: pipelineData.ragChunks.toLocaleString(locale),
                    })}
                  />
                )}
              </dl>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">{t("hostUnavailable")}</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  icon,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <article className="rounded-xl border border-border bg-card p-4 md:p-5">
      <div className="flex items-center gap-3 text-muted-foreground">
        <span className="text-primary">{icon}</span>
        <h3 className="text-sm font-medium">{label}</h3>
      </div>
      <div className="mt-4">{children}</div>
    </article>
  );
}

function Metric({ value, suffix = "" }: { value: string | number; suffix?: string }) {
  return (
    <p className="font-mono text-3xl font-semibold tracking-tight text-foreground tabular-nums">
      {value}
      <span className="text-base font-normal text-muted-foreground">{suffix}</span>
    </p>
  );
}

function MetricHelp({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-sm leading-5 text-muted-foreground">{children}</p>;
}

function HostMetric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-border py-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-mono font-medium text-foreground">{value}</dd>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">
      {text}
    </p>
  );
}

function LiveSummary({
  healthy,
  unavailableCount,
  loading,
}: {
  healthy: boolean;
  unavailableCount: number;
  loading: boolean;
}) {
  const t = useTranslations("adminDashboard");
  if (loading) return <div className="mt-4 h-12 animate-pulse rounded-xl bg-muted" />;
  const message = healthy
    ? t("healthy")
    : unavailableCount > 0
      ? t("attention", { count: unavailableCount })
      : t("checking");
  return (
    <p
      className={`mt-4 flex items-start gap-2 rounded-xl p-3 text-sm ${healthy ? "bg-emerald-400/10 text-foreground" : "bg-amber-300/[.08] text-foreground"}`}
    >
      <span
        className={`mt-1 h-2 w-2 shrink-0 rounded-full ${healthy ? "bg-emerald-400" : "bg-amber-300"}`}
        aria-hidden="true"
      />
      {message}
    </p>
  );
}

function serviceIcon(id: LiveService["id"]) {
  switch (id) {
    case "database":
    case "redis":
      return <Database className="h-4 w-4" aria-hidden="true" />;
    case "bot":
      return <Bot className="h-4 w-4" aria-hidden="true" />;
    case "docs":
      return <BookOpen className="h-4 w-4" aria-hidden="true" />;
    case "cdn":
      return <HardDrive className="h-4 w-4" aria-hidden="true" />;
    case "mcp":
      return <Globe className="h-4 w-4" aria-hidden="true" />;
    case "arena":
      return <Swords className="h-4 w-4" aria-hidden="true" />;
    default:
      return <Activity className="h-4 w-4" aria-hidden="true" />;
  }
}

function LiveServiceCard({ service }: { service: LiveService }) {
  const t = useTranslations("adminDashboard");
  const stateStyle = {
    ok: "bg-emerald-400",
    degraded: "bg-amber-300",
    down: "bg-rose-400",
    unknown: "bg-muted-foreground",
  }[service.state];
  const stateLabel = {
    ok: "ok",
    degraded: "degraded",
    down: "down",
    unknown: "unknown",
  }[service.state];
  const copy = SERVICE_COPY[service.id];
  const detailText = service.detail.startsWith("HTTP ")
    ? t("httpFailure", { status: service.detail.slice(5) })
    : t.has(`details.${service.detail}`)
      ? t(`details.${service.detail}`)
      : service.detail;

  return (
    <article className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-primary">
          {serviceIcon(service.id)}
          <h3 className="!mt-0 text-sm font-medium text-foreground">{t(copy.label)}</h3>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground tabular-nums">
          {service.latencyMs !== null && (
            <span className="font-mono text-[11px]">
              {t("latencyValue", { latency: service.latencyMs })}
            </span>
          )}
          <span className={`h-2 w-2 rounded-full ${stateStyle}`} aria-hidden="true" />
          {t(stateLabel)}
        </span>
      </div>
      <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{t(copy.description)}</p>
      <details className="mt-2 text-xs text-muted-foreground">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
          {t("technical")}
        </summary>
        <p className="mt-1 break-words">
          {detailText}
          {service.latencyMs === null ? "" : t("responseTime", { latency: service.latencyMs })}
        </p>
      </details>
    </article>
  );
}

function BotCard({ bot }: { bot: DashboardBot }) {
  const t = useTranslations("adminDashboard");
  const locale = useLocale();
  const isOnline = bot.status === "online";
  const dotColor = isOnline
    ? "bg-emerald-400"
    : bot.status === "degraded"
      ? "bg-amber-300"
      : "bg-rose-400";
  const statusText = isOnline
    ? t("online")
    : bot.status === "degraded"
      ? t("degraded")
      : t("offline");

  return (
    <article
      className={`flex min-h-24 items-start gap-3 rounded-xl border border-border bg-card p-4 ${isOnline ? "" : "opacity-75"}`}
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-muted text-primary">
        <Bot className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-medium text-foreground">{bot.name}</h3>
          <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} aria-hidden="true" />
          <span className="text-xs text-muted-foreground">{statusText}</span>
        </div>
        <p className="mt-1 font-mono text-xs text-muted-foreground">{bot.runtime}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("botUsers", { users: bot.users.toLocaleString(locale) })}
        </p>
      </div>
    </article>
  );
}
