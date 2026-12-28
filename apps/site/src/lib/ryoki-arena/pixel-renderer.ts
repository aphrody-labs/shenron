// SPDX-License-Identifier: Apache-2.0
import type {
  AppearanceConfig,
  ArenaMapDef,
  FighterAnimState,
  TransformationConfig,
  WeaponId,
} from "./types";

export interface DrawFighterOptions {
  x: number;
  y: number;
  facing: 1 | -1;
  state: FighterAnimState;
  time: number;
  scale?: number;
  appearance: AppearanceConfig;
  transformation: TransformationConfig;
  transformed: boolean;
  charging?: boolean;
  flying?: boolean;
  weapon: WeaponId;
  hitFlash?: number;
  hpRatio?: number;
  kiRatio?: number;
  label?: string;
  labelColor?: string;
  auraIntensity?: number;
}

function r(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: "blue" | "red" | "purple",
  time: number,
) {
  const pulse = 0.8 + Math.sin(time * 3 + x * 0.02) * 0.2;
  const palette =
    type === "red"
      ? ["#7f1d1d", "#ef4444", "#fca5a5"]
      : type === "purple"
        ? ["#4c1d95", "#a855f7", "#e9d5ff"]
        : ["#0c4a6e", "#38bdf8", "#bae6fd"];
  ctx.save();
  ctx.globalAlpha = pulse;
  r(ctx, x - 4, y - 18, 8, 18, palette[0]!);
  r(ctx, x - 2, y - 24, 6, 20, palette[1]!);
  r(ctx, x, y - 22, 2, 12, palette[2]!);
  r(ctx, x + 5, y - 12, 6, 12, palette[1]!);
  r(ctx, x - 9, y - 10, 5, 10, palette[1]!);
  ctx.restore();
}

