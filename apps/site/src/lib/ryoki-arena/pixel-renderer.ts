// SPDX-License-Identifier: Apache-2.0
import {
  AURA_ASSET_URL,
  BACK_FRAME_INDEX,
  BOOTS_FRAME_INDEX,
  BOTTOM_FRAME_INDEX,
  GLOVES_FRAME_INDEX,
  HAIR_FRAME_INDEX,
  MASK_FRAME_INDEX,
  SPRITE_CELL_SIZE,
  TOP_FRAME_MAP,
  VFX_ASSETS,
  WEAPON_CELL_OFFSET,
  WEAPON_CELL_SIZE,
  WEAPON_FRAME_INDEX,
  fighterLayerUrl,
  kiBlastRowCol,
  type SpriteLayerKey,
  type SpritePoseKey,
} from "./asset-manifest";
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
  weapon?: WeaponId;
  hitFlash?: boolean;
  auraIntensity?: number;
  comboStep?: number;
}

const imageCache = new Map<string, HTMLImageElement>();
const imageLoaded = new Set<string>();
const tintedCellCache = new Map<string, HTMLCanvasElement>();
const MAX_TINT_CACHE = 900;

function getImage(url: string): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.onload = () => {
      imageLoaded.add(url);
    };
    img.src = url;
    imageCache.set(url, img);
  }
  if (img.complete && img.naturalWidth > 0) {
    imageLoaded.add(url);
    return img;
  }
  return null;
}

/**
 * Preload core poses, VFX, and map artwork so combat starts crisp on frame 1.
 */
export function preloadDragonPixelAssets(map?: ArenaMapDef): void {
  if (typeof window === "undefined") return;
  const essentialPoses: SpritePoseKey[] = [
    "stand",
    "walk",
    "run",
    "jump",
    "fall",
    "defend",
    "charge",
    "punch1",
    "punch2",
    "punch3",
    "kick1",
    "throw",
    "hurt",
    "fallen",
  ];
  const essentialLayers: SpriteLayerKey[] = [
    "body",
    "face",
    "pup",
    "hair",
    "mask",
    "top",
    "overtop",
    "bottom",
    "belt",
    "arms",
    "feet",
    "back",
    "wp",
  ];
  for (const pose of essentialPoses) {
    for (const layer of essentialLayers) {
      getImage(fighterLayerUrl(pose, layer));
    }
  }
  for (const aura of Object.values(AURA_ASSET_URL)) {
    getImage(aura.url);
  }
  getImage(VFX_ASSETS.hitSpark.url);
  getImage(VFX_ASSETS.explosion.url);
  getImage(VFX_ASSETS.dash.url);
  getImage(VFX_ASSETS.chargeDust.url);
  getImage(VFX_ASSETS.guardShield.url);
  getImage(VFX_ASSETS.kiBlastSheet.url);
  getImage(VFX_ASSETS.dashAuraBlue.url);
  getImage(VFX_ASSETS.dashAuraDark.url);
  getImage(VFX_ASSETS.spiritBall.url);
  if (map) {
    getImage(map.bgAssetUrl);
    if (map.tileAssetUrl) getImage(map.tileAssetUrl);
  }
}

/**
 * Renders a single cell from a grayscale pixel-art sheet tinted with RGB multiply while
 * preserving crisp black outlines and alpha transparency. Cached for 60 FPS performance.
 */
function getTintedCell(
  url: string,
  cellIndex: number,
  cellW: number,
  cellH: number,
  tintHex: string | null,
): HTMLCanvasElement | null {
  const img = getImage(url);
  if (!img) return null;

  const maxCells = Math.max(1, Math.floor(img.naturalWidth / cellW));
  const safeIdx = Math.max(0, Math.min(maxCells - 1, cellIndex));
  const key = `${url}|${safeIdx}|${cellW}x${cellH}|${tintHex ?? "raw"}`;
  const cached = tintedCellCache.get(key);
  if (cached) return cached;

  if (tintedCellCache.size >= MAX_TINT_CACHE) {
    const firstKey = tintedCellCache.keys().next().value;
    if (firstKey) tintedCellCache.delete(firstKey);
  }

  const off = document.createElement("canvas");
  off.width = cellW;
  off.height = cellH;
  const octx = off.getContext("2d");
  if (!octx) return null;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(img, safeIdx * cellW, 0, cellW, cellH, 0, 0, cellW, cellH);

  if (tintHex) {
    octx.globalCompositeOperation = "multiply";
    octx.fillStyle = tintHex;
    octx.fillRect(0, 0, cellW, cellH);
    octx.globalCompositeOperation = "destination-in";
    octx.drawImage(img, safeIdx * cellW, 0, cellW, cellH, 0, 0, cellW, cellH);
    octx.globalCompositeOperation = "source-over";
  }

  tintedCellCache.set(key, off);
  return off;
}

