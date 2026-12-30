// SPDX-License-Identifier: Apache-2.0
import type { WeaponId } from "./types";

export type SpritePoseKey =
  | "stand"
  | "stand1"
  | "stand2"
  | "stand3"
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
  | "hurt_up"
  | "hurt_down"
  | "fallen";

export type SpriteLayerKey =
  | "body"
  | "body2"
  | "body3"
  | "face"
  | "pup"
  | "hair"
  | "hat"
  | "head"
  | "mask"
  | "top"
  | "overtop"
  | "overall"
  | "design"
  | "bottom"
  | "belt"
  | "arms"
  | "feet"
  | "back"
  | "wp";

export const SPRITE_POSES: readonly SpritePoseKey[] = [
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
] as const;

export const SPRITE_CELL_SIZE = 64;
export const WEAPON_CELL_SIZE = 88;
export const WEAPON_CELL_OFFSET = -12;

export function fighterLayerUrl(pose: SpritePoseKey, layer: SpriteLayerKey): string {
  return `/dragon-pixel/sprites/fighter/${pose}/${layer}.png`;
}

/**
 * All 28 visually verified, properly aligned non-mannequin face/eye frames from `face.png`.
 * Excludes frame 33 (blank mannequin outline) and forehead-shifted tall-head frames (16, 17, 19, 23, 31).
 */
export const FACE_STYLE_FRAMES: readonly { id: number; label: string; frame: number }[] = [
  { id: 0, label: "Déterminé", frame: 0 },
  { id: 1, label: "Fier", frame: 1 },
  { id: 2, label: "Féroce", frame: 18 },
  { id: 3, label: "Serein", frame: 5 },
  { id: 4, label: "Héroïque", frame: 28 },
  { id: 5, label: "Regard Sombre", frame: 30 },
  { id: 6, label: "Combat Saiyan", frame: 22 },
  { id: 7, label: "Expressif", frame: 24 },
  { id: 8, label: "Doux", frame: 20 },
  { id: 9, label: "Rond", frame: 25 },
  { id: 10, label: "Résolu", frame: 26 },
  { id: 11, label: "Sage", frame: 29 },
  { id: 12, label: "Lumineux", frame: 6 },
  { id: 13, label: "Démoniaque", frame: 10 },
  { id: 14, label: "Venom Blanc", frame: 11 },
  { id: 15, label: "Cyborg", frame: 12 },
  { id: 16, label: "Cyclope", frame: 13 },
  { id: 17, label: "Étoile Ki", frame: 14 },
  { id: 18, label: "Lunettes Soleil", frame: 15 },
  { id: 19, label: "Bandeau Blanc", frame: 2 },
  { id: 20, label: "Lunettes Rondes", frame: 3 },
  { id: 21, label: "Visière Spatiale", frame: 4 },
  { id: 22, label: "Yeux Cœurs", frame: 7 },
  { id: 23, label: "Masqué", frame: 8 },
  { id: 24, label: "Œil Géant", frame: 9 },
  { id: 25, label: "Masque Félin", frame: 21 },
  { id: 26, label: "Troisième Œil", frame: 27 },
  { id: 27, label: "Symbiote Noir", frame: 32 },
] as const;

/**
 * The 3 real character physiques using proportional full-fighter scaling on the 100%-aligned base skeleton
 * so EVERY garment, weapon, stance and attack animation stays pixel-perfect with zero limb detachment.
 */
export const BODY_STYLE_OPTIONS: readonly {
  id: 0 | 1 | 2;
  label: string;
  desc: string;
  layer: "body" | "body2" | "body3";
  scaleX: number;
  scaleY: number;
}[] = [
  {
    id: 0,
    label: "Athlétique",
    desc: "Carrure équilibrée de combattant Z",
    layer: "body",
    scaleX: 1.0,
    scaleY: 1.0,
  },
  {
    id: 1,
    label: "Colosse",
    desc: "Gabarit massif et musclé (épaules larges)",
    layer: "body",
    scaleX: 1.18,
    scaleY: 1.12,
  },
  {
    id: 2,
    label: "Élancé",
    desc: "Silhouette fine et agile",
    layer: "body",
    scaleX: 0.88,
    scaleY: 0.98,
  },
] as const;

