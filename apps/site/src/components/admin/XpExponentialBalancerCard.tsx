// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useState } from "react";
import type { XpRebalancePlan } from "@/lib/xp-rebalance";

function fmtMult(n: number | null): string {
  if (n === null) return "—";
  return `×${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(n)}`;
}

function fmtCompact(n: number): string {
  return new Intl.NumberFormat("fr-FR", {
    notation: Math.abs(n) >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(n);
}

export function XpExponentialBalancerCard({ onApplied }: { onApplied?: () => void }) {
  const [targetMessages, setTargetMessages] = useState(150);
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
    setApplying(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/xp-rebalance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetMessages }),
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
        text: `${data.appliedCount ?? 0} valeurs mises à jour dans bot.guild_settings (prises en compte par le bot sous 30 s). Ta courbe exponentielle reste intacte !`,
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
            Déblocage Niveau 18 → 50 (Courbe exponentielle intacte)
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-white">
            Rééquilibrage automatique des multiplicateurs de rôles
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Calcule automatiquement le multiplicateur exact de chaque rôle de transformation et
            ajuste le plafond <code>xp.multiplier.max</code> pour qu&apos;aucun palier ne bloque
            jamais.
          </p>
        </div>
        <button
          type="button"
          disabled={applying || loading || !plan || plan.roles.length === 0}
          onClick={() => void handleApply()}
          className="rounded-lg bg-dbz-orange px-4 py-2 text-xs font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
        >
          {applying ? "Application…" : "⚡ Appliquer ces valeurs en direct"}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-white/10 bg-black/40 p-3 text-xs">
        <label className="flex items-center gap-2 font-semibold text-zinc-200">
          Messages cibles par niveau :
          <input
            type="range"
            min={50}
            max={500}
            step={10}
            value={targetMessages}
            onChange={(e) => setTargetMessages(Number(e.target.value))}
            className="accent-amber-400"
          />
          <span className="w-12 font-mono font-bold text-amber-300">{targetMessages}</span>
        </label>
        {plan && (
          <div className="flex flex-wrap gap-3 text-zinc-300">
            <span>
              Base msg : <strong className="text-white">{Math.round(plan.avgMessageXp)} XP</strong>
            </span>
            <span>
              Plafond cumulé :{" "}
              <strong className="text-zinc-400">{fmtMult(plan.currentMaxMultiplier)}</strong> →{" "}
              <strong className="text-emerald-300">{fmtMult(plan.recommendedMaxMultiplier)}</strong>
            </span>
          </div>
        )}
      </div>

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

      {plan && plan.roles.length > 0 && (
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
    </section>
  );
}