function resolvePose(state: FighterAnimState, comboStep = 0): SpritePoseKey {
  switch (state) {
    case "walk":
      return "walk";
    case "run":
    case "sprint":
      return "run";
    case "jump":
    case "fly":
      return "jump";
    case "fall":
      return "fall";
    case "crouch":
      return "crouch";
    case "guard":
      return "defend";
    case "charge":
      return "charge";
    case "light":
      if (comboStep % 3 === 1) return "punch2";
      if (comboStep % 3 === 2) return "punch3";
      return "punch1";
    case "medium":
      return "kick1";
    case "heavy":
      return "punch3";
    case "special":
    case "ultimate":
      return "throw";
    case "hit":
      return "hurt";
    case "ko":
      return "fallen";
    default:
      return "stand";
  }
}

function drawSpriteLayer(
  ctx: CanvasRenderingContext2D,
  pose: SpritePoseKey,
  layer: SpriteLayerKey,
  frameIndex: number,
  tintHex: string | null,
  dx: number,
  dy: number,
  scale: number,
): void {
  if (layer !== "body" && layer !== "face" && layer !== "pup" && frameIndex <= 0) return;
  const cellW = layer === "wp" ? WEAPON_CELL_SIZE : SPRITE_CELL_SIZE;
  const cellH = layer === "wp" ? WEAPON_CELL_SIZE : SPRITE_CELL_SIZE;
  const cell = getTintedCell(fighterLayerUrl(pose, layer), frameIndex, cellW, cellH, tintHex);
  if (!cell) return;
  const ox = layer === "wp" ? WEAPON_CELL_OFFSET * scale : 0;
  const oy = layer === "wp" ? WEAPON_CELL_OFFSET * scale : 0;
  ctx.drawImage(cell, dx + ox, dy + oy, cellW * scale, cellH * scale);
}

/**
 * Draws the real Arena background image and real tile-textured platforms from Crystalverse Online
 * and Dragon Heroes.
 */
export function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  map: ArenaMapDef,
  time: number,
): void {
  const { width, height } = map;
  ctx.imageSmoothingEnabled = false;

  const bgImg = getImage(map.bgAssetUrl);
  if (bgImg) {
    // Cover-fit real background image cleanly without distortion
    const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
    const viewRatio = width / height;
    let drawW = width;
    let drawH = height;
    let drawX = 0;
    let drawY = 0;
    if (imgRatio > viewRatio) {
      drawH = height;
      drawW = height * imgRatio;
      drawX = (width - drawW) * 0.5;
    } else {
      drawW = width;
      drawH = width / imgRatio;
      drawY = (height - drawH) * 0.5;
    }
    ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);

    // Subtle atmospheric contrast veil so fighters stay readable against rich artwork
    const veil = ctx.createLinearGradient(0, 0, 0, height);
    veil.addColorStop(0, "rgba(8, 12, 26, 0.28)");
    veil.addColorStop(0.6, "rgba(8, 12, 26, 0.12)");
    veil.addColorStop(1, "rgba(8, 12, 26, 0.45)");
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, width, height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, map.skyTop);
    grad.addColorStop(0.6, map.skyMid);
    grad.addColorStop(1, map.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // Platforms using real tile texture when available
  const tileImg = map.tileAssetUrl ? getImage(map.tileAssetUrl) : null;
  for (const p of map.platforms) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x, p.y, p.w, p.h);
    ctx.clip();

    if (tileImg) {
      const tileW = Math.min(128, tileImg.naturalWidth);
      const tileH = Math.min(96, tileImg.naturalHeight);
      for (let tx = p.x; tx < p.x + p.w; tx += tileW) {
        ctx.drawImage(tileImg, 0, 0, tileW, tileH, tx, p.y, tileW, Math.max(p.h, tileH));
      }
      ctx.fillStyle = "rgba(10, 15, 28, 0.35)";
      ctx.fillRect(p.x, p.y, p.w, p.h);
    } else {
      ctx.fillStyle = map.platformMain;
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }

    // Crisp pixel rim highlight for clear platform hitboxes
    ctx.fillStyle = map.platformEdge;
    ctx.fillRect(p.x, p.y, p.w, 6);
    ctx.fillStyle = map.accentColor;
    ctx.fillRect(p.x, p.y, p.w, 2);
    ctx.strokeStyle = "rgba(0,0,0,0.65)";
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
    ctx.restore();
  }

  // Hazard zone (lava cavern)
  if (map.hazardType === "lava" && map.hazardY) {
    const lavaH = height - map.hazardY;
    const pulse = 0.72 + Math.sin(time * 5) * 0.14;
    const lg = ctx.createLinearGradient(0, map.hazardY, 0, height);
    lg.addColorStop(0, `rgba(251, 146, 60, ${pulse})`);
    lg.addColorStop(0.35, "rgba(234, 88, 12, 0.92)");
    lg.addColorStop(1, "rgba(124, 45, 18, 0.98)");
    ctx.fillStyle = lg;
    ctx.fillRect(0, map.hazardY, width, lavaH);
  }
}

