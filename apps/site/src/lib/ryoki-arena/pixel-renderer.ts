// SPDX-License-Identifier: Apache-2.0
import {
  AURA_ASSET_URL,
  BACK_FRAME_INDEX,
  BOOTS_FRAME_INDEX,
  BOTTOM_FRAME_INDEX,
  FACE_STYLE_FRAMES,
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
  resolveLayerFrame,
  type SpriteLayerKey,
  type SpritePoseKey,
} from "./asset-manifest";
import type {
  AppearanceConfig,
  ArenaMapDef,
  CosmeticSlot,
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
  invulnBlink?: boolean;
  auraIntensity?: number;
  comboStep?: number;
}

const imageCache = new Map<string, HTMLImageElement>();
const tintedCellCache = new Map<string, HTMLCanvasElement>();
const loadListeners = new Set<() => void>();
const MAX_TINT_CACHE = 1200;

export function subscribeAssetLoad(cb: () => void): () => void {
  loadListeners.add(cb);
  return () => {
    loadListeners.delete(cb);
  };
}

function notifyAssetLoad(): void {
  for (const cb of loadListeners) cb();
}

function getImage(url: string): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.addEventListener("load", () => {
      notifyAssetLoad();
    });
    img.src = url;
    imageCache.set(url, img);
  }
  if (img.complete && img.naturalWidth > 0) {
    return img;
  }
  return null;
}

