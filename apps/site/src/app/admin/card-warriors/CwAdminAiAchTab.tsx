// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AI_CAMPAIGN_LEVELS, buildCampaignLevelDeck } from "@/lib/card-warriors/campaign";
import { computeCardWarriorsAchievements } from "@/lib/card-warriors/achievements";
import { CARD_BY_ID, cardThumbUrl } from "@/lib/card-warriors/catalog";
import type {
  AchievementOverride,
  AiLevelOverride,
  CwGameSettings,
  FlashEventConfig,
} from "@/lib/card-warriors/game-settings";
import { CwImageCropperModal } from "@/components/card-warriors/CwImageCropperModal";

interface CwAdminAiAchTabProps {
  settings: CwGameSettings;
  defaultSub?: "ai" | "achievements" | "events";
  onSettingsChange: (next: CwGameSettings) => void;
  onFeedback: (fb: { msg: string; isError?: boolean } | null) => void;
}

const DIFFICULTIES = [
  "tutorial",
  "easy",
  "normal",
  "hard",
  "hardcore",
  "majin_buu",
  "goku_eogt",
] as const;

const ACH_CATALOG = computeCardWarriorsAchievements({
  profile: null,
  inventory: [],
  decks: [],
  defeatedBosses: [],
});

export function CwAdminAiAchTab({
  settings,
  defaultSub = "ai",
  onSettingsChange,
  onFeedback,
}: CwAdminAiAchTabProps) {
  const t = useTranslations("cardWarriors");
  const [sub, setSub] = useState<"ai" | "achievements" | "events">(defaultSub);
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [selectedAchId, setSelectedAchId] = useState<string>(
    ACH_CATALOG[0]?.id ?? "tutorial_master",
  );
  const [aiDrafts, setAiDrafts] = useState<Record<string, AiLevelOverride>>(
    settings.aiOverrides ?? {},
  );
  const [achDrafts, setAchDrafts] = useState<Record<string, AchievementOverride>>(
    settings.achievementOverrides ?? {},
  );
  const [flashDraft, setFlashDraft] = useState<FlashEventConfig>(
    settings.flashEvent ?? {
      enabled: false,
      label: "",
      zeniMultiplier: 1,
      passXpMultiplier: 1,
      packDiscountPercent: 0,
      endsAt: null,
    },
  );
  const [webhookDraft, setWebhookDraft] = useState(settings.discordWebhookUrl ?? "");

  // Keep local drafts synchronized when another tab (or Overview quick controls) updates settings
  useEffect(() => {
    setSub(defaultSub);
  }, [defaultSub]);

  useEffect(() => {
    setAiDrafts(settings.aiOverrides ?? {});
    setAchDrafts(settings.achievementOverrides ?? {});
    setFlashDraft(
      settings.flashEvent ?? {
        enabled: false,
        label: "",
        zeniMultiplier: 1,
        passXpMultiplier: 1,
        packDiscountPercent: 0,
        endsAt: null,
      },
    );
    setWebhookDraft(settings.discordWebhookUrl ?? "");
  }, [settings]);
  const [deckTextMain, setDeckTextMain] = useState("");
  const [deckTextSp, setDeckTextSp] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cropReq, setCropReq] = useState<{
    kind: "ai" | "achievement";
    key: string;
    file: File;
    w: number;
    h: number;
  } | null>(null);

  const lvlObj =
    AI_CAMPAIGN_LEVELS.find((l) => l.level === selectedLevel) ?? AI_CAMPAIGN_LEVELS[0]!;
  const lvlKey = String(selectedLevel);
  const curAi = aiDrafts[lvlKey] ?? {};

  const achObj = ACH_CATALOG.find((a) => a.id === selectedAchId) ?? ACH_CATALOG[0]!;
  const curAch = achDrafts[achObj.id] ?? {};

  const selectLevel = (lvl: number) => {
    setSelectedLevel(lvl);
    const base = AI_CAMPAIGN_LEVELS.find((l) => l.level === lvl) ?? AI_CAMPAIGN_LEVELS[0]!;
    const ov = aiDrafts[String(lvl)];
    const built = buildCampaignLevelDeck(base);
    setDeckTextMain((ov?.mainCards ?? built.mainCards).join(", "));
    setDeckTextSp((ov?.spCards ?? built.spCards).join(", "));
  };

  const patchAi = (patch: Partial<AiLevelOverride>) => {
    setAiDrafts((prev) => ({
      ...prev,
      [lvlKey]: { ...prev[lvlKey], ...patch },
    }));
  };

  const patchAch = (patch: Partial<AchievementOverride>) => {
    setAchDrafts((prev) => ({
      ...prev,
      [achObj.id]: { ...prev[achObj.id], ...patch },
    }));
  };

  const handleSaveAll = async (
    overrideAi?: Record<string, AiLevelOverride>,
    overrideAch?: Record<string, AchievementOverride>,
  ) => {
    setSaving(true);
    onFeedback(null);
    try {
      const res = await fetch("/api/admin/card-warriors/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          settings: {
            ...settings,
            aiOverrides: overrideAi ?? aiDrafts,
            achievementOverrides: overrideAch ?? achDrafts,
            flashEvent: flashDraft,
            discordWebhookUrl: webhookDraft.trim(),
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
            ? `${t("adminAiAch.errSave")} (${data.detail})`
            : t("adminAiAch.errSave"),
          isError: true,
        });
        return;
      }
      setAiDrafts(data.settings.aiOverrides ?? {});
      setAchDrafts(data.settings.achievementOverrides ?? {});
      setFlashDraft(data.settings.flashEvent);
      setWebhookDraft(data.settings.discordWebhookUrl ?? "");
      onSettingsChange(data.settings);
      onFeedback({ msg: t("adminAiAch.savedToast") });
    } catch {
      onFeedback({ msg: t("adminAiAch.errSave"), isError: true });
    } finally {
      setSaving(false);
    }
  };

  const uploadCroppedMedia = async (kind: "ai" | "achievement", key: string, file: File) => {
    setUploading(true);
    onFeedback(null);
    try {
      const form = new FormData();
      form.append("kind", kind);
      form.append("key", key);
      form.append("file", file);
      const res = await fetch("/api/admin/card-warriors/media", { method: "POST", body: form });
      const data = (await res.json()) as {
        ok?: boolean;
        url?: string;
        error?: string;
        detail?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        onFeedback({
          msg: `${t("adminAiAch.errUpload")} (${data.detail ?? data.error ?? res.status})`,
          isError: true,
        });
        return;
      }
      if (kind === "ai") {
        const nextAi = { ...aiDrafts, [key]: { ...aiDrafts[key], imageUrl: data.url } };
        setAiDrafts(nextAi);
        await handleSaveAll(nextAi, achDrafts);
      } else {
        const nextAch = { ...achDrafts, [key]: { ...achDrafts[key], iconUrl: data.url } };
        setAchDrafts(nextAch);
        await handleSaveAll(aiDrafts, nextAch);
      }
    } catch {
      onFeedback({ msg: t("adminAiAch.errUpload"), isError: true });
    } finally {
      setUploading(false);
      setCropReq(null);
    }
  };

  const parseCardIdList = (raw: string, max: number): number[] =>
    raw
      .split(/[\s,;]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0 && CARD_BY_ID.has(n))
      .slice(0, max);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap gap-2">
          {(["ai", "achievements", "events"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setSub(k)}
              className={`rounded-lg border px-3.5 py-2 text-xs font-black uppercase ${
                sub === k
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground"
              }`}
            >
              {t(`adminAiAch.subTabs.${k}`)}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={saving || uploading}
          onClick={() => void handleSaveAll()}
          className="rounded-xl bg-primary px-4 py-2 text-xs font-black uppercase text-primary-foreground shadow hover:opacity-90 disabled:opacity-50"
        >
          {saving ? t("loading") : t("adminAiAch.saveBtn")}
        </button>
      </div>

      {sub === "ai" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="max-h-[540px] space-y-1 overflow-y-auto rounded-2xl border border-border bg-card p-3">
            {AI_CAMPAIGN_LEVELS.map((l) => {
              const hasOv = Boolean(aiDrafts[String(l.level)]);
              return (
                <button
                  key={l.level}
                  type="button"
                  onClick={() => selectLevel(l.level)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs ${
                    selectedLevel === l.level
                      ? "border-primary bg-primary/15 font-black text-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className="truncate">{`#${l.level} · ${aiDrafts[String(l.level)]?.name ?? l.key}`}</span>
                  {hasOv && (
                    <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-black text-amber-500">
                      {t("adminAiAch.editedTag")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center gap-4">
              <img
                src={curAi.imageUrl ?? cardThumbUrl(lvlObj.bossCardId)}
                alt=""
                className="h-24 w-24 rounded-xl border-2 border-amber-400 object-cover shadow"
              />
              <div className="space-y-2">
                <div className="text-sm font-black text-foreground">
                  {t("adminAiAch.editingLevelTitle", { level: selectedLevel })}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-3 py-1.5 text-xs font-black text-primary-foreground">
                  <span>{uploading ? t("loading") : t("adminAiAch.uploadCropPhoto")}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) setCropReq({ kind: "ai", key: lvlKey, file: f, w: 256, h: 256 });
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-bold text-foreground">
                <span>{t("adminAiAch.fieldName")}</span>
                <input
                  type="text"
                  value={curAi.name ?? ""}
                  onChange={(e) => patchAi({ name: e.target.value })}
                  placeholder={lvlObj.key}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-foreground">
                <span>{t("adminAiAch.fieldDifficulty")}</span>
                <select
                  value={curAi.difficulty ?? lvlObj.aiDifficulty}
                  onChange={(e) =>
                    patchAi({ difficulty: e.target.value as AiLevelOverride["difficulty"] })
                  }
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-bold text-foreground">
                <span>{t("adminAiAch.fieldHp")}</span>
                <input
                  type="number"
                  min={1000}
                  max={150000}
                  step={500}
                  value={curAi.hp ?? lvlObj.startingHp}
                  onChange={(e) => patchAi({ hp: Number(e.target.value) })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-foreground">
                <span>{t("adminAiAch.fieldRewardZeni")}</span>
                <input
                  type="number"
                  min={0}
                  max={500000}
                  step={100}
                  value={curAi.rewardZeni ?? lvlObj.rewardZeni}
                  onChange={(e) => patchAi({ rewardZeni: Number(e.target.value) })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </label>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-background p-3.5">
              <label className="block space-y-1 text-xs font-bold text-foreground">
                <span>{t("adminAiAch.fieldMainDeck")}</span>
                <textarea
                  rows={2}
                  value={deckTextMain}
                  onChange={(e) => {
                    setDeckTextMain(e.target.value);
                    const ids = parseCardIdList(e.target.value, 25);
                    if (ids.length === 25) patchAi({ mainCards: ids });
                  }}
                  className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-[11px] text-foreground"
                />
              </label>
              <label className="block space-y-1 text-xs font-bold text-foreground">
                <span>{t("adminAiAch.fieldSpDeck")}</span>
                <input
                  type="text"
                  value={deckTextSp}
                  onChange={(e) => {
                    setDeckTextSp(e.target.value);
                    const ids = parseCardIdList(e.target.value, 5);
                    patchAi({ spCards: ids });
                  }}
                  className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-[11px] text-foreground"
                />
              </label>
              <p className="text-[10px] text-muted-foreground">{t("adminAiAch.deckIdsHint")}</p>
            </div>
          </section>
        </div>
      )}

      {sub === "achievements" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="max-h-[540px] space-y-1 overflow-y-auto rounded-2xl border border-border bg-card p-3">
            {ACH_CATALOG.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelectedAchId(a.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs ${
                  selectedAchId === a.id
                    ? "border-primary bg-primary/15 font-black text-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                <span className="truncate">{t(`achievements.items.${a.id}.title`)}</span>
                {achDrafts[a.id] && (
                  <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-black text-amber-500">
                    {t("adminAiAch.editedTag")}
                  </span>
                )}
              </button>
            ))}
          </div>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center gap-4">
              <img
                src={curAch.iconUrl ?? cardThumbUrl(achObj.iconCardId)}
                alt=""
                className="h-28 w-20 rounded-xl border-2 border-amber-400 object-cover shadow"
              />
              <div className="space-y-2">
                <div className="text-sm font-black text-foreground">
                  {t(`achievements.items.${achObj.id}.title`)}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-3 py-1.5 text-xs font-black text-primary-foreground">
                  <span>{uploading ? t("loading") : t("adminAiAch.uploadCropIcon")}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) {
                        setCropReq({
                          kind: "achievement",
                          key: achObj.id,
                          file: f,
                          w: 200,
                          h: 280,
                        });
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <label className="block space-y-1 text-xs font-bold text-foreground">
              <span>{t("adminAiAch.fieldTitleOverride")}</span>
              <input
                type="text"
                value={curAch.title ?? ""}
                onChange={(e) => patchAch({ title: e.target.value })}
                placeholder={t(`achievements.items.${achObj.id}.title`)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
            </label>
            <label className="block space-y-1 text-xs font-bold text-foreground">
              <span>{t("adminAiAch.fieldDescOverride")}</span>
              <textarea
                rows={3}
                value={curAch.desc ?? ""}
                onChange={(e) => patchAch({ desc: e.target.value })}
                placeholder={t(`achievements.items.${achObj.id}.desc`)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
            </label>
          </section>
        </div>
      )}

      {sub === "events" && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-lg font-black text-foreground">{t("adminAiAch.flashTitle")}</h2>
          <label className="flex items-center gap-2 text-xs font-bold text-foreground">
            <input
              type="checkbox"
              checked={flashDraft.enabled}
              onChange={(e) => setFlashDraft((p) => ({ ...p, enabled: e.target.checked }))}
            />
            <span>{t("adminAiAch.flashEnabledLabel")}</span>
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-bold text-foreground">
              <span>{t("adminAiAch.flashLabelField")}</span>
              <input
                type="text"
                value={flashDraft.label ?? ""}
                onChange={(e) => setFlashDraft((p) => ({ ...p, label: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
            </label>
            <label className="space-y-1 text-xs font-bold text-foreground">
              <span>{t("adminAiAch.flashEndsAtField")}</span>
              <input
                type="datetime-local"
                value={flashDraft.endsAt ? flashDraft.endsAt.slice(0, 16) : ""}
                onChange={(e) => setFlashDraft((p) => ({ ...p, endsAt: e.target.value || null }))}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
            </label>
            <label className="space-y-1 text-xs font-bold text-foreground">
              <span>{t("adminAiAch.flashZeniMult")}</span>
              <input
                type="number"
                min={0.5}
                max={5}
                step={0.1}
                value={flashDraft.zeniMultiplier}
                onChange={(e) =>
                  setFlashDraft((p) => ({ ...p, zeniMultiplier: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
            </label>
            <label className="space-y-1 text-xs font-bold text-foreground">
              <span>{t("adminAiAch.flashPassMult")}</span>
              <input
                type="number"
                min={0.5}
                max={5}
                step={0.1}
                value={flashDraft.passXpMultiplier}
                onChange={(e) =>
                  setFlashDraft((p) => ({ ...p, passXpMultiplier: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
            </label>
            <label className="space-y-1 text-xs font-bold text-foreground">
              <span>{t("adminAiAch.flashPackDiscount")}</span>
              <input
                type="number"
                min={0}
                max={50}
                step={5}
                value={flashDraft.packDiscountPercent}
                onChange={(e) =>
                  setFlashDraft((p) => ({ ...p, packDiscountPercent: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
            </label>
            <label className="space-y-1 text-xs font-bold text-foreground">
              <span>{t("adminAiAch.webhookLabel")}</span>
              <input
                type="text"
                inputMode="url"
                value={webhookDraft}
                onChange={(e) => setWebhookDraft(e.target.value)}
                placeholder={t("adminAiAch.webhookPlaceholder")}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
            </label>
          </div>
          {/* Live Discord Embed Preview + Test Button */}
          <div className="space-y-2 rounded-xl border border-indigo-500/35 bg-slate-950 p-4 text-xs text-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-300">
                {t("adminAiAch.webhookPreviewTitle")}
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setSaving(true);
                  void fetch("/api/admin/card-warriors/ops", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                      action: "test_webhook",
                      webhookUrl: webhookDraft.trim(),
                    }),
                  })
                    .then((r) => r.json())
                    .then((d: { ok?: boolean }) => {
                      onFeedback(
                        d.ok
                          ? { msg: t("adminAiAch.webhookTestOk") }
                          : { msg: t("adminAiAch.webhookTestErr"), isError: true },
                      );
                    })
                    .finally(() => setSaving(false));
                }}
                className="rounded-lg bg-indigo-500/25 px-3 py-1 text-[11px] font-bold text-indigo-200 hover:bg-indigo-500/40"
              >
                {t("adminAiAch.webhookTestBtn")}
              </button>
            </div>
            <div className="border-l-4 border-amber-400 pl-3">
              <div className="font-black text-amber-300">
                {flashDraft.label || t("adminAiAch.flashTitle")}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">
                {t("adminOverview.flashActiveDetail", {
                  label: flashDraft.label || t("adminOverview.flashDefaultLabel"),
                  zeni: flashDraft.zeniMultiplier,
                  xp: flashDraft.passXpMultiplier,
                  discount: flashDraft.packDiscountPercent,
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      <CwImageCropperModal
        open={Boolean(cropReq)}
        file={cropReq?.file ?? null}
        outputWidth={cropReq?.w ?? 256}
        outputHeight={cropReq?.h ?? 256}
        onCancel={() => setCropReq(null)}
        onConfirm={(croppedFile) => {
          if (cropReq) void uploadCroppedMedia(cropReq.kind, cropReq.key, croppedFile);
        }}
      />
    </div>
  );
}