export function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  map: ArenaMapDef,
  time: number,
) {
  const { width: w, height: h } = map;
  ctx.imageSmoothingEnabled = false;

  // Sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, map.skyTop);
  grad.addColorStop(0.55, map.skyMid);
  grad.addColorStop(1, map.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (map.id === "namek_violet") {
    // Three suns of purple Namek
    r(ctx, 180, 90, 56, 56, "#f5d0fe");
    r(ctx, 188, 98, 40, 40, "#ffffff");
    r(ctx, 980, 120, 42, 42, "#e9d5ff");
    r(ctx, 880, 82, 24, 24, "#fde68a");

    // Distant purple hills
    for (let i = 0; i < 8; i++) {
      const hx = i * 185 - 40;
      const hh = 110 + (i % 3) * 45;
      r(ctx, hx, 470 - hh, 210, hh + 140, i % 2 === 0 ? "#3b1764" : "#4c1d95");
      r(ctx, hx + 16, 470 - hh, 178, 10, "#7e22ce");
    }

    // Iconic ajisa trees in violet tones
    const trees = [90, 310, 620, 940, 1170];
    for (const tx of trees) {
      r(ctx, tx, 470, 16, 140, "#581c87");
      r(ctx, tx - 30, 426, 76, 48, "#6d28d9");
      r(ctx, tx - 22, 412, 60, 20, "#a855f7");
      r(ctx, tx - 10, 404, 34, 10, "#d8b4fe");
    }

    // Emerald sea band
    r(ctx, 0, 540, w, 72, "#0f766e");
    for (let x = 0; x < w; x += 64) {
      const shift = Math.sin(time * 2 + x * 0.04) * 8;
      r(ctx, x + shift, 558, 36, 4, "#2dd4bf");
      r(ctx, x - shift + 18, 580, 28, 3, "#5eead4");
    }
  } else if (map.id === "lava_cave") {
    // Deep cave silhouettes & stalactites (Dragon Crystal vibe)
    for (let i = 0; i < 14; i++) {
      const sx = i * 98;
      const sh = 65 + ((i * 37) % 90);
      r(ctx, sx, 0, 46, sh, "#0f172a");
      r(ctx, sx + 10, sh, 26, 36, "#0f172a");
      r(ctx, sx + 18, sh + 36, 10, 22, "#1e293b");
    }
    // Glowing hanging lantern
    const lx = w / 2;
    r(ctx, lx - 2, 0, 4, 62, "#475569");
    r(ctx, lx - 14, 62, 28, 30, "#1e293b");
    r(ctx, lx - 9, 68, 18, 18, "#fb923c");
    r(ctx, lx - 5, 72, 10, 10, "#fef08a");

    // Background pillars
    for (const px of [210, 560, 990]) {
      r(ctx, px, 0, 74, h, "#0f172a");
      r(ctx, px + 8, 0, 12, h, "#1e293b");
    }
  } else {
    // Twilight forest (Dragon Crystal title vibe)
    r(ctx, 180, 95, 72, 72, "#fdf2f8");
    r(ctx, 190, 105, 52, 52, "#fce7f3");
    r(ctx, 970, 88, 96, 96, "#f5d0fe");
    r(ctx, 986, 104, 64, 64, "#fae8ff");

    for (let i = 0; i < 11; i++) {
      const tx = i * 124 - 10;
      const th = 140 + ((i * 29) % 100);
      r(ctx, tx + 24, 610 - th, 16, th, "#2e1065");
      r(ctx, tx - 14, 580 - th, 92, 58, "#4c1d95");
      r(ctx, tx + 4, 560 - th, 56, 26, "#6d28d9");
    }
  }

  // Platforms with pixel bevels & cracks
  for (const p of map.platforms) {
    r(ctx, p.x, p.y, p.w, p.h, map.platformMain);
    r(ctx, p.x, p.y, p.w, 6, map.platformEdge);
    r(ctx, p.x, p.y + p.h - 4, p.w, 4, "#020617");

    // Pixel rock tile detail
    for (let bx = p.x + 8; bx < p.x + p.w - 16; bx += 28) {
      r(ctx, bx, p.y + 10, 14, 6, map.platformEdge);
      if (p.h > 40) {
        r(ctx, bx + 4, p.y + 28, 18, 12, "#0f172a");
        r(ctx, bx + 12, p.y + 54, 16, 10, "#0f172a");
      }
    }

    if (p.hasCrystals) {
      drawCrystal(ctx, p.x + 28, p.y, p.hasCrystals, time);
      drawCrystal(ctx, p.x + p.w - 34, p.y, p.hasCrystals, time + 1.4);
    }
  }

  // Animated lava floor on lava_cave
  if (map.hazardType === "lava" && map.hazardY) {
    const ly = map.hazardY;
    r(ctx, 0, ly, w, h - ly, "#ea580c");
    r(ctx, 0, ly, w, 12, "#facc15");
    for (let lx = 0; lx < w; lx += 32) {
      const wave = Math.sin(time * 5 + lx * 0.08) * 5;
      r(ctx, lx, ly + wave - 3, 22, 8, "#fef08a");
      r(ctx, lx + 12, ly + 18 + wave, 14, 8, "#f97316");
    }
  }
}

function drawAura(
  ctx: CanvasRenderingContext2D,
  style: string,
  color: string,
  time: number,
  intensity: number,
) {
  if (intensity <= 0.05) return;
  const flicker = 0.9 + Math.sin(time * 24) * 0.14;
  ctx.save();
  ctx.globalAlpha = Math.min(0.9, intensity * 0.72 * flicker);

  const w = 44 * (0.9 + intensity * 0.25);
  const h = 68 * (0.9 + intensity * 0.28);

  // Outer flame
  r(ctx, -w / 2, -h + 12, w, h, color);
  r(ctx, -w / 2 - 6, -h * 0.65, w + 12, h * 0.65, color);

  // Flame spikes
  for (let i = -2; i <= 2; i++) {
    const sh = 14 + ((Math.sin(time * 18 + i * 2.1) + 1) * 12) * intensity;
    r(ctx, i * 10 - 4, -h + 12 - sh, 8, sh + 6, color);
  }

  // Inner bright core
  ctx.globalAlpha = Math.min(0.85, intensity * 0.55);
  r(ctx, -w * 0.28, -h * 0.75 + 10, w * 0.56, h * 0.75, "#ffffff");

  // Special sparks/lightning
  if (style === "aura_lightning" || style === "aura_torikyo") {
    ctx.strokeStyle = style === "aura_torikyo" ? "#facc15" : "#e0f2fe";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const ang = time * 10 + i * 2.1;
      const sx = Math.cos(ang) * (w * 0.6);
      const sy = -h * 0.45 + Math.sin(ang * 1.4) * 20;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 6, sy - 8);
      ctx.lineTo(sx - 4, sy - 16);
      ctx.stroke();
    }
  }
  if (style === "aura_galaxy" || style === "aura_torikyo") {
    for (let i = 0; i < 5; i++) {
      const py = -((time * 48 + i * 19) % h);
      const px = Math.sin(time * 4 + i * 1.7) * (w * 0.55);
      r(ctx, px, py, 3, 3, i % 2 === 0 ? "#ffffff" : "#facc15");
    }
  }

  ctx.restore();
}

