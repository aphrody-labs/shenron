// SPDX-License-Identifier: Apache-2.0
import { RIVAL_PORTRAITS } from "./asset-manifest";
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
  TOURNAMENT_ROUNDS,
  WEAPONS,
  battleRoyaleKillReward,
} from "./catalog";
import { DEFAULT_CONTROL_BINDINGS, sharedGamepadManager } from "./gamepad-manager";
import {
  drawArenaBackdrop,
  drawArenaWorldPlatforms,
  drawKiBlastSprite,
  drawPixelFighter,
  drawVfxSprite,
  preloadDragonPixelAssets,
} from "./pixel-renderer";
import type {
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
  FighterAnimState,
  GameMode,
  MovesetLoadout,
  SpecialTechId,
  TournamentRoundDef,
  TrainingAiMode,
  TransformationConfig,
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
  ultimate: boolean;
  guard: boolean;
  charge: boolean;
  transform: boolean;
  flyToggle: boolean;
  sprintToggle: boolean;
  superDash: boolean;
  assist: boolean;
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
    ultimate: false,
    guard: false,
    charge: false,
    transform: false,
    flyToggle: false,
    sprintToggle: false,
    superDash: false,
    assist: false,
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
    action: "light" | "medium" | "heavy" | "special" | "ultimate";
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
  stunTimer: number;
  aiLevel: number;
  aiTimer: number;
  aiAction: string;
  aiComboQueue: Array<"light" | "medium" | "heavy" | "special">;
  respawnTimer: number;
  alive: boolean;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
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
  kind: "hit" | "explosion" | "dash" | "vanish";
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
  private readonly viewW = 1280;
  private readonly viewH = 720;
  private customAis: CustomAiFighterDef[] = [];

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
    weapon: WeaponId;
    weaponMasteryLevel: number;
    zeniBalance: number;
    callbacks: CombatCallbacks;
  }) {
    this.map = opts.map;
    this.mode = opts.mode;
    this.customAis = (opts.customAis ?? []).filter((a) => a.active);
    this.bossDef = opts.boss ?? (opts.mode === "boss_raid" ? BOSS_RAIDS[0]! : null);
    this.tournamentRoundDef =
      opts.tournamentRound ?? (opts.mode === "tournament" ? TOURNAMENT_ROUNDS[0]! : null);
    this.brServerName = opts.brServerName;
    this.bindings = opts.bindings ?? DEFAULT_CONTROL_BINDINGS;
    this.callbacks = opts.callbacks;
    this.playerStats = opts.stats;
    this.zeniBalance = opts.zeniBalance;
    const resolvedLoadout = opts.loadout ?? DEFAULT_LOADOUT;
    this.assistDef = ASSIST_BY_ID.get(resolvedLoadout.assistId) ?? ASSIST_BY_ID.get("neff")!;

    preloadDragonPixelAssets(opts.map);
    dragonPixelAudio.preloadCombatSfx();
    dragonPixelAudio.playBgm(opts.map.bgmKey);
    sharedGamepadManager.attach();

    const p1Spawn = this.findSafeSpawn(0.22);
    this.player = this.makeFighter({
      id: "player",
      isPlayer: true,
      name: opts.playerName,
      clanTag: opts.clanTag,
      x: p1Spawn.x,
      y: p1Spawn.y,
      facing: 1,
      stats: opts.stats,
      appearance: opts.appearance,
      transformation: opts.transformation,
      weapon: opts.weapon,
      weaponMasteryLevel: opts.weaponMasteryLevel,
      loadout: resolvedLoadout,
    });
    this.cameraX = Math.max(0, Math.min(Math.max(0, opts.map.width - this.viewW), p1Spawn.x - this.viewW * 0.35));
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
          ...this.findSafeSpawn(0.78),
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
          x: opts.map.width - 240,
          y: 380,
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
          ...this.findSafeSpawn(0.78),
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
        const spawnRatio = opts.mode === "battle_royale" ? 0.38 + i * 0.16 : 0.78;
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
    };
  }

  public mount(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.lastTs = performance.now();
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.emitHud();
    const tick = (ts: number) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    dragonPixelAudio.setChargeLoop(false);
    dragonPixelAudio.playBgm("hub");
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

  public togglePause(): void {
    if (this.phase === "fighting") {
      this.phase = "paused";
      dragonPixelAudio.setChargeLoop(false);
      this.emitHud();
    } else if (this.phase === "paused") {
      this.phase = "fighting";
      this.emitHud();
    }
  }

  public trainingReset(): void {
    if (this.mode !== "training") return;
    const p1Sp = this.findSafeSpawn(0.26);
    const p2Sp = this.findSafeSpawn(0.74);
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
    this.floats.push({ x, y, vy: -52, text, color, life: 0.95 });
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

    if (this.phase === "paused") {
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
    if (this.worldAlertTimer > 0) {
      this.worldAlertTimer = Math.max(0, this.worldAlertTimer - dt);
      if (this.worldAlertTimer === 0) this.worldAlertBanner = null;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.phase === "ready") {
      this.readyTimer -= dt;
      this.koBanner = this.readyTimer > 0.45 ? "PRÉPARE-TOI..." : "COMBAT !";
      if (this.readyTimer <= 0) {
        this.phase = "fighting";
        this.koBanner = null;
        dragonPixelAudio.playSfx("fight", { volume: 0.78 });
      }
      this.updatePhysics(this.player, dt);
      for (const b of this.bots) this.updatePhysics(b, dt);
      this.emitHud();
      return;
    }

    if (this.phase === "fighting") {
      if (this.mode !== "training" && this.mode !== "battle_royale") {
        this.timerSec = Math.max(0, this.timerSec - dt);
        if (this.timerSec <= 0) {
          this.finishMatch(this.player.hp >= (this.bots[0]?.hp ?? 0) ? "win" : "loss");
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

    this.prevInput = { ...this.input };
    this.prevInputP2 = { ...this.inputP2 };
    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private applyControlledInput(
    p: FighterEntity,
    dt: number,
    inp: InputState,
    prevInp: InputState,
    gp: ReturnType<typeof sharedGamepadManager.pollCombat>,
    padSlot: number,
  ): void {
    if (!p.alive || p.stunTimer > 0) return;
    const jp = (k: keyof InputState) => inp[k] && !prevInp[k];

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
      if (p.transformed) {
        p.transformed = false;
      } else if (p.ki >= p.maxKi * 0.35) {
        p.transformed = true;
        p.ki = Math.max(0, p.ki - p.maxKi * 0.15);
        this.addVfx("explosion", p.x, p.y - 52, 0.45, 1.1);
        this.addFloat(p.x, p.y - 115, p.transformation.name.toUpperCase(), p.transformation.auraColor);
        this.shake(8, 0.22);
        dragonPixelAudio.playSfx("transform", { volume: 0.85 });
        if (padSlot >= 0) sharedGamepadManager.rumble(260, 0.55, 0.85, padSlot);
      } else {
        this.addFloat(p.x, p.y - 95, "KI INSUFFISANT (35%)", "#f97316");
      }
    }

    if ((jp("superDash") || gp.superDashPressed) && p.stateTimer <= 0) {
      const target = p.isPlayer ? this.closestAliveBot(p) : this.player;
      if (target && target.alive) {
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
          this.addVfx("dash", p.x, p.y - 45, 0.25, 1.0, p.facing);
          dragonPixelAudio.playSfx("dash", { volume: 0.75 });
          if (padSlot >= 0) sharedGamepadManager.rumble(70, 0.25, 0.35, padSlot);
        }
      }
    }

    const ult = jp("ultimate") || gp.ultimatePressed;
    const spec = jp("special") || gp.specialPressed;
    const heavy = jp("heavy") || gp.heavyPressed;
    const med = jp("medium") || gp.mediumPressed;
    const light = jp("light") || gp.lightPressed;
    const forwardHeld = (p.facing === 1 && right) || (p.facing === -1 && left);

    // Responsive Attack Input Buffering (0.15s) + FighterZ Hit-Cancel chain (L -> M -> H -> S)
    if (ult) p.bufferedAttack = { action: "ultimate", timer: 0.16, up, down, forward: forwardHeld };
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
          (buf.action === "heavy" || buf.action === "special" || buf.action === "ultimate")) ||
        (p.state === "heavy" &&
          p.stateTimer < 0.14 &&
          (buf.action === "special" || buf.action === "ultimate"));

      if (canChain) {
        p.bufferedAttack = null;
        // Smart auto-face closest nearby target on attack initiation
        const near = p.isPlayer ? this.closestAliveBot(p) : this.player;
        if (near && near.alive && Math.abs(near.x - p.x) < 260 && Math.abs(near.x - p.x) > 10) {
          if (!left && !right) {
            p.facing = near.x >= p.x ? 1 : -1;
          }
        }
        if (buf.action === "ultimate") {
          this.performUltimate(p, padSlot);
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

    if (guardHeld) {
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

    const speedMult = p.transformed ? p.transformation.speedMultiplier : 1;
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

    // Coyote time + Jump Buffering + Variable Jump Height + Fast-Fall
    const jumpTrig = jp("up") || gp.jumpPressed;
    if (jumpTrig) p.jumpBufferTimer = 0.13;

    if (p.flying) {
      if (up || gp.jumpPressed) p.vy = -moveSpd * 0.88;
      else if (down) p.vy = moveSpd * 0.88;
      else p.vy *= 0.82;
    } else {
      const canGroundJump = p.onGround || p.coyoteTimer > 0;
      if (p.jumpBufferTimer > 0 && (canGroundJump || p.jumpsLeft > 0)) {
        p.vy = canGroundJump ? -650 : -580;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.jumpsLeft = canGroundJump ? 1 : Math.max(0, p.jumpsLeft - 1);
        p.state = "jump";
        dragonPixelAudio.playSfx("dash", { volume: 0.4, pitchJitter: 0.08 });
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
    const wp = attacker.weapon !== "none" ? WEAPONS[attacker.weapon] : null;
    const range =
      (wp ? wp.range : 58) + (isDragonRush ? 34 : tier === "heavy" ? 18 : tier === "medium" ? 10 : 0);
    const duration = tier === "light" ? 0.17 : tier === "medium" ? 0.24 : 0.34;
    attacker.state = tier;
    attacker.stateTimer = duration;
    attacker.stateDuration = duration;

    if (tier === "light") {
      attacker.comboStep = attacker.comboWindow > 0 ? (attacker.comboStep + 1) % 3 : 0;
      attacker.comboWindow = 0.55;
    }

    attacker.vx =
      attacker.facing * (isDragonRush ? 420 : tier === "heavy" ? 260 : tier === "medium" ? 190 : 125);
    if (isDragonRush) {
      this.spawnAfterimage(attacker);
      this.addVfx("dash", attacker.x, attacker.y - 46, 0.24, 1.15, attacker.facing);
    }
    dragonPixelAudio.playSfx(wp ? "swoosh" : "dash", { volume: 0.45, pitchJitter: 0.1 });

    const targets = this.opponentsOf(attacker);
    const mult =
      (attacker.transformed ? attacker.transformation.powerMultiplier : 1) *
      (attacker.isPlayer && this.playerFuryTimer > 0 ? 1.25 : 1);
    const masteryBonus = 1 + attacker.weaponMasteryLevel * 0.08;
    const wpDmg = wp ? wp.damageBonus : 0;
    const tierMul = isDragonRush ? 2.55 : tier === "light" ? 1 : tier === "medium" ? 1.55 : 2.35;

    for (const target of targets) {
      if (!target.alive || target.invulnTimer > 0) continue;
      const dx = target.x - attacker.x;
      const dy = Math.abs(target.y - attacker.y);
      if (Math.sign(dx || attacker.facing) !== attacker.facing && Math.abs(dx) > 22) continue;
      if (Math.abs(dx) <= range && dy <= 76) {
        let rawDmg = (attacker.force * 3.4 + wpDmg * 2.6) * tierMul * mult * masteryBonus;
        if (attacker.isPlayer && attacker.comboCount >= 2 && this.playerStats.comboDamageBonusPct > 0) {
          rawDmg *= 1 + this.playerStats.comboDamageBonusPct / 100;
        }
        const isCrit = attacker.isPlayer && Math.random() < this.playerStats.critChance;
        if (isCrit) rawDmg *= 1.45;

        const knockX =
          attacker.facing * (isDragonRush ? 320 : tier === "heavy" ? 410 : tier === "medium" ? 240 : 120);
        const knockY = isDragonRush
          ? -490
          : tier === "medium" && upHeld
            ? -440
            : tier === "medium" && downHeld
              ? 60
              : tier === "heavy"
                ? -240
                : -95;

        if (isDragonRush) {
          this.addFloat(target.x, target.y - 122, "DRAGON RUSH !", "#facc15");
        }
        this.applyDamage(attacker, target, rawDmg, knockX, knockY, tier === "heavy", isCrit, tier);
      }
    }
  }

  private performSpecial(attacker: FighterEntity, tech: SpecialTechId, padSlot = -1): void {
    const cost = tech === "spirit_orb" ? 11 : tech === "rift_wave" ? 10 : tech === "shuriken_seal" ? 7 : 8;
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
    const mult = attacker.transformed ? attacker.transformation.powerMultiplier : 1;
    const baseDmg = (attacker.force * 4.4 + (wp ? wp.damageBonus * 2 : 0)) * mult;

    if (tech === "ki_volley") {
      for (let i = 0; i < 3; i++) {
        this.projectiles.push({
          x: attacker.x + attacker.facing * (36 + i * 18),
          y: attacker.y - 44 + (i - 1) * 14,
          vx: attacker.facing * 650,
          vy: (i - 1) * 35,
          ownerId: attacker.id,
          color: attacker.appearance.kiBlastColor,
          radius: 13,
          damage: baseDmg * 0.48,
          life: 1.3,
          kind: "blast",
        });
      }
    } else if (tech === "shuriken_seal") {
      this.projectiles.push({
        x: attacker.x + attacker.facing * 42,
        y: attacker.y - 46,
        vx: attacker.facing * 860,
        vy: 0,
        ownerId: attacker.id,
        color: attacker.appearance.kiBlastColor,
        radius: 14,
        damage: baseDmg * 0.95,
        life: 1.4,
        kind: "shuriken",
      });
    } else if (tech === "rift_wave") {
      this.projectiles.push({
        x: attacker.x + attacker.facing * 46,
        y: attacker.y - 46,
        vx: attacker.facing * 560,
        vy: 0,
        ownerId: attacker.id,
        color: attacker.appearance.kiBlastColor,
        radius: 24,
        damage: baseDmg * 1.15,
        life: 1.5,
        guardBreak: true,
        kind: "wave",
      });
    } else {
      // spirit_orb: homing Dragon Heroes Spirit Ball
      this.projectiles.push({
        x: attacker.x + attacker.facing * 48,
        y: attacker.y - 52,
        vx: attacker.facing * 380,
        vy: -20,
        ownerId: attacker.id,
        color: attacker.appearance.kiBlastColor,
        radius: 26,
        damage: baseDmg * 1.25,
        life: 2.4,
        homing: true,
        kind: "orb",
      });
    }

    dragonPixelAudio.playSfx("kiblast", { volume: 0.65, pitchJitter: 0.06 });
    if (padSlot >= 0) sharedGamepadManager.rumble(80, 0.3, 0.4, padSlot);
  }

  private performUltimate(attacker: FighterEntity, padSlot = -1): void {
    const cost = Math.max(15, Math.round(attacker.maxKi * 0.45));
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
    const mult = attacker.transformed ? attacker.transformation.powerMultiplier : 1;
    const dmg = attacker.force * 10.5 * mult * (1 + attacker.weaponMasteryLevel * 0.06);
    const col = attacker.transformed ? attacker.transformation.auraColor : attacker.appearance.kiBlastColor;
    const ult = attacker.loadout.ultimate;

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
          vx: attacker.facing * 760,
          vy: i * 95,
          ownerId: attacker.id,
          color: col,
          radius: 20,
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
        vx: attacker.facing * 840,
        vy: 0,
        ownerId: attacker.id,
        color: col,
        radius: 34,
        damage: dmg,
        life: 1.4,
        guardBreak: true,
        kind: "beam",
      });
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
      this.addVfx("hit", target.x + target.facing * 18, target.y - 48, 0.28, 1.3);
      this.addFloat(target.x, target.y - 108, `PARADE PARFAITE +${bonusKi} KI`, "#22c55e");
      dragonPixelAudio.playSfx("block_strong", { volume: 0.85 });
      return;
    }

    if (target.state === "guard" && !guardBreak) {
      const chip = Math.max(1, Math.round(amount * 0.2));
      target.hp = Math.max(1, target.hp - chip);
      target.vx = knockX * 0.35;
      this.addVfx("hit", target.x, target.y - 48, 0.2, 0.75);
      this.addFloat(target.x, target.y - 84, `BLOQUÉ -${chip}`, "#38bdf8");
      dragonPixelAudio.playSfx("block", { volume: 0.65, pitchJitter: 0.06 });
      if (target.isPlayer) sharedGamepadManager.rumble(55, 0.25, 0.25, 0);
      return;
    }

    const dmg = Math.max(1, Math.round(amount));
    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 0.14;
    target.state = target.hp <= 0 ? "ko" : "hit";
    target.stateTimer = target.hp <= 0 ? 1.5 : 0.24;
    target.vx = knockX;
    target.vy = knockY;
    target.onGround = false;

    attacker.comboCount += 1;
    attacker.comboDamage += dmg;
    attacker.comboWindow = 1.25;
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
      this.addFloat(target.x, target.y - 125, "PHASE 2 : RAGE !", "#f43f5e");
      this.pushFeed(`${target.name} déchaîne sa Phase 2 !`);
      this.shake(12, 0.35);
      dragonPixelAudio.playSfx("transform", { volume: 0.9 });
      sharedGamepadManager.rumble(320, 0.7, 0.95, 0);
    }

    const hitX = (attacker.x + target.x) * 0.5;
    const hitY = target.y - 48;
    if (tier === "ultimate" || tier === "heavy") {
      this.addVfx("explosion", target.x, hitY, 0.42, tier === "ultimate" ? 1.35 : 0.85);
      this.hitstopTimer = tier === "ultimate" ? 0.065 : 0.04;
      this.shake(tier === "ultimate" ? 11 : 6, 0.2);
    } else {
      this.addVfx("hit", hitX, hitY, 0.24, isCrit ? 1.25 : 0.95);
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
    dragonPixelAudio.playSfx(sfx, { volume: 0.72, pitchJitter: 0.08 });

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
    this.addVfx("explosion", victim.x, victim.y - 45, 0.55, 1.5);
    this.shake(12, 0.35);
    dragonPixelAudio.playSfx("ko", { volume: 0.9 });
    sharedGamepadManager.rumble(420, 0.8, 1.0, 0);

    if (victim.isPlayer) {
      if (
        this.mode === "pvp" ||
        this.mode === "boss_raid" ||
        this.mode === "tournament" ||
        this.mode === "local_2p"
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

    if (
      this.mode === "pvp" ||
      this.mode === "boss_raid" ||
      this.mode === "tournament" ||
      this.mode === "local_2p"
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
    if (this.mode === "local_2p") {
      this.koBanner = result === "win" ? "VICTOIRE JOUEUR 1 !" : "VICTOIRE JOUEUR 2 !";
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
    }
    if (bot.stunTimer > 0 || bot.stateTimer > 0) return;

    const target = this.closestOpponent(bot);
    if (!target) return;
    bot.downHeld = false;

    const isRageBoss = Boolean(bot.isBoss && bot.bossPhase === 2);
    // Intelligence level 1..10 drives reaction speed, defense, combo length & platform awareness
    const iq = Math.max(1, Math.min(10, bot.aiLevel + (isRageBoss ? 2 : 0)));
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = Math.hypot(dx, dy);
    bot.facing = dx >= 0 ? 1 : -1;

    // 1. Hazard Avoidance: never fall passively into lava/void!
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
      } else if (dist < 460) {
        if (bot.ki < bot.maxKi * 0.25 && dist > 260 && r < 0.45) {
          bot.aiAction = "charge";
        } else if (r < 0.34 + iq * 0.02 && bot.ki >= 10) {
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
    if (f.stunTimer > 0) f.stunTimer = Math.max(0, f.stunTimer - dt);
    if (f.comboWindow > 0) {
      f.comboWindow = Math.max(0, f.comboWindow - dt);
      if (f.comboWindow === 0) {
        f.comboCount = 0;
        f.comboDamage = 0;
      }
    }

    if (f.alive) {
      const baseRegen = f.isPlayer ? this.playerStats.kiRegenPerSec : 1.6;
      if (f.transformed && !f.isBoss) {
        f.ki = Math.max(0, f.ki - f.transformation.kiDrainPerSecond * dt);
        if (f.ki <= 0) f.transformed = false;
      } else {
        f.ki = Math.min(f.maxKi, f.ki + baseRegen * dt);
      }
      if (f.flying) {
        f.ki = Math.max(0, f.ki - 1.1 * dt);
        if (f.ki <= 0.2) f.flying = false;
      }
    }
  }

  private updatePhysics(f: FighterEntity, dt: number): void {
    const halfW = 18;
    const bodyH = 74;
    const prevX = f.x;
    const prevY = f.y;

    if (!f.flying) f.vy = Math.min(1100, f.vy + 1550 * dt);

    // 1. Axis-separated X movement + solid wall collision resolution
    f.x += f.vx * dt;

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

    // Resolve horizontal collision against solid (non-one-way) platforms / pillars
    for (const plat of this.map.platforms) {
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

    for (const plat of this.map.platforms) {
      const withinX = f.x + (halfW - 2) > plat.x && f.x - (halfW - 2) < plat.x + plat.w;
      if (!withinX) continue;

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
          f.y = plat.y;
          f.vy = 0;
          f.onGround = true;
          f.jumpsLeft = 2;
          f.coyoteTimer = 0.12;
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
            this.hitstopTimer = 0.08;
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

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (pr.life <= 0 || pr.x < -80 || pr.x > this.map.width + 80) continue;

      let hit = false;
      for (const t of targets) {
        if (!t.alive || t.invulnTimer > 0) continue;
        if (Math.abs(pr.x - t.x) < pr.radius + 24 && Math.abs(pr.y - (t.y - 44)) < pr.radius + 36) {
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
      if (!hit) alive.push(pr);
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
  }

  private render(): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;

    // Smooth dynamic camera tracking across large multi-tier arenas
    const focusTarget =
      this.mode === "battle_royale"
        ? { x: this.player.x + this.player.facing * 90, y: this.player.y - 60 }
        : (() => {
            const opp = this.closestAliveBot(this.player) ?? this.bots[0];
            if (!opp) return { x: this.player.x, y: this.player.y - 60 };
            // Weighted midpoint favoring P1 when opponent is very far away
            const dist = Math.abs(opp.x - this.player.x);
            const wOpp = dist > this.viewW * 0.72 ? 0.25 : 0.45;
            return {
              x: this.player.x * (1 - wOpp) + opp.x * wOpp,
              y: this.player.y * 0.6 + opp.y * 0.4 - 60,
            };
          })();

    const maxCamX = Math.max(0, this.map.width - this.viewW);
    const maxCamY = Math.max(0, this.map.height - this.viewH);
    const desiredCamX = Math.max(0, Math.min(maxCamX, focusTarget.x - this.viewW * 0.5));
    const desiredCamY = Math.max(0, Math.min(maxCamY, focusTarget.y - this.viewH * 0.54));
    this.cameraX += (desiredCamX - this.cameraX) * 0.14;
    this.cameraY += (desiredCamY - this.cameraY) * 0.14;

    const camX = Math.round(this.cameraX);
    const camY = Math.round(this.cameraY);

    ctx.save();
    if (this.shakeTime > 0) {
      const sx = (Math.random() * 2 - 1) * this.shakeMag;
      const sy = (Math.random() * 2 - 1) * this.shakeMag;
      ctx.translate(sx, sy);
    }

    // 1. Screen-space parallax backdrop
    drawArenaBackdrop(ctx, this.map, this.elapsed, camX, camY, this.viewW, this.viewH);

    // 2. World-space camera transform
    ctx.save();
    ctx.translate(-camX, -camY);

    drawArenaWorldPlatforms(ctx, this.map, this.elapsed);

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

    for (const bot of this.bots) {
      if (!bot.alive && bot.state !== "ko") continue;
      const botAttackProg =
        bot.stateTimer > 0 && bot.stateDuration > 0
          ? 1 - bot.stateTimer / bot.stateDuration
          : 0;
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
      });
      this.drawOverheadBar(ctx, bot);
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
    });
    if (this.mode === "local_2p" || this.mode === "battle_royale") {
      this.drawOverheadBar(ctx, this.player);
    }

    for (const pr of this.projectiles) {
      drawKiBlastSprite(ctx, pr.x, pr.y, pr.vx, pr.vy, pr.color, pr.radius, pr.kind, this.elapsed);
    }

    for (const v of this.vfxBursts) {
      drawVfxSprite(ctx, v.kind, v.x, v.y, v.age / v.duration, v.scale, v.facing);
    }

    for (const fl of this.floats) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, fl.life * 1.6);
      ctx.font = "900 18px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#020617";
      ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
      ctx.restore();
    }

    ctx.restore(); // end world transform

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

      // Camera viewport box
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(mx + camX * sx, my + camY * sy, this.viewW * sx, this.viewH * sy);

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
    const opp = this.closestAliveBot(this.player) ?? this.bots[0]!;
    const aliveBots = this.bots.filter((b) => b.alive && !b.isMinion && !b.isWorldBoss).length;
    const activeMinions = this.bots.filter((b) => b.alive && b.isMinion).length;
    const activeWb = this.bots.find((b) => b.alive && b.isWorldBoss) ?? null;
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
    });
  }
}
