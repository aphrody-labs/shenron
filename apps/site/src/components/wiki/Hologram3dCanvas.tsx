"use client";
// SPDX-License-Identifier: Apache-2.0

/**
 * Hologram3dCanvas — Moteur 3D isométrique interactif (style Capsule Corp / Dragon Ball).
 *
 * Projette de véritables formes 3D (plans translucides, sphères filaires, cubes,
 * anneaux orbitaux, faisceaux d'énergie et particules) avec caméra libre
 * (rotation par glisser-déposer, zoom, auto-orbite, tri par profondeur Z).
 *
 * Chaque couple `(sceneKind, activeScaleMode.id)` génère une géométrie 3D
 * radicalement différente pour illustrer les infinités (∞), les projections 5-D/6-D
 * et la hiérarchie infinie de Takao Koyama (D₃ → … → D∞ → 1-A).
 */
import { useEffect, useRef, type MutableRefObject } from "react";
import { useTranslations } from "next-intl";
import {
  UNIVERSE_COUNT,
  type LocationScaleBlueprint,
  type LocationScaleMode,
} from "@/lib/location-cosmology";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ProjectedPoint {
  sx: number;
  sy: number;
  depth: number;
  scale: number;
}

export interface HologramCameraState {
  yaw: number;
  pitch: number;
  zoom: number;
  autoRotate: boolean;
  rotationSpeed?: number;
}

