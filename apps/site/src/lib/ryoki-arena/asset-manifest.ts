// SPDX-License-Identifier: Apache-2.0
import type { MapId, WeaponId } from "./types";

export type SpritePoseKey =
  | "stand"
  | "walk"
  | "run"
  | "jump"
  | "fall"
  | "crouch"
  | "defend"
  | "charge"
  | "punch1"
  | "punch2"
  | "punch3"
  | "kick1"
  | "throw"
  | "hurt"
  | "fallen";

export type SpriteLayerKey =
  | "body"
  | "face"
  | "pup"
  | "hair"
  | "mask"
  | "top"
  | "overtop"
  | "bottom"
  | "belt"
  | "arms"
  | "feet"
  | "back"
  | "wp";

export const SPRITE_POSES: readonly SpritePoseKey[] = [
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
] as const;

export const SPRITE_CELL_SIZE = 64;
export const WEAPON_CELL_SIZE = 88;
export const WEAPON_CELL_OFFSET = -12;

export function fighterLayerUrl(pose: SpritePoseKey, layer: SpriteLayerKey): string {
  return `/dragon-pixel/sprites/fighter/${pose}/${layer}.png`;
}

/**
 * All 34 verified non-empty face/eye frame indices from `face.png` (0..33).
 * IDs 0..5 keep their original mappings so existing saved profiles remain identical.
 */
const NAMED_FACES: readonly { id: number; label: string; frame: number }[] = [
  { id: 0, label: "Déterminé", frame: 2 },
  { id: 1, label: "Fier", frame: 3 },
  { id: 2, label: "Féroce", frame: 4 },
  { id: 3, label: "Serein", frame: 6 },
  { id: 4, label: "Souriant", frame: 9 },
  { id: 5, label: "Ombre", frame: 21 },
];

const USED_FACE_FRAMES = new Set(NAMED_FACES.map((f) => f.frame));
const EXTRA_FACES: { id: number; label: string; frame: number }[] = [];
for (let frame = 0; frame < 34; frame++) {
  if (USED_FACE_FRAMES.has(frame)) continue;
  const id = NAMED_FACES.length + EXTRA_FACES.length;
  EXTRA_FACES.push({ id, label: `Visage #${id + 1}`, frame });
}

export const FACE_STYLE_FRAMES: readonly { id: number; label: string; frame: number }[] = [
  ...NAMED_FACES,
  ...EXTRA_FACES,
];

/**
 * Exact verified non-empty frame counts (1..count) for every character creation sprite sheet.
 */
export const FIGHTER_LAYER_FRAME_COUNTS = {
  hair: 100,
  mask: 88,
  top: 20,
  overtop: 48,
  belt: 38,
  bottom: 32,
  boots: 25,
  gloves: 39,
  back: 34,
} as const;

export function resolveLayerFrame(
  styleKey: string | undefined,
  namedMap: Record<string, number>,
  fallback = 0,
): number {
  if (!styleKey || styleKey === "none" || styleKey === "auto") return 0;
  if (styleKey in namedMap) return namedMap[styleKey]!;
  if (styleKey.startsWith("frame_")) {
    const n = Number.parseInt(styleKey.slice(6), 10);
    if (Number.isInteger(n) && n > 0) return n;
  }
  return fallback;
}

export const BODY_STYLE_OPTIONS: readonly { id: 0 | 1 | 2; label: string }[] = [
  { id: 0, label: "Athlétique" },
  { id: 1, label: "Élancé" },
  { id: 2, label: "Classique" },
] as const;

/**
 * Verified non-empty frame indices in the real WOTU `s_plr_custom_*` pixel sheets.
 */
export const HAIR_FRAME_INDEX: Record<string, number> = {
  spiky_base: 8,
  spiky_ascended: 20,
  widow: 6,
  bald: 0,
  ponytail: 14,
  long_wild: 17,
  cascade: 28,
  divine_spike: 13,
  torikyo: 11,
  flame_crown: 25,
  cyber_crest: 15,
};

export const MASK_FRAME_INDEX: Record<string, number> = {
  none: 0,
  bandana: 5,
  scouter: 10,
  visor: 14,
  shadow_mask: 23,
  oni_mask: 34,
  cyber_helm: 35,
  dragon_fang: 27,
};

export const TOP_FRAME_MAP: Record<
  string,
  { topFrame: number; overtopFrame: number; beltFrame: number }
> = {
  gi_turtle: { topFrame: 2, overtopFrame: 0, beltFrame: 2 },
  tunic: { topFrame: 5, overtopFrame: 0, beltFrame: 4 },
  armor_saiyan: { topFrame: 15, overtopFrame: 5, beltFrame: 14 },
  vest_fusion: { topFrame: 4, overtopFrame: 2, beltFrame: 15 },
  royal_cape: { topFrame: 16, overtopFrame: 21, beltFrame: 20 },
  god_robe: { topFrame: 17, overtopFrame: 22, beltFrame: 21 },
  torikyo_mantle: { topFrame: 19, overtopFrame: 29, beltFrame: 26 },
  crystal_plate: { topFrame: 11, overtopFrame: 15, beltFrame: 25 },
};

