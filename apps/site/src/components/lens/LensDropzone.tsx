// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Camera, ClipboardPaste, Globe, ImagePlus, Search, Sparkles, Upload } from "lucide-react";
import { CURATED_LENS_SAMPLES, type LensCuratedSample } from "@/lib/lens-types";

export interface LensDropzoneProps {
  urlInput: string;
  onUrlInputChange: (value: string) => void;
  hint: string;
  onHintChange: (value: string) => void;
  saveToGallery: boolean;
  onSaveToGalleryChange: (value: boolean) => void;
  loading: boolean;
  compact?: boolean;
  onFileSelect: (file: File) => void;
  onUrlSubmit: (url: string) => void;
  onSampleSelect: (sample: LensCuratedSample) => void;
}

export function LensDropzone({
  urlInput,
  onUrlInputChange,
  hint,
  onHintChange,
  saveToGallery,
  onSaveToGalleryChange,
  loading,
  compact = false,
  onFileSelect,
  onUrlSubmit,
  onSampleSelect,
}: LensDropzoneProps) {
  const tUi = useTranslations("uiInline");
  const t = useTranslations("lens");
  const fileInputId = useId();
  const cameraInputId = useId();
  const urlFieldId = useId();
  const hintFieldId = useId();
  const saveCheckId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    function handleWindowPaste(event: ClipboardEvent) {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            event.preventDefault();
            const ext = blob.type.split("/")[1] || "png";
            const file =
              blob.name && blob.name.length > 0
                ? blob
                : new File([blob], `pasted-frame.${ext}`, { type: blob.type });
            onFileSelect(file);
            return;
          }
        }
      }

      const activeTag = (document.activeElement as HTMLElement | null)?.tagName ?? "";
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
      const pastedText = event.clipboardData?.getData("text/plain")?.trim();
      if (pastedText && /^https?:\/\/\S+$/i.test(pastedText)) {
        event.preventDefault();
        onUrlInputChange(pastedText);
        onUrlSubmit(pastedText);
      }
    }

    window.addEventListener("paste", handleWindowPaste);
    return () => window.removeEventListener("paste", handleWindowPaste);
  }, [onFileSelect, onUrlInputChange, onUrlSubmit]);

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file && file.type.startsWith("image/")) {
      onFileSelect(file);
      return;
    }
    const droppedUrl = event.dataTransfer?.getData("text/uri-list")?.trim();
    if (droppedUrl && /^https?:\/\//i.test(droppedUrl)) {
      onUrlInputChange(droppedUrl);
      onUrlSubmit(droppedUrl);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    onUrlSubmit(trimmed);
  }

  return (
    <section
      aria-label={t("dropzoneAria")}
      className="toriyama-panel rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:p-4"
    >
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative rounded-xl border-2 border-dashed transition-colors ${
          isDragging
            ? "border-primary bg-primary/10"
            : "border-border/80 bg-background/60 hover:border-primary/60"
        } ${compact ? "p-3" : "p-5 sm:p-7"}`}
      >
        <input
          aria-label={tUi("a11y_input_field")}
          ref={fileInputRef}
          id={fileInputId}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFileSelect(file);
            e.currentTarget.value = "";
          }}
        />
        <input
          aria-label={tUi("a11y_input_field")}
          ref={cameraInputRef}
          id={cameraInputId}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFileSelect(file);
            e.currentTarget.value = "";
          }}
        />

        {compact ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="text-xs font-bold text-foreground sm:text-sm">{t("dropzoneTitle")}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:opacity-90 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {t("pickFileBtn")}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted disabled:opacity-50"
              >
                <Camera className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {t("cameraBtn")}
              </button>

              <span className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border/70 bg-muted/60 px-2 py-1 font-mono text-[11px] text-muted-foreground">
                <ClipboardPaste className="h-3 w-3" aria-hidden="true" />
                {t("pasteBadge")}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-foreground sm:text-base">{t("dropzoneTitle")}</p>
              <p className="text-xs text-muted-foreground sm:text-sm">{t("dropzoneSubtitle")}</p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow-sm transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                {t("pickFileBtn")}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
              >
                <Camera className="h-4 w-4 text-primary" aria-hidden="true" />
                {t("cameraBtn")}
              </button>

              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border/70 bg-muted/60 px-2.5 py-1 font-mono text-xs text-muted-foreground">
                <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                {t("pasteBadge")}
              </span>
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handleFormSubmit}
        className={`${compact ? "mt-2.5" : "mt-4"} grid gap-2.5 sm:grid-cols-12`}
      >
        <div className="min-w-0 sm:col-span-7">
          {!compact && (
            <label
              htmlFor={urlFieldId}
              className="mb-1 block text-xs font-semibold text-muted-foreground"
            >
              {t("urlLabel")}
            </label>
          )}
          <div className="relative flex items-center">
            <Globe
              className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id={urlFieldId}
              type="url"
              aria-label={t("urlLabel")}
              value={urlInput}
              onChange={(e) => onUrlInputChange(e.target.value)}
              placeholder={t("urlPlaceholder")}
              className={`w-full ${compact ? "min-h-10" : "min-h-11"} rounded-xl border border-border bg-background py-1.5 pr-3 pl-9 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none sm:text-sm`}
            />
          </div>
        </div>

        <div className="min-w-0 sm:col-span-3">
          {!compact && (
            <label
              htmlFor={hintFieldId}
              className="mb-1 block text-xs font-semibold text-muted-foreground"
            >
              {t("hintLabel")}
            </label>
          )}
          <input
            id={hintFieldId}
            type="text"
            aria-label={t("hintLabel")}
            maxLength={120}
            value={hint}
            onChange={(e) => onHintChange(e.target.value)}
            placeholder={t("hintPlaceholder")}
            className={`w-full ${compact ? "min-h-10" : "min-h-11"} rounded-xl border border-border bg-background px-3 py-1.5 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none sm:text-sm`}
          />
        </div>

        <div className="flex items-end sm:col-span-2">
          <button
            type="submit"
            disabled={loading || !urlInput.trim()}
            className={`inline-flex ${compact ? "min-h-10" : "min-h-11"} w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-1.5 text-sm font-bold text-background transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {loading ? t("searchingBtn") : t("analyzeUrlBtn")}
          </button>
        </div>
      </form>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
        <label
          htmlFor={saveCheckId}
          className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground"
        >
          <input
            id={saveCheckId}
            type="checkbox"
            checked={saveToGallery}
            onChange={(e) => onSaveToGalleryChange(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-primary"
          />
          <span>{t("saveGalleryToggle")}</span>
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {t("samplesTitle")}
          </span>
          {CURATED_LENS_SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={loading}
              onClick={() => onSampleSelect(sample)}
              className="inline-flex min-h-9 items-center rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition hover:border-primary/70 hover:bg-muted disabled:opacity-50"
            >
              {t(`samples.${sample.id}`)}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
