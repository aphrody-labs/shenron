// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  DEFAULT_CARD_OVERLAY_LAYOUT,
  setGlobalCardOverlayLayout,
  type CardOverlayLayout,
  type CardTypeOverlayConfig,
} from "@/lib/card-warriors/card-layout";
import { CARD_BY_ID } from "@/lib/card-warriors/catalog";
import type { CwGameSettings } from "@/lib/card-warriors/game-settings";
import type { FieldUnit } from "@/lib/card-warriors/types";
import { CwCardVisual } from "@/components/card-warriors/CwCardVisual";

interface CwAdminLayoutTabProps {
  settings: CwGameSettings;
  onSettingsChange: (next: CwGameSettings) => void;
  onFeedback: (fb: { msg: string; isError?: boolean } | null) => void;
}

type LayoutTarget = "default" | "Character" | "Special" | "Event";

const SAMPLE_BY_TARGET: Record<LayoutTarget, number> = {
  default: 1003,
  Character: 1003,
  Special: 1127,
  Event: 1221,
};

export function CwAdminLayoutTab({
  settings,
  onSettingsChange,
  onFeedback,
}: CwAdminLayoutTabProps) {
  const t = useTranslations("cardWarriors");
  const [draft, setDraft] = useState<CardOverlayLayout>(
    settings.cardLayout ?? DEFAULT_CARD_OVERLAY_LAYOUT,
  );

  useEffect(() => {
    setDraft(settings.cardLayout ?? DEFAULT_CARD_OVERLAY_LAYOUT);
  }, [settings.cardLayout]);
  const [target, setTarget] = useState<LayoutTarget>("default");
  const [previewBuffed, setPreviewBuffed] = useState(true);
  const [previewCustom, setPreviewCustom] = useState(false);
  const [saving, setSaving] = useState(false);

  const currentCfg: CardTypeOverlayConfig =
    target === "default" ? draft.default : (draft.byType?.[target] ?? draft.default);

  const hasCustomOverride = target !== "default" && Boolean(draft.byType?.[target]);

  const updateCurrentCfg = (patch: Partial<CardTypeOverlayConfig>) => {
    setDraft((prev) => {
      if (target === "default") {
        return {
          ...prev,
          default: {
            stats: patch.stats ?? prev.default.stats,
            energy: patch.energy ?? prev.default.energy,
          },
        };
      }
      const existing = prev.byType?.[target] ?? prev.default;
      return {
        ...prev,
        byType: {
          ...prev.byType,
          [target]: {
            stats: patch.stats ?? existing.stats,
            energy: patch.energy ?? existing.energy,
          },
        },
      };
    });
  };

  const sampleBase = CARD_BY_ID.get(SAMPLE_BY_TARGET[target]) ?? CARD_BY_ID.get(1003)!;
  const sampleCard = previewCustom
    ? { ...sampleBase, isCustom: true, isExclusive: true }
    : sampleBase;
  const sampleUnit: FieldUnit | undefined =
    previewBuffed && sampleBase.attack !== null && sampleBase.hp !== null
      ? {
          instanceId: "preview-u1",
          cardId: sampleBase.id,
          owner: 0,
          slotIndex: 0,
          attack: (sampleBase.attack ?? 0) + 3000,
          baseAttack: sampleBase.attack ?? 0,
          cost: sampleBase.cost,
          icon: sampleBase.icon,
          hp: Math.max(1000, (sampleBase.hp ?? 2000) - 1000),
          maxHp: sampleBase.hp ?? 2000,
          abilities: sampleBase.abilities,
          canAttack: true,
          attacksRemaining: 1,
          summonedTurn: 1,
          shieldActive: false,
          cannotAttackTurns: 0,
          cannotAttackLeaderTurns: 0,
        }
      : undefined;

  const handleResetTarget = () => {
    if (target === "default") {
      setDraft((prev) => ({ ...prev, default: DEFAULT_CARD_OVERLAY_LAYOUT.default }));
      return;
    }
    setDraft((prev) => {
      const nextBy = { ...prev.byType };
      delete nextBy[target];
      return { ...prev, byType: nextBy };
    });
  };

  const handleSaveGlobal = async () => {
    setSaving(true);
    onFeedback(null);
    try {
      const res = await fetch("/api/admin/card-warriors/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          settings: {
            ...settings,
            cardLayout: draft,
          },
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        settings?: CwGameSettings;
        detail?: string;
      };
      if (!res.ok || !data.ok || !data.settings) {
        onFeedback({
          msg: data.detail
            ? `${t("adminLayout.errSave")} (${data.detail})`
            : t("adminLayout.errSave"),
          isError: true,
        });
        return;
      }
      setGlobalCardOverlayLayout(data.settings.cardLayout);
      setDraft(data.settings.cardLayout);
      onSettingsChange(data.settings);
      onFeedback({ msg: t("adminLayout.savedToast") });
    } catch {
      onFeedback({ msg: t("adminLayout.errSave"), isError: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-foreground">{t("adminLayout.title")}</h2>
            <p className="text-xs text-muted-foreground">{t("adminLayout.subtitle")}</p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveGlobal()}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-black uppercase text-primary-foreground shadow hover:opacity-90 disabled:opacity-50"
          >
            {saving ? t("loading") : t("adminLayout.saveBtn")}
          </button>
        </div>

        {/* Scope Selector: Global default or override per card type */}
        <div className="flex flex-wrap gap-2">
          {(["default", "Character", "Special", "Event"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTarget(k)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-black ${
                target === k
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:bg-muted"
              }`}
            >
              {t(`adminLayout.scope.${k}`)}
            </button>
          ))}
        </div>

        {target !== "default" && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs">
            <span className="font-semibold text-foreground">
              {hasCustomOverride
                ? t("adminLayout.usingOverride")
                : t("adminLayout.usingGlobalDefault")}
            </span>
            {hasCustomOverride && (
              <button
                type="button"
                onClick={handleResetTarget}
                className="text-xs font-bold text-destructive underline"
              >
                {t("adminLayout.clearOverrideBtn")}
              </button>
            )}
          </div>
        )}

        {/* ATK / HP Stat Block Sliders */}
        <div className="space-y-3 rounded-xl border border-border bg-background p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-black text-foreground">{t("adminLayout.statsHeading")}</h3>
            <label className="flex items-center gap-2 text-xs font-bold text-foreground">
              <input
                type="checkbox"
                checked={currentCfg.stats.visible}
                onChange={(e) =>
                  updateCurrentCfg({ stats: { ...currentCfg.stats, visible: e.target.checked } })
                }
              />
              <span>{t("adminLayout.visibleLabel")}</span>
            </label>
          </div>
          {(
            [
              ["rightPct", 0, 80, 0.5, "%"],
              ["bottomPct", 0, 85, 0.5, "%"],
              ["scale", 0.5, 1.8, 0.05, "×"],
            ] as const
          ).map(([field, min, max, step, unit]) => (
            <label key={field} className="block space-y-1 text-xs font-bold text-foreground">
              <div className="flex items-center justify-between">
                <span>{t(`adminLayout.fields.${field}`)}</span>
                <span className="font-mono text-primary">
                  {`${currentCfg.stats[field]}${unit}`}
                </span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={currentCfg.stats[field]}
                onChange={(e) =>
                  updateCurrentCfg({
                    stats: { ...currentCfg.stats, [field]: Number(e.target.value) },
                  })
                }
                className="w-full accent-primary"
              />
            </label>
          ))}
        </div>

        {/* Energy Cost Orb Sliders */}
        <div className="space-y-3 rounded-xl border border-border bg-background p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-black text-foreground">{t("adminLayout.energyHeading")}</h3>
            <label className="flex items-center gap-2 text-xs font-bold text-foreground">
              <input
                type="checkbox"
                checked={currentCfg.energy.visible}
                onChange={(e) =>
                  updateCurrentCfg({ energy: { ...currentCfg.energy, visible: e.target.checked } })
                }
              />
              <span>{t("adminLayout.visibleLabel")}</span>
            </label>
          </div>
          {(
            [
              ["leftPct", 0, 80, 0.5, "%"],
              ["topPct", 0, 80, 0.5, "%"],
              ["scale", 0.5, 1.8, 0.05, "×"],
            ] as const
          ).map(([field, min, max, step, unit]) => (
            <label key={field} className="block space-y-1 text-xs font-bold text-foreground">
              <div className="flex items-center justify-between">
                <span>{t(`adminLayout.fields.${field}`)}</span>
                <span className="font-mono text-primary">
                  {`${currentCfg.energy[field]}${unit}`}
                </span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={currentCfg.energy[field]}
                onChange={(e) =>
                  updateCurrentCfg({
                    energy: { ...currentCfg.energy, [field]: Number(e.target.value) },
                  })
                }
                className="w-full accent-primary"
              />
            </label>
          ))}
        </div>

        <button
          type="button"
          onClick={handleResetTarget}
          className="rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-muted-foreground hover:bg-muted"
        >
          {t("adminLayout.resetDefaultsBtn")}
        </button>
      </section>

      {/* Live Preview Panel */}
      <aside className="flex flex-col items-center gap-4 rounded-2xl border border-amber-500/40 bg-slate-950/90 p-5 text-white">
        <div className="text-xs font-black uppercase tracking-wider text-amber-300">
          {t("adminLayout.previewTitle")}
        </div>
        <CwCardVisual
          card={sampleCard}
          unit={sampleUnit}
          size="lg"
          highRes
          layoutOverride={draft}
        />
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setPreviewBuffed((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              previewBuffed
                ? "border-lime-400 bg-lime-400/20 text-lime-200"
                : "border-white/20 text-slate-300"
            }`}
          >
            {t("adminLayout.toggleModifiedStats")}
          </button>
          <button
            type="button"
            onClick={() => setPreviewCustom((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 font-bold ${
              previewCustom
                ? "border-amber-400 bg-amber-400/20 text-amber-200"
                : "border-white/20 text-slate-300"
            }`}
          >
            {t("adminLayout.toggleEnergyOrb")}
          </button>
        </div>
        <p className="text-center text-[11px] text-slate-300">{t("adminLayout.previewHint")}</p>
      </aside>
    </div>
  );
}
