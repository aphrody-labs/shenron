// SPDX-License-Identifier: Apache-2.0

export type RarityTier = "base" | "commun" | "rare" | "ultra_rare" | "legendaire" | "tori_kyo";

export type CosmeticSlot =
  | "hair"
  | "hat"
  | "head"
  | "mask"
  | "top"
  | "overtop"
  | "overall"
  | "design"
  | "belt"
  | "bottom"
  | "boots"
  | "gloves"
  | "back"
  | "aura"
  | "ki_color";

export type WeaponId = "none" | "epee" | "katana" | "pistolet" | "faux" | "lance" | "gants";

export type UnlockableWeaponId = Exclude<WeaponId, "none">;

export type MapId =
  | "namek_violet"
  | "lava_cave"
  | "dojo_celeste"
  | "bamboo_forest"
  | "snow_peak"
  | "emerald_forest"
  | "space_arena"
  | "ruins_city"
  | "desert_dunes"
  | "martial_temple"
  | "afterlife_realm"
  | "imperial_palace"
  | "antarctica_glacier"
  | "burning_lakecity"
  | (string & {});

export type GameMode =
  | "pvp"
  | "battle_royale"
  | "wave_survival"
  | "boss_raid"
  | "tournament"
  | "local_2p"
  | "training"
  | "survival_tower"
  | "story_campaign"
  | "time_attack"
  | "chaos_weekly"
  | "gravity_training"
  | "team_tag"
  | "coop_raid"
  | "balanced_pvp"
  | "tutorial";

export type ElementalStatus = "burn" | "slow" | "shock";

export type VoiceTone = "normal" | "deep" | "high" | "robotic";

export type DashTrailStyle = "none" | "sparks" | "lightning" | "petals" | "flames" | "shadow";

export type EmoteId = "salute" | "flex" | "charge_roar" | "arms_crossed" | "peace" | "meditate";

export type BannerStyle = "classic" | "saiyan_gold" | "crimson_void" | "emerald_dragon" | "cyber_neon" | "divine_halo";

export type ColorblindMode = "none" | "protanopia" | "deuteranopia" | "tritanopia" | "high_contrast";

export type WeatherType = "clear" | "sandstorm" | "lightning" | "snow" | "eclipse";

export type AiPersonality = "aggressive" | "zoner" | "counter" | "opportunist" | "guardian";

export type ChaosMutatorId =
  | "speed_15x"
  | "one_hit_ko"
  | "ki_rain"
  | "low_gravity"
  | "random_boss";

export type RankedTierId = "bronze" | "argent" | "or" | "platine" | "diamant" | "divin";

export type TrainingAiMode = "dummy" | "guard" | "fight" | "counter";

export type AssistId = "neff" | "bushido" | "inazuma" | "dark_neff" | "black_crystal" | "ray";

export type SkillSlotId = "vitesse" | "force" | "ki" | "hp" | "armes" | "tori_kyo";

export type PassiveSkillId = "combo_mastery" | "ki_regen" | "perfect_parry";

export type SpecialTechId =
  | "ki_volley"
  | "shuriken_seal"
  | "rift_wave"
  | "spirit_orb"
  | "fire_rush"
  | "ki_barrier"
  | "wolf_claws";

export type UltimateTechId = "hyper_beam" | "super_nova" | "thunder_storm" | "dragon_fist";

export type WaveMobId =
  | "zombie"
  | "zjumper"
  | "ztank"
  | "zombietoxic"
  | "zberserk"
  | "zvoltz"
  | "minion"
  | "reaper"
  | "kashiw"
  | "zakius";

export type WaveUpgradeRarity = "commun" | "rare" | "epique" | "divin";

export interface WaveUpgradeChoice {
  id: string;
  name: string;
  desc: string;
  rarity: WaveUpgradeRarity;
  iconFrame: number;
  accentColor: string;
  currentStacks: number;
  maxStacks: number;
}

export interface ActiveWaveUpgrade {
  id: string;
  name: string;
  iconFrame: number;
  accentColor: string;
  stacks: number;
}

