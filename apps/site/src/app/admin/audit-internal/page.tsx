"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FileSearch,
  RefreshCw,
  Filter,
  Loader2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { api } from "@/lib/admin-api";

interface ActionLog {
  id: number;
  userId: string | null;
  moderatorId: string | null;
  action: string;
  reason: string | null;
  meta: string | null;
  createdAt: string | number;
}

const ACTION_OPTIONS = [
  "WARN",
  "UNWARN",
  "MUTE",
  "UNMUTE",
  "JAIL",
  "UNJAIL",
  "BAN",
  "UNBAN",
  "KICK",
  "PURGE",
  "CLEAR",
  "SLOWMODE",
  "LOCK",
  "UNLOCK",
  "LEVEL_UP",
] as const;

// Readable action labels: catalogue keys under `admin.auditInternal.actions`.
const ACTION_LABEL_KEYS: Record<string, string> = {
  WARN: "warn",
  UNWARN: "unwarn",
  MUTE: "mute",
  UNMUTE: "unmute",
  JAIL: "jail",
  UNJAIL: "unjail",
  BAN: "ban",
  UNBAN: "unban",
  KICK: "kick",
  PURGE: "purge",
  CLEAR: "clear",
  SLOWMODE: "slowmode",
  LOCK: "lock",
  UNLOCK: "unlock",
  LEVEL_UP: "levelUp",
};

const strongTag = (chunks: ReactNode) => <strong>{chunks}</strong>;

const ACTION_COLORS: Record<string, string> = {
  WARN: "text-amber-400",
  UNWARN: "text-emerald-400",
  MUTE: "text-orange-400",
  UNMUTE: "text-emerald-400",
  JAIL: "text-red-400",
  UNJAIL: "text-emerald-400",
  BAN: "text-red-500",
  UNBAN: "text-emerald-400",
  KICK: "text-orange-500",
  PURGE: "text-purple-400",
  CLEAR: "text-purple-400",
  SLOWMODE: "text-blue-400",
  LOCK: "text-blue-400",
  UNLOCK: "text-emerald-400",
  LEVEL_UP: "text-fuchsia-400",
};

/**
 * Visualise la table `action_logs` avec filtres serveur.
 * Distinct de `/admin/audit` qui interroge le journal d'audit Discord natif.
 */
