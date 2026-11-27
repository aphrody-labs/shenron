// SPDX-License-Identifier: Apache-2.0

import {
  FIGHTERS,
  type ArenaId,
  type FighterId,
  type GameState,
} from "@aphrody/shenron-engine/pixel-engine";

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 480;
export const GROUND_Y = 320;

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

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

function drawBackdrop(ctx: CanvasRenderingContext2D, arena: ArenaId, time: number): void {
  const pal = ARENA_PALETTES[arena] ?? ARENA_PALETTES.budokai;

  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA_WIDTH, GROUND_Y);

  // Celestial bodies / arena landmarks
  if (arena === "namek") {
    // Twin Namek suns
    ctx.fillStyle = "rgba(255, 245, 190, 0.9)";
    ctx.beginPath();
    ctx.arc(180, 82, 26, 0, Math.PI * 2);
    ctx.arc(255, 112, 16, 0, Math.PI * 2);
    ctx.fill();
  } else if (arena === "kaiohshin") {
    ctx.fillStyle = "rgba(255, 214, 10, 0.35)";
    ctx.beginPath();
    ctx.arc(760, 86, 44, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.beginPath();
    ctx.arc(780, 74, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant silhouettes / mountains / stadium
  ctx.fillStyle = pal.horizon;
  if (arena === "budokai") {
    // Tournament wall + pillars
    ctx.fillRect(40, GROUND_Y - 72, ARENA_WIDTH - 80, 72);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(40, GROUND_Y - 76, ARENA_WIDTH - 80, 6);
    for (let x = 80; x <= ARENA_WIDTH - 80; x += 160) {
      ctx.fillStyle = "#e2d4b7";
      ctx.fillRect(x - 10, GROUND_Y - 128, 20, 128);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(x - 14, GROUND_Y - 134, 28, 8);
    }
  } else if (arena === "cell_games") {
    // Tiled Cell Games ring boundary
    ctx.fillRect(90, GROUND_Y - 26, ARENA_WIDTH - 180, 26);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2;
    for (let x = 90; x <= ARENA_WIDTH - 90; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y - 26);
      ctx.lineTo(x, GROUND_Y);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    const peaks = [90, 150, 260, 110, 420, 175, 590, 120, 760, 165, 960, 95];
    for (let i = 0; i < peaks.length; i += 2) {
      ctx.lineTo(peaks[i]!, GROUND_Y - peaks[i + 1]!);
    }
    ctx.lineTo(ARENA_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle scrolling speed-clouds
  ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 270 - time * (12 + i * 3)) % (ARENA_WIDTH + 160)) + (i % 2 === 0 ? 40 : 0);
    const drawX = cx < -120 ? cx + ARENA_WIDTH + 160 : cx;
    ctx.fillRect(drawX, 55 + i * 36, 96, 14);
  }

  // Ground plane
  const ground = ctx.createLinearGradient(0, GROUND_Y, 0, ARENA_HEIGHT);
  ground.addColorStop(0, pal.groundTop);
  ground.addColorStop(1, pal.groundBottom);
  ctx.fillStyle = ground;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, ARENA_HEIGHT - GROUND_Y);

  // Arena floor highlight line
  ctx.fillStyle = pal.accent;
  ctx.fillRect(0, GROUND_Y, ARENA_WIDTH, 4);
}

function getOutfitColors(fighterId: FighterId | undefined): {
  gi: string;
  accent: string;
  skin: string;
  hair: string;
} {
  switch (fighterId) {
    case "vegeta":
      return { gi: "#1d4ed8", accent: "#f8fafc", skin: "#f5cba7", hair: "#111827" };
    case "gohan":
      return { gi: "#6d28d9", accent: "#dc2626", skin: "#f5cba7", hair: "#111827" };
    case "piccolo":
      return { gi: "#7e22ce", accent: "#dc2626", skin: "#4ade80", hair: "#4ade80" };
    case "trunks":
      return { gi: "#2563eb", accent: "#f59e0b", skin: "#f5cba7", hair: "#c084fc" };
    case "frieza":
      return { gi: "#f8fafc", accent: "#9333ea", skin: "#e2e8f0", hair: "#7e22ce" };
    case "cell":
      return { gi: "#15803d", accent: "#111827", skin: "#4ade80", hair: "#111827" };
    case "buu":
      return { gi: "#f472b6", accent: "#facc15", skin: "#f9a8d4", hair: "#f9a8d4" };
    case "broly":
      return { gi: "#166534", accent: "#facc15", skin: "#f5cba7", hair: "#111827" };
    case "jiren":
      return { gi: "#dc2626", accent: "#111827", skin: "#cbd5e1", hair: "#94a3b8" };
    case "beerus":
      return { gi: "#1e293b", accent: "#facc15", skin: "#a855f7", hair: "#a855f7" };
    case "goku":
    default:
      return { gi: "#f97316", accent: "#1d4ed8", skin: "#f5cba7", hair: "#111827" };
  }
}

