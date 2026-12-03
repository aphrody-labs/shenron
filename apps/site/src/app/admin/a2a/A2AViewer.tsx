/* oxlint-disable react/no-array-index-key -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

// SPDX-License-Identifier: Apache-2.0
import React, { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  A2A_ADMIN_KINDS,
  A2A_ADMIN_TARGETS,
  createSequentialPoller,
  describeA2AFailure,
  describeA2ANetworkFailure,
  describeA2AUnreadable,
  formatEnvelopeTime,
  parseA2AAdminKind,
  parseA2AAdminTarget,
  type A2AAdminKind,
  type A2AAdminTarget,
  type A2AFailure,
  type Envelope,
  type Poller,
} from "./a2a-view";

/** Protocol and MCP server identifiers shown in the status header (identifiers, not language). */
const A2A_PROTOCOL = "A2A 1.0.0";
const MCP_SERVER = "shenron-mcp (dragonball.*)";
/** Peer ids accepted by the envelope filter. */
const A2A_PEERS = ["codex", "agycli", "claude", "ocr", "rag", "shenron-dragonball"] as const;

/**
 * Lecture et envoi passent par `/api/admin/a2a` (session admin, jeton A2A jamais côté navigateur).
 * `/api/a2a` reste la surface des pairs : sous `SHENRON_A2A_ENFORCE` elle exigerait un Bearer.
 */
const ADMIN_A2A_URL = "/api/admin/a2a";
const POLL_INTERVAL_MS = 3000;
const POLL_MAX_INTERVAL_MS = 30_000;

type SendStatus = { tone: "pending" | "ok" | "error"; text: string };

async function readJson(res: Response): Promise<Record<string, unknown> | null> {
  const data: unknown = await res.json().catch(() => null);
  return data && typeof data === "object" && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : null;
}