function drawWeapon(
  ctx: CanvasRenderingContext2D,
  weapon: WeaponId,
  state: FighterAnimState,
  swingOffset: number,
) {
  if (weapon === "none") return;
  const attacking = state === "light" || state === "medium" || state === "heavy";
  ctx.save();
  ctx.translate(10 + swingOffset, -28);
  if (attacking) ctx.rotate(-0.45 + swingOffset * 0.04);

  if (weapon === "epee") {
    r(ctx, -2, -4, 6, 4, "#facc15");
    r(ctx, 2, -26, 5, 24, "#e2e8f0");
    r(ctx, 4, -24, 2, 20, "#38bdf8");
    r(ctx, 2, -30, 3, 4, "#f8fafc");
  } else if (weapon === "katana") {
    r(ctx, -2, -2, 8, 3, "#f43f5e");
    r(ctx, 2, -34, 3, 32, "#f8fafc");
    r(ctx, 3, -34, 1, 32, "#94a3b8");
  } else if (weapon === "pistolet") {
    r(ctx, 0, -4, 14, 6, "#334155");
    r(ctx, 10, -3, 6, 4, "#22d3ee");
    r(ctx, 0, 2, 4, 6, "#1e293b");
  } else if (weapon === "faux") {
    r(ctx, 2, -38, 3, 48, "#334155");
    r(ctx, -8, -42, 28, 6, "#ec4899");
    r(ctx, -14, -36, 12, 8, "#a855f7");
  } else if (weapon === "lance") {
    r(ctx, 0, -46, 3, 56, "#f59e0b");
    r(ctx, -2, -56, 7, 12, "#fef08a");
  } else if (weapon === "gants") {
    r(ctx, -2, -6, 12, 10, "#dc2626");
    r(ctx, 0, -4, 8, 4, "#facc15");
  }

  ctx.restore();
}

function drawHair(
  ctx: CanvasRenderingContext2D,
  style: string,
  color: string,
) {
  if (style === "bald") return;
  const outline = "#090d16";
  // Base crown
  r(ctx, -10, -56, 20, 8, outline);
  r(ctx, -8, -54, 16, 6, color);

  if (style === "spiky_base") {
    r(ctx, -14, -58, 10, 8, outline);
    r(ctx, -12, -57, 8, 6, color);
    r(ctx, -6, -64, 10, 10, outline);
    r(ctx, -4, -62, 7, 8, color);
    r(ctx, 2, -62, 12, 8, outline);
    r(ctx, 3, -60, 10, 6, color);
  } else if (style === "spiky_ascended" || style === "divine_spike") {
    r(ctx, -12, -64, 10, 12, outline);
    r(ctx, -10, -62, 7, 10, color);
    r(ctx, -4, -70, 10, 16, outline);
    r(ctx, -2, -68, 7, 14, color);
    r(ctx, 4, -64, 10, 12, outline);
    r(ctx, 5, -62, 7, 10, color);
  } else if (style === "widow") {
    r(ctx, -8, -64, 16, 12, outline);
    r(ctx, -6, -62, 12, 10, color);
    r(ctx, -2, -50, 4, 4, color);
  } else if (style === "ponytail") {
    r(ctx, -14, -56, 8, 16, outline);
    r(ctx, -13, -54, 6, 13, color);
  } else if (style === "long_wild" || style === "cascade") {
    r(ctx, -16, -56, 14, 28, outline);
    r(ctx, -14, -54, 11, 24, color);
    r(ctx, -4, -66, 12, 14, color);
  } else if (style === "torikyo") {
    r(ctx, -14, -66, 10, 14, "#f43f5e");
    r(ctx, -4, -72, 10, 18, "#f8fafc");
    r(ctx, 6, -66, 10, 14, "#f43f5e");
  }
}