export interface WaveHudState {
  wave: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  isBossWave: boolean;
  bossName?: string;
  bossHp?: number;
  bossMaxHp?: number;
  bossPortraitUrl?: string;
  score: number;
  zeniEarned: number;
  rerollsLeft: number;
  pendingChoices: WaveUpgradeChoice[] | null;
  activeUpgrades: ActiveWaveUpgrade[];
  activeSynergies?: Array<{ id: string; name: string; desc: string; accentColor: string }>;
  medalFrame?: number;
  medalLabel?: string;
  runStats?: {
    meleePct: number;
    kiPct: number;
    speedPct: number;
    lifestealPct: number;
  };
}

export interface MovesetLoadout {
  special1: SpecialTechId;
  special2: SpecialTechId;
  ultimate: UltimateTechId;
  assistId: AssistId;
}

export interface AssistDefinition {
  id: AssistId;
  name: string;
  attackName: string;
  desc: string;
  portraitKey: AssistId;
  tech: SpecialTechId;
  hairStyle: string;
  hairColor: string;
  topStyle: string;
  topColor: string;
  backStyle: string;
  backColor: string;
  auraColor: string;
  weapon: WeaponId;
}

export interface TournamentRoundDef {
  round: 1 | 2 | 3 | 4;
  stageLabel: string;
  opponentId: AssistId;
  name: string;
  title: string;
  mapId: MapId;
  hpMultiplier: number;
  forceMultiplier: number;
  rewardZeni: number;
  rewardPassXp: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  rewardTitle: string;
  rewardZeni: number;
  target: number;
  metric:
    | "pvp_wins"
    | "br_kills"
    | "br_streak"
    | "boss_wins"
    | "tournament_wins"
    | "best_combo"
    | "total_parries"
    | "owned_cosmetics"
    | "evolution_rank"
    | "level";
}

export interface AchievementState extends AchievementDef {
  progress: number;
  unlocked: boolean;
  claimed: boolean;
}

export interface CosmeticItem {
  id: string;
  slot: CosmeticSlot;
  name: string;
  rarity: RarityTier;
  price: number;
  previewColor: string;
  secondaryColor?: string;
  styleKey: string;
  passExclusive?: boolean;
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
  bodyStyle: 0 | 1 | 2;
  stanceStyle: 0 | 1 | 2 | 3;
  faceStyle: number;
  skinColor: string;
  irisColor: string;
  hairStyle: string;
  hairColor: string;
  hatStyle: string;
  hatColor: string;
  headStyle: string;
  headColor: string;
  maskStyle: string;
  maskColor: string;
  topStyle: string;
  topColor: string;
  overtopStyle: string;
  overtopColor: string;
  overallStyle: string;
  overallColor: string;
  designStyle: string;
  designColor: string;
  beltStyle: string;
  beltColor: string;
  bottomStyle: string;
  bottomColor: string;
  bootsStyle: string;
  bootsColor: string;
  glovesStyle: string;
  glovesColor: string;
  backStyle: string;
  backColor: string;
  auraStyle: string;
  auraColor: string;
  kiBlastColor: string;
  topSecondaryColor?: string;
  bottomSecondaryColor?: string;
  bootsSecondaryColor?: string;
  dashTrail?: DashTrailStyle;
  battleDamageEnabled?: boolean;
  victoryEmote?: EmoteId;
  tauntEmote?: EmoteId;
  voiceTone?: VoiceTone;
  bannerStyle?: BannerStyle;
}

export interface TransformationConfig {
  name: string;
  hairStyle: string;
  hairColor: string;
  irisColor: string;
  auraStyle: string;
  auraColor: string;
  powerMultiplier: number; // 1.15 - 1.80
  speedMultiplier: number; // 1.05 - 1.40
  kiDrainPerSecond: number;
}

export interface ComputedStats {
  hp: number;
  force: number;
  speed: number;
  ki: number;
  competence: number;
  toriKyo: number;
  evolutionRank: number;
  evolutionTitle: string;
  critChance: number;
  kiRegenPerSec: number;
  parryBonusKi: number;
  comboDamageBonusPct: number;
  canMaxSprint: boolean;
  walkSpeedPx: number;
  runSpeedPx: number;
  sprintSpeedPx: number;
}

