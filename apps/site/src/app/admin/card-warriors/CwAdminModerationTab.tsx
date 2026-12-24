// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { AdminPvpReportRow, AdminRoomRow } from "@/lib/card-warriors/db-admin-ops";

interface ChatLine {
  id: string;
  senderName: string;
  body: string;
  isSystem: boolean;
  createdAt: string;
}

interface CwAdminModerationTabProps {
  onFeedback: (fb: { msg: string; isError?: boolean } | null) => void;
  onRefreshOverview?: () => Promise<void>;
}

export function CwAdminModerationTab({ onFeedback, onRefreshOverview }: CwAdminModerationTabProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [reports, setReports] = useState<AdminPvpReportRow[]>([]);
  const [rooms, setRooms] = useState<AdminRoomRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [chatRoomCode, setChatRoomCode] = useState<string | null>(null);
  const [chatLines, setChatLines] = useState<ChatLine[]>([]);
  const [chatLoading, setChatLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/card-warriors/ops?view=reports", { cache: "no-store" });
      const d = (await r.json()) as {
        ok?: boolean;
        reports?: AdminPvpReportRow[];
        rooms?: AdminRoomRow[];
      };
      if (d.ok) {
        setReports(d.reports ?? []);
        setRooms(d.rooms ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openChat = async (code: string) => {
    setChatRoomCode(code);
    setChatLoading(true);
    try {
      const r = await fetch(
        `/api/admin/card-warriors/ops?view=room_chat&roomCode=${encodeURIComponent(code)}`,
        { cache: "no-store" },
      );
      const d = (await r.json()) as { ok?: boolean; messages?: ChatLine[] };
      setChatLines(d.ok ? (d.messages ?? []) : []);
    } finally {
      setChatLoading(false);
    }
  };

  const handleResolveReport = async (reportId: string, status: "resolved" | "closed") => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/card-warriors/ops", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "resolve_report", reportId, status }),
      });
      const d = (await r.json()) as { ok?: boolean };
      if (d.ok) {
        onFeedback({ msg: t("adminMod.reportUpdatedToast") });
        await load();
        await onRefreshOverview?.();
      } else {
        onFeedback({ msg: t("adminMod.errAction"), isError: true });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCloseRoom = async (roomCode: string) => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/card-warriors/ops", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "close_room", roomCode }),
      });
      const d = (await r.json()) as { ok?: boolean };
      if (d.ok) {
        onFeedback({ msg: t("adminMod.roomClosedToast", { code: roomCode }) });
        await load();
        await onRefreshOverview?.();
      } else {
        onFeedback({ msg: t("adminMod.errAction"), isError: true });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Reports Queue */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-foreground">{t("adminMod.reportsTitle")}</h2>
            <p className="text-xs text-muted-foreground">{t("adminMod.reportsDesc")}</p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
          >
            {t("adminOverview.refreshBtn")}
          </button>
        </div>

        {loading ? (
          <p className="py-4 text-xs text-muted-foreground">{t("loading")}</p>
        ) : reports.length === 0 ? (
          <p className="py-4 text-xs text-muted-foreground">{t("adminMod.reportsEmpty")}</p>
        ) : (
          <div className="space-y-2.5">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="space-y-2 rounded-xl border border-border bg-background p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${
                        rep.status === "open"
                          ? "bg-rose-500/20 text-rose-500"
                          : "bg-emerald-500/15 text-emerald-500"
                      }`}
                    >
                      {rep.status}
                    </span>
                    <span className="font-black text-foreground">{rep.reporterName}</span>
                    {rep.roomCode && (
                      <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                        {rep.roomCode}
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(rep.createdAt).toLocaleString(locale)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {rep.roomCode && (
                      <button
                        type="button"
                        onClick={() => void openChat(rep.roomCode!)}
                        className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
                      >
                        {t("adminMod.viewChatBtn")}
                      </button>
                    )}
                    {rep.status === "open" && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResolveReport(rep.id, "resolved")}
                          className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-600 hover:bg-emerald-500/25 dark:text-emerald-300"
                        >
                          {t("adminMod.resolveBtn")}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResolveReport(rep.id, "closed")}
                          className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:bg-muted"
                        >
                          {t("adminMod.dismissBtn")}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <pre className="whitespace-pre-wrap rounded-lg bg-muted/40 p-2.5 font-sans text-xs text-foreground">
                  {rep.message}
                </pre>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active PvP Rooms */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-black text-foreground">{t("adminMod.roomsTitle")}</h2>
          <p className="text-xs text-muted-foreground">{t("adminMod.roomsDesc")}</p>
        </div>
        {rooms.length === 0 ? (
          <p className="py-4 text-xs text-muted-foreground">{t("adminMod.roomsEmpty")}</p>
        ) : (
          <div className="space-y-2">
            {rooms.map((rm) => (
              <div
                key={rm.code}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono font-black text-primary">{rm.code}</span>
                  <span className="ml-2 font-bold text-foreground">
                    {rm.guestName ? `${rm.hostName} vs ${rm.guestName}` : rm.hostName}
                  </span>
                  <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                    {rm.status}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => void openChat(rm.code)}
                    className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted"
                  >
                    {t("adminMod.viewChatBtn")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCloseRoom(rm.code)}
                    className="rounded-lg border border-destructive/40 px-2.5 py-1 text-[11px] font-bold text-destructive hover:bg-destructive/10"
                  >
                    {t("adminMod.closeRoomBtn")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Room Chat Transcript Modal */}
      {chatRoomCode && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          onClick={() => setChatRoomCode(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="flex max-h-[82vh] w-full max-w-xl flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <h3 className="text-base font-black text-foreground">
                {t("adminMod.chatModalTitle", { code: chatRoomCode })}
              </h3>
              <button
                type="button"
                onClick={() => setChatRoomCode(null)}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-bold hover:bg-muted"
              >
                {t("close")}
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
              {chatLoading ? (
                <p className="py-4 text-xs text-muted-foreground">{t("loading")}</p>
              ) : chatLines.length === 0 ? (
                <p className="py-4 text-xs text-muted-foreground">{t("adminMod.chatEmpty")}</p>
              ) : (
                chatLines.map((line) => (
                  <div
                    key={line.id}
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-primary">{line.senderName}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(line.createdAt).toLocaleTimeString(locale)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-foreground">{line.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