/**
 * Draws the customizable fighter composited 100% from real pixel-art sprite sheets.
 */
export function drawPixelFighter(ctx: CanvasRenderingContext2D, opts: DrawFighterOptions): void {
  const {
    x,
    y,
    facing,
    state,
    time,
    scale = 2.0,
    appearance,
    transformation,
    transformed,
    charging = false,
    weapon = "none",
    hitFlash = false,
    auraIntensity = 0,
    comboStep = 0,
  } = opts;

  const pose = resolvePose(state, comboStep);
  const hairStyle = transformed ? transformation.hairStyle : appearance.hairStyle;
  const hairColor = transformed ? transformation.hairColor : appearance.hairColor;
  const irisColor = transformed ? transformation.irisColor : appearance.irisColor;
  const auraStyle = transformed ? transformation.auraStyle : appearance.auraStyle;
  const auraColor = transformed ? transformation.auraColor : appearance.auraColor;

  const activeAura = Math.max(
    auraIntensity,
    transformed ? 0.85 : 0,
    charging ? 0.95 : 0,
    state === "sprint" || state === "ultimate" ? 0.75 : 0,
  );

  // Subtle pixel bobbing for idle / walk / fly
  let bobY = 0;
  if (state === "idle") bobY = Math.round(Math.sin(time * 5.2) * 1.5);
  else if (state === "walk" || state === "run" || state === "sprint") {
    bobY = Math.round(Math.abs(Math.sin(time * (state === "sprint" ? 18 : 12))) * -3);
  } else if (state === "fly") {
    bobY = Math.round(Math.sin(time * 4.5) * 4);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y + bobY));

  // Ground shadow
  if (state !== "ko") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 16 * scale * 0.65, 5 * scale * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Real animated Aura sprite behind fighter
  if (activeAura > 0.05) {
    const auraDef = AURA_ASSET_URL[auraStyle] ?? AURA_ASSET_URL.aura_ki!;
    const frame = Math.floor(time * 14) % auraDef.frames;
    const auraCell = getTintedCell(auraDef.url, frame, auraDef.w, auraDef.h, auraColor);
    if (auraCell) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.95, 0.38 + activeAura * 0.58);
      const aw = auraDef.w * scale * 0.64;
      const ah = auraDef.h * scale * 0.64;
      ctx.drawImage(auraCell, -aw / 2, -ah + 14 * scale, aw, ah);
      ctx.restore();
    }
  }

  // Real charge dust vortex when charging Ki
  if (charging) {
    const dust = VFX_ASSETS.chargeDust;
    const df = Math.floor(time * 15) % dust.frames;
    const dustImg = getImage(dust.url);
    if (dustImg) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      const dw = dust.w * scale * 0.48;
      const dh = dust.h * scale * 0.48;
      ctx.drawImage(dustImg, df * dust.w, 0, dust.w, dust.h, -dw / 2, -dh + 18 * scale, dw, dh);
      ctx.restore();
    }
  }

  ctx.scale(facing, 1);

  const spriteW = SPRITE_CELL_SIZE * scale;
  const spriteH = SPRITE_CELL_SIZE * scale;
  const dx = -spriteW / 2;
  const dy = -spriteH + 6 * scale;

  const topSpec = TOP_FRAME_MAP[appearance.topStyle] ?? TOP_FRAME_MAP.gi_turtle!;
  const hairIdx = HAIR_FRAME_INDEX[hairStyle] ?? 8;
  const maskIdx = MASK_FRAME_INDEX[appearance.maskStyle] ?? 0;
  const bottomIdx = BOTTOM_FRAME_INDEX[appearance.bottomStyle] ?? 2;
  const bootsIdx = BOOTS_FRAME_INDEX[appearance.bootsStyle] ?? 4;
  const glovesIdx = GLOVES_FRAME_INDEX[appearance.glovesStyle] ?? 2;
  const backIdx = BACK_FRAME_INDEX[appearance.backStyle] ?? 0;
  const wpIdx = WEAPON_FRAME_INDEX[weapon] ?? 0;

  if (hitFlash) {
    ctx.filter = "brightness(2.2) contrast(1.2)";
  }

  // 1. Back accessory (cape, wings, back sword)
  drawSpriteLayer(ctx, pose, "back", backIdx, appearance.backColor, dx, dy, scale);
  // 2. Base body silhouette (frame 0 = standard athletic fighter)
  drawSpriteLayer(ctx, pose, "body", 0, appearance.skinColor, dx, dy, scale);
  // 3. Face & colored pupils
  drawSpriteLayer(ctx, pose, "face", 2, null, dx, dy, scale);
  drawSpriteLayer(ctx, pose, "pup", 2, irisColor, dx, dy, scale);
  // 4. Pants & Boots
  drawSpriteLayer(ctx, pose, "bottom", bottomIdx, appearance.bottomColor, dx, dy, scale);
  drawSpriteLayer(ctx, pose, "feet", bootsIdx, appearance.bootsColor, dx, dy, scale);
  // 5. Top, Overtop/Armor & Belt
  drawSpriteLayer(ctx, pose, "top", topSpec.topFrame, appearance.topColor, dx, dy, scale);
  if (topSpec.overtopFrame > 0) {
    drawSpriteLayer(ctx, pose, "overtop", topSpec.overtopFrame, appearance.topColor, dx, dy, scale);
  }
  if (topSpec.beltFrame > 0) {
    drawSpriteLayer(ctx, pose, "belt", topSpec.beltFrame, appearance.glovesColor, dx, dy, scale);
  }
  // 6. Gloves / Wristbands
  drawSpriteLayer(ctx, pose, "arms", glovesIdx, appearance.glovesColor, dx, dy, scale);
  // 7. Hair
  if (hairIdx > 0) {
    drawSpriteLayer(ctx, pose, "hair", hairIdx, hairColor, dx, dy, scale);
  }
  // 8. Mask / Scouter
  if (maskIdx > 0) {
    drawSpriteLayer(ctx, pose, "mask", maskIdx, appearance.maskColor, dx, dy, scale);
  }
  // 9. Equipped Weapon in hand
  if (wpIdx > 0) {
    drawSpriteLayer(ctx, pose, "wp", wpIdx, appearance.kiBlastColor, dx, dy, scale);
  }

  ctx.filter = "none";

  // Real Guard Shield sprite when defending
  if (state === "guard") {
    const sh = VFX_ASSETS.guardShield;
    const sf = Math.floor(time * 12) % sh.frames;
    const shCell = getTintedCell(sh.url, sf, sh.w, sh.h, auraColor);
    if (shCell) {
      ctx.save();
      ctx.globalAlpha = 0.78;
      const sw = sh.w * scale * 0.72;
      const shH = sh.h * scale * 0.72;
      ctx.drawImage(shCell, -sw / 2 + 8 * scale, -shH + 14 * scale, sw, shH);
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Draws a real Dragon Crystal animated Ki Blast projectile or Dragon Heroes Spirit Ball.
 */
export function drawKiBlastSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  colorHex: string,
  radius: number,
  kind: "blast" | "beam" | "shuriken" | "wave",
  time: number,
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  const angle = Math.atan2(vy, vx);
  ctx.rotate(angle);

  if (kind === "beam") {
    const ball = getImage(VFX_ASSETS.spiritBall.url);
    const sheet = getImage(VFX_ASSETS.kiBlastSheet.url);
    const { row, baseCol } = kiBlastRowCol(colorHex);
    const frameCol = baseCol + (Math.floor(time * 16) % 2);
    const { cellW, cellH } = VFX_ASSETS.kiBlastSheet;
    if (sheet) {
      // Stretched real sprite beam core
      ctx.drawImage(
        sheet,
        frameCol * cellW,
        row * cellH,
        cellW,
        cellH,
        -radius * 4.5,
        -radius * 1.4,
        radius * 6.5,
        radius * 2.8,
      );
    }
    if (ball) {
      ctx.globalAlpha = 0.85;
      ctx.drawImage(ball, -radius * 1.2, -radius * 1.2, radius * 2.4, radius * 2.4);
    }
  } else {
    const sheet = getImage(VFX_ASSETS.kiBlastSheet.url);
    if (sheet) {
      const { row, baseCol } = kiBlastRowCol(colorHex);
      const frameCol = baseCol + (Math.floor(time * 18) % 2);
      const { cellW, cellH } = VFX_ASSETS.kiBlastSheet;
      const scale = kind === "wave" ? 2.4 : kind === "shuriken" ? 1.4 : 1.75;
      const dw = cellW * scale;
      const dh = cellH * scale;
      ctx.drawImage(
        sheet,
        frameCol * cellW,
        row * cellH,
        cellW,
        cellH,
        -dw * 0.6,
        -dh * 0.5,
        dw,
        dh,
      );
    }
  }

  ctx.restore();
}

/**
 * Draws a real animated VFX burst (hit spark, explosion, dash burst).
 */
export function drawVfxSprite(
  ctx: CanvasRenderingContext2D,
  kind: "hit" | "explosion" | "dash" | "vanish",
  x: number,
  y: number,
  progress: number, // 0..1
  scale = 1,
  facing: 1 | -1 = 1,
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing, 1);

  if (kind === "hit") {
    const fx = VFX_ASSETS.hitSpark;
    const img = getImage(fx.url);
    if (img) {
      const f = Math.min(fx.frames - 1, Math.floor(progress * fx.frames));
      const dw = fx.w * 0.85 * scale;
      const dh = fx.h * 0.85 * scale;
      ctx.drawImage(img, f * fx.w, 0, fx.w, fx.h, -dw / 2, -dh / 2, dw, dh);
    }
  } else if (kind === "explosion") {
    const fx = VFX_ASSETS.explosion;
    const img = getImage(fx.url);
    if (img) {
      const f = Math.min(fx.frames - 1, Math.floor(progress * fx.frames));
      const dw = fx.w * 1.35 * scale;
      const dh = fx.h * 1.35 * scale;
      ctx.drawImage(img, f * fx.w, 0, fx.w, fx.h, -dw / 2, -dh / 2, dw, dh);
    }
  } else if (kind === "dash") {
    const fx = VFX_ASSETS.dashAuraBlue;
    const img = getImage(fx.url);
    if (img) {
      ctx.globalAlpha = Math.max(0, 1 - progress);
      const dw = fx.w * 0.72 * scale;
      const dh = fx.h * 0.72 * scale;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    }
  } else if (kind === "vanish") {
    const fx = VFX_ASSETS.dashAuraDark;
    const img = getImage(fx.url);
    if (img) {
      ctx.globalAlpha = Math.max(0, 1 - progress);
      const dw = fx.w * 0.8 * scale;
      const dh = fx.h * 0.8 * scale;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    }
  }

  ctx.restore();
}

/**
 * Draws the fighter portrait in the HUD / Hub using the exact real sprite compositor.
 */
export function drawFighterPortrait(
  ctx: CanvasRenderingContext2D,
  size: number,
  appearance: AppearanceConfig,
  transformation: TransformationConfig,
  transformed: boolean,
  weapon: WeaponId = "none",
): void {
  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.65,
  );
  grad.addColorStop(0, transformed ? transformation.auraColor : appearance.auraColor);
  grad.addColorStop(1, "#0f172a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  drawPixelFighter(ctx, {
    x: size / 2,
    y: size * 1.08,
    facing: 1,
    state: transformed ? "charge" : "idle",
    time: 0.4,
    scale: size / 44,
    appearance,
    transformation,
    transformed,
    weapon,
    auraIntensity: transformed ? 0.85 : 0.25,
  });
}
