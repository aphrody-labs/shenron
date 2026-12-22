// SPDX-License-Identifier: Apache-2.0
"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ImageField } from "@/components/admin/ImageField";
import {
  ALL_CARD_MODELS,
  CARD_MODEL_DEFINITIONS,
  type CardModelKind,
  detectCardModel,
  parseCardEditorialDescription,
  serializeCardEditorialDescription,
} from "@/lib/card-transcription";

export type EditableCardData = {
  id: string;
  slug: string;
  setId: string;
  seriesName: string;
  setName: string;
  cardNumber: string;
  name: string;
  nameFr: string | null;
  nameJa: string | null;
  rarity: string | null;
  language: string;
  region: string;
  releaseDate: string | null;
  status: "draft" | "published" | "archived";
  description: string | null;
  frontImageUrl: string | null;
  frontImageWidth: number | null;
  frontImageHeight: number | null;
  frontImageRights: string | null;
  backImageUrl: string | null;
  backImageRights: string | null;
  sourceLabel: string;
  sourceUrl: string;
};

type EditorTab = "identity" | "artwork" | "transcription";

/**
 * Admin-only inline card editor mounted on `/wiki/cards/[slug]`.
 * Checks `/api/me` on the client so public SSR stays 100% cacheable; non-admins render nothing.
 */
