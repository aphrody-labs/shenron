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

/**
 * Loads a spritesheet PNG into an offscreen canvas and removes the configured chroma key
 * background color (magenta/green/blue) with a small tolerance for JPEG/PNG artifacts.
 */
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

/**
 * Draws either a sliced frame from an imported PNG spritesheet OR the articulated pixel-art fallback.
 */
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

  // Aura behind sprite
  if (formLevel > 0 || anim === "ki_charge" || anim === "transform") {
    const pulse = 1 + Math.sin(animTime * (anim === "ki_charge" ? 28 : 16)) * 0.14;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = anim === "ki_charge" || anim === "transform" ? 0.65 : 0.42;
    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.ellipse(0, -34, 30 * pulse, 46 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    if (formLevel >= 2 || anim === "ki_charge") {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-20, -10);
      ctx.lineTo(-14, -56);
      ctx.moveTo(20, -10);
      ctx.lineTo(14, -56);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Try external spritesheet if animation frames are configured and PNG is loaded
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

  // Articulated pixel-art fallback (ready to play immediately without external PNG)
  drawPixelFallback(ctx, {
    character,
    x,
    y,
    facing,
    anim,
    animTime,
    hairColor,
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
  ctx.arc(0, -36, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPixelFallback(
  ctx: CanvasRenderingContext2D,
  opts: {
    character: CharacterDefinition;
    x: number;
    y: number;
    facing: 1 | -1;
    anim: AnimState;
    animTime: number;
    hairColor: string;
    guarding: boolean;
  },
): void {
  const { character, x, y, facing, anim, animTime, hairColor, guarding } = opts;
  const pal = character.palette;
  const bob = anim === "idle" ? Math.sin(animTime * 5) * 1.5 : 0;
  const stride = anim === "move" ? Math.sin(animTime * 18) * 5 : 0;
  const isAttack =
    anim === "melee_1" ||
    anim === "melee_2" ||
    anim === "melee_3" ||
    anim === "ki_blast" ||
    anim === "special";
  const isKo = anim === "ko";
  const isHit = anim === "hit";

  ctx.save();
  ctx.translate(x, y + bob);
  if (anim === "teleport") ctx.globalAlpha = 0.45;
  ctx.scale(facing, 1);
  if (isKo) {
    ctx.translate(0, -10);
    ctx.rotate(-Math.PI / 2);
  } else if (anim === "fly") {
    ctx.rotate(0.18);
  } else if (isHit) {
    ctx.rotate(-0.14);
  }

  // Legs
  ctx.fillStyle = pal.gi;
  if (anim === "fly") {
    ctx.fillRect(-14, -24, 10, 16);
    ctx.fillRect(0, -20, 10, 14);
  } else {
    ctx.fillRect(-12 - stride * 0.5, -22, 10, 22);
    ctx.fillRect(2 + stride * 0.5, -22, 10, 22);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-13 - stride * 0.5, -7, 11, 7);
    ctx.fillRect(2 + stride * 0.5, -7, 11, 7);
  }

  // Torso
  ctx.fillStyle = pal.gi;
  ctx.fillRect(-14, -48, 28, 26);
  ctx.fillStyle = pal.accent;
  ctx.fillRect(-14, -27, 28, 5);

  // Arms
  ctx.fillStyle = pal.skin;
  if (isAttack) {
    ctx.fillRect(10, -45, 24, 9);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(28, -46, 8, 11);
  } else if (anim === "ki_charge" || anim === "transform") {
    ctx.fillRect(-20, -40, 8, 14);
    ctx.fillRect(12, -40, 8, 14);
  } else if (guarding || anim === "block") {
    ctx.fillRect(6, -47, 10, 18);
  } else {
    ctx.fillRect(-20, -45 + stride * 0.3, 7, 16);
    ctx.fillRect(12, -45 - stride * 0.3, 8, 16);
  }

  // Head
  ctx.fillStyle = pal.skin;
  ctx.fillRect(-10, -68, 20, 20);

  // Distinct character details
  if (character.id === "piccolo") {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(-20, -48, 8, 28);
    ctx.fillStyle = pal.skin;
    ctx.fillRect(-6, -80, 3, 12);
    ctx.fillRect(3, -80, 3, 12);
  } else if (character.id === "freezer") {
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(-24, -20, 14, 5);
    ctx.fillRect(-28, -28, 5, 10);
  } else if (character.id === "cell_parfait") {
    ctx.fillStyle = "#111827";
    ctx.fillRect(-24, -46, 10, 26);
    ctx.fillStyle = "#15803d";
    ctx.fillRect(-12, -84, 6, 12);
    ctx.fillRect(6, -84, 6, 12);
  } else if (character.id === "kid_buu") {
    ctx.fillStyle = pal.skin;
    ctx.fillRect(-8, -82, 6, 12);
    ctx.fillRect(-14, -84, 8, 5);
  } else if (character.id === "trunks_futur") {
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(-18, -56, 5, 32);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-20, -60, 9, 5);
    ctx.fillStyle = hairColor;
    ctx.fillRect(-12, -76, 24, 10);
  } else if (character.id === "krilin") {
    // Bald with 6 forehead dots
    ctx.fillStyle = "#7c2d12";
    ctx.fillRect(2, -66, 2, 2);
    ctx.fillRect(5, -66, 2, 2);
    ctx.fillRect(2, -63, 2, 2);
    ctx.fillRect(5, -63, 2, 2);
  } else if (character.id === "goku_ssj3") {
    // Long flowing golden SSJ3 hair
    ctx.fillStyle = hairColor;
    ctx.fillRect(-14, -78, 28, 12);
    ctx.fillRect(-20, -72, 10, 42);
    ctx.fillRect(-4, -86, 10, 12);
  } else {
    // Spiky Saiyan hair
    ctx.fillStyle = hairColor;
    ctx.fillRect(-12, -76, 24, 10);
    ctx.fillRect(-16, -72, 6, 8);
    ctx.fillRect(-4, -84, 8, 10);
    ctx.fillRect(8, -74, 8, 8);
  }

  // Eyes
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(2, -62, 5, 4);

  ctx.restore();

  if (guarding) drawGuardBarrier(ctx, x, y);
}
