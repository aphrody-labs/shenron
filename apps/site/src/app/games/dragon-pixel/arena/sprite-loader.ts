// SPDX-License-Identifier: Apache-2.0

import charactersData from "./characters.json";

export type AnimState =
  | "idle"
  | "move"
  | "fly"
  | "melee_1"
  | "melee_2"
  | "melee_3"
  | "ki_charge"
  | "ki_blast"
  | "special"
  | "block"
  | "teleport"
  | "transform"
  | "hit"
  | "ko";

export interface FrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
  anchorX?: number;
  anchorY?: number;
}

export interface CharacterDefinition {
  id: string;
  name: string;
  tier: number;
  price: number;
  stats: {
    hp: number;
    attack: number;
    kiMax: number;
    speed: number;
    kiRegen: number;
  };
  moves: {
    blastName: string;
    specialName: string;
    ultimateName: string;
    beamColor: string;
    ultimateColor: string;
  };
  transformations: {
    level: number;
    name: string;
    auraColor: string;
    hairColor: string;
    statMultiplier: number;
  }[];
  palette: {
    gi: string;
    accent: string;
    skin: string;
    hair: string;
    aura: string;
  };
  sprites: {
    sheetUrl: string;
    chromaKey?: string;
    mode: "grid" | "rects";
    frameWidth?: number;
    frameHeight?: number;
    animations: Partial<Record<AnimState, FrameRect[]>>;
  };
}

export const CHARACTERS: CharacterDefinition[] = charactersData as CharacterDefinition[];

export const CHARACTER_MAP: Record<string, CharacterDefinition> = Object.fromEntries(
  CHARACTERS.map((c) => [c.id, c]),
);

export function getCharacter(id: string): CharacterDefinition {
  return CHARACTER_MAP[id] ?? CHARACTERS[0]!;
}

interface LoadedSheet {
  status: "loading" | "ready" | "missing";
  canvas?: HTMLCanvasElement;
}

const sheetCache = new Map<string, LoadedSheet>();

function parseHexColor(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length !== 6) return null;
  const n = Number.parseInt(clean, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function requestSpritesheet(sheetUrl: string, chromaKey?: string): LoadedSheet {
  const key = `${sheetUrl}::${chromaKey ?? ""}`;
  const existing = sheetCache.get(key);
  if (existing) return existing;

  const entry: LoadedSheet = { status: "loading" };
  sheetCache.set(key, entry);

  if (typeof window === "undefined" || typeof Image === "undefined") {
    entry.status = "missing";
    return entry;
  }

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    const offscreen = document.createElement("canvas");
    offscreen.width = img.width;
    offscreen.height = img.height;
    const octx = offscreen.getContext("2d");
    if (!octx) {
      entry.status = "missing";
      return;
    }
    octx.imageSmoothingEnabled = false;
    octx.drawImage(img, 0, 0);

    const rgb = chromaKey ? parseHexColor(chromaKey) : null;
    if (rgb) {
      const imgData = octx.getImageData(0, 0, offscreen.width, offscreen.height);
      const d = imgData.data;
      const [kr, kg, kb] = rgb;
      for (let i = 0; i < d.length; i += 4) {
        const dr = Math.abs(d[i]! - kr);
        const dg = Math.abs(d[i + 1]! - kg);
        const db = Math.abs(d[i + 2]! - kb);
        if (dr <= 18 && dg <= 18 && db <= 18) {
          d[i + 3] = 0;
        }
      }
      octx.putImageData(imgData, 0, 0);
    }

    entry.canvas = offscreen;
    entry.status = "ready";
  };
  img.onerror = () => {
    entry.status = "missing";
  };
  img.src = sheetUrl;

  return entry;
}

