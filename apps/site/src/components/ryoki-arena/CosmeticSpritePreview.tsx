// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef } from "react";
import { drawCosmeticPreview, subscribeAssetLoad } from "@/lib/ryoki-arena/pixel-renderer";
import type { CosmeticSlot } from "@/lib/ryoki-arena/types";

interface CosmeticSpritePreviewProps {
  slot: CosmeticSlot;
  styleKey: string;
  primaryColor: string;
  secondaryColor?: string;
  size?: number;
  className?: string;
  /** Render wearable items & auras in crisp white for high contrast visibility (default true). */
  whitePreview?: boolean;
}

export function CosmeticSpritePreview({
  slot,
  styleKey,
  primaryColor,
  secondaryColor,
  size = 64,
  className = "",
  whitePreview = true,
}: CosmeticSpritePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const isAnimated = slot === "aura" || slot === "ki_color";
    let raf = 0;
    const start = performance.now();

    const paint = (timeSec: number) => {
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      drawCosmeticPreview(
        ctx,
        c.width,
        slot,
        styleKey,
        primaryColor,
        secondaryColor,
        timeSec,
        whitePreview,
      );
    };

    paint(0.4);
    const unsub = subscribeAssetLoad(() => paint(0.4));

    if (isAnimated) {
      const loop = (now: number) => {
        paint((now - start) / 1000);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }

    return () => {
      unsub();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [slot, styleKey, primaryColor, secondaryColor, whitePreview]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`ra-pixel-canvas shrink-0 rounded-lg border-2 border-white/60 bg-slate-950 ${className}`}
    />
  );
}
