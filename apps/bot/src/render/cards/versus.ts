// SPDX-License-Identifier: Apache-2.0
/**
 * Versus fight poster card (1000 x 420 @ 2x): diagonal manga split-screen
 * pairing two fighters with portraits, ranks, forms, sagas, power notes,
 * clash emblem, and verdict bar. All visible text arrives localized in input.
 */
import { rgba } from "~/lib/canvas-kit";
import {
  drawAvatar,
  drawChip,
  drawPanel,
  drawRibbon,
  drawSparkle,
  hashSeed,
  rng,
  rrect,
  slantPath,
} from "../draw";
import { avatarImage, loadWordmark } from "../images";
import { renderCard } from "../surface";
import { lighten, mix, normalizeHex, readableOn } from "../theme";
import { drawText, fitSize, num, shout, title, ui } from "../text";
import type { RenderOptions, RenderedCard } from "../types";
import { CARD_RADIUS, drawWordmark, finishShell, paintShell, resolveOptions } from "./chrome";

export const VERSUS_CARD_SIZE = { width: 1000, height: 420 } as const;

export interface VersusFighterInput {
  name: string;
  subtitle: string;
  rankLabel: string;
  metaLine?: string | null;
  imageUrl?: string | null;
  accent?: string | null;
}

export interface VersusCardLabels {
  eyebrow: string;
  versus: string;
  verdict: string;
}

export interface VersusCardInput {
  left: VersusFighterInput;
  right: VersusFighterInput;
  winner: "left" | "right" | "tie";
  labels: VersusCardLabels;
}

