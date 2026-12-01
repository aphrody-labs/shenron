// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef } from "react";
import { mountShenronWebGpuRuntime, type GpuRuntimeManifest } from "@aphrody/shenron-engine";

/** Thin fullscreen WebGPU canvas mount: zero DOM HUD, zero SVG, 100% WGSL shaders & CDN textures. */
export function ShenronWebGpuCanvas({ manifest }: { manifest: GpuRuntimeManifest }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    let cleanup: (() => void) | null = null;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    };
    resize();
    window.addEventListener("resize", resize);

    void mountShenronWebGpuRuntime(canvas, manifest)
      .then((handle) => {
        if (!active) handle.dispose();
        else cleanup = () => handle.dispose();
      })
      .catch(() => {
        // Browser without WebGPU
      });

    return () => {
      active = false;
      window.removeEventListener("resize", resize);
      cleanup?.();
    };
  }, [manifest]);

  return <canvas ref={canvasRef} className="block h-[calc(100dvh-4rem)] w-full bg-black" />;
}