export function A2AViewer() {
  const t = useTranslations("admin.a2a");
  const locale = useLocale();
  const failureText = (next: A2AFailure) =>
    t(`failures.${next.message}`, { status: next.status ?? 0 });
  const [envelopes, setEnvelopes] = useState<Envelope[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [syncing, setSyncing] = useState(true);
  const [failure, setFailure] = useState<A2AFailure | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [target, setTarget] = useState<A2AAdminTarget>("ocr");
  const [instruction, setInstruction] = useState("");
  const [kind, setKind] = useState<A2AAdminKind>("ask");
  const [filterPeer, setFilterPeer] = useState<string>("all");
  const [lastStatus, setLastStatus] = useState<SendStatus | null>(null);
  const pollerRef = useRef<Poller | null>(null);

  useEffect(() => {
    const poller = createSequentialPoller({
      intervalMs: POLL_INTERVAL_MS,
      maxIntervalMs: POLL_MAX_INTERVAL_MS,
      isVisible: () => document.visibilityState === "visible",
      run: async (signal) => {
        setSyncing(true);
        try {
          const res = await fetch(ADMIN_A2A_URL, {
            cache: "no-store",
            credentials: "same-origin",
            signal,
          });
          const data = await readJson(res);
          if (signal.aborted) return "ok";
          if (!res.ok) {
            const next = describeA2AFailure(
              res.status,
              typeof data?.error === "string" ? data.error : null,
            );
            setFailure(next);
            return next.terminal ? "halt" : "error";
          }
          if (!Array.isArray(data?.envelopes)) {
            setFailure(describeA2AUnreadable());
            return "error";
          }
          setEnvelopes(data.envelopes as Envelope[]);
          setLoaded(true);
          setFailure(null);
          setLastSyncAt(
            typeof data.fetchedAt === "string" ? data.fetchedAt : new Date().toISOString(),
          );
          return "ok";
        } catch {
          if (signal.aborted) return "ok";
          setFailure(describeA2ANetworkFailure());
          return "error";
        } finally {
          if (!signal.aborted) setSyncing(false);
        }
      },
    });
    pollerRef.current = poller;
    const onVisibilityChange = () => poller.setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibilityChange);
    poller.start();
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      poller.stop();
      pollerRef.current = null;
    };
  }, []);

  const retry = () => {
    void pollerRef.current?.refresh();
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = instruction.trim();
    if (!text || sending) return;

    setSending(true);
    setLastStatus({ tone: "pending", text: t("sendPending") });
    try {
      const res = await fetch(ADMIN_A2A_URL, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, kind, instruction: text }),
      });
      const data = await readJson(res);
      if (res.ok && data?.ok === true) {
        const ref = typeof data.id === "string" ? ` (${data.id})` : "";
        setLastStatus({
          tone: "ok",
          text: t("sendQueued", { kind, target, ref }),
        });
        setInstruction("");
        retry();
      } else {
        const next = describeA2AFailure(
          res.status,
          typeof data?.error === "string" ? data.error : null,
        );
        setLastStatus({ tone: "error", text: `✗ ${failureText(next)}` });
      }
    } catch {
      setLastStatus({ tone: "error", text: `✗ ${failureText(describeA2ANetworkFailure())}` });
    } finally {
      setSending(false);
    }
  };

  const filteredEnvelopes = envelopes.filter((env) => {
    if (filterPeer === "all") return true;
    return env.from === filterPeer || env.to === filterPeer;
  });

  const syncedAt = lastSyncAt ? formatEnvelopeTime(lastSyncAt, locale) : null;

  return (
    <div className="space-y-6">
      {/* En-tête Statut A2A */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border bg-card/60">
          <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
            {t("protocol")}
          </span>
          <div className="text-xl font-bold mt-1 text-primary">{A2A_PROTOCOL}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{t("protocolDetail")}</div>
        </div>
        <div className="p-4 rounded-xl border border-border bg-card/60">
          <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
            {t("hub")}
          </span>
          <div className="text-xl font-bold mt-1 text-primary">Shenron Core</div>
          {/* mcp.dragonballfr.com a été retiré le 2026-09-25 (shenron-mcp fusionné
					    dans shenron-mcp dragonball.*, sans hôte HTTP public). */}
          <div className="text-xs text-muted-foreground mt-0.5">{MCP_SERVER}</div>
        </div>
        <div className="p-4 rounded-xl border border-border bg-card/60">
          <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
            {t("doctrine")}
          </span>
          <div className="text-xl font-bold mt-1 text-emerald-400">YOLO Zero-HITL</div>
          <div className="text-xs text-muted-foreground mt-0.5">{t("doctrineDetail")}</div>
        </div>
        <div className="p-4 rounded-xl border border-border bg-card/60">
          <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
            {t("activeEnvelopes")}
          </span>
          <div className="text-xl font-bold mt-1 text-amber-400">
            {loaded ? envelopes.length : "—"}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">
            {syncedAt ? t("syncedAt", { time: syncedAt }) : t("channel")}
          </div>
        </div>
      </div>

      {/* Formulaire d'envoi d'ordres A2A */}
      <div className="p-5 rounded-xl border border-border bg-card/40 space-y-4">
        <h3 className="font-semibold text-base flex items-center gap-2">
          <span>{t("consoleTitle")}</span>
        </h3>
        <form onSubmit={handleSend} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="a2aviewer-cible-a2a"
                className="text-xs font-semibold text-muted-foreground block mb-1"
              >
                {t("target")}
              </label>
              <select
                id="a2aviewer-cible-a2a"
                value={target}
                onChange={(e) => {
                  const next = parseA2AAdminTarget(e.target.value);
                  if (next) setTarget(next);
                }}
                className="w-full bg-background border border-input rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-primary"
              >
                {A2A_ADMIN_TARGETS.map((id) => (
                  <option key={id} value={id}>
                    {t(`targets.${id}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="a2aviewer-nature-de-l-ordre"
                className="text-xs font-semibold text-muted-foreground block mb-1"
              >
                {t("kind")}
              </label>
              <select
                id="a2aviewer-nature-de-l-ordre"
                value={kind}
                onChange={(e) => {
                  const next = parseA2AAdminKind(e.target.value);
                  if (next) setKind(next);
                }}
                className="w-full bg-background border border-input rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-primary"
              >
                {A2A_ADMIN_KINDS.map((id) => (
                  <option key={id} value={id}>
                    {t(`kinds.${id}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={sending || !instruction.trim()}
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 py-2 rounded-lg text-sm transition disabled:opacity-50"
              >
                {sending ? t("transmitting") : t("send")}
              </button>
            </div>
          </div>
          <div>
            <textarea
              rows={2}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              aria-label={t("instructionLabel")}
              placeholder={t("instructionPlaceholder")}
              className="w-full bg-background border border-input rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-primary"
            />
          </div>
          {lastStatus && (
            <div
              role={lastStatus.tone === "error" ? "alert" : "status"}
              className={`text-xs font-mono p-2 rounded ${lastStatus.tone === "ok" ? "text-emerald-400 bg-emerald-950/40" : "text-amber-400 bg-amber-950/40"}`}
            >
              {lastStatus.text}
            </div>
          )}
        </form>
      </div>

      {/* Visualiseur de flux A2A UI */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-base flex items-center gap-2">
            <span>{t("feedTitle")}</span>
            {loaded && (
              <span className="text-xs text-muted-foreground">
                {t("messageCount", { count: filteredEnvelopes.length })}
              </span>
            )}
          </h3>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{t("filterLabel")}</span>
            <select
              value={filterPeer}
              onChange={(e) => setFilterPeer(e.target.value)}
              aria-label={t("filterAria")}
              className="bg-background border border-input rounded px-2 py-1 text-xs"
            >
              <option value="all">{t("allPeers")}</option>
              {A2A_PEERS.map((peer) => (
                <option key={peer} value={peer}>
                  {peer}
                </option>
              ))}
            </select>
          </div>
        </div>

        {failure && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-300"
          >
            <span>
              {failureText(failure)}
              {loaded && syncedAt ? ` ${t("staleSince", { time: syncedAt })}` : ""}
            </span>
            <button
              type="button"
              onClick={retry}
              disabled={syncing}
              className="rounded border border-red-500/50 px-3 py-1 font-semibold hover:bg-red-950/60 disabled:opacity-50"
            >
              {syncing ? t("refreshing") : t("retry")}
            </button>
          </div>
        )}

        {!loaded ? (
          failure ? null : (
            <div className="text-sm text-muted-foreground py-8 text-center">{t("loading")}</div>
          )
        ) : filteredEnvelopes.length === 0 ? (
          <div className="text-sm text-muted-foreground py-8 text-center border border-dashed rounded-xl">
            {t("empty")}
          </div>
        ) : (
          <div className="space-y-2.5 font-mono text-xs">
            {filteredEnvelopes.map((env, index) => {
              const kindBorder =
                env.kind === "fact"
                  ? "border-l-4 border-l-emerald-500"
                  : env.kind === "ask"
                    ? "border-l-4 border-l-amber-500"
                    : env.kind === "ack"
                      ? "border-l-4 border-l-blue-500"
                      : env.kind === "ping"
                        ? "border-l-4 border-l-purple-500"
                        : "border-l-4 border-l-red-500";

              const badgeStyle =
                env.kind === "fact"
                  ? "text-emerald-400 bg-emerald-950/60 border-emerald-800/60"
                  : env.kind === "ask"
                    ? "text-amber-400 bg-amber-950/60 border-amber-800/60"
                    : env.kind === "ack"
                      ? "text-blue-400 bg-blue-950/60 border-blue-800/60"
                      : env.kind === "ping"
                        ? "text-purple-400 bg-purple-950/60 border-purple-800/60"
                        : "text-red-400 bg-red-950/60 border-red-800/60";

              return (
                <div
                  key={`${env.id}:${index}`}
                  className={`p-3.5 rounded-lg border border-border bg-dbz-bg text-os ${kindBorder} space-y-2`}
                >
                  <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-dbz-ki">{env.from}</span>
                      <span className="text-muted-foreground">→</span>
                      <span className="font-bold text-dbz-ki/80">{env.to}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${badgeStyle}`}
                      >
                        {env.kind || "?"}
                      </span>
                      <span className="text-muted-foreground/60 text-[10px]">({env.id})</span>
                    </div>
                    <span className="text-muted-foreground text-[11px]">
                      {formatEnvelopeTime(env.ts, locale)}
                    </span>
                  </div>

                  {env.topic && <div className="font-semibold text-sm text-os">{env.topic}</div>}

                  {env.body && (
                    <div className="text-xs text-dbz-blue-light whitespace-pre-wrap break-words bg-dbz-card p-2.5 rounded border border-dbz-border max-h-48 overflow-y-auto">
                      {env.body}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
