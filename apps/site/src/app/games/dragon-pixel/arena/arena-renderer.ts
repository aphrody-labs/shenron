// SPDX-License-Identifier: Apache-2.0

import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  GROUND_Y,
  type ArenaId,
  type FighterState,
  type MatchState,
} from "./combat-engine";
import { drawCharacterSprite } from "./sprite-loader";

interface ArenaPalette {
  skyTop: string;
  skyBottom: string;
  horizon: string;
  groundTop: string;
  groundBottom: string;
  accent: string;
}

const ARENA_PALETTES: Record<ArenaId, ArenaPalette> = {
  paozu: {
    skyTop: "#0f2b4c",
    skyBottom: "#4ea8de",
    horizon: "#2d6a4f",
    groundTop: "#40916c",
    groundBottom: "#1b4332",
    accent: "#ffd166",
  },
  budokai: {
    skyTop: "#1d3557",
    skyBottom: "#72b5e8",
    horizon: "#e9c46a",
    groundTop: "#f4e2b8",
    groundBottom: "#c9b382",
    accent: "#e63946",
  },
  wasteland: {
    skyTop: "#3c1b1f",
    skyBottom: "#b5653a",
    horizon: "#6b3a24",
    groundTop: "#9c6644",
    groundBottom: "#5c3a21",
    accent: "#f77f00",
  },
  namek: {
    skyTop: "#083d3b",
    skyBottom: "#2ec4b6",
    horizon: "#16697a",
    groundTop: "#4ea898",
    groundBottom: "#246a73",
    accent: "#cbf3f0",
  },
  cell_games: {
    skyTop: "#14213d",
    skyBottom: "#4a6fa5",
    horizon: "#2b4162",
    groundTop: "#d8e2dc",
    groundBottom: "#8d99ae",
    accent: "#80ed99",
  },
  kaiohshin: {
    skyTop: "#2b1055",
    skyBottom: "#9d4edd",
    horizon: "#5a189a",
    groundTop: "#70c1b3",
    groundBottom: "#247ba0",
    accent: "#ff9e00",
  },
};

export function drawArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  arena: ArenaId,
  time: number,
): void {
  const pal = ARENA_PALETTES[arena] ?? ARENA_PALETTES.budokai;

  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA_WIDTH, GROUND_Y);

  if (arena === "namek") {
    ctx.fillStyle = "rgba(255, 245, 190, 0.9)";
    ctx.beginPath();
    ctx.arc(180, 96, 28, 0, Math.PI * 2);
    ctx.arc(260, 126, 17, 0, Math.PI * 2);
    ctx.fill();
  } else if (arena === "kaiohshin") {
    ctx.fillStyle = "rgba(255, 214, 10, 0.35)";
    ctx.beginPath();
    ctx.arc(760, 100, 44, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.beginPath();
    ctx.arc(780, 92, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = pal.horizon;
  if (arena === "budokai") {
    ctx.fillRect(40, GROUND_Y - 82, ARENA_WIDTH - 80, 82);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(40, GROUND_Y - 86, ARENA_WIDTH - 80, 6);
    for (let x = 80; x <= ARENA_WIDTH - 80; x += 160) {
      ctx.fillStyle = "#e2d4b7";
      ctx.fillRect(x - 10, GROUND_Y - 142, 20, 142);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(x - 14, GROUND_Y - 148, 28, 8);
    }
  } else if (arena === "cell_games") {
    ctx.fillRect(90, GROUND_Y - 28, ARENA_WIDTH - 180, 28);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2;
    for (let x = 90; x <= ARENA_WIDTH - 90; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y - 28);
      ctx.lineTo(x, GROUND_Y);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    const peaks = [90, 160, 260, 120, 420, 185, 590, 130, 760, 175, 960, 105];
    for (let i = 0; i < peaks.length; i += 2) {
      ctx.lineTo(peaks[i]!, GROUND_Y - peaks[i + 1]!);
    }
    ctx.lineTo(ARENA_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 270 - time * (12 + i * 3)) % (ARENA_WIDTH + 160)) + (i % 2 === 0 ? 40 : 0);
    const drawX = cx < -120 ? cx + ARENA_WIDTH + 160 : cx;
    ctx.fillRect(drawX, 75 + i * 42, 96, 14);
  }

  const ground = ctx.createLinearGradient(0, GROUND_Y, 0, ARENA_HEIGHT);
  ground.addColorStop(0, pal.groundTop);
  ground.addColorStop(1, pal.groundBottom);
  ctx.fillStyle = ground;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y);

  ctx.fillStyle = pal.accent;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, 4);
}

function drawFighterWithShadow(ctx: CanvasRenderingContext2D, f: FighterState): void {
  // Ground shadow
  const altitudeRatio = Math.max(0.35, 1 - (GROUND_Y - f.y) / 360);
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 4, 24 * altitudeRatio, 7 * altitudeRatio, 0, 0, Math.PI * 2);
  ctx.fill();

  // Blink during i-frames
  if (f.iFrames > 0 && Math.floor(f.animTime * 20) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    drawCharacterSprite(ctx, {
      character: f.character,
      x: f.x,
      y: f.y,
      facing: f.facing,
      anim: f.anim,
      animTime: f.animTime,
      formLevel: f.formLevel,
      guarding: f.guarding,
    });
    ctx.restore();
    return;
  }

  drawCharacterSprite(ctx, {
    character: f.character,
    x: f.x,
    y: f.y,
    facing: f.facing,
    anim: f.anim,
    animTime: f.animTime,
    formLevel: f.formLevel,
    guarding: f.guarding,
  });
}

export function renderMatchFrame(ctx: CanvasRenderingContext2D, m: MatchState): void {
  ctx.imageSmoothingEnabled = false;
  ctx.save();

  if (m.screenShake > 0.1) {
    const sx = (Math.random() - 0.5) * m.screenShake * 2.2;
    const sy = (Math.random() - 0.5) * m.screenShake * 2.2;
    ctx.translate(sx, sy);
  }

  drawArenaBackdrop(ctx, m.arena, m.time);

  drawFighterWithShadow(ctx, m.p2);
  drawFighterWithShadow(ctx, m.p1);

  for (const pr of m.projectiles) {
    if (pr.isBeam) {
      ctx.save();
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 16;
      ctx.fillRect(pr.x - pr.width / 2, pr.y - pr.height / 2, pr.width, pr.height);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(pr.x - pr.width / 2 + 4, pr.y - pr.height / 4, pr.width - 8, pr.height / 2);
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  if (m.clash?.active) {
    const c = m.clash;
    const clashX = Math.max(140, Math.min(ARENA_WIDTH - 140, c.x + c.tension * 2.5));
    ctx.save();
    ctx.fillStyle = c.p1Color;
    ctx.fillRect(m.p1.x + 20, c.y - 16, Math.max(10, clashX - (m.p1.x + 20)), 32);
    ctx.fillStyle = c.p2Color;
    ctx.fillRect(clashX, c.y - 16, Math.max(10, m.p2.x - 20 - clashX), 32);
    const r = 30 + Math.sin(m.time * 24) * 6;
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#facc15";
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(clashX, c.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const pt of m.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.restore();
  }

  ctx.font = "bold 16px monospace";
  ctx.textAlign = "center";
  for (const ft of m.floatingTexts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#000000";
    ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  ctx.restore();
}
