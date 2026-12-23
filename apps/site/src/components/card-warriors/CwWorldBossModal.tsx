// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cwAudio } from "@/lib/card-warriors/audio";
import { cardThumbUrl } from "@/lib/card-warriors/catalog";
import type { WorldBossView } from "@/lib/card-warriors/db-pass";
import { WORLD_BOSS_KILL_REWARD } from "@/lib/card-warriors/season-pass";

interface CwWorldBossModalProps {
  open: boolean;
  onClose: () => void;
  authenticated: boolean;
  onRefreshGlobal: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function CwWorldBossModal({
  open,
  onClose,
  authenticated,
  onRefreshGlobal,
  onNotify,
}: CwWorldBossModalProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [boss, setBoss] = useState<WorldBossView | null>(null);
  const [busy, setBusy] = useState(false);

  const loadBoss = useCallback(async () => {
    const r = await fetch("/api/card-warriors/world-boss", { cache: "no-store" });
    const d = (await r.json()) as { ok?: boolean; boss?: WorldBossView };
    if (d.ok && d.boss) setBoss(d.boss);
  }, []);

  useEffect(() => {
    if (open) void loadBoss();
  }, [open, loadBoss]);

  if (!open) return null;

  const handleStrike = async () => {
    if (!authenticated) {
      onNotify(t("errSignInRequired"), true);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/card-warriors/world-boss", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "strike" }),
      });
      const d = (await r.json()) as {
        ok?: boolean;
        dealt?: number;
        boss?: WorldBossView;
        error?: string;
      };
      if (!d.ok) {
        onNotify(
          d.error === "daily_strike_used" ? t("raid.dailyUsedToast") : t("raid.errToast"),
          true,
        );
        return;
      }
      cwAudio.playDirectAttack();
      if (d.boss) setBoss(d.boss);
      onNotify(t("raid.strikeToast", { dmg: (d.dealt ?? 0).toLocaleString(locale) }));
    } finally {
      setBusy(false);
    }
  };

  const handleClaim = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/card-warriors/world-boss", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "claim" }),
      });
      const d = (await r.json()) as { ok?: boolean };
      if (!d.ok) {
        onNotify(t("raid.errToast"), true);
        return;
      }
      cwAudio.playVictory();
      onNotify(
        t("raid.claimedToast", {
          zeni: WORLD_BOSS_KILL_REWARD.zeni.toLocaleString(locale),
          shards: WORLD_BOSS_KILL_REWARD.shards,
        }),
      );
      await loadBoss();
      await onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  const hpPct = boss
    ? Math.max(0, Math.min(100, Math.round((boss.currentHp / Math.max(1, boss.maxHp)) * 100)))
    : 100;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="cw-panel-accent cw-modal-pop flex max-h-[88dvh] w-full max-w-2xl flex-col gap-3 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-rose-400/35 pb-2.5">
          <div>
            <span className="cw-badge-gold px-2.5 py-0.5 text-[10px] uppercase">
              {t("raid.badge", { week: boss?.weekKey ?? "" })}
            </span>
            <h2 className="cw-comic-title mt-1 text-2xl text-rose-300">
              {boss?.bossName ?? t("raid.title")}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="cw-btn-ghost px-3 py-1.5 text-xs">
            {t("close")}
          </button>
        </div>

        {boss && (
          <>
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <img
                src={cardThumbUrl(boss.bossCardId)}
                alt=""
                className="h-36 w-24 shrink-0 rounded-xl border-2 border-rose-400 object-cover shadow-2xl"
              />
              <div className="w-full space-y-2">
                <div className="flex items-center justify-between text-xs font-black">
                  <span className="text-rose-200">{t("raid.hpLabel")}</span>
                  <span className="text-amber-300">
                    {`${boss.currentHp.toLocaleString(locale)} / ${boss.maxHp.toLocaleString(locale)}`}
                  </span>
                </div>
                <div className="h-4 overflow-hidden rounded-full border-2 border-slate-950 bg-slate-900">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-600 via-orange-500 to-amber-300 transition-all duration-300"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <p className="text-[11px] font-semibold text-slate-300">
                  {t("raid.myDamage", { dmg: boss.myDamage.toLocaleString(locale) })}
                </p>
                <div className="flex flex-wrap gap-2">
                  {!boss.defeated ? (
                    <button
                      type="button"
                      disabled={busy || !authenticated}
                      onClick={() => void handleStrike()}
                      className="cw-btn-rose px-4 py-2 text-xs"
                    >
                      {t("raid.strikeBtn")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || boss.raidClaimed || boss.myDamage <= 0}
                      onClick={() => void handleClaim()}
                      className="cw-btn-lime px-4 py-2 text-xs"
                    >
                      {boss.raidClaimed ? t("raid.claimedBtn") : t("raid.claimBtn")}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-white/10 bg-slate-950/75 p-3">
              <div className="text-xs font-black uppercase text-amber-300">
                {t("raid.leaderboardTitle")}
              </div>
              {boss.topContributors.length === 0 ? (
                <p className="text-xs text-slate-400">{t("raid.noContributors")}</p>
              ) : (
                boss.topContributors.map((c, idx) => (
                  <div
                    key={c.userId}
                    className="flex items-center justify-between text-xs font-bold text-slate-200"
                  >
                    <span>{`#${idx + 1} ${c.username}`}</span>
                    <span className="text-amber-300">{c.damage.toLocaleString(locale)}</span>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