export function CardDetailAdminEditor({ card }: { card: EditableCardData }) {
  const t = useTranslations("cardCatalog");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isAdmin, setIsAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<EditorTab>("transcription");
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; message: string } | null>(null);

  // Identity fields
  const [cardNumber, setCardNumber] = useState(card.cardNumber);
  const [name, setName] = useState(card.name);
  const [nameFr, setNameFr] = useState(card.nameFr ?? "");
  const [nameJa, setNameJa] = useState(card.nameJa ?? "");
  const [rarity, setRarity] = useState(card.rarity ?? "");
  const [language, setLanguage] = useState(card.language);
  const [region, setRegion] = useState(card.region);
  const [releaseDate, setReleaseDate] = useState(card.releaseDate ?? "");
  const [status, setStatus] = useState<"draft" | "published" | "archived">(card.status);
  const [sourceLabel, setSourceLabel] = useState(card.sourceLabel);
  const [sourceUrl, setSourceUrl] = useState(card.sourceUrl);

  // Artwork fields
  const [frontImageUrl, setFrontImageUrl] = useState(card.frontImageUrl ?? "");
  const [frontDims, setFrontDims] = useState<{ w: number | null; h: number | null }>({
    w: card.frontImageWidth,
    h: card.frontImageHeight,
  });
  const [frontImageRights, setFrontImageRights] = useState(card.frontImageRights ?? "");
  const [backImageUrl, setBackImageUrl] = useState(card.backImageUrl ?? "");
  const [backImageRights, setBackImageRights] = useState(card.backImageRights ?? "");

  // Model-aware description & recto/verso transcription fields
  const detectedModel = detectCardModel(card.seriesName);
  const initialParsed = parseCardEditorialDescription(card.description, detectedModel);
  const [model, setModel] = useState<CardModelKind>(initialParsed.model);
  const [summary, setSummary] = useState(initialParsed.summary);
  const [specs, setSpecs] = useState<Record<string, string>>(initialParsed.specs);
  const [frontOriginal, setFrontOriginal] = useState(initialParsed.frontOriginal);
  const [frontFrench, setFrontFrench] = useState(initialParsed.frontFrench);
  const [backOriginal, setBackOriginal] = useState(initialParsed.backOriginal);
  const [backFrench, setBackFrench] = useState(initialParsed.backFrench);

  useEffect(() => {
    let active = true;
    fetch("/api/me", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { isAdmin?: boolean } | null) => {
        if (!active) return;
        const admin = Boolean(data?.isAdmin);
        setIsAdmin(admin);
        if (admin && searchParams.get("edit") === "1") {
          setOpen(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [searchParams]);

  // Auto-probe natural width & height whenever the admin uploads or pastes a new front thumbnail.
  useEffect(() => {
    const src = frontImageUrl.trim();
    if (!src) {
      setFrontDims({ w: null, h: null });
      return;
    }
    let active = true;
    const probe = new Image();
    probe.addEventListener("load", () => {
      if (active && probe.naturalWidth > 0 && probe.naturalHeight > 0) {
        setFrontDims({ w: probe.naturalWidth, h: probe.naturalHeight });
      }
    });
    probe.src = src.startsWith("./") ? `https://cdn.dragonballfr.com/${src.slice(2)}` : src;
    return () => {
      active = false;
    };
  }, [frontImageUrl]);

  const handleSave = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (saving || uploadingImage) return;
      setSaving(true);
      setFeedback(null);
      try {
        const serializedDescription = serializeCardEditorialDescription({
          model,
          summary,
          specs,
          frontOriginal,
          frontFrench,
          backOriginal,
          backFrench,
        });
        const res = await fetch("/api/admin/cards", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "patchCards",
            items: [
              {
                cardId: card.id,
                cardNumber: cardNumber.trim() || card.cardNumber,
                name: name.trim() || card.name,
                nameFr: nameFr.trim() || null,
                nameJa: nameJa.trim() || null,
                rarity: rarity.trim() || null,
                language: language.trim() || card.language,
                region: region.trim() || card.region,
                releaseDate: releaseDate.trim() || null,
                status,
                description: serializedDescription || null,
                frontImageUrl: frontImageUrl.trim() || null,
                frontImageWidth: frontImageUrl.trim() ? frontDims.w : null,
                frontImageHeight: frontImageUrl.trim() ? frontDims.h : null,
                frontImageRights: frontImageRights.trim() || null,
                backImageUrl: backImageUrl.trim() || null,
                backImageRights: backImageRights.trim() || null,
                sourceLabel: sourceLabel.trim() || card.sourceLabel,
                sourceUrl: sourceUrl.trim() || card.sourceUrl,
              },
            ],
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          updated?: number;
          failed?: Array<{ error?: string }>;
          error?: string;
        };
        if (!res.ok || (payload.failed && payload.failed.length > 0)) {
          const reason = payload.failed?.[0]?.error ?? payload.error ?? `HTTP ${res.status}`;
          setFeedback({ kind: "err", message: `${t("editSaveError")} (${reason})` });
          return;
        }
        setFeedback({ kind: "ok", message: t("editSavedSuccess") });
        router.refresh();
      } catch {
        setFeedback({ kind: "err", message: t("editSaveError") });
      } finally {
        setSaving(false);
      }
    },
    [
      saving,
      uploadingImage,
      model,
      summary,
      specs,
      frontOriginal,
      frontFrench,
      backOriginal,
      backFrench,
      card.id,
      card.cardNumber,
      card.name,
      card.language,
      card.region,
      card.sourceLabel,
      card.sourceUrl,
      cardNumber,
      name,
      nameFr,
      nameJa,
      rarity,
      language,
      region,
      releaseDate,
      status,
      frontImageUrl,
      frontDims.w,
      frontDims.h,
      frontImageRights,
      backImageUrl,
      backImageRights,
      sourceLabel,
      sourceUrl,
      router,
      t,
    ],
  );

  if (!isAdmin) return null;

  const modelDef = CARD_MODEL_DEFINITIONS[model];

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFeedback(null);
          setOpen(true);
        }}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/20 px-3.5 text-xs font-extrabold text-amber-200 transition-colors hover:border-amber-300 hover:bg-amber-500/30"
      >
        <span>✎</span>
        <span>{t("editCardButton")}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("editCardTitle")}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/85 p-3 backdrop-blur-md sm:p-6"
        >
          <form
            onSubmit={handleSave}
            className="my-4 w-full max-w-4xl rounded-2xl border border-amber-400/45 bg-slate-950 p-5 shadow-2xl sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  {card.seriesName} · {card.setName} · #{card.cardNumber}
                </p>
                <h2 className="mt-1 text-lg font-extrabold text-white">{t("editCardTitle")}</h2>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/admin/cards?search=${encodeURIComponent(card.cardNumber)}`}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/80 hover:border-amber-400"
                >
                  {t("openAdminCatalog")}
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t("editCancel")}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-white/80 hover:border-amber-400"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* 3 Editor Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
              {(
                [
                  { id: "transcription", label: t("editTabTranscription") },
                  { id: "artwork", label: t("editTabArtwork") },
                  { id: "identity", label: t("editTabIdentity") },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                    activeTab === tab.id
                      ? "border-amber-400 bg-amber-400 text-slate-950"
                      : "border-white/15 bg-white/5 text-white/80 hover:border-amber-400/50"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === "transcription" && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs">
                    <span className="font-bold text-amber-200">{t("transcriptionModelLabel")}</span>
                    <select
                      value={model}
                      onChange={(e) => setModel(e.target.value as CardModelKind)}
                      className="h-10 w-full rounded-xl border border-white/15 bg-slate-900 px-3 text-xs font-semibold text-white"
                    >
                      {ALL_CARD_MODELS.map((id) => (
                        <option key={id} value={id}>
                          {CARD_MODEL_DEFINITIONS[id].labelFr}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-white/75">
                    <p className="font-bold text-amber-300">{modelDef.formatLabelFr}</p>
                    <p className="mt-0.5">{modelDef.frontHintFr}</p>
                  </div>
                </div>

                {/* Dynamic Model-Specific Characteristics */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-white/75">
                    {t("transcriptionSpecsTitle")}
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {modelDef.fields.map((field) => (
                      <label key={field.key} className="space-y-1 text-xs">
                        <span className="font-semibold text-white/80">{field.labelFr}</span>
                        <input
                          type="text"
                          value={specs[field.key] ?? ""}
                          onChange={(e) =>
                            setSpecs((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          placeholder={field.placeholderFr}
                          className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-white/85">{t("editSummaryLabel")}</span>
                  <textarea
                    rows={2}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder={t("editSummaryPlaceholder")}
                    className="w-full rounded-xl border border-white/15 bg-slate-900 p-2.5 text-xs text-white"
                  />
                </label>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2.5 rounded-xl border border-amber-400/25 bg-amber-500/[0.04] p-3.5">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                      {t("transcriptionFrontTitle")}
                    </p>
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-white/75">
                        {t("transcriptionOriginal")}
                      </span>
                      <textarea
                        rows={4}
                        value={frontOriginal}
                        onChange={(e) => setFrontOriginal(e.target.value)}
                        placeholder={t("editFrontOriginalPlaceholder")}
                        className="w-full rounded-lg border border-white/15 bg-slate-900 p-2.5 font-mono text-xs text-white"
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-amber-200">
                        {t("transcriptionFrench")}
                      </span>
                      <textarea
                        rows={4}
                        value={frontFrench}
                        onChange={(e) => setFrontFrench(e.target.value)}
                        placeholder={t("editFrontFrenchPlaceholder")}
                        className="w-full rounded-lg border border-white/15 bg-slate-900 p-2.5 text-xs text-white"
                      />
                    </label>
                  </div>

                  <div className="space-y-2.5 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.04] p-3.5">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                      {t("transcriptionBackTitle")}
                    </p>
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-white/75">
                        {t("transcriptionOriginal")}
                      </span>
                      <textarea
                        rows={4}
                        value={backOriginal}
                        onChange={(e) => setBackOriginal(e.target.value)}
                        placeholder={t("editBackOriginalPlaceholder")}
                        className="w-full rounded-lg border border-white/15 bg-slate-900 p-2.5 font-mono text-xs text-white"
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-emerald-200">
                        {t("transcriptionFrench")}
                      </span>
                      <textarea
                        rows={4}
                        value={backFrench}
                        onChange={(e) => setBackFrench(e.target.value)}
                        placeholder={t("editBackFrenchPlaceholder")}
                        className="w-full rounded-lg border border-white/15 bg-slate-900 p-2.5 text-xs text-white"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "artwork" && (
              <div className="grid gap-5 md:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-amber-400/25 bg-white/[0.02] p-4">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    {t("editFrontImageLabel")}
                  </p>
                  <ImageField
                    value={frontImageUrl}
                    onChange={setFrontImageUrl}
                    subdir="cards"
                    column={t("front")}
                    cropAspect="portrait"
                    onUploadStateChange={setUploadingImage}
                  />
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-white/75">{t("editFrontRightsLabel")}</span>
                    <input
                      type="text"
                      value={frontImageRights}
                      onChange={(e) => setFrontImageRights(e.target.value)}
                      className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                    />
                  </label>
                </div>

                <div className="space-y-3 rounded-xl border border-emerald-400/25 bg-white/[0.02] p-4">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                    {t("editBackImageLabel")}
                  </p>
                  <ImageField
                    value={backImageUrl}
                    onChange={setBackImageUrl}
                    subdir="cards"
                    column={t("back")}
                    cropAspect="portrait"
                    onUploadStateChange={setUploadingImage}
                  />
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-white/75">{t("editBackRightsLabel")}</span>
                    <input
                      type="text"
                      value={backImageRights}
                      onChange={(e) => setBackImageRights(e.target.value)}
                      className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                    />
                  </label>
                </div>
              </div>
            )}

            {activeTab === "identity" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-white/80">{t("editFieldNumber")}</span>
                  <input
                    type="text"
                    required
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 font-mono text-xs text-white"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-white/80">{t("editFieldRarity")}</span>
                  <input
                    type="text"
                    value={rarity}
                    onChange={(e) => setRarity(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                  />
                </label>
                <label className="space-y-1 text-xs sm:col-span-2">
                  <span className="font-semibold text-white/80">{t("editFieldName")}</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-white/80">{t("editFieldNameFr")}</span>
                  <input
                    type="text"
                    value={nameFr}
                    onChange={(e) => setNameFr(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-white/80">{t("editFieldNameJa")}</span>
                  <input
                    type="text"
                    value={nameJa}
                    onChange={(e) => setNameJa(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-white/80">{t("editFieldLanguage")}</span>
                  <input
                    type="text"
                    required
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-white/80">{t("editFieldRegion")}</span>
                  <input
                    type="text"
                    required
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-white/80">{t("editFieldReleaseDate")}</span>
                  <input
                    type="text"
                    value={releaseDate}
                    onChange={(e) => setReleaseDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 font-mono text-xs text-white"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-white/80">{t("editFieldStatus")}</span>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as "draft" | "published" | "archived")
                    }
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                  >
                    <option value="published">{t("editStatusPublished")}</option>
                    <option value="draft">{t("editStatusDraft")}</option>
                    <option value="archived">{t("editStatusArchived")}</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-white/80">{t("editFieldSourceLabel")}</span>
                  <input
                    type="text"
                    value={sourceLabel}
                    onChange={(e) => setSourceLabel(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-white/80">{t("editFieldSourceUrl")}</span>
                  <input
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                  />
                </label>
              </div>
            )}

            {feedback && (
              <p
                role={feedback.kind === "err" ? "alert" : "status"}
                className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                  feedback.kind === "ok"
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                    : "border-rose-400/50 bg-rose-500/15 text-rose-200"
                }`}
              >
                {feedback.message}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-10 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-bold text-white/80 hover:border-amber-400"
              >
                {t("editCancel")}
              </button>
              <button
                type="submit"
                disabled={saving || uploadingImage}
                className="h-10 rounded-xl bg-gradient-to-r from-orange-500 to-amber-400 px-5 text-xs font-extrabold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
              >
                {saving ? t("editSaving") : t("editSaveAction")}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
