// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef } from "react";
import { HUB_BG_URL } from "@/lib/ryoki-arena/asset-manifest";
import {
  ASSIST_BY_ID,
  DEFAULT_APPEARANCE,
  DEFAULT_TRANSFORMATION,
  auraElementalEffectInfo,
} from "@/lib/ryoki-arena/catalog";
import {
  drawKiBlastSprite,
  drawPixelFighter,
  drawVfxSprite,
  preloadDragonPixelAssets,
  subscribeAssetLoad,
} from "@/lib/ryoki-arena/pixel-renderer";
import type {
  AppearanceConfig,
  AssistId,
  FighterAnimState,
  SpecialTechId,
  TransformationConfig,
  UltimateTechId,
  WeaponId,
} from "@/lib/ryoki-arena/types";

export type AttackDemoSelection =
  | { kind: "special"; id: SpecialTechId }
  | { kind: "ultimate"; id: UltimateTechId }
  | { kind: "assist"; id: AssistId };

interface AttackPreviewCanvasProps {
  selection: AttackDemoSelection;
  appearance: AppearanceConfig;
  transformation: TransformationConfig;
  weapon: WeaponId;
  className?: string;
}

const DUMMY_APPEARANCE: AppearanceConfig = {
  ...DEFAULT_APPEARANCE,
  fighterName: "Cible",
  faceStyle: 0,
  skinColor: "#e2e8f0",
  irisColor: "#ef4444",
  hairStyle: "spiky_base",
  hairColor: "#334155",
  topStyle: "gi_turtle",
  topColor: "#475569",
  bottomStyle: "pants_gi",
  bottomColor: "#334155",
  bootsStyle: "boots_classic",
  bootsColor: "#1e293b",
  auraStyle: "aura_ki",
  auraColor: "#64748b",
  kiBlastColor: "#94a3b8",
};