export function Hologram3dCanvas({
  blueprint,
  activeScaleMode,
  currentName,
  currentSlug,
  camera,
  onCameraChange,
  enableWheelZoom = false,
  className,
  liveCameraRef,
  selectedShapeId = null,
}: {
  blueprint: LocationScaleBlueprint;
  activeScaleMode: LocationScaleMode;
  currentName: string;
  currentSlug: string;
  camera: HologramCameraState;
  onCameraChange: (next: Partial<HologramCameraState>) => void;
  enableWheelZoom?: boolean;
  className?: string;
  liveCameraRef?: MutableRefObject<{ yaw: number; pitch: number; zoom: number }>;
  selectedShapeId?: string | null;
}) {
  const tGps = useTranslations("wiki.locationDetail.gps");
  const tHolo = useTranslations("wiki.locationDetail.gps.hologram");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const camRef = useRef(camera);
  camRef.current = camera;
  const liveAnglesRef = useRef({ yaw: camera.yaw, pitch: camera.pitch, zoom: camera.zoom });
  const renderStateRef = useRef({
    blueprint,
    activeScaleMode,
    currentName,
    currentSlug,
    tHolo,
    selectedShapeId,
  });
  renderStateRef.current = {
    blueprint,
    activeScaleMode,
    currentName,
    currentSlug,
    tHolo,
    selectedShapeId,
  };
  const liveCameraOutRef = useRef(liveCameraRef);
  liveCameraOutRef.current = liveCameraRef;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let time = 0;
    let currentYaw = camRef.current.yaw;
    let currentPitch = camRef.current.pitch;
    let currentZoom = camRef.current.zoom;
    let lastWidth = 0;
    let lastHeight = 0;

    const project = (
      p: Vec3,
      w: number,
      h: number,
      yaw: number,
      pitch: number,
      zoom: number,
    ): ProjectedPoint => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      // Rotation Y (yaw)
      const x1 = p.x * cy - p.z * sy;
      const z1 = p.x * sy + p.z * cy;
      // Rotation X (pitch)
      const y2 = p.y * cp - z1 * sp;
      const z2 = p.y * sp + z1 * cp;

      const scaleMult = renderStateRef.current.blueprint.visual?.scaleMultiplier ?? 1;
      const fov = 560 * zoom * scaleMult;
      const dist = 540;
      const factor = fov / Math.max(80, dist + z2);
      return {
        sx: w * 0.5 + x1 * factor,
        sy: h * 0.52 - y2 * factor,
        depth: z2,
        scale: factor,
      };
    };

    const drawPill = (
      sx: number,
      sy: number,
      text: string,
      color: string,
      bg: string,
      border: string,
    ) => {
      if (renderStateRef.current.blueprint.visual?.showLabels === false) return;
      ctx.save();
      ctx.font = "700 11px ui-sans-serif, system-ui, sans-serif";
      const metrics = ctx.measureText(text);
      const pw = metrics.width + 18;
      const ph = 22;
      const rx = sx - pw / 2;
      const ry = sy - ph / 2;
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(rx, ry, pw, ph, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, sx, sy + 0.5);
      ctx.restore();
    };

    type RenderCmd = { depth: number; draw: () => void };

    const addPlane3D = (
      cmds: RenderCmd[],
      center: Vec3,
      w3: number,
      d3: number,
      stroke: string,
      fill: string,
      gridLines: number,
      yaw: number,
      pitch: number,
      zoom: number,
      cw: number,
      ch: number,
      label?: string,
    ) => {
      const hw = w3 / 2;
      const hd = d3 / 2;
      const corners = [
        { x: center.x - hw, y: center.y, z: center.z - hd },
        { x: center.x + hw, y: center.y, z: center.z - hd },
        { x: center.x + hw, y: center.y, z: center.z + hd },
        { x: center.x - hw, y: center.y, z: center.z + hd },
      ].map((pt) => project(pt, cw, ch, yaw, pitch, zoom));

      const avgDepth = corners.reduce((acc, c) => acc + c.depth, 0) / 4;
      cmds.push({
        depth: avgDepth,
        draw: () => {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(corners[0]!.sx, corners[0]!.sy);
          for (let i = 1; i < 4; i++) ctx.lineTo(corners[i]!.sx, corners[i]!.sy);
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.6;
          ctx.stroke();

          if (gridLines > 0 && renderStateRef.current.blueprint.visual?.showGrid !== false) {
            ctx.strokeStyle = stroke;
            ctx.globalAlpha = 0.25;
            ctx.lineWidth = 0.9;
            for (let i = 1; i < gridLines; i++) {
              const t = i / gridLines;
              const a1 = project(
                { x: center.x - hw + w3 * t, y: center.y, z: center.z - hd },
                cw,
                ch,
                yaw,
                pitch,
                zoom,
              );
              const a2 = project(
                { x: center.x - hw + w3 * t, y: center.y, z: center.z + hd },
                cw,
                ch,
                yaw,
                pitch,
                zoom,
              );
              ctx.beginPath();
              ctx.moveTo(a1.sx, a1.sy);
              ctx.lineTo(a2.sx, a2.sy);
              ctx.stroke();

              const b1 = project(
                { x: center.x - hw, y: center.y, z: center.z - hd + d3 * t },
                cw,
                ch,
                yaw,
                pitch,
                zoom,
              );
              const b2 = project(
                { x: center.x + hw, y: center.y, z: center.z - hd + d3 * t },
                cw,
                ch,
                yaw,
                pitch,
                zoom,
              );
              ctx.beginPath();
              ctx.moveTo(b1.sx, b1.sy);
              ctx.lineTo(b2.sx, b2.sy);
              ctx.stroke();
            }
          }
          ctx.restore();

          if (label) {
            const pc = project(center, cw, ch, yaw, pitch, zoom);
            drawPill(pc.sx, pc.sy, label, "#f8fafc", "rgba(6, 10, 20, 0.88)", stroke);
          }
        },
      });
    };

    const addSphere3D = (
      cmds: RenderCmd[],
      center: Vec3,
      radius: number,
      stroke: string,
      fillGlow: string,
      yaw: number,
      pitch: number,
      zoom: number,
      cw: number,
      ch: number,
      label?: string,
      sublabel?: string,
      splitHemisphere = false,
    ) => {
      const pc = project(center, cw, ch, yaw, pitch, zoom);
      const rPx = radius * pc.scale;
      cmds.push({
        depth: pc.depth,
        draw: () => {
          ctx.save();
          const grad = ctx.createRadialGradient(
            pc.sx - rPx * 0.25,
            pc.sy - rPx * 0.25,
            rPx * 0.1,
            pc.sx,
            pc.sy,
            rPx,
          );
          grad.addColorStop(0, fillGlow);
          grad.addColorStop(1, "rgba(4, 8, 16, 0.22)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(pc.sx, pc.sy, rPx, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.8;
          ctx.stroke();

          // Méridiens & équateur filaires 3D
          ctx.globalAlpha = 0.42;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(
            pc.sx,
            pc.sy,
            rPx,
            Math.max(4, rPx * Math.abs(Math.sin(pitch)) * 0.85),
            0,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(pc.sx, pc.sy, Math.max(4, rPx * 0.45), rPx, 0, 0, Math.PI * 2);
          ctx.stroke();

          if (splitHemisphere) {
            ctx.globalAlpha = 0.9;
            ctx.strokeStyle = "#fbbf24";
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.ellipse(pc.sx, pc.sy, rPx, Math.max(4, rPx * 0.28), 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();

          if (label) {
            drawPill(
              pc.sx,
              pc.sy - (sublabel ? 8 : 0),
              label,
              "#ffffff",
              "rgba(6, 10, 20, 0.9)",
              stroke,
            );
          }
          if (sublabel) {
            drawPill(
              pc.sx,
              pc.sy + 17,
              sublabel,
              "#cbd5e1",
              "rgba(6, 10, 20, 0.86)",
              "rgba(255,255,255,0.2)",
            );
          }
        },
      });
    };

    const addCube3D = (
      cmds: RenderCmd[],
      center: Vec3,
      size: number,
      stroke: string,
      fill: string,
      yaw: number,
      pitch: number,
      zoom: number,
      cw: number,
      ch: number,
      label?: string,
    ) => {
      const h = size / 2;
      const pts = [
        { x: center.x - h, y: center.y - h, z: center.z - h },
        { x: center.x + h, y: center.y - h, z: center.z - h },
        { x: center.x + h, y: center.y + h, z: center.z - h },
        { x: center.x - h, y: center.y + h, z: center.z - h },
        { x: center.x - h, y: center.y - h, z: center.z + h },
        { x: center.x + h, y: center.y - h, z: center.z + h },
        { x: center.x + h, y: center.y + h, z: center.z + h },
        { x: center.x - h, y: center.y + h, z: center.z + h },
      ].map((pt) => project(pt, cw, ch, yaw, pitch, zoom));
      const edges = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0],
        [4, 5],
        [5, 6],
        [6, 7],
        [7, 4],
        [0, 4],
        [1, 5],
        [2, 6],
        [3, 7],
      ];
      const pc = project(center, cw, ch, yaw, pitch, zoom);
      cmds.push({
        depth: pc.depth,
        draw: () => {
          ctx.save();
          ctx.strokeStyle = stroke;
          ctx.fillStyle = fill;
          ctx.lineWidth = 1.6;
          for (const [a, b] of edges) {
            ctx.beginPath();
            ctx.moveTo(pts[a!]!.sx, pts[a!]!.sy);
            ctx.lineTo(pts[b!]!.sx, pts[b!]!.sy);
            ctx.stroke();
          }
          ctx.restore();
          if (label)
            drawPill(
              pc.sx,
              pc.sy - size * 0.45 * pc.scale - 14,
              label,
              "#6ee7b7",
              "rgba(6, 40, 30, 0.92)",
              stroke,
            );
        },
      });
    };

    const addBeam3D = (
      cmds: RenderCmd[],
      a: Vec3,
      b: Vec3,
      color: string,
      dashed: boolean,
      yaw: number,
      pitch: number,
      zoom: number,
      cw: number,
      ch: number,
      label?: string,
    ) => {
      const pa = project(a, cw, ch, yaw, pitch, zoom);
      const pb = project(b, cw, ch, yaw, pitch, zoom);
      cmds.push({
        depth: (pa.depth + pb.depth) / 2,
        draw: () => {
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.4;
          if (dashed) ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(pa.sx, pa.sy);
          ctx.lineTo(pb.sx, pb.sy);
          ctx.stroke();
          ctx.restore();
          if (label) {
            drawPill(
              (pa.sx + pb.sx) / 2,
              (pa.sy + pb.sy) / 2,
              label,
              "#fef08a",
              "rgba(40, 20, 4, 0.92)",
              color,
            );
          }
        },
      });
    };

    const addDragonBallBeacon = (
      cmds: RenderCmd[],
      pos: Vec3,
      label: string,
      yaw: number,
      pitch: number,
      zoom: number,
      cw: number,
      ch: number,
      t: number,
    ) => {
      const p = project(pos, cw, ch, yaw, pitch, zoom);
      cmds.push({
        depth: p.depth - 8,
        draw: () => {
          const pulse = 13 + Math.sin(t * 3.5) * 4;
          ctx.save();
          ctx.strokeStyle = "#fb923c";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          const g = ctx.createRadialGradient(p.sx - 3, p.sy - 3, 1, p.sx, p.sy, 10);
          g.addColorStop(0, "#fef08a");
          g.addColorStop(0.6, "#f97316");
          g.addColorStop(1, "#c2410c");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();

          drawPill(p.sx, p.sy - 24, `📍 ${label}`, "#ffffff", "#c2410c", "#fed7aa");
        },
      });
    };

    const hexToRgba = (hex: string, alpha: number): string => {
      const clean = hex.replace("#", "").trim();
      const full =
        clean.length === 3
          ? clean
              .split("")
              .map((c) => c + c)
              .join("")
          : clean;
      if (!/^[0-9a-fA-F]{6}$/.test(full)) return `rgba(56, 189, 248, ${alpha})`;
      const r = parseInt(full.slice(0, 2), 16);
      const g = parseInt(full.slice(2, 4), 16);
      const b = parseInt(full.slice(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };

    const addRing3D = (
      cmds: RenderCmd[],
      center: Vec3,
      radius: number,
      tiltX: number,
      stroke: string,
      yaw: number,
      pitch: number,
      zoom: number,
      cw: number,
      ch: number,
      label?: string,
    ) => {
      const segs = 40;
      const pts: ProjectedPoint[] = [];
      let avgDepth = 0;
      const ct = Math.cos(tiltX);
      const st = Math.sin(tiltX);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const lx = Math.cos(a) * radius;
        const lz = Math.sin(a) * radius;
        const ry = -lz * st;
        const rz = lz * ct;
        const pr = project(
          { x: center.x + lx, y: center.y + ry, z: center.z + rz },
          cw,
          ch,
          yaw,
          pitch,
          zoom,
        );
        pts.push(pr);
        avgDepth += pr.depth;
      }
      avgDepth /= pts.length;
      cmds.push({
        depth: avgDepth,
        draw: () => {
          ctx.save();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 2;
          ctx.beginPath();
          pts.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.sx, pt.sy);
            else ctx.lineTo(pt.sx, pt.sy);
          });
          ctx.stroke();
          ctx.restore();
          if (label) {
            const top = pts[Math.floor(segs / 4)] ?? pts[0]!;
            drawPill(top.sx, top.sy - 14, label, "#fef08a", "rgba(10, 14, 24, 0.9)", stroke);
          }
        },
      });
    };

    const addPyramid3D = (
      cmds: RenderCmd[],
      center: Vec3,
      radius: number,
      height: number,
      stroke: string,
      fill: string,
      yaw: number,
      pitch: number,
      zoom: number,
      cw: number,
      ch: number,
      label?: string,
    ) => {
      const apex = project(
        { x: center.x, y: center.y + height / 2, z: center.z },
        cw,
        ch,
        yaw,
        pitch,
        zoom,
      );
      const baseY = center.y - height / 2;
      const base = [
        { x: center.x - radius, y: baseY, z: center.z - radius },
        { x: center.x + radius, y: baseY, z: center.z - radius },
        { x: center.x + radius, y: baseY, z: center.z + radius },
        { x: center.x - radius, y: baseY, z: center.z + radius },
      ].map((pt) => project(pt, cw, ch, yaw, pitch, zoom));
      const pc = project(center, cw, ch, yaw, pitch, zoom);
      cmds.push({
        depth: pc.depth,
        draw: () => {
          ctx.save();
          ctx.fillStyle = fill;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(base[0]!.sx, base[0]!.sy);
          for (let i = 1; i < 4; i++) ctx.lineTo(base[i]!.sx, base[i]!.sy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          for (let i = 0; i < 4; i++) {
            const next = base[(i + 1) % 4]!;
            ctx.beginPath();
            ctx.moveTo(apex.sx, apex.sy);
            ctx.lineTo(base[i]!.sx, base[i]!.sy);
            ctx.lineTo(next.sx, next.sy);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
          if (label) {
            drawPill(apex.sx, apex.sy - 16, label, "#fde68a", "rgba(18, 12, 28, 0.92)", stroke);
          }
        },
      });
    };

    const addSelectionMarker = (
      cmds: RenderCmd[],
      pos: Vec3,
      yaw: number,
      pitch: number,
      zoom: number,
      cw: number,
      ch: number,
      t: number,
    ) => {
      const p = project(pos, cw, ch, yaw, pitch, zoom);
      cmds.push({
        depth: p.depth - 20,
        draw: () => {
          const pulse = 18 + Math.sin(t * 5) * 4;
          ctx.save();
          ctx.strokeStyle = "#facc15";
          ctx.lineWidth = 2.2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        },
      });
    };

    const renderFrame = () => {
      time += 0.016;
      const { blueprint, activeScaleMode, currentName, currentSlug, tHolo, selectedShapeId } =
        renderStateRef.current;
      const visual = blueprint.visual;
      const targetCam = camRef.current;
      if (targetCam.autoRotate && !dragRef.current) {
        currentYaw += targetCam.rotationSpeed ?? 0.0032;
      } else {
        currentYaw += (targetCam.yaw - currentYaw) * 0.22;
      }
      currentPitch += (targetCam.pitch - currentPitch) * 0.22;
      currentZoom += (targetCam.zoom - currentZoom) * 0.22;

      liveAnglesRef.current = { yaw: currentYaw, pitch: currentPitch, zoom: currentZoom };
      if (liveCameraOutRef.current) {
        liveCameraOutRef.current.current = {
          yaw: currentYaw,
          pitch: currentPitch,
          zoom: currentZoom,
        };
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cw = Math.max(320, Math.floor(rect.width));
      const ch = Math.max(260, Math.floor(rect.height));
      if (lastWidth !== cw * dpr || lastHeight !== ch * dpr) {
        lastWidth = cw * dpr;
        lastHeight = ch * dpr;
        canvas.width = lastWidth;
        canvas.height = lastHeight;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      // Fond holographique Capsule Corp / Dragon Radar
      const bgCenter =
        visual?.bgColor?.trim() ||
        (activeScaleMode.visualStyle === "low-outer" ? "#160829" : "#071422");
      const accentHex = visual?.accentColor?.trim() || activeScaleMode.colorHex;
      const bgGrad = ctx.createRadialGradient(
        cw * 0.5,
        ch * 0.45,
        20,
        cw * 0.5,
        ch * 0.5,
        cw * 0.7,
      );
      bgGrad.addColorStop(0, bgCenter);
      bgGrad.addColorStop(1, "#03050a");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Halo ambiant d'accent (configurable dans le Studio 3D)
      const glow = visual?.glowIntensity ?? 0.28;
      if (glow > 0.01) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.65, glow * 0.42);
        const halo = ctx.createRadialGradient(
          cw * 0.5,
          ch * 0.5,
          10,
          cw * 0.5,
          ch * 0.5,
          Math.min(cw, ch) * 0.48,
        );
        halo.addColorStop(0, accentHex);
        halo.addColorStop(1, "transparent");
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, cw, ch);
        ctx.restore();
      }

      // Particules holographiques d'ambiance
      const particleCount = Math.max(0, Math.min(80, Math.round(visual?.particleCount ?? 24)));
      if (particleCount > 0) {
        ctx.save();
        ctx.fillStyle = accentHex;
        for (let i = 0; i < particleCount; i++) {
          const px = (i * 97 + time * 14) % cw;
          const py = (i * 53 + Math.sin(time + i) * 18 + ch) % ch;
          ctx.globalAlpha = 0.18 + (i % 3) * 0.08;
          ctx.fillRect(px, py, 2, 2);
        }
        ctx.restore();
      }

      const cmds: RenderCmd[] = [];
      const kind = blueprint.sceneKind;
      const modeId = activeScaleMode.id;
      const geometryMode = blueprint.geometryMode ?? "preset";

      // Scène pré-construite (sautée uniquement si geometryMode === "custom")
      if (geometryMode !== "custom") {
        // 1) L'AUTRE MONDE & SOUS-ZONES
        if (kind.startsWith("afterlife-")) {
          if (modeId === "afterlife-koyama") {
            const stack = [
              {
                y: -125,
                label: tHolo("afterlifeKoyama.d3Living"),
                color: "#10b981",
                fill: "rgba(16,185,129,0.16)",
              },
              {
                y: -90,
                label: tHolo("afterlifeKoyama.d4Partition"),
                color: "#38bdf8",
                fill: "rgba(56,189,248,0.15)",
              },
              {
                y: -55,
                label: tHolo("afterlifeKoyama.d5Hierarchy"),
                color: "#60a5fa",
                fill: "rgba(96,165,250,0.15)",
              },
              {
                y: -20,
                label: tHolo("afterlifeKoyama.dnStack"),
                color: "#818cf8",
                fill: "rgba(129,140,248,0.16)",
              },
              {
                y: 15,
                label: tHolo("afterlifeKoyama.dInfinityPeak"),
                color: "#a78bfa",
                fill: "rgba(167,139,250,0.18)",
              },
            ];
            for (let i = 0; i < stack.length; i++) {
              const s = stack[i]!;
              addPlane3D(
                cmds,
                { x: 0, y: s.y, z: 0 },
                240 - i * 8,
                175 - i * 6,
                s.color,
                s.fill,
                5,
                currentYaw,
                currentPitch,
                currentZoom,
                cw,
                ch,
                s.label,
              );
            }
            addBeam3D(
              cmds,
              { x: 0, y: 18, z: 0 },
              { x: 0, y: 92, z: 0 },
              "#f59e0b",
              true,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("afterlifeKoyama.transcends"),
            );
            addSphere3D(
              cmds,
              { x: 0, y: 118, z: 0 },
              52,
              "#c084fc",
              "rgba(192,132,252,0.45)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("nameOneA", { name: currentName }),
              tHolo("afterlifeKoyama.beyondInfinity"),
            );
            addDragonBallBeacon(
              cmds,
              { x: 0, y: 118, z: 0 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          } else if (modeId === "afterlife-daizenshuu") {
            addPlane3D(
              cmds,
              { x: 0, y: -90, z: 0 },
              260,
              195,
              "#38bdf8",
              "rgba(56,189,248,0.18)",
              8,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("afterlifeDaizenshuu.flatPlane"),
            );
            addCube3D(
              cmds,
              { x: -85, y: -74, z: 45 },
              26,
              "#10b981",
              "rgba(16,185,129,0.25)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("human3d"),
            );
            addBeam3D(
              cmds,
              { x: -75, y: -85, z: -40 },
              { x: -75, y: 45, z: -40 },
              "#fbbf24",
              true,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
            );
            addBeam3D(
              cmds,
              { x: 75, y: -85, z: 40 },
              { x: 75, y: 45, z: 40 },
              "#fbbf24",
              true,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("afterlifeDaizenshuu.axis5d"),
            );
            addCube3D(
              cmds,
              { x: 0, y: 78, z: 0 },
              118,
              "#818cf8",
              "rgba(129,140,248,0.28)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
            );
            addSphere3D(
              cmds,
              { x: 0, y: 78, z: 0 },
              48,
              "#a5b4fc",
              "rgba(129,140,248,0.4)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("afterlifeDaizenshuu.volume5d"),
            );
            addDragonBallBeacon(
              cmds,
              { x: 0, y: 78, z: 0 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          } else {
            // Sobre : preuve des infinités Univers ∞ = Paradis ∞ = Enfer ∞ ⊂ Autre Monde ∞
            addPlane3D(
              cmds,
              { x: -135, y: -90, z: 0 },
              160,
              140,
              "#38bdf8",
              "rgba(56,189,248,0.14)",
              5,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
            );
            addSphere3D(
              cmds,
              { x: -135, y: -15, z: 0 },
              58,
              "#38bdf8",
              "rgba(56,189,248,0.35)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("afterlifeSober.mortalUniverse"),
              tHolo("afterlifeSober.source"),
            );
            addCube3D(
              cmds,
              { x: -135, y: -55, z: 48 },
              22,
              "#10b981",
              "rgba(16,185,129,0.25)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("afterlifeSober.earthHuman"),
            );

            addBeam3D(
              cmds,
              { x: -65, y: -15, z: 0 },
              { x: 35, y: 10, z: 0 },
              "#fbbf24",
              false,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("afterlifeSober.sizeInfinite"),
            );

            addSphere3D(
              cmds,
              { x: 125, y: 15, z: 0 },
              102,
              "#818cf8",
              "rgba(99,102,241,0.22)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
            );
            addSphere3D(
              cmds,
              { x: 125, y: 60, z: 0 },
              40,
              "#a5b4fc",
              "rgba(129,140,248,0.45)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("afterlifeSober.heavenInfinite"),
            );
            addSphere3D(
              cmds,
              { x: 125, y: -32, z: 0 },
              40,
              "#f87171",
              "rgba(239,68,68,0.38)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("afterlifeSober.hellInfinite"),
            );
            addDragonBallBeacon(
              cmds,
              { x: 125, y: 15, z: 0 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          }
        } else if (kind.startsWith("divine-")) {
          const isKaioshin = kind === "divine-kaioshin";
          if (modeId === "divine-koyama") {
            const stack = [
              { y: -120, label: tHolo("divineKoyama.d3Living"), color: "#10b981" },
              { y: -78, label: tHolo("divineKoyama.dnHierarchy"), color: "#38bdf8" },
              { y: -36, label: tHolo("divineKoyama.dInfinityPeak"), color: "#818cf8" },
            ];
            for (const s of stack)
              addPlane3D(
                cmds,
                { x: 0, y: s.y, z: 0 },
                220,
                165,
                s.color,
                "rgba(56,189,248,0.12)",
                4,
                currentYaw,
                currentPitch,
                currentZoom,
                cw,
                ch,
                s.label,
              );
            addBeam3D(
              cmds,
              { x: 0, y: -32, z: 0 },
              { x: 0, y: 42, z: 0 },
              "#f59e0b",
              true,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("divineKoyama.jump"),
            );
            addSphere3D(
              cmds,
              { x: -20, y: 78, z: 0 },
              54,
              "#c084fc",
              "rgba(192,132,252,0.35)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("divineKoyama.otherWorld"),
            );
            addSphere3D(
              cmds,
              { x: 115, y: 112, z: 25 },
              34,
              "#fbbf24",
              "rgba(245,158,11,0.48)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              "Kaiōshinkai (1-A+)",
            );
            addDragonBallBeacon(
              cmds,
              isKaioshin ? { x: 115, y: 112, z: 25 } : { x: -20, y: 78, z: 0 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          } else if (modeId === "divine-5d-6d") {
            addPlane3D(
              cmds,
              { x: 0, y: -110, z: 0 },
              250,
              185,
              "#10b981",
              "rgba(16,185,129,0.14)",
              5,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("divineStrata.stratum1"),
            );
            addPlane3D(
              cmds,
              { x: 0, y: -35, z: 0 },
              225,
              165,
              "#818cf8",
              "rgba(129,140,248,0.18)",
              5,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("divineStrata.stratum2"),
            );
            addPlane3D(
              cmds,
              { x: 0, y: 40, z: 0 },
              195,
              145,
              "#f59e0b",
              "rgba(245,158,11,0.18)",
              4,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("divineStrata.stratum3"),
            );
            addSphere3D(
              cmds,
              { x: 0, y: 112, z: 0 },
              38,
              "#fb923c",
              "rgba(249,115,22,0.48)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("divineStrata.stratum4"),
            );
            addDragonBallBeacon(
              cmds,
              { x: 0, y: 112, z: 0 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          } else {
            addSphere3D(
              cmds,
              { x: -40, y: 0, z: 0 },
              105,
              "#818cf8",
              "rgba(99,102,241,0.3)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("divineMacrocosm.macrocosm"),
              tHolo("divineMacrocosm.halves"),
              true,
            );
            addBeam3D(
              cmds,
              { x: 55, y: 35, z: 0 },
              { x: 125, y: 72, z: 20 },
              "#f59e0b",
              true,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
            );
            addSphere3D(
              cmds,
              { x: 145, y: 80, z: 25 },
              38,
              "#fbbf24",
              "rgba(245,158,11,0.45)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              "Kaiōshinkai",
              tHolo("divineMacrocosm.outerOrbit"),
            );
            addDragonBallBeacon(
              cmds,
              isKaioshin
                ? { x: 145, y: 80, z: 25 }
                : kind === "divine-beerus"
                  ? { x: 120, y: -30, z: 45 }
                  : { x: -40, y: 0, z: 0 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          }
        } else if (kind === "living-planet" || kind === "living-galaxies") {
          if (modeId === "high-3a-infinite") {
            addPlane3D(
              cmds,
              { x: 0, y: -70, z: 0 },
              320,
              260,
              "#fb923c",
              "rgba(249,115,22,0.1)",
              10,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
            );
            addSphere3D(
              cmds,
              { x: 0, y: 10, z: 0 },
              95,
              "#fb923c",
              "rgba(249,115,22,0.22)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("livingInfinite.infiniteSpace"),
              tHolo("livingInfinite.infiniteGalaxies"),
            );
            addCube3D(
              cmds,
              { x: -115, y: -52, z: 75 },
              20,
              "#10b981",
              "rgba(16,185,129,0.3)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("livingInfinite.finiteEarth"),
            );
            addDragonBallBeacon(
              cmds,
              { x: 0, y: 10, z: 0 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          } else if (modeId === "low-2c-spacetime") {
            addPlane3D(
              cmds,
              { x: 0, y: -85, z: 0 },
              240,
              180,
              "#38bdf8",
              "rgba(56,189,248,0.16)",
              6,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("livingSpacetime.space3d"),
            );
            addBeam3D(
              cmds,
              { x: 0, y: -85, z: 0 },
              { x: 0, y: 85, z: 0 },
              "#fbbf24",
              false,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("livingSpacetime.timeAxis"),
            );
            addPlane3D(
              cmds,
              { x: 0, y: 85, z: 0 },
              240,
              180,
              "#818cf8",
              "rgba(129,140,248,0.16)",
              6,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("livingSpacetime.otherWorldVeil"),
            );
            addDragonBallBeacon(
              cmds,
              { x: 65, y: 0, z: 30 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          } else {
            addSphere3D(
              cmds,
              { x: -125, y: -25, z: 20 },
              38,
              "#10b981",
              "rgba(16,185,129,0.4)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("livingPlanet.earth1g"),
              tHolo("livingPlanet.humans3d"),
            );
            addBeam3D(
              cmds,
              { x: -85, y: -20, z: 15 },
              { x: 75, y: 20, z: -15 },
              "#38bdf8",
              true,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("livingPlanet.lightYears"),
            );
            addSphere3D(
              cmds,
              { x: 115, y: 25, z: -20 },
              56,
              "#38bdf8",
              "rgba(56,189,248,0.38)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              currentName,
              blueprint.gravityLabel,
            );
            if (currentSlug === "planete-namek") {
              addSphere3D(
                cmds,
                { x: 165, y: 85, z: -45 },
                12,
                "#fef08a",
                "rgba(254,240,138,0.85)",
                currentYaw,
                currentPitch,
                currentZoom,
                cw,
                ch,
              );
              addSphere3D(
                cmds,
                { x: 70, y: 90, z: -30 },
                10,
                "#fef08a",
                "rgba(254,240,138,0.85)",
                currentYaw,
                currentPitch,
                currentZoom,
                cw,
                ch,
              );
              addSphere3D(
                cmds,
                { x: 150, y: 65, z: 35 },
                11,
                "#fef08a",
                "rgba(254,240,138,0.85)",
                currentYaw,
                currentPitch,
                currentZoom,
                cw,
                ch,
              );
            }
            addDragonBallBeacon(
              cmds,
              { x: 115, y: 25, z: -20 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          }
        } else if (kind === "multiverse-zeno" || kind === "multiverse-void") {
          if (modeId === "void-koyama") {
            addPlane3D(
              cmds,
              { x: 0, y: -115, z: 0 },
              240,
              180,
              "#38bdf8",
              "rgba(56,189,248,0.14)",
              5,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("multiverseKoyama.infiniteHierarchies"),
            );
            addBeam3D(
              cmds,
              { x: 0, y: -105, z: 0 },
              { x: 0, y: 40, z: 0 },
              "#c084fc",
              true,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("multiverseKoyama.outsideRealities", { universes: UNIVERSE_COUNT }),
            );
            addSphere3D(
              cmds,
              { x: 0, y: 78, z: 0 },
              58,
              "#e879f9",
              "rgba(232,121,249,0.45)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              currentName,
              tHolo("multiverseKoyama.peakVoid"),
            );
            addDragonBallBeacon(
              cmds,
              { x: 0, y: 78, z: 0 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          } else if (kind === "multiverse-zeno") {
            addSphere3D(
              cmds,
              { x: 0, y: 98, z: 0 },
              48,
              "#e9d5ff",
              "rgba(168,85,247,0.5)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("multiverse.zenoPalace"),
            );
            for (let i = 0; i < UNIVERSE_COUNT; i++) {
              const ang = (i / UNIVERSE_COUNT) * Math.PI * 2 + time * 0.25;
              const r = 135;
              const px = Math.cos(ang) * r;
              const pz = Math.sin(ang) * r;
              const isU7 = i === 6;
              addSphere3D(
                cmds,
                { x: px, y: -45, z: pz },
                isU7 ? 20 : 15,
                isU7 ? "#10b981" : "#c084fc",
                isU7 ? "rgba(16,185,129,0.45)" : "rgba(192,132,252,0.3)",
                currentYaw,
                currentPitch,
                currentZoom,
                cw,
                ch,
                isU7 ? tHolo("multiverse.u7Earth") : `U${i + 1}`,
              );
            }
            addDragonBallBeacon(
              cmds,
              { x: 0, y: 98, z: 0 },
              tHolo("multiverse.zenoPalace"),
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          } else {
            addSphere3D(
              cmds,
              { x: -135, y: -30, z: 20 },
              48,
              "#818cf8",
              "rgba(129,140,248,0.28)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("multiverse.twelveUniverses"),
              tHolo("multiverse.timeSpace"),
            );
            addPlane3D(
              cmds,
              { x: 75, y: -25, z: 0 },
              175,
              175,
              "#e879f9",
              "rgba(168,85,247,0.2)",
              6,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("multiverse.arena"),
            );
            addBeam3D(
              cmds,
              { x: 75, y: -25, z: 0 },
              { x: 75, y: 55, z: 0 },
              "#c084fc",
              false,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("multiverse.timePillar"),
            );
            addDragonBallBeacon(
              cmds,
              { x: 75, y: 35, z: 0 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          }
        } else if (
          kind === "pocket-makai" ||
          kind === "pocket-time-chamber" ||
          kind.startsWith("pocket-")
        ) {
          if (modeId === "rymus-koyama") {
            addPlane3D(
              cmds,
              { x: 0, y: -110, z: 0 },
              240,
              175,
              "#818cf8",
              "rgba(129,140,248,0.16)",
              5,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("pocket.outerMacrocosms", { universes: UNIVERSE_COUNT }),
            );
            addSphere3D(
              cmds,
              { x: 0, y: 65, z: 0 },
              64,
              "#f43f5e",
              "rgba(244,63,94,0.42)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("pocket.primordialMakai"),
              tHolo("pocket.rymusOrigin"),
            );
            addDragonBallBeacon(
              cmds,
              { x: 0, y: 65, z: 0 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          } else {
            addCube3D(
              cmds,
              { x: -120, y: -20, z: 0 },
              68,
              "#10b981",
              "rgba(16,185,129,0.22)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("pocket.plane3d"),
            );
            addBeam3D(
              cmds,
              { x: -70, y: -10, z: 0 },
              { x: 35, y: 10, z: 0 },
              "#f43f5e",
              true,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              kind === "pocket-time-chamber" ? tHolo("pocket.door365") : tHolo("pocket.sealRift"),
            );
            addPlane3D(
              cmds,
              { x: 110, y: -40, z: 0 },
              170,
              150,
              "#f43f5e",
              "rgba(244,63,94,0.18)",
              6,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
            );
            addSphere3D(
              cmds,
              { x: 110, y: 25, z: 0 },
              62,
              "#fb7185",
              "rgba(244,63,94,0.34)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              currentName,
              blueprint.gravityLabel,
            );
            addDragonBallBeacon(
              cmds,
              { x: 110, y: 25, z: 0 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          }
        } else if (kind === "other-universe") {
          addSphere3D(
            cmds,
            { x: -125, y: 0, z: 0 },
            76,
            "#10b981",
            "rgba(16,185,129,0.3)",
            currentYaw,
            currentPitch,
            currentZoom,
            cw,
            ch,
            tHolo("otherUniverse.universe7"),
            tHolo("otherUniverse.earth3d"),
          );
          addPlane3D(
            cmds,
            { x: 0, y: 0, z: 0 },
            12,
            185,
            "#06b6d4",
            "rgba(6,182,212,0.45)",
            0,
            currentYaw,
            currentPitch,
            currentZoom,
            cw,
            ch,
            tHolo("otherUniverse.wall"),
          );
          addSphere3D(
            cmds,
            { x: 125, y: 0, z: 0 },
            76,
            "#06b6d4",
            "rgba(6,182,212,0.35)",
            currentYaw,
            currentPitch,
            currentZoom,
            cw,
            ch,
            tHolo("otherUniverse.universe6"),
            currentName,
          );
          addDragonBallBeacon(
            cmds,
            { x: 125, y: 0, z: 0 },
            currentName,
            currentYaw,
            currentPitch,
            currentZoom,
            cw,
            ch,
            time,
          );
        } else if (kind === "terrestrial-vertical") {
          addPlane3D(
            cmds,
            { x: 0, y: -115, z: 0 },
            210,
            165,
            "#10b981",
            "rgba(16,185,129,0.2)",
            5,
            currentYaw,
            currentPitch,
            currentZoom,
            cw,
            ch,
            tHolo("vertical.ground"),
          );
          addBeam3D(
            cmds,
            { x: 0, y: -115, z: 0 },
            { x: 0, y: 5, z: 0 },
            "#34d399",
            false,
            currentYaw,
            currentPitch,
            currentZoom,
            cw,
            ch,
          );
          addSphere3D(
            cmds,
            { x: 0, y: 5, z: 0 },
            24,
            "#10b981",
            "rgba(16,185,129,0.45)",
            currentYaw,
            currentPitch,
            currentZoom,
            cw,
            ch,
            tHolo("vertical.karinTower"),
          );
          addBeam3D(
            cmds,
            { x: 0, y: 28, z: 0 },
            { x: 0, y: 95, z: 0 },
            "#ef4444",
            false,
            currentYaw,
            currentPitch,
            currentZoom,
            cw,
            ch,
            "Nyoibō",
          );
          addPlane3D(
            cmds,
            { x: 0, y: 100, z: 0 },
            135,
            110,
            "#5eead4",
            "rgba(20,184,166,0.28)",
            4,
            currentYaw,
            currentPitch,
            currentZoom,
            cw,
            ch,
            tHolo("vertical.lookout"),
          );
          addDragonBallBeacon(
            cmds,
            currentSlug === "sanctuaire-de-dieu" ? { x: 0, y: 100, z: 0 } : { x: 0, y: 5, z: 0 },
            currentName,
            currentYaw,
            currentPitch,
            currentZoom,
            cw,
            ch,
            time,
          );
        } else {
          // Terrestre local (1:1 Humain vs Terrain vs Globe)
          if (modeId === "planet-anchor") {
            addSphere3D(
              cmds,
              { x: 0, y: 0, z: 0 },
              95,
              "#38bdf8",
              "rgba(14,165,233,0.35)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("terrestrial.planetEarth"),
              tHolo("terrestrial.northGalaxy"),
            );
            addDragonBallBeacon(
              cmds,
              { x: 25, y: 35, z: 80 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          } else {
            addPlane3D(
              cmds,
              { x: 0, y: -55, z: 0 },
              260,
              200,
              "#10b981",
              "rgba(16,185,129,0.16)",
              6,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
            );
            addCube3D(
              cmds,
              { x: -95, y: -32, z: 35 },
              38,
              "#10b981",
              "rgba(16,185,129,0.28)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              tHolo("terrestrial.humanScale"),
            );
            addCube3D(
              cmds,
              { x: 65, y: -10, z: -20 },
              74,
              activeScaleMode.colorHex,
              "rgba(249,115,22,0.25)",
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
            );
            addDragonBallBeacon(
              cmds,
              { x: 65, y: 20, z: -20 },
              currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          }
        }
      } // fin geometryMode !== "custom"

      // Formes géométriques 3D personnalisées (mode "overlay" ou "custom")
      if (
        (geometryMode === "custom" || geometryMode === "overlay") &&
        blueprint.customShapes &&
        blueprint.customShapes.length > 0
      ) {
        for (const shape of blueprint.customShapes) {
          if (shape.visible === false) continue;
          const isSelected = Boolean(selectedShapeId && shape.id === selectedShapeId);
          const stroke = isSelected ? "#facc15" : shape.color || "#38bdf8";
          const alpha = Math.max(0.02, Math.min(0.65, shape.fillOpacity ?? 0.2));
          const fill = hexToRgba(shape.color || "#38bdf8", alpha);
          const center: Vec3 = { x: shape.x, y: shape.y, z: shape.z };

          if (shape.type === "sphere") {
            addSphere3D(
              cmds,
              center,
              shape.radius ?? 55,
              stroke,
              fill,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              shape.label || undefined,
            );
          } else if (shape.type === "plane") {
            addPlane3D(
              cmds,
              center,
              shape.width ?? 160,
              shape.depth ?? 160,
              stroke,
              fill,
              shape.gridLines ?? 6,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              shape.label || undefined,
            );
          } else if (shape.type === "cube") {
            addCube3D(
              cmds,
              center,
              shape.width ?? 70,
              stroke,
              fill,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              shape.label || undefined,
            );
          } else if (shape.type === "ring") {
            addRing3D(
              cmds,
              center,
              shape.radius ?? 110,
              shape.tiltX ?? 0.2,
              stroke,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              shape.label || undefined,
            );
          } else if (shape.type === "pyramid") {
            addPyramid3D(
              cmds,
              center,
              shape.radius ?? 50,
              shape.height ?? 75,
              stroke,
              fill,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              shape.label || undefined,
            );
          } else if (shape.type === "beam") {
            addBeam3D(
              cmds,
              center,
              { x: shape.x2 ?? shape.x, y: shape.y2 ?? shape.y + 90, z: shape.z2 ?? shape.z },
              stroke,
              Boolean(shape.dashed),
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              shape.label || undefined,
            );
          } else if (shape.type === "beacon") {
            addDragonBallBeacon(
              cmds,
              center,
              shape.label || currentName,
              currentYaw,
              currentPitch,
              currentZoom,
              cw,
              ch,
              time,
            );
          }

          if (isSelected) {
            addSelectionMarker(cmds, center, currentYaw, currentPitch, currentZoom, cw, ch, time);
          }
        }
      }

      // Tri du plus loin (depth grand) au plus proche (depth petit)
      cmds.sort((a, b) => b.depth - a.depth);
      for (const cmd of cmds) cmd.draw();

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={tGps("canvasLabel", { name: currentName })}
      className={
        className ??
        "h-[345px] w-full cursor-grab select-none touch-none active:cursor-grabbing sm:h-[415px]"
      }
      onPointerDown={(e) => {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic events.
        }
        const live = liveAnglesRef.current;
        dragRef.current = {
          x: e.clientX,
          y: e.clientY,
          yaw: live.yaw,
          pitch: live.pitch,
        };
        if (camera.autoRotate) {
          onCameraChange({ yaw: live.yaw, pitch: live.pitch, autoRotate: false });
        }
      }}
      onPointerMove={(e) => {
        if (!dragRef.current) return;
        const dx = e.clientX - dragRef.current.x;
        const dy = e.clientY - dragRef.current.y;
        onCameraChange({
          yaw: dragRef.current.yaw + dx * 0.008,
          pitch: Math.max(-1.15, Math.min(1.15, dragRef.current.pitch + dy * 0.006)),
        });
      }}
      onPointerUp={(e) => {
        dragRef.current = null;
        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore.
        }
      }}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      onWheel={
        enableWheelZoom
          ? (e) => {
              e.preventDefault();
              const delta = e.deltaY > 0 ? -0.08 : 0.08;
              const nextZoom = Math.max(
                0.55,
                Math.min(2.2, Number((liveAnglesRef.current.zoom + delta).toFixed(2))),
              );
              onCameraChange({ zoom: nextZoom });
            }
          : undefined
      }
    />
  );
}