export const BOTTOM_FRAME_INDEX: Record<string, number> = {
  pants_gi: 2,
  pants_armor: 14,
  pants_royal: 21,
  pants_shadow: 26,
};

export const BOOTS_FRAME_INDEX: Record<string, number> = {
  boots_classic: 4,
  boots_armor: 14,
  boots_divine: 21,
  boots_cyber: 24,
};

export const GLOVES_FRAME_INDEX: Record<string, number> = {
  wrist_bands: 2,
  bandages: 10,
  gauntlets_steel: 21,
  gauntlets_divine: 25,
};

export const BACK_FRAME_INDEX: Record<string, number> = {
  none: 0,
  scarf_wind: 1,
  cape_hero: 3,
  sword_sheath: 7,
  wings_energy: 17,
  wings_dragon: 21,
  halo_divine: 26,
  mantle_supreme: 28,
};

export const WEAPON_FRAME_INDEX: Record<WeaponId, number> = {
  none: 0,
  epee: 5,
  katana: 7,
  pistolet: 14,
  faux: 11,
  lance: 8,
  gants: 9,
};

export interface AuraAssetDef {
  url: string;
  frames: number;
  loopFrames: readonly number[];
  w: number;
  h: number;
  additive?: boolean;
  lightningOverlay?: boolean;
}

export const AURA_ASSET_URL: Record<string, AuraAssetDef> = {
  aura_ki: {
    url: "/dragon-pixel/sprites/vfx/aura_1.png",
    frames: 9,
    loopFrames: [2, 3, 4, 5],
    w: 128,
    h: 140,
  },
  aura_flame: {
    url: "/dragon-pixel/sprites/vfx/aura_2.png",
    frames: 9,
    loopFrames: [2, 3, 4, 5],
    w: 92,
    h: 103,
    additive: true,
  },
  aura_lightning: {
    url: "/dragon-pixel/sprites/vfx/aura_white_4.png",
    frames: 4,
    loopFrames: [0, 1, 2, 3],
    w: 256,
    h: 256,
    additive: true,
    lightningOverlay: true,
  },
  aura_galaxy: {
    url: "/dragon-pixel/sprites/vfx/aura_4.png",
    frames: 9,
    loopFrames: [1, 2, 3, 4, 5],
    w: 120,
    h: 136,
    additive: true,
  },
  aura_torikyo: {
    url: "/dragon-pixel/sprites/vfx/aura_divine.png",
    frames: 9,
    loopFrames: [2, 3, 4],
    w: 180,
    h: 180,
  },
};

export const VFX_ASSETS = {
  hitSpark: { url: "/dragon-pixel/sprites/vfx/hit_spark.png", frames: 6, w: 128, h: 128 },
  explosion: { url: "/dragon-pixel/sprites/vfx/explosion.png", frames: 18, w: 128, h: 124 },
  dash: { url: "/dragon-pixel/sprites/vfx/dash.png", frames: 1, w: 256, h: 96 },
  chargeDust: { url: "/dragon-pixel/sprites/vfx/charge_dust.png", frames: 11, w: 256, h: 200 },
  guardShield: { url: "/dragon-pixel/sprites/vfx/guard_shield.png", frames: 4, w: 64, h: 64 },
  kiRays: { url: "/dragon-pixel/sprites/vfx/ki_rays.png", frames: 6, w: 32, h: 32 },
  kiBlastSheet: {
    url: "/dragon-pixel/sprites/vfx/kiblast_sheet.png",
    cols: 4,
    rows: 4,
    cellW: 42,
    cellH: 23,
  },
  dashAuraBlue: {
    url: "/dragon-pixel/sprites/vfx/dash_aura_blue.png",
    w: 91,
    h: 69,
    cells: [
      { c: 0, r: 0 },
      { c: 1, r: 0 },
      { c: 1, r: 1 },
    ] as const,
  },
  dashAuraDark: {
    url: "/dragon-pixel/sprites/vfx/dash_aura_dark.png",
    w: 91,
    h: 69,
    cells: [
      { c: 0, r: 0 },
      { c: 1, r: 0 },
      { c: 1, r: 1 },
    ] as const,
  },
  spiritBall: {
    url: "/dragon-pixel/sprites/vfx/spirit_ball.png",
    cols: 5,
    rows: 5,
    cellW: 51,
    cellH: 50,
  },
} as const;

export const MAP_ASSET_URLS: Record<MapId, { bg: string; tile?: string }> = {
  namek_violet: { bg: "/dragon-pixel/maps/namek_violet.png" },
  lava_cave: {
    bg: "/dragon-pixel/maps/lava_cave.png",
    tile: "/dragon-pixel/maps/lava_tile.png",
  },
  dojo_celeste: { bg: "/dragon-pixel/maps/dojo_celeste.png" },
  bamboo_forest: {
    bg: "/dragon-pixel/maps/bamboo_forest.png",
    tile: "/dragon-pixel/maps/bamboo_tiles.png",
  },
  snow_peak: { bg: "/dragon-pixel/maps/snow_peak.png" },
  emerald_forest: { bg: "/dragon-pixel/maps/emerald_forest.png" },
};

