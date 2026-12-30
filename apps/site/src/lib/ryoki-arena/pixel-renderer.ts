// SPDX-License-Identifier: Apache-2.0
import {
  AURA_ASSET_URL,
  BACK_FRAME_INDEX,
  BODY_STYLE_OPTIONS,
  BOOTS_FRAME_INDEX,
  BOTTOM_FRAME_INDEX,
  FACE_STYLE_FRAMES,
  GLOVES_FRAME_INDEX,
  HAIR_FRAME_INDEX,
  MASK_FRAME_INDEX,
  SPRITE_CELL_SIZE,
  STANCE_STYLE_OPTIONS,
  TILE_ATLAS_SPECS,
  TOP_FRAME_MAP,
  UI_ASSETS,
  VFX_ASSETS,
  WAVE_MOB_SPRITES,
  WEAPON_CELL_OFFSET,
  WEAPON_CELL_SIZE,
  WEAPON_FRAME_INDEX,
  WORLD_PROP_SPRITES,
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
  WaveMobId,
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
  attackProgress?: number;
  vy?: number;
  battleDamaged?: boolean;
  statusEffect?: "burn" | "slow" | "shock" | null;
  showKiOrb?: boolean;
}

const imageCache = new Map<string, HTMLImageElement>();
const tintedCellCache = new Map<string, HTMLCanvasElement>();
const loadListeners = new Set<() => void>();
const MAX_TINT_CACHE = 2400;

export function getSpriteCacheStats(): { images: number; tintedCells: number } {
  return { images: imageCache.size, tintedCells: tintedCellCache.size };
}

export function resolveRuntimePlatform(
  p: ArenaMapDef["platforms"][number],
  time: number,
): ArenaMapDef["platforms"][number] {
  if (!p.isMoving) return p;
  const speed = p.moveSpeed ?? 0.8;
  const range = p.moveRange ?? 140;
  const offset = Math.round(Math.sin(time * speed) * range);
  return p.moveAxis === "y" ? { ...p, y: p.y + offset } : { ...p, x: p.x + offset };
}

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
    "stand1",
    "stand2",
    "stand3",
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
    "hurt_up",
    "hurt_down",
    "fallen",
  ];
  const essentialLayers: SpriteLayerKey[] = [
    "body",
    "face",
    "pup",
    "hair",
    "hat",
    "head",
    "mask",
    "top",
    "overtop",
    "overall",
    "design",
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
  for (const vfx of Object.values(VFX_ASSETS)) {
    getImage(vfx.url);
  }
  for (const wp of Object.values(WORLD_PROP_SPRITES)) {
    getImage(wp.url);
  }
  if (map) {
    getImage(map.bgAssetUrl);
    if (map.tileAssetUrl) {
      getImage(map.tileAssetUrl);
      const spec = TILE_ATLAS_SPECS[map.tileAssetUrl];
      if (spec?.props) {
        for (const pr of spec.props) {
          if (pr.sheetUrl) getImage(pr.sheetUrl);
        }
      }
    }
  }
}

export function preloadWaveMobAssets(): void {
  if (typeof window === "undefined") return;
  for (const mob of Object.values(WAVE_MOB_SPRITES)) {
    getImage(mob.faceUrl);
    getImage(mob.stand.url);
    getImage(mob.move.url);
    getImage(mob.atk.url);
    getImage(mob.hurt.url);
    getImage(mob.dead.url);
  }
  getImage(UI_ASSETS.waveCrateStrip2);
  getImage(UI_ASSETS.waveUpgradesStrip8);
  getImage(UI_ASSETS.waveSkipStrip8);
}

function getTintedCell(
  url: string,
  cellIndex: number,
  cellW: number,
  cellH: number,
  tintHex: string | null,
  whiteFlash = false,
  luminanceBoost = 1,
): HTMLCanvasElement | null {
  const img = getImage(url);
  if (!img) return null;

  const maxCells = Math.max(1, Math.floor(img.naturalWidth / cellW));
  const safeIdx = Math.max(0, Math.min(maxCells - 1, cellIndex));
  const boostKey = luminanceBoost > 1.01 ? `|b${luminanceBoost.toFixed(2)}` : "";
  const key = `${url}|${safeIdx}|${cellW}x${cellH}|${whiteFlash ? "FLASH" : (tintHex ?? "raw")}${boostKey}`;
  const cached = tintedCellCache.get(key);
  if (cached) {
    // True LRU promotion on cache hit
    tintedCellCache.delete(key);
    tintedCellCache.set(key, cached);
    return cached;
  }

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

  // Lift dark grayscale aura sprites before tinting so every color shines brightly
  if (luminanceBoost > 1.01 && !whiteFlash) {
    const imgData = octx.getImageData(0, 0, cellW, cellH);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3]! < 5) continue;
      d[i] = Math.min(255, Math.round(d[i]! * luminanceBoost));
      d[i + 1] = Math.min(255, Math.round(d[i + 1]! * luminanceBoost));
      d[i + 2] = Math.min(255, Math.round(d[i + 2]! * luminanceBoost));
    }
    octx.putImageData(imgData, 0, 0);
  }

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