export function drawCharacterSprite(
  ctx: CanvasRenderingContext2D,
  opts: {
    character: CharacterDefinition;
    x: number;
    y: number;
    facing: 1 | -1;
    anim: AnimState;
    animTime: number;
    formLevel: number;
    guarding: boolean;
    scale?: number;
  },
): void {
  const { character, x, y, facing, anim, animTime, formLevel, guarding, scale = 1.6 } = opts;
  const form =
    character.transformations[Math.min(formLevel, character.transformations.length - 1)] ??
    character.transformations[0]!;
  const auraColor = form.auraColor;
  const hairColor = form.hairColor;

  // Multi-layered anime Ki aura behind sprite
  if (formLevel > 0 || anim === "ki_charge" || anim === "transform") {
    const pulse = 1 + Math.sin(animTime * (anim === "ki_charge" ? 30 : 16)) * 0.14;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = anim === "ki_charge" || anim === "transform" ? 0.55 : 0.36;
    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.ellipse(0, -38, 32 * pulse, 50 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner bright flame core
    ctx.globalAlpha = anim === "ki_charge" ? 0.45 : 0.25;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(0, -34, 18 * pulse, 34 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lightning sparks on SSJ2+ or Ki charge
    if (formLevel >= 2 || anim === "ki_charge") {
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      const flicker = Math.sin(animTime * 40) * 6;
      ctx.beginPath();
      ctx.moveTo(-22, -12);
      ctx.lineTo(-14 + flicker, -38);
      ctx.lineTo(-20, -58);
      ctx.moveTo(22, -12);
      ctx.lineTo(14 - flicker, -38);
      ctx.lineTo(20, -58);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Try external PNG spritesheet if configured
  const frames = character.sprites.animations[anim] ?? character.sprites.animations.idle;
  if (frames && frames.length > 0 && character.sprites.sheetUrl) {
    const sheet = requestSpritesheet(character.sprites.sheetUrl, character.sprites.chromaKey);
    if (sheet.status === "ready" && sheet.canvas) {
      const idx = Math.floor(animTime * 10) % frames.length;
      const frame = frames[idx]!;
      const ax = frame.anchorX ?? frame.w / 2;
      const ay = frame.anchorY ?? frame.h;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(x, y);
      ctx.scale(facing * scale, scale);
      ctx.drawImage(sheet.canvas, frame.x, frame.y, frame.w, frame.h, -ax, -ay, frame.w, frame.h);
      ctx.restore();
      if (guarding) drawGuardBarrier(ctx, x, y);
      return;
    }
  }

  drawDetailedPixelSprite(ctx, {
    character,
    x,
    y,
    facing,
    anim,
    animTime,
    hairColor,
    auraColor,
    guarding,
  });
}

function drawGuardBarrier(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.95)";
  ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -38, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function outlinedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline = "#0f172a",
): void {
  ctx.fillStyle = outline;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function drawDetailedPixelSprite(
  ctx: CanvasRenderingContext2D,
  opts: {
    character: CharacterDefinition;
    x: number;
    y: number;
    facing: 1 | -1;
    anim: AnimState;
    animTime: number;
    hairColor: string;
    auraColor: string;
    guarding: boolean;
  },
): void {
  const { character, x, y, facing, anim, animTime, hairColor, auraColor, guarding } = opts;
  const pal = character.palette;
  const bob = anim === "idle" ? Math.sin(animTime * 5) * 1.5 : 0;
  const stride = anim === "move" ? Math.sin(animTime * 18) * 6 : 0;
  const isSaiyanArmor = character.id === "vegeta_base" || character.id === "vegeta_majin";

  ctx.save();
  ctx.translate(x, y + bob);
  if (anim === "teleport") ctx.globalAlpha = 0.4;
  ctx.scale(facing, 1);

  if (anim === "ko") {
    ctx.translate(0, -10);
    ctx.rotate(-Math.PI / 2);
  } else if (anim === "fly") {
    ctx.rotate(0.24);
  } else if (anim === "hit") {
    ctx.rotate(-0.16);
  } else if (anim === "melee_3") {
    ctx.rotate(0.14);
  }

  // Flowing cape behind torso (Piccolo & Kid Buu)
  if (character.id === "piccolo" || character.id === "kid_buu") {
    const capeWave = Math.sin(animTime * 10) * 3;
    outlinedRect(
      ctx,
      -20,
      -52,
      10,
      36 + capeWave * 0.4,
      character.id === "piccolo" ? "#f8fafc" : "#7e22ce",
    );
  }

  // Tail (Frieza)
  if (character.id === "freezer") {
    const tailSwing = Math.sin(animTime * 8) * 4;
    outlinedRect(ctx, -26, -22 + tailSwing * 0.3, 14, 5, "#e2e8f0");
    outlinedRect(ctx, -30, -30 + tailSwing * 0.5, 5, 10, "#cbd5e1");
  }

  // Cell bio-wings
  if (character.id === "cell_parfait") {
    outlinedRect(ctx, -25, -50, 11, 30, "#111827");
    ctx.fillStyle = "#15803d";
    ctx.fillRect(-23, -46, 5, 22);
  }

  // Legs & Boots
  if (anim === "melee_2") {
    // High kick pose
    outlinedRect(ctx, -11, -24, 9, 24, pal.gi);
    outlinedRect(ctx, -12, -8, 10, 8, pal.accent);
    outlinedRect(ctx, 4, -34, 20, 8, pal.gi);
    outlinedRect(ctx, 20, -35, 8, 9, pal.accent);
  } else if (anim === "fly") {
    outlinedRect(ctx, -13, -26, 9, 18, pal.gi);
    outlinedRect(ctx, 1, -22, 9, 16, pal.gi);
    outlinedRect(ctx, -14, -13, 10, 6, pal.accent);
    outlinedRect(ctx, 1, -11, 10, 6, pal.accent);
  } else {
    // Back leg
    outlinedRect(ctx, -12 - stride * 0.5, -24, 9, 24, pal.gi);
    outlinedRect(ctx, -13 - stride * 0.5, -8, 11, 8, pal.accent);
    // Front leg
    outlinedRect(ctx, 2 + stride * 0.5, -24, 9, 24, pal.gi);
    outlinedRect(ctx, 2 + stride * 0.5, -8, 11, 8, pal.accent);
  }

  // Torso (with shirt/armor shading)
  const torsoW = character.id === "krilin" ? 24 : 28;
  outlinedRect(ctx, -torsoW / 2, -52, torsoW, 28, pal.gi);

  if (isSaiyanArmor) {
    // White Saiyan chest armor + gold straps + shoulder pads
    outlinedRect(ctx, -torsoW / 2 + 1, -52, torsoW - 2, 22, "#f8fafc");
    ctx.fillStyle = "#eab308";
    ctx.fillRect(-torsoW / 2 + 2, -46, torsoW - 4, 4);
    outlinedRect(ctx, -torsoW / 2 - 4, -55, 8, 8, "#f8fafc");
    outlinedRect(ctx, torsoW / 2 - 4, -55, 8, 8, "#f8fafc");
  } else {
    // Undershirt V-neck & belt/sash
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-5, -52, 10, 8);
    ctx.fillRect(-torsoW / 2, -29, torsoW, 5);
    // Belt tie flutter
    ctx.fillRect(6, -24, 4, 8);
  }

  // Arms + Wristbands + Action Poses
  if (anim === "melee_1" || anim === "melee_3") {
    // Punching forward with glowing fist
    outlinedRect(ctx, 6, -48, 22, 8, pal.skin);
    outlinedRect(ctx, 18, -48, 6, 8, pal.accent); // wristband
    outlinedRect(ctx, 24, -49, 8, 10, pal.skin);
    if (anim === "melee_3") {
      // Heavy impact ring
      ctx.strokeStyle = auraColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(34, -44, 10, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }
    outlinedRect(ctx, -18, -48, 7, 16, pal.skin);
  } else if (anim === "ki_blast" || anim === "special") {
    // Two-handed energy thrust
    outlinedRect(ctx, 8, -46, 18, 8, pal.skin);
    outlinedRect(ctx, 18, -46, 5, 8, pal.accent);
    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.arc(30, -42, anim === "special" ? 10 : 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (anim === "ki_charge" || anim === "transform") {
    // Clenched power-up fists
    outlinedRect(ctx, -21, -44, 8, 16, pal.skin);
    outlinedRect(ctx, 13, -44, 8, 16, pal.skin);
  } else if (guarding || anim === "block") {
    // Crossed guard arms
    outlinedRect(ctx, 6, -52, 9, 20, pal.skin);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(6, -40, 9, 5);
  } else {
    outlinedRect(ctx, -20, -48 + stride * 0.25, 7, 18, pal.skin);
    outlinedRect(ctx, 13, -48 - stride * 0.25, 7, 18, pal.skin);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-20, -36 + stride * 0.25, 7, 4);
    ctx.fillRect(13, -36 - stride * 0.25, 7, 4);
  }

  // Head + Jawline
  outlinedRect(ctx, -10, -73, 20, 20, pal.skin);

  // Expressive Eyes & Battle Brow
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(1, -67, 6, 4);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(4, -67, 3, 4);
  ctx.fillRect(0, -69, 8, 2); // Determined brow

  // Character-specific headgear & hair
  if (character.id === "piccolo") {
    // Namekian antennae
    outlinedRect(ctx, -6, -85, 3, 12, pal.skin);
    outlinedRect(ctx, 3, -85, 3, 12, pal.skin);
  } else if (character.id === "krilin") {
    ctx.fillStyle = "#7c2d12";
    ctx.fillRect(2, -71, 2, 2);
    ctx.fillRect(5, -71, 2, 2);
    ctx.fillRect(2, -68, 2, 2);
    ctx.fillRect(5, -68, 2, 2);
  } else if (character.id === "freezer") {
    // Purple bio-dome on top
    outlinedRect(ctx, -9, -76, 18, 6, "#9333ea");
  } else if (character.id === "cell_parfait") {
    outlinedRect(ctx, -12, -88, 7, 15, "#15803d");
    outlinedRect(ctx, 5, -88, 7, 15, "#15803d");
  } else if (character.id === "kid_buu") {
    outlinedRect(ctx, -6, -86, 6, 13, pal.skin);
    outlinedRect(ctx, -13, -88, 8, 5, pal.skin);
  } else if (character.id === "trunks_futur") {
    // Sword sheath + hilt
    outlinedRect(ctx, -18, -60, 5, 32, "#94a3b8");
    outlinedRect(ctx, -20, -64, 9, 5, pal.accent);
    // Parted hair
    outlinedRect(ctx, -12, -81, 24, 9, hairColor);
  } else if (character.id === "goku_ssj3") {
    // Massive flowing SSJ3 golden hair
    outlinedRect(ctx, -14, -84, 28, 12, hairColor);
    outlinedRect(ctx, -21, -76, 11, 46, hairColor);
    outlinedRect(ctx, -4, -92, 10, 12, hairColor);
  } else {
    // Layered spiky Saiyan hair with highlight
    outlinedRect(ctx, -13, -81, 26, 9, hairColor);
    outlinedRect(ctx, -17, -77, 7, 8, hairColor);
    outlinedRect(ctx, -5, -90, 9, 11, hairColor);
    outlinedRect(ctx, 7, -80, 9, 9, hairColor);
  }

  ctx.restore();

  if (guarding) drawGuardBarrier(ctx, x, y);
}
