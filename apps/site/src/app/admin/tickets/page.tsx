"use client";

import { LoadingText } from "@/components/LoadingText";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Ticket as TicketIcon, RefreshCw, ExternalLink } from "lucide-react";
import type { TicketKind, TicketRow as TicketDto } from "@aphrody/shenron-api/bot-client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { api } from "@/lib/admin-api";
import { TicketAccessPanel } from "./TicketAccessPanel";

interface TicketRow extends TicketDto {
  id: number;
  kind: TicketKind;
  closedAt: string | null;
  createdAt: string;
}

/** Label and description live under `admin.tickets.kinds.<kind>`. */
const KIND_COLOR: Record<TicketRow["kind"], string> = {
  report: "text-red-400 border-red-500/40",
  achat: "text-blue-400 border-blue-500/40",
  shop: "text-dbz-yellow border-dbz-yellow/40",
  abus: "text-orange-400 border-orange-500/40",
};

export default function TicketsPage() {
  const t = useTranslations("admin.tickets");
  const tc = useTranslations("common");
  const locale = useLocale();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "open" | "closed">("open");

  const tickets = useQuery({
    queryKey: ["tickets", filter],
    queryFn: () =>
      api.get<{ rows: TicketRow[]; total: number }>(
        filter === "all" ? "/tickets" : `/tickets?closed=${filter === "closed"}`,
      ),
  });

  const close = useMutation({
    mutationFn: (channelId: string) => api.post(`/tickets/${channelId}/close`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tickets"] }),
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-4xl font-saiyan text-dbz-orange mb-2">{t("title")}</h1>
        <p className="text-sm text-white/60 mb-1">{t("intro")}</p>
        <p className="text-xs text-white/50 uppercase tracking-widest">{t("tagline")}</p>
      </header>

      <TicketAccessPanel />

      <div className="dbz-panel p-4">
        <div className="flex items-center gap-2 flex-wrap">
          <TicketIcon className="h-5 w-5 text-dbz-blue-light" />
          <div className="flex gap-2">
            {(["open", "closed", "all"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`dbz-button !text-xs !py-1 !px-3 ${filter === f ? "" : "opacity-50 hover:opacity-80"}`}
              >
                {f === "open"
                  ? t("filterOpen")
                  : f === "closed"
                    ? t("filterClosed")
                    : tc("filterAll")}
              </button>
            ))}
          </div>
          <span className="ml-auto text-xs text-white/50">
            {t("count", { count: tickets.data?.total ?? 0 })}
          </span>
          <button
            type="button"
            onClick={() => qc.invalidateQueries({ queryKey: ["tickets"] })}
            className="dbz-button-ghost !py-1 !px-2"
            title={t("refresh")}
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {tickets.isLoading && (
        <div className="dbz-panel p-8 text-center">
          <p className="font-saiyan text-dbz-orange text-xl mb-2">
            <LoadingText />
          </p>
          <p className="text-sm text-white/50">{t("loading")}</p>
        </div>
      )}

      {tickets.isError && (
        <div className="dbz-panel p-6 text-center border-l-4 border-red-500">
          <p className="font-saiyan text-red-400 mb-2">{t("loadError")}</p>
          <p className="text-sm text-white/50">{t("loadErrorBody")}</p>
        </div>
      )}

      {!tickets.isLoading && !tickets.isError && tickets.data?.rows.length === 0 && (
        <div className="dbz-panel p-8 text-center">
          <p className="font-saiyan text-dbz-yellow text-xl mb-2">{t("emptyTitle")}</p>
          <p className="text-sm text-white/50">
            {filter === "open"
              ? t("emptyOpen")
              : filter === "closed"
                ? t("emptyClosed")
                : t("emptyAll")}
          </p>
        </div>
      )}

      {close.isError && (
        <div className="dbz-panel p-3 border-l-4 border-red-500">
          <p className="text-sm text-red-400">
            {t("closeError", {
              message: close.error instanceof Error ? close.error.message : t("unknownError"),
            })}
          </p>
        </div>
      )}

      <div className="space-y-3">
        {tickets.data?.rows.map((ticket) => {
          const known = ticket.kind in KIND_COLOR;
          const meta = {
            label: known ? t(`kinds.${ticket.kind}.label`) : ticket.kind,
            color: KIND_COLOR[ticket.kind] ?? "text-white/50 border-white/10",
            description: known ? t(`kinds.${ticket.kind}.description`) : "",
          };
          const createdDate = new Date(ticket.createdAt);
          const closedDate = ticket.closedAt ? new Date(ticket.closedAt) : null;
          // Lien Discord vers le salon du ticket (pas un DM)
          const discordLink = `https://discord.com/channels/@me/${ticket.channelId}`;

          return (
            <div key={ticket.id} className="dbz-panel p-5">
              <div className="flex items-start gap-4">
                {/* Badge type */}
                <div
                  className={`shrink-0 px-2 py-1 text-xs font-bold border rounded ${meta.color} bg-current/5 mt-0.5`}
                >
                  {meta.label.charAt(0)}
                </div>

                <div className="flex-1 min-w-0">
                  {/* En-ticketête */}
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className={`font-semibold text-sm ${meta.color.split(" ")[0]}`}>
                      {meta.label}
                    </span>
                    <span className="text-xs text-white/50 font-mono">#{ticket.id}</span>
                    {ticket.closed ? (
                      <span className="px-2 py-0.5 text-xs font-bold bg-white/5 text-white/50 border border-white/10 rounded uppercase">
                        {t("statusClosed")}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-xs font-bold bg-green-500/20 text-green-300 border border-green-500/40 rounded uppercase">
                        {t("statusOpen")}
                      </span>
                    )}
                  </div>

                  {meta.description && (
                    <p className="text-xs text-white/50 mb-2">{meta.description}</p>
                  )}

                  {/* Dates */}
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-white/50 mb-2">
                    <span>
                      {t("openedAt", {
                        date: createdDate.toLocaleDateString(locale, {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        }),
                        time: createdDate.toLocaleTimeString(locale, {
                          hour: "2-digit",
                          minute: "2-digit",
                        }),
                      })}
                    </span>
                    <span>
                      {t("member")}{" "}
                      <span
                        className="font-mono text-white/60"
                        title={t("discordId", { id: ticket.ownerId })}
                      >
                        {ticket.ownerId}
                      </span>
                    </span>
                    {ticket.closed && closedDate && (
                      <span>
                        {ticket.closedBy
                          ? t.rich("closedOnBy", {
                              date: closedDate.toLocaleDateString(locale, {
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                              }),
                              id: ticket.closedBy,
                              who: (chunks) => (
                                <span
                                  className="font-mono text-white/60"
                                  title={t("discordId", { id: ticket.closedBy ?? "" })}
                                >
                                  {chunks}
                                </span>
                              ),
                            })
                          : t("closedOn", {
                              date: closedDate.toLocaleDateString(locale, {
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                              }),
                            })}
                      </span>
                    )}
                  </div>

                  {/* Contexte */}
                  {ticket.context && (
                    <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-white/60 bg-white/5 rounded p-2">
                      {ticket.context}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <a
                    href={discordLink}
                    target="_blank"
                    rel="noreferrer"
                    className="dbz-button-ghost !py-1 !px-2 flex items-center gap-1 !text-xs"
                    title={t("openInDiscord")}
                  >
                    <ExternalLink className="h-3 w-3" />
                    Discord
                  </a>
                  {!ticket.closed && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(t("closeConfirm", { id: ticket.id })))
                          close.mutate(ticket.channelId);
                      }}
                      disabled={close.isPending}
                      className="dbz-button !py-1 !px-2 !text-xs flex items-center gap-1 bg-red-500/80 hover:bg-red-500 disabled:opacity-40"
                      title={t("closeTicket")}
                    >
                      <Lock className="h-3 w-3" />
                      {tc("close")}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
