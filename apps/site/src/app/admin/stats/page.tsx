"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { Bulle, Eclair, Tendance, Trophee } from "@aphrody/shenron-ui/icones";
import { api } from "@/lib/admin-api";
import { useBotFormat } from "@/components/admin/bot/useBotFormat";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { ErrorState, errorMessage, SkeletonRows } from "@/components/admin/bot/BotUi";

interface LeaderboardEntry {
  rank: number;
  discordId: string;
  username: string;
  avatarUrl?: string | null;
  xp: number;
  level: number;
}

interface TotalsResponse {
  users?: number;
  shopItems?: number;
  tickets?: number;
  stats?: {
    totalUsers?: number;
    totalActiveUsers?: number;
    totalCommands?: number;
  };
}

interface PublicStatsResponse {
  users?: number;
  totalXp?: number;
  totalZeni?: number;
  achievementsUnlocked?: number;
  shopItems?: number;
}

export default function StatsPage() {
  const t = useTranslations("admin.stats");
  const tLeaderboards = useTranslations("admin.leaderboards");
  const locale = useLocale();
  const { number: fmtNum } = useBotFormat();

  const totals = useQuery({
    queryKey: ["stats", "totals"],
    queryFn: () => api.get<TotalsResponse>("/stats/totals"),
  });
  const publicStats = useQuery({
    queryKey: ["stats", "public"],
    queryFn: () => api.get<PublicStatsResponse>("/public/stats"),
  });
  const top = useQuery({
    queryKey: ["bot", "users", "leaderboard"],
    queryFn: () => api.get<{ leaderboard: LeaderboardEntry[] }>("/v1/leaderboard?limit=20"),
  });

  const rows = top.data?.leaderboard ?? [];
  const maxXp = Math.max(1, rows[0]?.xp ?? 0);
  const totalUsers = totals.data?.users ?? totals.data?.stats?.totalUsers ?? publicStats.data?.users;
  const totalZeni = publicStats.data?.totalZeni;
  const achievements = publicStats.data?.achievementsUnlocked;
  const hasError = totals.isError || publicStats.isError || top.isError;

  const refresh = () => {
    void totals.refetch();
    void publicStats.refetch();
    void top.refetch();
  };

  return (
    <div className="space-y-4">
      {hasError && (
        <ErrorState
          message={
            errorMessage(top.error) ??
            errorMessage(totals.error) ??
            errorMessage(publicStats.error)
          }
          onRetry={refresh}
          retrying={totals.isFetching || publicStats.isFetching || top.isFetching}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MiniStat
          icon={<Bulle className="h-4 w-4" aria-hidden="true" />}
          title={t("totalPlayers")}
          value={fmtNum(totalUsers)}
        />
        <MiniStat
          icon={<Trophee className="h-4 w-4" aria-hidden="true" />}
          title={t("topXp")}
          value={fmtNum(rows[0]?.xp)}
        />
        <MiniStat
          icon={<Tendance className="h-4 w-4" aria-hidden="true" />}
          title={t("totalZeni")}
          value={typeof totalZeni === "number" ? formatZeni(totalZeni, locale) : "—"}
        />
        <MiniStat
          icon={<Eclair className="h-4 w-4" aria-hidden="true" />}
          title={t("achievements")}
          value={fmtNum(achievements)}
        />
      </div>

      <section className="rounded-xl border border-border bg-card p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-foreground">{t("leaderboard")}</h2>
          <button
            type="button"
            onClick={refresh}
            disabled={top.isFetching}
            className="btn btn-ghost"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${top.isFetching ? "animate-spin" : ""}`}
            />
            {t("refresh")}
          </button>
        </div>

        {top.isLoading ? (
          <SkeletonRows count={5} className="h-10" />
        ) : rows.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <div className="space-y-2.5">
            {rows.map((u) => (
              <div
                key={u.discordId}
                className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-border/60 bg-background/40 px-3 py-2 sm:flex-nowrap"
              >
                <span className="w-7 shrink-0 text-right font-mono text-xs text-muted-foreground tabular-nums">
                  #{u.rank}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground sm:w-40 sm:flex-none">
                  {u.username || u.discordId}
                </span>
                <div className="order-last w-full sm:order-none sm:flex-1">
                  <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${Math.max(2, ((u.xp ?? 0) / maxXp) * 100)}%` }}
                    />
                  </div>
                </div>
                <span className="shrink-0 font-mono text-xs text-foreground tabular-nums">
                  {tLeaderboards("xpValue", { count: u.xp ?? 0 })}
                </span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                  {t("level", { level: u.level ?? 0 })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function MiniStat({ icon, title, value }: { icon: React.ReactNode; title: string; value: string }) {
  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center gap-2 text-muted-foreground">
        <span className="text-primary">{icon}</span>
        <h3 className="text-xs font-medium uppercase tracking-wide">{title}</h3>
      </div>
      <p className="font-mono text-2xl font-bold text-foreground tabular-nums">{value}</p>
    </article>
  );
}
