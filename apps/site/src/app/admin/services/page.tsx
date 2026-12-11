"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Play, RefreshCw, SearchX, Wrench } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useId, useMemo, useState } from "react";
import { useConfirm } from "@/components/admin/admin-ui";
import {
  EmptyState,
  ErrorState,
  errorMessage,
  Section,
  SkeletonRows,
} from "@/components/admin/bot/BotUi";
import { PlainField } from "@/components/editor/PlainField";
import { api } from "@/lib/admin-api";
import { DashboardLive, type LiveDashboardResponse, type LiveService } from "@/lib/admin-dashboard";

interface ServiceAction {
  service: string;
  action: string;
  description: string;
}

interface UnifiedServerStatus {
  ok: boolean;
  service?: string;
  version?: string;
  runtime?: string;
  db?: { ok?: boolean; connected?: boolean; configured?: boolean; latencyMs?: number };
  cache?: {
    mode?: string;
    backend?: string;
    ok?: boolean;
    connected?: boolean;
    memoryEntries?: number;
  };
}

async function fetchLiveServices(
  signal: AbortSignal,
  fresh = false,
): Promise<LiveDashboardResponse> {
  const res = await fetch(
    fresh ? "/api/admin/dashboard-live?fresh=1" : "/api/admin/dashboard-live",
    { credentials: "include", cache: "no-store", signal },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return DashboardLive.parse(await res.json());
}

const LIVE_LABEL_KEY: Record<LiveService["id"], string> = {
  api: "apiLabel",
  database: "databaseLabel",
  redis: "redisLabel",
  bot: "botLabel",
  mcp: "mcpLabel",
  docs: "docsLabel",
  cdn: "cdnLabel",
  arena: "arenaLabel",
};

export default function ServicesPage() {
  const queryClient = useQueryClient();
  const t = useTranslations("adminBot.services");
  const tDash = useTranslations("adminDashboard");
  const [filter, setFilter] = useState("");

  const liveServices = useQuery({
    queryKey: ["admin", "dashboard-live"],
    queryFn: ({ signal }) => fetchLiveServices(signal),
    refetchInterval: 15_000,
    retry: false,
  });

  const services = useQuery({
    queryKey: ["services"],
    queryFn: () => api.get<{ actions: ServiceAction[] }>("/services"),
    retry: false,
  });

  const serverStatus = useQuery({
    queryKey: ["admin-server-status"],
    queryFn: async () => {
      const res = await fetch("/api/admin/server-status", {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as UnifiedServerStatus;
    },
    retry: false,
  });

  const grouped = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const out = new Map<string, ServiceAction[]>();
    for (const a of services.data?.actions ?? []) {
      if (q && !`${a.service} ${a.action} ${a.description}`.toLowerCase().includes(q)) continue;
      const list = out.get(a.service) ?? [];
      list.push(a);
      out.set(a.service, list);
    }
    return [...out.entries()];
  }, [services.data, filter]);

  const total = services.data?.actions.length ?? 0;
  const dbOnline = serverStatus.data?.db?.connected ?? serverStatus.data?.db?.ok ?? false;
  const cacheLabel = serverStatus.data?.cache?.backend ?? serverStatus.data?.cache?.mode;
  const cacheOnline = serverStatus.data?.cache?.connected ?? serverStatus.data?.cache?.ok ?? true;

  const refreshLive = () => {
    void queryClient.fetchQuery({
      queryKey: ["admin", "dashboard-live"],
      queryFn: ({ signal }) => fetchLiveServices(signal, true),
    });
    void serverStatus.refetch();
    void services.refetch();
  };

  return (
    <div className="space-y-5">
      {serverStatus.isSuccess && serverStatus.data?.ok && (
        <output
          aria-live="polite"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground"
        >
          <span className="inline-flex items-center gap-2 font-semibold text-foreground">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
            <span>
              {serverStatus.data.service ?? tDash("apiLabel")}
              {serverStatus.data.version
                ? ` ${tDash("versionValue", { version: serverStatus.data.version })}`
                : ""}
            </span>
          </span>
          {serverStatus.data.runtime && (
            <span className="font-mono tabular-nums">{serverStatus.data.runtime}</span>
          )}
          {serverStatus.data.db && (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  dbOnline ? "bg-emerald-400" : "bg-rose-400"
                }`}
              />
              {dbOnline ? t("dbOperational") : t("dbOffline")}
              {typeof serverStatus.data.db.latencyMs === "number"
                ? ` (${tDash("latencyValue", { latency: serverStatus.data.db.latencyMs })})`
                : ""}
            </span>
          )}
          {cacheLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  cacheOnline ? "bg-emerald-400" : "bg-rose-400"
                }`}
              />
              {t("cacheMode", { mode: cacheLabel })}
            </span>
          )}
        </output>
      )}
      {serverStatus.isError && (
        <output
          aria-live="polite"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs text-destructive"
        >
          {t("statusUnavailable", { error: errorMessage(serverStatus.error) ?? "" })}
        </output>
      )}

      <Section
        title={t("liveSectionTitle")}
        actions={
          <button
            type="button"
            onClick={refreshLive}
            disabled={liveServices.isFetching}
            className="btn btn-ghost"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${liveServices.isFetching ? "animate-spin" : ""}`}
            />
            {tDash("refresh")}
          </button>
        }
      >
        {liveServices.isError ? (
          <ErrorState
            message={errorMessage(liveServices.error)}
            onRetry={refreshLive}
            retrying={liveServices.isFetching}
          />
        ) : liveServices.isLoading ? (
          <SkeletonRows count={2} className="h-20" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(liveServices.data?.services ?? []).map((svc) => {
              const dotClass = {
                ok: "bg-emerald-400",
                degraded: "bg-amber-300",
                down: "bg-rose-400",
                unknown: "bg-muted-foreground",
              }[svc.state];
              return (
                <article
                  key={svc.id}
                  className="rounded-xl border border-border bg-background/40 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium text-foreground">
                      {tDash(LIVE_LABEL_KEY[svc.id])}
                    </h3>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <span className={`h-2 w-2 rounded-full ${dotClass}`} aria-hidden="true" />
                      {tDash(svc.state)}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-muted-foreground tabular-nums">
                    {svc.latencyMs !== null
                      ? tDash("latencyValue", { latency: svc.latencyMs })
                      : "—"}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </Section>

      <p className="max-w-3xl text-sm text-muted-foreground">
        {t("intro")} <span className="text-xs">{t("warning")}</span>
      </p>

      {total > 0 && (
        <div>
          <label className="sr-only" htmlFor="service-filter">
            {t("filter")}
          </label>
          <input
            id="service-filter"
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t("filterPlaceholder")}
            className="input w-full max-w-sm"
          />
        </div>
      )}

      {services.isLoading ? (
        <SkeletonRows count={2} className="h-20" />
      ) : services.isError || total === 0 ? (
        <EmptyState title={t("empty")} icon={<Wrench aria-hidden="true" />} />
      ) : grouped.length === 0 ? (
        <EmptyState title={t("noMatch", { query: filter })} icon={<SearchX aria-hidden="true" />} />
      ) : (
        grouped.map(([svc, actions]) => <ServiceGroup key={svc} service={svc} actions={actions} />)
      )}
    </div>
  );
}

function ServiceGroup({ service, actions }: { service: string; actions: ServiceAction[] }) {
  const t = useTranslations("adminBot.services");
  const label = t.has(`labels.${service}`) ? t(`labels.${service}`) : service;
  return (
    <Section
      title={
        <>
          {label}{" "}
          <span className="font-mono text-xs font-normal text-muted-foreground">({service})</span>
        </>
      }
    >
      <ul className="space-y-2">
        {actions.map((a) => (
          <ActionRow key={`${a.service}-${a.action}`} action={a} />
        ))}
      </ul>
    </Section>
  );
}

function ActionRow({ action }: { action: ServiceAction }) {
  const t = useTranslations("adminBot.services");
  const { confirm, dialog } = useConfirm();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("{}");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const mutation = useMutation({
    mutationFn: (parsed: unknown) =>
      api.post(`/services/${action.service}/${action.action}`, parsed),
    onSuccess: (data) => setResult({ ok: true, text: JSON.stringify(data, null, 2) }),
    onError: (err) => setResult({ ok: false, text: errorMessage(err) ?? t("failed") }),
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    let parsed: unknown;
    try {
      parsed = JSON.parse(body.trim() || "{}");
    } catch {
      setResult({ ok: false, text: t("invalidJson") });
      return;
    }
    const empty = body.trim() === "{}" || body.trim() === "";
    const ok = await confirm({
      title: t("confirmTitle", { action: action.action, service: action.service }),
      description: empty
        ? t("confirmNoParams")
        : t("confirmParams", { params: body.trim().slice(0, 120) }),
      confirmLabel: t("run"),
    });
    if (!ok) return;
    setResult(null);
    mutation.mutate(parsed);
  };

  return (
    <li className="rounded-lg border border-border bg-background/40">
      {dialog}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-muted/30"
      >
        <ChevronDown
          aria-hidden="true"
          className={`mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`}
        />
        <div className="min-w-0 flex-1">
          <code className="text-sm font-medium text-primary">{action.action}</code>
          <p className="mt-0.5 text-xs text-muted-foreground">{action.description}</p>
        </div>
      </button>

      {open && (
        <form id={panelId} onSubmit={submit} className="space-y-2 border-t border-border p-3">
          <p className="text-xs text-muted-foreground">{t("paramsHint")}</p>
          <PlainField
            value={body}
            onChange={setBody}
            minRows={3}
            maxRows={16}
            monospace
            spellCheck={false}
            label={t("paramsLabel")}
            hideLabel
          />
          <button type="submit" disabled={mutation.isPending} className="btn btn-primary">
            <Play aria-hidden="true" className="h-3.5 w-3.5" />
            {mutation.isPending ? t("running") : t("run")}
          </button>
          <div aria-live="polite">
            {result && (
              <details className="mt-2" open={!result.ok}>
                <summary className="cursor-pointer select-none text-xs text-muted-foreground">
                  {result.ok ? t("result") : t("error")}
                </summary>
                <pre
                  className={`mt-1 overflow-x-auto rounded-lg border p-2 font-mono text-xs ${
                    result.ok
                      ? "border-border bg-background text-foreground"
                      : "border-dbz-red/40 bg-dbz-red/10 text-red-200"
                  }`}
                >
                  {result.text}
                </pre>
              </details>
            )}
          </div>
        </form>
      )}
    </li>
  );
}
