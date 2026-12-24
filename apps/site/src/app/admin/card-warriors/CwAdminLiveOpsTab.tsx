// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { AdminAuditEntry, BulkScope } from "@/lib/card-warriors/db-admin-ops";
import { DOJO_DEFS } from "@/lib/card-warriors/dojos";
import type { CwGameSettings } from "@/lib/card-warriors/game-settings";
import { applyGameSettingsRuntime } from "@/lib/card-warriors/game-settings-runtime";
import { PACK_DEFINITIONS } from "@/lib/card-warriors/packs";
import { WEEKLY_RULES } from "@/lib/card-warriors/weekly-rules";
import type { TenkaichiTournamentView } from "@/lib/card-warriors/types";

interface BossSnapshot {
  weekKey: string;
  bossName: string;
  maxHp: number;
  currentHp: number;
  defeated: boolean;
}

interface CwAdminLiveOpsTabProps {
  settings: CwGameSettings;
  onSettingsChange: (next: CwGameSettings) => void;
  onFeedback: (fb: { msg: string; isError?: boolean } | null) => void;
}

export function CwAdminLiveOpsTab({
  settings,
  onSettingsChange,
  onFeedback,
}: CwAdminLiveOpsTabProps) {
  const t = useTranslations("cardWarriors");
  const locale = useLocale();
  const [tournament, setTournament] = useState<TenkaichiTournamentView | null>(null);
  const [boss, setBoss] = useState<BossSnapshot | null>(null);
  const [logs, setLogs] = useState<AdminAuditEntry[]>([]);
  const [bossMaxHpInput, setBossMaxHpInput] = useState("500000");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Rule & season pack overrides
  const [ruleOverride, setRuleOverride] = useState<string>(settings.weeklyRuleOverride ?? "");
  const [packSelection, setPackSelection] = useState<string[]>(
    settings.seasonPackIdsOverride ?? [],
  );

  // Bulk compensation state
  const [bulkScope, setBulkScope] = useState<BulkScope>("active7d");
  const [bulkZeni, setBulkZeni] = useState("5000");
  const [bulkShards, setBulkShards] = useState("0");
  const [bulkTickets, setBulkTickets] = useState("0");
  const [bulkPackId, setBulkPackId] = useState("");
  const [bulkPackQty, setBulkPackQty] = useState("1");
  const [bulkPreviewCount, setBulkPreviewCount] = useState<number | null>(null);
  const [integrity, setIntegrity] = useState<{
    totalScanned: number;
    issues: { cardId: number; name: string; severity: string; code: string }[];
  } | null>(null);
  const [scanningIntegrity, setScanningIntegrity] = useState(false);

  const handleScanIntegrity = async () => {
    setScanningIntegrity(true);
    try {
      const r = await fetch("/api/admin/card-warriors/ops?view=integrity", { cache: "no-store" });
      const d = (await r.json()) as {
        ok?: boolean;
        totalScanned?: number;
        issues?: { cardId: number; name: string; severity: string; code: string }[];
      };
      if (d.ok) setIntegrity({ totalScanned: d.totalScanned ?? 0, issues: d.issues ?? [] });
    } finally {
      setScanningIntegrity(false);
    }
  };

  useEffect(() => {
    setRuleOverride(settings.weeklyRuleOverride ?? "");
    setPackSelection(settings.seasonPackIdsOverride ?? []);
  }, [settings.weeklyRuleOverride, settings.seasonPackIdsOverride]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/card-warriors/ops?view=liveops", { cache: "no-store" });
      const d = (await r.json()) as {
        ok?: boolean;
        tournament?: TenkaichiTournamentView;
        boss?: BossSnapshot;
        logs?: AdminAuditEntry[];
      };
      if (d.ok) {
        setTournament(d.tournament ?? null);
        setBoss(d.boss ?? null);
        if (d.boss) setBossMaxHpInput(String(d.boss.maxHp));
        setLogs(d.logs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveOverrides = async () => {
    setBusy(true);
    onFeedback(null);
    try {
      const res = await fetch("/api/admin/card-warriors/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          settings: {
            ...settings,
            weeklyRuleOverride: ruleOverride || null,
            seasonPackIdsOverride: packSelection.length > 0 ? packSelection.slice(0, 6) : null,
          },
        }),
      });
      const d = (await res.json()) as { ok?: boolean; settings?: CwGameSettings };
      if (!d.ok || !d.settings) {
        onFeedback({ msg: t("adminLiveOps.errAction"), isError: true });
        return;
      }
      applyGameSettingsRuntime(d.settings);
      onSettingsChange(d.settings);
      onFeedback({ msg: t("adminLiveOps.overridesSavedToast") });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleBossReset = async (fullHeal: boolean) => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/card-warriors/ops", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "boss_reset",
          fullHeal,
          maxHp: Number(bossMaxHpInput) || undefined,
        }),
      });
      const d = (await r.json()) as { ok?: boolean; boss?: BossSnapshot };
      if (d.ok && d.boss) {
        setBoss(d.boss);
        onFeedback({ msg: t("adminLiveOps.bossUpdatedToast") });
        await load();
      } else {
        onFeedback({ msg: t("adminLiveOps.errAction"), isError: true });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTournamentReset = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/card-warriors/ops", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "tournament_reset" }),
      });
      const d = (await r.json()) as { ok?: boolean; tournament?: TenkaichiTournamentView };
      if (d.ok && d.tournament) {
        setTournament(d.tournament);
        onFeedback({ msg: t("adminLiveOps.tournamentResetToast") });
        await load();
      } else {
        onFeedback({ msg: t("adminLiveOps.errAction"), isError: true });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleBulkPreview = async () => {
    const r = await fetch("/api/admin/card-warriors/ops", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "bulk_preview", scope: bulkScope }),
    });
    const d = (await r.json()) as { ok?: boolean; count?: number };
    if (d.ok && typeof d.count === "number") setBulkPreviewCount(d.count);
  };

  const handleBulkSend = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/card-warriors/ops", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "bulk_grant",
          scope: bulkScope,
          zeni: Number(bulkZeni) || 0,
          shards: Number(bulkShards) || 0,
          tickets: Number(bulkTickets) || 0,
          packId: bulkPackId || undefined,
          packQty: Number(bulkPackQty) || 0,
        }),
      });
      const d = (await r.json()) as { ok?: boolean; recipients?: number };
      if (d.ok) {
        onFeedback({
          msg: t("adminLiveOps.bulkSentToast", { count: d.recipients ?? 0 }),
        });
        setBulkPreviewCount(null);
        await load();
      } else {
        onFeedback({ msg: t("adminLiveOps.errAction"), isError: true });
      }
    } finally {
      setBusy(false);
    }
  };

  const togglePack = (id: string) => {
    setPackSelection((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 6) return prev;
      return [...prev, id];
    });
  };

  return (
    <div className="space-y-5">
      {/* Live Boss & Tenkaichi Controls */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-black text-foreground">{t("adminLiveOps.bossTitle")}</h2>
          {boss ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 font-bold">
                <span className="text-foreground">{boss.bossName}</span>
                <span className="text-muted-foreground">
                  {`${boss.currentHp.toLocaleString(locale)} / ${boss.maxHp.toLocaleString(locale)}`}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-rose-500"
                  style={{
                    width: `${Math.max(0, Math.min(100, Math.round((boss.currentHp / Math.max(1, boss.maxHp)) * 100)))}%`,
                  }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={10000}
                  max={50000000}
                  step={10000}
                  value={bossMaxHpInput}
                  onChange={(e) => setBossMaxHpInput(e.target.value)}
                  className="w-36 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-bold text-foreground"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleBossReset(false)}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
                >
                  {t("adminLiveOps.bossApplyHpBtn")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleBossReset(true)}
                  className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-500 hover:bg-rose-500/30"
                >
                  {t("adminLiveOps.bossFullHealBtn")}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{loading ? t("loading") : "-"}</p>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-black text-foreground">
            {t("adminLiveOps.tournamentTitle")}
          </h2>
          {tournament ? (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-foreground">
                  {t("adminLiveOps.tournamentEntrants", {
                    count: tournament.entrants.length,
                    max: tournament.maxPlayers,
                  })}
                </span>
                <span className="font-black text-amber-500">
                  {t("zeniAmount", { amount: tournament.prizePoolZeni.toLocaleString(locale) })}
                </span>
              </div>
              <div className="text-[11px] text-muted-foreground">{tournament.status}</div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleTournamentReset()}
                className="rounded-lg border border-destructive/45 px-3 py-1.5 text-xs font-bold text-destructive hover:bg-destructive/10"
              >
                {t("adminLiveOps.tournamentResetBtn")}
              </button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{loading ? t("loading") : "-"}</p>
          )}
        </section>
      </div>

      {/* Weekly Rule Override & Season Booster Pool (max 6) */}
      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-foreground">
              {t("adminLiveOps.overridesTitle")}
            </h2>
            <p className="text-xs text-muted-foreground">{t("adminLiveOps.overridesDesc")}</p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveOverrides()}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-black text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {t("adminLiveOps.saveOverridesBtn")}
          </button>
        </div>

        <label className="block space-y-1 text-xs font-bold text-muted-foreground">
          <span>{t("adminLiveOps.ruleOverrideLabel")}</span>
          <select
            value={ruleOverride}
            onChange={(e) => setRuleOverride(e.target.value)}
            className="w-full max-w-md rounded-lg border border-border bg-background px-3 py-2 text-xs font-bold text-foreground"
          >
            <option value="">{t("adminLiveOps.ruleAutoOption")}</option>
            {WEEKLY_RULES.map((r) => (
              <option key={r.id} value={r.id}>
                {t(`weeklyRules.${r.id}.badge`)}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2">
          <div className="text-xs font-bold text-muted-foreground">
            {t("adminLiveOps.seasonPacksLabel", { count: packSelection.length })}
          </div>
          <div className="flex flex-wrap gap-2">
            {PACK_DEFINITIONS.map((p) => {
              const selected = packSelection.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePack(p.id)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    selected
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border bg-background text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {`${p.code} · ${t(`packs.${p.id}.name`)}`}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bulk Compensation Broadcast */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div>
          <h2 className="text-base font-black text-foreground">{t("adminLiveOps.bulkTitle")}</h2>
          <p className="text-xs text-muted-foreground">{t("adminLiveOps.bulkDesc")}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="space-y-1 text-[11px] font-bold text-muted-foreground">
            <span>{t("adminLiveOps.bulkScopeLabel")}</span>
            <select
              value={bulkScope}
              onChange={(e) => {
                setBulkScope(e.target.value as BulkScope);
                setBulkPreviewCount(null);
              }}
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-bold text-foreground"
            >
              <option value="active7d">{t("adminLiveOps.scopeActive7d")}</option>
              <option value="all">{t("adminLiveOps.scopeAll")}</option>
              {DOJO_DEFS.map((d) => (
                <option key={d.id} value={d.id}>
                  {t(`dojos.items.${d.id}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-[11px] font-bold text-muted-foreground">
            <span>{t("adminPlayers.zeniTitle")}</span>
            <input
              type="number"
              min={0}
              max={250000}
              step={500}
              value={bulkZeni}
              onChange={(e) => setBulkZeni(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-bold text-foreground"
            />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-muted-foreground">
            <span>{t("adminPlayers.shardsTitle")}</span>
            <input
              type="number"
              min={0}
              max={5000}
              step={10}
              value={bulkShards}
              onChange={(e) => setBulkShards(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-bold text-foreground"
            />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-muted-foreground">
            <span>{t("adminLiveOps.bulkTicketsLabel")}</span>
            <input
              type="number"
              min={0}
              max={10}
              step={1}
              value={bulkTickets}
              onChange={(e) => setBulkTickets(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-bold text-foreground"
            />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-muted-foreground">
            <span>{t("adminPlayers.packTitle")}</span>
            <select
              value={bulkPackId}
              onChange={(e) => setBulkPackId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-bold text-foreground"
            >
              <option value="">{t("adminCodesNoPack")}</option>
              {PACK_DEFINITIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {t(`packs.${p.id}.name`)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-[11px] font-bold text-muted-foreground">
            <span>{t("quantityLabel")}</span>
            <input
              type="number"
              min={1}
              max={10}
              value={bulkPackQty}
              onChange={(e) => setBulkPackQty(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-bold text-foreground"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBulkPreview()}
            className="rounded-xl border border-border px-3.5 py-2 text-xs font-bold text-foreground hover:bg-muted"
          >
            {t("adminLiveOps.bulkPreviewBtn")}
          </button>
          {bulkPreviewCount !== null && (
            <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-black text-amber-500">
              {t("adminLiveOps.bulkRecipientsCount", { count: bulkPreviewCount })}
            </span>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBulkSend()}
            className="rounded-xl bg-emerald-500/20 px-4 py-2 text-xs font-black text-emerald-600 hover:bg-emerald-500/30 dark:text-emerald-300"
          >
            {t("adminLiveOps.bulkSendBtn")}
          </button>
        </div>
      </section>

      {/* Card Integrity Diagnostic */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-foreground">
              {t("adminLiveOps.integrityTitle")}
            </h2>
            <p className="text-xs text-muted-foreground">{t("adminLiveOps.integrityDesc")}</p>
          </div>
          <button
            type="button"
            disabled={scanningIntegrity}
            onClick={() => void handleScanIntegrity()}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-black text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {scanningIntegrity ? t("loading") : t("adminLiveOps.integrityScanBtn")}
          </button>
        </div>
        {integrity && (
          <div className="space-y-2 text-xs">
            <div className="font-bold text-foreground">
              {t("adminLiveOps.integritySummary", {
                total: integrity.totalScanned,
                count: integrity.issues.length,
              })}
            </div>
            {integrity.issues.length > 0 && (
              <div className="max-h-48 space-y-1 overflow-y-auto">
                {integrity.issues.map((iss, idx) => (
                  <div
                    key={`${iss.cardId}-${iss.code}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-1.5"
                  >
                    <span className="truncate font-bold text-foreground">
                      {`#${iss.cardId} ${iss.name}`}
                    </span>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-black uppercase ${
                        iss.severity === "error"
                          ? "bg-rose-500/20 text-rose-500"
                          : "bg-amber-500/20 text-amber-500"
                      }`}
                    >
                      {iss.code}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Admin Audit Log */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-foreground">{t("adminLiveOps.auditTitle")}</h2>
            <p className="text-xs text-muted-foreground">{t("adminLiveOps.auditDesc")}</p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold hover:bg-muted"
          >
            {t("adminOverview.refreshBtn")}
          </button>
        </div>
        {logs.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("adminLiveOps.auditEmpty")}</p>
        ) : (
          <div className="max-h-80 space-y-1.5 overflow-y-auto">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-black text-primary">
                    {entry.action}
                  </span>
                  <span className="ml-2 font-bold text-foreground">{entry.adminName}</span>
                  {entry.target && (
                    <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                      {entry.target}
                    </span>
                  )}
                  {entry.summary && (
                    <span className="ml-2 text-muted-foreground">{entry.summary}</span>
                  )}
                </div>
                <span className="shrink-0 text-[10px] text-muted-foreground">
                  {new Date(entry.createdAt).toLocaleString(locale)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