export function preloadDragonPixelAssets(map?: ArenaMapDef): void {
  if (typeof window === "undefined") return;
  const essentialPoses: SpritePoseKey[] = [
    "stand",
    "walk",
    "run",
    "jump",
    "fall",
    "crouch",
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
  getImage(VFX_ASSETS.kiRays.url);
  getImage(VFX_ASSETS.kiBlastSheet.url);
  getImage(VFX_ASSETS.dashAuraBlue.url);
  getImage(VFX_ASSETS.dashAuraDark.url);
  getImage(VFX_ASSETS.spiritBall.url);
  if (map) {
    getImage(map.bgAssetUrl);
    if (map.tileAssetUrl) getImage(map.tileAssetUrl);
  }
}

function getTintedCell(
  url: string,
  cellIndex: number,
  cellW: number,
  cellH: number,
  tintHex: string | null,
  whiteFlash = false,
): HTMLCanvasElement | null {
  const img = getImage(url);
  if (!img) return null;

  const maxCells = Math.max(1, Math.floor(img.naturalWidth / cellW));
  const safeIdx = Math.max(0, Math.min(maxCells - 1, cellIndex));
  const key = `${url}|${safeIdx}|${cellW}x${cellH}|${whiteFlash ? "FLASH" : (tintHex ?? "raw")}`;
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

  if (whiteFlash) {
    octx.globalCompositeOperation = "source-atop";
    octx.fillStyle = "rgba(255, 255, 255, 0.82)";
    octx.fillRect(0, 0, cellW, cellH);
    octx.globalCompositeOperation = "source-over";
  } else if (tintHex) {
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
  whiteFlash = false,
): void {
  if (layer !== "body" && layer !== "face" && layer !== "pup" && frameIndex <= 0) return;
  const cellW = layer === "wp" ? WEAPON_CELL_SIZE : SPRITE_CELL_SIZE;
  const cellH = layer === "wp" ? WEAPON_CELL_SIZE : SPRITE_CELL_SIZE;
  const cell = getTintedCell(
    fighterLayerUrl(pose, layer),
    frameIndex,
    cellW,
    cellH,
    tintHex,
    whiteFlash,
  );
  if (!cell) return;
  const ox = layer === "wp" ? WEAPON_CELL_OFFSET * scale : 0;
  const oy = layer === "wp" ? WEAPON_CELL_OFFSET * scale : 0;
  ctx.drawImage(cell, dx + ox, dy + oy, cellW * scale, cellH * scale);
}

export function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  map: ArenaMapDef,
  time: number,
  cameraX = 640,
): void {
  const { width, height } = map;
  ctx.imageSmoothingEnabled = false;

  const bgImg = getImage(map.bgAssetUrl);
  const parallaxX = Math.max(-48, Math.min(48, (cameraX - width * 0.5) * -0.065));

  if (bgImg) {
    const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
    const viewRatio = width / height;
    const overscan = 1.1;
    let drawW = width * overscan;
    let drawH = height * overscan;
    if (imgRatio > viewRatio) {
      drawH = height * overscan;
      drawW = drawH * imgRatio;
    } else {
      drawW = width * overscan;
      drawH = drawW / imgRatio;
    }
    const drawX = (width - drawW) * 0.5 + parallaxX;
    const drawY = (height - drawH) * 0.5;
    ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);

    // Subtle atmospheric depth grading per arena
    const veil = ctx.createLinearGradient(0, 0, 0, height);
    veil.addColorStop(0, "rgba(8, 12, 26, 0.28)");
    veil.addColorStop(0.55, "rgba(8, 12, 26, 0.08)");
    veil.addColorStop(1, "rgba(8, 12, 26, 0.46)");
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

  // Thematic atmospheric lighting (god rays / thermal glow)
  if (map.id === "emerald_forest" || map.id === "bamboo_forest") {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const rx = 140 + i * 310 + Math.sin(time * 0.4 + i) * 28 + parallaxX * 0.5;
      const ray = ctx.createLinearGradient(rx, 0, rx + 120, height * 0.85);
      ray.addColorStop(0, "rgba(253, 224, 71, 0.11)");
      ray.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 95, 0);
      ctx.lineTo(rx + 230, height * 0.9);
      ctx.lineTo(rx + 100, height * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (map.id === "lava_cave") {
    const heat = ctx.createLinearGradient(0, height * 0.55, 0, height);
    heat.addColorStop(0, "rgba(249, 115, 22, 0)");
    heat.addColorStop(1, `rgba(234, 88, 12, ${0.22 + Math.sin(time * 3.5) * 0.06})`);
    ctx.fillStyle = heat;
    ctx.fillRect(0, height * 0.55, width, height * 0.45);
  } else if (map.id === "namek_violet" || map.id === "dojo_celeste") {
    const auraSky = ctx.createRadialGradient(
      width * 0.5 + parallaxX * 0.4,
      110,
      20,
      width * 0.5 + parallaxX * 0.4,
      110,
      360,
    );
    auraSky.addColorStop(0, "rgba(192, 132, 252, 0.18)");
    auraSky.addColorStop(1, "rgba(192, 132, 252, 0)");
    ctx.fillStyle = auraSky;
    ctx.fillRect(0, 0, width, height * 0.7);
  }

  // Thematic ambient particles (zero per-frame allocations)
  ctx.save();
  const particleCount = 26;
  for (let i = 0; i < particleCount; i++) {
    const seed = i * 137.5;
    if (map.id === "lava_cave") {
      // Rising embers
      const px = ((seed * 19 + Math.sin(time * 1.4 + i) * 32) % width + width) % width;
      const py = height - (((time * (38 + (i % 5) * 14) + seed * 7) % (height - 40)) + 20);
      ctx.globalAlpha = 0.45 + Math.sin(time * 6 + i) * 0.35;
      ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#fb923c";
      ctx.fillRect(Math.round(px), Math.round(py), 4, 4);
    } else if (map.id === "snow_peak") {
      // Drifting snow flakes
      const px = ((seed * 23 + time * (24 + (i % 4) * 9)) % width + width) % width;
      const py = ((time * (42 + (i % 5) * 11) + seed * 11) % height + height) % height;
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = "#f0f9ff";
      const sz = i % 3 === 0 ? 5 : 3;
      ctx.fillRect(Math.round(px), Math.round(py), sz, sz);
    } else if (map.id === "bamboo_forest" || map.id === "dojo_celeste") {
      // Drifting leaves / twilight petals
      const px = ((seed * 29 + time * (32 + (i % 4) * 10)) % width + width) % width;
      const py =
        ((time * (22 + (i % 4) * 8) + seed * 9 + Math.sin(time * 2 + i) * 18) % height + height) %
        height;
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = map.id === "bamboo_forest" ? "#86efac" : "#f9a8d4";
      ctx.fillRect(Math.round(px), Math.round(py), 6, 3);
    } else {
      // Floating crystalline fireflies / golden spores
      const px = ((seed * 27 + Math.sin(time * 0.9 + i) * 44) % width + width) % width;
      const py = ((seed * 13 + Math.cos(time * 0.8 + i * 1.3) * 34) % (height - 120)) + 40;
      ctx.globalAlpha = 0.35 + Math.sin(time * 3.5 + i) * 0.35;
      ctx.fillStyle = map.id === "namek_violet" ? "#e879f9" : "#fef08a";
      ctx.fillRect(Math.round(px), Math.round(py), 4, 4);
    }
  }
  ctx.restore();

  const tileImg = map.tileAssetUrl ? getImage(map.tileAssetUrl) : null;
  for (const p of map.platforms) {
    // Drop shadow beneath elevated platforms
    if (p.isOneWay) {
      ctx.fillStyle = "rgba(2, 6, 23, 0.38)";
      ctx.fillRect(p.x + 6, p.y + p.h, p.w - 12, 8);
    }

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
      ctx.fillStyle = "rgba(10, 15, 28, 0.28)";
      ctx.fillRect(p.x, p.y, p.w, p.h);
    } else {
      const pGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      pGrad.addColorStop(0, map.platformMain);
      pGrad.addColorStop(1, "#020617");
      ctx.fillStyle = pGrad;
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }

    // Beveled glowing top trim
    ctx.fillStyle = map.platformEdge;
    ctx.fillRect(p.x, p.y, p.w, 6);
    ctx.fillStyle = map.accentColor;
    ctx.fillRect(p.x, p.y, p.w, 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.38)";
    ctx.fillRect(p.x + 2, p.y + 1, p.w - 4, 1);

    // Subtle dashed pass-through hint on one-way platforms
    if (p.isOneWay) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      for (let dx = p.x + 14; dx < p.x + p.w - 14; dx += 22) {
        ctx.fillRect(dx, p.y + p.h - 4, 10, 2);
      }
    }

    ctx.strokeStyle = "rgba(0,0,0,0.72)";
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
    ctx.restore();

    // Glowing pixel crystal accents on crystal platforms
    if (p.hasCrystals) {
      const cCol =
        p.hasCrystals === "red"
          ? "#fb7185"
          : p.hasCrystals === "blue"
            ? "#38bdf8"
            : "#d8b4fe";
      const glow = 0.65 + Math.sin(time * 4 + p.x) * 0.25;
      ctx.save();
      ctx.globalAlpha = glow;
      ctx.fillStyle = cCol;
      ctx.fillRect(p.x + 10, p.y - 10, 6, 10);
      ctx.fillRect(p.x + 18, p.y - 6, 4, 6);
      ctx.fillRect(p.x + p.w - 16, p.y - 10, 6, 10);
      ctx.fillRect(p.x + p.w - 22, p.y - 6, 4, 6);
      ctx.restore();
    }
  }

  if (map.hazardType === "lava" && map.hazardY) {
    const lavaH = height - map.hazardY;
    const pulse = 0.76 + Math.sin(time * 5) * 0.14;
    const lg = ctx.createLinearGradient(0, map.hazardY, 0, height);
    lg.addColorStop(0, `rgba(253, 224, 71, ${pulse})`);
    lg.addColorStop(0.22, "rgba(249, 115, 22, 0.94)");
    lg.addColorStop(1, "rgba(124, 45, 18, 0.98)");
    ctx.fillStyle = lg;
    ctx.fillRect(0, map.hazardY, width, lavaH);
    // Animated lava surface crests
    ctx.fillStyle = "rgba(254, 240, 138, 0.75)";
    for (let lx = 0; lx < width; lx += 40) {
      const wy = Math.round(Math.sin(time * 4.5 + lx * 0.04) * 3);
      ctx.fillRect(lx, map.hazardY + wy, 24, 4);
    }
  }

  // Soft cinematic edge vignette so fighters and Ki blasts pop clearly
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    width * 0.34,
    width * 0.5,
    height * 0.5,
    width * 0.68,
  );
  vig.addColorStop(0, "rgba(2, 6, 23, 0)");
  vig.addColorStop(1, "rgba(2, 6, 23, 0.34)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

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
    invulnBlink = false,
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

  let bobY = 0;
  if (state === "idle") bobY = Math.round(Math.sin(time * 5.2) * 1.5);
  else if (state === "walk" || state === "run" || state === "sprint") {
    bobY = Math.round(Math.abs(Math.sin(time * (state === "sprint" ? 18 : 12))) * -3);
  } else if (state === "fly") {
    bobY = Math.round(Math.sin(time * 4.5) * 4);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (invulnBlink && Math.floor(time * 20) % 2 === 0) {
    ctx.globalAlpha = 0.52;
  }
  ctx.translate(Math.round(x), Math.round(y + bobY));

  if (state !== "ko") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 16 * scale * 0.65, 5 * scale * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Real animated Aura sprite (exact cell dimensions, non-empty loop frames & normalized size)
  if (activeAura > 0.05) {
    const auraDef = AURA_ASSET_URL[auraStyle] ?? AURA_ASSET_URL.aura_ki!;
    const loop = auraDef.loopFrames;
    const frame = loop[Math.floor(time * 12) % loop.length] ?? 0;
    const auraCell = getTintedCell(auraDef.url, frame, auraDef.w, auraDef.h, auraColor);
    if (auraCell) {
      ctx.save();
      if (auraDef.additive) ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.min(0.95, 0.42 + activeAura * 0.52);
      const ah = 78 * scale;
      const aw = ah * (auraDef.w / auraDef.h);
      ctx.drawImage(auraCell, -aw / 2, -ah + 12 * scale, aw, ah);
      if (auraDef.lightningOverlay) {
        const rays = VFX_ASSETS.kiRays;
        const rf1 = Math.floor(time * 16) % rays.frames;
        const rf2 = (rf1 + 3) % rays.frames;
        const rc1 = getTintedCell(rays.url, rf1, rays.w, rays.h, "#e0f2fe");
        const rc2 = getTintedCell(rays.url, rf2, rays.w, rays.h, auraColor);
        const rw = 26 * scale;
        const rh = 26 * scale;
        if (rc1) ctx.drawImage(rc1, -aw * 0.34, -ah * 0.72, rw, rh);
        if (rc2) ctx.drawImage(rc2, aw * 0.08, -ah * 0.46, rw, rh);
      }
      ctx.restore();
    }
  }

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

  const topSpec = TOP_FRAME_MAP[appearance.topStyle];
  const topFrame = topSpec
    ? topSpec.topFrame
    : resolveLayerFrame(appearance.topStyle, {}, TOP_FRAME_MAP.gi_turtle!.topFrame);
  const explicitOvertop = appearance.overtopStyle;
  const overtopFrame =
    !explicitOvertop || explicitOvertop === "auto"
      ? (topSpec?.overtopFrame ?? 0)
      : resolveLayerFrame(explicitOvertop, {}, 0);
  const overtopTint =
    !explicitOvertop || explicitOvertop === "auto"
      ? appearance.topColor
      : appearance.overtopColor || appearance.topColor;
  const explicitBelt = appearance.beltStyle;
  const beltFrame =
    !explicitBelt || explicitBelt === "auto"
      ? (topSpec?.beltFrame ?? 0)
      : resolveLayerFrame(explicitBelt, {}, 0);
  const beltTint =
    !explicitBelt || explicitBelt === "auto"
      ? appearance.glovesColor
      : appearance.beltColor || appearance.glovesColor;

  const hairIdx = resolveLayerFrame(hairStyle, HAIR_FRAME_INDEX, 8);
  const maskIdx = resolveLayerFrame(appearance.maskStyle, MASK_FRAME_INDEX, 0);
  const bottomIdx = resolveLayerFrame(appearance.bottomStyle, BOTTOM_FRAME_INDEX, 2);
  const bootsIdx = resolveLayerFrame(appearance.bootsStyle, BOOTS_FRAME_INDEX, 4);
  const glovesIdx = resolveLayerFrame(appearance.glovesStyle, GLOVES_FRAME_INDEX, 2);
  const backIdx = resolveLayerFrame(appearance.backStyle, BACK_FRAME_INDEX, 0);
  const wpIdx = WEAPON_FRAME_INDEX[weapon] ?? 0;
  const faceDef = FACE_STYLE_FRAMES[appearance.faceStyle ?? 0] ?? FACE_STYLE_FRAMES[0]!;
  // Body style: stand has 5 frames (0..2 = stances, keep 0 for standing alignment with layers);
  // multi-frame poses have body shading variants 0, 1, 2
  const bodyIdx = pose === "stand" ? 0 : (appearance.bodyStyle ?? 0);

  drawSpriteLayer(ctx, pose, "back", backIdx, appearance.backColor, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, "body", bodyIdx, appearance.skinColor, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, "face", faceDef.frame, null, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, "pup", faceDef.frame, irisColor, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, "bottom", bottomIdx, appearance.bottomColor, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, "feet", bootsIdx, appearance.bootsColor, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, "top", topFrame, appearance.topColor, dx, dy, scale, hitFlash);
  if (overtopFrame > 0) {
    drawSpriteLayer(ctx, pose, "overtop", overtopFrame, overtopTint, dx, dy, scale, hitFlash);
  }
  if (beltFrame > 0) {
    drawSpriteLayer(ctx, pose, "belt", beltFrame, beltTint, dx, dy, scale, hitFlash);
  }
  drawSpriteLayer(ctx, pose, "arms", glovesIdx, appearance.glovesColor, dx, dy, scale, hitFlash);
  if (hairIdx > 0) {
    drawSpriteLayer(ctx, pose, "hair", hairIdx, hairColor, dx, dy, scale, hitFlash);
  }
  if (maskIdx > 0) {
    drawSpriteLayer(ctx, pose, "mask", maskIdx, appearance.maskColor, dx, dy, scale, hitFlash);
  }
  if (wpIdx > 0) {
    drawSpriteLayer(ctx, pose, "wp", wpIdx, appearance.kiBlastColor, dx, dy, scale, hitFlash);
  }

  if (state === "guard") {
    const sh = VFX_ASSETS.guardShield;
    const sf = Math.floor(time * 10) % sh.frames;
    const shCell = getTintedCell(sh.url, sf, sh.w, sh.h, auraColor);
    if (shCell) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.82;
      const sw = 54 * scale;
      const shH = 54 * scale;
      ctx.drawImage(shCell, -sw / 2 + 4 * scale, -shH * 0.85, sw, shH);
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Draws the ACTUAL pixel-art sprite of any cosmetic item for Shop & Creator cards!
 */
export function drawCosmeticPreview(
  ctx: CanvasRenderingContext2D,
  size: number,
  slot: CosmeticSlot,
  styleKey: string,
  primaryColor: string,
  secondaryColor?: string,
  time = 0.4,
): void {
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = false;

  // Pedestal radial glow
  const grad = ctx.createRadialGradient(size / 2, size * 0.55, 4, size / 2, size * 0.55, size * 0.6);
  grad.addColorStop(0, "rgba(56, 189, 248, 0.25)");
  grad.addColorStop(1, "#020617");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  if (slot === "aura") {
    const auraDef = AURA_ASSET_URL[styleKey] ?? AURA_ASSET_URL.aura_ki!;
    const loop = auraDef.loopFrames;
    const frame = loop[Math.floor(time * 10) % loop.length] ?? 0;
    const cell = getTintedCell(auraDef.url, frame, auraDef.w, auraDef.h, primaryColor);
    if (cell) {
      ctx.save();
      if (auraDef.additive) ctx.globalCompositeOperation = "lighter";
      const s = (size * 0.88) / Math.max(auraDef.w, auraDef.h);
      const dw = auraDef.w * s;
      const dh = auraDef.h * s;
      ctx.drawImage(cell, (size - dw) / 2, (size - dh) / 2, dw, dh);
      if (auraDef.lightningOverlay) {
        const rays = VFX_ASSETS.kiRays;
        const rf = Math.floor(time * 14) % rays.frames;
        const rc = getTintedCell(rays.url, rf, rays.w, rays.h, "#e0f2fe");
        if (rc) {
          const rs = size * 0.44;
          ctx.drawImage(rc, size * 0.16, size * 0.22, rs, rs);
          ctx.drawImage(rc, size * 0.44, size * 0.42, rs * 0.85, rs * 0.85);
        }
      }
      ctx.restore();
    }
    return;
  }

  if (slot === "ki_color") {
    const sheet = getImage(VFX_ASSETS.kiBlastSheet.url);
    if (sheet) {
      const { row, baseCol } = kiBlastRowCol(styleKey || primaryColor);
      const col = baseCol + (Math.floor(time * 8) % 2);
      const { cellW, cellH } = VFX_ASSETS.kiBlastSheet;
      const scale = (size * 0.85) / cellW;
      const dw = cellW * scale;
      const dh = cellH * scale;
      ctx.drawImage(sheet, col * cellW, row * cellH, cellW, cellH, (size - dw) / 2, (size - dh) / 2, dw, dh);
    }
    return;
  }

  // Wearable character slot: draw subtle mannequin silhouette + crisp zoomed real sprite layer
  const scale = (size / SPRITE_CELL_SIZE) * 1.48;
  const dw = SPRITE_CELL_SIZE * scale;
  const dh = SPRITE_CELL_SIZE * scale;
  const dx = (size - dw) / 2;
  // Focus vertically on the relevant body area (head for hair/mask, torso for top/back, legs for bottom/boots)
  let dy = (size - dh) / 2 - size * 0.04;
  if (slot === "hair" || slot === "mask") dy = -size * 0.02;
  else if (slot === "bottom" || slot === "boots") dy = size - dh + size * 0.04;

  // Subtle translucent base body so the user sees exact placement
  ctx.save();
  ctx.globalAlpha = 0.28;
  drawSpriteLayer(ctx, "stand", "body", 0, "#94a3b8", dx, dy, scale);
  ctx.restore();

  if (slot === "hair") {
    const idx = resolveLayerFrame(styleKey, HAIR_FRAME_INDEX, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "hair", idx, primaryColor, dx, dy, scale);
  } else if (slot === "mask") {
    const idx = resolveLayerFrame(styleKey, MASK_FRAME_INDEX, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "mask", idx, primaryColor, dx, dy, scale);
  } else if (slot === "top") {
    const spec = TOP_FRAME_MAP[styleKey];
    if (spec) {
      drawSpriteLayer(ctx, "stand", "top", spec.topFrame, primaryColor, dx, dy, scale);
      if (spec.overtopFrame > 0) {
        drawSpriteLayer(
          ctx,
          "stand",
          "overtop",
          spec.overtopFrame,
          secondaryColor ?? primaryColor,
          dx,
          dy,
          scale,
        );
      }
      if (spec.beltFrame > 0) {
        drawSpriteLayer(
          ctx,
          "stand",
          "belt",
          spec.beltFrame,
          secondaryColor ?? "#facc15",
          dx,
          dy,
          scale,
        );
      }
    } else {
      const idx = resolveLayerFrame(styleKey, {}, 0);
      if (idx > 0) drawSpriteLayer(ctx, "stand", "top", idx, primaryColor, dx, dy, scale);
    }
  } else if (slot === "overtop") {
    const idx = resolveLayerFrame(styleKey, {}, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "overtop", idx, primaryColor, dx, dy, scale);
  } else if (slot === "belt") {
    const idx = resolveLayerFrame(styleKey, {}, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "belt", idx, primaryColor, dx, dy, scale);
  } else if (slot === "bottom") {
    const idx = resolveLayerFrame(styleKey, BOTTOM_FRAME_INDEX, 2);
    drawSpriteLayer(ctx, "stand", "bottom", idx, primaryColor, dx, dy, scale);
  } else if (slot === "boots") {
    const idx = resolveLayerFrame(styleKey, BOOTS_FRAME_INDEX, 4);
    drawSpriteLayer(ctx, "stand", "feet", idx, primaryColor, dx, dy, scale);
  } else if (slot === "gloves") {
    const idx = resolveLayerFrame(styleKey, GLOVES_FRAME_INDEX, 2);
    drawSpriteLayer(ctx, "stand", "arms", idx, primaryColor, dx, dy, scale);
  } else if (slot === "back") {
    const idx = resolveLayerFrame(styleKey, BACK_FRAME_INDEX, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "back", idx, primaryColor, dx, dy, scale);
  }
}

export function drawKiBlastSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  colorHex: string,
  radius: number,
  kind: "blast" | "beam" | "shuriken" | "wave" | "orb",
  time: number,
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));

  if (kind === "orb") {
    const sb = VFX_ASSETS.spiritBall;
    const ball = getImage(sb.url);
    if (ball) {
      const total = sb.cols * sb.rows;
      const f = Math.floor(time * 20) % total;
      const col = f % sb.cols;
      const row = Math.floor(f / sb.cols);
      const pulse = 1 + Math.sin(time * 16) * 0.08;
      const r = radius * 1.45 * pulse;
      ctx.drawImage(
        ball,
        col * sb.cellW,
        row * sb.cellH,
        sb.cellW,
        sb.cellH,
        -r,
        -r,
        r * 2,
        r * 2,
      );
    }
    ctx.restore();
    return;
  }

  const angle = Math.atan2(vy, vx);
  ctx.rotate(angle);

  if (kind === "beam") {
    const sb = VFX_ASSETS.spiritBall;
    const ball = getImage(sb.url);
    const sheet = getImage(VFX_ASSETS.kiBlastSheet.url);
    const { row, baseCol } = kiBlastRowCol(colorHex);
    const frameCol = baseCol + (Math.floor(time * 16) % 2);
    const { cellW, cellH } = VFX_ASSETS.kiBlastSheet;
    if (sheet) {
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
      const total = sb.cols * sb.rows;
      const f = Math.floor(time * 22) % total;
      const bCol = f % sb.cols;
      const bRow = Math.floor(f / sb.cols);
      ctx.globalAlpha = 0.88;
      ctx.drawImage(
        ball,
        bCol * sb.cellW,
        bRow * sb.cellH,
        sb.cellW,
        sb.cellH,
        -radius * 1.15,
        -radius * 1.15,
        radius * 2.3,
        radius * 2.3,
      );
    }
  } else {
    const sheet = getImage(VFX_ASSETS.kiBlastSheet.url);
    if (sheet) {
      const { row, baseCol } = kiBlastRowCol(colorHex);
      const frameCol = baseCol + (Math.floor(time * 18) % 2);
      const { cellW, cellH } = VFX_ASSETS.kiBlastSheet;
      const scale = kind === "wave" ? 2.45 : kind === "shuriken" ? 1.4 : 1.75;
      const dw = cellW * scale;
      const dh = cellH * scale;
      ctx.drawImage(sheet, frameCol * cellW, row * cellH, cellW, cellH, -dw * 0.6, -dh * 0.5, dw, dh);
    }
  }

  ctx.restore();
}

