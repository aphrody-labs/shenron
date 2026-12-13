// SPDX-License-Identifier: Apache-2.0
"use client";

import { useRef, useState, type PointerEvent } from "react";
import { useTranslations } from "next-intl";
import { Crop, ExternalLink, RotateCcw, Scissors } from "lucide-react";
import { clamp01 } from "@/lib/lens-hash";
import type { LensCropBox } from "@/lib/lens-types";

export interface LensCropOverlayProps {
  previewUrl: string;
  approvedSrcUrl: string | null;
  crop: LensCropBox | null;
  onCropChange: (crop: LensCropBox | null) => void;
  onApplyCrop: () => void;
  loading: boolean;
}

interface DragState {
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

export function LensCropOverlay({
  previewUrl,
  approvedSrcUrl,
  crop,
  onCropChange,
  onApplyCrop,
  loading,
}: LensCropOverlayProps) {
  const t = useTranslations("lens");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  function pointFromEvent(event: PointerEvent<HTMLDivElement>): { x: number; y: number } {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    return {
      x: clamp01((event.clientX - rect.left) / rect.width),
      y: clamp01((event.clientY - rect.top) / rect.height),
    };
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const pt = pointFromEvent(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag) return;
    const pt = pointFromEvent(event);
    setDrag((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!drag) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const x = Math.min(drag.startX, drag.curX);
    const y = Math.min(drag.startY, drag.curY);
    const w = Math.abs(drag.curX - drag.startX);
    const h = Math.abs(drag.curY - drag.startY);
    setDrag(null);
    if (w >= 0.04 && h >= 0.04) {
      onCropChange({
        x: Number(x.toFixed(4)),
        y: Number(y.toFixed(4)),
        w: Number(w.toFixed(4)),
        h: Number(h.toFixed(4)),
      });
    }
  }

  const activeBox: LensCropBox | null = drag
    ? {
        x: Math.min(drag.startX, drag.curX),
        y: Math.min(drag.startY, drag.curY),
        w: Math.max(0.01, Math.abs(drag.curX - drag.startX)),
        h: Math.max(0.01, Math.abs(drag.curY - drag.startY)),
      }
    : crop;

  const cropApiUrl =
    approvedSrcUrl && activeBox
      ? `/api/assets/crop?src=${encodeURIComponent(approvedSrcUrl)}&x=${activeBox.x}&y=${activeBox.y}&w=${activeBox.w}&h=${activeBox.h}&style=panel`
      : approvedSrcUrl
        ? `/api/assets/crop?src=${encodeURIComponent(approvedSrcUrl)}&x=0&y=0&w=1&h=1&style=panel`
        : null;

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        role="application"
        aria-label={t("cropSurfaceAria")}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setDrag(null)}
        className="scouter-hud relative select-none overflow-hidden rounded-xl border border-border bg-black/80 touch-none cursor-crosshair"
      >
        <img
          src={previewUrl}
          alt={t("previewAlt")}
          draggable={false}
          className="block max-h-[380px] w-full object-contain"
        />

        {activeBox && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-black/45"
              style={{
                clipPath: `polygon(
                  0% 0%, 100% 0%, 100% 100%, 0% 100%,
                  0% ${activeBox.y * 100}%,
                  ${activeBox.x * 100}% ${activeBox.y * 100}%,
                  ${activeBox.x * 100}% ${(activeBox.y + activeBox.h) * 100}%,
                  ${(activeBox.x + activeBox.w) * 100}% ${(activeBox.y + activeBox.h) * 100}%,
                  ${(activeBox.x + activeBox.w) * 100}% ${activeBox.y * 100}%,
                  0% ${activeBox.y * 100}%
                )`,
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute border-2 border-primary shadow-[0_0_0_1px_rgba(0,0,0,0.65)]"
              style={{
                left: `${activeBox.x * 100}%`,
                top: `${activeBox.y * 100}%`,
                width: `${activeBox.w * 100}%`,
                height: `${activeBox.h * 100}%`,
              }}
            >
              <span className="absolute -top-1 -left-1 h-3 w-3 border-t-2 border-l-2 border-white" />
              <span className="absolute -top-1 -right-1 h-3 w-3 border-t-2 border-r-2 border-white" />
              <span className="absolute -bottom-1 -left-1 h-3 w-3 border-b-2 border-l-2 border-white" />
              <span className="absolute -bottom-1 -right-1 h-3 w-3 border-b-2 border-r-2 border-white" />
            </div>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{t("cropInstructions")}</span>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => onCropChange({ x: 0.15, y: 0.1, w: 0.7, h: 0.7 })}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 font-semibold text-foreground transition hover:bg-muted disabled:opacity-50"
          >
            <Crop className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {t("cropPresetCenter")}
          </button>

          {crop && (
            <button
              type="button"
              disabled={loading}
              onClick={() => onCropChange(null)}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 font-semibold text-foreground transition hover:bg-muted disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {t("cropReset")}
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={onApplyCrop}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 py-1 font-bold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
            {t("cropAnalyzeBtn")}
          </button>

          {cropApiUrl && (
            <a
              href={cropApiUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 font-mono text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              {t("cropSvgLink")}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
