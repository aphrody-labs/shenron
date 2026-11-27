// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef } from "react";
import { drawCharacterSprite, type AnimState, type CharacterDefinition } from "./sprite-loader";

export function SpritePreviewCanvas({
  character,
  anim = "idle",
  formLevel = 0,
  width = 112,
  height = 112,
}: {
  character: CharacterDefinition;
  anim?: AnimState;
  formLevel?: number;
  width?: number;
  height?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, width, height);
      drawCharacterSprite(ctx, {
        character,
        x: width / 2,
        y: height - 14,
        facing: 1,
        anim,
        animTime: t,
        formLevel,
        guarding: anim === "block",
        scale: 1.5,
      });
      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [character, anim, formLevel, width, height]);

  return <canvas ref={ref} width={width} height={height} className="block" />;
}