export async function renderVersusCard(
  input: VersusCardInput,
  options: RenderOptions = {},
): Promise<RenderedCard> {
  const { width: W, height: H } = VERSUS_CARD_SIZE;
  const { palette, images } = resolveOptions(options);

  const leftAccent = normalizeHex(input.left.accent) ?? palette.orange;
  const rightAccent = normalizeHex(input.right.accent) ?? "#38bdf8";
  const borderAccent =
    input.winner === "left" ? leftAccent : input.winner === "right" ? rightAccent : palette.amber;

  return renderCard(W, H, options, async ({ ctx }) => {
    const [leftImg, rightImg, wordmark] = await Promise.all([
      avatarImage(images, input.left.imageUrl),
      avatarImage(images, input.right.imageUrl),
      loadWordmark(images),
    ]);

    const seed = hashSeed(`${input.left.name}|${input.right.name}|${input.left.rankLabel}`);

    paintShell(ctx, palette, {
      width: W,
      height: H,
      image: null,
      gradient: [mix(palette.bg, leftAccent, 0.25), palette.bg, mix(palette.bg, rightAccent, 0.25)],
      angle: 90,
      focal: { x: W / 2, y: H / 2 - 20 },
      accent: borderAccent,
      seed,
    });

    ctx.save();
    rrect(ctx, 0, 0, W, H, CARD_RADIUS);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(540, 0);
    ctx.lineTo(460, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    const gLeft = ctx.createLinearGradient(0, 0, 520, H);
    gLeft.addColorStop(0, rgba(leftAccent, 0.28));
    gLeft.addColorStop(1, rgba(leftAccent, 0.04));
    ctx.fillStyle = gLeft;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(540, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, H);
    ctx.lineTo(460, H);
    ctx.closePath();
    const gRight = ctx.createLinearGradient(480, 0, W, H);
    gRight.addColorStop(0, rgba(rightAccent, 0.05));
    gRight.addColorStop(1, rgba(rightAccent, 0.28));
    ctx.fillStyle = gRight;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(540, 0);
    ctx.lineTo(460, H);
    ctx.lineWidth = 5;
    ctx.strokeStyle = palette.ink;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(540, 0);
    ctx.lineTo(460, H);
    ctx.lineWidth = 2;
    ctx.strokeStyle = rgba(palette.amber, 0.85);
    ctx.stroke();
    ctx.restore();

    const random = rng(seed);
    for (let i = 0; i < 10; i++) {
      const sx = 420 + random() * 160;
      const sy = 56 + random() * 260;
      drawSparkle(ctx, sx, sy, 4 + random() * 7, rgba(palette.spark, 0.5 + random() * 0.4));
    }

    const eyebrow = shout(input.labels.eyebrow);
    drawRibbon(ctx, palette, eyebrow, 28, 18, 224, 34, {
      fill: palette.amber,
      color: readableOn(palette.amber, palette),
      font: title(eyebrow, 18),
      skew: 12,
      spacing: "1px",
    });
    drawWordmark(ctx, wordmark, W - 158, 18, 130, 0.92);

    const drawSide = (
      fighter: VersusFighterInput,
      img: Awaited<ReturnType<typeof avatarImage>>,
      cx: number,
      accent: string,
      isWinner: boolean,
    ) => {
      const avY = 148;
      const avR = 72;

      drawAvatar(ctx, palette, cx, avY, avR, img, {
        ring: isWinner ? palette.amber : accent,
        aura: lighten(isWinner ? palette.amber : accent, 0.18),
        seed: hashSeed(fighter.name),
        name: fighter.name,
        ringWidth: isWinner ? 7 : 5,
      });

      drawChip(ctx, fighter.rankLabel, cx + 44, avY - 76, {
        fill: isWinner ? palette.amber : rgba(palette.card, 0.94),
        line: palette.ink,
        color: isWinner ? readableOn(palette.amber, palette) : palette.text,
        font: num(20),
        height: 32,
        padX: 12,
        shadow: rgba(palette.ink, 0.7),
      });

      const panelW = 396;
      const panelX = cx - panelW / 2;
      const panelY = 232;
      drawPanel(ctx, palette, panelX, panelY, panelW, 108, {
        fill: rgba(palette.card, 0.9),
        line: isWinner ? palette.amber : rgba(accent, 0.55),
        radius: 14,
        shadow: 4,
      });

      const nameSize = fitSize(ctx, fighter.name, panelW - 28, num, 32, 20);
      drawText(ctx, fighter.name, cx, panelY + 34, {
        font: num(nameSize),
        fill: isWinner ? palette.title : palette.text,
        align: "center",
        maxWidth: panelW - 28,
        stroke: { color: palette.ink, width: 6 },
      });

      drawText(ctx, fighter.subtitle, cx, panelY + 66, {
        font: ui(600, 14),
        fill: palette.muted,
        align: "center",
        maxWidth: panelW - 28,
      });

      if (fighter.metaLine) {
        drawText(ctx, fighter.metaLine, cx, panelY + 92, {
          font: ui(700, 13),
          fill: isWinner ? palette.amber : lighten(accent, 0.2),
          align: "center",
          maxWidth: panelW - 28,
        });
      }
    };

    drawSide(input.left, leftImg, 232, leftAccent, input.winner === "left");
    drawSide(input.right, rightImg, 768, rightAccent, input.winner === "right");

    const vsW = 108;
    const vsH = 66;
    const vsX = W / 2 - vsW / 2;
    const vsY = 120;
    ctx.save();
    slantPath(ctx, vsX + 5, vsY + 5, vsW, vsH, 16);
    ctx.fillStyle = rgba(palette.ink, 0.85);
    ctx.fill();
    slantPath(ctx, vsX, vsY, vsW, vsH, 16);
    ctx.fillStyle = palette.amber;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = palette.ink;
    ctx.stroke();
    ctx.restore();
    drawText(ctx, input.labels.versus, W / 2, vsY + vsH / 2 + 2, {
      font: num(42),
      fill: palette.ink,
      align: "center",
      baseline: "middle",
    });

    drawPanel(ctx, palette, 28, 354, W - 56, 46, {
      fill: rgba(palette.card, 0.92),
      line: rgba(borderAccent, 0.65),
      radius: 12,
      shadow: 4,
    });
    drawText(ctx, input.labels.verdict, W / 2, 379, {
      font: ui(700, 16),
      fill: palette.text,
      align: "center",
      baseline: "middle",
      maxWidth: W - 96,
    });

    finishShell(ctx, palette, W, H, borderAccent);
  });
}