/**
 * The 4 real WOTU standing stances (`stand`, `stand1`, `stand2`, `stand3`).
 */
export const STANCE_STYLE_OPTIONS: readonly {
  id: 0 | 1 | 2 | 3;
  label: string;
  pose: "stand" | "stand1" | "stand2" | "stand3";
  bodyFrame: number;
}[] = [
  { id: 0, label: "Neutre", pose: "stand", bodyFrame: 0 },
  { id: 1, label: "Garde Martiale", pose: "stand1", bodyFrame: 1 },
  { id: 2, label: "Bras Croisés", pose: "stand2", bodyFrame: 2 },
  { id: 3, label: "Lévitation", pose: "stand3", bodyFrame: 3 },
] as const;

/**
 * Exact pixel-verified valid frame max indices (`1..count`) for every character creation sheet.
 * Frame `0` (empty) and frame `stripLength - 1` (artist reference mannequin outline) are excluded!
 */
export const FIGHTER_LAYER_FRAME_COUNTS = {
  hair: 99,
  hat: 58,
  head: 29,
  mask: 87,
  top: 19,
  overtop: 47,
  overall: 44,
  design: 18,
  belt: 37,
  bottom: 31,
  boots: 24,
  gloves: 38,
  back: 33,
} as const;

/** Frames proven completely transparent inside a layer's `1..count` range. */
export const FIGHTER_LAYER_EXCLUDED_FRAMES: Partial<
  Record<keyof typeof FIGHTER_LAYER_FRAME_COUNTS, readonly number[]>
> = {
  head: [20],
};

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
  /** Luminance lift multiplier for darker grayscale aura sheets so any tint stays vibrant. */
  luminanceBoost?: number;
}

