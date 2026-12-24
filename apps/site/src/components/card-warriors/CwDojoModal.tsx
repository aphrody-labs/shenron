// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import type { DojoStatusView } from "@/lib/card-warriors/db-dojos";
import { DOJO_DEFS, type DojoId } from "@/lib/card-warriors/dojos";

interface CwDojoModalProps {
  open: boolean;
  onClose: () => void;
  authenticated: boolean;
  onRefreshGlobal: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function CwDojoModal({
  open,
  onClose,
  authenticated,
  onRefreshGlobal,
  onNotify,
}: CwDojoModalProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [status, setStatus] = useState<DojoStatusView | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [chatMsgs, setChatMsgs] = useState<
    { id: string; username: string; body: string; createdAt: string }[]
  >([]);
  const [chatInput, setChatInput] = useState("");

  const loadChat = useCallback(async () => {
    if (!authenticated) return;
    const r = await fetch("/api/card-warriors/dojo-chat", { cache: "no-store" });
    const d = (await r.json()) as {
      ok?: boolean;
      messages?: { id: string; username: string; body: string; createdAt: string }[];
    };
    if (d.ok && Array.isArray(d.messages)) setChatMsgs(d.messages);
  }, [authenticated]);

  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    const r = await fetch("/api/card-warriors/dojo-chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: txt }),
    });
    if (r.ok) {
      setChatInput("");
      await loadChat();
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/card-warriors/dojos", { cache: "no-store" });
      const d = (await r.json()) as { ok?: boolean; status?: DojoStatusView };
      if (d.ok && d.status) setStatus(d.status);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void load();
      void loadChat();
    }
  }, [open, load, loadChat]);

  if (!open) return null;

  const handleJoin = async (dojoId: DojoId) => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/card-warriors/dojos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "join", dojoId }),
      });
      const d = (await r.json()) as { ok?: boolean; error?: string; status?: DojoStatusView };
      if (!d.ok || !d.status) {
        onNotify(
          d.error === "locked_to_race_role" ? t("dojos.lockedToRaceErr") : t("dojos.errToast"),
          true,
        );
        return;
      }
      cwAudio.playCard();
      setStatus(d.status);
      onNotify(t("dojos.joinedToast", { dojo: t(`dojos.items.${dojoId}`) }));
    } finally {
      setBusy(false);
    }
  };

  const handleClaim = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/card-warriors/dojos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "claim" }),
      });
      const d = (await r.json()) as { ok?: boolean; zeni?: number; shards?: number };
      if (!d.ok) {
        onNotify(t("dojos.errToast"), true);
        return;
      }
      cwAudio.playVictory();
      onNotify(
        t("dojos.claimedToast", {
          zeni: (d.zeni ?? 0).toLocaleString(locale),
          shards: (d.shards ?? 0).toLocaleString(locale),
        }),
      );
      await load();
      await onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  const maxPoints = Math.max(1, ...(status?.rankings.map((r) => r.points) ?? [1]));

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/88 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="cw-panel-accent cw-modal-pop flex max-h-[90dvh] w-full max-w-4xl flex-col gap-4 overflow-y-auto p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/35 pb-3">
          <div>
            <span className="cw-badge-gold px-2.5 py-0.5 text-[10px] uppercase">
              {t("dojos.badge", { week: status?.weekKey ?? "" })}
            </span>
            <h2 className="cw-comic-title mt-1 text-2xl text-amber-300">{t("dojos.title")}</h2>
            <p className="text-xs text-slate-300">{t("dojos.subtitle")}</p>
          </div>
          <button type="button" onClick={onClose} className="cw-btn-ghost px-3 py-1.5 text-xs">
            {t("close")}
          </button>
        </div>

        {status && authenticated && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
              status.raceSynced && status.memberRaceDojoId
                ? "border-emerald-400/45 bg-emerald-950/30 text-emerald-100"
                : "border-amber-400/35 bg-amber-950/25 text-amber-100"
            }`}
          >
            <span>
              {status.raceSynced && status.memberRaceDojoId
                ? t("dojos.raceSyncedBanner", {
                    race: t(`dojos.items.${status.memberRaceDojoId}`),
                  })
                : t("dojos.noRaceRoleBanner")}
            </span>
            {status.raceSynced && (
              <span className="rounded bg-emerald-400 px-2 py-0.5 text-[9px] font-black uppercase text-slate-950">
                {t("dojos.discordSyncedBadge")}
              </span>
            )}
          </div>
        )}

        {loading && !status ? (
          <p className="py-8 text-center text-xs font-bold text-slate-300">{t("loading")}</p>
        ) : status ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {status.rankings.map((row, rankIdx) => {
                const def = DOJO_DEFS.find((d) => d.id === row.id)!;
                const isMine = status.myDojoId === row.id;
                const isLeading = status.leaderDojoId === row.id;
                const lockedOther = Boolean(status.raceSynced && !isMine);
                const pct =
                  row.points > 0 ? Math.max(4, Math.round((row.points / maxPoints) * 100)) : 0;
                return (
                  <div
                    key={row.id}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border-2 p-3.5 transition ${
                      isMine ? "border-lime-400 shadow-lg shadow-lime-500/15" : "border-white/15"
                    }`}
                    style={{
                      background: def.accentBg,
                      borderColor: isMine ? undefined : def.borderColor,
                    }}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 text-xs font-black text-slate-950 shadow"
                            style={{ backgroundColor: def.color }}
                          >
                            {def.name.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="rounded bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                                {`#${rankIdx + 1}`}
                              </span>
                              {isLeading && (
                                <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
                                  {t("dojos.leaderBadge")}
                                </span>
                              )}
                            </div>
                            <h3 className="mt-0.5 truncate text-sm font-black text-white">
                              {t(`dojos.items.${row.id}`)}
                            </h3>
                          </div>
                        </div>
                        <div className="shrink-0 text-right text-xs font-black">
                          <div style={{ color: def.color }}>
                            {t("dojos.pointsLabel", { pts: row.points.toLocaleString(locale) })}
                          </div>
                          <div className="text-[10px] text-slate-300">
                            {t("dojos.membersLabel", { count: row.members })}
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] leading-snug text-slate-200/90">
                        {t(`dojos.traits.${row.id}`)}
                      </p>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-950/65">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: def.color }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy || isMine || lockedOther}
                      onClick={() => void handleJoin(row.id)}
                      className={
                        isMine
                          ? "cw-btn-lime w-full py-1.5 text-xs"
                          : lockedOther
                            ? "cw-btn-ghost w-full py-1.5 text-[11px] opacity-65"
                            : "cw-btn-gold w-full py-1.5 text-xs"
                      }
                    >
                      {isMine
                        ? t("dojos.myDojoBtn")
                        : lockedOther
                          ? t("dojos.lockedByRaceBtn")
                          : t("dojos.joinBtn")}
                    </button>
                  </div>
                );
              })}
            </div>

            {status.myDojoId && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/45 bg-sky-950/30 p-3.5">
                  <div className="text-xs font-bold text-sky-100">{t("dojos.chestHint")}</div>
                  <button
                    type="button"
                    disabled={busy || status.chestClaimed}
                    onClick={() => void handleClaim()}
                    className={
                      status.chestClaimed
                        ? "cw-btn-ghost px-4 py-2 text-xs"
                        : "cw-btn-sky px-4 py-2 text-xs"
                    }
                  >
                    {status.chestClaimed ? t("dojos.chestClaimedBtn") : t("dojos.chestClaimBtn")}
                  </button>
                </div>

                {/* Race Dojo Chat Wall */}
                {authenticated && (
                  <div className="space-y-2 rounded-xl border border-white/15 bg-slate-950/80 p-3">
                    <div className="text-[11px] font-black uppercase text-amber-300">
                      {t("dojos.chatTitle")}
                    </div>
                    <div className="max-h-36 space-y-1 overflow-y-auto pr-1 text-xs">
                      {chatMsgs.length === 0 ? (
                        <p className="text-slate-400">{t("dojos.chatEmpty")}</p>
                      ) : (
                        chatMsgs.map((m) => (
                          <div key={m.id} className="rounded bg-slate-900/80 px-2 py-1">
                            <span className="font-black text-sky-300">{m.username}</span>
                            <span className="ml-2 text-slate-200">{m.body}</span>
                          </div>
                        ))
                      )}
                    </div>
                    <form onSubmit={(e) => void sendChat(e)} className="flex gap-1.5">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={t("dojos.chatPlaceholder")}
                        className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                      />
                      <button type="submit" className="cw-btn-gold px-3 py-1.5 text-[11px]">
                        {t("dojos.chatSendBtn")}
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