export function AttackPreviewCanvas({
  selection,
  appearance,
  transformation,
  weapon,
  className = "",
}: AttackPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    preloadDragonPixelAssets();
    let raf = 0;
    const start = performance.now();
    const bgImg = new Image();
    bgImg.src = HUB_BG_URL;

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const elapsed = (now - start) / 1000;
          const cycle = 2.7;
          const t = elapsed % cycle;
          const w = canvas.width;
          const h = canvas.height;
          const floorY = h - 28;
          const casterX = 112;
          const dummyBaseX = w - 110;

          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, w, h);

          // Arena backdrop
          if (bgImg.complete && bgImg.naturalWidth > 0) {
            ctx.drawImage(bgImg, 0, 0, w, h);
            ctx.fillStyle = "rgba(2, 6, 23, 0.56)";
            ctx.fillRect(0, 0, w, h);
          } else {
            const bg = ctx.createLinearGradient(0, 0, 0, h);
            bg.addColorStop(0, "#0f172a");
            bg.addColorStop(1, "#020617");
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, w, h);
          }

          // Arena floor line
          ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
          ctx.fillRect(0, floorY, w, 2);
          ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
          ctx.fillRect(0, floorY + 2, w, h - floorY - 2);

          const isUlt = selection.kind === "ultimate";
          const isAssist = selection.kind === "assist";
          const allyDef = isAssist ? ASSIST_BY_ID.get(selection.id) : undefined;
          const techId: SpecialTechId | UltimateTechId = isAssist
            ? (allyDef?.tech ?? "ki_volley")
            : selection.id;
          const isGuardBreaker =
            isUlt || techId === "rift_wave" || techId === "ki_barrier";
          const isHoming =
            techId === "spirit_orb" || techId === "super_nova";
          const isRush =
            techId === "fire_rush" || techId === "dragon_fist" || techId === "wolf_claws";
          const isBarrier = techId === "ki_barrier";

          const elemInfo = auraElementalEffectInfo(appearance.auraStyle);
          const projColor = isAssist
            ? (allyDef?.auraColor ?? "#38bdf8")
            : isUlt
              ? transformation.auraColor
              : appearance.kiBlastColor;

          // Timeline phases
          const windupEnd = 0.55;
          const impactTime =
            techId === "shuriken_seal"
              ? 1.05
              : techId === "hyper_beam"
                ? 1.15
                : techId === "spirit_orb" || techId === "super_nova"
                  ? 1.55
                  : 1.3;
          const impactEnd = impactTime + 0.65;

          const inWindup = t < windupEnd;
          const inFlight = t >= windupEnd && t < impactTime;
          const inImpact = t >= impactTime && t < impactEnd;
          const flightP = inFlight
            ? Math.max(0, Math.min(1, (t - windupEnd) / (impactTime - windupEnd)))
            : 0;
          const impactP = inImpact
            ? Math.max(0, Math.min(1, (t - impactTime) / (impactEnd - impactTime)))
            : 0;

          // Target dummy position (jumps gently during homing demos to show tracking!)
          const dummyJumpY =
            isHoming && t > 0.35 && t < impactEnd
              ? -Math.sin(Math.min(1, (t - 0.35) / 1.15) * Math.PI) * 52
              : 0;
          const dummyKnockX = inImpact ? Math.sin(impactP * Math.PI * 0.65) * (isUlt ? 34 : 18) : 0;
          const dummyX = dummyBaseX + dummyKnockX;
          const dummyY = floorY + dummyJumpY;
          const dummyState: FighterAnimState = inImpact
            ? "hit"
            : isGuardBreaker && t < impactTime
              ? "guard"
              : dummyJumpY < -6
                ? "jump"
                : "idle";

          // Draw player fighter
          const playerState: FighterAnimState = isAssist
            ? inWindup
              ? "idle"
              : "light"
            : inWindup
              ? "charge"
              : t < impactTime + 0.15
                ? isUlt
                  ? "ultimate"
                  : "special"
                : "idle";

          const rushOffsetX =
            isRush && inFlight
              ? (dummyBaseX - casterX - 68) * Math.min(1, flightP * 1.15)
              : isRush && inImpact
                ? dummyBaseX - casterX - 68
                : 0;

          drawPixelFighter(ctx, {
            x: (isAssist ? casterX - 36 : casterX) + rushOffsetX,
            y: floorY,
            facing: 1,
            state: isRush && inFlight ? "heavy" : playerState,
            time: elapsed,
            scale: 2.2,
            appearance,
            transformation,
            transformed: isUlt,
            charging: !isAssist && inWindup,
            weapon,
            auraIntensity: isUlt ? 0.95 : inWindup || isRush ? 0.85 : 0.3,
            attackProgress: inWindup ? 0.15 : 0.65,
          });

          // Draw Z-Assist ally spawning in front of player
          const shooterX = isAssist ? casterX + 26 : casterX;
          if (isAssist && allyDef) {
            if (t < 0.25) {
              drawVfxSprite(ctx, "vanish", shooterX, floorY - 36, t / 0.25, 0.9, 1);
            } else if (t < impactEnd + 0.2) {
              const allyApp: AppearanceConfig = {
                ...DEFAULT_APPEARANCE,
                fighterName: allyDef.name,
                hairStyle: allyDef.hairStyle,
                hairColor: allyDef.hairColor,
                topStyle: allyDef.topStyle,
                topColor: allyDef.topColor,
                bottomStyle: "pants_gi",
                bottomColor: allyDef.topColor,
                bootsStyle: "boots_classic",
                bootsColor: "#1e293b",
                backStyle: allyDef.backStyle,
                backColor: allyDef.backColor,
                auraStyle: "aura_ki",
                auraColor: allyDef.auraColor,
                kiBlastColor: allyDef.auraColor,
              };
              drawPixelFighter(ctx, {
                x: shooterX,
                y: floorY,
                facing: 1,
                state: inWindup ? "charge" : t < impactTime + 0.2 ? "special" : "idle",
                time: elapsed,
                scale: 2.2,
                appearance: allyApp,
                transformation: DEFAULT_TRANSFORMATION,
                transformed: false,
                charging: inWindup,
                weapon: allyDef.weapon,
                auraIntensity: 0.78,
                attackProgress: inWindup ? 0.1 : 0.7,
              });
            }
          }

          // Draw training dummy target
          drawPixelFighter(ctx, {
            x: dummyX,
            y: dummyY,
            facing: -1,
            state: dummyState,
            time: elapsed,
            scale: 2.2,
            appearance: DUMMY_APPEARANCE,
            transformation: DEFAULT_TRANSFORMATION,
            transformed: false,
            hitFlash: inImpact && impactP < 0.4,
            auraIntensity: 0.08,
          });

          // Draw shield indicator when dummy is blocking a guard-breaking attack
          if (dummyState === "guard") {
            ctx.save();
            ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
            ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(dummyX - 10, dummyY - 36, 30, Math.PI * 0.6, Math.PI * 1.4);
            ctx.stroke();
            ctx.fill();
            ctx.restore();
          }

          // Draw live projectiles in flight!
          const startX = shooterX + 34;
          const startY = floorY - 38;
          const targetX = dummyX - 8;
          const targetY = dummyY - 38;

          if (inFlight) {
            if (techId === "ki_volley") {
              for (let i = 0; i < 3; i++) {
                const subP = Math.max(0, Math.min(1, flightP * 1.35 - i * 0.18));
                if (subP <= 0 || subP >= 1) continue;
                const px = startX + (targetX - startX) * subP;
                const py = startY + (i - 1) * 14 + (i - 1) * subP * 14;
                drawKiBlastSprite(ctx, px, py, 680, (i - 1) * 35, projColor, 13, "blast", elapsed);
              }
            } else if (techId === "shuriken_seal") {
              const px = startX + (targetX - startX) * flightP;
              drawKiBlastSprite(ctx, px, startY, 900, 0, projColor, 14, "shuriken", elapsed);
            } else if (techId === "rift_wave") {
              const px = startX + (targetX - startX) * flightP;
              drawKiBlastSprite(ctx, px, startY, 600, 0, projColor, 24, "wave", elapsed);
            } else if (techId === "spirit_orb" || techId === "super_nova") {
              // Smooth homing curve tracking the jumping dummy
              const px = startX + (targetX - startX) * flightP;
              const arcLift = Math.sin(flightP * Math.PI) * -32;
              const py = startY + (targetY - startY) * flightP + arcLift;
              const rad = techId === "super_nova" ? 36 : 22;
              drawKiBlastSprite(ctx, px, py, 420, 0, projColor, rad, "orb", elapsed);
              // Dotted homing trajectory preview line
              ctx.save();
              ctx.setLineDash([4, 4]);
              ctx.strokeStyle = `${projColor}88`;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.lineTo(targetX, targetY);
              ctx.stroke();
              ctx.restore();
            } else if (techId === "hyper_beam") {
              const px = startX + (targetX - startX) * flightP;
              drawKiBlastSprite(ctx, px, startY, 840, 0, projColor, 30, "beam", elapsed);
            } else if (techId === "thunder_storm") {
              for (let i = -2; i <= 2; i++) {
                const px = startX + (targetX - startX) * flightP;
                const py = startY + i * flightP * 32;
                drawKiBlastSprite(ctx, px, py, 760, i * 95, projColor, 16, "beam", elapsed);
              }
            } else if (techId === "dragon_fist") {
              const px = casterX + rushOffsetX + 28;
              drawVfxSprite(ctx, "dragon_fist", px, floorY - 40, flightP, 1.0, 1);
            } else if (techId === "fire_rush") {
              const px = casterX + rushOffsetX + 24;
              drawVfxSprite(ctx, "dash", px - 24, floorY - 38, flightP, 1.0, 1);
              drawVfxSprite(ctx, "hit", px + 12, floorY - 38, (flightP * 3) % 1, 0.9, 1);
            } else if (techId === "wolf_claws") {
              const px = casterX + rushOffsetX + 34;
              drawVfxSprite(ctx, "wolf_claws", px, floorY - 38, flightP, 0.9, 1);
            } else if (isBarrier) {
              drawVfxSprite(ctx, "ki_barrier", casterX + 36, floorY - 42, flightP, 0.9, 1);
            }
          }

          // Impact VFX + Floating Effect Callouts!
          if (inImpact) {
            drawVfxSprite(
              ctx,
              techId === "dragon_fist"
                ? "mega_explosion"
                : techId === "wolf_claws"
                  ? "wolf_claws"
                  : isBarrier
                    ? "ki_barrier"
                    : isUlt
                      ? "explosion"
                      : "hit",
              isBarrier ? casterX + 42 : dummyX - 6,
              dummyY - 38,
              impactP,
              isUlt ? 1.05 : 0.95,
              1,
            );
            const rise = impactP * 24;
            ctx.save();
            ctx.font = "900 12px ui-monospace, Consolas, monospace";
            ctx.textAlign = "center";

            const primaryCallout =
              techId === "dragon_fist"
                ? "POING DU DRAGON !"
                : techId === "wolf_claws"
                  ? "x4 GRIFFES !"
                  : techId === "fire_rush"
                    ? "RUÉE ENFLAMMÉE !"
                    : isBarrier
                      ? "BARRIÈRE 360° !"
                      : isGuardBreaker
                        ? "BRISE-GARDE !"
                        : techId === "ki_volley"
                          ? "x3 HITS !"
                          : techId === "spirit_orb"
                            ? "TÊTE CHERCHEUSE !"
                            : "INTERRUPTION !";
            ctx.fillStyle = "#020617";
            ctx.fillText(primaryCallout, dummyX + 1, dummyY - 78 - rise + 1);
            ctx.fillStyle = isGuardBreaker ? "#fb7185" : "#fde047";
            ctx.fillText(primaryCallout, dummyX, dummyY - 78 - rise);

            if (!isAssist) {
              const statusTxt = elemInfo.label.toUpperCase();
              ctx.font = "900 10px ui-monospace, Consolas, monospace";
              ctx.fillStyle = "#020617";
              ctx.fillText(statusTxt, dummyX + 1, dummyY - 62 - rise + 1);
              ctx.fillStyle = elemInfo.color;
              ctx.fillText(statusTxt, dummyX, dummyY - 62 - rise);
            }
            ctx.restore();
          }

          // Subtle HUD phase tag inside top-left of demo stage
          ctx.save();
          ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
          ctx.fillRect(8, 8, 128, 20);
          ctx.strokeStyle = "rgba(251, 191, 36, 0.5)";
          ctx.strokeRect(8, 8, 128, 20);
          ctx.font = "900 10px ui-monospace, Consolas, monospace";
          ctx.fillStyle = "#fcd34d";
          ctx.fillText(
            inWindup ? "CHARGE..." : inFlight ? "TRAJECTOIRE" : inImpact ? "IMPACT !" : "PRÊT",
            16,
            21,
          );
          ctx.restore();
        }
      }
      raf = requestAnimationFrame(render);
    };

    const unsub = subscribeAssetLoad(() => undefined);
    raf = requestAnimationFrame(render);
    return () => {
      unsub();
      cancelAnimationFrame(raf);
    };
  }, [selection, appearance, transformation, weapon]);

  return (
    <canvas
      ref={canvasRef}
      width={540}
      height={176}
      className={`ra-pixel-canvas w-full rounded-xl border-2 border-amber-400/70 bg-slate-950 shadow-lg ${className}`}
    />
  );
}