export interface DailyShopOffer {
  offerId: string;
  kind: "cosmetic" | "skill_point_pack" | "pass_xp_pack";
  itemId?: string;
  title: string;
  subtitle: string;
  rarity: RarityTier;
  originalPrice: number;
  price: number;
  discountPct: number;
  purchased: boolean;
  previewSlot?: CosmeticSlot;
  previewStyleKey?: string;
  previewColor: string;
  secondaryColor?: string;
}

export type DailyQuestKind =
  | "pvp_wins"
  | "br_kills"
  | "boss_wins"
  | "perfect_parries"
  | "max_combo";

export interface DailyQuestState {
  questId: string;
  kind: DailyQuestKind;
  title: string;
  target: number;
  progress: number;
  rewardZeni: number;
  rewardPassXp: number;
  claimed: boolean;
}

export interface BossRaidDef {
  id: string;
  name: string;
  title: string;
  difficulty: "Normal" | "Difficile" | "Extreme" | "Divin" | "Mythique";
  portraitKey: "neff" | "bushido" | "inazuma" | "dark_neff" | "black_crystal";
  mapId: MapId;
  hpMultiplier: number;
  forceMultiplier: number;
  rewardZeni: number;
  rewardPassXp: number;
  hairStyle: string;
  hairColor: string;
  topStyle: string;
  topColor: string;
  backStyle: string;
  backColor: string;
  auraColor: string;
  weapon: WeaponId;
}

export interface PassRewardDef {
  kind: "zeni" | "skill_points" | "cosmetic";
  amount?: number;
  itemId?: string;
  label: string;
  portraitKey?: string;
}

export interface BattlePassTierDef {
  tier: number;
  xpRequired: number;
  freeReward: PassRewardDef;
  premiumReward: PassRewardDef;
}

export interface BattlePassState {
  seasonId: string;
  seasonName: string;
  xp: number;
  tier: number;
  maxTier: number;
  xpPerTier: number;
  premiumUnlocked: boolean;
  premiumPrice: number;
  claimedFree: number[];
  claimedPremium: number[];
  claimableCount: number;
}

export interface RyokiProfile {
  userId: string;
  discordId: string | null;
  username: string;
  avatar: string | null;
  isAdmin: boolean;
  /** Cosmetic item IDs currently configured as free base items by Admin Studio. */
  baseCosmeticIds: string[];
  /** Live arena maps (built-in + Admin Studio custom/modified maps). */
  customMaps?: ArenaMapDef[];
  /** Live custom AI fighters & bosses configured in Admin Studio. */
  customAis?: CustomAiFighterDef[];
  /** Real Zeni balance synced with the leveling system (`bot.users.zeni` when Discord-linked). */
  zeni: number;
  /** Backwards-compatible alias of `zeni`. */
  ryoki: number;
  zeniLinkedToBot: boolean;
  clanTag: string;
  loadout: MovesetLoadout;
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
  evolutionRank: number;
  nextEvolutionCost: number;
  nextEvolutionMinLevel: number;
  passiveComboLevel: number;
  passiveKiRegenLevel: number;
  passiveParryLevel: number;
  weaponMastery: Record<UnlockableWeaponId, number>;
  equippedWeapon: WeaponId;
  ownedCosmetics: string[];
  appearance: AppearanceConfig;
  transformation: TransformationConfig;
  pvpWins: number;
  pvpLosses: number;
  brKills: number;
  brBestStreak: number;
  bossWins: number;
  tournamentWins: number;
  bestCombo: number;
  totalParries: number;
  equippedTitle: string;
  achievements: AchievementState[];
  claimableAchievements: number;
  lastDailyRewardDate: string | null;
  totalSkillPointsBought: number;
  dailyRewardJustClaimed?: boolean;
  nextSkillPointCost: number;
  dailyShopDate: string;
  dailyShopOffers: DailyShopOffer[];
  dailyQuests: DailyQuestState[];
  battlePass: BattlePassState;
  stats: ComputedStats;
  /** V10 extended progression, crafting, ranked, social, presets & preferences. */
  v10?: PlayerV10State;
  /** Live operational config controlled from Admin Studio (flash sales, balance, announcement). */
  liveConfig?: AdminLiveConfig;
}

