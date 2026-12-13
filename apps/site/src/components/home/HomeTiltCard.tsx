"use client";

// SPDX-License-Identifier: Apache-2.0
import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

/**
 * Subtle 3D collector card tilt + holographic glare that follows the pointer.
 * Automatically inert on coarse pointers (touch) and under `prefers-reduced-motion`.
 */
export function HomeTiltCard({
  children,
  className = "",
  maxTilt = 6,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * (maxTilt * 2);
    const ry = (px - 0.5) * (maxTilt * 2);
    el.style.setProperty("--tilt-rx", `${rx.toFixed(2)}deg`);
    el.style.setProperty("--tilt-ry", `${ry.toFixed(2)}deg`);
    el.style.setProperty("--glare-x", `${Math.round(px * 100)}%`);
    el.style.setProperty("--glare-y", `${Math.round(py * 100)}%`);
    el.dataset.tilting = "true";
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.removeProperty("--tilt-rx");
    el.style.removeProperty("--tilt-ry");
    el.dataset.tilting = "false";
  };

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`home-tilt-card ${className}`}
    >
      {children}
    </div>
  );
}
