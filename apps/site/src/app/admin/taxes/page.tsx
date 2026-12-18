/* oxlint-disable jsx-a11y/control-has-associated-label, jsx-a11y/prefer-tag-over-role -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

/**
 * /admin/taxes — URSAF (Union de Recouvrement des Saiyens et Autres Fraudeurs)
 * et inflation du serveur.
 *
 * Ordre de lecture voulu : d'abord SIMULER (ce que l'URSAF imposerait
 * aujourd'hui, sans rien écrire), ensuite seulement lancer un cycle. Le mode
 * réel (`economy.ursaf.mode` : off / notice / collect) se règle dans les
 * paramètres ; cette page n'active rien toute seule.
 */
import { LoadingText } from "@/components/LoadingText";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { api } from "@/lib/admin-api";
import { formatZeni } from "@aphrody/shenron-config/zeni";

type Notice = {
  id: number;
  reference: string;
  userId: string;
  flagIds: number[];
  taxable: number;
  rate: number;
  amount: number;
  collected: number;
  severity: string;
  status: "pending" | "notified" | "collected" | "cancelled";
  createdAt: number;
  note: string | null;
};

type Assessment = {
  userId: string;
  taxable: number;
  rate: number;
  amount: number;
  severity: string;
  flagIds: number[];
};

type Inflation = {
  enabled: boolean;
  index: number;
  referenceSupply: number;
  supply: number;
  change7d: number;
  ceiling: number;
  history: Array<{ day: string; supply: number; index: number }>;
};

type FrozenAccount = {
  id: string;
  xp: number;
  zeni: number;
  messageCount: number;
  totalVoiceMs: number;
  race: string | null;
  lastLevelReached: number;
};

const STATUSES: readonly Notice["status"][] = ["pending", "notified", "collected", "cancelled"];

