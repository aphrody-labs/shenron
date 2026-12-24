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
    if (open) void load();
  }, [open, load]);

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
      const d = (await r.json()) as { ok?: boolean; status?: DojoStatusView };
      if (!d.ok || !d.status) {
        onNotify(t("dojos.errToast"), true);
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

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/88 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="cw-panel-accent cw-modal-pop flex max-h-[90dvh] w-full max-w-3xl flex-col gap-4 overflow-y-auto p-5"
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

        {loading && !status ? (
          <p className="py-8 text-center text-xs font-bold text-slate-300">{t("loading")}</p>
        ) : status ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {status.rankings.map((row, rankIdx) => {
                const def = DOJO_DEFS.find((d) => d.id === row.id)!;
                const isMine = status.myDojoId === row.id;
                const isLeading = status.leaderDojoId === row.id;
                return (
                  <div
                    key={row.id}
                    className={`flex flex-col justify-between gap-2.5 rounded-2xl border-2 p-3.5 ${
                      isMine ? "border-lime-400" : "border-white/15"
                    }`}
                    style={{ background: def.accentBg }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-slate-950/85 px-2 py-0.5 text-[10px] font-black text-amber-300">
                            {`#${rankIdx + 1}`}
                          </span>
                          {isLeading && (
                            <span className="rounded bg-amber-400 px-2 py-0.5 text-[9px] font-black uppercase text-slate-950">
                              {t("dojos.leaderBadge")}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 text-base font-black text-white">
                          {t(`dojos.items.${row.id}`)}
                        </h3>
                      </div>
                      <div className="text-right text-xs font-black">
                        <div style={{ color: def.color }}>
                          {t("dojos.pointsLabel", { pts: row.points.toLocaleString(locale) })}
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {t("dojos.membersLabel", { count: row.members })}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy || isMine}
                      onClick={() => void handleJoin(row.id)}
                      className={
                        isMine
                          ? "cw-btn-lime w-full py-1.5 text-xs"
                          : "cw-btn-gold w-full py-1.5 text-xs"
                      }
                    >
                      {isMine ? t("dojos.myDojoBtn") : t("dojos.joinBtn")}
                    </button>
                  </div>
                );
              })}
            </div>

            {status.myDojoId && (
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
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