export interface PlayerPreferences {
  musicVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  favoriteHubBgm: "hub" | "battle_1" | "battle_2" | "battle_3";
  colorblindMode: ColorblindMode;
  hitstopEnabled: boolean;
  screenShakeEnabled: boolean;
  impactFlashEnabled: boolean;
  hapticsEnabled: boolean;
  touchControlsMode: "auto" | "on" | "off";
  showDojoHitboxes: boolean;
  showDojoFrameData: boolean;
}

export interface OutfitPreset {
  slot: number;
  label: string;
  appearance: AppearanceConfig;
  transformation: TransformationConfig;
  loadout: MovesetLoadout;
}

export interface GhostAiProfile {
  jumpRate: number;
  kiRate: number;
  guardRate: number;
  aggression: number;
  samples: number;
}

export interface RivalryRecord {
  opponentName: string;
  wins: number;
  losses: number;
  lastPlayedAt: string;
}

export interface PlayerV10State {
  outfitPresets: Array<OutfitPreset | null>;
  multiTransformStages: TransformationConfig[];
  favoriteCosmetics: string[];
  energyShards: number;
  forgeCrystals: number;
  weaponForgeLevels: Record<UnlockableWeaponId, number>;
  monthlyLoginMonth: string;
  monthlyLoginDays: number[];
  weeklyQuestWeek: string;
  weeklyQuestProgress: Record<string, number>;
  weeklyQuestClaimed: string[];
  discordMissionsClaimed: string[];
  bonusPassCratesClaimed: number;
  prestigeLevel: number;
  eloRating: number;
  rankedWins: number;
  rankedLosses: number;
  placementMatches: number;
  towerBestFloor: number;
  storyChapterUnlocked: number;
  timeAttackBestMs: Record<string, number>;
  gravityTrainingDate: string | null;
  tutorialCompleted: boolean;
  friends: string[];
  mentorName: string | null;
  menteesCount: number;
  rivalries: RivalryRecord[];
  ghostProfile: GhostAiProfile;
  preferences: PlayerPreferences;
  frozen?: boolean;
}

export interface AdminLiveConfig {
  announcementBanner: string;
  announcementActive: boolean;
  damageMultiplier: number;
  kiChargeMultiplier: number;
  zeniMultiplier: number;
  flashSaleItemIds: string[];
  flashSaleDiscountPct: number;
  rarityPriceOverrides: Partial<Record<RarityTier, number>>;
  passSeasonTitleOverride?: string;
}

export interface ClanMemberInfo {
  userId: string;
  username: string;
  role: "leader" | "officer" | "member";
  contributedZeni: number;
  warPoints: number;
}

export interface ClanInfo {
  id: string;
  tag: string;
  name: string;
  emblemColor: string;
  level: number;
  xp: number;
  bankZeni: number;
  warScore: number;
  members: ClanMemberInfo[];
}

export interface MarketListing {
  id: string;
  sellerUserId: string;
  sellerName: string;
  itemId: string;
  itemName: string;
  rarity: RarityTier;
  priceZeni: number;
  taxPct: number;
  createdAt: string;
}

export interface MatchReplayInputFrame {
  t: number;
  p1x: number;
  p1y: number;
  p1s: string;
  p2x: number;
  p2y: number;
  p2s: string;
}

export interface MatchReplayRecord {
  id: string;
  authorName: string;
  opponentName: string;
  mode: GameMode;
  mapId: MapId;
  winner: "player" | "opponent";
  maxCombo: number;
  durationSec: number;
  createdAt: string;
  frames: MatchReplayInputFrame[];
}

export interface PrivateRoomRules {
  hpMultiplier: number;
  infiniteKi: boolean;
  gravityScale: number;
  balancedStats: boolean;
}