function drawPixelFighter(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    facing: number;
    fighterId?: FighterId;
    formLevel: number;
    guarding: boolean;
    auraColor: string;
    isPlayer: boolean;
    time: number;
    isAttacking: boolean;
    hpRatio: number;
  },
): void {
  const { x, y, facing, fighterId, formLevel, guarding, auraColor, isPlayer, time, isAttacking } =
    opts;
  const colors = getOutfitColors(fighterId);

  ctx.save();
  ctx.translate(x, y);

  // Ground shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 2, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Aura flames when transformed or charging
  if (formLevel > 0 || isPlayer) {
    const pulse = 1 + Math.sin(time * 16) * 0.08;
    ctx.save();
    ctx.globalAlpha = formLevel > 0 ? 0.45 : 0.18;
    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.ellipse(0, -34, 28 * pulse, 44 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.scale(facing, 1);

  // Legs (pixel-art blocks)
  ctx.fillStyle = colors.gi;
  ctx.fillRect(-12, -22, 10, 22);
  ctx.fillRect(2, -22, 10, 22);
  // Boots
  ctx.fillStyle = colors.accent;
  ctx.fillRect(-13, -7, 11, 7);
  ctx.fillRect(2, -7, 11, 7);

  // Torso
  ctx.fillStyle = colors.gi;
  ctx.fillRect(-14, -48, 28, 26);
  // Belt / Sash
  ctx.fillStyle = colors.accent;
  ctx.fillRect(-14, -27, 28, 5);

  // Arms (punch extension when attacking)
  ctx.fillStyle = colors.skin;
  if (isAttacking) {
    ctx.fillRect(10, -45, 22, 9);
    ctx.fillStyle = colors.accent;
    ctx.fillRect(26, -46, 8, 11);
  } else if (guarding) {
    ctx.fillRect(6, -47, 10, 18);
  } else {
    ctx.fillRect(-20, -45, 7, 16);
    ctx.fillRect(12, -45, 8, 16);
  }

  // Head
  ctx.fillStyle = colors.skin;
  ctx.fillRect(-10, -68, 20, 20);

  // Hair / Crown (gold/cyan/pink depending on formLevel)
  let hairColor = colors.hair;
  if (formLevel >= 1 && fighterId !== "piccolo" && fighterId !== "frieza" && fighterId !== "cell") {
    hairColor = auraColor;
  }
  ctx.fillStyle = hairColor;
  ctx.fillRect(-12, -76, 24, 10);
  // Spiky pixel tufts
  ctx.fillRect(-16, -72, 6, 8);
  ctx.fillRect(-4, -82, 8, 8);
  ctx.fillRect(8, -74, 8, 8);

  // Eyes
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(2, -62, 5, 4);

  // Guard barrier dome
  if (guarding) {
    ctx.strokeStyle = "rgba(56, 189, 248, 0.9)";
    ctx.fillStyle = "rgba(56, 189, 248, 0.2)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -38, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Enemy mini health bar above head
  if (!isPlayer) {
    const barW = 46;
    const barH = 6;
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(x - barW / 2 - 1, y - 94, barW + 2, barH + 2);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(x - barW / 2, y - 93, barW * Math.max(0, Math.min(1, opts.hpRatio)), barH);
  }
}

export function renderArenaFrame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  particles: Particle[],
  floatingTexts: FloatingText[],
): void {
  ctx.save();

  // Screen shake
  if (state.screenShake > 0.1) {
    const sx = (Math.random() - 0.5) * state.screenShake * 2.4;
    const sy = (Math.random() - 0.5) * state.screenShake * 2.4;
    ctx.translate(sx, sy);
  }

  drawBackdrop(ctx, state.arena, state.time);

  // Draw enemies
  for (const enemy of state.enemies) {
    const maxHp = enemy.maxHp ?? Math.max(40, enemy.hp);
    const eDef = enemy.fighterId ? FIGHTERS[enemy.fighterId] : undefined;
    drawPixelFighter(ctx, {
      x: enemy.x,
      y: enemy.y,
      facing: enemy.facing ?? -1,
      fighterId: enemy.fighterId,
      formLevel: enemy.formLevel ?? 0,
      guarding: Boolean(enemy.guarding),
      auraColor: eDef?.themeColor ?? "#ef4444",
      isPlayer: false,
      time: state.time,
      isAttacking: enemy.cooldown > 0.65,
      hpRatio: enemy.hp / maxHp,
    });
  }

  // Draw player
  const p = state.player;
  const pDef = FIGHTERS[p.fighterId];
  const formDef = pDef.forms[p.formLevel] ?? pDef.forms[0]!;
  drawPixelFighter(ctx, {
    x: p.x,
    y: p.y,
    facing: p.facing,
    fighterId: p.fighterId,
    formLevel: p.formLevel,
    guarding: p.guarding,
    auraColor: formDef.auraColor,
    isPlayer: true,
    time: state.time,
    isAttacking: p.cooldown > 0.14,
    hpRatio: p.hp / p.maxHp,
  });

  // Draw shots & beams
  for (const s of state.shots) {
    const color = s.color ?? "#38bdf8";
    if (s.isBeam) {
      const w = s.width ?? 120;
      const h = s.height ?? 22;
      ctx.save();
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.fillRect(s.x - w / 2, s.y - h / 2, w, h);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(s.x - w / 2 + 4, s.y - h / 4, w - 8, h / 2);
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Draw Beam Clash
  if (state.clash?.active) {
    const c = state.clash;
    const clashX = Math.max(120, Math.min(ARENA_WIDTH - 120, c.x + c.tension * 2.5));
    ctx.save();
    // Player beam
    ctx.fillStyle = formDef.auraColor;
    ctx.fillRect(p.x + 20, c.y - 14, Math.max(10, clashX - (p.x + 20)), 28);
    // Enemy beam
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(clashX, c.y - 14, Math.max(10, ARENA_WIDTH - 100 - clashX), 28);
    // Clash core orb
    const r = 28 + Math.sin(state.time * 24) * 6;
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#facc15";
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(clashX, c.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Particles
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.restore();
  }

  // Floating combat texts
  ctx.font = "bold 16px monospace";
  ctx.textAlign = "center";
  for (const ft of floatingTexts) {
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
