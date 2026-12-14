// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useState } from "react";
import type { SimPacingStatus, XpRebalancePlan } from "@/lib/xp-rebalance";

function fmtMult(n: number | null): string {
  if (n === null) return "—";
  if (Math.abs(n) >= 1e12) return `×${n.toExponential(1).replace("+", "")}`;
  return `×${new Intl.NumberFormat("fr-FR", {
    notation: Math.abs(n) >= 1_000_000 ? "compact" : "standard",
    maximumFractionDigits: 2,
  }).format(n)}`;
}

function fmtCompact(n: number): string {
  if (Math.abs(n) >= 1e12) return n.toExponential(1).replace("+", "");
  return new Intl.NumberFormat("fr-FR", {
    notation: Math.abs(n) >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(n);
}

function fmtDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h < 48) return m > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
  const d = (h / 24).toFixed(1);
  return `${d} j`;
}

const STATUS_BADGE: Record<SimPacingStatus, { label: string; cls: string }> = {
  fast: { label: "Rapide", cls: "bg-sky-500/20 text-sky-300 border-sky-500/40" },
  balanced: { label: "Équilibré", cls: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" },
  hard: { label: "Difficile", cls: "bg-amber-500/20 text-amber-300 border-amber-500/40" },
  wall: { label: "Mur", cls: "bg-rose-500/20 text-rose-300 border-rose-500/40" },
};

export function XpExponentialBalancerCard({ onApplied }: { onApplied?: () => void }) {
  const [targetMessages, setTargetMessages] = useState(150);
  const [applyBase, setApplyBase] = useState(true);
  const [applyBonuses, setApplyBonuses] = useState(true);
  const [applyRoles, setApplyRoles] = useState(true);
  const [activeTab, setActiveTab] = useState<"sim" | "base" | "roles">("sim");
  const [plan, setPlan] = useState<XpRebalancePlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const loadPlan = useCallback(async (target: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/xp-rebalance?targetMessages=${target}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; plan?: XpRebalancePlan };
      if (data.ok && data.plan) setPlan(data.plan);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadPlan(targetMessages);
    }, 200);
    return () => clearTimeout(t);
  }, [targetMessages, loadPlan]);

  const handleApply = async () => {
    if (!applyBase && !applyBonuses && !applyRoles) return;
    setApplying(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/xp-rebalance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetMessages, applyBase, applyBonuses, applyRoles }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        appliedCount?: number;
        plan?: XpRebalancePlan;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setStatus({ ok: false, text: data.error || "Impossible d'appliquer le rééquilibrage." });
        return;
      }
      if (data.plan) setPlan(data.plan);
      setStatus({
        ok: true,
        text: `${data.appliedCount ?? 0} valeurs mises à jour dans bot.guild_settings (prises en compte par le bot sous 30 s). Tes paliers xp.thresholds restent 100 % intacts !`,
      });
      onApplied?.();
    } finally {
      setApplying(false);
    }
  };

  return (
    <section className="rounded-xl border border-amber-500/35 bg-zinc-950/90 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
            Équilibrage complet Niv. 1 → 50 (Paliers xp.thresholds 100 % intacts)
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-white">
            Simulateur &amp; Calibrage Exponentiel (Base, Bonus, Races &amp; Rôles)
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Ajuste les gains de base (message/vocal), les bonus de race/nuit/sleepcall/groupe/zenkai
            et les multiplicateurs de rôles de palier pour que chaque niveau demande un effort
            constant — ni trop facile aux niveaux 1–10, ni bloqué au niveau 18+.
          </p>
        </div>
        <button
          type="button"
          disabled={applying || loading || !plan || (!applyBase && !applyBonuses && !applyRoles)}
          onClick={() => void handleApply()}
          className="rounded-lg bg-dbz-orange px-4 py-2 text-xs font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
        >
          {applying ? "Application…" : "⚡ Appliquer les valeurs sélectionnées"}
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-white/10 bg-black/40 p-3 text-xs">
        <label className="flex items-center gap-2 font-semibold text-zinc-200">
          Effort cible par niveau :
          <input
            type="range"
            min={50}
            max={500}
            step={10}
            value={targetMessages}
            onChange={(e) => setTargetMessages(Number(e.target.value))}
            className="accent-amber-400"
          />
          <span className="w-24 font-mono font-bold text-amber-300">{targetMessages} msgs</span>
        </label>

        <div className="flex flex-wrap items-center gap-3 text-zinc-200">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={applyBase}
              onChange={(e) => setApplyBase(e.target.checked)}
              className="accent-amber-400"
            />
            <span>Gains de base</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={applyBonuses}
              onChange={(e) => setApplyBonuses(e.target.checked)}
              className="accent-amber-400"
            />
            <span>Bonus &amp; Races</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={applyRoles}
              onChange={(e) => setApplyRoles(e.target.checked)}
              className="accent-amber-400"
            />
            <span>Multiplicateurs rôles</span>
          </label>
        </div>
      </div>

      {/* Summary KPIs */}
      {plan && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
          <div className="rounded-lg border border-white/10 bg-zinc-900/70 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">
              Base Msg (Actuel → Rec.)
            </div>
            <div className="mt-0.5 font-mono font-bold text-white">
              <span className="text-zinc-400">
                {plan.currentBase.messageMin}–{plan.currentBase.messageMax}
              </span>{" "}
              →{" "}
              <span className="text-emerald-300">
                {plan.recommendedBase.messageMin}–{plan.recommendedBase.messageMax} XP
              </span>
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-zinc-900/70 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">
              Vocal / min (Actuel → Rec.)
            </div>
            <div className="mt-0.5 font-mono font-bold text-white">
              <span className="text-zinc-400">{fmtCompact(plan.currentBase.voicePerMinute)}</span> →{" "}
              <span className="text-emerald-300">
                {fmtCompact(plan.recommendedBase.voicePerMinute)} XP
              </span>
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-zinc-900/70 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">
              Médiane / niveau (Avant → Après)
            </div>
            <div className="mt-0.5 font-mono font-bold text-white">
              <span className="text-zinc-400">{fmtCompact(plan.summary.medianMessagesBefore)}</span>{" "}
              →{" "}
              <span className="text-emerald-300">
                {fmtCompact(plan.summary.medianMessagesAfter)} msgs
              </span>
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-zinc-900/70 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400">
              Niveaux équilibrés ({plan.primaryRace})
            </div>
            <div className="mt-0.5 font-mono font-bold text-emerald-300">
              {plan.summary.balancedCount} / {plan.simulation.length}
              {plan.summary.wallCount > 0 && (
                <span className="ml-1.5 text-rose-300">({plan.summary.wallCount} murs)</span>
              )}
            </div>
          </div>
        </div>
      )}

      {status && (
        <p
          role="status"
          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
            status.ok
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {status.text}
        </p>
      )}

      {/* Tabs */}
      {plan && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 border-b border-white/10 pb-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab("sim")}
              className={`rounded-md px-3 py-1.5 transition ${
                activeTab === "sim"
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Simulation Niv. 1 → {plan.simulation.length} ({plan.primaryRace})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("base")}
              className={`rounded-md px-3 py-1.5 transition ${
                activeTab === "base"
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Gains de base, Bonus &amp; Races
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("roles")}
              className={`rounded-md px-3 py-1.5 transition ${
                activeTab === "roles"
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Multiplicateurs de rôles ({plan.roles.length})
            </button>
          </div>

          {activeTab === "sim" && (
            <div className="max-h-80 overflow-y-auto rounded-lg border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-zinc-900 text-[10px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-2.5 py-2">Niv.</th>
                    <th className="px-2.5 py-2">Rôle actif</th>
                    <th className="px-2.5 py-2 text-right">XP requis</th>
                    <th className="px-2.5 py-2 text-right">Mult. Après</th>
                    <th className="px-2.5 py-2 text-right">Msgs Avant → Après</th>
                    <th className="px-2.5 py-2 text-right">Vocal Après</th>
                    <th className="px-2.5 py-2 text-center">Rythme</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {plan.simulation.map((row) => {
                    const badge = STATUS_BADGE[row.status];
                    return (
                      <tr key={row.level} className="hover:bg-white/5">
                        <td className="px-2.5 py-1.5 font-mono font-bold text-amber-300">
                          {row.level}
                        </td>
                        <td className="px-2.5 py-1.5 text-zinc-300">
                          {row.activeRoleName ? (
                            <span>
                              {row.activeRoleName}{" "}
                              <span className="text-zinc-500">(Niv. {row.activeRoleLevel})</span>
                            </span>
                          ) : (
                            <span className="text-zinc-500">Aucun rôle</span>
                          )}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono text-zinc-400">
                          +{fmtCompact(row.deltaXp)}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono text-zinc-200">
                          {fmtMult(row.afterMultiplier)}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono">
                          <span className="text-zinc-500">{fmtCompact(row.beforeMessages)}</span> →{" "}
                          <strong className="text-white">{fmtCompact(row.afterMessages)}</strong>
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono text-zinc-300">
                          {fmtDuration(row.afterVocalMin)}
                        </td>
                        <td className="px-2.5 py-1.5 text-center">
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "base" && (
            <div className="grid gap-3 md:grid-cols-2 text-xs">
              <div className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-2">
                <h3 className="font-bold text-amber-300">Base &amp; Bonus globaux</h3>
                <table className="w-full text-left">
                  <tbody className="divide-y divide-white/5 font-mono">
                    <tr>
                      <td className="py-1 text-zinc-300 font-sans">Message (min–max)</td>
                      <td className="py-1 text-right text-zinc-400">
                        {plan.currentBase.messageMin}–{plan.currentBase.messageMax}
                      </td>
                      <td className="py-1 text-right font-bold text-emerald-300">
                        → {plan.recommendedBase.messageMin}–{plan.recommendedBase.messageMax} XP
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-zinc-300 font-sans">Vocal / minute</td>
                      <td className="py-1 text-right text-zinc-400">
                        {fmtCompact(plan.currentBase.voicePerMinute)}
                      </td>
                      <td className="py-1 text-right font-bold text-emerald-300">
                        → {fmtCompact(plan.recommendedBase.voicePerMinute)} XP
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-zinc-300 font-sans">Nuit (msg / vocal)</td>
                      <td className="py-1 text-right text-zinc-400">
                        {fmtMult(plan.currentBonuses.nightMessage)} /{" "}
                        {fmtMult(plan.currentBonuses.nightVoice)}
                      </td>
                      <td className="py-1 text-right font-bold text-emerald-300">
                        → {fmtMult(plan.recommendedBonuses.nightMessage)} /{" "}
                        {fmtMult(plan.recommendedBonuses.nightVoice)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-zinc-300 font-sans">Sleepcall</td>
                      <td className="py-1 text-right text-zinc-400">
                        {fmtMult(plan.currentBonuses.sleepcall)}
                      </td>
                      <td className="py-1 text-right font-bold text-emerald-300">
                        → {fmtMult(plan.recommendedBonuses.sleepcall)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-zinc-300 font-sans">
                        Groupe vocal (par membre / max)
                      </td>
                      <td className="py-1 text-right text-zinc-400">
                        +{plan.currentBonuses.groupBonus} / {fmtMult(plan.currentBonuses.groupMax)}
                      </td>
                      <td className="py-1 text-right font-bold text-emerald-300">
                        → +{plan.recommendedBonuses.groupBonus} /{" "}
                        {fmtMult(plan.recommendedBonuses.groupMax)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-zinc-300 font-sans">Zenkai / Booster</td>
                      <td className="py-1 text-right text-zinc-400">
                        {fmtMult(plan.currentBonuses.zenkai)} /{" "}
                        {fmtMult(plan.currentBonuses.booster)}
                      </td>
                      <td className="py-1 text-right font-bold text-emerald-300">
                        → {fmtMult(plan.recommendedBonuses.zenkai)} /{" "}
                        {fmtMult(plan.recommendedBonuses.booster)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-zinc-300 font-sans">Plafond cumulé (max)</td>
                      <td className="py-1 text-right text-zinc-400">
                        {fmtMult(plan.currentMaxMultiplier)}
                      </td>
                      <td className="py-1 text-right font-bold text-emerald-300">
                        → {fmtMult(plan.recommendedMaxMultiplier)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-2">
                <h3 className="font-bold text-amber-300">Bonus de Races (Message / Vocal)</h3>
                <table className="w-full text-left">
                  <tbody className="divide-y divide-white/5 font-mono">
                    {Object.entries(plan.recommendedBonuses.races).map(([race, rec]) => {
                      const cur = plan.currentBonuses.races[race] ?? { message: 1, voice: 1 };
                      return (
                        <tr key={race}>
                          <td className="py-1 capitalize text-zinc-200 font-sans font-semibold">
                            {race}
                          </td>
                          <td className="py-1 text-right text-zinc-400">
                            {fmtMult(cur.message)} / {fmtMult(cur.voice)}
                          </td>
                          <td className="py-1 text-right font-bold text-emerald-300">
                            → {fmtMult(rec.message)} / {fmtMult(rec.voice)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "roles" && (
            <div className="max-h-72 overflow-y-auto rounded-lg border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-zinc-900 text-[10px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-3 py-2">Palier</th>
                    <th className="px-3 py-2">Race / Rôle</th>
                    <th className="px-3 py-2 text-right">XP du palier</th>
                    <th className="px-3 py-2 text-right">Actuel</th>
                    <th className="px-3 py-2 text-right">Recommandé</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {plan.roles.map((r) => (
                    <tr key={r.roleId} className="hover:bg-white/5">
                      <td className="px-3 py-1.5 font-mono font-bold text-amber-300">
                        Niv. {r.level} → {r.nextTierLevel}
                      </td>
                      <td className="px-3 py-1.5 text-zinc-200">
                        <span className="capitalize text-zinc-400">{r.race}</span> ·{" "}
                        <span className="font-semibold text-white">{r.roleName ?? r.roleId}</span>
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono text-zinc-400">
                        +{fmtCompact(r.xpSpan)}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono text-zinc-400">
                        {fmtMult(r.currentMultiplier)}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono font-bold text-emerald-300">
                        {fmtMult(r.recommendedMultiplier)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