export default function AuditInternalPage() {
  const t = useTranslations("admin.auditInternal");
  const tCommon = useTranslations("common");
  const tTable = useTranslations("admin.table");
  const format = useFormatter();
  const actionLabel = (code: string) => {
    const key = ACTION_LABEL_KEYS[code];
    return key ? t(`actions.${key}`) : code;
  };
  const qc = useQueryClient();
  const [action, setAction] = useState<string>("");
  const [userId, setUserId] = useState<string>("");
  const [page, setPage] = useState<number>(0);
  const limit = 50;

  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(page * limit),
  });
  if (action) params.set("action", action);
  if (userId) params.set("userId", userId);

  const logs = useQuery({
    queryKey: ["audit", "internal", action, userId, page],
    queryFn: () =>
      api.get<{
        rows: ActionLog[];
        total: number;
        limit: number;
        offset: number;
      }>(`/audit/logs?${params}`),
  });

  return (
    <div className="space-y-4">
      {/* En-tête */}
      <div className="card">
        <div className="flex items-center gap-2">
          <FileSearch className="h-5 w-5 text-brand-400" />
          <h2 className="text-lg font-semibold">{t("title")}</h2>
          <button
            type="button"
            onClick={() => qc.invalidateQueries({ queryKey: ["audit", "internal"] })}
            className="ml-auto btn btn-ghost px-2"
            title={t("refresh")}
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        </div>
        <p className="mt-1 text-sm text-zinc-400">{t.rich("intro", { strong: strongTag })}</p>
        {/* Filtres */}
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div>
            <label htmlFor="page-type-d-apos-action" className="mb-1 block text-xs text-zinc-500">
              {t("actionType")}
            </label>
            <select
              id="page-type-d-apos-action"
              className="input w-full"
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(0);
              }}
            >
              <option value="">{t("allActions")}</option>
              {ACTION_OPTIONS.map((a) => (
                <option key={a} value={a}>
                  {actionLabel(a)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="page-filtrer-par-membre-identifiant"
              className="mb-1 block text-xs text-zinc-500"
            >
              {t("memberFilter")}
            </label>
            <input
              id="page-filtrer-par-membre-identifiant"
              className="input w-full font-mono text-xs"
              value={userId}
              onChange={(e) => {
                setUserId(e.target.value);
                setPage(0);
              }}
              placeholder="000000000000000000"
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setAction("");
                setUserId("");
                setPage(0);
              }}
            >
              <Filter className="h-3 w-3" /> {t("reset")}
            </button>
            <span className="ml-auto text-xs text-zinc-500">
              {t("entries", {
                count: logs.data?.total ?? 0,
                n: String(logs.data?.total ?? 0),
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Chargement */}
      {logs.isLoading && (
        <div className="flex items-center gap-2 text-zinc-500 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("loading")}
        </div>
      )}

      {/* Erreur */}
      {logs.isError && (
        <div className="flex items-center gap-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {t("loadError")}
        </div>
      )}

      {/* Tableau */}
      <div className="card p-0 overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-zinc-900/60 text-left border-b border-zinc-800">
            <tr>
              <th className="px-3 py-2 font-medium text-zinc-400">{t("colAction")}</th>
              <th className="px-3 py-2 font-medium text-zinc-400">{t("colMember")}</th>
              <th className="px-3 py-2 font-medium text-zinc-400">{t("colModerator")}</th>
              <th className="px-3 py-2 font-medium text-zinc-400">{t("colReason")}</th>
              <th className="px-3 py-2 font-medium text-zinc-400">{t("colData")}</th>
              <th className="px-3 py-2 font-medium text-zinc-400">{t("colDate")}</th>
            </tr>
          </thead>
          <tbody>
            {logs.data?.rows.map((row) => {
              const createdAt = row.createdAt
                ? format.dateTime(new Date(row.createdAt), "dateTimeSeconds")
                : "—";
              return (
                <tr
                  key={row.id}
                  className="border-t border-zinc-800 align-top hover:bg-zinc-900/30"
                >
                  <td
                    className={`px-3 py-2 font-semibold ${ACTION_COLORS[row.action] ?? "text-zinc-400"}`}
                  >
                    {actionLabel(row.action)}
                  </td>
                  <td className="px-3 py-2 font-mono">
                    {row.userId ? (
                      <span title={row.userId}>
                        {row.userId.slice(0, 6)}…{row.userId.slice(-4)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono">
                    {row.moderatorId ? (
                      <span title={row.moderatorId}>
                        {row.moderatorId.slice(0, 6)}…{row.moderatorId.slice(-4)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-2 max-w-xs truncate" title={row.reason ?? ""}>
                    {row.reason ?? <span className="italic text-zinc-600">{t("noReason")}</span>}
                  </td>
                  <td className="px-3 py-2 max-w-xs">
                    {row.meta ? <MetaCell raw={row.meta} /> : "—"}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-zinc-500">{createdAt}</td>
                </tr>
              );
            })}
            {logs.data?.rows.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-zinc-500">
                  {action || userId ? t("emptyFiltered") : t("empty")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          className="btn btn-ghost"
          disabled={page === 0}
          onClick={() => setPage((p) => Math.max(0, p - 1))}
        >
          <ChevronLeft className="h-4 w-4" />
          {tCommon("previous")}
        </button>
        <span className="text-xs text-zinc-500">
          {logs.data?.total
            ? tTable("pageOf", { page: page + 1, count: Math.ceil(logs.data.total / limit) })
            : t("page", { page: page + 1 })}
        </span>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={(logs.data?.rows.length ?? 0) < limit}
          onClick={() => setPage((p) => p + 1)}
        >
          {tCommon("next")}
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function MetaCell({ raw }: { raw: string }) {
  const t = useTranslations("admin.auditInternal");
  const [open, setOpen] = useState(false);
  let pretty = raw;
  try {
    pretty = JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    /* keep raw */
  }
  return (
    <details open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer text-zinc-400 hover:text-zinc-200">
        {open ? t("hide") : `${raw.slice(0, 50)}${raw.length > 50 ? "…" : ""}`}
      </summary>
      <pre className="mt-1 max-h-48 overflow-auto rounded bg-zinc-950 p-2 text-[10px]">
        {pretty}
      </pre>
    </details>
  );
}