export const AURA_ASSET_URL: Record<string, AuraAssetDef> = {
  aura_ki: {
    url: "/dragon-pixel/sprites/vfx/aura_1.png",
    frames: 9,
    loopFrames: [2, 3, 4, 5],
    w: 128,
    h: 140,
    additive: true,
    luminanceBoost: 1.45,
  },
  aura_flame: {
    url: "/dragon-pixel/sprites/vfx/aura_2.png",
    frames: 9,
    loopFrames: [2, 3, 4, 5],
    w: 92,
    h: 103,
    additive: true,
    luminanceBoost: 1.15,
  },
  aura_pulse: {
    url: "/dragon-pixel/sprites/vfx/aura_3.png",
    frames: 9,
    loopFrames: [2, 3, 4],
    w: 64,
    h: 64,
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
  aura_berserker: {
    url: "/dragon-pixel/sprites/vfx/aura_5.png",
    frames: 9,
    loopFrames: [1, 2, 3, 4, 5, 6],
    w: 173,
    h: 173,
    additive: true,
    luminanceBoost: 2.35,
  },
  aura_god: {
    url: "/dragon-pixel/sprites/vfx/aura_7.png",
    frames: 9,
    loopFrames: [2, 3, 4],
    w: 180,
    h: 180,
    additive: true,
    luminanceBoost: 2.35,
  },
  aura_torikyo: {
    url: "/dragon-pixel/sprites/vfx/aura_divine.png",
    frames: 9,
    loopFrames: [2, 3, 4],
    w: 180,
    h: 180,
    additive: true,
    luminanceBoost: 2.4,
  },
};

export const VFX_ASSETS = {
  hitSpark: { url: "/dragon-pixel/sprites/vfx/hit_spark.png", frames: 6, w: 128, h: 128 },
  explosion: { url: "/dragon-pixel/sprites/vfx/explosion.png", frames: 18, w: 128, h: 124 },
  dash: { url: "/dragon-pixel/sprites/vfx/dash.png", frames: 1, w: 256, h: 96 },
  chargeDust: { url: "/dragon-pixel/sprites/vfx/charge_dust.png", frames: 11, w: 256, h: 200 },
  guardShield: { url: "/dragon-pixel/sprites/vfx/guard_shield.png", frames: 4, w: 64, h: 64 },
  kiRays: { url: "/dragon-pixel/sprites/vfx/ki_rays.png", frames: 6, w: 32, h: 32 },
  comboFirePunch1: {
    url: "/dragon-pixel/sprites/vfx/combofire_punch1.png",
    frames: 5,
    w: 96,
    h: 96,
  },
  comboFirePunch2: {
    url: "/dragon-pixel/sprites/vfx/combofire_punch2.png",
    frames: 5,
    w: 96,
    h: 96,
  },
  comboFirePunch3: {
    url: "/dragon-pixel/sprites/vfx/combofire_punch3.png",
    frames: 5,
    w: 96,
    h: 96,
  },
  comboFireKick1: {
    url: "/dragon-pixel/sprites/vfx/combofire_kick1.png",
    frames: 5,
    w: 96,
    h: 96,
  },
  comboGiantPunch: {
    url: "/dragon-pixel/sprites/vfx/combo_giantpunch.png",
    frames: 5,
    w: 120,
    h: 64,
  },
  comboKicks: {
    url: "/dragon-pixel/sprites/vfx/combokicks.png",
    frames: 4,
    w: 64,
    h: 64,
  },
  slashAqua: { url: "/dragon-pixel/sprites/vfx/slash_aqua.png", frames: 6, w: 110, h: 110 },
  slashPink: { url: "/dragon-pixel/sprites/vfx/slash_pink.png", frames: 6, w: 110, h: 110 },
  slashGold: { url: "/dragon-pixel/sprites/vfx/slash_gold.png", frames: 6, w: 96, h: 96 },
  kiWaveBlue: { url: "/dragon-pixel/sprites/vfx/ki_wave_blue.png", frames: 4, w: 96, h: 128 },
  kiWaveYellow: { url: "/dragon-pixel/sprites/vfx/ki_wave_yellow.png", frames: 4, w: 64, h: 96 },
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
  dustChargeStart: {
    url: "/dragon-pixel/sprites/vfx/dust_charge_start.png",
    frames: 11,
    w: 256,
    h: 200,
  },
  dustChargeFront: {
    url: "/dragon-pixel/sprites/vfx/dust_charge_front.png",
    frames: 10,
    w: 128,
    h: 128,
  },
  dustSmoke: {
    url: "/dragon-pixel/sprites/vfx/dust_smoke.png",
    frames: 10,
    w: 128,
    h: 64,
  },
  blockRing: {
    url: "/dragon-pixel/sprites/vfx/block_ring.png",
    frames: 4,
    w: 64,
    h: 64,
  },
  vanishSmoke: {
    url: "/dragon-pixel/sprites/vfx/vanish_smoke.png",
    frames: 11,
    w: 64,
    h: 64,
  },
  electricSparks: {
    url: "/dragon-pixel/sprites/vfx/electric_sparks.png",
    frames: 16,
    w: 64,
    h: 64,
  },
  megaExplosion: {
    url: "/dragon-pixel/sprites/vfx/mega_explosion.png",
    frames: 18,
    w: 128,
    h: 124,
  },
  dragonFist: {
    url: "/dragon-pixel/sprites/vfx/dragon_fist.png",
    frames: 4,
    w: 64,
    h: 64,
  },
  kiBarrier: {
    url: "/dragon-pixel/sprites/vfx/ki_barrier.png",
    frames: 4,
    w: 96,
    h: 96,
  },
  wolfClaws: {
    url: "/dragon-pixel/sprites/vfx/wolf_claws.png",
    frames: 5,
    w: 96,
    h: 96,
  },
} as const;

export interface WaveMobSpriteSpec {
  stand: { url: string; frames: number; w: number; h: number };
  move: { url: string; frames: number; w: number; h: number };
  atk: { url: string; frames: number; w: number; h: number };
  hurt: { url: string; frames: number; w: number; h: number };
  dead: { url: string; frames: number; w: number; h: number };
  faceUrl: string;
}

export const WAVE_MOB_SPRITES: Record<
  | "zombie"
  | "zjumper"
  | "ztank"
  | "zombietoxic"
  | "zberserk"
  | "zvoltz"
  | "minion"
  | "reaper"
  | "kashiw"
  | "zakius",
  WaveMobSpriteSpec
> = {
  zombie: {
    stand: { url: "/dragon-pixel/mobs/zombie_stand.png", frames: 5, w: 64, h: 64 },
    move: { url: "/dragon-pixel/mobs/zombie_move.png", frames: 4, w: 64, h: 64 },
    atk: { url: "/dragon-pixel/mobs/zombie_atk.png", frames: 5, w: 64, h: 64 },
    hurt: { url: "/dragon-pixel/mobs/zombie_hurt.png", frames: 1, w: 64, h: 64 },
    dead: { url: "/dragon-pixel/mobs/zombie_dead.png", frames: 1, w: 64, h: 64 },
    faceUrl: "/dragon-pixel/mobs/zombie_face.png",
  },
  zjumper: {
    stand: { url: "/dragon-pixel/mobs/zjumper_stand.png", frames: 4, w: 64, h: 64 },
    move: { url: "/dragon-pixel/mobs/zjumper_move.png", frames: 6, w: 64, h: 64 },
    atk: { url: "/dragon-pixel/mobs/zjumper_atk.png", frames: 5, w: 64, h: 64 },
    hurt: { url: "/dragon-pixel/mobs/zjumper_hurt.png", frames: 1, w: 64, h: 64 },
    dead: { url: "/dragon-pixel/mobs/zjumper_dead.png", frames: 1, w: 64, h: 64 },
    faceUrl: "/dragon-pixel/mobs/zjumper_face.png",
  },
  ztank: {
    stand: { url: "/dragon-pixel/mobs/ztank_stand.png", frames: 6, w: 64, h: 64 },
    move: { url: "/dragon-pixel/mobs/ztank_move.png", frames: 4, w: 64, h: 64 },
    atk: { url: "/dragon-pixel/mobs/ztank_atk.png", frames: 8, w: 64, h: 64 },
    hurt: { url: "/dragon-pixel/mobs/ztank_hurt.png", frames: 1, w: 64, h: 64 },
    dead: { url: "/dragon-pixel/mobs/ztank_dead.png", frames: 1, w: 64, h: 64 },
    faceUrl: "/dragon-pixel/mobs/ztank_face.png",
  },
  zombietoxic: {
    stand: { url: "/dragon-pixel/mobs/zombietoxic_stand.png", frames: 7, w: 64, h: 64 },
    move: { url: "/dragon-pixel/mobs/zombietoxic_move.png", frames: 5, w: 64, h: 64 },
    atk: { url: "/dragon-pixel/mobs/zombietoxic_atk.png", frames: 5, w: 64, h: 64 },
    hurt: { url: "/dragon-pixel/mobs/zombietoxic_hurt.png", frames: 1, w: 64, h: 64 },
    dead: { url: "/dragon-pixel/mobs/zombietoxic_dead.png", frames: 1, w: 64, h: 64 },
    faceUrl: "/dragon-pixel/mobs/zombietoxic_face.png",
  },
  zberserk: {
    stand: { url: "/dragon-pixel/mobs/zberserk_stand.png", frames: 1, w: 64, h: 64 },
    move: { url: "/dragon-pixel/mobs/zberserk_move.png", frames: 4, w: 64, h: 64 },
    atk: { url: "/dragon-pixel/mobs/zberserk_atk.png", frames: 6, w: 64, h: 64 },
    hurt: { url: "/dragon-pixel/mobs/zberserk_hurt.png", frames: 1, w: 64, h: 64 },
    dead: { url: "/dragon-pixel/mobs/zberserk_dead.png", frames: 1, w: 64, h: 64 },
    faceUrl: "/dragon-pixel/mobs/zberserk_face.png",
  },
  zvoltz: {
    stand: { url: "/dragon-pixel/mobs/zvoltz_stand.png", frames: 4, w: 64, h: 64 },
    move: { url: "/dragon-pixel/mobs/zvoltz_move.png", frames: 3, w: 64, h: 64 },
    atk: { url: "/dragon-pixel/mobs/zvoltz_atk.png", frames: 3, w: 64, h: 64 },
    hurt: { url: "/dragon-pixel/mobs/zvoltz_hurt.png", frames: 1, w: 64, h: 64 },
    dead: { url: "/dragon-pixel/mobs/zvoltz_dead.png", frames: 1, w: 64, h: 64 },
    faceUrl: "/dragon-pixel/mobs/zvoltz_face.png",
  },
  minion: {
    stand: { url: "/dragon-pixel/mobs/minion_stand.png", frames: 4, w: 80, h: 64 },
    move: { url: "/dragon-pixel/mobs/minion_move.png", frames: 4, w: 80, h: 64 },
    atk: { url: "/dragon-pixel/mobs/minion_atk.png", frames: 7, w: 80, h: 64 },
    hurt: { url: "/dragon-pixel/mobs/minion_hurt.png", frames: 1, w: 64, h: 64 },
    dead: { url: "/dragon-pixel/mobs/minion_dead.png", frames: 1, w: 64, h: 64 },
    faceUrl: "/dragon-pixel/mobs/minion_face.png",
  },
  reaper: {
    stand: { url: "/dragon-pixel/mobs/reaper_stand.png", frames: 4, w: 96, h: 96 },
    move: { url: "/dragon-pixel/mobs/reaper_move.png", frames: 4, w: 96, h: 96 },
    atk: { url: "/dragon-pixel/mobs/reaper_atk.png", frames: 8, w: 160, h: 120 },
    hurt: { url: "/dragon-pixel/mobs/reaper_hurt.png", frames: 2, w: 96, h: 96 },
    dead: { url: "/dragon-pixel/mobs/reaper_dead.png", frames: 1, w: 96, h: 96 },
    faceUrl: "/dragon-pixel/mobs/reaper_face.png",
  },
  kashiw: {
    stand: { url: "/dragon-pixel/mobs/kashiw_stand.png", frames: 4, w: 64, h: 64 },
    move: { url: "/dragon-pixel/mobs/kashiw_move.png", frames: 4, w: 64, h: 64 },
    atk: { url: "/dragon-pixel/mobs/kashiw_atk.png", frames: 5, w: 80, h: 64 },
    hurt: { url: "/dragon-pixel/mobs/kashiw_hurt.png", frames: 1, w: 64, h: 64 },
    dead: { url: "/dragon-pixel/mobs/kashiw_dead.png", frames: 1, w: 64, h: 64 },
    faceUrl: "/dragon-pixel/mobs/kashiw_face.png",
  },
  zakius: {
    stand: { url: "/dragon-pixel/mobs/zakius_stand.png", frames: 1, w: 64, h: 64 },
    move: { url: "/dragon-pixel/mobs/zakius_move.png", frames: 4, w: 64, h: 64 },
    atk: { url: "/dragon-pixel/mobs/zakius_atk.png", frames: 7, w: 128, h: 96 },
    hurt: { url: "/dragon-pixel/mobs/zakius_hurt.png", frames: 1, w: 64, h: 64 },
    dead: { url: "/dragon-pixel/mobs/zakius_dead.png", frames: 1, w: 64, h: 64 },
    faceUrl: "/dragon-pixel/mobs/zakius_face.png",
  },
};

export const MAP_ASSET_URLS: Record<string, { bg: string; tile?: string }> = {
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
  snow_peak: {
    bg: "/dragon-pixel/maps/snow_peak.png",
    tile: "/dragon-pixel/maps/tile_snow.png",
  },
  emerald_forest: { bg: "/dragon-pixel/maps/emerald_forest.png" },
  space_arena: {
    bg: "/dragon-pixel/maps/space_arena.png",
    tile: "/dragon-pixel/maps/tile_space.png",
  },
  ruins_city: {
    bg: "/dragon-pixel/maps/ruins_city.png",
    tile: "/dragon-pixel/maps/tile_city.png",
  },
  desert_dunes: { bg: "/dragon-pixel/maps/desert_dunes.png" },
  martial_temple: {
    bg: "/dragon-pixel/maps/martial_temple.png",
    tile: "/dragon-pixel/maps/tile_training.png",
  },
  afterlife_realm: {
    bg: "/dragon-pixel/maps/afterlife_realm.png",
    tile: "/dragon-pixel/maps/tile_underworld.png",
  },
  imperial_palace: {
    bg: "/dragon-pixel/maps/imperial_palace.png",
    tile: "/dragon-pixel/maps/tile_china.png",
  },
  antarctica_glacier: {
    bg: "/dragon-pixel/maps/antarctica_glacier.png",
    tile: "/dragon-pixel/maps/tile_antarctica.png",
  },
  burning_lakecity: {
    bg: "/dragon-pixel/maps/burning_lakecity.png",
    tile: "/dragon-pixel/maps/tile_lakecity_fire.png",
  },
};

/** All selectable real map backgrounds & tile textures for the Admin Map Editor. */
export const MAP_BACKGROUND_GALLERY: readonly { label: string; url: string }[] = [
  { label: "Namek Violet", url: "/dragon-pixel/maps/namek_violet.png" },
  { label: "Caverne de Lave", url: "/dragon-pixel/maps/lava_cave.png" },
  { label: "Forêt Crépuscule", url: "/dragon-pixel/maps/dojo_celeste.png" },
  { label: "Forêt de Bambou", url: "/dragon-pixel/maps/bamboo_forest.png" },
  { label: "Pic Glacé", url: "/dragon-pixel/maps/snow_peak.png" },
  { label: "Vallée Émeraude", url: "/dragon-pixel/maps/emerald_forest.png" },
  { label: "Espace Cosmique", url: "/dragon-pixel/maps/space_arena.png" },
  { label: "Cité en Ruines", url: "/dragon-pixel/maps/ruins_city.png" },
  { label: "Désert Aride", url: "/dragon-pixel/maps/desert_dunes.png" },
  { label: "Temple Martial", url: "/dragon-pixel/maps/martial_temple.png" },
  { label: "Salle d'Entraînement", url: "/dragon-pixel/maps/training_room.png" },
  { label: "Ville du Lac", url: "/dragon-pixel/maps/lake_city.png" },
  { label: "Île Tropicale", url: "/dragon-pixel/maps/beach_island.png" },
  { label: "Planète Umak", url: "/dragon-pixel/maps/planet_umak.png" },
  { label: "Super Monde", url: "/dragon-pixel/maps/super_world.png" },
  { label: "Royaume de l'Au-Delà", url: "/dragon-pixel/maps/afterlife_realm.png" },
  { label: "Palais Impérial", url: "/dragon-pixel/maps/imperial_palace.png" },
  { label: "Glacier Antarctique", url: "/dragon-pixel/maps/antarctica_glacier.png" },
  { label: "Cité du Lac en Flammes", url: "/dragon-pixel/maps/burning_lakecity.png" },
] as const;

export const MAP_TILE_GALLERY: readonly { label: string; url: string }[] = [
  { label: "Aucune (Bloc dégradé)", url: "" },
  { label: "Roche Volcanique", url: "/dragon-pixel/maps/lava_tile.png" },
  { label: "Pierre & Bambou", url: "/dragon-pixel/maps/bamboo_tiles.png" },
  { label: "Glace Polaire", url: "/dragon-pixel/maps/tile_snow.png" },
  { label: "Métal Spatial", url: "/dragon-pixel/maps/tile_space.png" },
  { label: "Béton Ruines", url: "/dragon-pixel/maps/tile_city.png" },
  { label: "Dalles Dojo", url: "/dragon-pixel/maps/tile_training.png" },
  { label: "Pierre des Enfers", url: "/dragon-pixel/maps/tile_underworld.png" },
  { label: "Dalles Impériales", url: "/dragon-pixel/maps/tile_china.png" },
  { label: "Banquise Bleue", url: "/dragon-pixel/maps/tile_antarctica.png" },
  { label: "Quai Incendié", url: "/dragon-pixel/maps/tile_lakecity_fire.png" },
] as const;

export const HUB_BG_URL = "/dragon-pixel/ui/tenkaichi_hub_bg.png";

/** Real UI & HUD textures imported directly from the Dragon Pixel asset packs */
export const UI_ASSETS = {
  screenBg: "/dragon-pixel/ui/screen_bg.png",
  tenkaichiHubBg: "/dragon-pixel/ui/tenkaichi_hub_bg.png",
  menuDiamondTile: "/dragon-pixel/ui/menu_diamond_tile.png",
  panelBlue: "/dragon-pixel/ui/panel_blue.png",
  panelDark: "/dragon-pixel/ui/panel_dark.png",
  windowOrnate: "/dragon-pixel/ui/window_ornate.png",
  btnGreen: "/dragon-pixel/ui/btn_green.png",
  btnBlue: "/dragon-pixel/ui/btn_blue.png",
  btnNavyGold: "/dragon-pixel/ui/btn_navy_gold.png",
  btnRed: "/dragon-pixel/ui/btn_red.png",
  btnGold: "/dragon-pixel/ui/btn_gold.png",
  slotBlue: "/dragon-pixel/ui/slot_blue.png",
  slotGold: "/dragon-pixel/ui/slot_gold.png",
  slotPremium: "/dragon-pixel/ui/slot_premium.png",
  prizeCardGold: "/dragon-pixel/ui/prize_card_gold.png",
  tabActive: "/dragon-pixel/ui/tab_active.png",
  pillGold: "/dragon-pixel/ui/pill_gold.png",
  barBack: "/dragon-pixel/ui/bar_back.png",
  barGreen: "/dragon-pixel/ui/bar_green.png",
  barGold: "/dragon-pixel/ui/bar_gold.png",
  barCyan: "/dragon-pixel/ui/bar_cyan.png",
  iconZeni: "/dragon-pixel/ui/icon_zeni.png",
  iconCrystal: "/dragon-pixel/ui/icon_crystal.png",
  iconSilverCoin: "/dragon-pixel/ui/icon_silver_coin.png",
  iconCrown: "/dragon-pixel/ui/icon_crown.png",
  iconTrophy: "/dragon-pixel/ui/icon_trophy.png",
  badgeOffensive: "/dragon-pixel/ui/badge_offensive.png",
  badgeShield: "/dragon-pixel/ui/badge_shield.png",
  badgeUnique: "/dragon-pixel/ui/badge_unique.png",
  bannerPassWarriors: "/dragon-pixel/ui/banner_pass_warriors.png",
  iconCrateStrip2: "/dragon-pixel/ui/icon_crate_strip2.png",
  hudComboSplat: "/dragon-pixel/ui/hud_combo_splat.png",
  waveUpgradesStrip8: "/dragon-pixel/ui/wave_upgrades_strip8.png",
  waveSkipStrip8: "/dragon-pixel/ui/wave_skip_strip8.png",
  waveCrateStrip2: "/dragon-pixel/ui/wave_crate_strip2.png",
  medalsStrip17: "/dragon-pixel/ui/medals_strip17.png",
} as const;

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
  | "level_up"
  | "wave_clear";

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
  wave_clear: "/dragon-pixel/audio/sfx_wave_clear.ogg",
};

export type BgmKey = "hub" | "battle_1" | "battle_2" | "battle_3" | "waves" | "space" | "china";

export const BGM_URLS: Record<BgmKey, string> = {
  hub: "/dragon-pixel/audio/bgm/hub.ogg",
  battle_1: "/dragon-pixel/audio/bgm/battle_1.ogg",
  battle_2: "/dragon-pixel/audio/bgm/battle_2.ogg",
  battle_3: "/dragon-pixel/audio/bgm/battle_3.ogg",
  waves: "/dragon-pixel/audio/bgm_waves.ogg",
  space: "/dragon-pixel/audio/bgm_space.ogg",
  china: "/dragon-pixel/audio/bgm_china.ogg",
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
