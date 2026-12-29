// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Megaphone, Save, ShieldAlert, Sliders, Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { COSMETIC_CATALOG } from "@/lib/ryoki-arena/catalog";
import { DEFAULT_ADMIN_LIVE_CONFIG } from "@/lib/ryoki-arena/systems-v10";
import type { AdminLiveConfig, MatchAuditEntry } from "@/lib/ryoki-arena/types";

interface AdminLiveOpsTabProps {
  onToast: (msg: string) => void;
}

export function AdminLiveOpsTab({ onToast }: AdminLiveOpsTabProps) {
  const t = useTranslations("ryokiArena");
  const [config, setConfig] = useState<AdminLiveConfig>(DEFAULT_ADMIN_LIVE_CONFIG);
  const [audit, setAudit] = useState<MatchAuditEntry[]>([]);
  const [modTarget, setModTarget] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetch("/api/admin/dragon-pixel")
      .then((r) => r.json())
      .then((d: { liveConfig?: AdminLiveConfig; matchAudit?: MatchAuditEntry[] }) => {
        if (d.liveConfig) setConfig(d.liveConfig);
        if (d.matchAudit) setAudit(d.matchAudit);
      })
      .catch(() => undefined);
  }, []);

  async function saveConfig() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/dragon-pixel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_live_config", liveConfig: config }),
      });
      const data = (await res.json()) as { ok?: boolean; liveConfig?: AdminLiveConfig };
      if (!res.ok || !data.ok) throw new Error("save_failed");
      if (data.liveConfig) setConfig(data.liveConfig);
      onToast(t("v10AdminLiveSaved"));
    } catch {
      onToast(t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  async function moderatePlayer(mode: "freeze" | "unfreeze" | "reset_zeni") {
    if (!modTarget.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/dragon-pixel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "freeze_player", username: modTarget, mode }),
      });
      const data = (await res.json()) as { ok?: boolean; matchAudit?: MatchAuditEntry[] };
      if (!res.ok || !data.ok) throw new Error("mod_failed");
      if (data.matchAudit) setAudit(data.matchAudit);
      onToast(t("v10AdminModApplied", { user: modTarget }));
    } catch {
      onToast(t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ra-wotu-studio space-y-5 rounded-2xl p-4 sm:p-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-lg font-black uppercase sm:text-xl">
            <Sliders className="h-5 w-5 text-amber-300" />
            {t("v10AdminLiveTitle")}
          </h2>
          <p className="text-xs text-sky-200">{t("v10AdminLiveDesc")}</p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void saveConfig()}
          className="ra-btn-pill ra-btn-green inline-flex items-center gap-1.5 px-5 py-2 text-xs disabled:opacity-45"
        >
          <Save className="h-4 w-4" /> {t("save")}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Live In-Game Announcement Banner (#89) & Pass Season Override (#86) */}
        <div className="space-y-3 rounded-xl border border-amber-400/50 bg-slate-950/90 p-4">
          <div className="flex items-center gap-1.5 text-sm font-black uppercase text-amber-300">
            <Megaphone className="h-4 w-4" />
            {t("v10AdminBannerSection")}
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 font-bold text-slate-200">
            <input
              type="checkbox"
              checked={config.announcementActive}
              onChange={(e) => setConfig((c) => ({ ...c, announcementActive: e.target.checked }))}
            />
            <span>{t("v10AdminBannerActive")}</span>
          </label>
          <input
            type="text"
            maxLength={180}
            value={config.announcementBanner}
            onChange={(e) => setConfig((c) => ({ ...c, announcementBanner: e.target.value }))}
            placeholder={t("v10AdminBannerPlaceholder")}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          />
          <label className="block">
            <span className="text-[10px] font-black uppercase text-purple-300">
              {t("v10AdminPassOverrideLabel")}
            </span>
            <input
              type="text"
              maxLength={48}
              value={config.passSeasonTitleOverride ?? ""}
              onChange={(e) =>
                setConfig((c) => ({ ...c, passSeasonTitleOverride: e.target.value || undefined }))
              }
              placeholder={t("v10AdminPassOverridePlaceholder")}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>
        </div>

        {/* Live Balance Multipliers (#87) & Flash Sales (#85) */}
        <div className="space-y-3 rounded-xl border border-sky-400/50 bg-slate-950/90 p-4">
          <div className="flex items-center gap-1.5 text-sm font-black uppercase text-sky-300">
            <Zap className="h-4 w-4" />
            {t("v10AdminBalanceSection")}
          </div>
          <label className="block">
            <span className="font-bold text-orange-300">
              {t("v10AdminDmgMul", { val: config.damageMultiplier.toFixed(2) })}
            </span>
            <input
              type="range"
              min={0.5}
              max={3}
              step={0.1}
              value={config.damageMultiplier}
              onChange={(e) =>
                setConfig((c) => ({ ...c, damageMultiplier: Number(e.target.value) }))
              }
              className="w-full"
            />
          </label>
          <label className="block">
            <span className="font-bold text-sky-300">
              {t("v10AdminKiMul", { val: config.kiChargeMultiplier.toFixed(2) })}
            </span>
            <input
              type="range"
              min={0.5}
              max={4}
              step={0.1}
              value={config.kiChargeMultiplier}
              onChange={(e) =>
                setConfig((c) => ({ ...c, kiChargeMultiplier: Number(e.target.value) }))
              }
              className="w-full"
            />
          </label>
          <label className="block">
            <span className="font-bold text-amber-300">
              {t("v10AdminZeniMul", { val: config.zeniMultiplier.toFixed(2) })}
            </span>
            <input
              type="range"
              min={0.5}
              max={5}
              step={0.25}
              value={config.zeniMultiplier}
              onChange={(e) => setConfig((c) => ({ ...c, zeniMultiplier: Number(e.target.value) }))}
              className="w-full"
            />
          </label>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="font-bold text-pink-300">
              {t("v10AdminFlashDiscount", { pct: config.flashSaleDiscountPct })}
            </span>
            <input
              type="number"
              min={5}
              max={80}
              value={config.flashSaleDiscountPct}
              onChange={(e) =>
                setConfig((c) => ({ ...c, flashSaleDiscountPct: Number(e.target.value) || 30 }))
              }
              className="w-20 rounded border border-slate-700 bg-slate-900 px-2 py-1 font-bold text-white"
            />
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            {COSMETIC_CATALOG.filter((c) => c.rarity === "legendaire" || c.rarity === "ultra_rare")
              .slice(0, 8)
              .map((it) => {
                const on = config.flashSaleItemIds.includes(it.id);
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() =>
                      setConfig((c) => ({
                        ...c,
                        flashSaleItemIds: on
                          ? c.flashSaleItemIds.filter((x) => x !== it.id)
                          : [...c.flashSaleItemIds, it.id],
                      }))
                    }
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                      on
                        ? "border-pink-400 bg-pink-600/40 text-pink-100"
                        : "border-slate-700 bg-slate-900 text-slate-300"
                    }`}
                  >
                    {it.name}
                  </button>
                );
              })}
          </div>
        </div>
      </div>

      {/* Anti-Cheat Match History & Moderation (#88) */}
      <div className="space-y-3 rounded-xl border border-rose-500/50 bg-slate-950/90 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm font-black uppercase text-rose-300">
            <ShieldAlert className="h-4 w-4" />
            {t("v10AdminAuditTitle")}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="text"
              value={modTarget}
              onChange={(e) => setModTarget(e.target.value)}
              placeholder={t("v10AdminModPlaceholder")}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void moderatePlayer("freeze")}
              className="rounded border border-rose-500/70 bg-rose-950/70 px-2.5 py-1 text-[10px] font-black uppercase text-rose-200"
            >
              {t("v10AdminFreezeBtn")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void moderatePlayer("unfreeze")}
              className="rounded border border-emerald-500/70 bg-emerald-950/70 px-2.5 py-1 text-[10px] font-black uppercase text-emerald-200"
            >
              {t("v10AdminUnfreezeBtn")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void moderatePlayer("reset_zeni")}
              className="rounded border border-amber-500/70 bg-amber-950/70 px-2.5 py-1 text-[10px] font-black uppercase text-amber-200"
            >
              {t("v10AdminResetZeniBtn")}
            </button>
          </div>
        </div>

        <div className="max-h-60 space-y-1.5 overflow-y-auto">
          {audit.length === 0 ? (
            <p className="text-slate-400">{t("v10AdminAuditEmpty")}</p>
          ) : (
            audit.map((a) => (
              <div
                key={a.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-1.5 ${
                  a.suspicious
                    ? "border-rose-500/80 bg-rose-950/50 text-rose-200"
                    : "border-slate-800 bg-slate-900 text-slate-200"
                }`}
              >
                <div className="flex items-center gap-2">
                  {a.suspicious && <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />}
                  <span className="font-black text-white">{a.username}</span>
                  <span className="text-[10px] uppercase text-sky-300">{a.mode}</span>
                </div>
                <div className="text-[11px] font-bold">
                  {t("v10AdminAuditRow", {
                    result: a.result,
                    zeni: a.zeniDelta,
                    combo: a.maxCombo,
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
