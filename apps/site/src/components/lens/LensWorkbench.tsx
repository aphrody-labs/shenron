// SPDX-License-Identifier: Apache-2.0
"use client";
import { onTablistKeyDown } from "@/lib/tablist-keys";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeftRight,
  BookOpen,
  CreditCard,
  ExternalLink,
  Eye,
  Film,
  Images,
  Layers,
  MessageSquareQuote,
  Radar,
  Scale,
  ScanSearch,
  Sparkles,
  UserRound,
} from "lucide-react";
import { compressImageForUpload } from "@/lib/image-compress";
import { extractClientImageFeatures } from "@/lib/lens-client";
import type {
  LensClientSignature,
  LensCropBox,
  LensCuratedSample,
  LensMatch,
  LensMatchKind,
  LensResponse,
} from "@/lib/lens-types";
import { LensCropOverlay } from "@/components/lens/LensCropOverlay";
import { LensDropzone } from "@/components/lens/LensDropzone";

const FILTER_KINDS: readonly ("all" | LensMatchKind)[] = [
  "all",
  "anime",
  "manga",
  "databook",
  "card",
  "character",
  "gallery",
];

function KindIcon({ kind }: { kind: LensMatchKind }) {
  switch (kind) {
    case "anime":
      return <Film className="h-3.5 w-3.5" aria-hidden="true" />;
    case "manga":
      return <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />;
    case "databook":
      return <Layers className="h-3.5 w-3.5" aria-hidden="true" />;
    case "card":
      return <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />;
    case "character":
      return <UserRound className="h-3.5 w-3.5" aria-hidden="true" />;
    case "gallery":
      return <Images className="h-3.5 w-3.5" aria-hidden="true" />;
  }
}

