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
  skyMid: string;
  skyBottom: string;
  distant: string;
  horizon: string;
  groundTop: string;
  groundMid: string;
  groundBottom: string;
  accent: string;
}

const ARENA_PALETTES: Record<ArenaId, ArenaPalette> = {
  paozu: {
    skyTop: "#0a2240",
    skyMid: "#1e6091",
    skyBottom: "#76c893",
    distant: "#1b4332",
    horizon: "#2d6a4f",
    groundTop: "#52b788",
    groundMid: "#2d6a4f",
    groundBottom: "#143627",
    accent: "#ffd166",
  },
  budokai: {
    skyTop: "#14284b",
    skyMid: "#2b6cb0",
    skyBottom: "#90cdf4",
    distant: "#c9975b",
    horizon: "#d6ad72",
    groundTop: "#f6e7c1",
    groundMid: "#d9c293",
    groundBottom: "#a88d5b",
    accent: "#e63946",
  },
  wasteland: {
    skyTop: "#2b0f18",
    skyMid: "#7f2c24",
    skyBottom: "#e07a3f",
    distant: "#4a2218",
    horizon: "#6b3421",
    groundTop: "#b0724c",
    groundMid: "#7f4b2d",
    groundBottom: "#472716",
    accent: "#f77f00",
  },
  namek: {
    skyTop: "#063336",
    skyMid: "#0f766e",
    skyBottom: "#5eead4",
    distant: "#0f4c5c",
    horizon: "#134e4a",
    groundTop: "#4ea898",
    groundMid: "#256d66",
    groundBottom: "#133c3b",
    accent: "#a7f3d0",
  },
  cell_games: {
    skyTop: "#0f172a",
    skyMid: "#1e3a5f",
    skyBottom: "#64748b",
    distant: "#1e293b",
    horizon: "#334155",
    groundTop: "#e2e8f0",
    groundMid: "#94a3b8",
    groundBottom: "#475569",
    accent: "#4ade80",
  },
  kaiohshin: {
    skyTop: "#1a0836",
    skyMid: "#4c1d95",
    skyBottom: "#a855f7",
    distant: "#3b0764",
    horizon: "#581c87",
    groundTop: "#5eead4",
    groundMid: "#0d9488",
    groundBottom: "#115e59",
    accent: "#fbbf24",
  },
};

