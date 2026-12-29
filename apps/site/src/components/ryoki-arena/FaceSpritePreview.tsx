// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef } from "react";
import { drawFacePreview, subscribeAssetLoad } from "@/lib/ryoki-arena/pixel-renderer";

interface FaceSpritePreviewProps {
  faceId: number;
  skinColor: string;
  irisColor: string;
  size?: number;
  className?: string;
}

export function FaceSpritePreview({
  faceId,
  skinColor,
  irisColor,
  size = 44,
  className = "",
}: FaceSpritePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const paint = () => {
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      drawFacePreview(ctx, c.width, faceId, skinColor, irisColor);
    };
    paint();
    return subscribeAssetLoad(paint);
  }, [faceId, skinColor, irisColor]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`ra-pixel-canvas shrink-0 rounded-md border border-white/30 bg-slate-950 ${className}`}
    />
  );
}
