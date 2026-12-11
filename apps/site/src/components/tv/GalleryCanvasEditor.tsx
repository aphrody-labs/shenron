// SPDX-License-Identifier: Apache-2.0
"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Badge, Button } from "@cloudflare/kumo";
import { toast } from "sonner";
import {
  Crop,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  Loader2,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
  Type,
  Upload,
  X,
  ZoomIn,
} from "lucide-react";
import type { GalleryItem } from "@/lib/gallery-fuzzy";

export interface GalleryCanvasEditorProps {
  item: GalleryItem;
  onClose: () => void;
  onPublished?: () => void;
}

type CropPreset = "original" | "16:9" | "1:1" | "4:5" | "9:16";
type OutputFormat = "image/png" | "image/webp" | "image/jpeg";

interface FilterState {
  brightness: number;
  contrast: number;
  saturate: number;
  grayscale: number;
  sepia: number;
  blur: number;
}

interface EditorPreset {
  id: string;
  label: string;
  filters: FilterState;
}

const DEFAULT_FILTERS: FilterState = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  grayscale: 0,
  sepia: 0,
  blur: 0,
};

const DB_PRESETS: EditorPreset[] = [
  { id: "original", label: "Original", filters: DEFAULT_FILTERS },
  {
    id: "manga",
    label: "Manga N&B",
    filters: { brightness: 108, contrast: 145, saturate: 0, grayscale: 100, sepia: 0, blur: 0 },
  },
  {
    id: "toriyama",
    label: "Toriyama Chaud",
    filters: { brightness: 104, contrast: 112, saturate: 132, grayscale: 0, sepia: 18, blur: 0 },
  },
  {
    id: "ssj",
    label: "Super Saiyan",
    filters: { brightness: 112, contrast: 120, saturate: 162, grayscale: 0, sepia: 12, blur: 0 },
  },
  {
    id: "cinema",
    label: "Cinéma",
    filters: { brightness: 96, contrast: 126, saturate: 92, grayscale: 0, sepia: 6, blur: 0 },
  },
];

const CROP_PRESETS: Array<{ id: CropPreset; label: string; ratio: number | null }> = [
  { id: "original", label: "Original", ratio: null },
  { id: "16:9", label: "16:9", ratio: 16 / 9 },
  { id: "1:1", label: "1:1", ratio: 1 },
  { id: "4:5", label: "4:5", ratio: 4 / 5 },
  { id: "9:16", label: "9:16", ratio: 9 / 16 },
];

const FORMAT_OPTIONS: Array<{ id: OutputFormat; label: string; ext: string }> = [
  { id: "image/png", label: "PNG", ext: "png" },
  { id: "image/webp", label: "WebP", ext: "webp" },
  { id: "image/jpeg", label: "JPEG", ext: "jpg" },
];

