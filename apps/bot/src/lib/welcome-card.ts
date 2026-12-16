// SPDX-License-Identifier: Apache-2.0
/**
 * 2x Skia Canvas Welcome Card for new members joining Dragon Ball FR.
 */
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { drawScanlines, font, rgba, roundRectPath, textWithShadow } from "~/lib/canvas-kit";

export interface WelcomeCardInput {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  memberCount: number;
  guildName: string;
  inviterName?: string | null;
}

export async function renderWelcomeCard(input: WelcomeCardInput): Promise<Buffer> {
  const W = 900;
  const H = 310;
  const SCALE = 2;
  const canvas = createCanvas(W * SCALE, H * SCALE);
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);

  // Cosmic Dragon Ball dusk background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0b1020");
  bg.addColorStop(0.5, "#171c36");
  bg.addColorStop(1, "#2a1608");
  ctx.fillStyle = bg;
  roundRectPath(ctx, 0, 0, W, H, 22);
  ctx.fill();

  // Golden Shenron aura radial glow
  const glow = ctx.createRadialGradient(165, H / 2, 18, 165, H / 2, 230);
  glow.addColorStop(0, "rgba(251, 191, 36, 0.36)");
  glow.addColorStop(0.55, "rgba(249, 115, 22, 0.14)");
  glow.addColorStop(1, "rgba(249, 115, 22, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Subtle scanlines + border
  drawScanlines(ctx, 0, 0, W, H, "rgba(255, 255, 255, 0.04)");
  ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, 2, 2, W - 4, H - 4, 20);
  ctx.stroke();

  // Decorative 4-star Dragon Ball emblem top-right
  const dbX = W - 70;
  const dbY = 58;
  const dbGrad = ctx.createRadialGradient(dbX - 8, dbY - 8, 4, dbX, dbY, 28);
  dbGrad.addColorStop(0, "#fde047");
  dbGrad.addColorStop(0.55, "#f97316");
  dbGrad.addColorStop(1, "#c2410c");
  ctx.beginPath();
  ctx.arc(dbX, dbY, 26, 0, Math.PI * 2);
  ctx.fillStyle = dbGrad;
  ctx.fill();
  ctx.strokeStyle = "#fef08a";
  ctx.lineWidth = 2;
  ctx.stroke();

  // 4 red stars inside Dragon Ball
  ctx.fillStyle = "#b91c1c";
  const stars: Array<[number, number]> = [
    [-8, -7],
    [8, -7],
    [-8, 7],
    [8, 7],
  ];
  for (const [dx, dy] of stars) {
    ctx.beginPath();
    ctx.arc(dbX + dx, dbY + dy, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Avatar circular portrait with golden ring
  const avX = 148;
  const avY = H / 2;
  const avR = 82;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avX, avY, avR + 6, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#fbbf24";
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(avX, avY, avR, 0, Math.PI * 2);
  ctx.clip();

  let drewAvatar = false;
  if (input.avatarUrl) {
    try {
      const img = await loadImage(input.avatarUrl);
      ctx.drawImage(img, avX - avR, avY - avR, avR * 2, avR * 2);
      drewAvatar = true;
    } catch {
      drewAvatar = false;
    }
  }
  if (!drewAvatar) {
    const fallbackGrad = ctx.createLinearGradient(avX - avR, avY - avR, avX + avR, avY + avR);
    fallbackGrad.addColorStop(0, "#f97316");
    fallbackGrad.addColorStop(1, "#7c2d12");
    ctx.fillStyle = fallbackGrad;
    ctx.fillRect(avX - avR, avY - avR, avR * 2, avR * 2);
    ctx.fillStyle = "#ffffff";
    ctx.font = font("900 58px");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const initial = (input.displayName || input.username || "?").slice(0, 1).toUpperCase();
    ctx.fillText(initial, avX, avY + 3);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();

  // Text column
  const textX = 272;

  // Top pill
  ctx.fillStyle = rgba("#f59e0b", 0.2);
  roundRectPath(ctx, textX, 42, 310, 30, 8);
  ctx.fill();
  ctx.strokeStyle = rgba("#fbbf24", 0.6);
  ctx.lineWidth = 1;
  roundRectPath(ctx, textX, 42, 310, 30, 8);
  ctx.stroke();
  ctx.fillStyle = "#fde68a";
  ctx.font = font("800 13px");
  ctx.fillText(`BIENVENUE SUR ${input.guildName.toUpperCase().slice(0, 22)}`, textX + 14, 62);

  // Member Display Name
  const safeName = (input.displayName || input.username || "Guerrier").trim().slice(0, 24);
  textWithShadow(ctx, safeName, textX, 128, {
    font: font("900 40px"),
    color: "#ffffff",
    shadow: "rgba(251, 191, 36, 0.7)",
    blur: 14,
  });

  // Member handle & warrior count
  ctx.fillStyle = "#facc15";
  ctx.font = font("700 18px");
  ctx.fillText(`Guerrier #${input.memberCount.toLocaleString("fr-FR")}`, textX, 162);

  if (input.inviterName) {
    ctx.fillStyle = "#cbd5e1";
    ctx.font = font("600 14px");
    ctx.fillText(`Invité par ${input.inviterName.slice(0, 26)}`, textX, 188);
  }

  // Bottom quick guide strip
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  roundRectPath(ctx, textX, 214, W - textX - 36, 56, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, textX, 214, W - textX - 36, 56, 12);
  ctx.stroke();

  ctx.fillStyle = "#f8fafc";
  ctx.font = font("700 14px");
  ctx.fillText("1. Choisis ta Race avec /race", textX + 16, 238);
  ctx.fillStyle = "#94a3b8";
  ctx.font = font("600 13px");
  ctx.fillText(
    "2. Récupère ton /daily · 3. Personnalise ta carte sur dragonballfr.com",
    textX + 16,
    258,
  );

  return canvas.encode("png");
}
