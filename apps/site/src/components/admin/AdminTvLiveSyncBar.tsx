// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, RefreshCw, Radio } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

export interface AdminTvLiveSyncBarProps {
  /** Public canonical URL on `tv.dragonballfr.com`. */
  publicHref: string;
  /** Short context label shown in the bar. */
  label: string;
  /** Auto-refresh interval in milliseconds (default 30s). */
  intervalMs?: number;
}

/**
 * Live auto-refresh + on-demand Shenron TV cache sync bar for TV/movies/episodes/timeline admin views.
 * Automatically pauses polling when the browser tab is hidden.
 */
export function AdminTvLiveSyncBar({
  publicHref,
  label,
  intervalMs = 30_000,
}: AdminTvLiveSyncBarProps) {
  const router = useRouter();
  const t = useTranslations("admin.tvLiveSync");
  const format = useFormatter();
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const triggerSync = useCallback(async () => {
    setSyncing(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/tv-sync", {
        method: "POST",
        cache: "no-store",
      });
      if (!res.ok) {
        setError(t("syncHttpError", { status: res.status }));
        return;
      }
      setLastSync(new Date());
      router.refresh();
    } catch {
      setError(t("syncUnavailable"));
    } finally {
      setSyncing(false);
    }
  }, [router, t]);

  useEffect(() => {
    if (!autoRefresh) return;
    let timer: ReturnType<typeof setInterval> | null = null;

    const start = () => {
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        if (document.visibilityState === "visible") {
          router.refresh();
          setLastSync(new Date());
        }
      }, intervalMs);
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    };

    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [autoRefresh, intervalMs, router]);

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dbz-border/80 bg-dbz-card/80 px-4 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
          <Radio
            size={14}
            className={autoRefresh ? "text-emerald-400" : "text-muted-foreground"}
            aria-hidden="true"
          />
          {label}
        </span>
        <span className="text-muted-foreground">
          {autoRefresh
            ? t("autoRefreshActive", { seconds: Math.round(intervalMs / 1000) })
            : t("autoRefreshPaused")}
          {lastSync
            ? ` · ${t("updatedAt", { time: format.dateTime(lastSync, "timeSeconds") })}`
            : ""}
        </span>
        {error && <span className="text-red-400">{error}</span>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setAutoRefresh((v) => !v)}
          className={`inline-flex min-h-8 items-center rounded-full border px-3 font-medium transition-colors ${
            autoRefresh
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : "border-dbz-border bg-muted text-muted-foreground"
          }`}
        >
          {autoRefresh ? t("autoRefreshOn") : t("autoRefreshOff")}
        </button>
        <button
          type="button"
          disabled={syncing}
          onClick={triggerSync}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-primary px-3 font-semibold text-primary-foreground transition-opacity disabled:opacity-50"
        >
          <RefreshCw size={13} className={syncing ? "animate-spin" : ""} aria-hidden="true" />
          <span>{syncing ? t("syncing") : t("autoSync")}</span>
        </button>
        <a
          href={publicHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-dbz-border bg-muted/60 px-3 font-medium text-foreground hover:bg-muted"
        >
          <ExternalLink size={13} aria-hidden="true" />
          <span>{t("openTv")}</span>
        </a>
      </div>
    </div>
  );
}