function drawPerspectiveFloorGrid(
  ctx: CanvasRenderingContext2D,
  lineColor: string,
  cols = 12,
): void {
  ctx.save();
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1.5;
  const vanishX = ARENA_WIDTH / 2;
  for (let i = -cols; i <= cols; i++) {
    const bottomX = vanishX + i * 95;
    const topX = vanishX + i * 44;
    ctx.beginPath();
    ctx.moveTo(topX, GROUND_Y);
    ctx.lineTo(bottomX, ARENA_HEIGHT);
    ctx.stroke();
  }
  const rows = [GROUND_Y + 14, GROUND_Y + 34, GROUND_Y + 62];
  for (const ry of rows) {
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(ARENA_WIDTH, ry);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAjissaTree(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  // Slender Namekian trunk
  ctx.fillStyle = "#d9c293";
  ctx.fillRect(x - 3, y - h, 6, h);
  ctx.fillStyle = "#b59b6b";
  ctx.fillRect(x, y - h, 3, h);
  // Spherical blue-green crown
  ctx.fillStyle = "#0d9488";
  ctx.beginPath();
  ctx.arc(x, y - h, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2dd4bf";
  ctx.beginPath();
  ctx.arc(x - 4, y - h - 4, 10, 0, Math.PI * 2);
  ctx.fill();
}

export function drawArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  arena: ArenaId,
  time: number,
): void {
  const pal = ARENA_PALETTES[arena] ?? ARENA_PALETTES.budokai;

  // 3-stop atmospheric sky
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.55, pal.skyMid);
  sky.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA_WIDTH, GROUND_Y);

  // Celestial layer
  if (arena === "namek") {
    // Twin Namekian suns + glow
    ctx.fillStyle = "rgba(254, 240, 138, 0.22)";
    ctx.beginPath();
    ctx.arc(170, 95, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(170, 95, 24, 0, Math.PI * 2);
    ctx.arc(255, 128, 15, 0, Math.PI * 2);
    ctx.fill();
  } else if (arena === "kaiohshin") {
    // Starfield + sacred halo
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    for (let i = 0; i < 28; i++) {
      const sx = (i * 137) % ARENA_WIDTH;
      const sy = (i * 73) % (GROUND_Y - 80);
      ctx.fillRect(sx, sy, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
    }
    ctx.fillStyle = "rgba(251, 191, 36, 0.25)";
    ctx.beginPath();
    ctx.arc(760, 105, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(251, 191, 36, 0.5)";
    ctx.beginPath();
    ctx.arc(760, 105, 32, 0, Math.PI * 2);
    ctx.fill();
  } else if (arena === "wasteland") {
    ctx.fillStyle = "rgba(251, 146, 60, 0.35)";
    ctx.beginPath();
    ctx.arc(740, 210, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fb923c";
    ctx.beginPath();
    ctx.arc(740, 210, 34, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    ctx.arc(780, 92, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting pixel clouds
  ctx.fillStyle = "rgba(255, 255, 255, 0.11)";
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 230 - time * (10 + i * 2.5)) % (ARENA_WIDTH + 180)) + (i % 2 === 0 ? 20 : 0);
    const drawX = cx < -140 ? cx + ARENA_WIDTH + 180 : cx;
    ctx.fillRect(drawX, 68 + i * 38, 110, 14);
    ctx.fillRect(drawX + 18, 58 + i * 38, 68, 10);
  }

  // Midground landmarks per arena
  if (arena === "budokai") {
    // Stadium seating silhouette
    ctx.fillStyle = "#3b2f2f";
    ctx.fillRect(0, GROUND_Y - 115, ARENA_WIDTH, 115);
    // Animated crowd dots
    for (let x = 20; x < ARENA_WIDTH; x += 22) {
      ctx.fillStyle = x % 44 === 0 ? "#facc15" : "#94a3b8";
      ctx.fillRect(x, GROUND_Y - 102 + ((x + Math.floor(time * 3)) % 4), 8, 8);
      ctx.fillStyle = x % 66 === 0 ? "#ef4444" : "#cbd5e1";
      ctx.fillRect(x + 10, GROUND_Y - 86, 8, 8);
    }
    // Ornate tournament wall & red roof trim
    ctx.fillStyle = pal.horizon;
    ctx.fillRect(32, GROUND_Y - 70, ARENA_WIDTH - 64, 70);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(24, GROUND_Y - 76, ARENA_WIDTH - 48, 8);
    // Pillars + red banners
    for (let x = 72; x <= ARENA_WIDTH - 72; x += 164) {
      ctx.fillStyle = "#e2d4b7";
      ctx.fillRect(x - 10, GROUND_Y - 148, 20, 148);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(x - 14, GROUND_Y - 154, 28, 10);
      ctx.fillRect(x - 5, GROUND_Y - 130, 10, 38);
    }
    // Central Budokai Temple Arch
    ctx.fillStyle = "#b91c1c";
    ctx.fillRect(ARENA_WIDTH / 2 - 76, GROUND_Y - 178, 152, 16);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(ARENA_WIDTH / 2 - 64, GROUND_Y - 162, 128, 6);
  } else if (arena === "namek") {
    // Distant islands + ocean strip
    ctx.fillStyle = "#0ea5e9";
    ctx.fillRect(0, GROUND_Y - 26, ARENA_WIDTH, 26);
    ctx.fillStyle = pal.distant;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 26);
    ctx.lineTo(140, GROUND_Y - 96);
    ctx.lineTo(310, GROUND_Y - 26);
    ctx.lineTo(520, GROUND_Y - 118);
    ctx.lineTo(760, GROUND_Y - 26);
    ctx.lineTo(960, GROUND_Y - 82);
    ctx.lineTo(960, GROUND_Y - 26);
    ctx.closePath();
    ctx.fill();
    // Ajissa Trees
    drawAjissaTree(ctx, 110, GROUND_Y, 66);
    drawAjissaTree(ctx, 210, GROUND_Y, 52);
    drawAjissaTree(ctx, 790, GROUND_Y, 72);
    drawAjissaTree(ctx, 880, GROUND_Y, 54);
  } else if (arena === "cell_games") {
    // Distant canyon cliffs
    ctx.fillStyle = pal.distant;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(140, GROUND_Y - 125);
    ctx.lineTo(310, GROUND_Y - 60);
    ctx.lineTo(510, GROUND_Y - 145);
    ctx.lineTo(740, GROUND_Y - 70);
    ctx.lineTo(960, GROUND_Y - 135);
    ctx.lineTo(960, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // Cell Games raised ring wall & pillars
    ctx.fillStyle = "#475569";
    ctx.fillRect(70, GROUND_Y - 34, ARENA_WIDTH - 140, 34);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(70, GROUND_Y - 38, ARENA_WIDTH - 140, 5);
    for (const px of [70, ARENA_WIDTH - 86]) {
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(px, GROUND_Y - 84, 16, 84);
    }
  } else {
    // Distant & foreground layered mountain ridges (Paozu, Wasteland, Kaioshin)
    ctx.fillStyle = pal.distant;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    const farPeaks = [80, 155, 220, 95, 390, 185, 570, 115, 760, 175, 960, 105];
    for (let i = 0; i < farPeaks.length; i += 2) {
      ctx.lineTo(farPeaks[i]!, GROUND_Y - farPeaks[i + 1]!);
    }
    ctx.lineTo(ARENA_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.horizon;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    const nearPeaks = [130, 88, 290, 130, 480, 72, 680, 122, 860, 76, 960, 110];
    for (let i = 0; i < nearPeaks.length; i += 2) {
      ctx.lineTo(nearPeaks[i]!, GROUND_Y - nearPeaks[i + 1]!);
    }
    ctx.lineTo(ARENA_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  // Ground plane with 3-stop gradient
  const ground = ctx.createLinearGradient(0, GROUND_Y, 0, ARENA_HEIGHT);
  ground.addColorStop(0, pal.groundTop);
  ground.addColorStop(0.45, pal.groundMid);
  ground.addColorStop(1, pal.groundBottom);
  ctx.fillStyle = ground;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y);

  // Perspective floor tiles for tournament rings
  if (arena === "budokai" || arena === "cell_games") {
    drawPerspectiveFloorGrid(ctx, "rgba(15, 23, 42, 0.22)");
  } else {
    // Natural terrain rocks & grass/cracks
    ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
    for (let x = 40; x < ARENA_WIDTH; x += 110) {
      ctx.fillRect(x, GROUND_Y + 18 + (x % 24), 28, 6);
      ctx.fillRect(x + 48, GROUND_Y + 42, 16, 5);
    }
  }

  // Crisp arena horizon rim
  ctx.fillStyle = pal.accent;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, 4);
}

function drawFighterWithShadow(ctx: CanvasRenderingContext2D, f: FighterState): void {
  const altitudeRatio = Math.max(0.35, 1 - (GROUND_Y - f.y) / 360);
  ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 4, 24 * altitudeRatio, 7 * altitudeRatio, 0, 0, Math.PI * 2);
  ctx.fill();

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
