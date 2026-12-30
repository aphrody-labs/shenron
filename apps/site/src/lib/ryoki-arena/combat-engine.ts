// SPDX-License-Identifier: Apache-2.0
import { RIVAL_PORTRAITS, WAVE_MOB_SPRITES } from "./asset-manifest";
import { dragonPixelAudio } from "./audio-engine";
import {
  ASSIST_BY_ID,
  BOSS_RAIDS,
  BR_MINION_REWARD_XP,
  BR_MINION_REWARD_ZENI,
  BR_MINION_TEMPLATES,
  BR_WORLD_BOSS_REWARD_XP,
  BR_WORLD_BOSS_REWARD_ZENI,
  DEFAULT_APPEARANCE,
  DEFAULT_LOADOUT,
  DEFAULT_TRANSFORMATION,
  MAP_BY_ID,
  TOURNAMENT_ROUNDS,
  WEAPONS,
  battleRoyaleKillReward,
} from "./catalog";
import { DEFAULT_CONTROL_BINDINGS, sharedGamepadManager } from "./gamepad-manager";
import {
  drawAltitudeShadow,
  drawAnimeCutIn,
  drawArcadeBanner,
  drawArenaBackdrop,
  drawArenaWorldPlatforms,
  drawBeamStruggleClash,
  drawContinuousBeam,
  drawFighterIndicators,
  drawGroundCrater,
  drawKiBlastSprite,
  drawLightningArc,
  drawPixelFighter,
  drawSonicRing,
  drawVfxSprite,
  drawWaveCrateSprite,
  drawWaveMobSprite,
  preloadDragonPixelAssets,
  preloadWaveMobAssets,
  resolveRuntimePlatform,
  type VfxKind,
} from "./pixel-renderer";
import {
  DASH_TRAIL_OPTIONS,
  DEFAULT_PLAYER_PREFERENCES,
  ELEMENTAL_STATUS_DEFS,
  EMOTE_OPTIONS,
  STORY_CAMPAIGN_CHAPTERS,
  TIME_ATTACK_TRIALS,
  TUTORIAL_STEPS,
  getWeeklyChaosMutator,
  weaponForgeDamageBonus,
} from "./systems-v10";
import {
  WAVE_UPGRADE_BY_ID,
  buildWaveRoster,
  computeActiveWaveSynergies,
  computeWaveUpgradeModifiers,
  resolveWaveMedal,
  rollWaveUpgradeChoices,
} from "./wave-roguelite";
import type {
  ActiveWaveUpgrade,
  AdminLiveConfig,
  AiPersonality,
  AppearanceConfig,
  ArenaMapDef,
  AssistDefinition,
  AssistId,
  BossRaidDef,
  CombatHudSnapshot,
  CombatTelemetry,
  ComputedStats,
  ControlBindings,
  CustomAiFighterDef,
  ElementalStatus,
  FighterAnimState,
  GameMode,
  GhostAiProfile,
  MatchReplayInputFrame,
  MovesetLoadout,
  PlayerPreferences,
  PrivateRoomRules,
  SpecialTechId,
  TournamentRoundDef,
  TrainingAiMode,
  TransformationConfig,
  WaveHudState,
  WaveMobId,
  WaveUpgradeChoice,
  WeaponId,
} from "./types";

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  light: boolean;
  medium: boolean;
  heavy: boolean;
  special: boolean;
  special2: boolean;
  ultimate: boolean;
  guard: boolean;
  charge: boolean;
  transform: boolean;
  flyToggle: boolean;
  sprintToggle: boolean;
  superDash: boolean;
  vanish: boolean;
  assist: boolean;
  targetSwitch: boolean;
  grab?: boolean;
  taunt?: boolean;
  tagSwap?: boolean;
}

export function createEmptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    light: false,
    medium: false,
    heavy: false,
    special: false,
    special2: false,
    ultimate: false,
    guard: false,
    charge: false,
    transform: false,
    flyToggle: false,
    sprintToggle: false,
    superDash: false,
    vanish: false,
    assist: false,
    targetSwitch: false,
  };
}

interface FighterEntity {
  id: string;
  isPlayer: boolean;
  isPlayer2?: boolean;
  isBoss?: boolean;
  isMinion?: boolean;
  isWorldBoss?: boolean;
  bossTitle?: string;
  bossPhase?: 1 | 2;
  name: string;
  clanTag?: string;
  portraitUrl?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  bufferedAttack: {
    action: "light" | "medium" | "heavy" | "special" | "special2" | "ultimate";
    timer: number;
    up: boolean;
    down: boolean;
    forward: boolean;
  } | null;
  downHeld: boolean;
  jumpsLeft: number;
  flying: boolean;
  hp: number;
  maxHp: number;
  ki: number;
  maxKi: number;
  force: number;
  speedStat: number;
  walkSpeed: number;
  runSpeed: number;
  sprintSpeed: number;
  canMaxSprint: boolean;
  speedTier: 1 | 2 | 3;
  transformed: boolean;
  weapon: WeaponId;
  weaponMasteryLevel: number;
  loadout: MovesetLoadout;
  appearance: AppearanceConfig;
  transformation: TransformationConfig;
  state: FighterAnimState;
  stateTimer: number;
  stateDuration: number;
  comboStep: number;
  comboWindow: number;
  comboCount: number;
  comboDamage: number;
  hitFlash: number;
  invulnTimer: number;
  parryWindow: number;
  counterWindow?: number;
  stunTimer: number;
  aiLevel: number;
  aiTimer: number;
  aiAction: string;
  aiComboQueue: Array<"light" | "medium" | "heavy" | "special">;
  respawnTimer: number;
  alive: boolean;
  // V10 Extended Fighter Runtime State
  guardStamina: number;
  statusEffect: ElementalStatus | null;
  statusTimer: number;
  portalCooldown: number;
  heavyChargeTime: number;
  inStealth: boolean;
  transformStage: number;
  isAlly?: boolean;
  personality?: AiPersonality;
  introDialogue?: string;
  transformDialogue?: string;
  reviveProgress?: number;
  groundBounce?: boolean;
  lastHitConnectedTimer?: number;
  guardBufferTimer?: number;
  // V11 WOTU Wave Mob properties
  mobId?: WaveMobId;
  mobScale?: number;
  superArmor?: boolean;
  jumpsOften?: boolean;
  rangedAttack?: boolean;
  toxicTouch?: boolean;
  stuckTimer?: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  originX?: number;
  originY?: number;
  ownerId: string;
  color: string;
  radius: number;
  damage: number;
  life: number;
  homing?: boolean;
  guardBreak?: boolean;
  kind: "blast" | "beam" | "shuriken" | "wave" | "orb";
}

interface VfxBurst {
  kind: VfxKind;
  x: number;
  y: number;
  age: number;
  duration: number;
  scale: number;
  facing: 1 | -1;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
}

interface AfterimageGhost {
  x: number;
  y: number;
  facing: 1 | -1;
  state: FighterAnimState;
  appearance: AppearanceConfig;
  transformation: TransformationConfig;
  transformed: boolean;
  weapon: WeaponId;
  alpha: number;
}

interface ActiveAssistEntity {
  def: AssistDefinition;
  x: number;
  y: number;
  facing: 1 | -1;
  life: number;
  fired: boolean;
  appearance: AppearanceConfig;
}

interface ArenaPickup {
  id: number;
  kind: "heal" | "ki" | "fury";
  x: number;
  y: number;
  life: number;
}

export interface CombatCallbacks {
  onHudUpdate: (snapshot: CombatHudSnapshot) => void;
  onMatchEnd: (result: "win" | "loss", opponentName: string, telemetry: CombatTelemetry) => void;
  onBrKill: (streak: number, reward: number, victimName: string, telemetry: CombatTelemetry) => void;
  onBrEventKill?: (
    kind: "minion_kill" | "world_boss_kill",
    victimName: string,
    rewardZeni: number,
    rewardXp: number,
    telemetry: CombatTelemetry,
  ) => void;
}

const AI_ROSTER: Array<{
  name: string;
  portraitUrl: string;
  hairStyle: string;
  hairColor: string;
  topStyle: string;
  topColor: string;
  backStyle: string;
  backColor: string;
  auraColor: string;
  weapon: WeaponId;
}> = [
  {
    name: "Neff",
    portraitUrl: RIVAL_PORTRAITS.neff.face,
    hairStyle: "spiky_base",
    hairColor: "#0f172a",
    topStyle: "gi_turtle",
    topColor: "#f97316",
    backStyle: "scarf_wind",
    backColor: "#ef4444",
    auraColor: "#38bdf8",
    weapon: "gants",
  },
  {
    name: "Dark Neff",
    portraitUrl: RIVAL_PORTRAITS.dark_neff.face,
    hairStyle: "spiky_ascended",
    hairColor: "#f43f5e",
    topStyle: "armor_saiyan",
    topColor: "#1e293b",
    backStyle: "cape_hero",
    backColor: "#991b1b",
    auraColor: "#a855f7",
    weapon: "epee",
  },
  {
    name: "BlackCrystal",
    portraitUrl: RIVAL_PORTRAITS.black_crystal.face,
    hairStyle: "divine_spike",
    hairColor: "#facc15",
    topStyle: "god_robe",
    topColor: "#312e81",
    backStyle: "wings_dragon",
    backColor: "#f59e0b",
    auraColor: "#ec4899",
    weapon: "faux",
  },
  {
    name: "Bushido",
    portraitUrl: RIVAL_PORTRAITS.bushido.face,
    hairStyle: "ponytail",
    hairColor: "#0f172a",
    topStyle: "vest_fusion",
    topColor: "#0f172a",
    backStyle: "sword_sheath",
    backColor: "#cbd5e1",
    auraColor: "#22d3ee",
    weapon: "katana",
  },
  {
    name: "Inazuma",
    portraitUrl: RIVAL_PORTRAITS.inazuma.face,
    hairStyle: "long_wild",
    hairColor: "#38bdf8",
    topStyle: "crystal_plate",
    topColor: "#0284c7",
    backStyle: "wings_energy",
    backColor: "#38bdf8",
    auraColor: "#60a5fa",
    weapon: "lance",
  },
  {
    name: "Ray",
    portraitUrl: RIVAL_PORTRAITS.ray.face,
    hairStyle: "widow",
    hairColor: "#e2e8f0",
    topStyle: "royal_cape",
    topColor: "#475569",
    backStyle: "none",
    backColor: "#475569",
    auraColor: "#facc15",
    weapon: "pistolet",
  },
];

export class RyokiCombatEngine {
  private map: ArenaMapDef;
  private mode: GameMode;
  private bossDef: BossRaidDef | null;
  private tournamentRoundDef: TournamentRoundDef | null;
  private bindings: ControlBindings;
  private callbacks: CombatCallbacks;
  private player: FighterEntity;
  private playerStats: ComputedStats;
  private bots: FighterEntity[] = [];
  private projectiles: Projectile[] = [];
  private vfxBursts: VfxBurst[] = [];
  private floats: FloatingText[] = [];
  private afterimages: AfterimageGhost[] = [];
  private afterimageAccum = 0;
  private assistDef: AssistDefinition;
  private assistCooldown = 0;
  private readonly assistMaxCooldown = 11;
  private activeAssist: ActiveAssistEntity | null = null;
  private pickups: ArenaPickup[] = [];
  private pickupSpawnTimer = 8;
  private nextPickupId = 1;
  private minionSpawnTimer = 11;
  private worldBossTimer = 26;
  private worldBossSeq = 0;
  private worldAlertBanner: string | null = null;
  private worldAlertTimer = 0;
  private brServerName?: string;
  private playerFuryTimer = 0;
  private trainingAiMode: TrainingAiMode = "dummy";
  private input: InputState = createEmptyInput();
  private prevInput: InputState = createEmptyInput();
  private inputP2: InputState = createEmptyInput();
  private prevInputP2: InputState = createEmptyInput();
  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private timerSec = 180;
  private phase: "ready" | "fighting" | "paused" | "victory" | "defeat" = "ready";
  private readyTimer = 1.3;
  private hitstopTimer = 0;
  private shakeTime = 0;
  private shakeMag = 0;
  private parryFlashTimer = 0;
  private brStreak = 0;
  private brTotalEarned = 0;
  private zeniBalance = 0;
  private maxComboAchieved = 0;
  private perfectParriesAchieved = 0;
  private feed: string[] = [];
  private koBanner: string | null = null;
  private hudAccum = 0;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private destroyed = false;
  private matchSettled = false;
  private lastTapDir: { dir: -1 | 1 | 0; at: number } = { dir: 0, at: 0 };
  private cameraX = 0;
  private cameraY = 0;
  private cameraZoom = 1;
  private readonly viewW = 1280;
  private readonly viewH = 720;
  private customAis: CustomAiFighterDef[] = [];

  // V10 Extended Engine Systems (#1-#100)
  private preferences: PlayerPreferences = { ...DEFAULT_PLAYER_PREFERENCES };
  private liveConfig?: AdminLiveConfig;
  private privateRules?: PrivateRoomRules;
  private multiTransformStages: TransformationConfig[] = [];
  private brokenPlatforms = new Set<number>();
  private craters: Array<{ x: number; y: number; radius: number; life: number; maxLife: number }> = [];
  private debris: Array<{ x: number; y: number; vx: number; vy: number; color: string; size: number; life: number }> = [];
  private waveSpawnTelegraphs: Array<{ x: number; y: number; isBoss: boolean; life: number; maxLife: number }> = [];
  private sonicRings: Array<{ x: number; y: number; facing: 1 | -1; life: number; maxLife: number }> = [];
  private cutInBanner: {
    title: string;
    subtitle?: string;
    accentColor: string;
    portraitUrl?: string;
    age: number;
    duration: number;
  } | null = null;
  private dojoLastHitDmg = 0;
  private arcadeBanner: { frame: 0 | 1 | 2 | 3 | 4; age: number; duration: number } | null = null;
  private impactZoomPulse = 0;
  private transformFlashTimer = 0;
  private transformFlashColor = "#fde047";
  private beamClashActive = false;
  private beamClashBalance = 0.5;
  private beamClashTimer = 0;
  private telegraphedAoes: Array<{ x: number; y: number; r: number; timer: number; maxTimer: number; ownerId: string; dmg: number }> = [];
  private dashTrails: Array<{ x: number; y: number; color: string; life: number; size: number }> = [];
  private killFeed: Array<{ killer: string; victim: string; move: string }> = [];
  private stormRadiusPct = 100;
  private dragonBalls: Array<{ id: number; x: number; y: number }> = [];
  private dragonBallsCollected = 0;
  private kothZone = { x: 1400, y: 760, r: 130, timer: 45, score: 0 };
  private gravityDrones: Array<{ x: number; y: number; vx: number; vy: number; r: number }> = [];
  private towerFloor = 1;
  private storyChapter = 1;
  private timeAttackKillsLeft = 3;
  private tutorialStepIdx = 0;
  private tutorialMovesDone = new Set<string>();
  private recentPlayerMoves: string[] = [];
  private replayFrames: MatchReplayInputFrame[] = [];
  private replaySampleAccum = 0;
  private dialogueBanner: { speaker: string; text: string; timer: number } | null = null;
  private activeMutatorLabel: string | null = null;
  private speedScale = 1;
  private damageScale = 1;
  private gravityOverride = 1;
  private infiniteKi = false;
  private kiRainMode = false;
  private teamTagRoster: Array<{ name: string; hp: number; maxHp: number; appearance: AppearanceConfig }> = [];
  private teamTagActiveIdx = 0;
  private lastChaseTargetId: string | null = null;
  private lastChaseTimer = 0;
  private ghostSamples = { jumps: 0, kis: 0, guards: 0, attacks: 0, ticks: 1 };
  private dummyRecordedInputs: Array<{ left: boolean; right: boolean; light: boolean; guard: boolean }> = [];
  private dummyRecording = false;
  private dummyPlaybackIdx = -1;
  private aimX = 0;
  private aimY = 0;

  // V11 WOTU Wave Survival Roguelite + Fixed-Timestep + HUD Polish
  private fixedAccum = 0;
  private blurCleanup: (() => void) | null = null;
  private lockedTargetId: string | null = null;
  private weaponForgeBonus = 0;
  private playerBaseMaxHp = 100;
  private playerHpTrailPct = 100;
  private oppHpTrailPct = 100;
  private waveNumber = 1;
  private waveTotalEnemies = 0;
  private waveScore = 0;
  private waveZeniEarned = 0;
  private waveRerollsLeft = 2;
  private waveUpgradeStacks: Record<string, number> = {};
  private wavePendingChoices: WaveUpgradeChoice[] | null = null;
  private waveBossName: string | undefined = undefined;
  private waveLightningTimer = 2.5;
  private waveCrates: Array<{ id: number; x: number; y: number; hp: number; loot: "senzu" | "ki" | "zeni" }> = [];
  private nextCrateId = 1;
  private slowMoTimer = 0;
  private lightningArcs: Array<{ x1: number; y1: number; x2: number; y2: number; life: number }> = [];
  private waveKillChain = 0;
  private waveKillChainTimer = 0;

  constructor(opts: {
    map: ArenaMapDef;
    mode: GameMode;
    boss?: BossRaidDef | null;
    customAi?: CustomAiFighterDef | null;
    customAis?: CustomAiFighterDef[];
    tournamentRound?: TournamentRoundDef | null;
    p2FighterId?: AssistId | "mirror";
    brServerName?: string;
    bindings?: ControlBindings;
    playerName: string;
    clanTag?: string;
    loadout?: MovesetLoadout;
    stats: ComputedStats;
    appearance: AppearanceConfig;
    transformation: TransformationConfig;
    multiTransformStages?: TransformationConfig[];
    preferences?: PlayerPreferences;
    liveConfig?: AdminLiveConfig;
    privateRules?: PrivateRoomRules;
    storyChapter?: number;
    timeAttackTrialId?: string;
    ghostProfile?: GhostAiProfile;
    weapon: WeaponId;
    weaponMasteryLevel: number;
    weaponForgeLevel?: number;
    zeniBalance: number;
    callbacks: CombatCallbacks;
  }) {
    this.map = opts.map;
    this.mode = opts.mode;
    this.customAis = (opts.customAis ?? []).filter((a) => a.active);
    this.preferences = opts.preferences ?? { ...DEFAULT_PLAYER_PREFERENCES };
    this.liveConfig = opts.liveConfig;
    this.privateRules = opts.privateRules;
    this.multiTransformStages = opts.multiTransformStages ?? [];
    this.storyChapter = opts.storyChapter ?? 1;
    if (opts.liveConfig) {
      this.damageScale *= opts.liveConfig.damageMultiplier;
    }
    if (opts.privateRules) {
      this.gravityOverride *= opts.privateRules.gravityScale;
      this.infiniteKi = opts.privateRules.infiniteKi;
    }
    if (opts.mode === "chaos_weekly") {
      const mut = getWeeklyChaosMutator();
      this.activeMutatorLabel = mut.title;
      this.speedScale *= mut.speedMul;
      this.damageScale *= mut.damageMul;
      this.gravityOverride *= mut.gravityScale;
      this.kiRainMode = mut.kiRain;
    }
    if (opts.mode === "time_attack") {
      const tr = TIME_ATTACK_TRIALS.find((x) => x.id === opts.timeAttackTrialId) ?? TIME_ATTACK_TRIALS[0]!;
      this.timeAttackKillsLeft = tr.targetKills;
    }
    if (opts.mode === "gravity_training") {
      this.gravityOverride = 1.5;
      this.timerSec = 45;
      for (let i = 0; i < 6; i++) {
        this.gravityDrones.push({
          x: 400 + i * 380,
          y: 260 + (i % 3) * 180,
          vx: (i % 2 === 0 ? 1 : -1) * (170 + i * 25),
          vy: (i % 2 === 0 ? -1 : 1) * 110,
          r: 22,
        });
      }
    }
    sharedGamepadManager.setHapticsEnabled(this.preferences.hapticsEnabled);
    dragonPixelAudio.setMixer({
      musicVolume: this.preferences.musicVolume,
      sfxVolume: this.preferences.sfxVolume,
      voiceVolume: this.preferences.voiceVolume,
      voiceTone: opts.appearance.voiceTone ?? "normal",
    });

    const effectiveStats: ComputedStats =
      opts.mode === "balanced_pvp" || opts.privateRules?.balancedStats
        ? {
            ...opts.stats,
            hp: 180,
            force: 3.4,
            speed: 4,
            ki: 40,
          }
        : {
            ...opts.stats,
            hp: Math.round(opts.stats.hp * (opts.privateRules?.hpMultiplier ?? 1)),
          };
    this.bossDef = opts.boss ?? (opts.mode === "boss_raid" ? BOSS_RAIDS[0]! : null);
    this.tournamentRoundDef =
      opts.tournamentRound ?? (opts.mode === "tournament" ? TOURNAMENT_ROUNDS[0]! : null);
    this.brServerName = opts.brServerName;
    this.bindings = opts.bindings ?? DEFAULT_CONTROL_BINDINGS;
    this.callbacks = opts.callbacks;
    this.playerStats = effectiveStats;
    this.playerBaseMaxHp = effectiveStats.hp;
    this.weaponForgeBonus = weaponForgeDamageBonus(opts.weaponForgeLevel ?? 0);
    this.zeniBalance = opts.zeniBalance;
    const resolvedLoadout = opts.loadout ?? DEFAULT_LOADOUT;
    this.assistDef = ASSIST_BY_ID.get(resolvedLoadout.assistId) ?? ASSIST_BY_ID.get("neff")!;

    preloadDragonPixelAssets(opts.map);
    if (opts.mode === "wave_survival") preloadWaveMobAssets();
    dragonPixelAudio.preloadCombatSfx();
    dragonPixelAudio.playBgm(
      opts.mode === "wave_survival"
        ? "waves"
        : opts.mode === "boss_raid" || opts.mode === "coop_raid"
          ? "battle_boss"
          : opts.map.bgmKey,
    );
    sharedGamepadManager.attach();

    const p1Ratio =
      opts.mode === "battle_royale" ? 0.32 : opts.mode === "wave_survival" ? 0.5 : 0.45;
    const p1Spawn = this.findSafeSpawn(p1Ratio);
    this.player = this.makeFighter({
      id: "player",
      isPlayer: true,
      name: opts.playerName,
      clanTag: opts.clanTag,
      x: p1Spawn.x,
      y: p1Spawn.y,
      facing: 1,
      stats: effectiveStats,
      appearance: opts.appearance,
      transformation: opts.transformation,
      weapon: opts.weapon,
      weaponMasteryLevel: opts.weaponMasteryLevel,
      loadout: resolvedLoadout,
    });
    if (opts.mode === "team_tag") {
      this.teamTagRoster = [
        { name: opts.playerName, hp: effectiveStats.hp, maxHp: effectiveStats.hp, appearance: opts.appearance },
        {
          name: `${opts.playerName} (B)`,
          hp: effectiveStats.hp,
          maxHp: effectiveStats.hp,
          appearance: { ...opts.appearance, topColor: "#2563eb", auraColor: "#38bdf8" },
        },
        {
          name: `${opts.playerName} (C)`,
          hp: effectiveStats.hp,
          maxHp: effectiveStats.hp,
          appearance: { ...opts.appearance, topColor: "#9333ea", auraColor: "#f43f5e" },
        },
      ];
    }
    if (opts.mode === "battle_royale") {
      // Spawn initial Dragon Balls on elevated platforms (#43)
      for (let db = 1; db <= 3; db++) {
        const sp = this.findSafeSpawn(0.18 + db * 0.22);
        this.dragonBalls.push({ id: db, x: sp.x, y: sp.y - 36 });
      }
      this.kothZone = { x: opts.map.width * 0.5, y: opts.map.height * 0.56, r: 140, timer: 45, score: 0 };
    }
    if (opts.mode === "story_campaign") {
      const ch = STORY_CAMPAIGN_CHAPTERS[Math.max(0, this.storyChapter - 1)] ?? STORY_CAMPAIGN_CHAPTERS[0]!;
      this.dialogueBanner = { speaker: ch.enemyName, text: ch.introLine, timer: 4.5 };
    } else if (opts.customAi?.introDialogue) {
      this.dialogueBanner = { speaker: opts.customAi.name, text: opts.customAi.introDialogue, timer: 4.2 };
    }
    if (opts.mode === "coop_raid") {
      // Spawn 2 AI allies to fight beside the player (#36, #60)
      for (let a = 0; a < 2; a++) {
        const asp = this.findSafeSpawn(0.28 + a * 0.08);
        const ally = this.makeFighter({
          id: `ally_${a}`,
          isPlayer: false,
          name: a === 0 ? "Allié Neff" : "Alliée Kaleia",
          x: asp.x,
          y: asp.y,
          facing: 1,
          aiLevel: 7,
          stats: effectiveStats,
          appearance: {
            ...DEFAULT_APPEARANCE,
            fighterName: a === 0 ? "Neff" : "Kaleia",
            hairStyle: "spiky_base",
            hairColor: a === 0 ? "#0f172a" : "#ec4899",
            topStyle: "gi_turtle",
            topColor: a === 0 ? "#22c55e" : "#38bdf8",
            auraColor: "#22c55e",
          },
          transformation: DEFAULT_TRANSFORMATION,
          weapon: a === 0 ? "gants" : "lance",
          weaponMasteryLevel: 2,
          loadout: DEFAULT_LOADOUT,
        });
        ally.isAlly = true;
        this.bots.push(ally);
      }
    }
    this.cameraX = Math.max(
      0,
      Math.min(
        Math.max(0, opts.map.width - this.viewW),
        (opts.mode === "battle_royale" ? p1Spawn.x : opts.map.width * 0.5) - this.viewW * 0.5,
      ),
    );
    this.cameraY = Math.max(0, Math.min(Math.max(0, opts.map.height - this.viewH), p1Spawn.y - this.viewH * 0.65));

    if (opts.mode === "tournament" && this.tournamentRoundDef) {
      const tr = this.tournamentRoundDef;
      const oppDef = ASSIST_BY_ID.get(tr.opponentId) ?? ASSIST_BY_ID.get("ray")!;
      const oppStats: ComputedStats = {
        ...opts.stats,
        hp: Math.round(opts.stats.hp * tr.hpMultiplier),
        force: Number((opts.stats.force * tr.forceMultiplier).toFixed(2)),
      };
      this.bots.push(
        this.makeFighter({
          id: "tourney_opp",
          isPlayer: false,
          isBoss: tr.round === 4,
          bossPhase: tr.round === 4 ? 1 : undefined,
          name: `${tr.name}`,
          portraitUrl: RIVAL_PORTRAITS[oppDef.portraitKey].face,
          ...this.findSafeSpawn(0.55),
          facing: -1,
          aiLevel: Math.min(10, 4 + tr.round),
          stats: oppStats,
          appearance: {
            ...DEFAULT_APPEARANCE,
            fighterName: tr.name,
            hairStyle: oppDef.hairStyle,
            hairColor: oppDef.hairColor,
            topStyle: oppDef.topStyle,
            topColor: oppDef.topColor,
            bottomColor: oppDef.topColor,
            backStyle: oppDef.backStyle,
            backColor: oppDef.backColor,
            auraColor: oppDef.auraColor,
            kiBlastColor: oppDef.auraColor,
          },
          transformation: {
            ...DEFAULT_TRANSFORMATION,
            name: tr.round === 4 ? "CHAMPION ÉVEILLÉ" : "Éveil Tournoi",
            auraColor: oppDef.auraColor,
            hairColor: "#fde047",
            powerMultiplier: 1.3 + tr.round * 0.04,
            speedMultiplier: 1.15 + tr.round * 0.03,
          },
          weapon: oppDef.weapon,
          weaponMasteryLevel: Math.max(1, opts.weaponMasteryLevel + (tr.round >= 3 ? 1 : 0)),
          loadout: {
            special1: oppDef.tech,
            special2: "rift_wave",
            ultimate: tr.round === 4 ? "super_nova" : "hyper_beam",
            assistId: oppDef.id,
          },
        }),
      );
      this.pushFeed(`TOURNOI TENKAICHI — ${tr.stageLabel} vs ${tr.name} (${tr.title})`);
    } else if (opts.mode === "boss_raid" && this.bossDef) {
      const b = this.bossDef;
      const bossStats: ComputedStats = {
        ...opts.stats,
        hp: Math.round(opts.stats.hp * b.hpMultiplier),
        force: Number((opts.stats.force * b.forceMultiplier).toFixed(2)),
      };
      this.bots.push(
        this.makeFighter({
          id: "boss_0",
          isPlayer: false,
          isBoss: true,
          bossPhase: 1,
          name: `${b.name} [BOSS]`,
          portraitUrl: RIVAL_PORTRAITS[b.portraitKey].face,
          ...this.findSafeSpawn(0.56),
          facing: -1,
          stats: bossStats,
          appearance: {
            ...DEFAULT_APPEARANCE,
            fighterName: b.name,
            hairStyle: b.hairStyle,
            hairColor: b.hairColor,
            topStyle: b.topStyle,
            topColor: b.topColor,
            bottomColor: b.topColor,
            backStyle: b.backStyle,
            backColor: b.backColor,
            auraColor: b.auraColor,
            kiBlastColor: b.auraColor,
          },
          transformation: {
            ...DEFAULT_TRANSFORMATION,
            name: "RAGE PHASE 2",
            auraColor: "#f43f5e",
            hairColor: "#fde047",
            powerMultiplier: 1.4,
            speedMultiplier: 1.25,
          },
          weapon: b.weapon,
          weaponMasteryLevel: Math.max(2, opts.weaponMasteryLevel + 1),
          loadout: {
            special1: "rift_wave",
            special2: "spirit_orb",
            ultimate: "super_nova",
            assistId: "dark_neff",
          },
        }),
      );
      this.pushFeed(`BOSS RAID : ${b.name} — ${b.title} (${b.difficulty})`);
    } else if (opts.mode === "local_2p") {
      const p2Choice = opts.p2FighterId ?? "dark_neff";
      const p2Def = p2Choice !== "mirror" ? ASSIST_BY_ID.get(p2Choice) : null;
      const p2Appearance: AppearanceConfig =
        p2Choice === "mirror" || !p2Def
          ? {
              ...opts.appearance,
              fighterName: "Joueur 2",
              topColor: "#1d4ed8",
              auraColor: "#a855f7",
              kiBlastColor: "#38bdf8",
            }
          : {
              ...DEFAULT_APPEARANCE,
              fighterName: `${p2Def.name} (J2)`,
              hairStyle: p2Def.hairStyle,
              hairColor: p2Def.hairColor,
              topStyle: p2Def.topStyle,
              topColor: p2Def.topColor,
              bottomColor: p2Def.topColor,
              backStyle: p2Def.backStyle,
              backColor: p2Def.backColor,
              auraColor: p2Def.auraColor,
              kiBlastColor: p2Def.auraColor,
            };
      this.bots.push(
        this.makeFighter({
          id: "player2",
          isPlayer: false,
          isPlayer2: true,
          name: p2Def ? `${p2Def.name} (J2)` : "Joueur 2",
          portraitUrl: p2Def ? RIVAL_PORTRAITS[p2Def.portraitKey].face : RIVAL_PORTRAITS.dark_neff.face,
          ...this.findSafeSpawn(0.55),
          facing: -1,
          stats: opts.stats,
          appearance: p2Appearance,
          transformation: {
            ...DEFAULT_TRANSFORMATION,
            name: "Éveil J2",
            auraColor: p2Def?.auraColor ?? "#a855f7",
            hairColor: "#facc15",
          },
          weapon: p2Def ? p2Def.weapon : opts.weapon,
          weaponMasteryLevel: opts.weaponMasteryLevel,
          loadout: resolvedLoadout,
        }),
      );
      this.pushFeed("2 Joueurs Local : Manette 1 vs Manette 2 (ou Clavier vs Manette) !");
    } else if (opts.mode === "wave_survival") {
      this.waveNumber = 1;
      this.waveRerollsLeft = 2;
      this.waveScore = 0;
      this.waveZeniEarned = 0;
      this.waveUpgradeStacks = {};
      this.wavePendingChoices = null;
      this.spawnWave(1);
      this.pushFeed("SURVIE PAR VAGUES (WOTU) — Élimine chaque vague et choisis tes pouvoirs !");
    } else {
      const botCount = opts.mode === "battle_royale" ? 4 : 1;
      const matchingCustom = this.customAis.filter((a) =>
        opts.mode === "battle_royale"
          ? a.role === "br_bot" || a.role === "pvp_bot" || a.role === "rival"
          : a.role === "pvp_bot" || a.role === "rival",
      );
      const shuffledCustom = [...matchingCustom].sort(() => Math.random() - 0.5);
      const shuffled = [...AI_ROSTER].sort(() => Math.random() - 0.5);
      for (let i = 0; i < botCount; i++) {
        const spawnRatio = opts.mode === "battle_royale" ? 0.24 + i * 0.18 : 0.55;
        const sp = this.findSafeSpawn(spawnRatio);
        const cAi = shuffledCustom[i];
        if (cAi && opts.mode !== "training") {
          const customStats: ComputedStats = {
            ...opts.stats,
            hp: cAi.hp,
            force: cAi.force,
            speed: cAi.speed,
            ki: cAi.ki,
            runSpeedPx: 295 + Math.min(Math.max(0, cAi.speed - 1), 12) * 14,
            sprintSpeedPx: 440 + Math.min(Math.max(0, cAi.speed - 2), 12) * 18,
          };
          this.bots.push(
            this.makeFighter({
              id: `bot_${i}`,
              isPlayer: false,
              name: cAi.name,
              x: sp.x,
              y: sp.y,
              facing: -1,
              aiLevel: cAi.aiLevel,
              stats: customStats,
              appearance: cAi.appearance,
              transformation: cAi.transformation,
              weapon: cAi.weapon,
              weaponMasteryLevel: Math.max(1, Math.floor(cAi.aiLevel / 3)),
              loadout: cAi.loadout,
            }),
          );
          continue;
        }
        const r = shuffled[i % shuffled.length]!;
        const botStats: ComputedStats = {
          ...opts.stats,
          hp:
            opts.mode === "training"
              ? Math.max(opts.stats.hp * 2.5, 320)
              : Math.round(opts.stats.hp * (0.94 + i * 0.06)),
          force: Number((opts.stats.force * (0.85 + i * 0.06)).toFixed(2)),
        };
        this.bots.push(
          this.makeFighter({
            id: `bot_${i}`,
            isPlayer: false,
            name: r.name,
            portraitUrl: r.portraitUrl,
            x: sp.x,
            y: sp.y,
            facing: -1,
            aiLevel: opts.mode === "battle_royale" ? 5 + (i % 3) : 6,
            stats: botStats,
            appearance: {
              ...DEFAULT_APPEARANCE,
              fighterName: r.name,
              hairStyle: r.hairStyle,
              hairColor: r.hairColor,
              topStyle: r.topStyle,
              topColor: r.topColor,
              bottomColor: r.topColor,
              backStyle: r.backStyle,
              backColor: r.backColor,
              auraColor: r.auraColor,
              kiBlastColor: r.auraColor,
            },
            transformation: {
              ...DEFAULT_TRANSFORMATION,
              auraColor: r.auraColor,
              hairColor: "#facc15",
            },
            weapon: r.weapon,
            weaponMasteryLevel: Math.max(1, opts.weaponMasteryLevel),
            loadout: DEFAULT_LOADOUT,
          }),
        );
      }
      this.pushFeed(
        opts.mode === "pvp"
          ? `Duel 1v1 vs ${this.bots[0]?.name ?? "Rival"}`
          : opts.mode === "battle_royale"
            ? "Battle Royale : enchaîne les K.O. pour cumuler les Zeni !"
            : "Dojo d'Entraînement — Teste clavier & manette librement",
      );
    }

    dragonPixelAudio.playSfx("ready", { volume: 0.7 });
  }