export function LensWorkbench() {
  const t = useTranslations("lens");
  const searchParams = useSearchParams();
  const initialSrcParam = searchParams.get("src")?.trim() ?? "";
  const initialHintParam = searchParams.get("hint")?.trim() ?? "";

  const [urlInput, setUrlInput] = useState(initialSrcParam);
  const [hint, setHint] = useState(initialHintParam);
  const [saveToGallery, setSaveToGallery] = useState(false);

  const [activeFile, setActiveFile] = useState<File | null>(null);
  const [activeSrcUrl, setActiveSrcUrl] = useState<string | null>(initialSrcParam || null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialSrcParam || null);
  const [crop, setCrop] = useState<LensCropBox | null>(null);
  const [clientSig, setClientSig] = useState<LensClientSignature | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [result, setResult] = useState<LensResponse | null>(null);
  const [activeFilter, setActiveFilter] = useState<"all" | LensMatchKind>("all");
  const [compareMatchId, setCompareMatchId] = useState<string | null>(null);

  const objectUrlRef = useRef<string | null>(null);
  const autoRanSrcRef = useRef<string | null>(null);

  const updatePreviewObjectUrl = useCallback((nextUrl: string | null, isObjectUrl: boolean) => {
    if (objectUrlRef.current && objectUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (isObjectUrl && nextUrl) {
      objectUrlRef.current = nextUrl;
    }
    setPreviewUrl(nextUrl);
  }, []);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const executeLensSearch = useCallback(
    async (opts: {
      file?: File | null;
      srcUrl?: string | null;
      cropBox?: LensCropBox | null;
      hintText?: string;
      galleryOptIn?: boolean;
    }) => {
      setLoading(true);
      setErrorCode(null);

      try {
        const useFile = opts.file ?? null;
        const useSrc = opts.srcUrl ?? null;
        const useCrop = opts.cropBox ?? null;
        const cleanHint = (opts.hintText ?? hint).trim();

        const uploadFile = useFile ? await compressImageForUpload(useFile) : null;
        const extracted = await extractClientImageFeatures({
          file: uploadFile,
          srcUrl: useSrc,
          crop: useCrop,
          exportCroppedBlob: Boolean(useCrop),
        });
        if (extracted?.signature) {
          setClientSig(extracted.signature);
        }

        let savedGalleryUrl: string | null = null;
        if (uploadFile && (opts.galleryOptIn ?? saveToGallery)) {
          try {
            const galleryForm = new FormData();
            galleryForm.set("file", uploadFile);
            galleryForm.set("title", cleanHint || uploadFile.name.replace(/\.[^.]+$/, ""));
            galleryForm.set("series", "DB");
            const upRes = await fetch("/api/gallery/upload", {
              method: "POST",
              body: galleryForm,
            });
            if (upRes.ok) {
              const upJson = (await upRes.json()) as { url?: string };
              if (typeof upJson.url === "string") savedGalleryUrl = upJson.url;
            }
          } catch {
            // Optional community upload remains non-blocking for visual search.
          }
        }

        let res: Response;
        if (uploadFile || extracted?.croppedBlob) {
          const form = new FormData();
          if (extracted?.croppedBlob) {
            form.set("file", extracted.croppedBlob, "lens-crop.webp");
          } else if (uploadFile) {
            form.set("file", uploadFile);
          }
          if (useSrc) form.set("src", useSrc);
          if (useCrop) form.set("crop", JSON.stringify(useCrop));
          if (extracted?.signature)
            form.set("clientSignature", JSON.stringify(extracted.signature));
          if (cleanHint) form.set("hint", cleanHint);
          if (savedGalleryUrl) form.set("savedGalleryUrl", savedGalleryUrl);
          res = await fetch("/api/lens", { method: "POST", body: form });
        } else {
          res = await fetch("/api/lens", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              src: useSrc,
              crop: useCrop,
              clientSignature: extracted?.signature ?? null,
              hint: cleanHint || null,
              savedGalleryUrl,
            }),
          });
        }

        const data = (await res.json()) as LensResponse & { error?: string };
        if (!res.ok || !data.ok) {
          setErrorCode(data.error ?? "search_failed");
          return;
        }

        setResult(data);
        setActiveFilter("all");
        if (data.query.signature) setClientSig(data.query.signature);
        const firstWithImage = data.matches.find((m) => Boolean(m.imageUrl)) ?? data.matches[0];
        setCompareMatchId(firstWithImage?.id ?? null);
      } catch {
        setErrorCode("network_error");
      } finally {
        setLoading(false);
      }
    },
    [hint, saveToGallery],
  );

  useEffect(() => {
    if (!initialSrcParam) return;
    if (autoRanSrcRef.current === initialSrcParam) return;
    autoRanSrcRef.current = initialSrcParam;
    setActiveFile(null);
    setActiveSrcUrl(initialSrcParam);
    setUrlInput(initialSrcParam);
    updatePreviewObjectUrl(initialSrcParam, false);
    void executeLensSearch({ srcUrl: initialSrcParam, hintText: initialHintParam });
  }, [executeLensSearch, initialHintParam, initialSrcParam, updatePreviewObjectUrl]);

  const handleFileSelect = useCallback(
    (file: File) => {
      const nextUrl = URL.createObjectURL(file);
      setActiveFile(file);
      setActiveSrcUrl(null);
      setCrop(null);
      setClientSig(null);
      updatePreviewObjectUrl(nextUrl, true);
      void executeLensSearch({ file, cropBox: null });
    },
    [executeLensSearch, updatePreviewObjectUrl],
  );

  const handleUrlSubmit = useCallback(
    (url: string) => {
      const trimmed = url.trim();
      if (!trimmed) return;
      setActiveFile(null);
      setActiveSrcUrl(trimmed);
      setCrop(null);
      setClientSig(null);
      updatePreviewObjectUrl(trimmed, false);
      void executeLensSearch({ srcUrl: trimmed, cropBox: null });
    },
    [executeLensSearch, updatePreviewObjectUrl],
  );

  const handleSampleSelect = useCallback(
    (sample: LensCuratedSample) => {
      setUrlInput(sample.src);
      setHint(sample.hint);
      setActiveFile(null);
      setActiveSrcUrl(sample.src);
      setCrop(null);
      setClientSig(null);
      updatePreviewObjectUrl(sample.src, false);
      void executeLensSearch({ srcUrl: sample.src, cropBox: null, hintText: sample.hint });
    },
    [executeLensSearch, updatePreviewObjectUrl],
  );

  const handleApplyCrop = useCallback(() => {
    if (!activeFile && !activeSrcUrl) return;
    void executeLensSearch({ file: activeFile, srcUrl: activeSrcUrl, cropBox: crop });
  }, [activeFile, activeSrcUrl, crop, executeLensSearch]);

  const filteredMatches = useMemo(() => {
    if (!result) return [];
    if (activeFilter === "all") return result.matches;
    return result.matches.filter((m) => m.kind === activeFilter);
  }, [activeFilter, result]);

  const comparedMatch = useMemo(() => {
    if (!result || result.matches.length === 0) return null;
    return (
      result.matches.find((m) => m.id === compareMatchId) ??
      result.matches.find((m) => Boolean(m.imageUrl)) ??
      result.matches[0] ??
      null
    );
  }, [compareMatchId, result]);

  const approvedQuerySrc = result?.query.src ?? result?.query.savedGalleryUrl ?? activeSrcUrl;
  const liveStatusText = loading
    ? t("statusSearching")
    : errorCode
      ? t("statusError")
      : result
        ? t("statusComplete", { count: result.matches.length })
        : "";

  return (
    <div className="space-y-6">
      <div aria-live="polite" className="sr-only">
        {liveStatusText}
      </div>

      <LensDropzone
        urlInput={urlInput}
        onUrlInputChange={setUrlInput}
        hint={hint}
        onHintChange={setHint}
        saveToGallery={saveToGallery}
        onSaveToGalleryChange={setSaveToGallery}
        loading={loading}
        compact={Boolean(previewUrl)}
        onFileSelect={handleFileSelect}
        onUrlSubmit={handleUrlSubmit}
        onSampleSelect={handleSampleSelect}
      />

      {errorCode && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          {t.has(`errors.${errorCode}`) ? t(`errors.${errorCode}`) : t("errors.generic")}
        </div>
      )}

      {previewUrl && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left column: Source Image Cropper, Perceptual Signature & Vision OCR */}
          <div className="min-w-0 space-y-5 lg:col-span-5">
            <section
              aria-label={t("inspectorHeading")}
              className="toriyama-panel space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                  <ScanSearch className="h-4 w-4 text-primary" aria-hidden="true" />
                  {t("inspectorHeading")}
                </h2>
                {approvedQuerySrc && (
                  <a
                    href={`/api/assets/context?src=${encodeURIComponent(approvedQuerySrc)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 font-mono text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  >
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    {t("contextJsonLink")}
                  </a>
                )}
              </div>

              <LensCropOverlay
                previewUrl={previewUrl}
                approvedSrcUrl={approvedQuerySrc}
                crop={crop}
                onCropChange={setCrop}
                onApplyCrop={handleApplyCrop}
                loading={loading}
              />

              {clientSig && (
                <div className="rounded-xl border border-border/80 bg-background/70 p-3">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Radar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      {t("perceptualTelemetry")}
                    </span>
                    {result && (
                      <span className="font-mono">
                        {t("timingSummary", { ms: result.timingsMs.total })}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                    <div className="rounded-lg border border-border/60 bg-card px-2.5 py-1.5">
                      <span className="block text-[11px] text-muted-foreground">
                        {t("dHashLabel")}
                      </span>
                      <code className="font-mono text-xs font-semibold text-foreground">
                        {clientSig.dHash}
                      </code>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-card px-2.5 py-1.5">
                      <span className="block text-[11px] text-muted-foreground">
                        {t("aHashLabel")}
                      </span>
                      <code className="font-mono text-xs font-semibold text-foreground">
                        {clientSig.aHash}
                      </code>
                    </div>
                    <div className="col-span-2 flex items-center gap-2 rounded-lg border border-border/60 bg-card px-2.5 py-1.5 sm:col-span-1">
                      <span
                        aria-hidden="true"
                        className="h-5 w-5 shrink-0 rounded border border-border"
                        style={{ backgroundColor: clientSig.dominantHex }}
                      />
                      <div className="min-w-0">
                        <span className="block text-[11px] text-muted-foreground">
                          {t("dominantColorLabel")}
                        </span>
                        <code className="font-mono text-xs font-semibold text-foreground">
                          {clientSig.dominantHex}
                        </code>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {result && (
              <section
                aria-label={t("visionHeading")}
                className="toriyama-panel space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                    <Eye className="h-4 w-4 text-primary" aria-hidden="true" />
                    {t("visionHeading")}
                  </h2>
                  <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-xs font-semibold text-foreground">
                    {t(`visionStatus.${result.vision.status}`)}
                  </span>
                </div>

                {result.vision.sceneDescription && (
                  <p className="text-sm leading-relaxed text-foreground">
                    {result.vision.sceneDescription}
                  </p>
                )}

                {result.vision.status === "offline" && (
                  <p className="rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                    {t("visionOfflineNote")}
                  </p>
                )}

                {(result.vision.bubblesJa.length > 0 || result.vision.bubblesFr.length > 0) && (
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      <MessageSquareQuote className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      {t("bubblesHeading")}
                    </h3>
                    <div className="space-y-1.5">
                      {result.vision.bubblesJa.map((line) => (
                        <div
                          key={`ja-${line}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-background px-3 py-2 text-xs"
                        >
                          <span className="font-medium text-foreground">{line}</span>
                          <Link
                            href={`/wiki/canon?q=${encodeURIComponent(line)}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            {t("factCheckShortBtn")}
                          </Link>
                        </div>
                      ))}
                      {result.vision.bubblesFr.map((line) => (
                        <div
                          key={`fr-${line}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-background px-3 py-2 text-xs"
                        >
                          <span className="text-foreground">{line}</span>
                          <Link
                            href={`/wiki/canon?q=${encodeURIComponent(line)}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            {t("factCheckShortBtn")}
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(result.vision.characters.length > 0 ||
                  result.vision.transformations.length > 0 ||
                  result.vision.techniques.length > 0 ||
                  result.vision.sagaOrArc) && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {result.vision.characters.map((ch) => (
                      <Link
                        key={`ch-${ch}`}
                        href={`/wiki/canon?q=${encodeURIComponent(ch)}`}
                        className="inline-flex items-center rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/20"
                      >
                        {ch}
                      </Link>
                    ))}
                    {result.vision.transformations.map((tr) => (
                      <Link
                        key={`tr-${tr}`}
                        href={`/wiki/canon?q=${encodeURIComponent(tr)}`}
                        className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted/80"
                      >
                        {tr}
                      </Link>
                    ))}
                    {result.vision.techniques.map((tech) => (
                      <Link
                        key={`tc-${tech}`}
                        href={`/wiki/canon?q=${encodeURIComponent(tech)}`}
                        className="inline-flex items-center rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        {tech}
                      </Link>
                    ))}
                    {result.vision.sagaOrArc && (
                      <span className="inline-flex items-center rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
                        {result.vision.sagaOrArc}
                      </span>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Right column: Side-by-Side Comparison & Multi-Source Matches */}
          <div className="min-w-0 space-y-5 lg:col-span-7">
            {loading && !result && (
              <div className="toriyama-panel rounded-2xl border border-border bg-card p-8 text-center">
                <Sparkles
                  className="mx-auto mb-3 h-7 w-7 animate-pulse text-primary"
                  aria-hidden="true"
                />
                <p className="text-sm font-bold text-foreground">{t("loadingHeadline")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("loadingSub")}</p>
              </div>
            )}

            {result && comparedMatch && (
              <section
                aria-label={t("compareHeading")}
                className="toriyama-panel space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                    <ArrowLeftRight className="h-4 w-4 text-primary" aria-hidden="true" />
                    {t("compareHeading")}
                  </h2>
                  <span className="inline-flex items-center rounded-full bg-primary px-3 py-1 font-mono text-xs font-bold text-primary-foreground">
                    {t("confidenceBadge", { score: comparedMatch.score })}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="overflow-hidden rounded-xl border border-border bg-background">
                    <div className="border-b border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                      {t("compareQueryLabel")}
                    </div>
                    <img
                      src={previewUrl}
                      alt={t("previewAlt")}
                      className="h-44 w-full bg-black/80 object-contain"
                    />
                  </div>

                  <div className="overflow-hidden rounded-xl border border-border bg-background">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                      <span>{t("compareTargetLabel")}</span>
                      <span className="truncate font-mono text-[11px] text-primary">
                        {comparedMatch.locator}
                      </span>
                    </div>
                    {comparedMatch.imageUrl ? (
                      <img
                        src={comparedMatch.imageUrl}
                        alt={comparedMatch.title}
                        className="h-44 w-full bg-black/80 object-contain"
                      />
                    ) : (
                      <div className="flex h-44 items-center justify-center p-4 text-center text-xs text-muted-foreground">
                        {comparedMatch.title}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-foreground">
                      {comparedMatch.title}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {comparedMatch.locator}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={comparedMatch.url}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground transition hover:opacity-90"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      {t(`openAction.${comparedMatch.kind}`)}
                    </Link>
                    <Link
                      href={comparedMatch.canonUrl}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground transition hover:bg-muted"
                    >
                      <Scale className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      {t("factCheckCanonBtn")}
                    </Link>
                  </div>
                </div>
              </section>
            )}

            {result && (
              <section
                aria-label={t("resultsHeading")}
                className="toriyama-panel space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-foreground">
                    {t("resultsHeadingCount", { count: filteredMatches.length })}
                  </h2>
                  <Link
                    href={`/wiki/canon?q=${encodeURIComponent(result.vision.searchQueries[0] ?? comparedMatch?.canonQuery ?? hint)}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary transition hover:bg-primary/20"
                  >
                    <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("factCheckCanonBtn")}
                  </Link>
                </div>

                <div
                  role="tablist"
                  onKeyDown={onTablistKeyDown}
                  aria-label={t("filterAria")}
                  className="flex flex-wrap gap-1.5"
                >
                  {FILTER_KINDS.map((kind) => {
                    const count =
                      kind === "all" ? result.matches.length : (result.counts[kind] ?? 0);
                    if (kind !== "all" && count === 0) return null;
                    const active = activeFilter === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveFilter(kind)}
                        className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:bg-muted"
                        }`}
                      >
                        {kind !== "all" && <KindIcon kind={kind} />}
                        <span>{t(`filters.${kind}`)}</span>
                        <span className="font-mono opacity-80">{count}</span>
                      </button>
                    );
                  })}
                </div>

                {filteredMatches.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-background/60 p-6 text-center text-sm text-muted-foreground">
                    {t("emptyResults")}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredMatches.map((match: LensMatch) => {
                      const isCompared = comparedMatch?.id === match.id;
                      return (
                        <article
                          key={match.id}
                          className={`rounded-xl border p-3 transition sm:p-4 ${
                            isCompared
                              ? "border-primary bg-primary/5"
                              : "border-border bg-background/80 hover:border-border/80"
                          }`}
                        >
                          <div className="flex flex-col gap-3 sm:flex-row">
                            {match.imageUrl && (
                              <div className="shrink-0 overflow-hidden rounded-lg border border-border bg-black/80 sm:w-36">
                                <img
                                  src={match.imageUrl}
                                  alt={match.title}
                                  loading="lazy"
                                  className="h-32 w-full object-cover sm:h-28"
                                />
                              </div>
                            )}

                            <div className="min-w-0 flex-1 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-bold text-foreground">
                                    <KindIcon kind={match.kind} />
                                    {t(`filters.${match.kind}`)}
                                  </span>
                                  <span className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                                    {t(`tiers.${match.tier}`)}
                                  </span>
                                </div>
                                <span className="font-mono text-xs font-bold text-primary">
                                  {t("confidenceBadge", { score: match.score })}
                                </span>
                              </div>

                              <div
                                aria-hidden="true"
                                className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                              >
                                <div
                                  className="h-full rounded-full bg-primary transition-all"
                                  style={{ width: `${Math.max(4, Math.min(100, match.score))}%` }}
                                />
                              </div>

                              <div>
                                <h3 className="text-sm font-bold text-foreground">{match.title}</h3>
                                <p className="font-mono text-xs text-primary">{match.locator}</p>
                              </div>

                              {(match.excerptJa || match.excerptFr) && (
                                <div className="space-y-1 rounded-lg border border-border/60 bg-card/60 px-2.5 py-2 text-xs">
                                  {match.excerptJa && (
                                    <p className="line-clamp-2 font-medium text-foreground">
                                      {match.excerptJa}
                                    </p>
                                  )}
                                  {match.excerptFr && (
                                    <p className="line-clamp-2 text-muted-foreground">
                                      {match.excerptFr}
                                    </p>
                                  )}
                                </div>
                              )}

                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <Link
                                  href={match.url}
                                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-xs font-bold text-background transition hover:opacity-90"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                  {t(`openAction.${match.kind}`)}
                                </Link>

                                <Link
                                  href={match.canonUrl}
                                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted"
                                >
                                  <Scale className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                                  {t("factCheckCanonBtn")}
                                </Link>

                                <button
                                  type="button"
                                  onClick={() => setCompareMatchId(match.id)}
                                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                    isCompared
                                      ? "border-primary bg-primary/10 text-primary"
                                      : "border-border bg-card text-foreground hover:bg-muted"
                                  }`}
                                >
                                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                                  {t("compareBtn")}
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
