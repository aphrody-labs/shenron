// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

interface CwImageCropperModalProps {
  open: boolean;
  file: File | null;
  /** Target output width in pixels (also defines locked aspect ratio). */
  outputWidth: number;
  /** Target output height in pixels (also defines locked aspect ratio). */
  outputHeight: number;
  title?: string;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

export function CwImageCropperModal({
  open,
  file,
  outputWidth,
  outputHeight,
  title,
  onCancel,
  onConfirm,
}: CwImageCropperModalProps) {
  const t = useTranslations("cardWarriors");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );

  // Preview viewport scaled cleanly inside modal while preserving exact aspect ratio
  const maxPrevW = 340;
  const maxPrevH = 300;
  const aspect = outputWidth / Math.max(1, outputHeight);
  const prevW = aspect >= maxPrevW / maxPrevH ? maxPrevW : Math.round(maxPrevH * aspect);
  const prevH = aspect >= maxPrevW / maxPrevH ? Math.round(maxPrevW / aspect) : maxPrevH;

  useEffect(() => {
    if (!open || !file) {
      setImgLoaded(false);
      setLoadError(false);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setLoadError(false);
      setImgLoaded(true);
    };
    img.onerror = () => {
      setLoadError(true);
      setImgLoaded(false);
    };
    img.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file, open]);

  // Repaint preview canvas whenever image, zoom, or pan offset updates
  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!open || !canvas || !img || !imgLoaded) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const coverScale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
    const drawW = img.naturalWidth * coverScale * zoom;
    const drawH = img.naturalHeight * coverScale * zoom;
    const dx = (canvas.width - drawW) / 2 + offset.x;
    const dy = (canvas.height - drawH) / 2 + offset.y;
    ctx.drawImage(img, dx, dy, drawW, drawH);

    // Subtle rule-of-thirds crop framing grid
    ctx.strokeStyle = "rgba(253, 224, 71, 0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, canvas.width - 1, canvas.height - 1);
    ctx.beginPath();
    ctx.moveTo(canvas.width / 3, 0);
    ctx.lineTo(canvas.width / 3, canvas.height);
    ctx.moveTo((canvas.width * 2) / 3, 0);
    ctx.lineTo((canvas.width * 2) / 3, canvas.height);
    ctx.moveTo(0, canvas.height / 3);
    ctx.lineTo(canvas.width, canvas.height / 3);
    ctx.moveTo(0, (canvas.height * 2) / 3);
    ctx.lineTo(canvas.width, (canvas.height * 2) / 3);
    ctx.stroke();
  }, [imgLoaded, offset, open, zoom]);

  if (!open || !file) return null;

  const handleConfirm = () => {
    const img = imgRef.current;
    if (!img || !imgLoaded) return;
    const outCanvas = document.createElement("canvas");
    outCanvas.width = outputWidth;
    outCanvas.height = outputHeight;
    const ctx = outCanvas.getContext("2d");
    if (!ctx) return;

    const scaleX = outputWidth / prevW;
    const scaleY = outputHeight / prevH;
    const coverScale = Math.max(outputWidth / img.naturalWidth, outputHeight / img.naturalHeight);
    const drawW = img.naturalWidth * coverScale * zoom;
    const drawH = img.naturalHeight * coverScale * zoom;
    const dx = (outputWidth - drawW) / 2 + offset.x * scaleX;
    const dy = (outputHeight - drawH) / 2 + offset.y * scaleY;

    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, outputWidth, outputHeight);
    ctx.drawImage(img, dx, dy, drawW, drawH);

    outCanvas.toBlob(
      (blob) => {
        if (!blob) return;
        const safeName = file.name.replace(/\.[^.]+$/, "") || "cropped";
        const outFile = new File([blob], `${safeName}.webp`, { type: "image/webp" });
        onConfirm(outFile);
      },
      "image/webp",
      0.9,
    );
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md space-y-4 rounded-2xl border border-amber-400/60 bg-slate-950 p-5 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-amber-300">{title ?? t("cropper.title")}</h3>
            <p className="text-[11px] text-slate-300">
              {t("cropper.dimensionsHint", { w: outputWidth, h: outputHeight })}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-white/20 px-2.5 py-1 text-xs font-bold text-slate-200"
          >
            {t("close")}
          </button>
        </div>

        {loadError ? (
          <p className="rounded-lg bg-rose-950/60 px-3 py-2 text-xs font-bold text-rose-200">
            {t("cropper.loadError")}
          </p>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <canvas
              ref={canvasRef}
              width={prevW}
              height={prevH}
              onPointerDown={(e) => {
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                dragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: offset.x,
                  origY: offset.y,
                };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                setOffset({
                  x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
                  y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
                });
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
              className="cursor-grab rounded-xl border-2 border-amber-400/70 touch-none active:cursor-grabbing"
              style={{ width: prevW, height: prevH }}
            />
            <label className="w-full space-y-1 text-xs font-bold text-slate-200">
              <div className="flex items-center justify-between">
                <span>{t("cropper.zoomLabel")}</span>
                <span className="font-mono text-amber-300">{`${zoom.toFixed(2)}×`}</span>
              </div>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </label>
            <p className="text-[10px] text-slate-400">{t("cropper.dragHint")}</p>
          </div>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setOffset({ x: 0, y: 0 })}
            className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-bold text-slate-200"
          >
            {t("cropper.centerBtn")}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-bold text-slate-200"
          >
            {t("close")}
          </button>
          <button
            type="button"
            disabled={!imgLoaded || loadError}
            onClick={handleConfirm}
            className="rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-amber-300 disabled:opacity-50"
          >
            {t("cropper.confirmBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}