  private findSafeSpawn(ratioX: number): { x: number; y: number } {
    const targetX = Math.max(90, Math.min(this.map.width - 90, Math.round(this.map.width * ratioX)));
    const safePlats = this.map.platforms.filter((p) => !p.isBounce && p.w >= 110);
    let best = safePlats[0] ?? this.map.platforms[0];
    let bestScore = Infinity;
    for (const p of safePlats) {
      const cx = p.x + p.w * 0.5;
      const dx = Math.abs(cx - targetX);
      // Prefer lower solid platforms near targetX
      const score = dx + (p.isOneWay ? 180 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (!best) return { x: targetX, y: Math.max(140, this.map.height - 160) };
    const clampedX = Math.max(best.x + 36, Math.min(best.x + best.w - 36, targetX));
    return { x: clampedX, y: best.y - 2 };
  }

  private makeFighter(opts: {
    id: string;
    isPlayer: boolean;
    isPlayer2?: boolean;
    isBoss?: boolean;
    isMinion?: boolean;
    isWorldBoss?: boolean;
    bossTitle?: string;
    bossPhase?: 1 | 2;
    aiLevel?: number;
    name: string;
    clanTag?: string;
    portraitUrl?: string;
    x: number;
    y: number;
    facing: 1 | -1;
    stats: ComputedStats;
    appearance: AppearanceConfig;
    transformation: TransformationConfig;
    weapon: WeaponId;
    weaponMasteryLevel: number;
    loadout: MovesetLoadout;
  }): FighterEntity {
    return {
      id: opts.id,
      isPlayer: opts.isPlayer,
      isPlayer2: opts.isPlayer2,
      isBoss: opts.isBoss,
      isMinion: opts.isMinion,
      isWorldBoss: opts.isWorldBoss,
      bossTitle: opts.bossTitle,
      bossPhase: opts.bossPhase,
      name: opts.name,
      clanTag: opts.clanTag,
      portraitUrl: opts.portraitUrl,
      x: opts.x,
      y: opts.y,
      vx: 0,
      vy: 0,
      facing: opts.facing,
      onGround: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      bufferedAttack: null,
      downHeld: false,
      jumpsLeft: 2,
      flying: false,
      hp: opts.stats.hp,
      maxHp: opts.stats.hp,
      ki: Math.round(opts.stats.ki * 0.65),
      maxKi: opts.stats.ki,
      force: opts.stats.force,
      speedStat: opts.stats.speed,
      walkSpeed: opts.stats.walkSpeedPx,
      runSpeed: opts.stats.runSpeedPx,
      sprintSpeed: opts.stats.sprintSpeedPx,
      canMaxSprint: opts.stats.canMaxSprint,
      speedTier: 2,
      transformed: false,
      weapon: opts.weapon,
      weaponMasteryLevel: opts.weaponMasteryLevel,
      loadout: opts.loadout,
      appearance: opts.appearance,
      transformation: opts.transformation,
      state: "idle",
      stateTimer: 0,
      stateDuration: 0.25,
      comboStep: 0,
      comboWindow: 0,
      comboCount: 0,
      comboDamage: 0,
      hitFlash: 0,
      invulnTimer: 0,
      parryWindow: 0,
      stunTimer: 0,
      aiLevel: opts.aiLevel ?? (opts.isBoss ? 8 : opts.isMinion ? 3 : 6),
      aiTimer: 0.25,
      aiAction: "approach",
      aiComboQueue: [],
      respawnTimer: 0,
      alive: true,
      guardStamina: 100,
      statusEffect: null,
      statusTimer: 0,
      portalCooldown: 0,
      heavyChargeTime: 0,
      inStealth: false,
      transformStage: 0,
    };
  }

  public getRecordedReplay(): { frames: MatchReplayInputFrame[]; durationSec: number } {
    return {
      frames: this.replayFrames.slice(0, 240),
      durationSec: Math.max(1, Math.round(this.elapsed)),
    };
  }

  public getGhostSample(): GhostAiProfile {
    const t = Math.max(1, this.ghostSamples.ticks);
    return {
      jumpRate: Number((this.ghostSamples.jumps / t).toFixed(2)),
      kiRate: Number((this.ghostSamples.kis / t).toFixed(2)),
      guardRate: Number((this.ghostSamples.guards / t).toFixed(2)),
      aggression: Number((this.ghostSamples.attacks / t).toFixed(2)),
      samples: 1,
    };
  }

  public updatePreferences(prefs: PlayerPreferences): void {
    this.preferences = prefs;
    sharedGamepadManager.setHapticsEnabled(prefs.hapticsEnabled);
    dragonPixelAudio.setMixer({
      musicVolume: prefs.musicVolume,
      sfxVolume: prefs.sfxVolume,
      voiceVolume: prefs.voiceVolume,
      voiceTone: this.player.appearance.voiceTone ?? "normal",
    });
  }

  public toggleDummyRecord(): string {
    if (this.mode !== "training") return "";
    if (!this.dummyRecording && this.dummyPlaybackIdx < 0) {
      this.dummyRecording = true;
      this.dummyRecordedInputs = [];
      this.addFloat(this.player.x, this.player.y - 110, "REC MANNEQUIN...", "#f43f5e");
      return "recording";
    }
    if (this.dummyRecording) {
      this.dummyRecording = false;
      this.dummyPlaybackIdx = this.dummyRecordedInputs.length > 0 ? 0 : -1;
      this.addFloat(this.player.x, this.player.y - 110, "LECTURE MANNEQUIN !", "#22c55e");
      return "playing";
    }
    this.dummyPlaybackIdx = -1;
    this.addFloat(this.player.x, this.player.y - 110, "MANNEQUIN STOP", "#94a3b8");
    return "idle";
  }

  public swapTeamMember(): void {
    if (this.mode !== "team_tag" || this.teamTagRoster.length < 2) return;
    const cur = this.teamTagRoster[this.teamTagActiveIdx]!;
    cur.hp = Math.max(0, Math.ceil(this.player.hp));
    const nextIdx = this.teamTagRoster.findIndex(
      (m, idx) => idx !== this.teamTagActiveIdx && m.hp > 0,
    );
    if (nextIdx < 0) return;
    this.teamTagActiveIdx = nextIdx;
    const next = this.teamTagRoster[nextIdx]!;
    this.player.name = next.name;
    this.player.hp = next.hp;
    this.player.maxHp = next.maxHp;
    this.player.appearance = next.appearance;
    this.player.invulnTimer = 0.45;
    this.addVfx("vanish", this.player.x, this.player.y - 46, 0.3, 1.1, this.player.facing);
    this.addFloat(this.player.x, this.player.y - 110, `TAG-IN : ${next.name} !`, "#38bdf8");
    dragonPixelAudio.playSfx("teleport", { volume: 0.75 });
  }

  public triggerQuickTaunt(): void {
    const emote = EMOTE_OPTIONS.find((e) => e.id === this.player.appearance.tauntEmote) ?? EMOTE_OPTIONS[0]!;
    this.player.ki = Math.min(this.player.maxKi, this.player.ki + 6);
    this.addFloat(this.player.x, this.player.y - 118, emote.cry, "#fde047");
    dragonPixelAudio.playVoiceSfx("charge_start", { volume: 0.75, tone: this.player.appearance.voiceTone });
  }

  public applyTowerPerk(perk: { hpHealPct?: number; forceBonusPct?: number; kiRegenBonus?: number; speedBonusPct?: number }): void {
    if (perk.hpHealPct) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + (this.player.maxHp * perk.hpHealPct) / 100);
    }
    if (perk.forceBonusPct) {
      this.player.force = Number((this.player.force * (1 + perk.forceBonusPct / 100)).toFixed(2));
    }
    if (perk.speedBonusPct) {
      this.player.runSpeed = Math.round(this.player.runSpeed * (1 + perk.speedBonusPct / 100));
    }
    this.addFloat(this.player.x, this.player.y - 115, "BONUS TOUR ACTIVÉ !", "#22c55e");
  }

