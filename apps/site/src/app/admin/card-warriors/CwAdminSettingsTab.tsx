// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { CwGameSettings, PackOverride } from "@/lib/card-warriors/game-settings";
import { applyGameSettingsRuntime } from "@/lib/card-warriors/game-settings-runtime";
import { PACK_DEFINITIONS } from "@/lib/card-warriors/packs";
import type { CardRarity, PackDropRates, PackId } from "@/lib/card-warriors/types";

interface CwAdminSettingsTabProps {
  settings: CwGameSettings;
  onSettingsChange: (next: CwGameSettings) => void;
  onFeedback: (fb: { msg: string; isError?: boolean } | null) => void;
}

const RARITIES: readonly CardRarity[] = [1, 2, 3, 4, 5];

export function CwAdminSettingsTab({
  settings,
  onSettingsChange,
  onFeedback,
}: CwAdminSettingsTabProps) {
  const t = useTranslations("cardWarriors");
  const [draft, setDraft] = useState<CwGameSettings>(settings);
  const [busy, setBusy] = useState(false);

  // Sync draft when settings change in another admin tab (e.g., Audio upload/volumes)
  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const updateBattle = <K extends keyof CwGameSettings["battle"]>(key: K, raw: string) => {
    setDraft((prev) => ({
      ...prev,
      battle: { ...prev.battle, [key]: Number(raw) || 0 },
    }));
  };

  const updateEconomy = <K extends keyof CwGameSettings["economy"]>(key: K, raw: string) => {
    setDraft((prev) => ({
      ...prev,
      economy: { ...prev.economy, [key]: Number(raw) || 0 },
    }));
  };

  const updateForge = (table: "recycleYield" | "craftCost", r: CardRarity, raw: string) => {
    setDraft((prev) => ({
      ...prev,
      economy: {
        ...prev.economy,
        [table]: { ...prev.economy[table], [r]: Math.max(0, Math.trunc(Number(raw) || 0)) },
      },
    }));
  };

  const updatePackPrice = (packId: PackId, raw: string) => {
    const val = raw.trim() ? Number(raw) : undefined;
    setDraft((prev) => {
      const nextPacks = { ...prev.packs };
      const cur: PackOverride = { ...nextPacks[packId] };
      if (val === undefined) delete cur.pricePercent;
      else cur.pricePercent = val;
      if (Object.keys(cur).length === 0) delete nextPacks[packId];
      else nextPacks[packId] = cur;
      return { ...prev, packs: nextPacks };
    });
  };

  const updatePackRate = (
    packId: PackId,
    field: keyof PackDropRates,
    raw: string,
    fallback: PackDropRates,
  ) => {
    setDraft((prev) => {
      const nextPacks = { ...prev.packs };
      const cur: PackOverride = { ...nextPacks[packId] };
      const base = cur.standardRates ?? fallback;
      cur.standardRates = { ...base, [field]: Math.max(0, Number(raw) || 0) };
      nextPacks[packId] = cur;
      return { ...prev, packs: nextPacks };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    onFeedback(null);
    try {
      const res = await fetch("/api/admin/card-warriors/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ settings: draft }),
      });
      const data = (await res.json()) as { ok: boolean; settings?: CwGameSettings; error?: string };
      if (!data.ok || !data.settings) {
        onFeedback({ msg: t("adminSettings.errSave"), isError: true });
        return;
      }
      applyGameSettingsRuntime(data.settings);
      setDraft(data.settings);
      onSettingsChange(data.settings);
      onFeedback({ msg: t("adminSettings.savedToast") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Battle & PvP Anti-AFK Rules */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="text-lg font-black text-foreground">{t("adminSettings.battleTitle")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {(
            [
              ["turnSeconds", 20, 180],
              ["afkStrikesToForfeit", 1, 5],
              ["disconnectSeconds", 15, 180],
              ["openingHandSize", 3, 6],
              ["maxHandSize", 5, 12],
              ["maxEnergy", 6, 15],
              ["maxBank", 5, 20],
            ] as const
          ).map(([key, min, max]) => (
            <label key={key} className="space-y-1 text-xs font-bold text-muted-foreground">
              {t(`adminSettings.battle.${key}`)}
              <input
                type="number"
                min={min}
                max={max}
                value={draft.battle[key]}
                onChange={(e) => updateBattle(key, e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-bold text-foreground"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Economy & Anti-Farm */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="text-lg font-black text-foreground">{t("adminSettings.economyTitle")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {(
            [
              ["pvpWinZeni", 0, 1000000],
              ["pvpRagequitCooldownMinutes", 0, 1440],
              ["starterPacks", 0, 10],
              ["soloRewardPercent", 0, 1000],
              ["soloDailyRewardedMatches", 1, 500],
              ["dailyMissionRewardPercent", 0, 1000],
              ["packPricePercent", 10, 1000],
            ] as const
          ).map(([key, min, max]) => (
            <label key={key} className="space-y-1 text-xs font-bold text-muted-foreground">
              {t(`adminSettings.economy.${key}`)}
              <input
                type="number"
                min={min}
                max={max}
                value={draft.economy[key]}
                onChange={(e) => updateEconomy(key, e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-bold text-foreground"
              />
            </label>
          ))}
        </div>

        {/* Forge Recycle / Craft Tables (Rarities 1..5) */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {(["recycleYield", "craftCost"] as const).map((table) => (
            <div key={table} className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
              <div className="text-xs font-black uppercase text-foreground">
                {t(`adminSettings.forge.${table}`)}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {RARITIES.map((r) => (
                  <label key={r} className="space-y-1 text-[10px] font-bold text-muted-foreground">
                    {t(`rarity.${r}`)}
                    <input
                      type="number"
                      min={table === "craftCost" ? 1 : 0}
                      value={draft.economy[table][r]}
                      onChange={(e) => updateForge(table, r, e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-2 py-1.5 text-xs font-bold text-foreground"
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Per-Booster Price % & Drop Rates */}
      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-black text-foreground">{t("adminSettings.packsTitle")}</h2>
          <p className="text-xs text-muted-foreground">{t("adminSettings.packsSubtitle")}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {PACK_DEFINITIONS.map((p) => {
            const ov = draft.packs[p.id];
            const rates = ov?.standardRates ?? p.standardRates;
            return (
              <div
                key={p.id}
                className="space-y-2 rounded-xl border border-border bg-background p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-foreground">
                    {`${p.code} — ${t(`packs.${p.id}.name`)}`}
                  </span>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
                    <span>{t("adminSettings.packPricePctLabel")}</span>
                    <input
                      type="number"
                      min={10}
                      max={1000}
                      value={ov?.pricePercent ?? 100}
                      onChange={(e) => updatePackPrice(p.id, e.target.value)}
                      className="w-20 rounded border border-border bg-card px-2 py-1 text-xs font-bold text-foreground"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(["normal", "rare", "superRare", "legendary"] as const).map((field) => (
                    <label
                      key={field}
                      className="space-y-0.5 text-[10px] font-bold text-muted-foreground"
                    >
                      {t(`adminSettings.rates.${field}`)}
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={rates[field]}
                        onChange={(e) =>
                          updatePackRate(p.id, field, e.target.value, p.standardRates)
                        }
                        className="w-full rounded border border-border bg-card px-2 py-1 text-xs font-bold text-foreground"
                      />
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-primary px-6 py-3 text-sm font-black uppercase text-primary-foreground shadow hover:opacity-90 disabled:opacity-50"
        >
          {t("adminSettings.btnSave")}
        </button>
      </div>
    </form>
  );
}