export interface PrivateRoomSnapshot {
  code: string;
  hostName: string;
  mapId: MapId;
  mode: GameMode;
  rules: PrivateRoomRules;
  players: string[];
  chatMessages: Array<{ sender: string; phraseId: string; at: string }>;
  createdAt: string;
}

export interface MatchAuditEntry {
  id: string;
  userId: string;
  username: string;
  mode: string;
  result: string;
  zeniDelta: number;
  maxCombo: number;
  suspicious: boolean;
  reason?: string;
  createdAt: string;
}

export interface WorldRaidSnapshot {
  bossName: string;
  bossTitle: string;
  currentHp: number;
  maxHp: number;
  participants: number;
  endsAtIso: string;
}

export interface DailyBracketMatch {
  matchId: string;
  round: 1 | 2 | 3;
  p1: string;
  p2: string;
  winner: string | null;
}

export interface DailyBracketState {
  dateKey: string;
  joined: boolean;
  champion: string | null;
  matches: DailyBracketMatch[];
}

export interface PlatformRect {
  x: number;
  y: number;
  w: number;
  h: number;
  isOneWay?: boolean;
  isBounce?: boolean;
  hasCrystals?: "blue" | "red" | "purple";
  isDestructible?: boolean;
  isMoving?: boolean;
  moveAxis?: "x" | "y";
  moveRange?: number;
  moveSpeed?: number;
  isPortal?: boolean;
  portalGroup?: number;
  isWindZone?: boolean;
  isStealthBrush?: boolean;
  isTrap?: boolean;
}

export type AiRole = "pvp_bot" | "br_bot" | "boss" | "rival" | "ally";

export interface BossPhaseDef {
  hpPctThreshold: number;
  formName: string;
  auraColor: string;
  speedBoost: number;
  forceBoost: number;
  aoeIntervalSec: number;
}

export interface CustomAiLootDef {
  zeni: number;
  xp: number;
  passXp: number;
  cosmeticId?: string;
}

export interface CustomAiFighterDef {
  id: string;
  name: string;
  title: string;
  role: AiRole;
  /** Tactical intelligence level from 1 (novice) to 10 (Ultra Instinct). */
  aiLevel: number;
  personality?: AiPersonality;
  hp: number;
  force: number;
  speed: number;
  ki: number;
  weapon: WeaponId;
  appearance: AppearanceConfig;
  transformation: TransformationConfig;
  loadout: MovesetLoadout;
  mapId?: MapId;
  rewardZeni?: number;
  rewardPassXp?: number;
  bossPhases?: BossPhaseDef[];
  introDialogue?: string;
  transformDialogue?: string;
  customLoot?: CustomAiLootDef;
  active: boolean;
}

export interface BrServerRoomSnapshot {
  serverId: string;
  serverName: string;
  region: string;
  mapId: MapId;
  mapName: string;
  subtitle: string;
  bgAssetUrl: string;
  accentColor: string;
  onlinePlayers: number;
  activeFighters: string[];
  maxPlayers: number;
  bossActive: boolean;
  activeBossName: string;
  nextBossInSec: number;
}

export interface WorldBossHudSnapshot {
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  portraitUrl: string;
}

export interface MapSpawnPoints {
  players: Array<{ x: number; y: number }>;
  minions: Array<{ x: number; y: number }>;
  boss: { x: number; y: number };
  chests: Array<{ x: number; y: number }>;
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
  weather?: WeatherType;
  gravityScale?: number;
  stageTransitionMapId?: MapId;
  spawns?: MapSpawnPoints;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  platformMain: string;
  platformEdge: string;
  accentColor: string;
  bgAssetUrl: string;
  tileAssetUrl?: string;
  bgmKey:
    | "battle_1"
    | "battle_2"
    | "battle_3"
    | "battle_lava"
    | "battle_snow"
    | "battle_desert"
    | "battle_city"
    | "battle_boss"
    | "battle_spirit"
    | "battle_afterlife"
    | "waves"
    | "space"
    | "china";
  platforms: PlatformRect[];
}