  public mount(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.lastTs = performance.now();
    this.fixedAccum = 0;
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (typeof window !== "undefined") {
      const resetStuck = () => this.clearAllInputs();
      const onVis = () => {
        if (document.hidden) this.clearAllInputs();
      };
      window.addEventListener("blur", resetStuck);
      document.addEventListener("visibilitychange", onVis);
      this.blurCleanup = () => {
        window.removeEventListener("blur", resetStuck);
        document.removeEventListener("visibilitychange", onVis);
      };
    }
    this.emitHud();
    const FIXED_DT = 1 / 60;
    const tick = (ts: number) => {
      if (this.destroyed) return;
      const frameDt = Math.min(0.06, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      this.fixedAccum += frameDt;
      let steps = 0;
      while (this.fixedAccum >= FIXED_DT && steps < 4) {
        this.update(FIXED_DT);
        this.fixedAccum -= FIXED_DT;
        steps += 1;
      }
      if (steps === 0) {
        this.update(frameDt);
        this.fixedAccum = 0;
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public clearAllInputs(): void {
    this.input = createEmptyInput();
    this.prevInput = createEmptyInput();
    this.inputP2 = createEmptyInput();
    this.prevInputP2 = createEmptyInput();
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.blurCleanup) {
      this.blurCleanup();
      this.blurCleanup = null;
    }
    dragonPixelAudio.setChargeLoop(false);
    dragonPixelAudio.playBgm("hub");
  }

  private getWaveMods() {
    return computeWaveUpgradeModifiers(this.waveUpgradeStacks);
  }

  private spawnWave(wave: number): void {
    this.waveNumber = wave;
    this.wavePendingChoices = null;
    this.bots = [];
    this.projectiles = [];
    this.waveCrates = [];
    const roster = buildWaveRoster(wave, this.playerBaseMaxHp, this.playerStats.force);
    this.waveTotalEnemies = roster.length;
    this.waveBossName = roster.find((r) => r.isBoss)?.name;

    for (let i = 0; i < roster.length; i++) {
      const spec = roster[i]!;
      const sideRight = i % 2 === 0;
      const centerRatio = Math.max(0.28, Math.min(0.72, this.player.x / Math.max(1, this.map.width)));
      const offset = 0.09 + ((i * 0.035) % 0.14);
      const ratio = Math.max(0.08, Math.min(0.92, sideRight ? centerRatio + offset : centerRatio - offset));
      const sp = this.findSafeSpawn(ratio);
      const mobStats: ComputedStats = {
        ...this.playerStats,
        hp: spec.hp,
        force: spec.force,
        walkSpeedPx: Math.round(spec.speedPx * 0.65),
        runSpeedPx: spec.speedPx,
        sprintSpeedPx: Math.round(spec.speedPx * 1.35),
      };
      const mob = this.makeFighter({
        id: `wave_${wave}_${i}`,
        isPlayer: false,
        isBoss: spec.isBoss,
        bossTitle: spec.roleLabel,
        bossPhase: spec.isBoss ? 1 : undefined,
        name: spec.name,
        portraitUrl: WAVE_MOB_SPRITES[spec.mobId].faceUrl,
        x: sp.x,
        y: sp.y,
        facing: sp.x >= this.player.x ? -1 : 1,
        aiLevel: spec.aiLevel,
        stats: mobStats,
        appearance: { ...DEFAULT_APPEARANCE, fighterName: spec.name },
        transformation: DEFAULT_TRANSFORMATION,
        weapon: "none",
        weaponMasteryLevel: 0,
        loadout: DEFAULT_LOADOUT,
      });
      mob.mobId = spec.mobId;
      mob.mobScale = spec.scale;
      mob.superArmor = spec.superArmor;
      mob.jumpsOften = spec.jumpsOften;
      mob.rangedAttack = spec.rangedAttack;
      mob.toxicTouch = spec.toxicTouch;
      mob.invulnTimer = 0.45;
      this.bots.push(mob);
      this.waveSpawnTelegraphs.push({ x: sp.x, y: sp.y, isBoss: spec.isBoss, life: 0.95, maxLife: 0.95 });
      this.addVfx("vanish", sp.x, sp.y - 45, 0.32, 1.05);
    }

    // Spawn 1-2 WOTU Supply Crates on elevated platforms with varied loot
    const crateCount = wave % 5 === 0 ? 2 : 1;
    const lootPool: Array<"senzu" | "ki" | "zeni"> = ["senzu", "ki", "zeni"];
    for (let c = 0; c < crateCount; c++) {
      const sp = this.findSafeSpawn(0.28 + c * 0.42 + Math.random() * 0.08);
      const loot = lootPool[(wave + c) % lootPool.length]!;
      this.waveCrates.push({ id: this.nextCrateId++, x: sp.x, y: sp.y, hp: 2, loot });
    }

    const specialWaveTitle =
      wave === 3
        ? "ASSAUT AÉRIEN !"
        : wave === 7
          ? "TEMPÊTE ÉLECTRIQUE !"
          : wave === 9
            ? "GARDE BLINDÉE !"
            : null;
    this.worldAlertBanner = this.waveBossName
      ? `VAGUE ${wave} — BOSS : ${this.waveBossName.toUpperCase()} !`
      : specialWaveTitle
        ? `VAGUE ${wave} — ${specialWaveTitle}`
        : `VAGUE ${wave} — ${roster.length} ENNEMIS EN APPROCHE !`;
    this.worldAlertTimer = 3.6;
    if (this.waveBossName) {
      const bossSpec = roster.find((r) => r.isBoss);
      this.cutInBanner = {
        title: `BOSS : ${this.waveBossName.toUpperCase()}`,
        subtitle: `VAGUE ${wave} · ${bossSpec?.roleLabel ?? "SURVIE WOTU"}`,
        accentColor: "#f43f5e",
        portraitUrl: bossSpec ? WAVE_MOB_SPRITES[bossSpec.mobId].faceUrl : undefined,
        age: 0,
        duration: 1.5,
      };
    }
    dragonPixelAudio.playSfx("wave_start", { volume: 0.7 });
    this.pushFeed(this.worldAlertBanner);
    this.emitHud();
  }

  private spawnCrater(x: number, y: number, radius = 34): void {
    const gy = this.findGroundYBelow(x, y - 4) ?? y;
    this.craters.push({ x, y: gy, radius, life: 5.2, maxLife: 5.2 });
    if (this.craters.length > 14) this.craters.shift();
  }

  private spawnDebrisBurst(x: number, y: number, color: string, count = 10): void {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.15 + Math.random() * 0.7);
      const spd = 120 + Math.random() * 280;
      this.debris.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y - Math.random() * 16,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        size: 4 + Math.floor(Math.random() * 5),
        life: 0.55 + Math.random() * 0.35,
      });
    }
    if (this.debris.length > 80) this.debris.splice(0, this.debris.length - 80);
  }

  public pickWaveUpgrade(upgradeId: string): void {
    if (this.mode !== "wave_survival" || !this.wavePendingChoices) return;
    const def = WAVE_UPGRADE_BY_ID.get(upgradeId);
    if (!def) return;
    const prevStacks = this.waveUpgradeStacks[upgradeId] ?? 0;
    this.waveUpgradeStacks[upgradeId] = Math.min(def.maxStacks, prevStacks + 1);

    const mods = this.getWaveMods();
    const nextMaxHp = this.playerBaseMaxHp + mods.maxHpBonus;
    if (nextMaxHp > this.player.maxHp) {
      const delta = nextMaxHp - this.player.maxHp;
      this.player.maxHp = nextMaxHp;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + delta);
    }
    if (upgradeId === "senzu_heal") {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.55));
      this.player.ki = this.player.maxKi;
    } else if (upgradeId === "divine_awakening") {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 40);
    }

    this.addVfx("electric_sparks", this.player.x, this.player.y - 46, 0.45, 1.3);
    this.addFloat(this.player.x, this.player.y - 118, `${def.name.toUpperCase()} !`, def.accentColor);
    dragonPixelAudio.playSfx("level_up", { volume: 0.78 });

    this.wavePendingChoices = null;
    this.spawnWave(this.waveNumber + 1);
  }

  public rerollWaveUpgrades(): void {
    if (this.mode !== "wave_survival" || !this.wavePendingChoices || this.waveRerollsLeft <= 0) return;
    this.waveRerollsLeft -= 1;
    this.wavePendingChoices = rollWaveUpgradeChoices(
      this.waveNumber,
      this.waveUpgradeStacks,
      3,
      this.player.hp / Math.max(1, this.player.maxHp),
    );
    dragonPixelAudio.playSfx("buy", { volume: 0.6 });
    this.emitHud();
  }

  public setKey(key: keyof InputState, pressed: boolean, fromTouch = false): void {
    dragonPixelAudio.unlock();
    if (pressed) {
      sharedGamepadManager.setActiveInput(fromTouch ? "touch" : "keyboard");
      if ((key === "left" || key === "right") && !this.input[key]) {
        const dir: -1 | 1 = key === "left" ? -1 : 1;
        const now = performance.now();
        if (this.lastTapDir.dir === dir && now - this.lastTapDir.at < 260) {
          this.player.speedTier = this.player.canMaxSprint ? 3 : 2;
        }
        this.lastTapDir = { dir, at: now };
      }
      if (key === "guard" && !this.input.guard && this.player.alive) {
        this.player.parryWindow = 0.22;
      }
    }
    this.input[key] = pressed;
  }

  public setKeyP2(key: keyof InputState, pressed: boolean): void {
    dragonPixelAudio.unlock();
    const p2 = this.bots[0];
    if (pressed && key === "guard" && !this.inputP2.guard && p2?.alive) {
      p2.parryWindow = 0.22;
    }
    this.inputP2[key] = pressed;
  }

  public toggleMute(): boolean {
    const m = dragonPixelAudio.toggleMute();
    this.emitHud();
    return m;
  }

  public toggleBgmMute(): boolean {
    const m = dragonPixelAudio.toggleBgmMute();
    this.emitHud();
    return m;
  }

  private breakWaveCrate(crateId: number): void {
    const idx = this.waveCrates.findIndex((c) => c.id === crateId);
    if (idx < 0) return;
    const cr = this.waveCrates[idx]!;
    this.waveCrates.splice(idx, 1);
    const wMods = this.getWaveMods();
    this.addVfx("dust_smoke", cr.x, cr.y - 24, 0.4, 1.25);
    dragonPixelAudio.playSfx("buy", { volume: 0.72 });
    if (cr.loot === "senzu") {
      const heal = Math.round(this.player.maxHp * 0.35);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.addFloat(cr.x, cr.y - 68, `SENZU ! +${heal} PV`, "#4ade80");
    } else if (cr.loot === "ki") {
      this.player.ki = this.player.maxKi;
      this.addFloat(cr.x, cr.y - 68, "ORBE KI 100% !", "#38bdf8");
    } else {
      const bonusZeni = Math.round(45 * wMods.zeniMul);
      this.waveZeniEarned += bonusZeni;
      this.zeniBalance += bonusZeni;
      this.addFloat(cr.x, cr.y - 68, `COFFRE +${bonusZeni} ZENI !`, "#fde047");
    }
  }

  public togglePause(): void {
    if (this.phase === "fighting") {
      this.phase = "paused";
      this.player.heavyChargeTime = 0;
      this.player.bufferedAttack = null;
      this.clearAllInputs();
      dragonPixelAudio.setChargeLoop(false);
      this.emitHud();
    } else if (this.phase === "paused") {
      this.phase = "fighting";
      this.emitHud();
    }
  }

  public trainingReset(): void {
    if (this.mode !== "training") return;
    const p1Sp = this.findSafeSpawn(0.45);
    const p2Sp = this.findSafeSpawn(0.55);
    this.player.hp = this.player.maxHp;
    this.player.ki = this.player.maxKi;
    this.player.x = p1Sp.x;
    this.player.y = p1Sp.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = 1;
    this.player.comboCount = 0;
    this.player.comboDamage = 0;
    this.addVfx("vanish", this.player.x, this.player.y - 45, 0.3, 1.0);
    const dummy = this.bots[0];
    if (dummy) {
      dummy.alive = true;
      dummy.hp = dummy.maxHp;
      dummy.ki = dummy.maxKi;
      dummy.x = p2Sp.x;
      dummy.y = p2Sp.y;
      dummy.vx = 0;
      dummy.vy = 0;
      dummy.facing = -1;
      dummy.state = "idle";
      this.addVfx("vanish", dummy.x, dummy.y - 45, 0.3, 1.0);
    }
    this.addFloat(this.player.x, this.player.y - 105, "DOJO RÉINITIALISÉ", "#38bdf8");
    dragonPixelAudio.playSfx("teleport", { volume: 0.6 });
    this.emitHud();
  }

  public setTrainingAiMode(mode: TrainingAiMode): void {
    this.trainingAiMode = mode;
    this.emitHud();
  }

  public trainingRefillKi(): void {
    if (this.mode !== "training") return;
    this.player.ki = this.player.maxKi;
    this.player.hp = this.player.maxHp;
    this.addVfx("electric_sparks", this.player.x, this.player.y - 44, 0.38, 1.15);
    this.addFloat(this.player.x, this.player.y - 102, "KI & PV 100% !", "#38bdf8");
    dragonPixelAudio.playSfx("charge_start", { volume: 0.65 });
    this.emitHud();
  }

  private spawnAfterimage(f: FighterEntity): void {
    this.afterimages.push({
      x: f.x,
      y: f.y,
      facing: f.facing,
      state: f.state,
      appearance: f.appearance,
      transformation: f.transformation,
      transformed: f.transformed,
      weapon: f.weapon,
      alpha: 0.45,
    });
    if (this.afterimages.length > 14) this.afterimages.shift();
  }

  private triggerAssist(p: FighterEntity, padSlot: number): void {
    if (!p.isPlayer || this.assistCooldown > 0 || this.activeAssist) return;
    const def = this.assistDef;
    const sx = Math.max(70, Math.min(this.map.width - 70, p.x - p.facing * 68));
    const sy = p.y;
    this.assistCooldown = this.assistMaxCooldown;
    this.activeAssist = {
      def,
      x: sx,
      y: sy,
      facing: p.facing,
      life: 0.95,
      fired: false,
      appearance: {
        ...DEFAULT_APPEARANCE,
        fighterName: def.name,
        hairStyle: def.hairStyle,
        hairColor: def.hairColor,
        topStyle: def.topStyle,
        topColor: def.topColor,
        bottomColor: def.topColor,
        backStyle: def.backStyle,
        backColor: def.backColor,
        auraColor: def.auraColor,
        kiBlastColor: def.auraColor,
      },
    };
    this.addVfx("vanish", sx, sy - 46, 0.28, 1.0, p.facing);
    this.addFloat(sx, sy - 115, `Z-ASSIST : ${def.attackName.toUpperCase()} !`, def.auraColor);
    dragonPixelAudio.playSfx("teleport", { volume: 0.72 });
    if (padSlot >= 0) sharedGamepadManager.rumble(110, 0.35, 0.55, padSlot);
  }

  private getTelemetry(): CombatTelemetry {
    return {
      maxCombo: this.maxComboAchieved,
      perfectParries: this.perfectParriesAchieved,
      bossId: this.bossDef?.id,
      waveReached: this.mode === "wave_survival" ? this.waveNumber : undefined,
      waveZeniEarned: this.mode === "wave_survival" ? this.waveZeniEarned : undefined,
    };
  }

  private pushFeed(msg: string): void {
    this.feed = [msg, ...this.feed].slice(0, 4);
  }

  private addVfx(
    kind: VfxBurst["kind"],
    x: number,
    y: number,
    duration = 0.3,
    scale = 1,
    facing: 1 | -1 = 1,
  ): void {
    this.vfxBursts.push({ kind, x, y, age: 0, duration, scale, facing });
  }

  private addFloat(x: number, y: number, text: string, color: string): void {
    // Anti-overlap vertical stacking for crisp readability during fast combos
    let adjustedY = y;
    for (const existing of this.floats) {
      if (Math.abs(existing.x - x) < 75 && Math.abs(existing.y - adjustedY) < 22) {
        adjustedY -= 22;
      }
    }
    this.floats.push({ x, y: adjustedY, vy: -52, text, color, life: 0.95 });
    if (this.floats.length > 26) this.floats.shift();
  }

  private shake(mag: number, duration: number): void {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private update(dt: number): void {
    const snap = sharedGamepadManager.getSnapshot();
    // In local_2p: if 2 pads connected -> Pad 0 = P1, Pad 1 = P2.
    // If only 1 pad connected -> Keyboard = P1, Pad 0 = P2!
    const p1PadSlot = this.mode === "local_2p" && snap.connectedCount === 1 ? -1 : 0;
    const p2PadSlot = this.mode === "local_2p" ? (snap.connectedCount >= 2 ? 1 : 0) : -1;

    const gp1 =
      p1PadSlot >= 0
        ? sharedGamepadManager.pollCombat(p1PadSlot, this.bindings.gamepad)
        : sharedGamepadManager.pollCombat(99, this.bindings.gamepad);
    const gp2 =
      p2PadSlot >= 0
        ? sharedGamepadManager.pollCombat(p2PadSlot, this.bindings.gamepad)
        : sharedGamepadManager.pollCombat(99, this.bindings.gamepad);

    if (gp1.anyActivity || gp2.anyActivity) dragonPixelAudio.unlock();
    if ((gp1.pausePressed || gp2.pausePressed) && (this.phase === "fighting" || this.phase === "paused")) {
      this.togglePause();
      return;
    }

    if (this.phase === "paused" || this.wavePendingChoices) {
      this.hudAccum += dt;
      if (this.hudAccum >= 0.12) {
        this.hudAccum = 0;
        this.emitHud();
      }
      return;
    }

    this.elapsed += dt;
    if (this.parryFlashTimer > 0) this.parryFlashTimer = Math.max(0, this.parryFlashTimer - dt);
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.assistCooldown > 0) this.assistCooldown = Math.max(0, this.assistCooldown - dt);
    if (this.playerFuryTimer > 0) this.playerFuryTimer = Math.max(0, this.playerFuryTimer - dt);
    if (this.waveKillChainTimer > 0) {
      this.waveKillChainTimer = Math.max(0, this.waveKillChainTimer - dt);
      if (this.waveKillChainTimer === 0) this.waveKillChain = 0;
    }
    if (this.worldAlertTimer > 0) {
      this.worldAlertTimer = Math.max(0, this.worldAlertTimer - dt);
      if (this.worldAlertTimer === 0) this.worldAlertBanner = null;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      dt *= 0.32;
    }

    if (this.arcadeBanner) {
      this.arcadeBanner.age += dt;
      if (this.arcadeBanner.age >= this.arcadeBanner.duration) {
        this.arcadeBanner = null;
      }
    }
    if (this.cutInBanner) {
      this.cutInBanner.age += dt;
      if (this.cutInBanner.age >= this.cutInBanner.duration) {
        this.cutInBanner = null;
      }
    }
    if (this.sonicRings.length > 0) {
      for (const sr of this.sonicRings) sr.life -= dt;
      this.sonicRings = this.sonicRings.filter((sr) => sr.life > 0);
    }
    if (this.craters.length > 0) {
      for (const cr of this.craters) cr.life -= dt;
      this.craters = this.craters.filter((cr) => cr.life > 0);
    }
    if (this.debris.length > 0) {
      for (const d of this.debris) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 980 * dt;
        d.life -= dt;
      }
      this.debris = this.debris.filter((d) => d.life > 0);
    }
    if (this.waveSpawnTelegraphs.length > 0) {
      for (const tg of this.waveSpawnTelegraphs) tg.life -= dt;
      this.waveSpawnTelegraphs = this.waveSpawnTelegraphs.filter((tg) => tg.life > 0);
    }
    if (this.impactZoomPulse > 0) {
      this.impactZoomPulse = Math.max(0, this.impactZoomPulse - dt * 0.45);
    }
    if (this.transformFlashTimer > 0) {
      this.transformFlashTimer = Math.max(0, this.transformFlashTimer - dt);
    }

    // Adaptive low-HP clutch BGM tempo ramp when player or boss drops below 25% HP
    if (this.phase === "fighting") {
      const playerLow = this.player.alive && this.player.hp / Math.max(1, this.player.maxHp) < 0.25;
      const bossLow = this.bots.some(
        (b) => b.alive && (b.isBoss || b.isWorldBoss) && b.hp / Math.max(1, b.maxHp) < 0.25,
      );
      dragonPixelAudio.setClutchTempo(playerLow || bossLow);
    } else {
      dragonPixelAudio.setClutchTempo(false);
    }

    if (this.phase === "ready") {
      this.readyTimer -= dt;
      this.koBanner = this.readyTimer > 0.45 ? "PRÉPARE-TOI..." : "COMBAT !";
      if (this.readyTimer <= 0) {
        this.phase = "fighting";
        this.koBanner = null;
        this.arcadeBanner = { frame: 0, age: 0, duration: 1.05 };
        dragonPixelAudio.playSfx("fight", { volume: 0.78 });
      }
      this.updatePhysics(this.player, dt);
      for (const b of this.bots) this.updatePhysics(b, dt);
      this.emitHud();
      return;
    }

    if (this.phase === "fighting") {
      if (this.mode !== "training" && this.mode !== "battle_royale" && this.mode !== "wave_survival") {
        this.timerSec = Math.max(0, this.timerSec - dt);
        if (this.timerSec <= 0) {
          this.finishMatch(this.player.hp >= (this.bots[0]?.hp ?? 0) ? "win" : "loss");
        }
      }

      // WOTU Wave Survival passive roguelite powers (Regen Aura, Lightning Field, Supply Crates)
      if (this.mode === "wave_survival" && this.player.alive) {
        const wMods = this.getWaveMods();
        if (wMods.passiveHpRegen > 0) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + wMods.passiveHpRegen * dt);
        }
        if (wMods.lightningPulseLevel > 0) {
          this.waveLightningTimer -= dt;
          if (this.waveLightningTimer <= 0) {
            this.waveLightningTimer = wMods.lightningIntervalSec;
            const near = this.closestAliveBot(this.player);
            if (near && Math.hypot(near.x - this.player.x, near.y - this.player.y) <= 360) {
              const dmg = this.player.force * (2.6 + wMods.lightningPulseLevel * 1.6);
              this.addVfx("electric_sparks", near.x, near.y - 46, 0.42, 1.35);
              this.lightningArcs.push({
                x1: this.player.x,
                y1: this.player.y - 44,
                x2: near.x,
                y2: near.y - 44,
                life: 0.22,
              });
              this.applyDamage(this.player, near, dmg, (near.x >= this.player.x ? 1 : -1) * 180, -140, false, false, "special");
            }
          }
        }
        // Supply Crate pickup by contact proximity (also breakable by melee/projectiles!)
        if (this.waveCrates.length > 0) {
          for (const cr of this.waveCrates.slice()) {
            if (Math.hypot(this.player.x - cr.x, this.player.y - cr.y) <= 52) {
              this.breakWaveCrate(cr.id);
            }
          }
        }
      }

    if (this.dialogueBanner) {
      this.dialogueBanner.timer -= dt;
      if (this.dialogueBanner.timer <= 0) this.dialogueBanner = null;
    }
    if (this.lastChaseTimer > 0) this.lastChaseTimer = Math.max(0, this.lastChaseTimer - dt);

    // Beam Clash interactive mash duel (#1)
    if (this.beamClashActive) {
      this.beamClashTimer -= dt;
      const mash =
        (this.input.light && !this.prevInput.light) ||
        (this.input.special && !this.prevInput.special) ||
        gp1.lightPressed ||
        gp1.specialPressed;
      if (mash) this.beamClashBalance = Math.min(1, this.beamClashBalance + 0.085);
      this.beamClashBalance = Math.max(0, this.beamClashBalance - dt * 0.22);
      if (this.beamClashTimer <= 0 || this.beamClashBalance >= 0.98 || this.beamClashBalance <= 0.02) {
        this.beamClashActive = false;
        const opp = this.closestAliveBot(this.player);
        if (this.beamClashBalance >= 0.5 && opp) {
          this.applyDamage(this.player, opp, this.player.force * 11, opp.facing * -520, -280, true, true, "ultimate");
          this.addVfx("mega_explosion", opp.x, opp.y - 44, 0.58, 1.85);
          this.spawnCrater(opp.x, opp.y, 56);
          this.spawnDebrisBurst(opp.x, opp.y, this.map.platformEdge, 14);
          this.addFloat(opp.x, opp.y - 125, "DUEL DE RAYONS GAGNÉ !", "#fde047");
        } else if (opp) {
          this.applyDamage(opp, this.player, opp.force * 9, this.player.facing * -460, -260, true, false, "ultimate");
          this.addVfx("mega_explosion", this.player.x, this.player.y - 44, 0.58, 1.85);
          this.spawnCrater(this.player.x, this.player.y, 56);
          this.spawnDebrisBurst(this.player.x, this.player.y, this.map.platformEdge, 14);
          this.addFloat(this.player.x, this.player.y - 125, "DUEL DE RAYONS PERDU !", "#fb7185");
        }
      }
      this.prevInput = { ...this.input };
      this.hudAccum += dt;
      if (this.hudAccum >= 0.06) {
        this.hudAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Telegraphed Boss AoE zones (#33)
    const nextAoes: typeof this.telegraphedAoes = [];
    for (const aoe of this.telegraphedAoes) {
      aoe.timer -= dt;
      if (aoe.timer <= 0) {
        this.addVfx("explosion", aoe.x, aoe.y, 0.5, 1.6);
        this.shake(10, 0.25);
        dragonPixelAudio.playSfx("explosion_mega", { volume: 0.8 });
        const owner = this.bots.find((b) => b.id === aoe.ownerId);
        if (owner && this.player.alive && Math.hypot(this.player.x - aoe.x, this.player.y - aoe.y) <= aoe.r + 24) {
          this.applyDamage(owner, this.player, aoe.dmg, (this.player.x >= aoe.x ? 1 : -1) * 340, -260, true, false, "ultimate");
        }
      } else {
        nextAoes.push(aoe);
      }
    }
    this.telegraphedAoes = nextAoes;

    // Gravity Drone Dodge mini-game (#57)
    if (this.mode === "gravity_training" && this.phase === "fighting") {
      for (const dr of this.gravityDrones) {
        dr.x += dr.vx * dt;
        dr.y += dr.vy * dt;
        if (dr.x < 80 || dr.x > this.map.width - 80) dr.vx *= -1;
        if (dr.y < 140 || dr.y > this.map.height - 160) dr.vy *= -1;
        if (this.player.alive && this.player.invulnTimer <= 0 && Math.hypot(dr.x - this.player.x, dr.y - (this.player.y - 44)) <= dr.r + 22) {
          this.player.hp = Math.max(0, this.player.hp - 18);
          this.player.invulnTimer = 0.7;
          this.addVfx("explosion", dr.x, dr.y, 0.35, 0.9);
          this.addFloat(this.player.x, this.player.y - 95, "DRONE -18", "#f43f5e");
          if (this.player.hp <= 0) this.finishMatch("loss");
        }
      }
      if (this.timerSec <= 0.1 && this.player.alive) {
        this.finishMatch("win");
      }
    }

    // Battle Royale Storm Ring, 7 Dragon Balls & KOTH Capture Zone (#41, #43, #47)
    if (this.mode === "battle_royale" && this.phase === "fighting") {
      this.stormRadiusPct = Math.max(24, this.stormRadiusPct - dt * 0.45);
      const halfSpan = (this.map.width * (this.stormRadiusPct / 100)) * 0.5;
      const cx = this.map.width * 0.5;
      if (Math.abs(this.player.x - cx) > halfSpan && this.player.alive) {
        this.player.hp = Math.max(1, this.player.hp - 4 * dt);
      }
      // Collect Dragon Balls (#43)
      const remBalls: typeof this.dragonBalls = [];
      for (const db of this.dragonBalls) {
        if (Math.hypot(this.player.x - db.x, this.player.y - 44 - db.y) <= 44) {
          this.dragonBallsCollected += 1;
          this.addVfx("hit", db.x, db.y, 0.35, 1.3);
          this.addFloat(db.x, db.y - 40, `DRAGON BALL (${this.dragonBallsCollected}/7)`, "#facc15");
          dragonPixelAudio.playSfx("buy", { volume: 0.75 });
          if (this.dragonBallsCollected >= 7) {
            this.dragonBallsCollected = 0;
            this.player.hp = this.player.maxHp;
            this.player.ki = this.player.maxKi;
            this.zeniBalance += 200;
            this.brTotalEarned += 200;
            this.worldAlertBanner = "VŒU DE SHENRON EXAUCÉ ! +100% PV/KI & +200 ZENI !";
            this.worldAlertTimer = 5;
            this.pushFeed(this.worldAlertBanner);
          }
          const nsp = this.findSafeSpawn(0.12 + Math.random() * 0.76);
          remBalls.push({ id: db.id + 10, x: nsp.x, y: nsp.y - 36 });
        } else {
          remBalls.push(db);
        }
      }
      this.dragonBalls = remBalls;

      // KOTH moving zone (#47)
      this.kothZone.timer -= dt;
      if (this.kothZone.timer <= 0) {
        const sp = this.findSafeSpawn(0.2 + Math.random() * 0.6);
        this.kothZone = { x: sp.x, y: sp.y - 50, r: 140, timer: 45, score: 0 };
      }
      if (Math.hypot(this.player.x - this.kothZone.x, this.player.y - 40 - this.kothZone.y) <= this.kothZone.r) {
        this.kothZone.score = Math.min(100, this.kothZone.score + dt * 16);
        if (this.kothZone.score >= 100) {
          this.kothZone.score = 0;
          this.zeniBalance += 35;
          this.brTotalEarned += 35;
          this.addFloat(this.player.x, this.player.y - 120, "ZONE CAPTUREE +35 ZENI !", "#34d399");
        }
      }
    }

    // Ki Rain mutator (#56)
    if (this.kiRainMode && this.phase === "fighting") {
      this.player.ki = Math.min(this.player.maxKi, this.player.ki + 18 * dt);
    }

    // Compact Replay Sampler (#58)
    this.replaySampleAccum += dt;
    if (this.phase === "fighting" && this.replaySampleAccum >= 0.25 && this.replayFrames.length < 240) {
      this.replaySampleAccum = 0;
      const opp = this.bots[0];
      this.replayFrames.push({
        t: Number(this.elapsed.toFixed(2)),
        p1x: Math.round(this.player.x),
        p1y: Math.round(this.player.y),
        p1s: this.player.state,
        p2x: Math.round(opp?.x ?? 0),
        p2y: Math.round(opp?.y ?? 0),
        p2s: opp?.state ?? "idle",
      });
    }

    // Dash trail particles decay (#17)
    this.dashTrails = this.dashTrails
      .map((tr) => ({ ...tr, life: tr.life - dt }))
      .filter((tr) => tr.life > 0);

    // Interactive Tutorial progression (#100)
    if (this.mode === "tutorial" && this.phase === "fighting") {
      const step = TUTORIAL_STEPS[this.tutorialStepIdx];
      if (step) {
        if (step.id === "move" && Math.abs(this.player.vx) > 80 && !this.player.onGround) {
          this.tutorialMovesDone.add("move");
        } else if (step.id === "charge" && this.player.state === "charge") {
          this.tutorialMovesDone.add("charge");
        } else if (step.id === "combo" && this.player.comboCount >= 3) {
          this.tutorialMovesDone.add("combo");
        } else if (step.id === "guard" && this.player.state === "guard") {
          this.tutorialMovesDone.add("guard");
        } else if (step.id === "transform" && this.player.transformed) {
          this.tutorialMovesDone.add("transform");
        }
        if (this.tutorialMovesDone.has(step.id)) {
          this.addFloat(this.player.x, this.player.y - 125, "ÉTAPE VALIDÉE !", "#22c55e");
          dragonPixelAudio.playSfx("level_up", { volume: 0.75 });
          this.tutorialStepIdx += 1;
          if (this.tutorialStepIdx >= TUTORIAL_STEPS.length) {
            this.finishMatch("win");
          }
        }
      }
    }

    if (this.mode === "battle_royale") {
      this.updateBrWorldEvents(dt);
    }

      this.applyControlledInput(this.player, dt, this.input, this.prevInput, gp1, p1PadSlot);
      if (this.mode === "local_2p" && this.bots[0]) {
        this.applyControlledInput(
          this.bots[0],
          dt,
          this.inputP2,
          this.prevInputP2,
          gp2,
          p2PadSlot,
        );
      } else {
        for (const bot of this.bots) {
          this.updateBot(bot, dt);
        }
      }

      // Cleanly manage continuous charge loop audio
      const anyoneCharging =
        this.player.state === "charge" ||
        (this.mode === "local_2p" && this.bots[0]?.state === "charge");
      dragonPixelAudio.setChargeLoop(anyoneCharging);
    } else {
      dragonPixelAudio.setChargeLoop(false);
    }

    this.updateFighterTimers(this.player, dt);
    this.updatePhysics(this.player, dt);
    for (const bot of this.bots) {
      this.updateFighterTimers(bot, dt);
      this.updatePhysics(bot, dt);
    }
    // Gentle anti-stacking separation between overlapping alive fighters
    const allAlive = [this.player, ...this.bots].filter((f) => f.alive);
    for (let i = 0; i < allAlive.length; i++) {
      const a = allAlive[i]!;
      for (let j = i + 1; j < allAlive.length; j++) {
        const b = allAlive[j]!;
        const dx = b.x - a.x;
        const dy = Math.abs(b.y - a.y);
        if (Math.abs(dx) < 26 && dy < 54) {
          const push = (26 - Math.abs(dx)) * 0.32;
          const dir = dx >= 0 ? 1 : -1;
          a.x = Math.max(36, Math.min(this.map.width - 36, a.x - dir * push));
          b.x = Math.max(36, Math.min(this.map.width - 36, b.x + dir * push));
        }
      }
    }
    this.updateProjectiles(dt);
    this.updateAssist(dt);
    this.updatePickups(dt);
    this.updateVfxAndFloats(dt);

    // Afterimage trail during Sprint Max or fast dash
    this.afterimageAccum += dt;
    if (this.afterimageAccum >= 0.055) {
      this.afterimageAccum = 0;
      if (this.player.alive && (this.player.state === "sprint" || Math.abs(this.player.vx) >= 420)) {
        this.spawnAfterimage(this.player);
      }
      for (const b of this.bots) {
        if (b.alive && (b.state === "sprint" || Math.abs(b.vx) >= 420)) {
          this.spawnAfterimage(b);
        }
      }
    }

    if (this.mode === "training" && this.bots[0] && this.bots[0].hp < this.bots[0].maxHp * 0.25) {
      this.bots[0].hp = this.bots[0].maxHp;
      this.addFloat(this.bots[0].x, this.bots[0].y - 90, "HP RECHARGÉS", "#22c55e");
    }

    // Smooth delayed HP damage trail (DBZ FighterZ red bar decay)
    const pHpPct = Math.max(0, Math.min(100, (this.player.hp / Math.max(1, this.player.maxHp)) * 100));
    if (pHpPct < this.playerHpTrailPct) {
      this.playerHpTrailPct = Math.max(pHpPct, this.playerHpTrailPct - dt * 28);
    } else {
      this.playerHpTrailPct = pHpPct;
    }
    const leadOpp = this.getTargetForPlayer();
    const oHpPct = leadOpp
      ? Math.max(0, Math.min(100, (leadOpp.hp / Math.max(1, leadOpp.maxHp)) * 100))
      : 0;
    if (oHpPct < this.oppHpTrailPct) {
      this.oppHpTrailPct = Math.max(oHpPct, this.oppHpTrailPct - dt * 28);
    } else {
      this.oppHpTrailPct = oHpPct;
    }

    this.prevInput = { ...this.input };
    this.prevInputP2 = { ...this.inputP2 };
    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private getTargetForPlayer(): FighterEntity | null {
    if (this.lockedTargetId) {
      const locked = this.bots.find((b) => b.id === this.lockedTargetId && b.alive);
      if (locked) return locked;
      this.lockedTargetId = null;
    }
    return this.closestAliveBot(this.player) ?? this.bots[0] ?? null;
  }

  private cyclePlayerTarget(): void {
    const alive = this.bots.filter((b) => b.alive && !b.isAlly);
    if (alive.length <= 1) return;
    const curIdx = alive.findIndex((b) => b.id === this.lockedTargetId);
    const next = alive[(curIdx + 1) % alive.length]!;
    this.lockedTargetId = next.id;
    this.player.facing = next.x >= this.player.x ? 1 : -1;
    this.addFloat(next.x, next.y - 110, `CIBLE : ${next.name}`, "#38bdf8");
  }

  private tryPerformVanish(p: FighterEntity, padSlot: number): boolean {
    const cost = this.mode === "wave_survival" && p.isPlayer ? this.getWaveMods().vanishCost : 8;
    if (p.ki < cost) {
      if (p.isPlayer) this.addFloat(p.x, p.y - 95, `Z-VANISH (${cost} KI)`, "#c084fc");
      return false;
    }
    const target = p.isPlayer ? this.getTargetForPlayer() : this.player;
    if (!target || !target.alive) return false;
    p.ki -= cost;
    p.stunTimer = 0;
    p.stateTimer = 0;
    p.heavyChargeTime = 0;
    p.bufferedAttack = null;
    p.state = "idle";
    this.addVfx("vanish", p.x, p.y - 45, 0.3, 1.1, p.facing);
    let vanishX = Math.max(64, Math.min(this.map.width - 64, target.x - target.facing * 74));
    if (Math.abs(vanishX - target.x) < 40) {
      vanishX = Math.max(64, Math.min(this.map.width - 64, target.x + target.facing * 74));
    }
    p.x = vanishX;
    p.y = target.y;
    p.facing = target.x >= p.x ? 1 : -1;
    p.vx = p.facing * 120;
    p.vy = 0;
    p.invulnTimer = 0.3;
    p.counterWindow = 0.35;
    this.spawnAfterimage(p);
    this.sonicRings.push({ x: p.x, y: p.y - 44, facing: p.facing, life: 0.28, maxLife: 0.28 });
    this.addVfx("vanish", p.x, p.y - 45, 0.32, 1.15, p.facing);
    this.addFloat(p.x, p.y - 110, "Z-VANISH !", "#c084fc");
    dragonPixelAudio.playSfx("teleport", { volume: 0.82 });
    if (padSlot >= 0) sharedGamepadManager.rumble(100, 0.4, 0.55, padSlot);

    // Wave Roguelite vanish_master shockwave on arrival!
    if (this.mode === "wave_survival" && p.isPlayer && (this.waveUpgradeStacks["vanish_master"] ?? 0) > 0) {
      this.addVfx("electric_sparks", p.x, p.y - 46, 0.36, 1.25);
      for (const b of this.bots) {
        if (b.alive && Math.hypot(b.x - p.x, b.y - p.y) <= 135) {
          this.applyDamage(p, b, p.force * 3.5, (b.x >= p.x ? 1 : -1) * 280, -180, false, false, "special");
        }
      }
    }
    return true;
  }

  private applyControlledInput(
    p: FighterEntity,
    dt: number,
    inp: InputState,
    prevInp: InputState,
    gp: ReturnType<typeof sharedGamepadManager.pollCombat>,
    padSlot: number,
  ): void {
    if (!p.alive || p.stunTimer > 0) {
      // Dedicated Z-Vanish counter while hit/stunned + Directional Tech Roll
      const vanishTry =
        (inp.vanish && !prevInp.vanish) ||
        gp.vanishPressed ||
        (inp.superDash && !prevInp.superDash) ||
        gp.superDashPressed;
      if (p.alive && p.state === "hit" && vanishTry) {
        this.tryPerformVanish(p, padSlot);
      } else if (p.alive && p.state === "hit" && p.onGround && ((inp.up && !prevInp.up) || gp.jumpPressed) && (inp.left || inp.right || gp.left || gp.right)) {
        const dir = inp.left || gp.left ? -1 : 1;
        p.stunTimer = 0;
        p.stateTimer = 0;
        p.state = "sprint";
        p.vx = dir * 480;
        p.invulnTimer = 0.35;
        this.addFloat(p.x, p.y - 95, "ROULADE !", "#38bdf8");
      } else if (p.alive && p.state === "hit" && !p.onGround && p.stateTimer <= 0.12 && ((inp.up && !prevInp.up) || gp.jumpPressed)) {
        // Air Recovery tech out of aerial hitstun
        p.stunTimer = 0;
        p.stateTimer = 0;
        p.state = "jump";
        p.vy = -340;
        p.invulnTimer = 0.24;
        this.addVfx("dash", p.x, p.y - 42, 0.22, 0.9, p.facing);
        this.addFloat(p.x, p.y - 98, "RÉTABLI !", "#38bdf8");
        dragonPixelAudio.playSfx("dash", { volume: 0.55 });
      }
      return;
    }
    if (p.lastHitConnectedTimer && p.lastHitConnectedTimer > 0) {
      p.lastHitConnectedTimer = Math.max(0, p.lastHitConnectedTimer - dt);
    }
    if (p.guardBufferTimer && p.guardBufferTimer > 0) {
      p.guardBufferTimer = Math.max(0, p.guardBufferTimer - dt);
    }
    const jp = (k: keyof InputState) => Boolean(inp[k] && !prevInp[k]);
    if (jp("guard") || gp.guardJustPressed) {
      p.guardBufferTimer = 0.11;
    }

    // DBFZ-style Jump Cancel out of Medium / Air Launcher / Heavy hits on contact!
    if (
      (p.state === "medium" || p.state === "heavy") &&
      p.stateTimer > 0 &&
      (p.lastHitConnectedTimer ?? 0) > 0 &&
      (jp("up") || gp.jumpPressed)
    ) {
      p.stateTimer = 0;
      p.lastHitConnectedTimer = 0;
      p.vy = -660;
      p.onGround = false;
      p.jumpsLeft = 1;
      p.state = "jump";
      this.addVfx("dash", p.x, p.y - 36, 0.22, 0.9, p.facing);
      this.addFloat(p.x, p.y - 104, "SAUT CANCEL !", "#38bdf8");
      dragonPixelAudio.playSfx("dash", { volume: 0.55, pitchBase: 1.15 });
    }
    if (p.isPlayer && (jp("targetSwitch") || gp.targetSwitchPressed)) {
      this.cyclePlayerTarget();
    }
    if (jp("vanish") || gp.vanishPressed) {
      if (this.tryPerformVanish(p, padSlot)) return;
    }
    // Guard Cancel Vanish: spend 12 Ki while holding Guard + Super Dash to escape pressure!
    if (p.state === "guard" && (jp("superDash") || gp.superDashPressed) && p.ki >= 12) {
      if (this.tryPerformVanish(p, padSlot)) return;
    }
    if (p.isPlayer) {
      this.aimX = gp.aimX;
      this.aimY = gp.aimY;
      this.ghostSamples.ticks += 1;
      if (inp.up || gp.up) this.ghostSamples.jumps += 1;
      if (inp.special || gp.specialPressed) this.ghostSamples.kis += 1;
      if (inp.guard || gp.guardHeld) this.ghostSamples.guards += 1;
      if (inp.light || inp.medium || inp.heavy) this.ghostSamples.attacks += 1;
      if (this.dummyRecording && this.dummyRecordedInputs.length < 360) {
        this.dummyRecordedInputs.push({
          left: inp.left || gp.left,
          right: inp.right || gp.right,
          light: Boolean(inp.light || gp.lightPressed),
          guard: Boolean(inp.guard || gp.guardHeld),
        });
      }
    }
    if (jp("tagSwap")) this.swapTeamMember();
    if (jp("taunt") || gp.tauntPressed) this.triggerQuickTaunt();

    // #10 Grab / Throw (Guard + Light or KeyG)
    if (jp("grab") || gp.grabPressed) {
      const target = p.isPlayer ? this.closestAliveBot(p) : this.player;
      if (target && target.alive && Math.hypot(target.x - p.x, target.y - p.y) <= 92) {
        p.state = "special";
        p.stateTimer = 0.32;
        p.stateDuration = 0.32;
        this.applyDamage(p, target, p.force * 4.5, p.facing * 490, -240, true, false, "heavy");
        this.addFloat(target.x, target.y - 115, "PROJECTION !", "#f59e0b");
        return;
      }
    }

    // #8 Charged Hold Heavy attack
    if (inp.heavy || gp.heavyHeld) {
      p.heavyChargeTime += dt;
    } else if (p.heavyChargeTime >= 0.38) {
      p.heavyChargeTime = 0;
      const target = p.isPlayer ? this.closestAliveBot(p) : this.player;
      p.state = "heavy";
      p.stateTimer = 0.34;
      p.stateDuration = 0.34;
      this.addVfx("explosion", p.x + p.facing * 52, p.y - 46, 0.3, 0.95);
      this.addFloat(p.x, p.y - 112, "FRAPPE CHARGÉE !", "#fde047");
      if (target && target.alive && Math.hypot(target.x - p.x, target.y - p.y) <= 135) {
        this.applyDamage(p, target, p.force * 7.2, p.facing * 520, -270, true, true, "heavy");
      }
      return;
    } else {
      p.heavyChargeTime = 0;
    }

    const left = inp.left || gp.left;
    const right = inp.right || gp.right;
    const up = inp.up || gp.up;
    const down = inp.down || gp.down;
    p.downHeld = down;
    const guardHeld = inp.guard || gp.guardHeld;
    const chargeHeld = inp.charge || gp.chargeHeld;

    if (gp.guardJustPressed) p.parryWindow = 0.22;

    if (jp("flyToggle") || gp.flyTogglePressed) {
      if (p.flying) p.flying = false;
      else if (p.ki >= 2) {
        p.flying = true;
        p.vy = -80;
        dragonPixelAudio.playSfx("fly", { volume: 0.65 });
      }
    }

    if (jp("sprintToggle")) {
      if (p.speedTier === 1) p.speedTier = 2;
      else if (p.speedTier === 2) p.speedTier = p.canMaxSprint ? 3 : 1;
      else p.speedTier = 1;
    } else if (gp.connected && Math.abs(gp.moveX) > 0.05) {
      if (Math.abs(gp.moveX) < 0.55) p.speedTier = 1;
      else if (gp.sprintHeld && p.canMaxSprint) p.speedTier = 3;
      else p.speedTier = 2;
    }

    if (jp("assist") || gp.assistPressed) {
      this.triggerAssist(p, padSlot);
    }

    if (jp("transform") || gp.transformPressed) {
      // #16 Multi-Stage Chainable Transformations (Stage 1 -> Stage 2 -> Stage 3 -> Base)
      const stages = p.isPlayer && this.multiTransformStages.length > 0
        ? [p.transformation, ...this.multiTransformStages]
        : [p.transformation];
      if (!p.transformed) {
        if (p.ki >= p.maxKi * 0.35) {
          p.transformed = true;
          p.transformStage = 1;
          p.ki = Math.max(0, p.ki - p.maxKi * 0.15);
          p.invulnTimer = Math.max(p.invulnTimer, 0.45);
          if (this.preferences.hitstopEnabled) this.hitstopTimer = 0.12;
          this.impactZoomPulse = 0.13;
          this.transformFlashTimer = 0.42;
          this.transformFlashColor = p.transformation.auraColor;
          this.addVfx("explosion", p.x, p.y - 52, 0.48, 1.35);
          this.addVfx("block_ring", p.x, p.y - 44, 0.38, 1.75);
          this.spawnCrater(p.x, p.y, 44);
          this.spawnDebrisBurst(p.x, p.y, p.transformation.auraColor, 14);
          // Defensive awakening shockwave pushes back crowding enemies
          for (const foe of this.opponentsOf(p)) {
            if (foe.alive && Math.hypot(foe.x - p.x, foe.y - p.y) <= 165) {
              const dir = foe.x >= p.x ? 1 : -1;
              foe.vx = dir * 420;
              foe.vy = -210;
            }
          }
          this.addFloat(p.x, p.y - 115, p.transformation.name.toUpperCase(), p.transformation.auraColor);
          this.shake(10, 0.26);
          dragonPixelAudio.playVoiceSfx("transform", { volume: 0.85, tone: p.appearance.voiceTone });
          if (padSlot >= 0) sharedGamepadManager.rumble(260, 0.55, 0.85, padSlot);
        } else {
          this.addFloat(p.x, p.y - 95, "KI INSUFFISANT (35%)", "#f97316");
        }
      } else if (p.transformStage < stages.length && p.ki >= p.maxKi * 0.4) {
        p.transformStage += 1;
        const nextStage = stages[p.transformStage - 1] ?? p.transformation;
        p.transformation = nextStage;
        p.ki = Math.max(0, p.ki - p.maxKi * 0.18);
        this.addVfx("explosion", p.x, p.y - 52, 0.5, 1.35);
        this.addFloat(p.x, p.y - 122, `STADE ${p.transformStage} : ${nextStage.name.toUpperCase()}`, nextStage.auraColor);
        this.shake(11, 0.26);
        dragonPixelAudio.playVoiceSfx("transform", { volume: 0.9, tone: p.appearance.voiceTone });
      } else {
        p.transformed = false;
        p.transformStage = 0;
      }
    }

    // #7 Ki Dash Cancel (works even during melee recovery!) + #3 Dragon Chase
    if ((jp("superDash") || gp.superDashPressed) && (p.stateTimer <= 0 || (p.stateTimer < 0.22 && (p.state === "light" || p.state === "medium" || p.state === "heavy")))) {
      const wasRecovery = p.stateTimer > 0;
      const target = p.isPlayer ? this.closestAliveBot(p) : this.player;
      if (target && target.alive) {
        if (wasRecovery && p.ki >= 6) {
          p.stateTimer = 0;
          this.addFloat(p.x, p.y - 102, "DASH CANCEL !", "#38bdf8");
        }
        if ((down || (left && target.x > p.x) || (right && target.x < p.x)) && p.ki >= 15) {
          p.ki -= 15;
          this.addVfx("vanish", p.x, p.y - 45, 0.25, 0.9, p.facing);
          const behindX = Math.max(60, Math.min(this.map.width - 60, target.x - target.facing * 72));
          p.x = behindX;
          p.y = target.y;
          p.facing = target.x >= p.x ? 1 : -1;
          p.vx = p.facing * 120;
          p.vy = 0;
          p.invulnTimer = 0.22;
          this.spawnAfterimage(p);
          this.addVfx("vanish", p.x, p.y - 45, 0.28, 1.0, p.facing);
          this.addFloat(p.x, p.y - 100, "TÉLÉPORTATION !", "#c084fc");
          dragonPixelAudio.playSfx("teleport", { volume: 0.8 });
          if (padSlot >= 0) sharedGamepadManager.rumble(90, 0.35, 0.45, padSlot);
        } else if (p.ki >= 6) {
          p.ki -= 6;
          const dx = target.x - p.x;
          const dy = target.y - p.y;
          const dist = Math.hypot(dx, dy) || 1;
          p.vx = (dx / dist) * 690;
          p.vy = (dy / dist) * 520;
          p.facing = dx >= 0 ? 1 : -1;
          p.flying = true;
          p.state = "sprint";
          p.stateTimer = 0.2;
          this.sonicRings.push({ x: p.x, y: p.y - 44, facing: p.facing, life: 0.26, maxLife: 0.26 });
          this.addVfx("dash", p.x, p.y - 45, 0.25, 1.0, p.facing);
          dragonPixelAudio.playSfx("dash", { volume: 0.75 });
          if (padSlot >= 0) sharedGamepadManager.rumble(70, 0.25, 0.35, padSlot);
        }
      }
    }

    const ult = jp("ultimate") || gp.ultimatePressed;
    const spec2 = jp("special2") || gp.special2Pressed;
    const spec = jp("special") || gp.specialPressed;
    const heavy = jp("heavy") || gp.heavyPressed;
    const med = jp("medium") || gp.mediumPressed;
    const light = jp("light") || gp.lightPressed;
    const forwardHeld = (p.facing === 1 && right) || (p.facing === -1 && left);

    // Responsive Attack Input Buffering (0.16s) + FighterZ Hit-Cancel chain (L -> M -> H -> S1/S2 -> U)
    if (ult) p.bufferedAttack = { action: "ultimate", timer: 0.16, up, down, forward: forwardHeld };
    else if (spec2) p.bufferedAttack = { action: "special2", timer: 0.15, up, down, forward: forwardHeld };
    else if (spec) p.bufferedAttack = { action: "special", timer: 0.15, up, down, forward: forwardHeld };
    else if (heavy) p.bufferedAttack = { action: "heavy", timer: 0.15, up, down, forward: forwardHeld };
    else if (med) p.bufferedAttack = { action: "medium", timer: 0.15, up, down, forward: forwardHeld };
    else if (light) p.bufferedAttack = { action: "light", timer: 0.14, up, down, forward: forwardHeld };

    const buf = p.bufferedAttack;
    if (buf) {
      const canChain =
        p.stateTimer <= 0 ||
        (p.state === "light" && p.stateTimer < 0.11 && buf.action !== "light") ||
        (p.state === "medium" &&
          p.stateTimer < 0.13 &&
          (buf.action === "heavy" || buf.action === "special" || buf.action === "special2" || buf.action === "ultimate")) ||
        (p.state === "heavy" &&
          p.stateTimer < 0.14 &&
          (buf.action === "special" || buf.action === "special2" || buf.action === "ultimate"));

      if (canChain) {
        p.bufferedAttack = null;
        // Smart auto-face closest nearby target on attack initiation
        const near = p.isPlayer ? this.getTargetForPlayer() : this.player;
        if (near && near.alive && Math.abs(near.x - p.x) < 280 && Math.abs(near.x - p.x) > 10) {
          if (!left && !right) {
            p.facing = near.x >= p.x ? 1 : -1;
          }
        }
        if (buf.action === "ultimate") {
          this.performUltimate(p, padSlot);
          return;
        }
        if (buf.action === "special2") {
          this.performSpecial(p, p.loadout.special2, padSlot);
          return;
        }
        if (buf.action === "special") {
          const chosenTech: SpecialTechId = buf.down ? p.loadout.special2 : p.loadout.special1;
          this.performSpecial(p, chosenTech, padSlot);
          return;
        }
        this.performMelee(p, buf.action, buf.up, buf.down, buf.forward);
        return;
      }
    }

    if (p.stateTimer > 0) return;

    if (guardHeld || (p.guardBufferTimer ?? 0) > 0) {
      if ((p.guardBufferTimer ?? 0) > 0) {
        p.parryWindow = 0.22;
        p.guardBufferTimer = 0;
      }
      p.state = "guard";
      p.vx *= 0.72;
      return;
    }

    if (chargeHeld) {
      if (p.state !== "charge") {
        dragonPixelAudio.playSfx("charge_start", { volume: 0.55, minGapMs: 450 });
      }
      p.state = "charge";
      p.vx *= 0.78;
      const regen = (9.5 + this.playerStats.kiRegenPerSec * 2.2) * dt;
      p.ki = Math.min(p.maxKi, p.ki + regen);
      return;
    }

    const speedMult =
      (p.transformed ? p.transformation.speedMultiplier : 1) *
      (this.mode === "wave_survival" && p.isPlayer ? this.getWaveMods().speedMul : 1);
    const weaponSpd = p.weapon !== "none" ? WEAPONS[p.weapon].speedBonus : 0;
    const baseMove =
      p.speedTier === 3 ? p.sprintSpeed : p.speedTier === 2 ? p.runSpeed : p.walkSpeed;
    const moveSpd = (baseMove + weaponSpd) * speedMult;
    const accel = p.onGround ? 18 : 11;

    if (left && !right) {
      p.vx += (-moveSpd - p.vx) * Math.min(1, accel * dt);
      p.facing = -1;
      p.state = p.flying ? "fly" : p.speedTier === 3 ? "sprint" : p.speedTier === 2 ? "run" : "walk";
    } else if (right && !left) {
      p.vx += (moveSpd - p.vx) * Math.min(1, accel * dt);
      p.facing = 1;
      p.state = p.flying ? "fly" : p.speedTier === 3 ? "sprint" : p.speedTier === 2 ? "run" : "walk";
    } else {
      p.vx *= p.onGround ? 0.72 : 0.9;
      if (Math.abs(p.vx) < 8) p.vx = 0;
      if (p.flying) p.state = "fly";
      else if (down && p.onGround) p.state = "crouch";
      else if (p.onGround) p.state = "idle";
      else p.state = p.vy < 0 ? "jump" : "fall";
    }

    // Coyote time + Jump Buffering + Double-Tap Midair Flight Toggle + Fast-Fall
    const jumpTrig = jp("up") || gp.jumpPressed;
    if (jumpTrig) p.jumpBufferTimer = 0.13;

    if (p.flying) {
      if (up || gp.jumpPressed) p.vy = -moveSpd * 0.88;
      else if (down) p.vy = moveSpd * 0.88;
      else p.vy *= 0.82;
    } else {
      const canGroundJump = p.onGround || p.coyoteTimer > 0;
      if (p.jumpBufferTimer > 0 && down && p.onGround) {
        // Intuitive Down + Jump drops cleanly through one-way platforms
        p.y += 6;
        p.onGround = false;
        p.vy = 120;
        p.jumpBufferTimer = 0;
      } else if (p.jumpBufferTimer > 0 && (canGroundJump || p.jumpsLeft > 0)) {
        p.vy = canGroundJump ? -660 : -590;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.jumpsLeft = canGroundJump ? 1 : Math.max(0, p.jumpsLeft - 1);
        p.state = "jump";
        if (canGroundJump) this.addVfx("dust_smoke", p.x, p.y - 6, 0.3, 0.75, p.facing);
        dragonPixelAudio.playSfx("dash", { volume: 0.4, pitchJitter: 0.08 });
      } else if (jumpTrig && !canGroundJump && p.jumpsLeft === 0 && p.ki >= 2) {
        // Intuitive DBZ double-jump-to-fly toggle without needing L3!
        p.flying = true;
        p.vy = -120;
        p.jumpBufferTimer = 0;
        this.addVfx("dash", p.x, p.y - 30, 0.24, 0.85, p.facing);
        dragonPixelAudio.playSfx("fly", { volume: 0.6 });
      }
      // Short-hop variable jump height when releasing jump early
      if (!up && !gp.up && p.vy < -300) {
        p.vy *= 0.72;
      }
      // Fast-fall in mid-air when pressing down
      if (down && !p.onGround && p.vy > -80) {
        p.vy = Math.max(p.vy + 1400 * dt, 580);
      }
    }
  }

  private performMelee(
    attacker: FighterEntity,
    tier: "light" | "medium" | "heavy",
    upHeld = false,
    downHeld = false,
    forwardHeld = false,
  ): void {
    const isDragonRush = tier === "heavy" && forwardHeld;
    const isMeteorSpike = tier === "heavy" && downHeld && !attacker.onGround;
    const isAirLauncher = tier === "medium" && upHeld;
    const wp = attacker.weapon !== "none" ? WEAPONS[attacker.weapon] : null;
    const range =
      (wp ? wp.range : 58) + (isDragonRush ? 34 : tier === "heavy" ? 18 : tier === "medium" ? 10 : 0);
    const speedFactor = attacker.weapon === "gants" ? 0.85 : 1;
    const duration = (tier === "light" ? 0.17 : tier === "medium" ? 0.24 : 0.34) * speedFactor;
    attacker.state = tier;
    attacker.stateTimer = duration;
    attacker.stateDuration = duration;

    if (tier === "light") {
      attacker.comboStep = attacker.comboWindow > 0 ? (attacker.comboStep + 1) % 3 : 0;
      attacker.comboWindow = 0.55;
      // Pistol unique trait: 3rd light hit fires a fast free micro-blast!
      if (attacker.weapon === "pistolet" && attacker.comboStep === 2) {
        this.projectiles.push({
          x: attacker.x + attacker.facing * 36,
          y: attacker.y - 44,
          vx: attacker.facing * 920,
          vy: 0,
          ownerId: attacker.id,
          color: attacker.appearance.kiBlastColor,
          radius: 10,
          damage: attacker.force * 2.2,
          life: 0.75,
          kind: "blast",
        });
        dragonPixelAudio.playSfx("kiblast", { volume: 0.45, pitchJitter: 0.12 });
      }
    }

    // Smash nearby WOTU Supply Crates with melee attacks!
    if (attacker.isPlayer && this.waveCrates.length > 0) {
      for (const cr of this.waveCrates.slice()) {
        if (Math.hypot(cr.x - (attacker.x + attacker.facing * 42), cr.y - attacker.y) <= range + 32) {
          this.breakWaveCrate(cr.id);
        }
      }
    }

    attacker.vx =
      attacker.facing * (isDragonRush ? 420 : tier === "heavy" ? 260 : tier === "medium" ? 190 : 125);
    if (isDragonRush) {
      this.spawnAfterimage(attacker);
      this.sonicRings.push({ x: attacker.x, y: attacker.y - 44, facing: attacker.facing, life: 0.28, maxLife: 0.28 });
      this.addVfx("dash", attacker.x, attacker.y - 46, 0.24, 1.15, attacker.facing);
    }
    dragonPixelAudio.playSfx(wp ? "swoosh" : "dash", { volume: 0.45, pitchJitter: 0.1 });

    const targets = this.opponentsOf(attacker);
    const mult =
      (attacker.transformed ? attacker.transformation.powerMultiplier : 1) *
      (attacker.isPlayer && this.playerFuryTimer > 0 ? 1.25 : 1) *
      (attacker.isPlayer && this.mode === "wave_survival" ? this.getWaveMods().meleeDmgMul : 1);
    const masteryBonus = 1 + attacker.weaponMasteryLevel * 0.08;
    const wpDmg = (wp ? wp.damageBonus : 0) + (attacker.isPlayer && wp ? this.weaponForgeBonus : 0);
    const tierMul = isDragonRush ? 2.55 : tier === "light" ? 1 : tier === "medium" ? 1.55 : 2.35;

    for (const target of targets) {
      if (!target.alive || target.invulnTimer > 0) continue;
      const dx = target.x - attacker.x;
      const dy = Math.abs(target.y - attacker.y);
      if (Math.sign(dx || attacker.facing) !== attacker.facing && Math.abs(dx) > 22) continue;
      if (Math.abs(dx) <= range && dy <= 76) {
        // Melee Heavy Clash when two heavies collide simultaneously!
        if (tier === "heavy" && target.state === "heavy" && target.stateTimer > 0.12) {
          attacker.vx = -attacker.facing * 320;
          target.vx = -target.facing * 320;
          attacker.ki = Math.min(attacker.maxKi, attacker.ki + 6);
          target.ki = Math.min(target.maxKi, target.ki + 6);
          this.hitstopTimer = 0.08;
          const mx = (attacker.x + target.x) * 0.5;
          const my = target.y - 48;
          this.addVfx("block_ring", mx, my, 0.34, 1.5);
          this.addFloat(mx, my - 56, "CLASH ! +6 KI", "#fde047");
          this.shake(8, 0.18);
          dragonPixelAudio.playSfx("block_strong", { volume: 0.85 });
          return;
        }

        let rawDmg = (attacker.force * 3.4 + wpDmg * 2.6) * tierMul * mult * masteryBonus;
        if (attacker.isPlayer && attacker.comboCount >= 2 && this.playerStats.comboDamageBonusPct > 0) {
          rawDmg *= 1 + this.playerStats.comboDamageBonusPct / 100;
        }
        const waveCritBonus =
          attacker.isPlayer && this.mode === "wave_survival" ? this.getWaveMods().critChanceBonus : 0;
        const isJustCounter = Boolean(attacker.counterWindow && attacker.counterWindow > 0);
        if (isJustCounter) {
          attacker.counterWindow = 0;
          rawDmg *= 1.3;
          this.addFloat(target.x, target.y - 128, "CONTRE ÉCLAIR !", "#fde047");
        }
        const isCrit = isJustCounter || (attacker.isPlayer && Math.random() < this.playerStats.critChance + waveCritBonus);
        if (isCrit && !isJustCounter) rawDmg *= 1.45;

        // Scythe unique trait: medium pull keeps targets inside combo range
        const scythePull = attacker.weapon === "faux" && tier === "medium";
        const knockX = scythePull
          ? -attacker.facing * 90
          : attacker.facing * (isDragonRush ? 320 : tier === "heavy" ? 410 : tier === "medium" ? 240 : 120);
        const knockY = isMeteorSpike
          ? 640
          : isDragonRush
            ? -490
            : isAirLauncher
              ? -510
              : tier === "medium" && downHeld
                ? 60
                : tier === "heavy"
                  ? -240
                  : -95;

        if (isMeteorSpike) {
          target.groundBounce = true;
          this.addFloat(target.x, target.y - 122, "MÉTÉORE !", "#fb923c");
        } else if (isAirLauncher) {
          this.addFloat(target.x, target.y - 118, "ENVOL !", "#38bdf8");
        } else if (isDragonRush) {
          this.addFloat(target.x, target.y - 122, "DRAGON RUSH !", "#facc15");
        }
        this.applyDamage(attacker, target, rawDmg, knockX, knockY, tier === "heavy", isCrit, tier);
      }
    }
  }

  private performSpecial(attacker: FighterEntity, tech: SpecialTechId, padSlot = -1): void {
    const cost =
      tech === "spirit_orb"
        ? 11
        : tech === "rift_wave" || tech === "ki_barrier"
          ? 10
          : tech === "fire_rush" || tech === "wolf_claws"
            ? 9
            : tech === "shuriken_seal"
              ? 7
              : 8;
    if (attacker.ki < cost) {
      if (attacker.isPlayer || attacker.isPlayer2) {
        this.addFloat(attacker.x, attacker.y - 95, `KI BAS (${cost})`, "#facc15");
      }
      return;
    }
    attacker.ki -= cost;
    attacker.state = "special";
    attacker.stateTimer = 0.28;
    attacker.stateDuration = 0.28;

    const wp = attacker.weapon !== "none" ? WEAPONS[attacker.weapon] : null;
    const waveMods = attacker.isPlayer && this.mode === "wave_survival" ? this.getWaveMods() : null;
    const mult =
      (attacker.transformed ? attacker.transformation.powerMultiplier : 1) *
      (waveMods ? waveMods.kiDmgMul : 1);
    const extraProj = waveMods ? waveMods.extraProjectiles : 0;
    const baseDmg = (attacker.force * 4.4 + (wp ? (wp.damageBonus + (attacker.isPlayer ? this.weaponForgeBonus : 0)) * 2 : 0)) * mult;

    if (tech === "fire_rush") {
      attacker.vx = attacker.facing * 720;
      attacker.invulnTimer = Math.max(attacker.invulnTimer, 0.24);
      this.spawnAfterimage(attacker);
      this.addVfx("explosion", attacker.x + attacker.facing * 42, attacker.y - 44, 0.36, 1.15, attacker.facing);
      this.addFloat(attacker.x, attacker.y - 110, "RUÉE INFERNALE !", "#f97316");
      for (const t of this.opponentsOf(attacker)) {
        if (!t.alive || t.invulnTimer > 0) continue;
        if (Math.hypot(t.x - attacker.x, t.y - attacker.y) <= 165) {
          this.applyDamage(attacker, t, baseDmg * 1.15, attacker.facing * 420, -210, false, false, "special");
        }
      }
      dragonPixelAudio.playSfx("explosion", { volume: 0.72 });
      if (padSlot >= 0) sharedGamepadManager.rumble(110, 0.4, 0.55, padSlot);
      return;
    }

    if (tech === "ki_barrier") {
      attacker.invulnTimer = Math.max(attacker.invulnTimer, 0.52);
      this.addVfx("ki_barrier", attacker.x, attacker.y - 44, 0.52, 1.25, attacker.facing);
      this.addFloat(attacker.x, attacker.y - 112, "BARRIÈRE DE KI !", "#38bdf8");
      for (const pr of this.projectiles) {
        if (pr.ownerId !== attacker.id && Math.hypot(pr.x - attacker.x, pr.y - (attacker.y - 44)) <= 135) {
          pr.ownerId = attacker.id;
          pr.vx = -pr.vx * 1.25;
          pr.vy = -pr.vy * 1.25;
          pr.life = Math.max(pr.life, 1.4);
        }
      }
      for (const t of this.opponentsOf(attacker)) {
        if (!t.alive || t.invulnTimer > 0) continue;
        if (Math.hypot(t.x - attacker.x, t.y - attacker.y) <= 135) {
          const dir = t.x >= attacker.x ? 1 : -1;
          this.applyDamage(attacker, t, baseDmg * 0.9, dir * 460, -240, true, false, "special");
        }
      }
      dragonPixelAudio.playSfx("block_strong", { volume: 0.8 });
      if (padSlot >= 0) sharedGamepadManager.rumble(100, 0.35, 0.5, padSlot);
      return;
    }

    if (tech === "wolf_claws") {
      attacker.vx = attacker.facing * 420;
      this.addVfx("wolf_claws", attacker.x + attacker.facing * 56, attacker.y - 46, 0.34, 1.25, attacker.facing);
      this.addFloat(attacker.x, attacker.y - 110, "GRIFFES DU LOUP !", "#a855f7");
      for (const t of this.opponentsOf(attacker)) {
        if (!t.alive || t.invulnTimer > 0) continue;
        const dx = t.x - attacker.x;
        if (Math.sign(dx || attacker.facing) === attacker.facing && Math.abs(dx) <= 145 && Math.abs(t.y - attacker.y) <= 84) {
          this.applyDamage(attacker, t, baseDmg * 1.18, attacker.facing * 350, -220, false, true, "special");
        }
      }
      dragonPixelAudio.playSfx("hit_sword", { volume: 0.78 });
      if (padSlot >= 0) sharedGamepadManager.rumble(100, 0.35, 0.45, padSlot);
      return;
    }

    if (tech === "ki_volley") {
      const count = 3 + extraProj;
      for (let i = 0; i < count; i++) {
        const offset = i - (count - 1) / 2;
        this.projectiles.push({
          x: attacker.x + attacker.facing * (36 + i * 14),
          y: attacker.y - 44 + offset * 14,
          vx: attacker.facing * 680,
          vy: offset * 32,
          ownerId: attacker.id,
          color: attacker.appearance.kiBlastColor,
          radius: 13,
          damage: baseDmg * 0.48,
          life: 1.9,
          kind: "blast",
        });
      }
    } else if (tech === "shuriken_seal") {
      for (let i = 0; i < 1 + extraProj; i++) {
        this.projectiles.push({
          x: attacker.x + attacker.facing * (42 + i * 16),
          y: attacker.y - 46 + (i === 0 ? 0 : (i % 2 === 0 ? 18 : -18)),
          vx: attacker.facing * 900,
          vy: 0,
          ownerId: attacker.id,
          color: attacker.appearance.kiBlastColor,
          radius: 14,
          damage: baseDmg * 0.95,
          life: 2.0,
          kind: "shuriken",
        });
      }
    } else if (tech === "rift_wave") {
      for (let i = 0; i < 1 + extraProj; i++) {
        this.projectiles.push({
          x: attacker.x + attacker.facing * (46 + i * 18),
          y: attacker.y - 46 + (i === 0 ? 0 : (i % 2 === 0 ? 22 : -22)),
          vx: attacker.facing * 600,
          vy: 0,
          ownerId: attacker.id,
          color: attacker.appearance.kiBlastColor,
          radius: 24,
          damage: baseDmg * 1.15,
          life: 2.1,
          guardBreak: true,
          kind: "wave",
        });
      }
    } else {
      // spirit_orb: homing Dragon Heroes Spirit Ball
      for (let i = 0; i < 1 + extraProj; i++) {
        this.projectiles.push({
          x: attacker.x + attacker.facing * 48,
          y: attacker.y - 52 - i * 24,
          vx: attacker.facing * 420,
          vy: -20 - i * 25,
          ownerId: attacker.id,
          color: attacker.appearance.kiBlastColor,
          radius: 26,
          damage: baseDmg * 1.25,
          life: 3.1,
          homing: true,
          kind: "orb",
        });
      }
    }

    dragonPixelAudio.playSfx("kiblast", { volume: 0.65, pitchJitter: 0.06 });
    if (padSlot >= 0) sharedGamepadManager.rumble(80, 0.3, 0.4, padSlot);
  }

  private performUltimate(attacker: FighterEntity, padSlot = -1): void {
    const waveMods = attacker.isPlayer && this.mode === "wave_survival" ? this.getWaveMods() : null;
    const cost = Math.max(10, Math.round(Math.max(15, attacker.maxKi * 0.45) * (waveMods ? waveMods.ultCostMul : 1)));
    if (attacker.ki < cost) {
      if (attacker.isPlayer || attacker.isPlayer2) {
        this.addFloat(attacker.x, attacker.y - 95, `ULTIME : ${cost} KI`, "#f43f5e");
      }
      return;
    }
    attacker.ki -= cost;
    attacker.state = "ultimate";
    attacker.stateTimer = 0.52;
    attacker.stateDuration = 0.52;
    const mult =
      (attacker.transformed ? attacker.transformation.powerMultiplier : 1) *
      (waveMods ? waveMods.ultDmgMul : 1);
    const dmg = attacker.force * 10.5 * mult * (1 + attacker.weaponMasteryLevel * 0.06);
    const col = attacker.transformed ? attacker.transformation.auraColor : attacker.appearance.kiBlastColor;
    const ult = attacker.loadout.ultimate;
    const ultLabel =
      ult === "dragon_fist"
        ? "POING DU DRAGON !"
        : ult === "super_nova"
          ? "SUPER NOVA !"
          : ult === "thunder_storm"
            ? "TEMPÊTE MÉTÉORE !"
            : "RAYON HYPER KI !";
    this.cutInBanner = {
      title: ultLabel,
      subtitle: `${attacker.name.toUpperCase()} · TECHNIQUE ULTIME`,
      accentColor: col,
      portraitUrl: attacker.portraitUrl,
      age: 0,
      duration: 1.05,
    };

    if (ult === "dragon_fist") {
      attacker.vx = attacker.facing * 860;
      attacker.invulnTimer = Math.max(attacker.invulnTimer, 0.55);
      this.spawnAfterimage(attacker);
      this.sonicRings.push({ x: attacker.x, y: attacker.y - 46, facing: attacker.facing, life: 0.34, maxLife: 0.34 });
      this.addVfx("dragon_fist", attacker.x + attacker.facing * 72, attacker.y - 48, 0.62, 1.35, attacker.facing);
      this.addVfx("mega_explosion", attacker.x + attacker.facing * 96, attacker.y - 48, 0.56, 1.15, attacker.facing);
      this.addFloat(attacker.x, attacker.y - 122, "POING DU DRAGON !", "#fde047");
      for (const t of this.opponentsOf(attacker)) {
        if (!t.alive || t.invulnTimer > 0) continue;
        if (Math.hypot(t.x - attacker.x, t.y - attacker.y) <= 270) {
          this.applyDamage(attacker, t, dmg * 1.28, attacker.facing * 620, -340, true, true, "ultimate");
        }
      }
      this.shake(14, 0.34);
      dragonPixelAudio.playSfx("explosion_mega", { volume: 0.9 });
      if (padSlot >= 0) sharedGamepadManager.rumble(340, 0.75, 1.0, padSlot);
      return;
    }

    if (ult === "super_nova") {
      this.projectiles.push({
        x: attacker.x + attacker.facing * 60,
        y: attacker.y - 58,
        vx: attacker.facing * 440,
        vy: 0,
        ownerId: attacker.id,
        color: col,
        radius: 46,
        damage: dmg * 1.15,
        life: 2.1,
        homing: true,
        guardBreak: true,
        kind: "orb",
      });
      this.addFloat(attacker.x, attacker.y - 115, "SUPER NOVA !", "#fde047");
    } else if (ult === "thunder_storm") {
      for (let i = -2; i <= 2; i++) {
        this.projectiles.push({
          x: attacker.x + attacker.facing * 48,
          y: attacker.y - 48,
          originX: attacker.x + attacker.facing * 24,
          originY: attacker.y - 48,
          vx: attacker.facing * 760,
          vy: i * 95,
          ownerId: attacker.id,
          color: col,
          radius: 18,
          damage: dmg * 0.36,
          life: 1.4,
          guardBreak: true,
          kind: "beam",
        });
      }
      this.addFloat(attacker.x, attacker.y - 115, "TEMPÊTE MÉTÉORE !", "#fde047");
    } else {
      this.projectiles.push({
        x: attacker.x + attacker.facing * 54,
        y: attacker.y - 48,
        originX: attacker.x + attacker.facing * 26,
        originY: attacker.y - 48,
        vx: attacker.facing * 840,
        vy: 0,
        ownerId: attacker.id,
        color: col,
        radius: 32,
        damage: dmg,
        life: 1.4,
        guardBreak: true,
        kind: "beam",
      });
      dragonPixelAudio.playSfx("beam_charge", { volume: 0.6 });
      this.addFloat(attacker.x, attacker.y - 115, "RAYON HYPER KI !", "#fde047");
    }

    this.shake(10, 0.28);
    dragonPixelAudio.playSfx("beam", { volume: 0.85 });
    if (padSlot >= 0) sharedGamepadManager.rumble(320, 0.65, 0.95, padSlot);
  }

  private opponentsOf(attacker: FighterEntity): FighterEntity[] {
    if (attacker.isPlayer) return this.bots;
    if (this.mode === "battle_royale") {
      return [this.player, ...this.bots.filter((b) => b.id !== attacker.id)];
    }
    return [this.player];
  }

  private applyDamage(
    attacker: FighterEntity,
    target: FighterEntity,
    amount: number,
    knockX: number,
    knockY: number,
    guardBreak: boolean,
    isCrit: boolean,
    tier: "light" | "medium" | "heavy" | "special" | "ultimate",
  ): void {
    if (target.state === "guard" && target.parryWindow > 0 && tier !== "ultimate") {
      const bonusKi = target.isPlayer ? this.playerStats.parryBonusKi : 12;
      target.ki = Math.min(target.maxKi, target.ki + bonusKi);
      target.parryWindow = 0;
      target.counterWindow = 0.28;
      attacker.stunTimer = 0.65;
      attacker.state = "hit";
      attacker.stateTimer = 0.45;
      attacker.vx = -attacker.facing * 240;
      if (target.isPlayer) {
        this.parryFlashTimer = 0.35;
        this.perfectParriesAchieved += 1;
        sharedGamepadManager.rumble(140, 0.4, 0.8, 0);
      }
      this.hitstopTimer = 0.06;
      this.addVfx("block_ring", target.x + target.facing * 14, target.y - 48, 0.32, 1.35);
      this.addFloat(target.x, target.y - 108, `PARADE PARFAITE +${bonusKi} KI`, "#22c55e");
      dragonPixelAudio.playSfx("block_strong", { volume: 0.85 });
      return;
    }

    if (target.state === "guard" && !guardBreak) {
      // #4 Guard Break stamina gauge
      target.guardStamina = Math.max(0, target.guardStamina - (tier === "heavy" ? 36 : tier === "special" ? 28 : 16));
      if (target.guardStamina <= 0) {
        target.guardStamina = 100;
        target.stunTimer = 1.25;
        target.state = "hit";
        target.stateTimer = 0.85;
        this.addVfx("explosion", target.x, target.y - 48, 0.4, 1.2);
        this.addFloat(target.x, target.y - 116, "GARDE BRISÉE !", "#f43f5e");
        this.shake(10, 0.24);
        dragonPixelAudio.playSfx("explosion", { volume: 0.8 });
        return;
      }
      const chip = Math.max(1, Math.round(amount * 0.2));
      target.hp = Math.max(1, target.hp - chip);
      target.vx = knockX * 0.35;
      this.addVfx("hit", target.x, target.y - 48, 0.2, 0.75);
      this.addFloat(target.x, target.y - 84, `BLOQUÉ -${chip}`, "#38bdf8");
      dragonPixelAudio.playSfx("block", { volume: 0.65, pitchJitter: 0.06 });
      if (target.isPlayer) sharedGamepadManager.rumble(55, 0.25, 0.25, 0);
      return;
    }

    // #35 Anti-Spam Adaptive AI at aiLevel >= 8
    if (attacker.isPlayer && !target.isPlayer && target.aiLevel >= 8) {
      this.recentPlayerMoves.push(tier);
      if (this.recentPlayerMoves.length > 4) this.recentPlayerMoves.shift();
      const repeated =
        this.recentPlayerMoves.length >= 3 &&
        this.recentPlayerMoves.slice(-3).every((m) => m === tier);
      if (repeated && Math.random() < 0.45 && tier !== "ultimate") {
        target.ki = Math.min(target.maxKi, target.ki + 10);
        target.x = Math.max(60, Math.min(this.map.width - 60, attacker.x - attacker.facing * 70));
        this.addVfx("vanish", target.x, target.y - 46, 0.25, 1.0, target.facing);
        this.addFloat(target.x, target.y - 112, "CONTRE ADAPTATIF !", "#e879f9");
        return;
      }
    }

    let scaledAmount = amount * this.damageScale;
    // Progressive combo proration in competitive duels so long combos stay fair & dynamic
    if (
      (this.mode === "pvp" || this.mode === "local_2p" || this.mode === "tournament" || this.mode === "balanced_pvp") &&
      attacker.comboCount >= 2 &&
      tier !== "ultimate"
    ) {
      scaledAmount *= Math.max(0.38, 1 - (attacker.comboCount - 1) * 0.08);
    }
    if (this.mode === "wave_survival") {
      const wMods = this.getWaveMods();
      if (attacker.isPlayer && attacker.hp < attacker.maxHp * 0.5 && wMods.lowHpBerserkMul > 1) {
        scaledAmount *= wMods.lowHpBerserkMul;
      }
      if (attacker.isPlayer && (target.isBoss || target.superArmor)) {
        scaledAmount *= wMods.bossDmgMul;
      }
      if (target.isPlayer) {
        scaledAmount *= wMods.damageTakenMul;
      }
    }
    const dmg = Math.max(1, Math.round(scaledAmount));
    if (this.mode === "training" && attacker.isPlayer) {
      this.dojoLastHitDmg = dmg;
    }
    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 0.14;
    if (attacker.isPlayer && this.mode === "wave_survival") {
      const ls = this.getWaveMods().lifestealPct;
      if (ls > 0) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.max(1, Math.round(dmg * ls)));
      }
    }
    const resistsFlinch = Boolean(target.superArmor && tier === "light" && target.hp > 0);
    if (!resistsFlinch) {
      target.state = target.hp <= 0 ? "ko" : "hit";
      target.stateTimer = target.hp <= 0 ? 1.5 : 0.24;
      target.heavyChargeTime = 0;
      target.bufferedAttack = null;
      target.vx = knockX;
      target.vy = knockY;
      target.onGround = false;
    } else {
      target.vx = knockX * 0.25;
    }
    if (attacker.toxicTouch && target.isPlayer && target.hp > 0) {
      target.statusEffect = "burn";
      target.statusTimer = 2.6;
    }

    // #3 Dragon Chase trigger window after heavy knockback
    if (attacker.isPlayer && tier === "heavy" && target.hp > 0) {
      this.lastChaseTargetId = target.id;
      this.lastChaseTimer = 0.9;
    }

    // #9 Elemental status application on specials/ultimates
    if ((tier === "special" || tier === "ultimate") && target.hp > 0) {
      const aura = attacker.appearance.auraStyle;
      const st: ElementalStatus =
        aura.includes("flame") || aura.includes("super")
          ? "burn"
          : aura.includes("lightning") || aura.includes("pulse")
            ? "shock"
            : "slow";
      target.statusEffect = st;
      target.statusTimer = ELEMENTAL_STATUS_DEFS[st].durationSec;
    }

    attacker.comboCount += 1;
    attacker.comboDamage += dmg;
    attacker.comboWindow = 1.25;
    attacker.lastHitConnectedTimer = 0.3;
    if (attacker.isPlayer && attacker.comboCount > this.maxComboAchieved) {
      this.maxComboAchieved = attacker.comboCount;
    }
    if (attacker.isPlayer) {
      if (attacker.comboCount === 5) {
        this.addFloat(attacker.x, attacker.y - 122, "SUPER COMBO !", "#38bdf8");
      } else if (attacker.comboCount === 8) {
        this.addFloat(attacker.x, attacker.y - 122, "HYPER COMBO !", "#facc15");
      } else if (attacker.comboCount === 12) {
        this.addFloat(attacker.x, attacker.y - 122, "LÉGENDAIRE !", "#f43f5e");
      }
    }
    attacker.ki = Math.min(attacker.maxKi, attacker.ki + (tier === "light" ? 3 : 5));

    // Boss Raid Phase 2 Rage trigger at <= 50% HP!
    if (target.isBoss && target.bossPhase === 1 && target.hp > 0 && target.hp <= target.maxHp * 0.5) {
      target.bossPhase = 2;
      target.transformed = true;
      target.ki = target.maxKi;
      target.invulnTimer = 0.8;
      this.addVfx("explosion", target.x, target.y - 50, 0.55, 1.6);
      this.cutInBanner = {
        title: `${target.name.toUpperCase()} — RAGE !`,
        subtitle: "PHASE 2 ACTIVÉE · PUISSANCE MAXIMALE",
        accentColor: "#f43f5e",
        portraitUrl: target.portraitUrl,
        age: 0,
        duration: 1.35,
      };
      this.addFloat(target.x, target.y - 125, "PHASE 2 : RAGE !", "#f43f5e");
      this.pushFeed(`${target.name} déchaîne sa Phase 2 !`);
      this.shake(12, 0.35);
      dragonPixelAudio.playSfx("transform", { volume: 0.9 });
      sharedGamepadManager.rumble(320, 0.7, 0.95, 0);
    }

    const hitX = (attacker.x + target.x) * 0.5;
    const hitY = target.y - 48;
    if (tier === "ultimate" || tier === "heavy") {
      this.addVfx(tier === "ultimate" ? "mega_explosion" : "explosion", target.x, hitY, 0.45, tier === "ultimate" ? 1.25 : 0.85);
      if (this.preferences.hitstopEnabled) {
        this.hitstopTimer = tier === "ultimate" ? 0.085 : 0.05;
      }
      this.impactZoomPulse = Math.max(this.impactZoomPulse, tier === "ultimate" ? 0.1 : 0.045);
      this.shake(tier === "ultimate" ? 11 : 6, 0.2);
    } else {
      if (isCrit && this.preferences.hitstopEnabled) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.028);
        this.impactZoomPulse = Math.max(this.impactZoomPulse, 0.03);
      }
      this.addVfx("hit", hitX, hitY, 0.24, isCrit ? 1.25 : 0.95);
    }
    if (target.hp <= 0) {
      this.impactZoomPulse = 0.14;
    }

    if (guardBreak && target.state === "hit") {
      this.addFloat(target.x, target.y - 110, "BRISE-GARDE !", "#f43f5e");
    }
    this.addFloat(
      target.x,
      target.y - 88,
      isCrit ? `CRIT -${dmg} !` : `-${dmg}`,
      isCrit ? "#fde047" : target.isPlayer ? "#fb7185" : "#f97316",
    );

    const sfx =
      tier === "ultimate"
        ? "explosion_mega"
        : attacker.weapon === "epee" || attacker.weapon === "katana" || attacker.weapon === "faux"
          ? "hit_sword"
          : tier === "heavy"
            ? "hit_heavy"
            : tier === "medium"
              ? "hit_medium"
              : "hit_light";
    const comboPitchBoost = 1 + Math.min(0.24, attacker.comboCount * 0.025);
    dragonPixelAudio.playSfx(sfx, { volume: 0.72, pitchBase: comboPitchBoost, pitchJitter: 0.05 });

    if (attacker.isPlayer || target.isPlayer) {
      sharedGamepadManager.rumble(
        tier === "ultimate" ? 280 : tier === "heavy" ? 140 : 65,
        tier === "light" ? 0.2 : 0.5,
        tier === "ultimate" ? 0.95 : tier === "heavy" ? 0.7 : 0.3,
        0,
      );
    }

    if (target.hp <= 0) {
      this.handleKo(attacker, target);
    }
  }

  private handleKo(attacker: FighterEntity, victim: FighterEntity): void {
    victim.alive = false;
    victim.state = "ko";
    if (victim.isBoss || this.mode === "pvp" || this.mode === "tournament") {
      this.slowMoTimer = 0.28;
    }
    this.addVfx("mega_explosion", victim.x, victim.y - 45, 0.55, 1.4);
    this.shake(12, 0.35);
    dragonPixelAudio.playSfx("ko", { volume: 0.9 });
    sharedGamepadManager.rumble(420, 0.8, 1.0, 0);

    // #49 Kill Feed push
    this.killFeed.unshift({ killer: attacker.name, victim: victim.name, move: attacker.state.toUpperCase() });
    if (this.killFeed.length > 5) this.killFeed.length = 5;

    if (victim.isPlayer) {
      if (this.mode === "team_tag") {
        const cur = this.teamTagRoster[this.teamTagActiveIdx];
        if (cur) cur.hp = 0;
        const aliveNext = this.teamTagRoster.findIndex((m) => m.hp > 0);
        if (aliveNext >= 0) {
          this.swapTeamMember();
          victim.alive = true;
          victim.state = "idle";
          return;
        }
        this.finishMatch("loss");
        return;
      }
      if (
        this.mode === "pvp" ||
        this.mode === "wave_survival" ||
        this.mode === "boss_raid" ||
        this.mode === "tournament" ||
        this.mode === "local_2p" ||
        this.mode === "survival_tower" ||
        this.mode === "story_campaign" ||
        this.mode === "time_attack" ||
        this.mode === "chaos_weekly" ||
        this.mode === "gravity_training" ||
        this.mode === "coop_raid" ||
        this.mode === "balanced_pvp"
      ) {
        this.finishMatch("loss");
      } else if (this.mode === "battle_royale") {
        this.phase = "defeat";
        this.koBanner = `ÉLIMINÉ — SÉRIE MAX : ${this.brStreak}`;
        this.pushFeed(`Tu es tombé après ${this.brStreak} K.O. (+${this.brTotalEarned} Zeni)`);
      } else {
        victim.alive = true;
        victim.hp = victim.maxHp;
        victim.x = 240;
        victim.y = 380;
        victim.invulnTimer = 1.0;
      }
      return;
    }

    if (this.mode === "wave_survival") {
      const wMods = this.getWaveMods();
      this.waveKillChain = this.waveKillChainTimer > 0 ? this.waveKillChain + 1 : 1;
      this.waveKillChainTimer = 3.5;
      const chainMul = this.waveKillChain >= 4 ? 2.0 : this.waveKillChain >= 2 ? 1.5 : 1.0;
      const killScore = Math.round((victim.isBoss ? 500 * this.waveNumber : 100 * this.waveNumber) * chainMul);
      const killZeni = Math.round((victim.isBoss ? 80 : 12) * wMods.zeniMul * chainMul);
      this.waveScore += killScore;
      this.waveZeniEarned += killZeni;
      this.zeniBalance += killZeni;
      this.addFloat(
        victim.x,
        victim.y - 102,
        chainMul > 1 ? `CHAÎNE x${chainMul} · +${killZeni} ZENI` : `+${killZeni} ZENI`,
        chainMul > 1 ? "#38bdf8" : "#fde047",
      );

      const remaining = this.bots.filter((b) => b.alive).length;
      if (remaining === 0) {
        const isBossClear = this.waveNumber % 5 === 0;
        const clearBonus = Math.round((45 + this.waveNumber * 20) * (isBossClear ? 2 : 1) * wMods.zeniMul);
        this.waveZeniEarned += clearBonus;
        this.zeniBalance += clearBonus;
        if (isBossClear) this.waveRerollsLeft += 1;
        const breathHeal = Math.round(this.player.maxHp * 0.12);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + breathHeal);
        this.worldAlertBanner = `VAGUE ${this.waveNumber} NETTOYÉE ! +${clearBonus} ZENI · +${breathHeal} PV`;
        this.worldAlertTimer = 4.2;
        this.pushFeed(this.worldAlertBanner);
        dragonPixelAudio.playSfx("wave_clear", { volume: 0.85 });
        const choices = rollWaveUpgradeChoices(
          this.waveNumber,
          this.waveUpgradeStacks,
          3,
          this.player.hp / Math.max(1, this.player.maxHp),
        );
        if (choices.length > 0) {
          this.wavePendingChoices = choices;
          this.clearAllInputs();
        } else {
          this.spawnWave(this.waveNumber + 1);
        }
        this.emitHud();
      }
      return;
    }

    if (this.mode === "survival_tower") {
      this.towerFloor += 1;
      this.zeniBalance += 75;
      const sp = this.findSafeSpawn(0.75);
      victim.alive = true;
      victim.maxHp = Math.round(victim.maxHp * 1.12);
      victim.hp = victim.maxHp;
      victim.force = Number((victim.force * 1.06).toFixed(2));
      victim.x = sp.x;
      victim.y = sp.y;
      victim.state = "idle";
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.25);
      this.addFloat(this.player.x, this.player.y - 120, `ÉTAGE ${this.towerFloor} ! (+25% PV)`, "#fde047");
      this.pushFeed(`Tour des Guerriers — Étage ${this.towerFloor} atteint !`);
      return;
    }

    if (this.mode === "time_attack") {
      this.timeAttackKillsLeft = Math.max(0, this.timeAttackKillsLeft - 1);
      if (this.timeAttackKillsLeft <= 0) {
        this.finishMatch("win");
        return;
      }
      const sp = this.findSafeSpawn(0.25 + Math.random() * 0.55);
      victim.alive = true;
      victim.hp = victim.maxHp;
      victim.x = sp.x;
      victim.y = sp.y;
      victim.state = "idle";
      this.addFloat(victim.x, victim.y - 110, `RESTANTS : ${this.timeAttackKillsLeft}`, "#38bdf8");
      return;
    }

    if (
      this.mode === "pvp" ||
      this.mode === "boss_raid" ||
      this.mode === "tournament" ||
      this.mode === "local_2p" ||
      this.mode === "story_campaign" ||
      this.mode === "chaos_weekly" ||
      this.mode === "team_tag" ||
      this.mode === "coop_raid" ||
      this.mode === "balanced_pvp"
    ) {
      this.finishMatch("win");
    } else if (this.mode === "battle_royale") {
      if (victim.isWorldBoss) {
        if (attacker.isPlayer) {
          this.zeniBalance += BR_WORLD_BOSS_REWARD_ZENI;
          this.brTotalEarned += BR_WORLD_BOSS_REWARD_ZENI;
          this.worldAlertBanner = `WORLD BOSS ${victim.name} VAINCU ! +${BR_WORLD_BOSS_REWARD_ZENI} ZENI · +${BR_WORLD_BOSS_REWARD_XP} XP`;
          this.worldAlertTimer = 5;
          this.pushFeed(this.worldAlertBanner);
          this.addFloat(
            victim.x,
            victim.y - 125,
            `+${BR_WORLD_BOSS_REWARD_ZENI} ZENI · +${BR_WORLD_BOSS_REWARD_XP} XP`,
            "#fde047",
          );
          this.callbacks.onBrEventKill?.(
            "world_boss_kill",
            victim.name,
            BR_WORLD_BOSS_REWARD_ZENI,
            BR_WORLD_BOSS_REWARD_XP,
            this.getTelemetry(),
          );
        }
        this.bots = this.bots.filter((b) => b.id !== victim.id);
        this.worldBossTimer = 52;
        return;
      }

      if (victim.isMinion) {
        if (attacker.isPlayer) {
          this.zeniBalance += BR_MINION_REWARD_ZENI;
          this.brTotalEarned += BR_MINION_REWARD_ZENI;
          this.pushFeed(
            `Sbire éliminé (${victim.name}) : +${BR_MINION_REWARD_ZENI} Zeni · +${BR_MINION_REWARD_XP} XP`,
          );
          this.addFloat(
            victim.x,
            victim.y - 102,
            `+${BR_MINION_REWARD_ZENI} ZENI · +${BR_MINION_REWARD_XP} XP`,
            "#38bdf8",
          );
          this.callbacks.onBrEventKill?.(
            "minion_kill",
            victim.name,
            BR_MINION_REWARD_ZENI,
            BR_MINION_REWARD_XP,
            this.getTelemetry(),
          );
        }
        this.bots = this.bots.filter((b) => b.id !== victim.id);
        return;
      }

      if (attacker.isPlayer) {
        this.brStreak += 1;
        const reward = battleRoyaleKillReward(this.brStreak);
        this.brTotalEarned += reward;
        this.zeniBalance += reward;
        this.pushFeed(`K.O. sur ${victim.name} ! Série x${this.brStreak} (+${reward} Zeni)`);
        this.addFloat(victim.x, victim.y - 110, `+${reward} ZENI`, "#fde047");
        this.callbacks.onBrKill(this.brStreak, reward, victim.name, this.getTelemetry());
      }
      victim.respawnTimer = 2.8;
    }
  }

  private finishMatch(result: "win" | "loss"): void {
    if (this.matchSettled) return;
    this.matchSettled = true;
    dragonPixelAudio.setChargeLoop(false);
    this.phase = result === "win" ? "victory" : "defeat";
    const isPerfectWin = result === "win" && this.player.hp >= this.player.maxHp * 0.99;
    this.arcadeBanner = {
      frame: result === "win" ? (isPerfectWin ? 3 : 1) : 2,
      age: 0,
      duration: 2.6,
    };
    if (this.mode === "local_2p") {
      this.koBanner = result === "win" ? "VICTOIRE JOUEUR 1 !" : "VICTOIRE JOUEUR 2 !";
    } else if (this.mode === "wave_survival") {
      this.koBanner = `VAGUE ${this.waveNumber} ATTEINTE · +${this.waveZeniEarned} ZENI`;
    } else {
      this.koBanner = result === "win" ? "VICTOIRE K.O. !" : "DÉFAITE...";
    }
    const opp = this.bots[0]?.name ?? "Rival";
    this.callbacks.onMatchEnd(result, opp, this.getTelemetry());
    this.emitHud();
  }

  private closestAliveBot(from: FighterEntity): FighterEntity | null {
    let best: FighterEntity | null = null;
    let bestDist = Infinity;
    for (const b of this.bots) {
      if (!b.alive) continue;
      const d = Math.hypot(b.x - from.x, b.y - from.y);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  private closestOpponent(bot: FighterEntity): FighterEntity | null {
    const candidates = this.opponentsOf(bot).filter((f) => f.alive);
    let best: FighterEntity | null = null;
    let bestDist = Infinity;
    for (const c of candidates) {
      const d = Math.hypot(c.x - bot.x, c.y - bot.y);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  private updateBot(bot: FighterEntity, dt: number): void {
    if (!bot.alive) {
      if (this.mode === "battle_royale" && bot.respawnTimer > 0) {
        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) {
          const sp = this.findSafeSpawn(0.2 + Math.random() * 0.6);
          bot.alive = true;
          bot.hp = bot.maxHp;
          bot.ki = bot.maxKi * 0.6;
          bot.x = sp.x;
          bot.y = sp.y;
          bot.vx = 0;
          bot.vy = 0;
          bot.invulnTimer = 1.2;
          bot.state = "idle";
          bot.aiComboQueue = [];
          this.addVfx("vanish", bot.x, bot.y - 45, 0.35, 1.0);
        }
      }
      return;
    }
    if (this.mode === "training") {
      if (this.trainingAiMode === "dummy") {
        bot.vx *= 0.8;
        if (bot.stateTimer <= 0) bot.state = "idle";
        return;
      }
      if (this.trainingAiMode === "guard") {
        bot.facing = this.player.x >= bot.x ? 1 : -1;
        bot.vx *= 0.75;
        bot.state = "guard";
        return;
      }
      if (this.trainingAiMode === "counter") {
        bot.facing = this.player.x >= bot.x ? 1 : -1;
        const distP = Math.hypot(this.player.x - bot.x, this.player.y - bot.y);
        if (this.player.state === "light" || this.player.state === "medium" || this.player.state === "heavy") {
          bot.state = "guard";
          bot.vx *= 0.5;
          bot.aiTimer = 0.22;
          return;
        }
        if (bot.aiTimer > 0 && distP < 110) {
          bot.aiTimer -= dt;
          if (bot.aiTimer <= 0) {
            this.performMelee(bot, "heavy");
            return;
          }
        }
        bot.vx *= 0.8;
        if (bot.stateTimer <= 0) bot.state = "idle";
        return;
      }
    }
    if (bot.stunTimer > 0 || bot.stateTimer > 0) return;

    const target = this.closestOpponent(bot);
    if (!target) return;
    bot.downHeld = false;

    const isRageBoss = Boolean(bot.isBoss && bot.bossPhase === 2);
    const isBerserkRage = bot.mobId === "zberserk" && bot.hp < bot.maxHp * 0.5;
    // Intelligence level 1..10 drives reaction speed, defense, combo length & platform awareness
    const iq = Math.max(1, Math.min(10, bot.aiLevel + (isRageBoss ? 2 : 0)));
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = Math.hypot(dx, dy);
    bot.facing = dx >= 0 ? 1 : -1;

    // Anti-pillar stuck detection: jump cleanly over blocking terrain
    if (bot.aiAction === "approach" && Math.abs(dx) > 90 && Math.abs(bot.vx) < 18 && bot.onGround) {
      bot.stuckTimer = (bot.stuckTimer ?? 0) + dt;
      if (bot.stuckTimer >= 0.32) {
        bot.stuckTimer = 0;
        bot.vy = -660;
        bot.onGround = false;
        bot.jumpsLeft = 1;
      }
    } else {
      bot.stuckTimer = 0;
    }

    // Reaper spectral short-blink behind player at mid range
    if (bot.mobId === "reaper" && dist > 180 && dist < 380 && bot.aiTimer <= 0.04 && Math.random() < 0.25) {
      bot.x = Math.max(64, Math.min(this.map.width - 64, target.x - target.facing * 72));
      bot.y = target.y;
      bot.facing = target.x >= bot.x ? 1 : -1;
      this.addVfx("vanish", bot.x, bot.y - 44, 0.28, 1.0, bot.facing);
      dragonPixelAudio.playSfx("teleport", { volume: 0.55 });
    }

    // Apply distinct AI personality bias (aggressive / zoner / counter / guardian / opportunist)
    const pStyle = bot.personality;
    if (pStyle === "zoner" && dist < 210 && bot.ki >= 10 && Math.random() < dt * 2.4) {
      bot.aiAction = "retreat";
      this.performSpecial(bot, bot.loadout.special1);
      return;
    }
    if (pStyle === "guardian" && dist < 110 && (target.state === "light" || target.state === "medium" || target.state === "heavy") && Math.random() < dt * 5) {
      bot.state = "guard";
      bot.parryWindow = 0.22;
      return;
    }
    if (isBerserkRage) {
      bot.runSpeed = Math.max(bot.runSpeed, 390);
    }

    // 1. Hazard Avoidance & Battle Royale Storm Convergence
    if (this.mode === "battle_royale") {
      const halfSpan = (this.map.width * (this.stormRadiusPct / 100)) * 0.48;
      const cx = this.map.width * 0.5;
      if (Math.abs(bot.x - cx) > halfSpan) {
        bot.facing = bot.x < cx ? 1 : -1;
        bot.vx = bot.facing * bot.runSpeed * 1.15;
        bot.state = bot.onGround ? "run" : "jump";
        return;
      }
    }
    if (this.map.hazardType && this.map.hazardY && bot.y > this.map.hazardY - 125) {
      const centerDir: 1 | -1 = bot.x < this.map.width * 0.5 ? 1 : -1;
      bot.vx = centerDir * bot.runSpeed * 1.15;
      if (bot.jumpsLeft > 0 && bot.vy > -180) {
        bot.vy = -660;
        bot.jumpsLeft -= 1;
        bot.onGround = false;
      } else if (bot.ki > 3) {
        bot.flying = true;
        bot.vy = -340;
      }
      bot.state = bot.flying ? "fly" : "jump";
      return;
    }

    // 1b. Smart Bot Heal Pickup Priority when low HP (< 40%)
    if (bot.hp < bot.maxHp * 0.4 && this.pickups.length > 0 && iq >= 5) {
      const healPk = this.pickups.find((pk) => pk.kind === "heal");
      if (healPk && Math.hypot(healPk.x - bot.x, healPk.y - bot.y) < 380) {
        bot.facing = healPk.x >= bot.x ? 1 : -1;
        bot.vx = bot.facing * bot.runSpeed * 1.1;
        if (healPk.y < bot.y - 60 && bot.onGround) {
          bot.vy = -650;
          bot.onGround = false;
        }
        bot.state = bot.onGround ? "run" : "jump";
        return;
      }
    }

    // 2. Incoming Projectile Threat Reaction (scales with iq >= 4)
    if (iq >= 4) {
      const threat = this.projectiles.find((pr) => {
        if (pr.ownerId === bot.id) return false;
        const pdx = bot.x - pr.x;
        const pdy = Math.abs(bot.y - 44 - pr.y);
        return Math.sign(pr.vx || 1) === Math.sign(pdx || 1) && Math.abs(pdx) < 160 + iq * 12 && pdy < 68;
      });
      if (threat && Math.random() < iq * 0.085) {
        if (!threat.guardBreak && Math.random() < 0.6) {
          bot.state = "guard";
          bot.vx *= 0.4;
          if (iq >= 7) bot.parryWindow = 0.2;
          bot.aiTimer = 0.16;
          return;
        }
        if (bot.onGround) {
          bot.vy = -650;
          bot.onGround = false;
          bot.jumpsLeft = 1;
          return;
        }
      }
    }

    // 3. Execute queued combo follow-up cleanly when in melee range!
    if (bot.aiComboQueue.length > 0 && dist < 115 && Math.abs(dy) < 82) {
      const nextMove = bot.aiComboQueue.shift()!;
      if (nextMove === "special") {
        this.performSpecial(bot, isRageBoss ? bot.loadout.special2 : bot.loadout.special1);
      } else {
        this.performMelee(bot, nextMove);
      }
      return;
    } else if (dist > 150) {
      bot.aiComboQueue = [];
    }

    // 4. Tactical Decision Tick (faster & smarter at higher iq)
    bot.aiTimer -= dt;
    if (bot.aiTimer <= 0) {
      const minTick = Math.max(0.08, 0.42 - iq * 0.032);
      bot.aiTimer = minTick + Math.random() * Math.max(0.08, 0.34 - iq * 0.024);
      const r = Math.random();

      // Strategic Transformation
      if (!bot.isBoss && !bot.transformed && bot.hp < bot.maxHp * 0.62 && bot.ki >= bot.maxKi * 0.38 && iq >= 4) {
        bot.transformed = true;
        this.addVfx("explosion", bot.x, bot.y - 50, 0.38, 0.95);
        dragonPixelAudio.playSfx("transform", { volume: 0.55 });
      }

      // Punish stunned or charging enemy with Ultimate or Super Dash
      if ((target.stunTimer > 0.15 || target.state === "charge") && iq >= 6) {
        if (bot.ki >= Math.max(15, bot.maxKi * 0.45) && dist < 520) {
          bot.aiAction = "ultimate";
        } else if (dist > 140 && dist < 440 && bot.ki >= 8) {
          bot.aiAction = "super_dash";
        } else {
          bot.aiAction = "combo_burst";
        }
      } else if (dist < 96 && Math.abs(dy) < 76) {
        // Squad Melee Token Limit in Wave Survival (max 2 simultaneous melee attackers)
        const meleeBusy =
          this.mode === "wave_survival"
            ? this.bots.filter(
                (b) =>
                  b.id !== bot.id &&
                  b.alive &&
                  (b.state === "light" || b.state === "medium" || b.state === "heavy"),
              ).length
            : 0;
        if (this.mode === "wave_survival" && !bot.isBoss && meleeBusy >= 2) {
          bot.aiAction = "retreat";
        } else {
          // Close quarters: guard enemy attacks, or launch multi-hit combos!
          const enemyAttacking =
            target.state === "light" || target.state === "medium" || target.state === "heavy";
          if (enemyAttacking && r < iq * 0.075) {
            bot.aiAction = "guard";
            if (iq >= 7) bot.parryWindow = 0.2;
          } else if (r < 0.22 + iq * 0.045) {
            bot.aiAction = "combo_burst";
          } else if (r < 0.68) {
            bot.aiAction = "medium";
          } else if (r < 0.88) {
            bot.aiAction = "heavy";
          } else {
            bot.aiAction = "retreat";
          }
        }
      } else if (dist < 460) {
        if (bot.jumpsOften && bot.onGround && r < 0.4) {
          bot.vy = -660;
          bot.onGround = false;
          bot.aiAction = "approach";
        } else if (bot.ki < bot.maxKi * 0.25 && dist > 260 && r < 0.45) {
          bot.aiAction = "charge";
        } else if ((bot.rangedAttack || r < 0.34 + iq * 0.02) && bot.ki >= 10) {
          bot.aiAction = "special";
        } else if (iq >= 5 && dist > 210 && bot.ki >= 12 && r < 0.56) {
          bot.aiAction = "super_dash";
        } else {
          bot.aiAction = "approach";
        }
      } else {
        if (bot.ki >= Math.max(15, bot.maxKi * 0.48) && Math.abs(dy) < 95 && r < 0.16 + iq * 0.03) {
          bot.aiAction = "ultimate";
        } else if (bot.ki < bot.maxKi * 0.4 && r < 0.32) {
          bot.aiAction = "charge";
        } else {
          bot.aiAction = "approach";
        }
      }
    }

    // 5. Execute chosen action
    if (bot.aiAction === "combo_burst") {
      if (iq >= 8) {
        bot.aiComboQueue = bot.ki >= 10 ? ["light", "medium", "heavy", "special"] : ["light", "medium", "heavy"];
      } else if (iq >= 5) {
        bot.aiComboQueue = ["medium", "heavy"];
      } else {
        bot.aiComboQueue = ["medium"];
      }
      this.performMelee(bot, "light");
      bot.aiAction = "approach";
    } else if (bot.aiAction === "super_dash") {
      const len = Math.max(1, dist);
      bot.vx = (dx / len) * 680;
      bot.vy = ((dy - 10) / len) * 420;
      bot.ki = Math.max(0, bot.ki - 4);
      bot.state = "sprint";
      this.spawnAfterimage(bot);
      this.addVfx("dash", bot.x, bot.y - 44, 0.24, 1.0, bot.facing);
      dragonPixelAudio.playSfx("dash", { volume: 0.45 });
      bot.aiAction = "approach";
    } else if (bot.aiAction === "light") {
      this.performMelee(bot, "light");
      bot.aiAction = "approach";
    } else if (bot.aiAction === "medium") {
      this.performMelee(bot, "medium");
      bot.aiAction = "approach";
    } else if (bot.aiAction === "heavy") {
      this.performMelee(bot, "heavy");
      bot.aiAction = "approach";
    } else if (bot.aiAction === "special") {
      this.performSpecial(bot, isRageBoss || Math.random() < 0.45 ? bot.loadout.special2 : bot.loadout.special1);
      bot.aiAction = "approach";
    } else if (bot.aiAction === "ultimate") {
      this.performUltimate(bot);
      bot.aiAction = "approach";
    } else if (bot.aiAction === "guard") {
      bot.state = "guard";
      bot.vx *= 0.72;
    } else if (bot.aiAction === "charge") {
      bot.state = "charge";
      bot.vx *= 0.75;
      bot.ki = Math.min(bot.maxKi, bot.ki + (10 + iq * 0.8) * dt);
    } else if (bot.aiAction === "retreat") {
      bot.vx = -bot.facing * bot.runSpeed * 0.95;
      bot.state = bot.onGround ? "run" : "jump";
    } else {
      // Smart Platform Navigation toward target!
      const speedMul = (isRageBoss ? 1.2 : bot.transformed ? 1.12 : 0.88) + iq * 0.025;
      bot.vx = bot.facing * bot.runSpeed * speedMul;
      bot.state = bot.onGround ? "run" : bot.flying ? "fly" : "jump";

      // Target is higher -> jump, double-jump, or fly up!
      if (dy < -75) {
        if (bot.onGround) {
          bot.vy = -650;
          bot.onGround = false;
          bot.jumpsLeft = 1;
        } else if (bot.jumpsLeft > 0 && bot.vy > -40 && iq >= 4) {
          bot.vy = -610;
          bot.jumpsLeft -= 1;
        } else if (iq >= 6 && bot.ki > 12 && dy < -180) {
          bot.flying = true;
          bot.vy = -300;
        }
      } else if (dy > 95 && bot.onGround && iq >= 4) {
        // Target is below -> drop through one-way platform cleanly!
        bot.downHeld = true;
        bot.flying = false;
      } else if (bot.flying && Math.abs(dy) < 55) {
        bot.flying = false;
      }
    }
  }

  private updateBrWorldEvents(dt: number): void {
    // Periodic Minion wave spawn (small enemies granting Zeni + XP)
    const activeMinions = this.bots.filter((b) => b.isMinion && b.alive).length;
    if (activeMinions < 2) {
      this.minionSpawnTimer -= dt;
      if (this.minionSpawnTimer <= 0) {
        this.minionSpawnTimer = 15 + Math.random() * 6;
        const tpl =
          BR_MINION_TEMPLATES[Math.floor(Math.random() * BR_MINION_TEMPLATES.length)]!;
        const spawnX = 160 + Math.random() * (this.map.width - 320);
        const minionStats: ComputedStats = {
          ...this.playerStats,
          hp: Math.max(45, Math.round(this.playerStats.hp * 0.45)),
          force: Number(Math.max(1.2, this.playerStats.force * 0.55).toFixed(2)),
        };
        const minion = this.makeFighter({
          id: `minion_${Date.now()}_${Math.floor(Math.random() * 999)}`,
          isPlayer: false,
          isMinion: true,
          name: tpl.name,
          x: spawnX,
          y: 160,
          facing: spawnX > this.player.x ? -1 : 1,
          stats: minionStats,
          appearance: {
            ...DEFAULT_APPEARANCE,
            fighterName: tpl.name,
            skinColor: tpl.skinColor,
            hairStyle: tpl.hairStyle,
            hairColor: tpl.hairColor,
            topStyle: tpl.topStyle,
            topColor: tpl.topColor,
            bottomColor: tpl.topColor,
            auraColor: tpl.auraColor,
            kiBlastColor: tpl.auraColor,
          },
          transformation: DEFAULT_TRANSFORMATION,
          weapon: "none",
          weaponMasteryLevel: 0,
          loadout: DEFAULT_LOADOUT,
        });
        minion.invulnTimer = 0.6;
        this.bots.push(minion);
        this.addVfx("vanish", spawnX, 140, 0.35, 1.0);
        this.addFloat(spawnX, 110, `SBIRE : ${tpl.name.toUpperCase()}`, "#38bdf8");
        this.pushFeed(`Un ${tpl.name} apparaît ! Bats-le pour +${BR_MINION_REWARD_ZENI} Zeni & +${BR_MINION_REWARD_XP} XP.`);
      }
    }

    // Periodic World Boss spawn in Battle Royale server
    const hasWorldBoss = this.bots.some((b) => b.isWorldBoss && b.alive);
    if (!hasWorldBoss) {
      this.worldBossTimer -= dt;
      if (this.worldBossTimer <= 0) {
        this.worldBossTimer = 55;
        const bossDef = BOSS_RAIDS[this.worldBossSeq % BOSS_RAIDS.length]!;
        this.worldBossSeq += 1;
        const spawnX = this.player.x > this.map.width * 0.5 ? 240 : this.map.width - 240;
        const wbStats: ComputedStats = {
          ...this.playerStats,
          hp: Math.round(this.playerStats.hp * 2.1),
          force: Number((this.playerStats.force * 1.18).toFixed(2)),
        };
        const wb = this.makeFighter({
          id: `world_boss_${this.worldBossSeq}`,
          isPlayer: false,
          isBoss: true,
          isWorldBoss: true,
          bossTitle: bossDef.title,
          bossPhase: 1,
          name: bossDef.name,
          portraitUrl: RIVAL_PORTRAITS[bossDef.portraitKey].face,
          x: spawnX,
          y: 200,
          facing: spawnX > this.player.x ? -1 : 1,
          stats: wbStats,
          appearance: {
            ...DEFAULT_APPEARANCE,
            fighterName: bossDef.name,
            hairStyle: bossDef.hairStyle,
            hairColor: bossDef.hairColor,
            topStyle: bossDef.topStyle,
            topColor: bossDef.topColor,
            bottomColor: bossDef.topColor,
            backStyle: bossDef.backStyle,
            backColor: bossDef.backColor,
            auraColor: bossDef.auraColor,
            kiBlastColor: bossDef.auraColor,
          },
          transformation: {
            ...DEFAULT_TRANSFORMATION,
            name: "RAGE PHASE 2",
            auraColor: "#f43f5e",
            hairColor: "#fde047",
            powerMultiplier: 1.35,
            speedMultiplier: 1.2,
          },
          weapon: bossDef.weapon,
          weaponMasteryLevel: 2,
          loadout: {
            special1: "rift_wave",
            special2: "spirit_orb",
            ultimate: "super_nova",
            assistId: "dark_neff",
          },
        });
        wb.invulnTimer = 0.9;
        this.bots.push(wb);
        this.addVfx("explosion", spawnX, 180, 0.55, 1.7);
        this.shake(11, 0.35);
        this.worldAlertBanner = `WORLD BOSS : ${bossDef.name.toUpperCase()} (${bossDef.title}) — +${BR_WORLD_BOSS_REWARD_ZENI} ZENI & +${BR_WORLD_BOSS_REWARD_XP} XP !`;
        this.worldAlertTimer = 5.5;
        this.pushFeed(this.worldAlertBanner);
        dragonPixelAudio.playSfx("transform", { volume: 0.9 });
      }
    }
  }

  private updateFighterTimers(f: FighterEntity, dt: number): void {
    if (f.coyoteTimer > 0) f.coyoteTimer = Math.max(0, f.coyoteTimer - dt);
    if (f.jumpBufferTimer > 0) f.jumpBufferTimer = Math.max(0, f.jumpBufferTimer - dt);
    if (f.bufferedAttack) {
      f.bufferedAttack.timer -= dt;
      if (f.bufferedAttack.timer <= 0) f.bufferedAttack = null;
    }
    if (f.stateTimer > 0) {
      f.stateTimer = Math.max(0, f.stateTimer - dt);
      if (f.stateTimer === 0 && f.alive) f.state = f.onGround ? "idle" : "fall";
    }
    if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.parryWindow > 0) f.parryWindow = Math.max(0, f.parryWindow - dt);
    if (f.counterWindow && f.counterWindow > 0) f.counterWindow = Math.max(0, f.counterWindow - dt);
    if (f.stunTimer > 0) f.stunTimer = Math.max(0, f.stunTimer - dt);
    if (f.comboWindow > 0) {
      f.comboWindow = Math.max(0, f.comboWindow - dt);
      if (f.comboWindow === 0) {
        f.comboCount = 0;
        f.comboDamage = 0;
      }
    }

    if (f.portalCooldown > 0) f.portalCooldown = Math.max(0, f.portalCooldown - dt);
    if (f.state !== "guard" && f.guardStamina < 100) {
      f.guardStamina = Math.min(100, f.guardStamina + 16 * dt);
    }
    if (f.statusEffect && f.statusTimer > 0) {
      f.statusTimer = Math.max(0, f.statusTimer - dt);
      if (f.statusEffect === "burn" && f.alive) {
        f.hp = Math.max(1, f.hp - (ELEMENTAL_STATUS_DEFS.burn.dps ?? 4) * dt);
      }
      if (f.statusTimer <= 0) f.statusEffect = null;
    }
    if (this.infiniteKi) f.ki = f.maxKi;

    // #17 Custom Dash Trail particles
    if (f.alive && (f.state === "sprint" || Math.abs(f.vx) >= 380) && f.appearance.dashTrail && f.appearance.dashTrail !== "none") {
      const trOpt = DASH_TRAIL_OPTIONS.find((x) => x.id === f.appearance.dashTrail);
      if (trOpt && Math.random() < 0.45) {
        this.dashTrails.push({
          x: f.x - f.facing * 14 + (Math.random() - 0.5) * 14,
          y: f.y - 24 - Math.random() * 44,
          color: trOpt.color,
          life: 0.35,
          size: 4 + Math.random() * 5,
        });
      }
    }

    // #33 Boss telegraphed AoE attack cadence
    if (f.isBoss && f.alive && this.phase === "fighting" && Math.random() < dt * (f.bossPhase === 2 ? 0.22 : 0.11)) {
      this.telegraphedAoes.push({
        x: this.player.x,
        y: this.player.y - 10,
        r: 95,
        timer: 1.15,
        maxTimer: 1.15,
        ownerId: f.id,
        dmg: f.force * 6.5,
      });
    }

    if (f.alive) {
      const kiChargeMul = this.liveConfig?.kiChargeMultiplier ?? 1;
      const waveKiBonus = f.isPlayer && this.mode === "wave_survival" ? this.getWaveMods().kiRegenBonus : 0;
      const baseRegen = (f.isPlayer ? this.playerStats.kiRegenPerSec + waveKiBonus : 1.6) * kiChargeMul;
      if (f.transformed && !f.isBoss) {
        f.ki = Math.max(0, f.ki - f.transformation.kiDrainPerSecond * dt);
        if (f.ki <= 0) f.transformed = false;
      } else {
        f.ki = Math.min(f.maxKi, f.ki + baseRegen * dt);
      }
      if (f.flying) {
        f.ki = Math.max(0, f.ki - 0.8 * dt);
        if (f.ki <= 0.2) f.flying = false;
      }
    }
  }

  private updatePhysics(f: FighterEntity, dt: number): void {
    // Absolute NaN / out-of-bounds safety net
    if (!Number.isFinite(f.x) || !Number.isFinite(f.y) || f.y > this.map.height + 320 || f.y < -320) {
      const sp = this.findSafeSpawn(0.5);
      f.x = sp.x;
      f.y = sp.y;
      f.vx = 0;
      f.vy = 0;
    }
    const halfW = 18;
    const bodyH = 74;
    const prevX = f.x;
    const prevY = f.y;

    const gravScale = (this.map.gravityScale ?? 1) * this.gravityOverride;
    const statusSpeedFactor =
      f.statusEffect && ELEMENTAL_STATUS_DEFS[f.statusEffect].speedFactor
        ? ELEMENTAL_STATUS_DEFS[f.statusEffect].speedFactor!
        : 1;
    if (!f.flying) f.vy = Math.min(1150, f.vy + 1550 * gravScale * dt);

    // 1. Axis-separated X movement + solid wall collision resolution
    f.x += f.vx * statusSpeedFactor * this.speedScale * dt;

    // #26 Stage Transition on extreme knockback against outer wall!
    if (
      f.state === "hit" &&
      Math.abs(f.vx) >= 420 &&
      this.map.stageTransitionMapId &&
      (f.x <= 34 || f.x >= this.map.width - 34)
    ) {
      const nextMap = MAP_BY_ID.get(this.map.stageTransitionMapId);
      if (nextMap) {
        this.map = nextMap;
        this.brokenPlatforms.clear();
        const sp = this.findSafeSpawn(0.5);
        this.player.x = sp.x - 120;
        this.player.y = sp.y;
        f.x = sp.x + 120;
        f.y = sp.y;
        f.vx = 0;
        f.vy = -180;
        this.addFloat(sp.x, sp.y - 120, `TRANSITION : ${nextMap.name.toUpperCase()} !`, "#fde047");
        this.shake(14, 0.35);
        dragonPixelAudio.playSfx("explosion_mega", { volume: 0.85 });
        return;
      }
    }

    // FighterZ-style Wall Bounce on heavy knockback against outer arena boundaries
    if (f.state === "hit" && Math.abs(f.vx) >= 340 && (f.x <= 38 || f.x >= this.map.width - 38)) {
      f.x = f.x <= 38 ? 42 : this.map.width - 42;
      f.vx = -f.vx * 0.52;
      f.vy = -265;
      f.stateTimer = Math.max(f.stateTimer, 0.34);
      this.addVfx("hit", f.x, f.y - 46, 0.28, 1.35);
      this.addFloat(f.x, f.y - 102, "REBOND MUR !", "#38bdf8");
      this.shake(7, 0.16);
      dragonPixelAudio.playSfx("hit_heavy", { volume: 0.75 });
    } else {
      f.x = Math.max(36, Math.min(this.map.width - 36, f.x));
    }

    // #5 Wall Slide + Wall Jump near arena walls
    const nearWall = !f.onGround && !f.flying && (f.x <= 48 || f.x >= this.map.width - 48);
    if (nearWall && f.vy > 180) {
      f.vy = Math.min(f.vy, 220);
    }
    if (nearWall && f.isPlayer && this.input.up && !this.prevInput.up) {
      f.vy = -660;
      f.vx = f.x <= 48 ? 360 : -360;
      this.addVfx("dust_smoke", f.x, f.y - 36, 0.28, 0.8, f.facing);
      this.addFloat(f.x, f.y - 80, "SAUT MURAL !", "#38bdf8");
    }

    f.inStealth = false;
    // Resolve horizontal collision against solid (non-one-way) platforms / pillars
    for (let pIdx = 0; pIdx < this.map.platforms.length; pIdx++) {
      if (this.brokenPlatforms.has(pIdx)) continue;
      const plat = resolveRuntimePlatform(this.map.platforms[pIdx]!, this.elapsed);
      if (plat.isOneWay) continue;
      const vertOverlap = prevY > plat.y + 8 && prevY - bodyH < plat.y + plat.h - 4;
      if (!vertOverlap) continue;
      if (f.x + halfW > plat.x && f.x - halfW < plat.x + plat.w) {
        if (prevX <= plat.x) {
          f.x = plat.x - halfW;
        } else if (prevX >= plat.x + plat.w) {
          f.x = plat.x + plat.w + halfW;
        } else {
          // Inside block fallback: push out to nearest side
          const distLeft = Math.abs(f.x - plat.x);
          const distRight = Math.abs(plat.x + plat.w - f.x);
          f.x = distLeft < distRight ? plat.x - halfW : plat.x + plat.w + halfW;
        }
        if (f.state === "hit" && Math.abs(f.vx) >= 340) {
          f.vx = -f.vx * 0.45;
          f.vy = -220;
        } else {
          f.vx = 0;
        }
      }
    }

    // 2. Vertical Y movement + swept landing, bounce pads, and solid ceiling bumps
    f.y += f.vy * dt;
    if (f.y < 76) {
      f.y = 76;
      if (f.vy < 0) f.vy = 0;
    }

    const wasOnGround = f.onGround;
    f.onGround = false;

    for (let pIdx = 0; pIdx < this.map.platforms.length; pIdx++) {
      if (this.brokenPlatforms.has(pIdx)) continue;
      const plat = resolveRuntimePlatform(this.map.platforms[pIdx]!, this.elapsed);
      const withinX = f.x + (halfW - 2) > plat.x && f.x - (halfW - 2) < plat.x + plat.w;
      if (!withinX) continue;

      // #24 Wind updraft zone
      if (plat.isWindZone && f.y <= plat.y + 10 && f.y >= plat.y - 240) {
        f.vy = Math.max(-520, f.vy - 2400 * dt);
      }

      // #29 Stealth Brush zone
      if (plat.isStealthBrush && Math.abs(f.y - plat.y) <= 52 && f.state !== "charge") {
        f.inStealth = true;
      }

      // #23 Teleport Portal warp
      if (plat.isPortal && f.portalCooldown <= 0 && Math.abs(f.y - plat.y) <= 44) {
        const pair = this.map.platforms.find(
          (other, oIdx) => oIdx !== pIdx && other.isPortal && (other.portalGroup ?? 1) === (plat.portalGroup ?? 1),
        );
        if (pair) {
          const rp = resolveRuntimePlatform(pair, this.elapsed);
          f.x = rp.x + rp.w * 0.5;
          f.y = rp.y - 4;
          f.portalCooldown = 1.8;
          this.addVfx("vanish", f.x, f.y - 40, 0.3, 1.1);
          this.addFloat(f.x, f.y - 95, "PORTAIL !", "#e879f9");
          dragonPixelAudio.playSfx("teleport", { volume: 0.72 });
        }
      }

      // Swept top landing (works reliably at any fall speed!)
      const descending = f.vy >= 0 && prevY <= plat.y + 14 && f.y >= plat.y;
      const dropThrough = f.downHeld && plat.isOneWay && !plat.isBounce;
      if (descending && !dropThrough) {
        if (plat.isBounce) {
          f.y = plat.y - 2;
          f.vy = -860;
          f.onGround = false;
          f.jumpsLeft = 2;
          f.flying = false;
          this.addVfx("dash", f.x, plat.y - 8, 0.25, 0.9, f.facing);
          this.addFloat(f.x, plat.y - 54, "PROPULSEUR !", "#22d3ee");
          dragonPixelAudio.playSfx("fly", { volume: 0.5 });
        } else {
          if (f.groundBounce && f.vy > 360) {
            f.y = plat.y - 2;
            f.vy = -380;
            f.groundBounce = false;
            f.onGround = false;
            this.addVfx("dust_smoke", f.x, plat.y - 4, 0.34, 1.15, f.facing);
            this.addVfx("block_ring", f.x, plat.y - 6, 0.28, 1.1);
            this.spawnCrater(f.x, plat.y, 40);
            this.spawnDebrisBurst(f.x, plat.y, this.map.platformEdge, 10);
            this.shake(7, 0.16);
            dragonPixelAudio.playSfx("hit_heavy", { volume: 0.72 });
          } else {
            if (!wasOnGround && f.vy > 520) {
              this.addVfx("dust_smoke", f.x, plat.y - 4, 0.26, 0.75, f.facing);
            }
            f.y = plat.y;
            f.vy = 0;
            f.onGround = true;
            f.jumpsLeft = 2;
            f.coyoteTimer = 0.12;
            // Carry fighter smoothly with horizontal moving platforms
            if (plat.isMoving && plat.moveAxis !== "y") {
              const prevPlat = resolveRuntimePlatform(this.map.platforms[pIdx]!, Math.max(0, this.elapsed - dt));
              f.x = Math.max(36, Math.min(this.map.width - 36, f.x + (plat.x - prevPlat.x)));
            }
          }
        }
        break;
      }

      // Solid ceiling bump when jumping underneath a thick solid block
      if (!plat.isOneWay && f.vy < 0) {
        const platBottom = plat.y + plat.h;
        if (prevY - bodyH >= platBottom - 12 && f.y - bodyH < platBottom) {
          f.y = platBottom + bodyH;
          f.vy = 0;
        }
      }
    }

    if (wasOnGround && !f.onGround && f.vy >= 0) {
      f.coyoteTimer = 0.12;
    }

    // 3. Lava / Void Hazards with safe recovery impulse
    if (this.map.hazardType && this.map.hazardY && f.y >= this.map.hazardY + 12) {
      const sp = this.findSafeSpawn(f.x / this.map.width);
      f.x = sp.x;
      f.y = Math.min(sp.y - 16, this.map.hazardY - 120);
      f.vy = -420;
      f.vx = 0;
      f.jumpsLeft = 2;
      if (f.alive && f.invulnTimer <= 0) {
        const dmg = this.map.hazardType === "void" ? 15 : 12;
        f.hp = Math.max(1, f.hp - dmg);
        f.invulnTimer = 0.75;
        this.addVfx("explosion", f.x, f.y, 0.32, 0.85);
        this.addFloat(
          f.x,
          f.y - 60,
          this.map.hazardType === "void" ? "VIDE -15" : "LAVE -12",
          this.map.hazardType === "void" ? "#a855f7" : "#f97316",
        );
        dragonPixelAudio.playSfx("explosion", { volume: 0.55 });
      }
    } else if (f.y > this.map.height - 8) {
      f.y = this.map.height - 8;
      f.vy = 0;
      f.onGround = true;
      f.jumpsLeft = 2;
    }
  }

  private updateProjectiles(dt: number): void {
    // Projectile-vs-projectile Ki Clash!
    const deadIndices = new Set<number>();
    for (let i = 0; i < this.projectiles.length; i++) {
      if (deadIndices.has(i)) continue;
      const a = this.projectiles[i]!;
      for (let j = i + 1; j < this.projectiles.length; j++) {
        if (deadIndices.has(j)) continue;
        const b = this.projectiles[j]!;
        if (a.ownerId === b.ownerId) continue;
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist <= a.radius + b.radius) {
          const cx = (a.x + b.x) * 0.5;
          const cy = (a.y + b.y) * 0.5;
          const isDualUlt = a.radius >= 30 && b.radius >= 30;
          this.addVfx("explosion", cx, cy, isDualUlt ? 0.55 : 0.35, isDualUlt ? 1.85 : 1.1);
          this.addFloat(cx, cy - 30, isDualUlt ? "DUEL D'ULTIMES !" : "CLASH !", isDualUlt ? "#fde047" : "#38bdf8");
          this.shake(isDualUlt ? 14 : 5, isDualUlt ? 0.32 : 0.14);
          if (isDualUlt) {
            // #1 Trigger interactive Beam Clash duel!
            this.beamClashActive = true;
            this.beamClashBalance = 0.5;
            this.beamClashTimer = 2.2;
            if (this.preferences.hitstopEnabled) this.hitstopTimer = 0.08;
            this.player.ki = Math.min(this.player.maxKi, this.player.ki + 20);
            if (this.bots[0]) this.bots[0].ki = Math.min(this.bots[0].maxKi, this.bots[0].ki + 20);
            dragonPixelAudio.playSfx("explosion_mega", { volume: 0.85 });
          } else {
            dragonPixelAudio.playSfx("block_strong", { volume: 0.72 });
          }
          if (a.damage > b.damage * 1.55) {
            a.damage *= 0.7;
            deadIndices.add(j);
          } else if (b.damage > a.damage * 1.55) {
            b.damage *= 0.7;
            deadIndices.add(i);
            break;
          } else {
            deadIndices.add(i);
            deadIndices.add(j);
            break;
          }
        }
      }
    }

    const alive: Projectile[] = [];
    for (let idx = 0; idx < this.projectiles.length; idx++) {
      if (deadIndices.has(idx)) continue;
      const pr = this.projectiles[idx]!;
      const attacker =
        pr.ownerId === "player" ? this.player : this.bots.find((b) => b.id === pr.ownerId);
      const targets = attacker ? this.opponentsOf(attacker) : [this.player];

      if (pr.homing) {
        const tgt = targets.find((t) => t.alive);
        if (tgt) {
          const dx = tgt.x - pr.x;
          const dy = tgt.y - 46 - pr.y;
          const dist = Math.hypot(dx, dy) || 1;
          const speed = Math.hypot(pr.vx, pr.vy) || 380;
          pr.vx += ((dx / dist) * speed - pr.vx) * Math.min(1, dt * 3.5);
          pr.vy += ((dy / dist) * speed - pr.vy) * Math.min(1, dt * 3.5);
        }
      }

      const prevPx = pr.x;
      const prevPy = pr.y;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (pr.life <= 0 || pr.x < -80 || pr.x > this.map.width + 80) continue;

      // #21 Destructible platforms & #30 Crystal Traps hit by projectiles
      for (let pIdx = 0; pIdx < this.map.platforms.length; pIdx++) {
        if (this.brokenPlatforms.has(pIdx)) continue;
        const rp = resolveRuntimePlatform(this.map.platforms[pIdx]!, this.elapsed);
        if (pr.x >= rp.x && pr.x <= rp.x + rp.w && pr.y >= rp.y - 24 && pr.y <= rp.y + rp.h) {
          if (rp.isDestructible && (pr.kind === "beam" || pr.kind === "orb" || pr.radius >= 24)) {
            this.brokenPlatforms.add(pIdx);
            this.addVfx("explosion", rp.x + rp.w * 0.5, rp.y, 0.45, 1.4);
            this.spawnCrater(rp.x + rp.w * 0.5, rp.y + rp.h, 48);
            this.spawnDebrisBurst(rp.x + rp.w * 0.5, rp.y + rp.h * 0.5, this.map.platformEdge, 18);
            this.shake(9, 0.22);
            this.addFloat(rp.x + rp.w * 0.5, rp.y - 40, "PLATEFORME DÉTRUITE !", "#fb923c");
            dragonPixelAudio.playSfx("explosion", { volume: 0.72 });
          } else if (rp.isTrap) {
            this.addVfx("explosion", rp.x + rp.w * 0.5, rp.y - 16, 0.45, 1.5);
            this.addFloat(rp.x + rp.w * 0.5, rp.y - 52, "PIÈGE ACTIVÉ !", "#f43f5e");
            dragonPixelAudio.playSfx("explosion_mega", { volume: 0.75 });
            for (const f of [this.player, ...this.bots]) {
              if (f.alive && Math.hypot(f.x - (rp.x + rp.w * 0.5), f.y - rp.y) <= 130) {
                f.hp = Math.max(1, f.hp - 22);
                f.vy = -340;
              }
            }
          }
        }
      }

      // Smash WOTU Supply Crates with player projectiles too!
      if (pr.ownerId === "player" && this.waveCrates.length > 0) {
        for (const cr of this.waveCrates.slice()) {
          if (Math.hypot(pr.x - cr.x, pr.y - (cr.y - 26)) <= pr.radius + 32) {
            this.breakWaveCrate(cr.id);
          }
        }
      }

      let hit = false;
      let deflected = false;
      for (const t of targets) {
        if (!t.alive || t.invulnTimer > 0) continue;
        // Swept segment-to-point check so high-speed beams/shurikens never tunnel!
        const sx = pr.x - prevPx;
        const sy = pr.y - prevPy;
        const segLenSq = sx * sx + sy * sy;
        const ty = t.y - 44;
        const proj = segLenSq > 0.001 ? Math.max(0, Math.min(1, ((t.x - prevPx) * sx + (ty - prevPy) * sy) / segLenSq)) : 1;
        const cx = prevPx + sx * proj;
        const cy = prevPy + sy * proj;
        if (Math.abs(cx - t.x) < pr.radius + 24 && Math.abs(cy - ty) < pr.radius + 36) {
          // Ki Deflect on Perfect Parry!
          if (t.state === "guard" && t.parryWindow > 0 && pr.kind !== "beam") {
            pr.ownerId = t.id;
            pr.vx = -pr.vx * 1.35;
            pr.vy = -pr.vy * 1.15;
            pr.life = Math.max(pr.life, 1.5);
            t.parryWindow = 0;
            t.ki = Math.min(t.maxKi, t.ki + 8);
            if (t.isPlayer) {
              this.parryFlashTimer = 0.35;
              this.perfectParriesAchieved += 1;
              sharedGamepadManager.rumble(120, 0.4, 0.7, 0);
            }
            this.addVfx("block_ring", cx, cy, 0.3, 1.35);
            this.addFloat(t.x, t.y - 110, "RENVOI KI +8 !", "#38bdf8");
            dragonPixelAudio.playSfx("block_strong", { volume: 0.85 });
            deflected = true;
            break;
          }
          if (attacker) {
            this.applyDamage(
              attacker,
              t,
              pr.damage,
              Math.sign(pr.vx || 1) * (pr.kind === "beam" || pr.kind === "orb" ? 440 : 210),
              pr.kind === "beam" || pr.kind === "orb" ? -250 : -110,
              Boolean(pr.guardBreak || pr.kind === "beam"),
              false,
              pr.kind === "beam" || pr.radius >= 38 ? "ultimate" : "special",
            );
          }
          hit = true;
          break;
        }
      }
      if (!hit || deflected) alive.push(pr);
    }
    this.projectiles = alive;
  }

  private updateAssist(dt: number): void {
    const a = this.activeAssist;
    if (!a) return;
    a.life -= dt;
    if (!a.fired && a.life <= 0.68) {
      a.fired = true;
      const dmg = this.player.force * 3.8;
      const col = a.def.auraColor;
      if (a.def.tech === "ki_volley") {
        for (let i = 0; i < 3; i++) {
          this.projectiles.push({
            x: a.x + a.facing * (34 + i * 16),
            y: a.y - 44 + (i - 1) * 14,
            vx: a.facing * 640,
            vy: (i - 1) * 30,
            ownerId: "player",
            color: col,
            radius: 13,
            damage: dmg * 0.48,
            life: 1.3,
            kind: "blast",
          });
        }
      } else if (a.def.tech === "shuriken_seal") {
        this.projectiles.push({
          x: a.x + a.facing * 36,
          y: a.y - 46,
          vx: a.facing * 860,
          vy: 0,
          ownerId: "player",
          color: col,
          radius: 15,
          damage: dmg * 0.95,
          life: 1.4,
          kind: "shuriken",
        });
      } else if (a.def.tech === "rift_wave") {
        this.projectiles.push({
          x: a.x + a.facing * 40,
          y: a.y - 46,
          vx: a.facing * 560,
          vy: 0,
          ownerId: "player",
          color: col,
          radius: 24,
          damage: dmg * 1.1,
          life: 1.5,
          guardBreak: true,
          kind: "wave",
        });
      } else {
        this.projectiles.push({
          x: a.x + a.facing * 42,
          y: a.y - 52,
          vx: a.facing * 390,
          vy: -15,
          ownerId: "player",
          color: col,
          radius: 24,
          damage: dmg * 1.15,
          life: 2.2,
          homing: true,
          kind: "orb",
        });
      }
      dragonPixelAudio.playSfx("kiblast", { volume: 0.7 });
    }
    if (a.life <= 0) {
      this.addVfx("vanish", a.x, a.y - 46, 0.25, 0.9, a.facing);
      this.activeAssist = null;
    }
  }

  private updatePickups(dt: number): void {
    if (this.mode !== "battle_royale" && this.mode !== "tournament") return;
    if (this.phase === "fighting") {
      this.pickupSpawnTimer -= dt;
      if (this.pickupSpawnTimer <= 0 && this.pickups.length < 2) {
        this.pickupSpawnTimer = 13 + Math.random() * 5;
        const oneWay = this.map.platforms.filter((p) => p.isOneWay);
        const plat =
          oneWay[Math.floor(Math.random() * oneWay.length)] ?? this.map.platforms[0]!;
        const kinds: Array<"heal" | "ki" | "fury"> = ["heal", "ki", "fury"];
        const kind = kinds[Math.floor(Math.random() * kinds.length)]!;
        const px = plat.x + plat.w * (0.25 + Math.random() * 0.5);
        const py = plat.y - 34;
        this.pickups.push({ id: this.nextPickupId++, kind, x: px, y: py, life: 14 });
        this.addVfx("vanish", px, py, 0.3, 0.85);
      }
    }

    const fighters = [this.player, ...this.bots].filter((f) => f.alive);
    const keep: ArenaPickup[] = [];
    for (const pk of this.pickups) {
      pk.life -= dt;
      if (pk.life <= 0) continue;
      let taken = false;
      for (const f of fighters) {
        if (Math.hypot(f.x - pk.x, f.y - 42 - pk.y) <= 44) {
          taken = true;
          if (pk.kind === "heal") {
            f.hp = Math.min(f.maxHp, f.hp + 30);
            this.addFloat(f.x, f.y - 102, "+30 HP", "#22c55e");
          } else if (pk.kind === "ki") {
            f.ki = Math.min(f.maxKi, f.ki + 25);
            this.addFloat(f.x, f.y - 102, "+25 KI", "#38bdf8");
          } else {
            if (f.isPlayer) this.playerFuryTimer = 8;
            f.ki = Math.min(f.maxKi, f.ki + 10);
            this.addFloat(f.x, f.y - 102, "FURIE +25% !", "#f43f5e");
          }
          this.addVfx("hit", pk.x, pk.y, 0.25, 1.1);
          dragonPixelAudio.playSfx("buy", { volume: 0.55 });
          break;
        }
      }
      if (!taken) keep.push(pk);
    }
    this.pickups = keep;
  }

  private updateVfxAndFloats(dt: number): void {
    this.vfxBursts = this.vfxBursts.filter((v) => {
      v.age += dt;
      return v.age < v.duration;
    });
    this.floats = this.floats.filter((fl) => {
      fl.y += fl.vy * dt;
      fl.life -= dt;
      return fl.life > 0;
    });
    this.afterimages = this.afterimages
      .map((g) => ({ ...g, alpha: g.alpha - dt * 2.1 }))
      .filter((g) => g.alpha > 0.04);
    if (this.lightningArcs.length > 0) {
      this.lightningArcs = this.lightningArcs
        .map((arc) => ({ ...arc, life: arc.life - dt }))
        .filter((arc) => arc.life > 0);
    }
  }

  private findGroundYBelow(x: number, y: number): number | null {
    let bestY: number | null = null;
    for (let i = 0; i < this.map.platforms.length; i++) {
      if (this.brokenPlatforms.has(i)) continue;
      const p = resolveRuntimePlatform(this.map.platforms[i]!, this.elapsed);
      if (x >= p.x && x <= p.x + p.w && p.y >= y - 4) {
        if (bestY === null || p.y < bestY) bestY = p.y;
      }
    }
    return bestY;
  }

  private render(): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;

    // Smooth predictive look-ahead camera tracking across giant multi-tier arenas
    const lookAheadX = Math.max(-130, Math.min(130, this.player.vx * 0.16));
    const focusTarget =
      this.mode === "battle_royale" || this.mode === "wave_survival"
        ? { x: this.player.x + this.player.facing * 85 + lookAheadX, y: this.player.y - 60 }
        : (() => {
            const opp = this.getTargetForPlayer();
            if (!opp) return { x: this.player.x + lookAheadX, y: this.player.y - 60 };
            const dist = Math.abs(opp.x - this.player.x);
            const wOpp = dist > this.viewW * 0.72 ? 0.25 : 0.45;
            return {
              x: this.player.x * (1 - wOpp) + opp.x * wOpp + lookAheadX * 0.35,
              y: this.player.y * 0.6 + opp.y * 0.4 - 60,
            };
          })();

    // #95 Smart Dynamic Camera Zoom + calibrated Impact Micro-Zoom pulse
    const oppForZoom = this.getTargetForPlayer();
    const baseTargetZoom =
      this.mode === "battle_royale" || this.mode === "wave_survival" || !oppForZoom
        ? 0.96
        : Math.max(0.84, Math.min(1.06, 1.08 - Math.hypot(oppForZoom.x - this.player.x, oppForZoom.y - this.player.y) / 3600));
    const targetZoom = Math.min(1.2, baseTargetZoom + this.impactZoomPulse);
    this.cameraZoom += (targetZoom - this.cameraZoom) * 0.1;

    // Zoom-aware camera clamping so zooming out NEVER exposes empty space below the arena floor or past outer walls
    const zoom = Math.max(0.5, this.cameraZoom);
    const halfVisW = (this.viewW * 0.5) / zoom;
    const halfVisH = (this.viewH * 0.5) / zoom;
    const minCamX = halfVisW - this.viewW * 0.5;
    const maxCamX = Math.max(minCamX, this.map.width - halfVisW - this.viewW * 0.5);
    const minCamY = halfVisH - this.viewH * 0.5;
    const maxCamY = Math.max(minCamY, this.map.height - halfVisH - this.viewH * 0.5);
    const desiredCamX = Math.max(minCamX, Math.min(maxCamX, focusTarget.x + this.aimX * 140 - this.viewW * 0.5));
    const desiredCamY = Math.max(minCamY, Math.min(maxCamY, focusTarget.y + this.aimY * 90 - this.viewH * 0.54));
    this.cameraX += (desiredCamX - this.cameraX) * 0.14;
    this.cameraY += (desiredCamY - this.cameraY) * 0.14;
    this.cameraX = Math.max(minCamX, Math.min(maxCamX, this.cameraX));
    this.cameraY = Math.max(minCamY, Math.min(maxCamY, this.cameraY));

    const camX = Math.round(this.cameraX);
    const camY = Math.round(this.cameraY);

    ctx.save();
    if (this.shakeTime > 0 && this.preferences.screenShakeEnabled) {
      const sx = (Math.random() * 2 - 1) * this.shakeMag;
      const sy = (Math.random() * 2 - 1) * this.shakeMag;
      ctx.translate(sx, sy);
    }

    // 1. Screen-space parallax backdrop
    drawArenaBackdrop(ctx, this.map, this.elapsed, camX, camY, this.viewW, this.viewH);

    // 2. World-space camera transform with viewport frustum culling for 60 FPS on giant 6400px maps
    ctx.save();
    ctx.translate(this.viewW * 0.5, this.viewH * 0.5);
    ctx.scale(this.cameraZoom, this.cameraZoom);
    ctx.translate(-this.viewW * 0.5 - camX, -this.viewH * 0.5 - camY);

    const invZoom = 1 / Math.max(0.5, this.cameraZoom);
    const halfSpanW = this.viewW * 0.5 * invZoom;
    const halfSpanH = this.viewH * 0.5 * invZoom;
    const centerCamX = camX + this.viewW * 0.5;
    const centerCamY = camY + this.viewH * 0.5;
    drawArenaWorldPlatforms(ctx, this.map, this.elapsed, this.brokenPlatforms, {
      left: centerCamX - halfSpanW,
      right: centerCamX + halfSpanW,
      top: centerCamY - halfSpanH,
      bottom: centerCamY + halfSpanH,
    });

    // Persistent impact craters & destructible rock debris
    for (const cr of this.craters) {
      drawGroundCrater(ctx, cr.x, cr.y, cr.radius, Math.min(1, cr.life / 1.4));
    }
    for (const d of this.debris) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, d.life * 2));
      ctx.fillStyle = d.color;
      ctx.fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size);
      ctx.restore();
    }

    // Dynamic altitude drop shadows projected directly onto the platform below airborne fighters
    if (this.player.alive && !this.player.onGround) {
      const gy = this.findGroundYBelow(this.player.x, this.player.y);
      if (gy !== null) drawAltitudeShadow(ctx, this.player.x, gy, this.player.y);
    }
    for (const b of this.bots) {
      if (b.alive && !b.onGround) {
        const gy = this.findGroundYBelow(b.x, b.y);
        if (gy !== null) drawAltitudeShadow(ctx, b.x, gy, b.y);
      }
    }

    // #41 BR Storm Ring walls
    if (this.mode === "battle_royale") {
      const halfSpan = (this.map.width * (this.stormRadiusPct / 100)) * 0.5;
      const cx = this.map.width * 0.5;
      ctx.save();
      ctx.fillStyle = "rgba(168, 85, 247, 0.22)";
      ctx.fillRect(0, 0, Math.max(0, cx - halfSpan), this.map.height);
      ctx.fillRect(cx + halfSpan, 0, Math.max(0, this.map.width - (cx + halfSpan)), this.map.height);
      ctx.strokeStyle = "#e879f9";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - halfSpan, 0);
      ctx.lineTo(cx - halfSpan, this.map.height);
      ctx.moveTo(cx + halfSpan, 0);
      ctx.lineTo(cx + halfSpan, this.map.height);
      ctx.stroke();

      // #47 KOTH Capture Zone
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 3;
      ctx.fillStyle = "rgba(16, 185, 129, 0.14)";
      ctx.beginPath();
      ctx.arc(this.kothZone.x, this.kothZone.y, this.kothZone.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // #43 7 Dragon Balls
      for (const db of this.dragonBalls) {
        const bob = Math.sin(this.elapsed * 5 + db.id) * 6;
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.arc(db.x, db.y + bob, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#dc2626";
        ctx.beginPath();
        ctx.arc(db.x, db.y + bob, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Wave Survival ground arrival telegraphs
    for (const tg of this.waveSpawnTelegraphs) {
      const ratio = tg.life / tg.maxLife;
      const r = (tg.isBoss ? 54 : 34) * (1.25 - ratio * 0.35);
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, ratio * 1.4);
      ctx.strokeStyle = tg.isBoss ? "#f43f5e" : "#facc15";
      ctx.lineWidth = tg.isBoss ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.ellipse(Math.round(tg.x), Math.round(tg.y + 2), r, r * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = tg.isBoss ? "rgba(244, 63, 94, 0.22)" : "rgba(250, 204, 21, 0.18)";
      ctx.fill();
      ctx.restore();
    }

    // #33 Telegraphed red Boss AoE circles
    for (const aoe of this.telegraphedAoes) {
      const prog = 1 - aoe.timer / aoe.maxTimer;
      ctx.save();
      ctx.fillStyle = `rgba(244, 63, 94, ${0.18 + prog * 0.32})`;
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(aoe.x, aoe.y, aoe.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // #57 Gravity Training Drones
    for (const dr of this.gravityDrones) {
      ctx.save();
      ctx.fillStyle = "#ef4444";
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(dr.x, dr.y, dr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // #17 Custom Dash Trail particles
    for (const tr of this.dashTrails) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, tr.life * 2.5);
      ctx.fillStyle = tr.color;
      ctx.fillRect(Math.round(tr.x), Math.round(tr.y), tr.size, tr.size);
      ctx.restore();
    }

    // Arena energy capsules / pickups
    for (const pk of this.pickups) {
      const bob = Math.sin(this.elapsed * 6 + pk.id) * 5;
      const col = pk.kind === "heal" ? "#22c55e" : pk.kind === "ki" ? "#38bdf8" : "#f43f5e";
      drawKiBlastSprite(ctx, pk.x, pk.y + bob, 1, 0, col, 16, "orb", this.elapsed);
      ctx.save();
      ctx.font = "900 11px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#020617";
      const tag = pk.kind === "heal" ? "+HP" : pk.kind === "ki" ? "+KI" : "FURIE";
      ctx.strokeText(tag, pk.x, pk.y + bob - 22);
      ctx.fillStyle = col;
      ctx.fillText(tag, pk.x, pk.y + bob - 22);
      ctx.restore();
    }

    // DBZ afterimage ghosts
    for (const ghost of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = ghost.alpha;
      drawPixelFighter(ctx, {
        x: ghost.x,
        y: ghost.y,
        facing: ghost.facing,
        state: ghost.state,
        time: this.elapsed,
        scale: 2.08,
        appearance: ghost.appearance,
        transformation: ghost.transformation,
        transformed: ghost.transformed,
        weapon: ghost.weapon,
      });
      ctx.restore();
    }

    // Active Z-Assist Ally sprite
    if (this.activeAssist) {
      const a = this.activeAssist;
      drawPixelFighter(ctx, {
        x: a.x,
        y: a.y,
        facing: a.facing,
        state: a.fired ? "special" : "charge",
        time: this.elapsed,
        scale: 1.95,
        appearance: a.appearance,
        transformation: DEFAULT_TRANSFORMATION,
        transformed: false,
        weapon: a.def.weapon,
        auraIntensity: 0.75,
      });
    }

    // WOTU Supply Crates
    for (const cr of this.waveCrates) {
      drawWaveCrateSprite(ctx, cr.x, cr.y, cr.hp <= 1, 1.05);
    }

    for (const bot of this.bots) {
      if (!bot.alive && bot.state !== "ko") continue;
      const botAttackProg =
        bot.stateTimer > 0 && bot.stateDuration > 0
          ? 1 - bot.stateTimer / bot.stateDuration
          : 0;
      if (bot.mobId) {
        drawWaveMobSprite(ctx, {
          mobId: bot.mobId,
          x: bot.x,
          y: bot.y,
          facing: bot.facing,
          state: bot.state,
          time: this.elapsed,
          scale: bot.mobScale ?? 2.0,
          hitFlash: bot.hitFlash > 0,
          attackProgress: botAttackProg,
        });
      } else {
        drawPixelFighter(ctx, {
          x: bot.x,
          y: bot.y,
          facing: bot.facing,
          state: bot.state,
          time: this.elapsed,
          scale: bot.isWorldBoss ? 2.55 : bot.isBoss ? 2.35 : bot.isMinion ? 1.58 : 2.05,
          appearance: bot.appearance,
          transformation: bot.transformation,
          transformed: bot.transformed,
          charging: bot.state === "charge",
          weapon: bot.weapon,
          hitFlash: bot.hitFlash > 0,
          invulnBlink: bot.invulnTimer > 0.25,
          comboStep: bot.comboStep,
          attackProgress: botAttackProg,
          vy: bot.vy,
          battleDamaged: bot.hp < bot.maxHp * 0.3,
          statusEffect: bot.statusEffect,
        });
      }
      if (bot.alive && !bot.inStealth) {
        this.drawOverheadBar(ctx, bot);
        drawFighterIndicators(ctx, {
          x: bot.x,
          y: bot.y,
          time: this.elapsed,
          isLockedTarget: this.lockedTargetId === bot.id,
          superArmor: Boolean(bot.superArmor),
        });
      }
      if (this.mode === "training" && this.preferences.showDojoHitboxes) {
        ctx.save();
        ctx.strokeStyle = "#22c55e";
        ctx.lineWidth = 2;
        ctx.strokeRect(bot.x - 22, bot.y - 78, 44, 78);
        ctx.restore();
      }
    }

    const p1AttackProg =
      this.player.stateTimer > 0 && this.player.stateDuration > 0
        ? 1 - this.player.stateTimer / this.player.stateDuration
        : 0;
    drawPixelFighter(ctx, {
      x: this.player.x,
      y: this.player.y,
      facing: this.player.facing,
      state: this.player.state,
      time: this.elapsed,
      scale: 2.1,
      appearance: this.player.appearance,
      transformation: this.player.transformation,
      transformed: this.player.transformed,
      charging: this.player.state === "charge",
      weapon: this.player.weapon,
      hitFlash: this.player.hitFlash > 0,
      invulnBlink: this.player.invulnTimer > 0.25,
      comboStep: this.player.comboStep,
      attackProgress: p1AttackProg,
      vy: this.player.vy,
      battleDamaged: this.player.hp < this.player.maxHp * 0.3,
      statusEffect: this.player.statusEffect,
    });
    if (this.mode === "training" && this.preferences.showDojoHitboxes) {
      ctx.save();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.strokeRect(this.player.x - 22, this.player.y - 78, 44, 78);
      if (this.player.stateTimer > 0 && (this.player.state === "light" || this.player.state === "medium" || this.player.state === "heavy")) {
        ctx.strokeStyle = "#ef4444";
        ctx.strokeRect(this.player.x + (this.player.facing === 1 ? 12 : -76), this.player.y - 68, 64, 52);
      }
      ctx.restore();
    }
    if (this.player.alive) {
      drawFighterIndicators(ctx, {
        x: this.player.x,
        y: this.player.y,
        time: this.elapsed,
        parryActive: this.player.state === "guard" && this.player.parryWindow > 0,
        heavyChargePct: this.player.heavyChargeTime > 0.12 ? this.player.heavyChargeTime / 0.38 : 0,
        lightningField:
          this.mode === "wave_survival" && this.getWaveMods().lightningPulseLevel > 0,
      });
    }
    if (this.mode === "local_2p" || this.mode === "battle_royale") {
      this.drawOverheadBar(ctx, this.player);
    }

    for (const pr of this.projectiles) {
      if (pr.kind === "beam" && pr.originX !== undefined && pr.originY !== undefined) {
        drawContinuousBeam(ctx, pr.originX, pr.originY, pr.x, pr.y, pr.color, pr.radius, this.elapsed);
      } else {
        drawKiBlastSprite(ctx, pr.x, pr.y, pr.vx, pr.vy, pr.color, pr.radius, pr.kind, this.elapsed);
      }
    }

    // Real Dragon Ball Beam Struggle locked continuous beams + crackling clash orb!
    if (this.beamClashActive) {
      const opp = this.closestAliveBot(this.player);
      if (opp) {
        const p1x = this.player.x + this.player.facing * 26;
        const p1y = this.player.y - 46;
        const p2x = opp.x + opp.facing * 26;
        const p2y = opp.y - 46;
        const clashX = p1x + (p2x - p1x) * this.beamClashBalance;
        const clashY = p1y + (p2y - p1y) * this.beamClashBalance;
        const p1Col = this.player.appearance.kiBlastColor;
        const p2Col = opp.appearance.kiBlastColor;
        drawContinuousBeam(ctx, p1x, p1y, clashX, clashY, p1Col, 30, this.elapsed);
        drawContinuousBeam(ctx, p2x, p2y, clashX, clashY, p2Col, 30, this.elapsed);
        drawBeamStruggleClash(ctx, clashX, clashY, p1Col, p2Col, this.beamClashBalance, this.elapsed);
      }
    }

    for (const v of this.vfxBursts) {
      drawVfxSprite(ctx, v.kind, v.x, v.y, v.age / v.duration, v.scale, v.facing);
    }

    for (const sr of this.sonicRings) {
      const p = 1 - sr.life / sr.maxLife;
      drawSonicRing(ctx, sr.x, sr.y, sr.facing, 1 - p, 0.8 + p * 1.15);
    }

    for (const arc of this.lightningArcs) {
      drawLightningArc(ctx, arc.x1, arc.y1, arc.x2, arc.y2, arc.life / 0.22);
    }

    for (const fl of this.floats) {
      const isCritText = fl.text.startsWith("CRIT");
      ctx.save();
      ctx.globalAlpha = Math.min(1, fl.life * 1.6);
      ctx.font = isCritText
        ? "900 22px ui-monospace, Consolas, monospace"
        : "900 17px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#020617";
      ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
      ctx.restore();
    }

    ctx.restore(); // end world transform

    // Cinematic Transformation Aura Screen Flash
    if (this.transformFlashTimer > 0 && this.preferences.impactFlashEnabled) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.45, (this.transformFlashTimer / 0.42) * 0.45);
      ctx.fillStyle = this.transformFlashColor;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
      ctx.restore();
    }

    // Real WOTU ink-splash Arcade Banners (FIGHT! / YOU WIN! / YOU LOSE! / PERFECT!)
    if (this.arcadeBanner) {
      drawArcadeBanner(
        ctx,
        this.arcadeBanner.frame,
        this.viewW,
        this.viewH,
        this.arcadeBanner.age / this.arcadeBanner.duration,
      );
    }

    // Anime horizontal speed-line Ultimate & Boss Phase Cut-In
    if (this.cutInBanner) {
      drawAnimeCutIn(ctx, {
        title: this.cutInBanner.title,
        subtitle: this.cutInBanner.subtitle,
        accentColor: this.cutInBanner.accentColor,
        portraitUrl: this.cutInBanner.portraitUrl,
        viewW: this.viewW,
        viewH: this.viewH,
        progress: this.cutInBanner.age / this.cutInBanner.duration,
      });
    }

    // Dojo Pro Live Combo & Damage Telemetry Box
    if (this.mode === "training" && this.phase === "fighting") {
      ctx.save();
      ctx.fillStyle = "rgba(2, 6, 23, 0.78)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(14, 14, 218, 76);
      ctx.strokeRect(14, 14, 218, 76);
      ctx.font = "900 11px ui-monospace, Consolas, monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = "#38bdf8";
      ctx.fillText("DOJO PRO · TÉLÉMÉTRIE", 24, 32);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(`DERNIER COUP : ${this.dojoLastHitDmg} DMG`, 24, 50);
      ctx.fillStyle = "#fde047";
      ctx.fillText(
        `COMBO : ${this.player.comboCount} HITS (${this.player.comboDamage} DMG)`,
        24,
        66,
      );
      ctx.fillStyle = "#94a3b8";
      ctx.font = "700 10px ui-monospace, Consolas, monospace";
      ctx.fillText("[BACKSPACE] RESET POSITIONS", 24, 82);
      ctx.restore();
    }

    // Low-HP crimson edge vignette (< 20% HP, respects impactFlashEnabled preference)
    if (
      this.player.alive &&
      this.player.hp / Math.max(1, this.player.maxHp) < 0.2 &&
      this.preferences.impactFlashEnabled
    ) {
      const pulse = 0.14 + Math.sin(this.elapsed * 7) * 0.06;
      const vig = ctx.createRadialGradient(
        this.viewW * 0.5,
        this.viewH * 0.5,
        this.viewW * 0.3,
        this.viewW * 0.5,
        this.viewH * 0.5,
        this.viewW * 0.65,
      );
      vig.addColorStop(0, "rgba(220, 38, 38, 0)");
      vig.addColorStop(1, `rgba(220, 38, 38, ${pulse})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // Arena intro title ribbon during ready phase
    if (this.phase === "ready") {
      ctx.save();
      ctx.font = "900 15px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
      ctx.fillRect(this.viewW * 0.5 - 220, 22, 440, 32);
      ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(this.viewW * 0.5 - 220, 22, 440, 32);
      ctx.fillStyle = "#fde047";
      ctx.fillText(
        `${this.map.name.toUpperCase()} · ${this.map.width}×${this.map.height}`,
        this.viewW * 0.5,
        43,
      );
      ctx.restore();
    }

    // #94 Off-screen Directional Target Arrows (zoom-accurate screen projection!)
    const camCenterX = camX + this.viewW * 0.5;
    const camCenterY = camY + this.viewH * 0.5;
    for (const b of this.bots) {
      if (!b.alive) continue;
      const sx = (b.x - camCenterX) * zoom + this.viewW * 0.5;
      const sy = (b.y - 44 - camCenterY) * zoom + this.viewH * 0.5;
      if (sx < 16 || sx > this.viewW - 16 || sy < 16 || sy > this.viewH - 16) {
        const ax = Math.max(26, Math.min(this.viewW - 26, sx));
        const ay = Math.max(76, Math.min(this.viewH - 36, sy));
        const angle = Math.atan2(sy - ay, sx - ax);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(angle);
        ctx.fillStyle = b.isWorldBoss || b.isBoss ? "#f43f5e" : b.isAlly ? "#22c55e" : "#facc15";
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-8, -7);
        ctx.lineTo(-8, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Tactical Mini-Map Radar for large arenas (width > 1360)
    if (this.map.width > 1360) {
      const mw = 176;
      const mh = Math.round((mw * this.map.height) / this.map.width);
      const mx = this.viewW - mw - 14;
      const my = this.viewH - mh - 14;
      const sx = mw / this.map.width;
      const sy = mh / this.map.height;

      ctx.save();
      ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
      ctx.strokeStyle = "rgba(251, 191, 36, 0.75)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(mx, my, mw, mh);
      ctx.strokeRect(mx, my, mw, mh);

      // Platforms
      for (const p of this.map.platforms) {
        ctx.fillStyle = p.isBounce ? "#22d3ee" : p.isOneWay ? "rgba(148,163,184,0.75)" : "#cbd5e1";
        ctx.fillRect(mx + p.x * sx, my + p.y * sy, Math.max(2, p.w * sx), Math.max(2, p.h * sy));
      }

      // Zoom-accurate camera viewport box
      const visLeft = Math.max(0, camCenterX - halfVisW);
      const visTop = Math.max(0, camCenterY - halfVisH);
      const visW = Math.min(this.map.width - visLeft, halfVisW * 2);
      const visH = Math.min(this.map.height - visTop, halfVisH * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 1;
      ctx.strokeRect(mx + visLeft * sx, my + visTop * sy, visW * sx, visH * sy);

      // Supply Crates on Mini-Map
      for (const cr of this.waveCrates) {
        ctx.fillStyle = "#4ade80";
        ctx.fillRect(mx + cr.x * sx - 2, my + (cr.y - 16) * sy - 2, 5, 5);
      }
      // Bots & Bosses
      for (const b of this.bots) {
        if (!b.alive) continue;
        ctx.fillStyle = b.isWorldBoss || b.isBoss ? "#f43f5e" : b.isMinion ? "#38bdf8" : "#fb923c";
        const r = b.isWorldBoss || b.isBoss ? 4 : 3;
        ctx.beginPath();
        ctx.arc(mx + b.x * sx, my + (b.y - 30) * sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Player dot
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(mx + this.player.x * sx, my + (this.player.y - 30) * sy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawOverheadBar(ctx: CanvasRenderingContext2D, f: FighterEntity): void {
    const bw = f.isBoss ? 90 : 66;
    const bx = Math.round(f.x - bw / 2);
    const by = Math.round(f.y - (f.isBoss ? 142 : 122));

    // Compact fighter tag above the bar (J1 / J2 / Boss / Sbire / Bot name)
    const label = f.isPlayer
      ? this.mode === "local_2p"
        ? "J1"
        : f.name
      : f.isPlayer2
        ? "J2"
        : f.isWorldBoss
          ? `WORLD BOSS · ${f.name}`
          : f.isMinion
            ? `SBIRE · ${f.name}`
            : f.name;
    ctx.save();
    ctx.font = "900 11px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#020617";
    ctx.strokeText(label, f.x, by - 5);
    ctx.fillStyle = f.isPlayer
      ? "#fde047"
      : f.isPlayer2
        ? "#38bdf8"
        : f.isBoss
          ? "#fb7185"
          : f.isMinion
            ? "#38bdf8"
            : "#f8fafc";
    ctx.fillText(label, f.x, by - 5);

    // HP bar + slim Ki bar underneath
    ctx.fillStyle = "rgba(2, 6, 23, 0.88)";
    ctx.fillRect(bx - 1, by - 1, bw + 2, 11);
    const hpRatio = Math.max(0, Math.min(1, f.hp / f.maxHp));
    ctx.fillStyle = f.isBoss
      ? "#f43f5e"
      : f.isPlayer
        ? "#22c55e"
        : hpRatio > 0.45
          ? "#22c55e"
          : hpRatio > 0.2
            ? "#f59e0b"
            : "#ef4444";
    ctx.fillRect(bx, by, bw * hpRatio, 6);
    const kiRatio = Math.max(0, Math.min(1, f.ki / f.maxKi));
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(bx, by + 7, bw * kiRatio, 2);
    ctx.restore();
  }

  private emitHud(): void {
    const opp = this.getTargetForPlayer() ?? this.bots[0] ?? this.player;
    const aliveBots = this.bots.filter((b) => b.alive && !b.isMinion && !b.isWorldBoss).length;
    const activeMinions = this.bots.filter((b) => b.alive && b.isMinion).length;
    const activeWb = this.bots.find((b) => b.alive && b.isWorldBoss) ?? null;
    const waveMods = this.mode === "wave_survival" ? this.getWaveMods() : null;
    const activeWaveUpgrades: ActiveWaveUpgrade[] =
      this.mode === "wave_survival"
        ? Object.entries(this.waveUpgradeStacks)
            .filter(([, count]) => count > 0)
            .map(([id, stacks]) => {
              const def = WAVE_UPGRADE_BY_ID.get(id);
              return {
                id,
                name: def?.name ?? id,
                iconFrame: def?.iconFrame ?? 0,
                accentColor: def?.accentColor ?? "#facc15",
                stacks,
              };
            })
        : [];
    const waveBossEnt =
      this.mode === "wave_survival" ? this.bots.find((b) => b.alive && b.isBoss) ?? null : null;
    const waveSynergies =
      this.mode === "wave_survival"
        ? computeActiveWaveSynergies(this.waveUpgradeStacks).map((syn) => ({
            id: syn.id,
            name: syn.name,
            desc: syn.desc,
            accentColor: syn.accentColor,
          }))
        : [];
    const waveMedal = this.mode === "wave_survival" ? resolveWaveMedal(this.waveNumber) : null;
    const waveState: WaveHudState | null =
      this.mode === "wave_survival"
        ? {
            wave: this.waveNumber,
            enemiesRemaining: this.bots.filter((b) => b.alive).length,
            enemiesTotal: this.waveTotalEnemies,
            isBossWave: this.waveNumber % 5 === 0,
            bossName: waveBossEnt?.name ?? this.waveBossName,
            bossHp: waveBossEnt ? Math.ceil(waveBossEnt.hp) : undefined,
            bossMaxHp: waveBossEnt ? waveBossEnt.maxHp : undefined,
            bossPortraitUrl: waveBossEnt?.portraitUrl,
            score: this.waveScore,
            zeniEarned: this.waveZeniEarned,
            rerollsLeft: this.waveRerollsLeft,
            pendingChoices: this.wavePendingChoices,
            activeUpgrades: activeWaveUpgrades,
            activeSynergies: waveSynergies,
            medalFrame: waveMedal?.frame,
            medalLabel: waveMedal?.label,
            runStats: waveMods
              ? {
                  meleePct: Math.round(waveMods.meleeDmgMul * 100),
                  kiPct: Math.round(waveMods.kiDmgMul * 100),
                  speedPct: Math.round(waveMods.speedMul * 100),
                  lifestealPct: Math.round(waveMods.lifestealPct * 100),
                }
              : undefined,
          }
        : null;
    const ultCost = Math.max(10, Math.round(Math.max(15, this.player.maxKi * 0.45) * (waveMods ? waveMods.ultCostMul : 1)));
    const vanishCost = waveMods ? waveMods.vanishCost : 8;
    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      timerSec: Math.ceil(this.timerSec),
      player: {
        name: this.player.name,
        clanTag: this.player.clanTag,
        hp: Math.ceil(this.player.hp),
        maxHp: this.player.maxHp,
        ki: Math.floor(this.player.ki),
        maxKi: this.player.maxKi,
        transformed: this.player.transformed,
        transformationName: this.player.transformation.name,
        speedTier: this.player.speedTier,
        flying: this.player.flying,
        comboCount: this.player.comboCount,
        comboDamage: this.player.comboDamage,
        weapon: this.player.weapon,
        appearance: this.player.appearance,
        transformation: this.player.transformation,
      },
      opponent: {
        name: opp.name,
        hp: Math.ceil(opp.hp),
        maxHp: opp.maxHp,
        ki: Math.floor(opp.ki),
        maxKi: opp.maxKi,
        transformed: opp.transformed,
        transformationName: opp.transformation.name,
        speedTier: opp.speedTier,
        flying: opp.flying,
        comboCount: opp.comboCount,
        comboDamage: opp.comboDamage,
        weapon: opp.weapon,
        appearance: opp.appearance,
        transformation: opp.transformation,
        portraitUrl: opp.portraitUrl,
        bossPhase: opp.bossPhase,
      },
      aliveBots,
      brStreak: this.brStreak,
      brTotalEarned: this.brTotalEarned,
      lastFeed: this.feed,
      koBanner: this.koBanner,
      zeniBalance: this.zeniBalance,
      ryokiBalance: this.zeniBalance,
      canSprintMax: this.player.canMaxSprint,
      muted: dragonPixelAudio.isMuted(),
      bgmMuted: dragonPixelAudio.isBgmMuted(),
      parryFlash: this.parryFlashTimer > 0,
      gamepad: sharedGamepadManager.getSnapshot(),
      evolutionTitle: this.playerStats.evolutionTitle,
      perfectParries: this.perfectParriesAchieved,
      maxCombo: this.maxComboAchieved,
      assistReady: this.assistCooldown <= 0,
      assistCooldownPct: Math.round(
        (1 - this.assistCooldown / this.assistMaxCooldown) * 100,
      ),
      assistName: this.assistDef.name,
      assistPortraitUrl: RIVAL_PORTRAITS[this.assistDef.portraitKey].icon,
      trainingAiMode: this.trainingAiMode,
      activeBuffLabel: this.playerFuryTimer > 0 ? `FURIE ${Math.ceil(this.playerFuryTimer)}s` : null,
      tournamentRound: this.tournamentRoundDef?.round,
      worldBoss: activeWb
        ? {
            name: activeWb.name,
            title: activeWb.bossTitle ?? "",
            hp: Math.ceil(activeWb.hp),
            maxHp: activeWb.maxHp,
            phase: activeWb.bossPhase ?? 1,
            portraitUrl: activeWb.portraitUrl ?? RIVAL_PORTRAITS.black_crystal.face,
          }
        : null,
      activeMinions,
      nextWorldEventSec: this.mode === "battle_royale" ? Math.max(0, Math.ceil(this.worldBossTimer)) : 0,
      worldAlertBanner: this.worldAlertBanner,
      brServerName: this.brServerName,
      guardStaminaPct: Math.round(this.player.guardStamina),
      oppGuardStaminaPct: Math.round(opp?.guardStamina ?? 100),
      beamClashActive: this.beamClashActive,
      beamClashBalance: Math.round(this.beamClashBalance * 100),
      playerStatus: this.player.statusEffect,
      oppStatus: opp?.statusEffect ?? null,
      transformStage: this.player.transformStage,
      stormRadiusPct: this.mode === "battle_royale" ? Math.round(this.stormRadiusPct) : undefined,
      dragonBallsCollected: this.mode === "battle_royale" ? this.dragonBallsCollected : undefined,
      bountyActive: this.mode === "battle_royale" && this.brStreak >= 3,
      kothScorePct: this.mode === "battle_royale" ? Math.round(this.kothZone.score) : undefined,
      killFeed: this.killFeed,
      towerFloor: this.mode === "survival_tower" ? this.towerFloor : undefined,
      timeAttackRemaining: this.mode === "time_attack" ? this.timeAttackKillsLeft : undefined,
      tutorialStepIdx: this.mode === "tutorial" ? this.tutorialStepIdx : undefined,
      tutorialStepLabel:
        this.mode === "tutorial" ? TUTORIAL_STEPS[this.tutorialStepIdx]?.label : undefined,
      dojoFrameInfo:
        this.mode === "training" && this.preferences.showDojoFrameData
          ? `${this.player.state.toUpperCase()} · ${Math.round(this.player.stateTimer * 60)}f · DMG ${this.player.comboDamage}`
          : undefined,
      dialogueBanner: this.dialogueBanner
        ? { speaker: this.dialogueBanner.speaker, text: this.dialogueBanner.text }
        : null,
      activeMutatorLabel: this.activeMutatorLabel,
      teamTagAlive:
        this.mode === "team_tag"
          ? this.teamTagRoster.filter((m) => m.hp > 0).length
          : undefined,
      teamTagActiveIdx: this.mode === "team_tag" ? this.teamTagActiveIdx : undefined,
      waveState,
      playerHpTrailPct: Math.round(this.playerHpTrailPct),
      oppHpTrailPct: Math.round(this.oppHpTrailPct),
      special1Ready: this.player.ki >= 8,
      special2Ready: this.player.ki >= 9,
      ultimateReady: this.player.ki >= ultCost,
      vanishReady: this.player.ki >= vanishCost,
    });
  }
}
