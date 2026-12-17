"use client";

import { useTranslations } from "next-intl";
import { Check, Move, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const PRESETS = [
  { key: "square", ratio: 1 },
  { key: "portrait", ratio: 3 / 4 },
  { key: "landscape", ratio: 4 / 3 },
  { key: "wide", ratio: 16 / 9 },
  { key: "original", ratio: 0 },
] as const;

type Preset = (typeof PRESETS)[number]["key"];

export function ImageCropDialog({
  file,
  defaultAspect,
  aspectBadges,
  onCancel,
  onConfirm,
}: {
  file: File;
  defaultAspect: "square" | "portrait" | "landscape" | "wide";
  aspectBadges?: Partial<Record<Preset, string>>;
  onCancel: () => void;
  onConfirm: (cropped: File) => void;
}) {
  const tUi = useTranslations("uiInline");
  const t = useTranslations("adminImageUpload");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [natural, setNatural] = useState({ width: 0, height: 0 });
  const [aspectKey, setAspectKey] = useState<Preset>(defaultAspect);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const measureViewport = useCallback(() => {
    const element = viewportRef.current;
    if (!element) return { width: 0, height: 0 };
    const { width, height } = element.getBoundingClientRect();
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
      setSize({ width, height });
      return { width, height };
    }
    return { width: 0, height: 0 };
  }, []);

  const aspect = useMemo(() => {
    const preset = PRESETS.find(({ key }) => key === aspectKey);
    if (preset && preset.ratio > 0) return preset.ratio;
    return natural.width > 0 && natural.height > 0 ? natural.width / natural.height : 1;
  }, [aspectKey, natural.height, natural.width]);

  // The object URL is an external resource: bind via state and revoke it on change.
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;

    // Seed the crop dimensions immediately. ResizeObserver's first callback can
    // be deferred while a native dialog enters the top layer, leaving finish()
    // with a zero-sized viewport even though the preview is visible.
    measureViewport();
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
        setSize({ width, height });
      }
    });
    observer.observe(element);

    const frame = requestAnimationFrame(measureViewport);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [aspect, measureViewport]);

  const fitScale =
    natural.width > 0 && natural.height > 0 && size.width > 0 && size.height > 0
      ? Math.min(size.width / natural.width, size.height / natural.height)
      : 0;
  const coverScale =
    natural.width > 0 && natural.height > 0 && size.width > 0 && size.height > 0
      ? Math.max(size.width / natural.width, size.height / natural.height)
      : 0;
  const coverZoom = fitScale > 0 ? Math.min(4, Math.max(1, coverScale / fitScale)) : 1;
  const imageWidth = natural.width * fitScale * zoom;
  const imageHeight = natural.height * fitScale * zoom;

  useEffect(() => {
    if (!natural.width || !size.width) return;
    const maxPanX = Math.max(0, (imageWidth - size.width) / 2);
    const maxPanY = Math.max(0, (imageHeight - size.height) / 2);
    setPan((current) => {
      const nextX = Math.max(-maxPanX, Math.min(maxPanX, current.x)) || 0;
      const nextY = Math.max(-maxPanY, Math.min(maxPanY, current.y)) || 0;
      return nextX === current.x && nextY === current.y ? current : { x: nextX, y: nextY };
    });
  }, [imageHeight, imageWidth, natural.width, size.height, size.width]);

  const finish = useCallback(() => {
    const image = imageRef.current;
    const canvas = document.createElement("canvas");
    const measuredSize = size.width > 0 && size.height > 0 ? size : measureViewport();
    if (
      !image ||
      !natural.width ||
      !natural.height ||
      !Number.isFinite(measuredSize.width) ||
      !Number.isFinite(measuredSize.height) ||
      measuredSize.width <= 0 ||
      measuredSize.height <= 0
    ) {
      setError(t("cropFailed"));
      return;
    }
    const vw = measuredSize.width;
    const vh = measuredSize.height;
    const currentFit = Math.min(vw / natural.width, vh / natural.height);
    const drawW = natural.width * currentFit * zoom;
    const drawH = natural.height * currentFit * zoom;
    const viewAspect = vw / vh;
    const maxOutput = 1600;
    const outW = viewAspect >= 1 ? maxOutput : Math.max(1, Math.round(maxOutput * viewAspect));
    const outH = viewAspect >= 1 ? Math.max(1, Math.round(maxOutput / viewAspect)) : maxOutput;
    canvas.width = outW;
    canvas.height = outH;
    const context = canvas.getContext("2d");
    if (!context) {
      setError(t("cropFailed"));
      return;
    }
    const k = outW / vw;
    const dx = ((vw - drawW) / 2 + pan.x) * k;
    const dy = ((vh - drawH) / 2 + pan.y) * k;
    const dw = drawW * k;
    const dh = drawH * k;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, dx, dy, dw, dh);
    const emitBlob = (blob: Blob | null) => {
      if (!blob) {
        setError(t("cropFailed"));
        return;
      }
      const mime = blob.type === "image/png" ? "image/png" : "image/webp";
      const ext = mime === "image/png" ? "png" : "webp";
      const name = `${file.name.replace(/\.[^.]+$/, "") || "image"}.${ext}`;
      onConfirm(new File([blob], name, { type: mime, lastModified: Date.now() }));
    };
    canvas.toBlob(
      (blob) => {
        if (blob) {
          emitBlob(blob);
          return;
        }
        canvas.toBlob((pngBlob) => emitBlob(pngBlob), "image/png");
      },
      "image/webp",
      0.92,
    );
  }, [file, measureViewport, natural, onConfirm, pan, size, t, zoom]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={t("cropTitle")}
      aria-modal="true"
      className="fixed inset-0 z-[95] m-0 flex h-full max-h-full w-full max-w-none flex-col items-center justify-center overflow-y-auto bg-black/80 p-4 text-white backdrop-blur-sm"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <section className="dbz-panel w-full max-w-2xl space-y-4 p-4 sm:p-6">
        <header className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-saiyan text-xl uppercase text-dbz-orange">{t("cropTitle")}</h2>
            <p className="mt-1 text-sm text-white/65">{t("cropHelp")}</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost px-2"
            aria-label={t("close")}
            onClick={onCancel}
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="flex flex-wrap gap-2" aria-label={t("cropAspect")}>
          {PRESETS.map(({ key }) => {
            const badge = aspectBadges?.[key];
            return (
              <button
                key={key}
                type="button"
                aria-pressed={aspectKey === key}
                onClick={() => {
                  setAspectKey(key);
                  setPan({ x: 0, y: 0 });
                  // The viewport ratio changes on the next commit: measure it once laid out.
                  requestAnimationFrame(measureViewport);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${aspectKey === key ? "border-dbz-orange bg-dbz-orange/15 text-dbz-orange" : "border-white/15 bg-white/5 text-white/70 hover:border-white/40"}`}
              >
                <span>{t(`aspect.${key}`)}</span>
                {badge && (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/90">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex min-h-[220px] items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/60 p-3">
          <div
            ref={viewportRef}
            className="relative touch-none overflow-hidden rounded-lg bg-dbz-bg ring-1 ring-white/25"
            style={{
              aspectRatio: String(aspect),
              height: aspect < 1 ? "min(46vh, 420px)" : undefined,
              width: aspect >= 1 ? "min(100%, 420px)" : "auto",
              maxWidth: "100%",
              maxHeight: "46vh",
            }}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              dragRef.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
            }}
            onPointerMove={(event) => {
              if (!dragRef.current) return;
              const maxPanX = Math.max(0, (imageWidth - size.width) / 2);
              const maxPanY = Math.max(0, (imageHeight - size.height) / 2);
              setPan({
                x: Math.max(
                  -maxPanX,
                  Math.min(maxPanX, dragRef.current.panX + event.clientX - dragRef.current.x),
                ),
                y: Math.max(
                  -maxPanY,
                  Math.min(maxPanY, dragRef.current.panY + event.clientY - dragRef.current.y),
                ),
              });
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            onPointerCancel={() => {
              dragRef.current = null;
            }}
          >
            {/* The image is positioned from its measured source dimensions so dragging maps directly to crop offsets. */}
            {previewUrl ? (
              <img
                ref={imageRef}
                src={previewUrl}
                alt={t("cropPreview")}
                draggable={false}
                onLoad={(event) => {
                  setError("");
                  setNatural({
                    width: event.currentTarget.naturalWidth,
                    height: event.currentTarget.naturalHeight,
                  });
                  requestAnimationFrame(measureViewport);
                }}
                onError={() => {
                  setError(t("cropFailed"));
                }}
                className="pointer-events-none absolute select-none"
                style={
                  imageWidth > 0 && imageHeight > 0
                    ? {
                        width: `${imageWidth}px`,
                        height: `${imageHeight}px`,
                        maxWidth: "none",
                        maxHeight: "none",
                        objectFit: "contain",
                        left: `calc(50% + ${pan.x}px)`,
                        top: `calc(50% + ${pan.y}px)`,
                        transform: "translate(-50%, -50%)",
                      }
                    : {
                        inset: 0,
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                      }
                }
              />
            ) : null}
            <div className="pointer-events-none absolute inset-0 border border-white/50" />
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-white/70">
          <span className="shrink-0">{t("zoom")}</span>
          <input
            type="range"
            min="1"
            max="4"
            step="0.01"
            value={zoom}
            aria-label={t("zoom")}
            className="w-full accent-[var(--color-dbz-orange)]"
            onChange={(event) => setZoom(Number(event.target.value))}
          />
          <span className="w-10 text-right font-mono">{zoom.toFixed(1)}×</span>
          <button
            type="button"
            onClick={() => {
              setZoom(Number(coverZoom.toFixed(2)));
              setPan({ x: 0, y: 0 });
            }}
            className="shrink-0 rounded border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-semibold text-white/80 hover:border-dbz-orange hover:text-dbz-orange"
          >
            {tUi("remplir_2p9htvk")}
          </button>
        </div>
        <p className="flex items-center gap-2 text-xs text-white/50">
          <Move className="size-4 shrink-0" />{" "}
          {t(file.type === "image/gif" ? "cropGifNote" : "cropDragHint")}
        </p>
        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}
        <footer className="flex flex-wrap justify-end gap-2 border-t border-white/10 pt-4">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {t("cancel")}
          </button>
          <button
            type="button"
            className="btn btn-ghost border-white/15"
            onClick={() => onConfirm(file)}
          >
            {t("aspect.original")}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!natural.width}
            onClick={finish}
          >
            <Check className="size-4" /> {t("cropAndUpload")}
          </button>
        </footer>
      </section>
    </dialog>
  );
}