export interface LeaderboardRow {
  rank: number;
  username: string;
  clanTag: string;
  avatar: string | null;
  level: number;
  evolutionRank: number;
  zeni: number;
  ryoki: number;
  pvpWins: number;
  brKills: number;
  brBestStreak: number;
  bossWins: number;
  tournamentWins: number;
  equippedTitle: string;
}

export type FighterAnimState =
  | "idle"
  | "walk"
  | "run"
  | "sprint"
  | "jump"
  | "fall"
  | "fly"
  | "crouch"
  | "light"
  | "medium"
  | "heavy"
  | "special"
  | "ultimate"
  | "charge"
  | "guard"
  | "hit"
  | "ko";

export type GamepadFamily = "xbox" | "playstation" | "nintendo" | "generic";

export interface GamepadSnapshot {
  connected: boolean;
  connectedCount: number;
  name: string;
  family: GamepadFamily;
  index: number | null;
  activeInput: "keyboard" | "gamepad" | "touch";
}

export type BindableAction =
  | "light"
  | "medium"
  | "heavy"
  | "special"
  | "special2"
  | "ultimate"
  | "guard"
  | "charge"
  | "superDash"
  | "vanish"
  | "assist"
  | "transform"
  | "flyToggle"
  | "targetSwitch";

export interface ControlBindings {
  keyboard: Record<BindableAction, string>;
  gamepad: Record<BindableAction, number>;
}

export interface HudFighterSnapshot {
  name: string;
  clanTag?: string;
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
  portraitUrl?: string;
  bossPhase?: 1 | 2;
}

export interface CombatTelemetry {
  maxCombo: number;
  perfectParries: number;
  bossId?: string;
  waveReached?: number;
  waveZeniEarned?: number;
}

export interface CombatHudSnapshot {
  phase: "ready" | "fighting" | "paused" | "victory" | "defeat";
  mode: GameMode;
  timerSec: number;
  player: HudFighterSnapshot;
  opponent: HudFighterSnapshot;
  aliveBots: number;
  brStreak: number;
  brTotalEarned: number;
  lastFeed: string[];
  koBanner: string | null;
  zeniBalance: number;
  ryokiBalance: number;
  canSprintMax: boolean;
  muted: boolean;
  bgmMuted: boolean;
  parryFlash: boolean;
  gamepad: GamepadSnapshot;
  evolutionTitle: string;
  perfectParries: number;
  maxCombo: number;
  assistReady: boolean;
  assistCooldownPct: number;
  assistName: string;
  assistPortraitUrl: string;
  trainingAiMode: TrainingAiMode;
  activeBuffLabel: string | null;
  tournamentRound?: number;
  worldBoss: WorldBossHudSnapshot | null;
  activeMinions: number;
  nextWorldEventSec: number;
  worldAlertBanner: string | null;
  brServerName?: string;
  guardStaminaPct?: number;
  oppGuardStaminaPct?: number;
  beamClashActive?: boolean;
  beamClashBalance?: number;
  playerStatus?: ElementalStatus | null;
  oppStatus?: ElementalStatus | null;
  transformStage?: number;
  stormRadiusPct?: number;
  dragonBallsCollected?: number;
  bountyActive?: boolean;
  kothScorePct?: number;
  killFeed?: Array<{ killer: string; victim: string; move: string }>;
  towerFloor?: number;
  timeAttackRemaining?: number;
  tutorialStepIdx?: number;
  tutorialStepLabel?: string;
  dojoFrameInfo?: string;
  dialogueBanner?: { speaker: string; text: string } | null;
  activeMutatorLabel?: string | null;
  teamTagAlive?: number;
  teamTagActiveIdx?: number;
  waveState?: WaveHudState | null;
  playerHpTrailPct?: number;
  oppHpTrailPct?: number;
  special1Ready?: boolean;
  special2Ready?: boolean;
  ultimateReady?: boolean;
  vanishReady?: boolean;
}

export interface DragonPixelPromoCode {
  code: string;
  label: string;
  rewardZeni: number;
  rewardSkillPoints: number;
  rewardPassXp: number;
  rewardCosmetics: string[];
  maxUses: number | null;
  usesCount: number;
  active: boolean;
  expiresAt: string | null;
  createdAt: string;
}