const SCALE_OPTIONS = [
  { value: 0.5, label: "0.5x" },
  { value: 1, label: "1x" },
  { value: 2, label: "2x" },
] as const;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawFourStarWatermark(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const unit = Math.max(18, Math.min(width, height) * 0.045);
  const pad = Math.round(unit * 0.65);
  const badgeH = Math.round(unit * 1.55);
  const fontSize = Math.max(12, Math.round(unit * 0.58));

  ctx.save();
  ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  const text = "dragonballfr.com";
  const textW = ctx.measureText(text).width;
  const ballR = unit * 0.5;
  const badgeW = Math.round(ballR * 2 + textW + unit * 1.1);
  const bx = width - badgeW - pad;
  const by = pad;

  ctx.fillStyle = "rgba(15, 15, 15, 0.78)";
  ctx.beginPath();
  ctx.roundRect(bx, by, badgeW, badgeH, badgeH / 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 133, 13, 0.75)";
  ctx.lineWidth = Math.max(1.5, unit * 0.06);
  ctx.stroke();

  const ballCx = bx + ballR + unit * 0.35;
  const ballCy = by + badgeH / 2;
  const grad = ctx.createRadialGradient(
    ballCx - ballR * 0.28,
    ballCy - ballR * 0.28,
    ballR * 0.1,
    ballCx,
    ballCy,
    ballR,
  );
  grad.addColorStop(0, "#FFD166");
  grad.addColorStop(0.55, "#FF850D");
  grad.addColorStop(1, "#C84B00");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(ballCx, ballCy, ballR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#B91C1C";
  const sr = ballR * 0.22;
  const off = ballR * 0.34;
  drawStar(ctx, ballCx - off, ballCy - off * 0.5, sr, sr * 0.45);
  drawStar(ctx, ballCx + off, ballCy - off * 0.5, sr, sr * 0.45);
  drawStar(ctx, ballCx - off * 0.55, ballCy + off * 0.65, sr, sr * 0.45);
  drawStar(ctx, ballCx + off * 0.55, ballCy + off * 0.65, sr, sr * 0.45);

  ctx.fillStyle = "#F8F9FC";
  ctx.textBaseline = "middle";
  ctx.fillText(text, ballCx + ballR + unit * 0.32, ballCy + 1);
  ctx.restore();
}

function drawCaptionBar(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  caption: string,
  series: string,
) {
  const clean = caption.trim();
  if (!clean) return;
  const barH = Math.max(46, Math.round(height * 0.12));
  const padX = Math.max(16, Math.round(width * 0.032));
  const fontSize = Math.max(15, Math.min(34, Math.round(barH * 0.42)));

  ctx.save();
  const grad = ctx.createLinearGradient(0, height - barH * 1.4, 0, height);
  grad.addColorStop(0, "rgba(10, 10, 12, 0)");
  grad.addColorStop(0.45, "rgba(10, 10, 12, 0.72)");
  grad.addColorStop(1, "rgba(10, 10, 12, 0.92)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, height - barH * 1.4, width, barH * 1.4);

  ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "middle";
  const maxTextW = width - padX * 2 - 90;
  let display = clean;
  while (display.length > 4 && ctx.measureText(display).width > maxTextW) {
    display = `${display.slice(0, -2)}…`;
  }
  const textY = height - barH * 0.48;
  ctx.fillText(display, padX, textY);

  if (series) {
    const tagSize = Math.max(11, Math.round(fontSize * 0.6));
    ctx.font = `700 ${tagSize}px ui-monospace, SFMono-Regular, monospace`;
    const tagW = ctx.measureText(series).width + 18;
    const tagH = Math.round(tagSize * 1.7);
    const tx = width - padX - tagW;
    const ty = textY - tagH / 2;
    ctx.fillStyle = "#FF850D";
    ctx.beginPath();
    ctx.roundRect(tx, ty, tagW, tagH, 6);
    ctx.fill();
    ctx.fillStyle = "#0F0F0F";
    ctx.fillText(series, tx + 9, textY + 0.5);
  }
  ctx.restore();
}

function renderComposition(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  opts: {
    rotation: number;
    flipH: boolean;
    flipV: boolean;
    zoom: number;
    crop: CropPreset;
    filters: FilterState;
    showCaption: boolean;
    caption: string;
    showWatermark: boolean;
    series: string;
    scale: number;
  },
): { width: number; height: number } {
  const quarterTurn = opts.rotation === 90 || opts.rotation === 270;
  const baseW = quarterTurn ? img.naturalHeight : img.naturalWidth;
  const baseH = quarterTurn ? img.naturalWidth : img.naturalHeight;

  const targetRatio = CROP_PRESETS.find((c) => c.id === opts.crop)?.ratio ?? null;
  let cropW = baseW;
  let cropH = baseH;
  if (targetRatio !== null) {
    const currentRatio = baseW / baseH;
    if (currentRatio > targetRatio) {
      cropW = Math.round(baseH * targetRatio);
    } else {
      cropH = Math.round(baseW / targetRatio);
    }
  }

  const maxEdge = 4096;
  let outW = Math.max(1, Math.round(cropW * opts.scale));
  let outH = Math.max(1, Math.round(cropH * opts.scale));
  if (outW > maxEdge || outH > maxEdge) {
    const ratio = maxEdge / Math.max(outW, outH);
    outW = Math.max(1, Math.round(outW * ratio));
    outH = Math.max(1, Math.round(outH * ratio));
  }

  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { width: outW, height: outH };

  ctx.clearRect(0, 0, outW, outH);
  ctx.save();
  ctx.filter = [
    `brightness(${opts.filters.brightness}%)`,
    `contrast(${opts.filters.contrast}%)`,
    `saturate(${opts.filters.saturate}%)`,
    `grayscale(${opts.filters.grayscale}%)`,
    `sepia(${opts.filters.sepia}%)`,
    opts.filters.blur > 0 ? `blur(${opts.filters.blur}px)` : "",
  ]
    .filter(Boolean)
    .join(" ");

  ctx.translate(outW / 2, outH / 2);
  ctx.scale(opts.flipH ? -1 : 1, opts.flipV ? -1 : 1);
  ctx.rotate((opts.rotation * Math.PI) / 180);

  const drawScale = Math.max(outW / baseW, outH / baseH) * opts.zoom;
  const drawW = img.naturalWidth * drawScale;
  const drawH = img.naturalHeight * drawScale;
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  if (opts.showCaption) {
    drawCaptionBar(ctx, outW, outH, opts.caption, opts.series);
  }
  if (opts.showWatermark) {
    drawFourStarWatermark(ctx, outW, outH);
  }

  return { width: outW, height: outH };
}

export function GalleryCanvasEditor({ item, onClose, onPublished }: GalleryCanvasEditorProps) {
  const idPrefix = useId();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [crop, setCrop] = useState<CropPreset>("original");
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [activePreset, setActivePreset] = useState("original");

  const [caption, setCaption] = useState(item.title);
  const [showCaption, setShowCaption] = useState(false);
  const [showWatermark, setShowWatermark] = useState(false);

  const [format, setFormat] = useState<OutputFormat>("image/webp");
  const [quality, setQuality] = useState(90);
  const [scale, setScale] = useState<number>(1);
  const [outputDims, setOutputDims] = useState<{ width: number; height: number } | null>(null);
  const [outputBytes, setOutputBytes] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const sourceUrl = item.kind === "video" ? item.thumbnailUrl : item.url;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    const onLoad = () => {
      if (!active) return;
      imageRef.current = img;
      setLoadError(null);
      setLoading(false);
    };
    const onError = () => {
      if (!active) return;
      setLoadError(
        "Impossible de charger cette image dans le canvas (CORS ou format non supporté).",
      );
      setLoading(false);
    };
    img.addEventListener("load", onLoad, { once: true });
    img.addEventListener("error", onError, { once: true });
    img.src = sourceUrl;
    return () => {
      active = false;
      img.removeEventListener("load", onLoad);
      img.removeEventListener("error", onError);
    };
  }, [sourceUrl]);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;
    const dims = renderComposition(canvas, img, {
      rotation,
      flipH,
      flipV,
      zoom,
      crop,
      filters,
      showCaption,
      caption,
      showWatermark,
      series: item.series,
      scale,
    });
    setOutputDims(dims);
  }, [
    rotation,
    flipH,
    flipV,
    zoom,
    crop,
    filters,
    showCaption,
    caption,
    showWatermark,
    item.series,
    scale,
  ]);

  useEffect(() => {
    if (!loading && !loadError) {
      redraw();
    }
  }, [loading, loadError, redraw]);

  useEffect(() => {
    if (loading || loadError || !outputDims) return;
    const timer = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        canvas.toBlob(
          (blob) => {
            setOutputBytes(blob ? blob.size : null);
          },
          format,
          format === "image/png" ? undefined : quality / 100,
        );
      } catch {
        setOutputBytes(null);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [loading, loadError, outputDims, format, quality]);

  const exportBlob = useCallback(async (): Promise<Blob> => {
    const canvas = canvasRef.current;
    if (!canvas) throw new Error("Canvas indisponible");
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Échec de l'export canvas"));
        },
        format,
        format === "image/png" ? undefined : quality / 100,
      );
    });
  }, [format, quality]);

  const handleReset = () => {
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setZoom(1);
    setCrop("original");
    setFilters(DEFAULT_FILTERS);
    setActivePreset("original");
    setCaption(item.title);
    setShowCaption(false);
    setShowWatermark(false);
    setScale(1);
    setQuality(90);
  };

  const handleDownload = async () => {
    setExporting(true);
    try {
      const blob = await exportBlob();
      const fmtMeta = FORMAT_OPTIONS.find((f) => f.id === format) ?? FORMAT_OPTIONS[1]!;
      const safeName = item.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeName || item.id}-studio.${fmtMeta.ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Export ${fmtMeta.label} téléchargé (${formatBytes(blob.size)})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur d'export");
    } finally {
      setExporting(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const blob = await exportBlob();
      const fmtMeta = FORMAT_OPTIONS.find((f) => f.id === format) ?? FORMAT_OPTIONS[1]!;
      const file = new File([blob], `${item.id}-studio.${fmtMeta.ext}`, { type: format });
      const form = new FormData();
      form.append("file", file);
      form.append("title", (caption.trim() || item.title).slice(0, 80));
      form.append("series", item.series || "DBZ");
      form.append("author", "Studio Canvas DBFR");
      form.append("tags", [...item.tags.slice(0, 4), "canvas-studio", fmtMeta.ext].join(", "));

      const res = await fetch("/api/gallery/upload", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !body.ok) {
        throw new Error(body.error || `HTTP ${res.status}`);
      }
      toast.success("Création publiée dans la galerie communautaire !");
      onPublished?.();
      onClose();
    } catch (err) {
      toast.error(`Publication impossible : ${err instanceof Error ? err.message : "erreur"}`);
    } finally {
      setPublishing(false);
    }
  };

  const formatMeta = FORMAT_OPTIONS.find((f) => f.id === format) ?? FORMAT_OPTIONS[1]!;

  return (
    <dialog
      open
      aria-modal="true"
      aria-label={`Studio Canvas : ${item.title}`}
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center bg-transparent p-3 text-white sm:p-5"
    >
      <button
        type="button"
        aria-label="Fermer le studio canvas"
        onClick={onClose}
        className="fixed inset-0 bg-black/85 backdrop-blur-xs"
      />
      <div className="relative z-10 flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#12100E] text-white shadow-2xl">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#FF850D]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-white sm:text-base">
              Studio Canvas &amp; Convertisseur
            </h2>
            <Badge variant="secondary">{item.series}</Badge>
            <span className="max-w-[260px] truncate text-xs text-white/60">{item.title}</span>
          </div>
          <div className="flex items-center gap-2">
            {outputDims && (
              <span className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1 font-mono text-xs text-white/80">
                {outputDims.width} × {outputDims.height} px
                {outputBytes !== null ? ` · ${formatBytes(outputBytes)}` : ""}
              </span>
            )}
            <Button variant="secondary" size="sm" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Réinitialiser
            </Button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le studio canvas"
              className="rounded-lg p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#FF850D]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Workspace */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Live Canvas Stage */}
          <div className="flex min-h-[300px] flex-col items-center justify-center bg-[#090807] p-4 sm:p-6">
            {loading ? (
              <div className="flex flex-col items-center gap-2 text-sm text-white/70">
                <Loader2 className="h-6 w-6 animate-spin text-[#FF850D]" aria-hidden="true" />
                <span>Chargement du média dans le canvas…</span>
              </div>
            ) : loadError ? (
              <div className="max-w-md space-y-3 rounded-xl border border-red-500/30 bg-red-950/30 p-4 text-center text-xs text-red-200">
                <p>{loadError}</p>
                <a
                  href={item.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF850D] px-3 py-1.5 font-bold text-[#0F0F0F]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Télécharger l&apos;original
                </a>
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                aria-label={`Aperçu canvas de ${item.title}`}
                className="max-h-[60vh] max-w-full rounded-xl border border-white/10 bg-black/40 object-contain shadow-xl"
              />
            )}
          </div>

          {/* Controls Sidebar */}
          <div className="flex flex-col gap-4 overflow-y-auto border-t border-white/10 bg-[#161311] p-4 lg:border-l lg:border-t-0">
            {/* Transforms */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white/85">
                <Crop className="h-3.5 w-3.5 text-[#FF850D]" aria-hidden="true" />
                <span>Transformation &amp; Recadrage</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 270) % 360)}
                  aria-label="Pivoter de -90 degrés"
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-xs text-white/90 hover:bg-white/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  -90°
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  aria-label="Pivoter de +90 degrés"
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-xs text-white/90 hover:bg-white/10"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  +90°
                </button>
                <button
                  type="button"
                  onClick={() => setFlipH((v) => !v)}
                  aria-label="Miroir horizontal"
                  aria-pressed={flipH}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs ${
                    flipH
                      ? "border-[#FF850D] bg-[#FF850D]/20 text-[#FF850D]"
                      : "border-white/15 bg-black/40 text-white/90 hover:bg-white/10"
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />H
                </button>
                <button
                  type="button"
                  onClick={() => setFlipV((v) => !v)}
                  aria-label="Miroir vertical"
                  aria-pressed={flipV}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs ${
                    flipV
                      ? "border-[#FF850D] bg-[#FF850D]/20 text-[#FF850D]"
                      : "border-white/15 bg-black/40 text-white/90 hover:bg-white/10"
                  }`}
                >
                  <FlipVertical2 className="h-3.5 w-3.5" aria-hidden="true" />V
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CROP_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setCrop(preset.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      crop === preset.id
                        ? "bg-[#FF850D] font-bold text-[#0F0F0F]"
                        : "border border-white/15 bg-black/40 text-white/80 hover:bg-white/10"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <label
                htmlFor={`${idPrefix}-zoom`}
                className="flex items-center justify-between text-xs text-white/75"
              >
                <span className="inline-flex items-center gap-1">
                  <ZoomIn className="h-3.5 w-3.5 text-[#FF850D]" aria-hidden="true" />
                  Zoom
                </span>
                <span className="font-mono text-white">{zoom.toFixed(2)}x</span>
              </label>
              <input
                id={`${idPrefix}-zoom`}
                type="range"
                min={1}
                max={2.5}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                aria-label="Zoom du canvas"
                className="w-full accent-[#FF850D]"
              />
            </section>

            {/* Dragon Ball Presets + Filter Sliders */}
            <section className="space-y-2.5 border-t border-white/10 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white/85">
                <Sliders className="h-3.5 w-3.5 text-[#FF850D]" aria-hidden="true" />
                <span>Filtres &amp; Préréglages Dragon Ball</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DB_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setFilters(preset.filters);
                      setActivePreset(preset.id);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      activePreset === preset.id
                        ? "bg-[#FF850D] font-bold text-[#0F0F0F]"
                        : "border border-white/15 bg-black/40 text-white/80 hover:bg-white/10"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {(
                [
                  { key: "brightness", label: "Luminosité", min: 50, max: 180, unit: "%" },
                  { key: "contrast", label: "Contraste", min: 50, max: 180, unit: "%" },
                  { key: "saturate", label: "Saturation", min: 0, max: 220, unit: "%" },
                  { key: "grayscale", label: "Noir & Blanc", min: 0, max: 100, unit: "%" },
                  { key: "sepia", label: "Sépia", min: 0, max: 100, unit: "%" },
                  { key: "blur", label: "Flou", min: 0, max: 8, unit: "px" },
                ] as const
              ).map(({ key, label, min, max, unit }) => (
                <div key={key} className="space-y-1">
                  <label
                    htmlFor={`${idPrefix}-${key}`}
                    className="flex items-center justify-between text-xs text-white/75"
                  >
                    <span>{label}</span>
                    <span className="font-mono text-white">
                      {filters[key]}
                      {unit}
                    </span>
                  </label>
                  <input
                    id={`${idPrefix}-${key}`}
                    type="range"
                    min={min}
                    max={max}
                    step={key === "blur" ? 0.5 : 1}
                    value={filters[key]}
                    onChange={(e) => {
                      setActivePreset("custom");
                      setFilters((prev) => ({ ...prev, [key]: Number(e.target.value) }));
                    }}
                    aria-label={label}
                    className="w-full accent-[#FF850D]"
                  />
                </div>
              ))}
            </section>

            {/* Caption & Watermark Overlay */}
            <section className="space-y-2.5 border-t border-white/10 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white/85">
                <Type className="h-3.5 w-3.5 text-[#FF850D]" aria-hidden="true" />
                <span>Légende &amp; Filigrane Toriyama</span>
              </div>
              <label htmlFor={`${idPrefix}-caption`} className="sr-only">
                Texte de légende sur le canvas
              </label>
              <input
                id={`${idPrefix}-caption`}
                type="text"
                value={caption}
                onChange={(e) => {
                  setCaption(e.target.value);
                  if (e.target.value.trim() && !showCaption) setShowCaption(true);
                }}
                placeholder="Légende sur l'image…"
                aria-label="Texte de légende sur le canvas"
                className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white placeholder:text-white/45 focus:border-[#FF850D] focus:outline-hidden"
              />
              <div className="flex flex-wrap gap-3 text-xs text-white/80">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={showCaption}
                    onChange={(e) => setShowCaption(e.target.checked)}
                    aria-label="Afficher la barre de légende"
                    className="accent-[#FF850D]"
                  />
                  <span>Barre de légende</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={showWatermark}
                    onChange={(e) => setShowWatermark(e.target.checked)}
                    aria-label="Afficher le badge Boule 4 étoiles"
                    className="accent-[#FF850D]"
                  />
                  <span>Badge 4 étoiles</span>
                </label>
              </div>
            </section>

            {/* Export & Format Conversion */}
            <section className="space-y-2.5 border-t border-white/10 pt-3">
              <div className="text-xs font-semibold text-white/85">
                Conversion de format &amp; Export
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormat(opt.id)}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      format === opt.id
                        ? "bg-[#FF850D] font-bold text-[#0F0F0F]"
                        : "border border-white/15 bg-black/40 text-white/80 hover:bg-white/10"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {SCALE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setScale(opt.value)}
                    className={`rounded-lg py-1 text-xs font-medium transition ${
                      scale === opt.value
                        ? "bg-white font-bold text-black"
                        : "border border-white/15 bg-black/40 text-white/80 hover:bg-white/10"
                    }`}
                  >
                    Échelle {opt.label}
                  </button>
                ))}
              </div>

              {format !== "image/png" && (
                <div className="space-y-1">
                  <label
                    htmlFor={`${idPrefix}-quality`}
                    className="flex items-center justify-between text-xs text-white/75"
                  >
                    <span>Qualité {formatMeta.label}</span>
                    <span className="font-mono text-white">{quality}%</span>
                  </label>
                  <input
                    id={`${idPrefix}-quality`}
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    aria-label="Qualité d'export"
                    className="w-full accent-[#FF850D]"
                  />
                </div>
              )}

              <div className="flex flex-col gap-2 pt-1">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={loading || Boolean(loadError) || exporting}
                  onClick={() => void handleDownload()}
                  className="w-full justify-center"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {exporting ? "Export…" : `Télécharger (${formatMeta.label})`}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={loading || Boolean(loadError) || publishing}
                  onClick={() => void handlePublish()}
                  className="w-full justify-center"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {publishing ? "Publication…" : "Publier dans la galerie"}
                </Button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </dialog>
  );
}
