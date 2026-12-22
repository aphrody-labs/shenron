// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ImageField } from "@/components/admin/ImageField";
import {
  ALL_CARD_MODELS,
  CARD_MODEL_DEFINITIONS,
  type CardModelKind,
  detectCardModel,
  serializeCardEditorialDescription,
} from "@/lib/card-transcription";

/**
 * Admin-only "+ Ajouter une carte" button & modal rendered inside `/wiki/cards`.
 * Non-admins see nothing and public SSR stays fully cacheable.
 */
export function CardCatalogAdminCreateButton({
  sets,
  series,
  defaultSetId,
}: {
  sets: Array<{ id: string; name: string; seriesId: string }>;
  series: Array<{ id: string; name: string }>;
  defaultSetId?: string;
}) {
  const t = useTranslations("cardCatalog");
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; message: string } | null>(null);

  const [setId, setSetId] = useState(defaultSetId || sets[0]?.id || "");
  const [cardNumber, setCardNumber] = useState("");
  const [name, setName] = useState("");
  const [nameFr, setNameFr] = useState("");
  const [nameJa, setNameJa] = useState("");
  const [rarity, setRarity] = useState("");
  const [language, setLanguage] = useState("fr");
  const [region, setRegion] = useState("FR");
  const [releaseDate, setReleaseDate] = useState("");
  const [frontImageUrl, setFrontImageUrl] = useState("");
  const [frontDims, setFrontDims] = useState<{ w: number | null; h: number | null }>({
    w: null,
    h: null,
  });
  const [backImageUrl, setBackImageUrl] = useState("");
  const [model, setModel] = useState<CardModelKind>("carddass");
  const [summary, setSummary] = useState("");
  const [specs, setSpecs] = useState<Record<string, string>>({});
  const [frontOriginal, setFrontOriginal] = useState("");
  const [frontFrench, setFrontFrench] = useState("");
  const [backOriginal, setBackOriginal] = useState("");
  const [backFrench, setBackFrench] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/me", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { isAdmin?: boolean } | null) => {
        if (active) setIsAdmin(Boolean(data?.isAdmin));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Auto-select the matching card model whenever the chosen set changes.
  useEffect(() => {
    const selectedSet = sets.find((s) => s.id === setId);
    const parentSeries = selectedSet ? series.find((s) => s.id === selectedSet.seriesId) : null;
    if (parentSeries) {
      setModel(detectCardModel(parentSeries.name));
    }
  }, [setId, sets, series]);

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

  const handleCreate = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (saving || uploading || !setId) return;
      setSaving(true);
      setFeedback(null);
      try {
        const description = serializeCardEditorialDescription({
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
            action: "createCard",
            card: {
              setId,
              cardNumber: cardNumber.trim(),
              name: name.trim(),
              nameFr: nameFr.trim() || undefined,
              nameJa: nameJa.trim() || undefined,
              rarity: rarity.trim() || undefined,
              language: language.trim() || "fr",
              region: region.trim() || "FR",
              releaseDate: releaseDate.trim() || undefined,
              description: description || undefined,
              frontImageUrl: frontImageUrl.trim() || undefined,
              frontImageWidth: frontImageUrl.trim() ? frontDims.w : undefined,
              frontImageHeight: frontImageUrl.trim() ? frontDims.h : undefined,
              backImageUrl: backImageUrl.trim() || undefined,
            },
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          slug?: string;
          error?: string;
        };
        if (!res.ok || !payload.slug) {
          setFeedback({
            kind: "err",
            message: `${t("editSaveError")} (${payload.error ?? `HTTP ${res.status}`})`,
          });
          return;
        }
        setFeedback({ kind: "ok", message: t("editCreatedSuccess") });
        setOpen(false);
        router.push(`/wiki/cards/${encodeURIComponent(payload.slug)}`);
      } catch {
        setFeedback({ kind: "err", message: t("editSaveError") });
      } finally {
        setSaving(false);
      }
    },
    [
      saving,
      uploading,
      setId,
      model,
      summary,
      specs,
      frontOriginal,
      frontFrench,
      backOriginal,
      backFrench,
      cardNumber,
      name,
      nameFr,
      nameJa,
      rarity,
      language,
      region,
      releaseDate,
      frontImageUrl,
      frontDims.w,
      frontDims.h,
      backImageUrl,
      router,
      t,
    ],
  );

  if (!isAdmin || sets.length === 0) return null;

  const modelDef = CARD_MODEL_DEFINITIONS[model];
  const seriesById = new Map(series.map((s) => [s.id, s.name]));

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFeedback(null);
          setOpen(true);
        }}
        className="inline-flex h-10 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border border-emerald-400/55 bg-emerald-500/20 px-3 text-xs font-extrabold text-emerald-200 transition-colors hover:border-emerald-300 hover:bg-emerald-500/30"
      >
        <span>+</span>
        <span>{t("addCardButton")}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("addCardTitle")}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/85 p-3 backdrop-blur-md sm:p-6"
        >
          <form
            onSubmit={handleCreate}
            className="my-4 w-full max-w-4xl rounded-2xl border border-emerald-400/45 bg-slate-950 p-5 shadow-2xl sm:p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <h2 className="text-lg font-extrabold text-white">{t("addCardTitle")}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("editCancel")}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-white/80 hover:border-amber-400"
              >
                ✕
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="font-bold text-amber-200">{t("editFieldSet")}</span>
                <select
                  required
                  value={setId}
                  onChange={(e) => setSetId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                >
                  {sets.map((s) => (
                    <option key={s.id} value={s.id}>
                      {seriesById.get(s.seriesId) ? `${seriesById.get(s.seriesId)} — ` : ""}
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-bold text-amber-200">{t("editFieldNumber")}</span>
                <input
                  type="text"
                  required
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 font-mono text-xs text-white"
                />
              </label>
              <label className="space-y-1 text-xs">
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
                <span className="font-semibold text-white/80">{t("editFieldRarity")}</span>
                <input
                  type="text"
                  value={rarity}
                  onChange={(e) => setRarity(e.target.value)}
                  className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-white/80">{t("editFieldLanguage")}</span>
                <input
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-white/80">{t("editFieldRegion")}</span>
                <input
                  type="text"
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
              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="font-bold text-amber-200">{t("transcriptionModelLabel")}</span>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value as CardModelKind)}
                  className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                >
                  {ALL_CARD_MODELS.map((id) => (
                    <option key={id} value={id}>
                      {CARD_MODEL_DEFINITIONS[id].labelFr}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-amber-400/25 bg-white/[0.02] p-3">
                <p className="text-xs font-bold text-amber-300">{t("editFrontImageLabel")}</p>
                <ImageField
                  value={frontImageUrl}
                  onChange={setFrontImageUrl}
                  subdir="cards"
                  column={t("front")}
                  cropAspect="portrait"
                  onUploadStateChange={setUploading}
                />
              </div>
              <div className="space-y-2 rounded-xl border border-emerald-400/25 bg-white/[0.02] p-3">
                <p className="text-xs font-bold text-emerald-300">{t("editBackImageLabel")}</p>
                <ImageField
                  value={backImageUrl}
                  onChange={setBackImageUrl}
                  subdir="cards"
                  column={t("back")}
                  cropAspect="portrait"
                  onUploadStateChange={setUploading}
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {modelDef.fields.map((field) => (
                <label key={field.key} className="space-y-1 text-xs">
                  <span className="font-semibold text-white/80">{field.labelFr}</span>
                  <input
                    type="text"
                    value={specs[field.key] ?? ""}
                    onChange={(e) => setSpecs((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    placeholder={field.placeholderFr}
                    className="h-9 w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs text-white"
                  />
                </label>
              ))}
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-white/80">{t("editSummaryLabel")}</span>
              <textarea
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder={t("editSummaryPlaceholder")}
                className="w-full rounded-lg border border-white/15 bg-slate-900 p-2 text-xs text-white"
              />
            </label>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-bold text-amber-300">{t("transcriptionFrontTitle")}</p>
                <textarea
                  rows={3}
                  value={frontOriginal}
                  onChange={(e) => setFrontOriginal(e.target.value)}
                  placeholder={t("editFrontOriginalPlaceholder")}
                  className="w-full rounded-lg border border-white/15 bg-slate-900 p-2 font-mono text-xs text-white"
                />
                <textarea
                  rows={3}
                  value={frontFrench}
                  onChange={(e) => setFrontFrench(e.target.value)}
                  placeholder={t("editFrontFrenchPlaceholder")}
                  className="w-full rounded-lg border border-white/15 bg-slate-900 p-2 text-xs text-white"
                />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold text-emerald-300">{t("transcriptionBackTitle")}</p>
                <textarea
                  rows={3}
                  value={backOriginal}
                  onChange={(e) => setBackOriginal(e.target.value)}
                  placeholder={t("editBackOriginalPlaceholder")}
                  className="w-full rounded-lg border border-white/15 bg-slate-900 p-2 font-mono text-xs text-white"
                />
                <textarea
                  rows={3}
                  value={backFrench}
                  onChange={(e) => setBackFrench(e.target.value)}
                  placeholder={t("editBackFrenchPlaceholder")}
                  className="w-full rounded-lg border border-white/15 bg-slate-900 p-2 text-xs text-white"
                />
              </div>
            </div>

            {feedback && (
              <p
                role={feedback.kind === "err" ? "alert" : "status"}
                className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                  feedback.kind === "ok"
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                    : "border-rose-400/50 bg-rose-500/15 text-rose-200"
                }`}
              >
                {feedback.message}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-10 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-bold text-white/80"
              >
                {t("editCancel")}
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="h-10 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-5 text-xs font-extrabold text-slate-950 disabled:opacity-50"
              >
                {saving ? t("editSaving") : t("editCreateAction")}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
