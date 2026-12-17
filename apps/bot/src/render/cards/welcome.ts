// SPDX-License-Identifier: Apache-2.0
/**
 * Welcome card (900 x 310 @ 2x): Toriyama-styled arrival card for new server members.
 * Uses the shared card shell, 4-star Dragon Ball, wordmark, and caller-supplied labels.
 */
import { rgba } from "~/lib/canvas-kit";
import {
  drawAvatar,
  drawBall,
  drawChip,
  drawPanel,
  drawRibbon,
  drawSparkle,
  hashSeed,
  rng,
} from "../draw";
import { avatarImage, loadWordmark } from "../images";
import { renderCard } from "../surface";
import { lighten, mix, normalizeHex, readableOn } from "../theme";
import { drawText, fitSize, num, shout, title, ui } from "../text";
import type { RenderOptions, RenderedCard } from "../types";
import { drawWordmark, finishShell, loadBackdrop, paintShell, resolveOptions } from "./chrome";

export const WELCOME_CARD_SIZE = { width: 900, height: 310 } as const;

export interface WelcomeCardLabels {
  eyebrow: string;
  memberBadge: string;
  secondaryChip?: string | null;
  onboardingHint: string;
}

export interface WelcomeCardRenderInput {
  username: string;
  avatarUrl?: string | null;
  memberCount: number;
  guildName: string;
  accent?: string | null;
  backgrounds?: ReadonlyArray<string | null | undefined>;
  labels: WelcomeCardLabels;
}

export async function renderWelcomeCard(
  input: WelcomeCardRenderInput,
  options: RenderOptions = {},
): Promise<RenderedCard> {
  const { width: W, height: H } = WELCOME_CARD_SIZE;
  const { palette, images } = resolveOptions(options);
  const accent = normalizeHex(input.accent) ?? palette.orange;
  const { labels } = input;

  const eyebrow = shout(labels.eyebrow);
  const memberBadge = shout(labels.memberBadge);

  return renderCard(W, H, options, async ({ ctx }) => {
    const [avatar, backdrop, wordmark] = await Promise.all([
      avatarImage(images, input.avatarUrl),
      loadBackdrop(images, null, input.backgrounds ?? ["assets/banners/banner-17.jpg"]),
      loadWordmark(images),
    ]);

    const seed = hashSeed(`${input.username}|${input.memberCount}`);
    const AV = { x: 146, y: 152, r: 80 } as const;

    paintShell(ctx, palette, {
      width: W,
      height: H,
      image: backdrop.image,
      gradient: [mix(palette.bg, accent, 0.24), mix(palette.bg, palette.amber, 0.36), palette.bg],
      angle: 130,
      overlay: backdrop.image ? 0.62 : undefined,
      focal: { x: AV.x, y: AV.y },
      accent,
      seed,
      tint: { color: accent, strength: 0.14 },
    });

    const random = rng(seed);
    for (let i = 0; i < 8; i++) {
      const sx = 270 + random() * 590;
      const sy = i < 4 ? 18 + random() * 44 : 254 + random() * 38;
      drawSparkle(ctx, sx, sy, 5 + random() * 6, rgba(palette.spark, 0.45 + random() * 0.35));
    }

    drawBall(ctx, palette, 814, 148, 44, 4, 0.94);

    drawAvatar(ctx, palette, AV.x, AV.y, AV.r, avatar, {
      ring: accent,
      aura: lighten(accent, 0.22),
      seed,
      name: input.username,
      ringWidth: 6,
    });

    drawWordmark(ctx, wordmark, 738, 22, 134, 0.92);

    const tx = 266;
    drawRibbon(ctx, palette, eyebrow, tx, 28, 310, 34, {
      fill: accent,
      color: readableOn(accent, palette),
      font: title(eyebrow, 18),
      skew: 12,
      spacing: "1px",
    });

    const displayName = input.username.trim();
    const nameSize = fitSize(ctx, displayName, 470, num, 52, 28);
    drawText(ctx, displayName, tx, 126, {
      font: num(nameSize),
      fill: palette.text,
      maxWidth: 470,
      stroke: { color: palette.ink, width: 8 },
      shadow: { color: rgba(palette.ink, 0.72), dx: 4, dy: 4 },
    });

    let chipX = tx;
    const chipY = 148;
    const memberW = drawChip(ctx, memberBadge, chipX, chipY, {
      fill: palette.amber,
      line: palette.ink,
      color: readableOn(palette.amber, palette),
      font: ui(800, 14),
      height: 30,
      padX: 14,
      shadow: rgba(palette.ink, 0.6),
      spacing: "0.8px",
    });
    chipX += memberW + 10;

    const secondaryChip = labels.secondaryChip?.trim();
    if (secondaryChip) {
      drawChip(ctx, shout(secondaryChip), chipX, chipY, {
        fill: rgba(palette.card, 0.9),
        line: rgba(palette.text, 0.28),
        color: palette.text,
        font: ui(700, 13),
        height: 30,
        padX: 12,
        shadow: rgba(palette.ink, 0.5),
      });
    }

    drawPanel(ctx, palette, tx, 204, 488, 72, {
      fill: rgba(palette.card, 0.86),
      line: rgba(accent, 0.48),
      radius: 14,
      shadow: 4,
    });
    drawText(ctx, shout(input.guildName), tx + 18, 232, {
      font: ui(800, 13),
      fill: palette.amber,
      maxWidth: 452,
      spacing: "1.4px",
    });
    drawText(ctx, labels.onboardingHint, tx + 18, 258, {
      font: ui(600, 14),
      fill: palette.text,
      maxWidth: 452,
    });

    finishShell(ctx, palette, W, H, accent);
  });
}
