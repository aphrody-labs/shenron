// SPDX-License-Identifier: Apache-2.0

export type RarityTier = "base" | "commun" | "rare" | "ultra_rare" | "legendaire" | "tori_kyo";

export type CosmeticSlot =
  | "hair"
  | "mask"
  | "top"
  | "bottom"
  | "boots"
  | "gloves"
  | "aura"
  | "ki_color";

export type WeaponId = "none" | "epee" | "katana" | "pistolet" | "faux" | "lance" | "gants";

export type UnlockableWeaponId = Exclude<WeaponId, "none">;

export type MapId = "namek_violet" | "lava_cave" | "dojo_celeste";

export type GameMode = "pvp" | "battle_royale" | "training";

export type SkillSlotId = "vitesse" | "force" | "ki" | "hp" | "armes" | "tori_kyo";

export interface CosmeticItem {
  id: string;
  slot: CosmeticSlot;
  name: string;
  rarity: RarityTier;
  price: number;
  previewColor: string;
  secondaryColor?: string;
  styleKey: string;
}

export interface WeaponDefinition {
  id: UnlockableWeaponId;
  name: string;
  shortName: string;
  description: string;
  comboName: string;
  range: number;
  damageBonus: number;
  speedBonus: number;
  primaryColor: string;
  accentColor: string;
  hasProjectile?: boolean;
  projectileLabel?: string;
}

export interface AppearanceConfig {
  fighterName: string;
  skinColor: string;
  irisColor: string;
  hairStyle: string;
  hairColor: string;
  maskStyle: string;
  maskColor: string;
  topStyle: string;
  topColor: string;
  bottomStyle: string;
  bottomColor: string;
  bootsStyle: string;
  bootsColor: string;
  glovesStyle: string;
  glovesColor: string;
  auraStyle: string;
  auraColor: string;
  kiBlastColor: string;
}

export interface TransformationConfig {
  name: string;
  hairStyle: string;
  hairColor: string;
  irisColor: string;
  auraStyle: string;
  auraColor: string;
  powerMultiplier: number; // 1.25 - 1.80
  speedMultiplier: number; // 1.10 - 1.40
  kiDrainPerSecond: number;
}

export interface ComputedStats {
  hp: number;
  force: number;
  speed: number;
  ki: number;
  competence: number;
  toriKyo: number;
  canMaxSprint: boolean;
  walkSpeedPx: number;
  runSpeedPx: number;
  sprintSpeedPx: number;
}

export interface RyokiProfile {
  userId: string;
  discordId: string | null;
  username: string;
  avatar: string | null;
  ryoki: number;
  level: number;
  xp: number;
  xpForNextLevel: number;
  skillPoints: number;
  skillTreeUnlocked: boolean;
  statHpUpgrades: number;
  statForceUpgrades: number;
  statSpeedUpgrades: number;
  statKiUpgrades: number;
  statCompetenceLevel: number;
  toriKyoLevel: number;
  weaponMastery: Record<UnlockableWeaponId, number>;
  equippedWeapon: WeaponId;
  ownedCosmetics: string[];
  appearance: AppearanceConfig;
  transformation: TransformationConfig;
  pvpWins: number;
  pvpLosses: number;
  brKills: number;
  brBestStreak: number;
  lastDailyRewardDate: string | null;
  totalSkillPointsBought: number;
  dailyRewardJustClaimed?: boolean;
  nextSkillPointCost: number;
  stats: ComputedStats;
}

export interface PlatformRect {
  x: number;
  y: number;
  w: number;
  h: number;
  isOneWay?: boolean;
  hasCrystals?: "blue" | "red" | "purple";
}

export interface ArenaMapDef {
  id: MapId;
  name: string;
  subtitle: string;
  rewardLabel: string;
  maxPlayers: number;
  width: number;
  height: number;
  hazardY?: number;
  hazardType?: "lava" | "void";
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  platformMain: string;
  platformEdge: string;
  accentColor: string;
  platforms: PlatformRect[];
}

export interface LeaderboardRow {
  rank: number;
  username: string;
  avatar: string | null;
  level: number;
  ryoki: number;
  pvpWins: number;
  brKills: number;
  brBestStreak: number;
}

export type FighterAnimState =
  | "idle"
  | "walk"
  | "run"
  | "sprint"
  | "jump"
  | "fly"
  | "light"
  | "medium"
  | "heavy"
  | "special"
  | "ultimate"
  | "charge"
  | "guard"
  | "hit"
  | "ko";

export interface HudFighterSnapshot {
  name: string;
  hp: number;
  maxHp: number;
  ki: number;
  maxKi: number;
  transformed: boolean;
  transformationName: string;
  speedTier: 1 | 2 | 3;
  flying: boolean;
  comboCount: number;
  comboDamage: number;
  weapon: WeaponId;
  appearance: AppearanceConfig;
  transformation: TransformationConfig;
}

export interface CombatHudSnapshot {
  phase: "ready" | "fighting" | "victory" | "defeat";
  mode: GameMode;
  timerSec: number;
  player: HudFighterSnapshot;
  opponent: HudFighterSnapshot;
  aliveBots: number;
  brStreak: number;
  brTotalEarned: number;
  lastFeed: string[];
  koBanner: string | null;
  ryokiBalance: number;
  canSprintMax: boolean;
  muted: boolean;
}