export const HUB_BG_URL = "/dragon-pixel/maps/hub_bg.png";

export const RIVAL_PORTRAITS = {
  neff: {
    face: "/dragon-pixel/portraits/neff_face.png",
    icon: "/dragon-pixel/portraits/neff_icon.png",
  },
  dark_neff: {
    face: "/dragon-pixel/portraits/dark_neff_face.png",
    icon: "/dragon-pixel/portraits/dark_neff_icon.png",
  },
  black_crystal: {
    face: "/dragon-pixel/portraits/black_crystal_face.png",
    icon: "/dragon-pixel/portraits/black_crystal_icon.png",
  },
  bushido: {
    face: "/dragon-pixel/portraits/bushido_face.png",
    icon: "/dragon-pixel/portraits/bushido_icon.png",
  },
  inazuma: {
    face: "/dragon-pixel/portraits/inazuma_face.png",
    icon: "/dragon-pixel/portraits/inazuma_icon.png",
  },
  ray: {
    face: "/dragon-pixel/portraits/ray_face.png",
    icon: "/dragon-pixel/portraits/ray_icon.png",
  },
} as const;

export type SfxKey =
  | "ready"
  | "fight"
  | "ko"
  | "hit_light"
  | "hit_medium"
  | "hit_heavy"
  | "hit_sword"
  | "swoosh"
  | "block"
  | "block_strong"
  | "dash"
  | "fly"
  | "teleport"
  | "charge_start"
  | "charge_loop"
  | "kiblast"
  | "beam"
  | "explosion"
  | "explosion_mega"
  | "transform"
  | "buy"
  | "ui_select"
  | "level_up";

export const SFX_URLS: Record<SfxKey, string> = {
  ready: "/dragon-pixel/audio/sfx/ready.ogg",
  fight: "/dragon-pixel/audio/sfx/fight.ogg",
  ko: "/dragon-pixel/audio/sfx/ko.ogg",
  hit_light: "/dragon-pixel/audio/sfx/hit_light.wav",
  hit_medium: "/dragon-pixel/audio/sfx/hit_medium.wav",
  hit_heavy: "/dragon-pixel/audio/sfx/hit_heavy.wav",
  hit_sword: "/dragon-pixel/audio/sfx/hit_sword.wav",
  swoosh: "/dragon-pixel/audio/sfx/swoosh.wav",
  block: "/dragon-pixel/audio/sfx/block.wav",
  block_strong: "/dragon-pixel/audio/sfx/block_strong.wav",
  dash: "/dragon-pixel/audio/sfx/dash.wav",
  fly: "/dragon-pixel/audio/sfx/fly.ogg",
  teleport: "/dragon-pixel/audio/sfx/teleport.wav",
  charge_start: "/dragon-pixel/audio/sfx/charge_start.ogg",
  charge_loop: "/dragon-pixel/audio/sfx/charge_loop.ogg",
  kiblast: "/dragon-pixel/audio/sfx/kiblast.ogg",
  beam: "/dragon-pixel/audio/sfx/beam.ogg",
  explosion: "/dragon-pixel/audio/sfx/explosion.ogg",
  explosion_mega: "/dragon-pixel/audio/sfx/explosion_mega.ogg",
  transform: "/dragon-pixel/audio/sfx/transform.ogg",
  buy: "/dragon-pixel/audio/sfx/buy.wav",
  ui_select: "/dragon-pixel/audio/sfx/ui_select.wav",
  level_up: "/dragon-pixel/audio/sfx/level_up.ogg",
};

export type BgmKey = "hub" | "battle_1" | "battle_2" | "battle_3";

export const BGM_URLS: Record<BgmKey, string> = {
  hub: "/dragon-pixel/audio/bgm/hub.ogg",
  battle_1: "/dragon-pixel/audio/bgm/battle_1.ogg",
  battle_2: "/dragon-pixel/audio/bgm/battle_2.ogg",
  battle_3: "/dragon-pixel/audio/bgm/battle_3.ogg",
};

export function kiBlastRowCol(hex: string): { row: number; baseCol: 0 | 2 } {
  const lower = hex.toLowerCase();
  if (lower === "#38bdf8" || lower === "#22d3ee" || lower === "#3b82f6") {
    return { row: 0, baseCol: 0 };
  }
  if (lower === "#22c55e" || lower === "#14b8a6" || lower === "#84cc16") {
    return { row: 0, baseCol: 2 };
  }
  if (lower === "#a855f7" || lower === "#c084fc" || lower === "#6366f1") {
    return { row: 1, baseCol: 0 };
  }
  if (lower === "#ef4444" || lower === "#f43f5e") {
    return { row: 1, baseCol: 2 };
  }
  if (lower === "#ec4899") {
    return { row: 2, baseCol: 2 };
  }
  if (lower === "#0f172a" || lower === "#334155") {
    return { row: 3, baseCol: 0 };
  }
  if (lower === "#f97316") {
    return { row: 3, baseCol: 2 };
  }
  return { row: 2, baseCol: 0 };
}