export function drawVfxSprite(
  ctx: CanvasRenderingContext2D,
  kind: "hit" | "explosion" | "dash" | "vanish",
  x: number,
  y: number,
  progress: number,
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
      const idx = Math.min(fx.cells.length - 1, Math.floor(progress * fx.cells.length));
      const cell = fx.cells[idx]!;
      ctx.globalAlpha = Math.max(0, 1 - progress);
      const dw = fx.w * 1.15 * scale;
      const dh = fx.h * 1.15 * scale;
      ctx.drawImage(
        img,
        cell.c * fx.w,
        cell.r * fx.h,
        fx.w,
        fx.h,
        -dw / 2,
        -dh / 2,
        dw,
        dh,
      );
    }
  } else if (kind === "vanish") {
    const fx = VFX_ASSETS.dashAuraDark;
    const img = getImage(fx.url);
    if (img) {
      const idx = Math.min(fx.cells.length - 1, Math.floor(progress * fx.cells.length));
      const cell = fx.cells[idx]!;
      ctx.globalAlpha = Math.max(0, 1 - progress);
      const dw = fx.w * 1.2 * scale;
      const dh = fx.h * 1.2 * scale;
      ctx.drawImage(
        img,
        cell.c * fx.w,
        cell.r * fx.h,
        fx.w,
        fx.h,
        -dw / 2,
        -dh / 2,
        dw,
        dh,
      );
    }
  }

  ctx.restore();
}

export function drawFighterPortrait(
  ctx: CanvasRenderingContext2D,
  size: number,
  appearance: AppearanceConfig,
  transformation: TransformationConfig,
  transformed: boolean,
  weapon: WeaponId = "none",
  time = 0.4,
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
    time,
    scale: size / 44,
    appearance,
    transformation,
    transformed,
    weapon,
    auraIntensity: transformed ? 0.85 : 0.25,
  });
}