function resolvePose(
  state: FighterAnimState,
  comboStep = 0,
  stanceStyle: 0 | 1 | 2 | 3 = 0,
  time = 0,
  attackProgress = 0,
  vy = 0,
): SpritePoseKey {
  switch (state) {
    case "walk":
      // Alternate cleanly between walk & stand3 stride for fluid leg motion
      return Math.floor(time * 9) % 2 === 0 ? "walk" : "run";
    case "run":
    case "sprint":
      return Math.floor(time * (state === "sprint" ? 16 : 12)) % 3 === 0 ? "walk" : "run";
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
      return attackProgress > 0.68 ? "punch2" : "punch1";
    case "medium":
      return attackProgress < 0.25 ? "punch2" : "kick1";
    case "heavy":
      return attackProgress < 0.35 ? "punch2" : "punch3";
    case "special":
    case "ultimate":
      return attackProgress < 0.22 ? "charge" : "throw";
    case "hit":
      if (vy < -85) return "hurt_up";
      if (vy > 115) return "hurt_down";
      return "hurt";
    case "ko":
      return "fallen";
    default: {
      const stance = STANCE_STYLE_OPTIONS[stanceStyle] ?? STANCE_STYLE_OPTIONS[0]!;
      return stance.pose;
    }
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
  luminanceBoost = 1,
): void {
  const isBaseLayer =
    layer === "body" || layer === "body2" || layer === "body3" || layer === "face" || layer === "pup";
  if (!isBaseLayer && frameIndex <= 0) return;
  const cellW = layer === "wp" ? WEAPON_CELL_SIZE : SPRITE_CELL_SIZE;
  const cellH = layer === "wp" ? WEAPON_CELL_SIZE : SPRITE_CELL_SIZE;
  const cell = getTintedCell(
    fighterLayerUrl(pose, layer),
    frameIndex,
    cellW,
    cellH,
    tintHex,
    whiteFlash,
    luminanceBoost,
  );
  if (!cell) return;
  const ox = layer === "wp" ? WEAPON_CELL_OFFSET * scale : 0;
  const oy = layer === "wp" ? WEAPON_CELL_OFFSET * scale : 0;
  ctx.drawImage(cell, dx + ox, dy + oy, cellW * scale, cellH * scale);
}

export function drawArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  map: ArenaMapDef,
  time: number,
  cameraX = 0,
  cameraY = 0,
  viewW = 1280,
  viewH = 720,
): void {
  ctx.imageSmoothingEnabled = false;
  const bgImg = getImage(map.bgAssetUrl);
  const maxCamX = Math.max(1, map.width - viewW);
  const maxCamY = Math.max(1, map.height - viewH);
  const normX = Math.max(0, Math.min(1, cameraX / maxCamX));
  const normY = Math.max(0, Math.min(1, cameraY / maxCamY));
  const parallaxX = (normX - 0.5) * -96;
  const parallaxY = (normY - 0.5) * -42;

  // Always paint the sky gradient behind bgImg so there is never a black flash or transparent edge bleed
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, map.skyTop);
  grad.addColorStop(0.6, map.skyMid);
  grad.addColorStop(1, map.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);

  if (bgImg) {
    const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
    const viewRatio = viewW / viewH;
    const overscan = 1.18;
    let drawW = viewW * overscan;
    let drawH = viewH * overscan;
    if (imgRatio > viewRatio) {
      drawH = viewH * overscan;
      drawW = drawH * imgRatio;
    } else {
      drawW = viewW * overscan;
      drawH = drawW / imgRatio;
    }
    const drawX = (viewW - drawW) * 0.5 + parallaxX;
    const drawY = (viewH - drawH) * 0.5 + parallaxY;
    ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);

    const veil = ctx.createLinearGradient(0, 0, 0, viewH);
    veil.addColorStop(0, "rgba(8, 12, 26, 0.22)");
    veil.addColorStop(0.55, "rgba(8, 12, 26, 0.04)");
    veil.addColorStop(1, "rgba(8, 12, 26, 0.34)");
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // Real animated WOTU multi-layer parallax props (starships, drifting icebergs, deep parallax trees)
  if (map.id === "space_arena") {
    const shipSpec = WORLD_PROP_SPRITES.spaceShips;
    const shipImg = getImage(shipSpec.url);
    if (shipImg) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const frame = i % shipSpec.frames;
        const speed = i === 0 ? 78 : i === 1 ? 52 : 108;
        const scale = i === 0 ? 0.85 : i === 1 ? 0.62 : 0.72;
        const dw = Math.round(shipSpec.w * scale);
        const dh = Math.round(shipSpec.h * scale);
        const dir = i === 1 ? -1 : 1;
        const span = viewW + dw * 2;
        const rawX = (((time * speed * dir + i * 480 + parallaxX * (0.4 + i * 0.2)) % span) + span) % span;
        const px = rawX - dw;
        const py = Math.round(viewH * (0.16 + i * 0.2) + Math.sin(time * 1.4 + i * 2) * 10 + parallaxY * 0.45);
        ctx.save();
        ctx.globalAlpha = i === 1 ? 0.58 : 0.82;
        if (dir < 0) {
          ctx.translate(px + dw, py);
          ctx.scale(-1, 1);
          ctx.drawImage(shipImg, frame * shipSpec.w, 0, shipSpec.w, shipSpec.h, 0, 0, dw, dh);
        } else {
          ctx.drawImage(shipImg, frame * shipSpec.w, 0, shipSpec.w, shipSpec.h, px, py, dw, dh);
        }
        ctx.restore();
      }
      ctx.restore();
    }
  } else if (map.id === "antarctica_glacier" || map.id === "snow_peak") {
    const bergSpec = WORLD_PROP_SPRITES.icebergs;
    const bergImg = getImage(bergSpec.url);
    if (bergImg) {
      const frame = map.id === "snow_peak" ? 1 : 0;
      ctx.save();
      ctx.globalAlpha = map.id === "snow_peak" ? 0.62 : 0.75;
      for (let i = 0; i < 3; i++) {
        const sc = 0.75 + (i % 2) * 0.28;
        const dw = Math.round(bergSpec.w * sc);
        const dh = Math.round(bergSpec.h * sc);
        const px = Math.round(i * 440 - 60 + parallaxX * 1.45 + Math.sin(time * 0.25 + i) * 12);
        const py = Math.round(viewH * 0.48 - dh * 0.4 + parallaxY * 0.55);
        ctx.drawImage(bergImg, frame * bergSpec.w, 0, bergSpec.w, bergSpec.h, px, py, dw, dh);
      }
      ctx.restore();
    }
  } else if (map.id === "namek_violet" || map.id === "emerald_forest" || map.id === "desert_dunes") {
    const treeSpec = WORLD_PROP_SPRITES.trees;
    const treeImg = getImage(treeSpec.url);
    if (treeImg) {
      const frame = map.id === "namek_violet" ? 2 : map.id === "desert_dunes" ? 1 : 0;
      ctx.save();
      ctx.globalAlpha = map.id === "desert_dunes" ? 0.28 : 0.42;
      for (let i = 0; i < 5; i++) {
        const sc = 0.72 + (i % 3) * 0.14;
        const dw = Math.round(treeSpec.w * sc);
        const dh = Math.round(treeSpec.h * sc);
        const px = Math.round(i * 310 - 40 + parallaxX * 1.65);
        const py = Math.round(viewH - dh - 40 + parallaxY * 0.7);
        ctx.drawImage(treeImg, frame * treeSpec.w, 0, treeSpec.w, treeSpec.h, px, py, dw, dh);
      }
      ctx.restore();
    }
  }

  // Thematic lighting
  if (map.id === "emerald_forest" || map.id === "bamboo_forest" || map.id === "martial_temple") {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const rx = 140 + i * 310 + Math.sin(time * 0.4 + i) * 28 + parallaxX * 0.4;
      const ray = ctx.createLinearGradient(rx, 0, rx + 120, viewH * 0.85);
      ray.addColorStop(0, "rgba(253, 224, 71, 0.11)");
      ray.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 95, 0);
      ctx.lineTo(rx + 230, viewH * 0.9);
      ctx.lineTo(rx + 100, viewH * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (map.id === "lava_cave" || map.id === "burning_lakecity") {
    const heat = ctx.createLinearGradient(0, viewH * 0.55, 0, viewH);
    heat.addColorStop(0, "rgba(249, 115, 22, 0)");
    heat.addColorStop(1, `rgba(234, 88, 12, ${0.24 + Math.sin(time * 3.5) * 0.06})`);
    ctx.fillStyle = heat;
    ctx.fillRect(0, viewH * 0.55, viewW, viewH * 0.45);
  } else if (
    map.id === "namek_violet" ||
    map.id === "dojo_celeste" ||
    map.id === "space_arena" ||
    map.id === "afterlife_realm"
  ) {
    const auraSky = ctx.createRadialGradient(
      viewW * 0.5 + parallaxX * 0.4,
      110,
      20,
      viewW * 0.5 + parallaxX * 0.4,
      110,
      380,
    );
    auraSky.addColorStop(0, map.id === "afterlife_realm" ? "rgba(250, 204, 21, 0.2)" : "rgba(192, 132, 252, 0.18)");
    auraSky.addColorStop(1, "rgba(192, 132, 252, 0)");
    ctx.fillStyle = auraSky;
    ctx.fillRect(0, 0, viewW, viewH * 0.7);
  }

  // Ambient screen-space particles
  ctx.save();
  const particleCount = 28;
  for (let i = 0; i < particleCount; i++) {
    const seed = i * 137.5;
    if (map.id === "lava_cave" || map.id === "burning_lakecity") {
      const px = (((seed * 19 + Math.sin(time * 1.4 + i) * 32) % viewW) + viewW) % viewW;
      const py = viewH - (((time * (38 + (i % 5) * 14) + seed * 7) % (viewH - 40)) + 20);
      ctx.globalAlpha = 0.48 + Math.sin(time * 6 + i) * 0.35;
      ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#fb923c";
      ctx.fillRect(Math.round(px), Math.round(py), 4, 4);
    } else if (map.id === "snow_peak" || map.id === "antarctica_glacier") {
      const px = (((seed * 23 + time * (24 + (i % 4) * 9)) % viewW) + viewW) % viewW;
      const py = (((time * (42 + (i % 5) * 11) + seed * 11) % viewH) + viewH) % viewH;
      ctx.globalAlpha = 0.68;
      ctx.fillStyle = "#f0f9ff";
      const sz = i % 3 === 0 ? 5 : 3;
      ctx.fillRect(Math.round(px), Math.round(py), sz, sz);
    } else if (map.id === "desert_dunes") {
      const px = (((seed * 31 + time * (55 + (i % 4) * 14)) % viewW) + viewW) % viewW;
      const py = (((seed * 17 + Math.sin(time * 2 + i) * 20) % viewH) + viewH) % viewH;
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = "#fde68a";
      ctx.fillRect(Math.round(px), Math.round(py), 7, 2);
    } else if (map.id === "bamboo_forest" || map.id === "dojo_celeste" || map.id === "imperial_palace") {
      const px = (((seed * 29 + time * (32 + (i % 4) * 10)) % viewW) + viewW) % viewW;
      const py =
        (((time * (22 + (i % 4) * 8) + seed * 9 + Math.sin(time * 2 + i) * 18) % viewH) + viewH) %
        viewH;
      ctx.globalAlpha = 0.58;
      ctx.fillStyle =
        map.id === "bamboo_forest"
          ? "#86efac"
          : map.id === "imperial_palace"
            ? "#fde047"
            : "#f9a8d4";
      ctx.fillRect(Math.round(px), Math.round(py), 6, 3);
    } else if (map.id === "afterlife_realm") {
      const px = (((seed * 27 + Math.sin(time * 0.7 + i) * 40) % viewW) + viewW) % viewW;
      const py = viewH - (((time * (18 + (i % 4) * 6) + seed * 9) % (viewH - 40)) + 20);
      ctx.globalAlpha = 0.45 + Math.sin(time * 3 + i) * 0.25;
      ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#a855f7";
      ctx.beginPath();
      ctx.arc(Math.round(px), Math.round(py), 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const px = (((seed * 27 + Math.sin(time * 0.9 + i) * 44) % viewW) + viewW) % viewW;
      const py = ((seed * 13 + Math.cos(time * 0.8 + i * 1.3) * 34) % (viewH - 120)) + 40;
      ctx.globalAlpha = 0.35 + Math.sin(time * 3.5 + i) * 0.35;
      ctx.fillStyle = map.id === "space_arena" ? "#38bdf8" : map.id === "namek_violet" ? "#e879f9" : "#fef08a";
      ctx.fillRect(Math.round(px), Math.round(py), 4, 4);
    }
  }

  // V10 Dynamic Weather Overlay (#25)
  if (map.weather === "eclipse") {
    ctx.fillStyle = "rgba(15, 5, 35, 0.34)";
    ctx.fillRect(0, 0, viewW, viewH);
  } else if (map.weather === "sandstorm") {
    ctx.fillStyle = "rgba(217, 119, 6, 0.14)";
    ctx.fillRect(0, 0, viewW, viewH);
  } else if (map.weather === "lightning" && Math.sin(time * 7.3) > 0.96) {
    ctx.fillStyle = "rgba(224, 242, 254, 0.22)";
    ctx.fillRect(0, 0, viewW, viewH);
  } else if (map.weather === "snow") {
    ctx.fillStyle = "rgba(224, 242, 254, 0.08)";
    ctx.fillRect(0, 0, viewW, viewH);
  }
  ctx.restore();
}

export function drawArenaWorldPlatforms(
  ctx: CanvasRenderingContext2D,
  map: ArenaMapDef,
  time: number,
  brokenIndices?: ReadonlySet<number>,
  viewBounds?: { left: number; right: number; top: number; bottom: number },
): void {
  ctx.imageSmoothingEnabled = false;
  const tileUrl = map.tileAssetUrl ?? "";
  const tileImg = tileUrl ? getImage(tileUrl) : null;
  const tileSpec = tileUrl ? TILE_ATLAS_SPECS[tileUrl] : undefined;

  // Pass 1: Authentic scenic ground props cropped from real tilesets (behind fighters & ledges)
  if (tileSpec?.props && tileSpec.props.length > 0) {
    // Anchor scenic props onto wide solid base floors (not thin floating ledges or bounce pads)
    const groundFloors = map.platforms.filter(
      (p, idx) => !brokenIndices?.has(idx) && !p.isOneWay && !p.isBounce && !p.isMoving && p.w >= 480 && p.h >= 70,
    );
    for (const floor of groundFloors) {
      for (const prop of tileSpec.props) {
        const sheetImg = prop.sheetUrl ? getImage(prop.sheetUrl) : tileImg;
        if (!sheetImg) continue;
        const dw = Math.round(prop.src.w * prop.scale);
        const dh = Math.round(prop.src.h * prop.scale);
        const sinkY = prop.sinkY ?? 2;
        const startOffset = prop.offsetX ?? 180;
        const spacing = Math.max(dw + 120, prop.spacing);
        // Compute first prop X inside this floor segment
        const firstX = floor.x + (startOffset % spacing);
        for (let px = firstX; px + dw <= floor.x + floor.w - 40; px += spacing) {
          const py = floor.y - dh + sinkY;
          if (
            viewBounds &&
            (px + dw < viewBounds.left - 80 ||
              px > viewBounds.right + 80 ||
              py + dh < viewBounds.top - 80 ||
              py > viewBounds.bottom + 80)
          ) {
            continue;
          }
          ctx.save();
          ctx.globalAlpha = prop.alpha ?? 0.9;
          ctx.drawImage(
            sheetImg,
            prop.src.x,
            prop.src.y,
            prop.src.w,
            prop.src.h,
            Math.round(px),
            Math.round(py),
            dw,
            dh,
          );
          ctx.restore();
        }
      }
    }
  }

  // Pass 2: Platforms with verified 100%-opaque checkerboard-free top cap + body fill tiling
  for (let pIdx = 0; pIdx < map.platforms.length; pIdx++) {
    if (brokenIndices?.has(pIdx)) continue;
    const p = resolveRuntimePlatform(map.platforms[pIdx]!, time);
    if (
      viewBounds &&
      (p.x + p.w < viewBounds.left - 80 ||
        p.x > viewBounds.right + 80 ||
        p.y + p.h < viewBounds.top - 120 ||
        p.y > viewBounds.bottom + 80)
    ) {
      continue;
    }

    // Crisp drop shadow beneath floating one-way fighting ledges
    if (p.isOneWay) {
      ctx.fillStyle = "rgba(2, 6, 23, 0.44)";
      ctx.fillRect(p.x + 8, p.y + p.h, Math.max(0, p.w - 16), 9);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x, p.y, p.w, p.h);
    ctx.clip();

    if (tileImg && tileSpec) {
      const scale = tileSpec.tileScale ?? 1;
      const topSrc = tileSpec.top;
      const fillSrc = tileSpec.fill;
      const topCapH = Math.min(p.h, tileSpec.topDrawH ?? 24);
      const topDrawW = Math.max(16, Math.round(topSrc.w * scale));
      const fillDrawW = Math.max(16, Math.round(fillSrc.w * scale));
      const fillDrawH = Math.max(16, Math.round(fillSrc.h * scale));

      // Solid body fill beneath the top cap
      if (p.h > topCapH) {
        for (let tx = p.x; tx < p.x + p.w; tx += fillDrawW) {
          for (let ty = p.y + topCapH; ty < p.y + p.h; ty += fillDrawH) {
            ctx.drawImage(
              tileImg,
              fillSrc.x,
              fillSrc.y,
              fillSrc.w,
              fillSrc.h,
              Math.round(tx),
              Math.round(ty),
              fillDrawW,
              fillDrawH,
            );
          }
        }
      }

      // Seamless top surface cap (grass, snow, sandstone, metal deck, Tenkaichi tiles, magma)
      for (let tx = p.x; tx < p.x + p.w; tx += topDrawW) {
        ctx.drawImage(
          tileImg,
          topSrc.x,
          topSrc.y,
          topSrc.w,
          topSrc.h,
          Math.round(tx),
          Math.round(p.y),
          topDrawW,
          topCapH,
        );
      }

      // Subtle depth gradient so bottom of deep floors grounds naturally & fighters remain super readable
      const shadeA = tileSpec.shadeAlpha ?? 0.12;
      const depthGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      depthGrad.addColorStop(0, `rgba(2, 6, 23, ${(shadeA * 0.4).toFixed(2)})`);
      depthGrad.addColorStop(1, `rgba(2, 6, 23, ${Math.min(0.45, shadeA + 0.18).toFixed(2)})`);
      ctx.fillStyle = depthGrad;
      ctx.fillRect(p.x, p.y, p.w, p.h);
    } else {
      const pGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      pGrad.addColorStop(0, map.platformMain);
      pGrad.addColorStop(1, "#020617");
      ctx.fillStyle = pGrad;
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }

    // Top trim: Bounce pads glow bright cyan/gold; standard platforms get a crisp readable rim highlight
    if (p.isBounce) {
      const pulse = 0.78 + Math.sin(time * 9) * 0.22;
      ctx.fillStyle = `rgba(34, 211, 238, ${pulse})`;
      ctx.fillRect(p.x, p.y, p.w, 8);
      ctx.fillStyle = "#fef08a";
      for (let bx = p.x + 12; bx < p.x + p.w - 12; bx += 22) {
        ctx.fillRect(bx, p.y + 2, 12, 3);
      }
    } else {
      ctx.fillStyle = map.platformEdge;
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
      ctx.fillRect(p.x + 2, p.y, Math.max(0, p.w - 4), 1);
    }

    // Subtle pass-through notches on thin one-way ledges
    if (p.isOneWay) {
      ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
      ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      for (let dx = p.x + 16; dx < p.x + p.w - 16; dx += 26) {
        ctx.fillRect(dx, p.y + p.h - 3, 12, 2);
      }
    }

    ctx.strokeStyle = p.isDestructible ? "rgba(251, 146, 60, 0.9)" : "rgba(2, 6, 23, 0.72)";
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x + 1, p.y + 1, Math.max(0, p.w - 2), Math.max(0, p.h - 2));

    // Cracks on destructible platforms (#21)
    if (p.isDestructible) {
      ctx.strokeStyle = "rgba(254, 215, 170, 0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x + p.w * 0.32, p.y + 2);
      ctx.lineTo(p.x + p.w * 0.4, p.y + p.h * 0.52);
      ctx.lineTo(p.x + p.w * 0.35, p.y + p.h - 2);
      ctx.moveTo(p.x + p.w * 0.68, p.y + 2);
      ctx.lineTo(p.x + p.w * 0.62, p.y + p.h * 0.48);
      ctx.lineTo(p.x + p.w * 0.66, p.y + p.h - 2);
      ctx.stroke();
    }
    ctx.restore();

    // Teleport Portal (#23) — Real animated 3-frame WOTU dimensional vortex sprite
    if (p.isPortal) {
      const cx = p.x + p.w * 0.5;
      const cy = p.y - 44;
      const portalSpec = WORLD_PROP_SPRITES.portal;
      const portalImg = getImage(portalSpec.url);
      ctx.save();
      if (portalImg) {
        const frame = Math.floor(time * 9) % portalSpec.frames;
        const pw = 62;
        const ph = 92;
        ctx.shadowColor = "#e879f9";
        ctx.shadowBlur = 14;
        ctx.drawImage(
          portalImg,
          frame * portalSpec.w,
          0,
          portalSpec.w,
          portalSpec.h,
          Math.round(cx - pw * 0.5),
          Math.round(p.y - ph + 4),
          pw,
          ph,
        );
      } else {
        ctx.strokeStyle = "#e879f9";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 18 + Math.sin(time * 8) * 3, 28, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(192, 132, 252, 0.25)";
        ctx.fill();
      }
      ctx.restore();
    }

    // Wind updraft zone (#24)
    if (p.isWindZone) {
      ctx.save();
      ctx.strokeStyle = "rgba(125, 211, 252, 0.5)";
      ctx.lineWidth = 2;
      for (let wi = 0; wi < 4; wi++) {
        const wx = p.x + ((wi + 0.5) / 4) * p.w;
        const wy = p.y - ((time * 160 + wi * 65) % 240);
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + Math.sin(time * 6 + wi) * 6, wy - 28);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Stealth brush veil (#29)
    if (p.isStealthBrush) {
      ctx.save();
      ctx.fillStyle = "rgba(16, 185, 129, 0.26)";
      ctx.fillRect(p.x + 8, p.y - 46, p.w - 16, 46);
      ctx.strokeStyle = "rgba(52, 211, 153, 0.5)";
      ctx.strokeRect(p.x + 8, p.y - 46, p.w - 16, 46);
      ctx.restore();
    }

    // Triggerable unstable crystal trap (#30)
    if (p.isTrap) {
      const cx = p.x + p.w * 0.5;
      const pulse = 0.65 + Math.sin(time * 10) * 0.35;
      ctx.save();
      ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`;
      ctx.beginPath();
      ctx.moveTo(cx, p.y - 30);
      ctx.lineTo(cx - 12, p.y);
      ctx.lineTo(cx + 12, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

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
    const lavaH = Math.max(40, map.height - map.hazardY + 120);
    const pulse = 0.76 + Math.sin(time * 5) * 0.14;
    const lg = ctx.createLinearGradient(0, map.hazardY, 0, map.height);
    lg.addColorStop(0, `rgba(253, 224, 71, ${pulse})`);
    lg.addColorStop(0.22, "rgba(249, 115, 22, 0.94)");
    lg.addColorStop(1, "rgba(124, 45, 18, 0.98)");
    ctx.fillStyle = lg;
    ctx.fillRect(0, map.hazardY, map.width, lavaH);
    ctx.fillStyle = "rgba(254, 240, 138, 0.75)";
    for (let lx = 0; lx < map.width; lx += 40) {
      const wy = Math.round(Math.sin(time * 4.5 + lx * 0.04) * 3);
      ctx.fillRect(lx, map.hazardY + wy, 24, 4);
    }
  }
}

export function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  map: ArenaMapDef,
  time: number,
  cameraX = 0,
): void {
  drawArenaBackdrop(ctx, map, time, cameraX, 0, map.width, map.height);
  drawArenaWorldPlatforms(ctx, map, time);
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
    attackProgress = 0,
    vy = 0,
  } = opts;

  const stanceId = (appearance.stanceStyle ?? 0) as 0 | 1 | 2 | 3;
  const pose = resolvePose(state, comboStep, stanceId, time, attackProgress, vy);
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

  // Real animated Aura sprite (exact cell dimensions, non-empty loop frames & luminance-boosted tinting)
  const bodyDef = BODY_STYLE_OPTIONS[appearance.bodyStyle ?? 0] ?? BODY_STYLE_OPTIONS[0]!;
  if (activeAura > 0.05) {
    const auraDef = AURA_ASSET_URL[auraStyle] ?? AURA_ASSET_URL.aura_ki!;
    const loop = auraDef.loopFrames;
    const frame = loop[Math.floor(time * 12) % loop.length] ?? 0;
    const auraCell = getTintedCell(
      auraDef.url,
      frame,
      auraDef.w,
      auraDef.h,
      auraColor,
      false,
      auraDef.luminanceBoost ?? 1,
    );
    if (auraCell) {
      ctx.save();
      if (auraDef.additive) ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.min(0.96, 0.48 + activeAura * 0.48);
      const ah = 78 * scale * bodyDef.scaleY;
      const aw = ah * (auraDef.w / auraDef.h) * (bodyDef.scaleX / bodyDef.scaleY);
      ctx.drawImage(auraCell, -aw / 2, -ah + 6 * scale, aw, ah);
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
      ctx.drawImage(dustImg, df * dust.w, 0, dust.w, dust.h, -dw / 2, -dh + 10 * scale, dw, dh);
      ctx.restore();
    }
  }

  // Apply facing + unified proportional physique scaling around feet anchor (0, 0)
  // so ALL 16 clothing/accessory layers stay 100% pixel-aligned across all 20 poses & 4 stances!
  ctx.scale(facing * bodyDef.scaleX, bodyDef.scaleY);

  const spriteW = SPRITE_CELL_SIZE * scale;
  const spriteH = SPRITE_CELL_SIZE * scale;
  const dx = -spriteW / 2;
  // Fighter sprites have feet at row 63 (bottomPad = 0px), so -spriteH grounds boots flush on y = 0!
  const dy = -spriteH;

  // 100% WYSIWYG independent layers: every slot renders strictly its own sheet!
  const topSpec =
    appearance.topStyle === "none" ? undefined : TOP_FRAME_MAP[appearance.topStyle];
  const topFrame =
    appearance.topStyle === "none"
      ? 0
      : topSpec
        ? topSpec.topFrame
        : resolveLayerFrame(appearance.topStyle, {}, 0);
  const explicitOvertop = appearance.overtopStyle;
  const overtopFrame =
    !explicitOvertop || explicitOvertop === "none" || explicitOvertop === "auto"
      ? 0
      : resolveLayerFrame(explicitOvertop, {}, 0);
  const overtopTint = appearance.overtopColor || appearance.topColor;
  const explicitBelt = appearance.beltStyle;
  const beltFrame =
    !explicitBelt || explicitBelt === "none" || explicitBelt === "auto"
      ? 0
      : resolveLayerFrame(explicitBelt, {}, 0);
  const beltTint = appearance.beltColor || appearance.glovesColor;

  const hairIdx = resolveLayerFrame(hairStyle, HAIR_FRAME_INDEX, 0);
  const hatIdx = resolveLayerFrame(appearance.hatStyle, {}, 0);
  const headIdx = resolveLayerFrame(appearance.headStyle, {}, 0);
  const maskIdx = resolveLayerFrame(appearance.maskStyle, MASK_FRAME_INDEX, 0);
  const overallIdx = resolveLayerFrame(appearance.overallStyle, {}, 0);
  const designIdx = resolveLayerFrame(appearance.designStyle, {}, 0);
  const bottomIdx = resolveLayerFrame(appearance.bottomStyle, BOTTOM_FRAME_INDEX, 0);
  const bootsIdx = resolveLayerFrame(appearance.bootsStyle, BOOTS_FRAME_INDEX, 0);
  const glovesIdx = resolveLayerFrame(appearance.glovesStyle, GLOVES_FRAME_INDEX, 0);
  const backIdx = resolveLayerFrame(appearance.backStyle, BACK_FRAME_INDEX, 0);
  const wpIdx = WEAPON_FRAME_INDEX[weapon] ?? 0;
  const faceDef = FACE_STYLE_FRAMES[appearance.faceStyle ?? 0] ?? FACE_STYLE_FRAMES[0]!;

  const stanceDef = STANCE_STYLE_OPTIONS[stanceId] ?? STANCE_STYLE_OPTIONS[0]!;
  const bodyLayer: SpriteLayerKey = bodyDef.layer;
  const bodyFrame =
    pose === "stand" || pose === "stand1" || pose === "stand2" || pose === "stand3"
      ? stanceDef.bodyFrame
      : 0;

  drawSpriteLayer(ctx, pose, "back", backIdx, appearance.backColor, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, bodyLayer, bodyFrame, appearance.skinColor, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, "face", faceDef.frame, null, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, "pup", faceDef.frame, irisColor, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, "bottom", bottomIdx, appearance.bottomColor, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, "feet", bootsIdx, appearance.bootsColor, dx, dy, scale, hitFlash);
  drawSpriteLayer(ctx, pose, "top", topFrame, appearance.topColor, dx, dy, scale, hitFlash);
  if (overallIdx > 0) {
    drawSpriteLayer(ctx, pose, "overall", overallIdx, appearance.overallColor || appearance.topColor, dx, dy, scale, hitFlash);
  }
  if (overtopFrame > 0) {
    drawSpriteLayer(ctx, pose, "overtop", overtopFrame, overtopTint, dx, dy, scale, hitFlash);
  }
  if (designIdx > 0) {
    drawSpriteLayer(ctx, pose, "design", designIdx, appearance.designColor || "#facc15", dx, dy, scale, hitFlash);
  }
  if (beltFrame > 0) {
    drawSpriteLayer(ctx, pose, "belt", beltFrame, beltTint, dx, dy, scale, hitFlash);
  }
  drawSpriteLayer(ctx, pose, "arms", glovesIdx, appearance.glovesColor, dx, dy, scale, hitFlash);
  if (hairIdx > 0) {
    drawSpriteLayer(ctx, pose, "hair", hairIdx, hairColor, dx, dy, scale, hitFlash);
  }
  if (headIdx > 0) {
    drawSpriteLayer(ctx, pose, "head", headIdx, appearance.headColor || appearance.skinColor, dx, dy, scale, hitFlash);
  }
  if (hatIdx > 0) {
    drawSpriteLayer(ctx, pose, "hat", hatIdx, appearance.hatColor || appearance.topColor, dx, dy, scale, hitFlash);
  }
  if (maskIdx > 0) {
    drawSpriteLayer(ctx, pose, "mask", maskIdx, appearance.maskColor, dx, dy, scale, hitFlash);
  }
  if (wpIdx > 0) {
    drawSpriteLayer(ctx, pose, "wp", wpIdx, appearance.kiBlastColor, dx, dy, scale, hitFlash);
  }

  // Real multi-frame attack animation VFX synced across every frame of the attack strip!
  if (state === "light" || state === "medium" || state === "heavy") {
    const p = Math.max(0, Math.min(0.999, attackProgress > 0 ? attackProgress : (time * 3.8) % 1));
    const hasBlade = weapon === "epee" || weapon === "katana" || weapon === "faux" || weapon === "lance";
    if (hasBlade) {
      const slash =
        state === "heavy"
          ? VFX_ASSETS.slashGold
          : state === "medium"
            ? VFX_ASSETS.slashPink
            : VFX_ASSETS.slashAqua;
      const sf = Math.floor(p * slash.frames);
      const sImg = getImage(slash.url);
      if (sImg) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.88;
        const sw = slash.w * scale * 0.56;
        const sh = slash.h * scale * 0.56;
        ctx.drawImage(sImg, sf * slash.w, 0, slash.w, slash.h, 2 * scale, -44 * scale, sw, sh);
        ctx.restore();
      }
    } else if (state === "heavy") {
      const gp = VFX_ASSETS.comboGiantPunch;
      const gf = Math.floor(p * gp.frames);
      const gCell = getTintedCell(gp.url, gf, gp.w, gp.h, appearance.kiBlastColor);
      if (gCell) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.85;
        ctx.drawImage(gCell, 6 * scale, -34 * scale, gp.w * scale * 0.52, gp.h * scale * 0.52);
        ctx.restore();
      }
    } else if (state === "medium") {
      const ck = VFX_ASSETS.comboKicks;
      const kf = Math.floor(p * ck.frames);
      const kCell = getTintedCell(ck.url, kf, ck.w, ck.h, auraColor);
      if (kCell) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.85;
        ctx.drawImage(kCell, 6 * scale, -36 * scale, ck.w * scale * 0.62, ck.h * scale * 0.62);
        ctx.restore();
      }
    } else {
      const fp =
        comboStep % 3 === 1
          ? VFX_ASSETS.comboFirePunch2
          : comboStep % 3 === 2
            ? VFX_ASSETS.comboFirePunch3
            : VFX_ASSETS.comboFirePunch1;
      const ff = Math.floor(p * fp.frames);
      const fCell = getTintedCell(fp.url, ff, fp.w, fp.h, auraColor);
      if (fCell) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.82;
        ctx.drawImage(fCell, -6 * scale, -52 * scale, fp.w * scale * 0.58, fp.h * scale * 0.58);
        ctx.restore();
      }
    }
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

  // Battle damage scuff marks & sparks (<30% HP) (#15)
  if (opts.battleDamaged && appearance.battleDamageEnabled) {
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    ctx.fillRect(-6 * scale, -28 * scale, 5 * scale, 2 * scale);
    ctx.fillRect(2 * scale, -18 * scale, 4 * scale, 2 * scale);
    ctx.fillStyle = "rgba(251, 146, 60, 0.7)";
    if (Math.floor(time * 12) % 2 === 0) {
      ctx.fillRect(-3 * scale, -24 * scale, 2 * scale, 2 * scale);
    }
    ctx.restore();
  }

  // Elemental Status VFX (#9)
  if (opts.statusEffect) {
    ctx.save();
    const sCol =
      opts.statusEffect === "burn"
        ? "#f97316"
        : opts.statusEffect === "slow"
          ? "#38bdf8"
          : "#facc15";
    ctx.strokeStyle = sCol;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(0, -24 * scale, (16 + Math.sin(time * 14) * 3) * scale * 0.65, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (opts.showKiOrb) {
    drawKiBlastSprite(
      ctx,
      20 * scale,
      -26 * scale + Math.sin(time * 6) * 3,
      1,
      0,
      appearance.kiBlastColor,
      9 * scale,
      "blast",
      time,
    );
  }

  if (charging) {
    const frontDust = VFX_ASSETS.dustChargeFront;
    const fImg = getImage(frontDust.url);
    if (fImg) {
      const ff = Math.floor(time * 16) % frontDust.frames;
      ctx.save();
      ctx.globalAlpha = 0.62;
      const fw = frontDust.w * scale * 0.44;
      const fh = frontDust.h * scale * 0.44;
      ctx.drawImage(fImg, ff * frontDust.w, 0, frontDust.w, frontDust.h, -fw / 2, -fh + 14 * scale, fw, fh);
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Draws a crisp zoomed-in visual preview of any face/eye style over the fighter's skin & eye color.
 */
export function drawFacePreview(
  ctx: CanvasRenderingContext2D,
  size: number,
  faceId: number,
  skinColor: string,
  irisColor: string,
): void {
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, size, size);

  const faceDef = FACE_STYLE_FRAMES[faceId] ?? FACE_STYLE_FRAMES[0]!;
  // Zoom tightly on head area of the 64x64 sprite (head sits around x:22..42, y:18..38)
  const scale = (size / 26) * 1.05;
  const dx = size * 0.5 - 32 * scale;
  const dy = size * 0.5 - 28 * scale;
  drawSpriteLayer(ctx, "stand", "body", 0, skinColor, dx, dy, scale);
  drawSpriteLayer(ctx, "stand", "face", faceDef.frame, null, dx, dy, scale);
  drawSpriteLayer(ctx, "stand", "pup", faceDef.frame, irisColor, dx, dy, scale);
}
export function renderFighterCardDataUrl(params: {
  username: string;
  clanTag: string;
  title: string;
  level: number;
  prestige: number;
  elo: number;
  tierLabel: string;
  tierColor: string;
  pvpWins: number;
  brKills: number;
  bannerGradient: [string, string];
  bannerBorder: string;
  appearance: AppearanceConfig;
  transformation: TransformationConfig;
  weapon: WeaponId;
}): string {
  if (typeof document === "undefined") return "";
  const canvas = document.createElement("canvas");
  canvas.width = 560;
  canvas.height = 300;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const grad = ctx.createLinearGradient(0, 0, 560, 300);
  grad.addColorStop(0, params.bannerGradient[0]);
  grad.addColorStop(1, params.bannerGradient[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 560, 300);
  ctx.strokeStyle = params.bannerBorder;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 554, 294);

  drawPixelFighter(ctx, {
    x: 118,
    y: 256,
    facing: 1,
    state: "charge",
    time: 0.4,
    scale: 3.1,
    appearance: params.appearance,
    transformation: params.transformation,
    transformed: false,
    charging: true,
    weapon: params.weapon,
    auraIntensity: 0.8,
  });

  ctx.fillStyle = "#fde047";
  ctx.font = "900 13px ui-monospace, Consolas, monospace";
  ctx.fillText("DRAGON PIXEL — CARTE DE COMBATTANT", 230, 44);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 28px system-ui, sans-serif";
  const displayName = params.clanTag ? `[${params.clanTag}] ${params.username}` : params.username;
  ctx.fillText(displayName.slice(0, 22), 230, 82);
  ctx.fillStyle = "#bae6fd";
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillText(params.title || "Guerrier Dragon Pixel", 230, 108);

  ctx.fillStyle = params.tierColor;
  ctx.font = "900 15px ui-monospace, Consolas, monospace";
  ctx.fillText(`RANG ${params.tierLabel.toUpperCase()} · ${params.elo} ELO`, 230, 146);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 14px ui-monospace, Consolas, monospace";
  ctx.fillText(`NIVEAU ${params.level}  ·  PRESTIGE ${params.prestige}`, 230, 178);
  ctx.fillText(`VICTOIRES PVP : ${params.pvpWins}`, 230, 206);
  ctx.fillText(`ELIMINATIONS BR : ${params.brKills}`, 230, 234);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 11px ui-monospace, Consolas, monospace";
  ctx.fillText("dragonballfr.com/dragon-pixel", 230, 272);
  return canvas.toDataURL("image/png");
}

/**
 * Draws the ACTUAL pixel-art sprite of any cosmetic item for Shop & Creator cards!
 * By default renders wearable items & auras in crisp bright white (#ffffff) for maximum
 * silhouette visibility on dark studio panels (ki_color always keeps its true energy hue).
 */
export function drawCosmeticPreview(
  ctx: CanvasRenderingContext2D,
  size: number,
  slot: CosmeticSlot,
  styleKey: string,
  primaryColor: string,
  _secondaryColor?: string,
  time = 0.4,
  whitePreview = true,
): void {
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = false;

  // High-contrast deep navy spotlight so crisp white sprites & black outlines both pop clearly
  const grad = ctx.createRadialGradient(size / 2, size * 0.52, 3, size / 2, size * 0.52, size * 0.68);
  grad.addColorStop(0, "rgba(30, 58, 138, 0.36)");
  grad.addColorStop(1, "#020617");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const spriteTint = whitePreview ? "#ffffff" : primaryColor;
  const spriteBoost = whitePreview ? 1.32 : 1;

  if (slot === "aura") {
    const auraDef = AURA_ASSET_URL[styleKey] ?? AURA_ASSET_URL.aura_ki!;
    const loop = auraDef.loopFrames;
    const frame = loop[Math.floor(time * 10) % loop.length] ?? 0;
    const auraTint = whitePreview ? "#ffffff" : primaryColor;
    const auraBoost = whitePreview
      ? Math.max(1.75, auraDef.luminanceBoost ?? 1.45)
      : (auraDef.luminanceBoost ?? 1);
    const cell = getTintedCell(
      auraDef.url,
      frame,
      auraDef.w,
      auraDef.h,
      auraTint,
      false,
      auraBoost,
    );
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
        const rc = getTintedCell(rays.url, rf, rays.w, rays.h, "#ffffff", false, 1.35);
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

  // Clear empty-slot badge when "none" / "bald" / "auto"
  if (styleKey === "none" || styleKey === "bald" || styleKey === "auto") {
    const baseScale = (size / SPRITE_CELL_SIZE) * 1.15;
    const bw = SPRITE_CELL_SIZE * baseScale;
    const bh = SPRITE_CELL_SIZE * baseScale;
    ctx.save();
    ctx.globalAlpha = 0.22;
    drawSpriteLayer(ctx, "stand", "body", 0, "#94a3b8", (size - bw) / 2, (size - bh) / 2, baseScale);
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(size * 0.24, size * 0.76);
    ctx.lineTo(size * 0.76, size * 0.24);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Wearable character slot: dim body placement silhouette + crisp bright WHITE sprite layer
  // Frame scale tuned per slot so wide wings/tails & tall hair/hats NEVER clip!
  const zoom =
    slot === "back"
      ? 1.1
      : slot === "hair" || slot === "hat" || slot === "head" || slot === "mask"
        ? 1.32
        : 1.44;
  const scale = (size / SPRITE_CELL_SIZE) * zoom;
  const dw = SPRITE_CELL_SIZE * scale;
  const dh = SPRITE_CELL_SIZE * scale;
  const dx = (size - dw) / 2;
  let dy = (size - dh) / 2 - size * 0.04;
  if (slot === "hair" || slot === "mask" || slot === "hat" || slot === "head") {
    dy = (size - dh) / 2 + size * 0.1;
  } else if (slot === "back") {
    dy = (size - dh) / 2 - size * 0.02;
  } else if (slot === "bottom" || slot === "boots") {
    dy = size - dh + size * 0.04;
  }

  // Dim slate base body silhouette so the bright white item stands out immediately
  ctx.save();
  ctx.globalAlpha = 0.2;
  drawSpriteLayer(ctx, "stand", "body", 0, "#475569", dx, dy, scale);
  ctx.restore();

  if (slot === "hair") {
    const idx = resolveLayerFrame(styleKey, HAIR_FRAME_INDEX, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "hair", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "hat") {
    const idx = resolveLayerFrame(styleKey, {}, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "hat", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "head") {
    const idx = resolveLayerFrame(styleKey, {}, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "head", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "mask") {
    const idx = resolveLayerFrame(styleKey, MASK_FRAME_INDEX, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "mask", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "top") {
    const spec = TOP_FRAME_MAP[styleKey];
    const idx = spec ? spec.topFrame : resolveLayerFrame(styleKey, {}, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "top", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "overall") {
    const idx = resolveLayerFrame(styleKey, {}, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "overall", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "overtop") {
    const idx = resolveLayerFrame(styleKey, {}, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "overtop", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "design") {
    const idx = resolveLayerFrame(styleKey, {}, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "design", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "belt") {
    const idx = resolveLayerFrame(styleKey, {}, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "belt", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "bottom") {
    const idx = resolveLayerFrame(styleKey, BOTTOM_FRAME_INDEX, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "bottom", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "boots") {
    const idx = resolveLayerFrame(styleKey, BOOTS_FRAME_INDEX, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "feet", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "gloves") {
    const idx = resolveLayerFrame(styleKey, GLOVES_FRAME_INDEX, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "arms", idx, spriteTint, dx, dy, scale, false, spriteBoost);
  } else if (slot === "back") {
    const idx = resolveLayerFrame(styleKey, BACK_FRAME_INDEX, 0);
    if (idx > 0) drawSpriteLayer(ctx, "stand", "back", idx, spriteTint, dx, dy, scale, false, spriteBoost);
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

export type VfxKind =
  | "hit"
  | "explosion"
  | "mega_explosion"
  | "dash"
  | "vanish"
  | "block_ring"
  | "electric_sparks"
  | "dust_smoke"
  | "dragon_fist"
  | "ki_barrier"
  | "wolf_claws";

export function drawVfxSprite(
  ctx: CanvasRenderingContext2D,
  kind: VfxKind,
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

  const p = Math.max(0, Math.min(0.999, progress));
  const drawStrip = (
    fx: { url: string; frames: number; w: number; h: number },
    sizeMul: number,
    additive = false,
  ) => {
    const img = getImage(fx.url);
    if (!img) return;
    const f = Math.min(fx.frames - 1, Math.floor(p * fx.frames));
    const dw = fx.w * sizeMul * scale;
    const dh = fx.h * sizeMul * scale;
    if (additive) ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(img, f * fx.w, 0, fx.w, fx.h, -dw / 2, -dh / 2, dw, dh);
  };

  if (kind === "hit") {
    drawStrip(VFX_ASSETS.hitSpark, 0.88, true);
  } else if (kind === "explosion") {
    drawStrip(VFX_ASSETS.explosion, 1.35, true);
  } else if (kind === "mega_explosion") {
    drawStrip(VFX_ASSETS.megaExplosion, 1.45, true);
  } else if (kind === "block_ring") {
    drawStrip(VFX_ASSETS.blockRing, 1.3, true);
  } else if (kind === "electric_sparks") {
    drawStrip(VFX_ASSETS.electricSparks, 1.35, true);
  } else if (kind === "dust_smoke") {
    ctx.globalAlpha = Math.max(0, 1 - p * 0.85);
    drawStrip(VFX_ASSETS.dustSmoke, 0.95, false);
  } else if (kind === "dragon_fist") {
    drawStrip(VFX_ASSETS.dragonFist, 2.2, true);
  } else if (kind === "ki_barrier") {
    ctx.globalAlpha = Math.max(0.25, 1 - p * 0.5);
    drawStrip(VFX_ASSETS.kiBarrier, 1.45, true);
  } else if (kind === "wolf_claws") {
    drawStrip(VFX_ASSETS.wolfClaws, 1.35, true);
  } else if (kind === "vanish") {
    ctx.globalAlpha = Math.max(0, 1 - p * 0.65);
    drawStrip(VFX_ASSETS.vanishSmoke, 1.35, false);
  } else if (kind === "dash") {
    const fx = VFX_ASSETS.dashAuraBlue;
    const img = getImage(fx.url);
    if (img) {
      const idx = Math.min(fx.cells.length - 1, Math.floor(p * fx.cells.length));
      const cell = fx.cells[idx]!;
      ctx.globalAlpha = Math.max(0, 1 - p);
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
  }

  ctx.restore();
}

export function drawWaveMobSprite(
  ctx: CanvasRenderingContext2D,
  opts: {
    mobId: WaveMobId;
    x: number;
    y: number;
    facing: 1 | -1;
    state: FighterAnimState;
    time: number;
    scale?: number;
    hitFlash?: boolean;
    attackProgress?: number;
  },
): void {
  const def = WAVE_MOB_SPRITES[opts.mobId];
  if (!def) return;
  const scale = opts.scale ?? 1.95;

  const isAtk =
    opts.state === "light" ||
    opts.state === "medium" ||
    opts.state === "heavy" ||
    opts.state === "special" ||
    opts.state === "ultimate";
  const sheet =
    opts.state === "ko"
      ? def.dead
      : opts.state === "hit"
        ? def.hurt
        : isAtk
          ? def.atk
          : opts.state === "walk" || opts.state === "run" || opts.state === "sprint" || opts.state === "jump" || opts.state === "fly"
            ? def.move
            : def.stand;

  const img = getImage(sheet.url);
  if (!img) return;

  let frame = 0;
  if (opts.state === "ko") {
    frame = sheet.frames - 1;
  } else if (isAtk && typeof opts.attackProgress === "number" && opts.attackProgress > 0) {
    frame = Math.min(sheet.frames - 1, Math.floor(opts.attackProgress * sheet.frames));
  } else {
    frame = Math.floor(opts.time * (isAtk ? 14 : 9)) % sheet.frames;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(opts.x), Math.round(opts.y));

  // Ground shadow
  ctx.fillStyle = "rgba(2, 6, 23, 0.42)";
  ctx.beginPath();
  ctx.ellipse(0, 2, 22 * (scale / 2), 6 * (scale / 2), 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(opts.facing, 1);
  const dw = sheet.w * scale;
  const dh = sheet.h * scale;
  // Exact per-sheet footPad ensures every mob (including minion, reaper.atk & zakius.atk) stands flush on platforms
  const mobDy = -dh + (sheet.footPad ?? 0) * scale;
  if (opts.hitFlash) {
    // Cached white-flash offscreen sprite instead of slow ctx.filter
    const flashCell = getTintedCell(sheet.url, frame, sheet.w, sheet.h, null, true);
    if (flashCell) {
      ctx.drawImage(flashCell, -dw / 2, mobDy, dw, dh);
    } else {
      ctx.drawImage(img, frame * sheet.w, 0, sheet.w, sheet.h, -dw / 2, mobDy, dw, dh);
    }
  } else {
    ctx.drawImage(img, frame * sheet.w, 0, sheet.w, sheet.h, -dw / 2, mobDy, dw, dh);
  }
  ctx.restore();
}

export function drawFighterIndicators(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    time: number;
    isLockedTarget?: boolean;
    parryActive?: boolean;
    heavyChargePct?: number;
    superArmor?: boolean;
    lightningField?: boolean;
  },
): void {
  const rx = Math.round(opts.x);
  const ry = Math.round(opts.y);
  ctx.save();
  if (opts.isLockedTarget) {
    const pulse = 1 + Math.sin(opts.time * 9) * 0.12;
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(rx, ry + 2, 26 * pulse, 8 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (opts.superArmor) {
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.45 + Math.sin(opts.time * 8) * 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(rx, ry - 40, 32, 42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (opts.parryActive) {
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(rx, ry - 44, 34, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (opts.heavyChargePct && opts.heavyChargePct > 0.2) {
    const pct = Math.min(1, opts.heavyChargePct);
    ctx.strokeStyle = pct >= 1 ? "#fde047" : "#fb923c";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(rx, ry - 44, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.stroke();
  }
  if (opts.lightningField) {
    ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
    ctx.lineWidth = 1.5;
    const angle = opts.time * 5;
    ctx.beginPath();
    ctx.arc(rx + Math.cos(angle) * 28, ry - 42 + Math.sin(angle) * 18, 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawAltitudeShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  fighterY: number,
): void {
  const alt = Math.max(0, groundY - fighterY);
  if (alt < 12 || alt > 520) return;
  const factor = Math.max(0.28, 1 - alt / 520);
  ctx.save();
  ctx.fillStyle = `rgba(2, 6, 23, ${(0.42 * factor).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(groundY + 2), 26 * factor, 7 * factor, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawLightningArc(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.strokeStyle = "#fef08a";
  ctx.lineWidth = 3;
  ctx.shadowColor = "#38bdf8";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  const segs = 5;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jx = (Math.sin(i * 19.3 + x1) * 14);
    const jy = (Math.cos(i * 13.7 + y2) * 14);
    ctx.lineTo(x1 + (x2 - x1) * t + jx, y1 + (y2 - y1) * t + jy);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

export function drawContinuousBeam(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  colorHex: string,
  radius: number,
  time: number,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(24, Math.hypot(dx, dy));
  const angle = Math.atan2(dy, dx);
  const pulse = 1 + Math.sin(time * 36) * 0.12;
  const rOuter = radius * 1.15 * pulse;
  const rCore = radius * 0.52 * pulse;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x1), Math.round(y1));
  ctx.rotate(angle);

  // Outer energy aura beam
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = colorHex;
  ctx.globalAlpha = 0.72;
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 18;
  ctx.fillRect(0, -rOuter, len, rOuter * 2);

  // Blinding white-hot inner plasma core
  ctx.fillStyle = "#ffffff";
  ctx.globalAlpha = 0.94;
  ctx.fillRect(0, -rCore, len, rCore * 2);

  // Energy pulse rings travelling down the beam
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.65;
  const ringOffset = (time * 620) % 90;
  for (let rx = ringOffset; rx < len - 18; rx += 90) {
    ctx.beginPath();
    ctx.ellipse(rx, 0, 7, rOuter * 1.15, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Real spiritBall sprite for origin charge sphere & leading beam head
  const sb = VFX_ASSETS.spiritBall;
  const ball = getImage(sb.url);
  if (ball) {
    const total = sb.cols * sb.rows;
    const f = Math.floor(time * 24) % total;
    const col = f % sb.cols;
    const row = Math.floor(f / sb.cols);
    const r0 = rOuter * 1.15;
    const r1 = rOuter * 1.45;
    ctx.globalAlpha = 0.92;
    ctx.drawImage(ball, col * sb.cellW, row * sb.cellH, sb.cellW, sb.cellH, -r0, -r0, r0 * 2, r0 * 2);
    ctx.drawImage(ball, col * sb.cellW, row * sb.cellH, sb.cellW, sb.cellH, len - r1 * 0.8, -r1, r1 * 2, r1 * 2);
  }
  ctx.restore();
}

export function drawBeamStruggleClash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  p1Color: string,
  p2Color: string,
  balance: number,
  time: number,
): void {
  const pulse = 1 + Math.sin(time * 42) * 0.16;
  const r = 46 * pulse;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.globalCompositeOperation = "lighter";

  // Dual-color explosive clash core
  const g = ctx.createRadialGradient(0, 0, 6, 0, 0, r * 1.5);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.45, balance >= 0.5 ? p1Color : p2Color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Crackling clash lightning rings
  ctx.strokeStyle = "#fef08a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + time * 9;
    const x2 = Math.cos(ang) * r * 1.6;
    const y2 = Math.sin(ang) * r * 1.6;
    drawLightningArc(ctx, 0, 0, x2, y2, 0.85);
  }
  ctx.restore();

  // Tug-of-war Clash Gauge floating above the clash orb
  const bw = 184;
  const bh = 14;
  const bx = Math.round(x - bw * 0.5);
  const by = Math.round(y - 92);
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.88)";
  ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
  ctx.fillStyle = p1Color;
  ctx.fillRect(bx, by, Math.round(bw * balance), bh);
  ctx.fillStyle = p2Color;
  ctx.fillRect(bx + Math.round(bw * balance), by, bw - Math.round(bw * balance), bh);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(bx + Math.round(bw * balance) - 2, by - 3, 4, bh + 6);
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 2;
  ctx.strokeRect(bx - 3, by - 3, bw + 6, bh + 6);

  ctx.font = "900 12px ui-monospace, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#020617";
  ctx.strokeText("LUTTE DE RAYONS — MARTÈLE J / X !", x, by - 10);
  ctx.fillStyle = "#fde047";
  ctx.fillText("LUTTE DE RAYONS — MARTÈLE J / X !", x, by - 10);
  ctx.restore();
}

export function drawGroundCrater(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha: number,
): void {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(0.85, alpha));
  ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y + 3), radius, Math.max(5, radius * 0.22), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(15, 23, 42, 0.9)";
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * (radius * 0.22), y + 2);
    ctx.lineTo(x + i * (radius * 0.42), y + 9 + Math.abs(i) * 3);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws an anime-style horizontal speed-line cut-in bar with a real pixel portrait & bold title
 * when unleashing Ultimates, Boss Raid Phase 2 Rage, or Wave Boss arrivals.
 */
export function drawAnimeCutIn(
  ctx: CanvasRenderingContext2D,
  opts: {
    title: string;
    subtitle?: string;
    accentColor: string;
    portraitUrl?: string;
    viewW: number;
    viewH: number;
    progress: number;
  },
): void {
  const t = Math.max(0, Math.min(1, opts.progress));
  const slideIn = t < 0.16 ? t / 0.16 : t > 0.82 ? Math.max(0, (1 - t) / 0.18) : 1;
  const barH = 92;
  const cy = Math.round(opts.viewH * 0.25);
  const offsetX = Math.round((1 - slideIn) * -opts.viewW * 0.45);

  ctx.save();
  ctx.globalAlpha = Math.min(0.96, slideIn * 1.1);

  // Dark diagonal slash ribbon with vibrant accent borders
  const grad = ctx.createLinearGradient(0, cy - barH / 2, opts.viewW, cy + barH / 2);
  grad.addColorStop(0, "rgba(2, 6, 23, 0.94)");
  grad.addColorStop(0.55, "rgba(15, 23, 42, 0.88)");
  grad.addColorStop(1, "rgba(2, 6, 23, 0.25)");
  ctx.fillStyle = grad;
  ctx.fillRect(offsetX, cy - barH / 2, opts.viewW, barH);

  // Dynamic anime speed lines
  ctx.strokeStyle = opts.accentColor;
  ctx.globalAlpha = Math.min(0.45, slideIn * 0.45);
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const ly = cy - barH / 2 + 10 + i * 11;
    const lx = ((i * 197 + t * 1400) % opts.viewW) - 120;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + 180 + (i % 3) * 90, ly);
    ctx.stroke();
  }

  ctx.globalAlpha = Math.min(0.98, slideIn * 1.1);
  ctx.fillStyle = opts.accentColor;
  ctx.fillRect(offsetX, cy - barH / 2, opts.viewW, 3);
  ctx.fillRect(offsetX, cy + barH / 2 - 3, opts.viewW, 3);

  let textX = offsetX + 48;
  if (opts.portraitUrl) {
    const pImg = getImage(opts.portraitUrl);
    if (pImg) {
      const box = 76;
      const px = offsetX + 36;
      const py = cy - box / 2;
      ctx.fillStyle = "rgba(2, 6, 23, 0.9)";
      ctx.fillRect(px - 2, py - 2, box + 4, box + 4);
      ctx.drawImage(pImg, px, py, box, box);
      ctx.strokeStyle = opts.accentColor;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px - 2, py - 2, box + 4, box + 4);
      textX = px + box + 22;
    }
  }

  ctx.font = "900 30px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#020617";
  ctx.strokeText(opts.title, textX, cy + 4);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(opts.title, textX, cy + 4);

  if (opts.subtitle) {
    ctx.font = "800 13px ui-monospace, Consolas, monospace";
    ctx.lineWidth = 3;
    ctx.strokeText(opts.subtitle, textX, cy + 28);
    ctx.fillStyle = opts.accentColor;
    ctx.fillText(opts.subtitle, textX, cy + 28);
  }
  ctx.restore();
}