export default function AdminUrsafPage() {
  const t = useTranslations("admin.taxes");
  const tc = useTranslations("common");
  const format = useFormatter();
  const locale = useLocale();
  const qc = useQueryClient();
  const [status, setStatus] = useState<string>("all");
  const [simulation, setSimulation] = useState<{ mode: string; assessments: Assessment[] } | null>(
    null,
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const notices = useQuery({
    queryKey: ["ursaf-notices", status],
    queryFn: () => api.get<{ notices: Notice[] }>(`/ursaf/notices?status=${status}&limit=200`),
  });
  const inflation = useQuery({
    queryKey: ["economy-inflation"],
    queryFn: () => api.get<Inflation>("/public/economy/inflation"),
  });
  const frozen = useQuery({
    queryKey: ["anticheat-frozen"],
    queryFn: async () => {
      const res = await fetch("/api/admin/anticheat/frozen?limit=200", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as { ok: boolean; count: number; frozen: FrozenAccount[] };
    },
  });

  async function run<T>(label: string, fn: () => Promise<T>, done: (r: T) => string) {
    setBusy(label);
    setMessage(null);
    try {
      const r = await fn();
      setMessage(done(r));
      await qc.invalidateQueries({ queryKey: ["ursaf-notices"] });
      await qc.invalidateQueries({ queryKey: ["economy-inflation"] });
      await qc.invalidateQueries({ queryKey: ["anticheat-frozen"] });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : t("failed"));
    } finally {
      setBusy(null);
    }
  }

  const totalSimule = simulation?.assessments.reduce((s, a) => s + a.amount, 0) ?? 0;
  const inf = inflation.data;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-saiyan text-3xl text-dbz-orange">{t("title")}</h1>
        <p className="mt-1 max-w-3xl text-sm text-white/55">
          {t.rich("intro", {
            code: (chunks) => <code>{chunks}</code>,
            settings: (chunks) => (
              <Link href="/admin/settings" className="text-dbz-orange hover:underline">
                {chunks}
              </Link>
            ),
          })}
        </p>
      </header>

      {message && (
        <p
          role="status"
          className="rounded-xl border border-white/10 bg-white/[.03] p-3 text-sm text-white/80"
        >
          {message}
        </p>
      )}

      {/* ── Inflation ─────────────────────────────────────────────── */}
      <section className="rounded-xl border border-white/10 bg-dbz-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-saiyan text-xl text-white">{t("priceIndex")}</h2>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() =>
              void run(
                "snapshot",
                () => api.post<{ index: number; supply: number }>("/economy/inflation/snapshot"),
                (r) =>
                  t("snapshotDone", {
                    supply: formatZeni(r.supply, locale),
                    index: format.number(r.index, "decimal"),
                  }),
              )
            }
            className="rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/70 hover:border-dbz-yellow hover:text-dbz-yellow disabled:opacity-50"
          >
            {t("snapshot")}
          </button>
        </div>
        {inf ? (
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              [t("statStatus"), inf.enabled ? t("statActive") : t("statInactive")],
              [t("statIndex"), `×${format.number(inf.index, "decimal")}`],
              [
                t("stat7d"),
                format.number(inf.change7d / 100, {
                  style: "percent",
                  maximumFractionDigits: 2,
                  signDisplay: "exceptZero",
                }),
              ],
              [t("statSupply"), formatZeni(inf.supply, locale)],
              [t("statCeiling"), `×${format.number(inf.ceiling, "decimal")}`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-white/10 bg-black/25 p-3">
                <dt className="text-[10px] uppercase tracking-wider text-white/45">{k}</dt>
                <dd className="mt-1 font-semibold text-white">{v}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-3 text-sm text-white/45">
            {inflation.isLoading ? <LoadingText /> : t("unavailable")}
          </p>
        )}
        {inf && inf.history.length > 1 && (
          <ol className="mt-4 flex h-16 items-end gap-1" aria-label={t("indexHistory")}>
            {inf.history.map((p) => {
              const h = Math.max(6, ((p.index - 1) / Math.max(0.01, inf.ceiling - 1)) * 100);
              return (
                <li
                  key={p.day}
                  title={`${p.day} · ×${format.number(p.index, "decimal")} · ${formatZeni(p.supply, locale)}`}
                  className="flex-1 rounded-t bg-dbz-orange/60"
                  style={{ height: `${Math.min(100, h)}%` }}
                />
              );
            })}
          </ol>
        )}
      </section>

      {/* ── Rattrapage des signalements ───────────────────────────── */}
      <section className="rounded-xl border border-white/10 bg-dbz-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-saiyan text-xl text-white">{t("backfillTitle")}</h2>
            <p className="mt-1 max-w-2xl text-xs text-white/50">{t("backfillIntro")}</p>
          </div>
          <div className="flex gap-2">
            {[true, false].map((dryRun) => (
              <button
                key={String(dryRun)}
                type="button"
                disabled={busy !== null}
                onClick={() => {
                  if (!dryRun && !window.confirm(t("backfillConfirm"))) return;
                  void run(
                    dryRun ? "backfill-dry" : "backfill",
                    () =>
                      api.post<{
                        flags: number;
                        scannedGains: number;
                        users: Array<{ userId: string; flags: number }>;
                      }>("/anticheat/backfill", { days: 7, dryRun }),
                    (r) =>
                      t(dryRun ? "backfillDryDone" : "backfillDone", {
                        flags: r.flags,
                        users: r.users.length,
                        scanned: r.scannedGains,
                      }),
                  );
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                  dryRun
                    ? "border-dbz-yellow/60 text-dbz-yellow hover:bg-dbz-yellow/10"
                    : "border-red-400/60 text-red-300 hover:bg-red-500/10"
                }`}
              >
                {dryRun ? t("backfillDry") : t("backfillWrite")}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── Simulation ────────────────────────────────────────────── */}
      <section className="rounded-xl border border-white/10 bg-dbz-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-saiyan text-xl text-white">{t("simulationTitle")}</h2>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() =>
                void run(
                  "assess",
                  () =>
                    api.post<{ mode: string; assessments: Assessment[] }>("/ursaf/assess", {
                      dryRun: true,
                    }),
                  (r) => {
                    setSimulation(r);
                    return t("assessDone", { count: r.assessments.length, mode: r.mode });
                  },
                )
              }
              className="rounded-xl border border-dbz-yellow/60 px-3 py-1.5 text-xs font-semibold text-dbz-yellow hover:bg-dbz-yellow/10 disabled:opacity-50"
            >
              {t("simulate")}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => {
                if (!window.confirm(t("runConfirm"))) return;
                void run(
                  "run",
                  () =>
                    api.post<{ mode: string; created: number; collected: number }>("/ursaf/run"),
                  (r) =>
                    r.mode === "off"
                      ? t("runOff")
                      : t("runDone", { mode: r.mode, created: r.created, collected: r.collected }),
                );
              }}
              className="rounded-xl border border-red-400/60 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10 disabled:opacity-50"
            >
              {t("runCycle")}
            </button>
          </div>
        </div>
        {simulation && (
          <>
            <p className="mt-3 text-sm text-white/60">
              {t("simulationSummary", {
                count: simulation.assessments.length,
                total: formatZeni(totalSimule, locale),
              })}
            </p>
            {simulation.assessments.length > 0 && (
              <div className="mt-3 overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full min-w-[36rem] text-sm">
                  <thead className="bg-white/[.03] text-left text-xs uppercase tracking-wider text-white/45">
                    <tr>
                      <th className="p-2">{t("colMember")}</th>
                      <th className="p-2 text-right">{t("colBase")}</th>
                      <th className="p-2 text-right">{t("colRate")}</th>
                      <th className="p-2 text-right">{t("colNotice")}</th>
                      <th className="p-2">{t("colSeverity")}</th>
                      <th className="p-2">{t("colFlags")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {simulation.assessments.map((a) => (
                      <tr key={a.userId}>
                        <td className="p-2">
                          <Link
                            href={`/admin/contests?member=${a.userId}`}
                            className="font-mono text-xs text-dbz-orange hover:underline"
                          >
                            {a.userId}
                          </Link>
                        </td>
                        <td className="p-2 text-right font-mono">
                          {formatZeni(a.taxable, locale)}
                        </td>
                        <td className="p-2 text-right">{Math.round(a.rate * 100)} %</td>
                        <td className="p-2 text-right font-mono font-semibold text-dbz-yellow">
                          {formatZeni(a.amount, locale)}
                        </td>
                        <td className="p-2 text-xs">{a.severity}</td>
                        <td className="p-2 text-xs text-white/50">
                          {a.flagIds.map((i) => `#${i}`).join(", ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {/* ── Comptes gelés (Anti-Cheat) ────────────────────────────── */}
      <section className="rounded-xl border border-white/10 bg-dbz-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-saiyan text-xl text-white">{t("frozenTitle")}</h2>
            <p className="mt-1 max-w-2xl text-xs text-white/50">{t("frozenIntro")}</p>
          </div>
          {(frozen.data?.frozen.length ?? 0) > 0 && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => {
                void run(
                  "unfreeze-safe",
                  async () => {
                    const res = await fetch("/api/admin/anticheat/frozen", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "unfreeze_safe", resolveFlags: true }),
                    });
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    return (await res.json()) as { updated: number };
                  },
                  (r) => t("frozenUnfreezeDone", { count: r.updated }),
                );
              }}
              className="rounded-xl border border-emerald-400/60 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-50"
            >
              {t("frozenUnfreezeSafe")}
            </button>
          )}
        </div>
        {frozen.isLoading ? (
          <p className="mt-3 text-sm text-white/45">
            <LoadingText />
          </p>
        ) : (frozen.data?.frozen.length ?? 0) === 0 ? (
          <p className="mt-3 text-sm text-white/45">{t("frozenEmpty")}</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="bg-white/[.03] text-left text-xs uppercase tracking-wider text-white/45">
                <tr>
                  <th className="p-2">{t("colMember")}</th>
                  <th className="p-2 text-right">{t("frozenColXp")}</th>
                  <th className="p-2 text-right">{t("frozenColZeni")}</th>
                  <th className="p-2 text-right">{t("frozenColMessages")}</th>
                  <th className="p-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {frozen.data!.frozen.map((u) => (
                  <tr key={u.id}>
                    <td className="p-2 font-mono text-xs">{u.id}</td>
                    <td className="p-2 text-right font-mono">{format.number(u.xp)}</td>
                    <td className="p-2 text-right font-mono">{formatZeni(u.zeni, locale)}</td>
                    <td className="p-2 text-right font-mono">{format.number(u.messageCount)}</td>
                    <td className="p-2 text-right">
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => {
                          void run(
                            `unfreeze-${u.id}`,
                            async () => {
                              const res = await fetch("/api/admin/anticheat/frozen", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "unfreeze",
                                  userId: u.id,
                                  resolveFlags: true,
                                }),
                              });
                              if (!res.ok) throw new Error(`HTTP ${res.status}`);
                              return (await res.json()) as { updated: number };
                            },
                            (r) => t("frozenUnfreezeDone", { count: r.updated }),
                          );
                        }}
                        className="rounded-xl border border-emerald-400/50 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-50"
                      >
                        {t("frozenUnfreezeOne")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Avis émis ─────────────────────────────────────────────── */}
      <section className="rounded-xl border border-white/10 bg-dbz-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-saiyan text-xl text-white">{t("noticesTitle")}</h2>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-sm text-white"
            aria-label={t("filterStatus")}
          >
            <option value="all">{tc("filterAll")}</option>
            {STATUSES.map((k) => (
              <option key={k} value={k}>
                {t(`status.${k}`)}
              </option>
            ))}
          </select>
        </div>
        {notices.isLoading ? (
          <p className="mt-3 text-sm text-white/45">
            <LoadingText />
          </p>
        ) : (notices.data?.notices.length ?? 0) === 0 ? (
          <p className="mt-3 text-sm text-white/45">{t("noNotices")}</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[44rem] text-sm">
              <thead className="bg-white/[.03] text-left text-xs uppercase tracking-wider text-white/45">
                <tr>
                  <th className="p-2">{t("colReference")}</th>
                  <th className="p-2">{t("colMember")}</th>
                  <th className="p-2 text-right">{t("colNotice")}</th>
                  <th className="p-2 text-right">{t("colCollected")}</th>
                  <th className="p-2">{t("colStatus")}</th>
                  <th className="p-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {notices.data!.notices.map((n) => (
                  <tr key={n.id}>
                    <td className="p-2 font-mono text-xs">{n.reference}</td>
                    <td className="p-2 font-mono text-xs">{n.userId}</td>
                    <td className="p-2 text-right font-mono">{formatZeni(n.amount, locale)}</td>
                    <td className="p-2 text-right font-mono">{formatZeni(n.collected, locale)}</td>
                    <td className="p-2 text-xs">{t(`status.${n.status}`)}</td>
                    <td className="p-2 text-right">
                      {n.status !== "cancelled" && (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => {
                            const note = window.prompt(
                              n.status === "collected"
                                ? t("cancelRefundPrompt")
                                : t("cancelPrompt"),
                            );
                            if (note === null) return;
                            void run(
                              `cancel-${n.id}`,
                              () => api.post(`/ursaf/notices/${n.id}/cancel`, { note }),
                              () =>
                                t(
                                  n.status === "collected" ? "cancelledRefunded" : "cancelledDone",
                                  {
                                    reference: n.reference,
                                  },
                                ),
                            );
                          }}
                          className="rounded-xl border border-white/15 px-2 py-1 text-[11px] font-semibold text-white/60 hover:border-red-400 hover:text-red-300 disabled:opacity-50"
                        >
                          {tc("cancel")}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