export function drawPixelFighter(ctx: CanvasRenderingContext2D, opts: DrawFighterOptions) {
  const scale = opts.scale ?? 1.5;
  const hairStyle = opts.transformed ? opts.transformation.hairStyle : opts.appearance.hairStyle;
  const hairColor = opts.transformed ? opts.transformation.hairColor : opts.appearance.hairColor;
  const irisColor = opts.transformed ? opts.transformation.irisColor : opts.appearance.irisColor;
  const auraStyle = opts.transformed ? opts.transformation.auraStyle : opts.appearance.auraStyle;
  const auraColor = opts.transformed ? opts.transformation.auraColor : opts.appearance.auraColor;

  const auraPower =
    opts.auraIntensity ??
    (opts.charging ? 1.1 : opts.transformed ? 0.82 : opts.flying ? 0.45 : opts.state === "sprint" ? 0.55 : 0);

  const bob =
    opts.state === "idle"
      ? Math.sin(opts.time * 6) * 1.5
      : opts.state === "fly"
        ? Math.sin(opts.time * 8) * 2.5
        : opts.state === "run" || opts.state === "sprint"
          ? Math.abs(Math.sin(opts.time * 16)) * -3
          : 0;

  const punchOffset =
    opts.state === "light" ? 10 : opts.state === "medium" ? 14 : opts.state === "heavy" ? 18 : 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(opts.x), Math.round(opts.y));

  // Shadow on ground if not flying too high
  if (!opts.flying) {
    ctx.save();
    ctx.globalAlpha = 0.3;
    r(ctx, -20, -4, 40, 6, "#000000");
    ctx.restore();
  }

  ctx.save();
  ctx.scale(opts.facing * scale, scale);
  ctx.translate(0, bob);

  if (opts.state === "ko") {
    ctx.rotate(-1.45);
    ctx.translate(10, -8);
  } else if (opts.state === "sprint" || opts.state === "fly") {
    ctx.rotate(0.22);
  } else if (opts.state === "hit") {
    ctx.rotate(-0.18);
  }

  // Aura behind body
  drawAura(ctx, auraStyle, auraColor, opts.time, auraPower);

  // Cape for royal_cape or torikyo_mantle
  if (
    opts.appearance.topStyle === "royal_cape" ||
    opts.appearance.topStyle === "torikyo_mantle"
  ) {
    const sway = Math.sin(opts.time * 8) * 4;
    r(ctx, -18 - sway * 0.4, -36, 14, 30, "#090d16");
    r(ctx, -16 - sway * 0.4, -34, 11, 26, opts.appearance.topStyle === "royal_cape" ? "#dc2626" : "#f43f5e");
  }

  // Boots & legs
  const legStride =
    opts.state === "walk" || opts.state === "run" || opts.state === "sprint"
      ? Math.sin(opts.time * 16) * 6
      : 0;

  // Back leg
  r(ctx, -10 - legStride * 0.5, -18, 9, 12, "#090d16");
  r(ctx, -8 - legStride * 0.5, -17, 6, 10, opts.appearance.bottomColor);
  r(ctx, -10 - legStride * 0.5, -8, 10, 8, "#090d16");
  r(ctx, -8 - legStride * 0.5, -7, 7, 6, opts.appearance.bootsColor);

  // Front leg
  r(ctx, 1 + legStride * 0.5, -18, 9, 12, "#090d16");
  r(ctx, 2 + legStride * 0.5, -17, 6, 10, opts.appearance.bottomColor);
  r(ctx, 1 + legStride * 0.5, -8, 11, 8, "#090d16");
  r(ctx, 2 + legStride * 0.5, -7, 8, 6, opts.appearance.bootsColor);

  // Torso / Outfit
  r(ctx, -11, -38, 22, 22, "#090d16");
  r(ctx, -9, -36, 18, 18, opts.appearance.topColor);
  // Belt / armor stripe
  r(ctx, -9, -22, 18, 4, opts.appearance.topStyle === "armor_saiyan" ? "#334155" : "#1d4ed8");
  if (opts.appearance.topStyle === "vest_fusion") {
    r(ctx, -9, -36, 5, 16, "#facc15");
    r(ctx, 4, -36, 5, 16, "#facc15");
  }
  if (opts.appearance.topStyle === "armor_saiyan" || opts.appearance.topStyle === "god_robe") {
    r(ctx, -11, -36, 22, 6, "#f8fafc");
  }

  // Head
  r(ctx, -9, -52, 18, 16, "#090d16");
  r(ctx, -7, -50, 14, 13, opts.appearance.skinColor);

  // Eyes / Iris
  r(ctx, 1, -46, 5, 4, "#ffffff");
  r(ctx, 3, -45, 3, 3, irisColor);
  // Eyebrow
  r(ctx, 0, -48, 6, 2, hairColor);

  // Mask / accessory
  if (opts.appearance.maskStyle === "bandana") {
    r(ctx, -8, -50, 16, 4, opts.appearance.maskColor);
    r(ctx, -14, -49, 6, 4, opts.appearance.maskColor);
  } else if (opts.appearance.maskStyle === "scouter") {
    r(ctx, -1, -47, 8, 6, "#22c55e");
    r(ctx, -4, -45, 4, 2, "#e2e8f0");
  } else if (opts.appearance.maskStyle === "visor") {
    r(ctx, -1, -47, 8, 4, "#ef4444");
  } else if (opts.appearance.maskStyle === "shadow_mask" || opts.appearance.maskStyle === "oni_mask") {
    r(ctx, -8, -44, 16, 8, "#0f172a");
    r(ctx, 1, -45, 5, 3, opts.appearance.maskStyle === "oni_mask" ? "#f59e0b" : "#ec4899");
  }

  // Hair
  drawHair(ctx, hairStyle, hairColor);

  // Weapon
  drawWeapon(ctx, opts.weapon, opts.state, punchOffset);

  // Front arm / fist
  const armY = opts.state === "guard" ? -36 : opts.state === "charge" ? -30 : -32;
  r(ctx, 2 + punchOffset * 0.7, armY, 12, 8, "#090d16");
  r(ctx, 4 + punchOffset * 0.7, armY + 1, 8, 6, opts.appearance.skinColor);
  r(ctx, 8 + punchOffset * 0.7, armY + 1, 5, 6, opts.appearance.glovesColor);

  // Hit flash overlay
  if (opts.hitFlash && opts.hitFlash > 0) {
    ctx.globalAlpha = 0.6;
    r(ctx, -12, -58, 24, 58, "#ffffff");
  }

  ctx.restore();

  // Overhead nameplate & mini bars (Dragon Crystal style)
  if (opts.label && opts.state !== "ko") {
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "#000000";
    ctx.fillText(opts.label, 1, -104);
    ctx.fillStyle = opts.labelColor ?? "#fef08a";
    ctx.fillText(opts.label, 0, -105);

    if (typeof opts.hpRatio === "number") {
      r(ctx, -24, -100, 48, 6, "#0f172a");
      r(ctx, -23, -99, Math.max(0, 46 * opts.hpRatio), 4, opts.hpRatio > 0.35 ? "#22c55e" : "#ef4444");
    }
    if (typeof opts.kiRatio === "number") {
      r(ctx, -24, -93, 48, 4, "#0f172a");
      r(ctx, -23, -92, Math.max(0, 46 * opts.kiRatio), 2, "#38bdf8");
    }
  }

  ctx.restore();
}

export function drawFighterPortrait(
  canvas: HTMLCanvasElement,
  appearance: AppearanceConfig,
  transformation: TransformationConfig,
  transformed: boolean,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = transformed ? transformation.auraColor : "#1e3a8a";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
  ctx.fillRect(0, h * 0.55, w, h * 0.45);

  const hairColor = transformed ? transformation.hairColor : appearance.hairColor;
  const irisColor = transformed ? transformation.irisColor : appearance.irisColor;

  ctx.save();
  ctx.translate(w / 2, h + 22);
  ctx.scale(2.3, 2.3);
  r(ctx, -10, -28, 20, 20, "#090d16");
  r(ctx, -8, -26, 16, 16, appearance.skinColor);
  // Eyes
  r(ctx, -6, -20, 5, 4, "#ffffff");
  r(ctx, 1, -20, 5, 4, "#ffffff");
  r(ctx, -4, -19, 3, 3, irisColor);
  r(ctx, 3, -19, 3, 3, irisColor);
  // Hair spikes
  r(ctx, -11, -34, 22, 9, "#090d16");
  r(ctx, -9, -32, 18, 7, hairColor);
  r(ctx, -6, -38, 12, 8, hairColor);
  ctx.restore();
}