export function drawSonicRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  alpha: number,
  scale = 1,
): void {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(0.75, alpha));
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing, 1);
  ctx.strokeStyle = "#e0f2fe";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8 * scale, 26 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the real WOTU ink-splash arcade banner (0=FIGHT!, 1=YOU WIN!, 2=YOU LOSE!, 3=PERFECT!, 4=GAME SET!).
 */
export function drawArcadeBanner(
  ctx: CanvasRenderingContext2D,
  frameIndex: 0 | 1 | 2 | 3 | 4,
  viewW: number,
  viewH: number,
  progress: number,
): void {
  const spec = WORLD_PROP_SPRITES.arcadeBanner;
  const img = getImage(spec.url);
  if (!img) return;
  const t = Math.max(0, Math.min(1, progress));
  const easeScale = t < 0.22 ? 1.55 - (t / 0.22) * 0.55 : 1 + Math.sin(t * Math.PI) * 0.04;
  const alpha = t > 0.8 ? Math.max(0, (1 - t) / 0.2) : Math.min(1, t / 0.12);
  const dw = Math.min(viewW * 0.62, 520) * easeScale;
  const dh = dw * (spec.h / spec.w);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(
    img,
    frameIndex * spec.w,
    0,
    spec.w,
    spec.h,
    Math.round((viewW - dw) * 0.5),
    Math.round(viewH * 0.34 - dh * 0.5),
    Math.round(dw),
    Math.round(dh),
  );
  ctx.restore();
}

export function drawWaveCrateSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  damaged: boolean,
  scale = 1.1,
): void {
  const img = getImage(UI_ASSETS.waveCrateStrip2);
  if (!img) return;
  const cellW = 64;
  const cellH = 64;
  const frame = damaged ? 1 : 0;
  const dw = cellW * scale;
  const dh = cellH * scale;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, frame * cellW, 0, cellW, cellH, Math.round(x - dw / 2), Math.round(y - dh + 7 * scale), dw, dh);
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
    y: size * 0.98,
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
