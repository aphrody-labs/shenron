// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import type { RewardsNotifSettings } from "@/app/api/admin/rewards-config/route";

export function RewardsNotificationsPanel() {
  const [cfg, setCfg] = useState<RewardsNotifSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/admin/rewards-config", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; settings?: RewardsNotifSettings };
      if (data.ok && data.settings) setCfg(data.settings);
    })();
  }, []);

  const handleSave = async () => {
    if (!cfg) return;
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/rewards-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cfg),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        settings?: RewardsNotifSettings;
      };
      if (!res.ok || !data.ok) {
        setStatus({ ok: false, text: "Impossible d'enregistrer les réglages." });
        return;
      }
      if (data.settings) setCfg(data.settings);
      setStatus({
        ok: true,
        text: "Réglages Notifications V2, Daily, Quêtes & Succès enregistrés en direct.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!cfg) return null;

  return (
    <section className="rounded-xl border border-amber-500/35 bg-zinc-950/90 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
            Notifications V2 · Quotidien &amp; Quêtes · Succès à Rareté
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-white">
            Pilotage des notifications, Capsules Corp, Senzu et récompenses de succès
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Modifie le rendu des annonces Discord (<code>Components V2</code>), le regroupement
            anti-spam, les Capsules interactives, les Haricots Senzu mensuels, le bonus des 3 quêtes
            et les récompenses Zénis par rareté de succès.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="rounded-lg bg-dbz-orange px-4 py-2 text-xs font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
        >
          {saving ? "Enregistrement…" : "💾 Enregistrer les réglages"}
        </button>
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

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 text-xs">
        {/* Notifications & Capsules */}
        <div className="rounded-lg border border-white/10 bg-black/40 p-3.5 space-y-3">
          <h3 className="font-bold text-amber-300">🔔 Notifications &amp; Capsules</h3>
          <label className="block space-y-1">
            <span className="text-zinc-300">Style de rendu Discord</span>
            <select
              value={cfg.notifStyle}
              onChange={(e) =>
                setCfg({ ...cfg, notifStyle: e.target.value === "embed" ? "embed" : "v2" })
              }
              className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-white"
            >
              <option value="v2">Components V2 (recommandé · boutons +Ki &amp; Profil)</option>
              <option value="embed">Embed classique</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.bundleSameMessage}
              onChange={(e) => setCfg({ ...cfg, bundleSameMessage: e.target.checked })}
              className="accent-amber-400"
            />
            <span>Regrouper les notifs d&apos;un même message (anti-spam)</span>
          </label>
          <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.capsulesEnabled}
              onChange={(e) => setCfg({ ...cfg, capsulesEnabled: e.target.checked })}
              className="accent-amber-400"
            />
            <span>Capsules Corp interactives (bouton à cliquer)</span>
          </label>
          <label className="block space-y-1">
            <span className="text-zinc-300">Bonus Zénis du bouton ⚡ Féliciter (+Ki)</span>
            <input
              type="number"
              min={0}
              max={5000}
              value={cfg.kiButtonZeni}
              onChange={(e) => setCfg({ ...cfg, kiButtonZeni: Number(e.target.value) || 0 })}
              className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-white"
            />
          </label>
        </div>

        {/* Daily & Quêtes */}
        <div className="rounded-lg border border-white/10 bg-black/40 p-3.5 space-y-3">
          <h3 className="font-bold text-amber-300">🎁 Daily (/daily) &amp; Quêtes (/quetes)</h3>
          <label className="block space-y-1">
            <span className="text-zinc-300">
              Haricots Senzu gratuits / mois (bouclier de série)
            </span>
            <input
              type="number"
              min={0}
              max={10}
              value={cfg.senzuMonthlyFree}
              onChange={(e) => setCfg({ ...cfg, senzuMonthlyFree: Number(e.target.value) || 0 })}
              className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-zinc-300">Bonus Zénis pour 3/3 quêtes journalières</span>
            <input
              type="number"
              min={0}
              max={100000}
              value={cfg.questsDailyBonusZeni}
              onChange={(e) =>
                setCfg({ ...cfg, questsDailyBonusZeni: Number(e.target.value) || 0 })
              }
              className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-white"
            />
          </label>
          <p className="text-[11px] text-zinc-400">
            Cycle 7 jours actif : J1 ×1 · J2 ×1,2 · J3 ×1,4 · J4 ×1,7 · J5 ×2 · J6 ×2,4 · J7 Capsule
            Dorée ×3,5 (+1 Senzu).
          </p>
        </div>

        {/* Récompenses Succès par rareté */}
        <div className="rounded-lg border border-white/10 bg-black/40 p-3.5 space-y-2">
          <h3 className="font-bold text-amber-300">🏆 Zénis par rareté de succès (/trophees)</h3>
          {(
            [
              ["achRewardCommon", "⚪ Commun"],
              ["achRewardRare", "🔵 Rare"],
              ["achRewardEpic", "🟣 Épique"],
              ["achRewardLegendary", "🟡 Légendaire"],
              ["achRewardDivine", "✨ Divin"],
            ] as const
          ).map(([field, label]) => (
            <label key={field} className="flex items-center justify-between gap-2">
              <span className="text-zinc-300">{label}</span>
              <input
                type="number"
                min={0}
                max={1000000}
                value={cfg[field]}
                onChange={(e) => setCfg({ ...cfg, [field]: Number(e.target.value) || 0 })}
                className="w-28 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-right font-mono text-white"
              />
            </label>
          ))}
        </div>

        {/* Fusion & Synergie */}
        <div className="rounded-lg border border-white/10 bg-black/40 p-3.5 space-y-2.5">
          <h3 className="font-bold text-amber-300">🤝 Fusion &amp; Synergie</h3>
          <label className="block space-y-1">
            <span className="text-zinc-300">Bonus XP vocal en duo (×)</span>
            <input
              type="number"
              step={0.05}
              min={1}
              max={5}
              value={cfg.fusionDuoVoiceMultiplier}
              onChange={(e) =>
                setCfg({ ...cfg, fusionDuoVoiceMultiplier: Number(e.target.value) || 1 })
              }
              className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-zinc-300">Bonus Combo /daily en duo (%)</span>
            <input
              type="number"
              min={0}
              max={300}
              value={cfg.fusionDailyComboBonusPct}
              onChange={(e) =>
                setCfg({ ...cfg, fusionDailyComboBonusPct: Number(e.target.value) || 0 })
              }
              className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-zinc-300">Zénis quête coop hebdo (chacun)</span>
            <input
              type="number"
              min={0}
              max={500000}
              value={cfg.fusionCoopBonusZeni}
              onChange={(e) => setCfg({ ...cfg, fusionCoopBonusZeni: Number(e.target.value) || 0 })}
              className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-white"
            />
          </label>
          <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.fusionSenzuShareEnabled}
              onChange={(e) => setCfg({ ...cfg, fusionSenzuShareEnabled: e.target.checked })}
              className="accent-amber-400"
            />
            <span>Autoriser le prêt de Haricots Senzu</span>
          </label>
        </div>
      </div>
    </section>
  );
}
