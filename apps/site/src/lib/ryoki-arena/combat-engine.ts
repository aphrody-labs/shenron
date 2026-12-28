// SPDX-License-Identifier: Apache-2.0
import {
  DEFAULT_APPEARANCE,
  DEFAULT_TRANSFORMATION,
  WEAPONS,
  battleRoyaleKillReward,
} from "./catalog";
import { drawArenaBackground, drawPixelFighter } from "./pixel-renderer";
import type {
  AppearanceConfig,
  ArenaMapDef,
  CombatHudSnapshot,
  ComputedStats,
  FighterAnimState,
  GameMode,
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
  };
}

interface FighterEntity {
  id: string;
  isPlayer: boolean;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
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
  appearance: AppearanceConfig;
  transformation: TransformationConfig;
  state: FighterAnimState;
  stateTimer: number;
  comboStep: number;
  comboWindow: number;
  comboCount: number;
  comboDamage: number;
  hitFlash: number;
  invulnTimer: number;
  aiTimer: number;
  aiAction: string;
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
  kind: "blast" | "beam" | "shuriken" | "wave";
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
}

export interface CombatCallbacks {
  onHudUpdate: (snapshot: CombatHudSnapshot) => void;
  onMatchEnd: (result: "win" | "loss", opponentName: string) => void;
  onBrKill: (streak: number, reward: number, victimName: string) => void;
}

const AI_ROSTER: Array<{
  name: string;
  hairColor: string;
  topColor: string;
  auraColor: string;
  weapon: WeaponId;
}> = [
  { name: "Kaito", hairColor: "#0f172a", topColor: "#f97316", auraColor: "#38bdf8", weapon: "gants" },
  { name: "Vexor", hairColor: "#1e293b", topColor: "#1d4ed8", auraColor: "#a855f7", weapon: "epee" },
  { name: "Zeph", hairColor: "#facc15", topColor: "#0f172a", auraColor: "#facc15", weapon: "katana" },
  { name: "Nora", hairColor: "#ec4899", topColor: "#6d28d9", auraColor: "#ec4899", weapon: "faux" },
  { name: "Rax", hairColor: "#ef4444", topColor: "#334155", auraColor: "#ef4444", weapon: "pistolet" },
  { name: "Taro", hairColor: "#f8fafc", topColor: "#f59e0b", auraColor: "#fb923c", weapon: "lance" },
];

export class RyokiCombatEngine {
  private map: ArenaMapDef;
  private mode: GameMode;
  private callbacks: CombatCallbacks;
  private player: FighterEntity;
  private bots: FighterEntity[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private feed: string[] = [];
  private input: InputState = createEmptyInput();
  private prevInput: InputState = createEmptyInput();
  private phase: "ready" | "fighting" | "victory" | "defeat" = "fighting";
  private time = 0;
  private hitstop = 0;
  private shake = 0;
  private brStreak = 0;
  private brTotalEarned = 0;
  private koBanner: string | null = null;
  private koTimer = 0;
  private ryokiBalance: number;
  private hudThrottle = 0;
  private muted = false;

  constructor(params: {
    map: ArenaMapDef;
    mode: GameMode;
    playerName: string;
    stats: ComputedStats;
    appearance: AppearanceConfig;
    transformation: TransformationConfig;
    weapon: WeaponId;
    weaponMasteryLevel: number;
    ryokiBalance: number;
    callbacks: CombatCallbacks;
  }) {
    this.map = params.map;
    this.mode = params.mode;
    this.callbacks = params.callbacks;
    this.ryokiBalance = params.ryokiBalance;

    this.player = {
      id: "player",
      isPlayer: true,
      name: params.appearance.fighterName || params.playerName,
      x: 280,
      y: 440,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      flying: false,
      hp: params.stats.hp,
      maxHp: params.stats.hp,
      ki: params.stats.ki,
      maxKi: params.stats.ki,
      force: params.stats.force,
      speedStat: params.stats.speed,
      walkSpeed: params.stats.walkSpeedPx,
      runSpeed: params.stats.runSpeedPx,
      sprintSpeed: params.stats.sprintSpeedPx,
      canMaxSprint: params.stats.canMaxSprint,
      speedTier: 2,
      transformed: false,
      weapon: params.weapon,
      weaponMasteryLevel: params.weaponMasteryLevel,
      appearance: params.appearance,
      transformation: params.transformation,
      state: "idle",
      stateTimer: 0,
      comboStep: 0,
      comboWindow: 0,
      comboCount: 0,
      comboDamage: 0,
      hitFlash: 0,
      invulnTimer: 0,
      aiTimer: 0,
      aiAction: "idle",
      respawnTimer: 0,
      alive: true,
    };

    if (this.mode === "battle_royale") {
      for (let i = 0; i < 4; i++) {
        this.bots.push(this.createBot(i, 580 + i * 160));
      }
      this.pushFeed("Battle Royale ouvert 24/7 — Enchainez les KO !");
    } else if (this.mode === "training") {
      const dummy = this.createBot(0, 880);
      dummy.name = "Mannequin Z";
      dummy.maxHp = 9999;
      dummy.hp = 9999;
      this.bots.push(dummy);
      this.pushFeed("Dojo d'entrainement — Testez vos combos FighterZ !");
    } else {
      const rival = this.createBot(Math.floor(Math.random() * AI_ROSTER.length), 960);
      this.bots.push(rival);
      this.pushFeed(`Duel 1v1 (mise : 10 Ryoki) vs ${rival.name}`);
    }
  }

  private createBot(idx: number, x: number): FighterEntity {
    const template = AI_ROSTER[idx % AI_ROSTER.length]!;
    const hpScale = this.mode === "battle_royale" ? 0.75 : 1.0;
    const maxHp = Math.round(this.player.maxHp * hpScale);
    return {
      id: `bot_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      isPlayer: false,
      name: template.name,
      x,
      y: 380,
      vx: 0,
      vy: 0,
      facing: -1,
      onGround: false,
      flying: false,
      hp: maxHp,
      maxHp,
      ki: this.player.maxKi,
      maxKi: this.player.maxKi,
      force: Math.max(1.8, this.player.force * (this.mode === "battle_royale" ? 0.72 : 0.92)),
      speedStat: this.player.speedStat,
      walkSpeed: 175,
      runSpeed: 265,
      sprintSpeed: 360,
      canMaxSprint: false,
      speedTier: 2,
      transformed: false,
      weapon: template.weapon,
      weaponMasteryLevel: 1,
      appearance: {
        ...DEFAULT_APPEARANCE,
        fighterName: template.name,
        hairColor: template.hairColor,
        topColor: template.topColor,
        bottomColor: template.topColor,
        auraColor: template.auraColor,
        kiBlastColor: template.auraColor,
      },
      transformation: {
        ...DEFAULT_TRANSFORMATION,
        auraColor: template.auraColor,
      },
      state: "idle",
      stateTimer: 0,
      comboStep: 0,
      comboWindow: 0,
      comboCount: 0,
      comboDamage: 0,
      hitFlash: 0,
      invulnTimer: 0,
      aiTimer: 0.4 + Math.random() * 0.6,
      aiAction: "approach",
      respawnTimer: 0,
      alive: true,
    };
  }

  public setInput(next: Partial<InputState>) {
    this.input = { ...this.input, ...next };
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public setRyokiBalance(value: number) {
    this.ryokiBalance = value;
  }

  public cycleSpeedTier() {
    if (this.player.speedTier === 1) {
      this.player.speedTier = 2;
      this.pushFeed("Vitesse : Course");
    } else if (this.player.speedTier === 2) {
      if (this.player.canMaxSprint) {
        this.player.speedTier = 3;
        this.pushFeed("Vitesse : Sprint Max !");
      } else {
        this.player.speedTier = 1;
        this.pushFeed("Vitesse : Marche (Sprint Max requis niv. 2)");
      }
    } else {
      this.player.speedTier = 1;
      this.pushFeed("Vitesse : Marche");
    }
  }

  public toggleFlight() {
    if (!this.player.alive) return;
    if (this.player.flying) {
      this.player.flying = false;
      this.pushFeed("Vol de ki desactive");
    } else if (this.player.ki >= 1) {
      this.player.flying = true;
      this.player.vy = -120;
      this.pushFeed("Vol de ki active !");
    } else {
      this.pushFeed("KI INSUFFISANT");
    }
  }

  private pushFeed(msg: string) {
    this.feed = [msg, ...this.feed].slice(0, 5);
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed = 180) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        color,
        size: 3 + Math.floor(Math.random() * 4),
        life: 0.25 + Math.random() * 0.35,
        maxLife: 0.6,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string) {
    this.texts.push({ x, y, vy: -55, text, color, life: 0.85 });
  }

  public step(rawDt: number) {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    if (this.koTimer > 0) {
      this.koTimer = Math.max(0, this.koTimer - dt);
      if (this.koTimer === 0) this.koBanner = null;
    }

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      this.emitHud(dt);
      return;
    }

    if (this.phase === "fighting") {
      this.updatePlayerInput(dt);
      for (const bot of this.bots) {
        if (this.mode !== "training") {
          this.updateBotAi(bot, dt);
        }
      }
    }

    this.updateFighterPhysics(this.player, dt);
    for (const bot of this.bots) {
      if (!bot.alive && this.mode === "battle_royale") {
        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) {
          bot.hp = bot.maxHp;
          bot.ki = bot.maxKi;
          bot.x = 180 + Math.random() * (this.map.width - 360);
          bot.y = 240;
          bot.alive = true;
          bot.state = "idle";
          this.spawnParticles(bot.x, bot.y - 24, bot.appearance.auraColor, 12, 160);
        }
        continue;
      }
      this.updateFighterPhysics(bot, dt);
    }

    this.updateProjectiles(dt);
    this.updateParticles(dt);

    // Training dummy auto-heals
    if (this.mode === "training" && this.bots[0] && this.bots[0].hp < 1500) {
      this.bots[0].hp = this.bots[0].maxHp;
      this.player.ki = this.player.maxKi;
    }

    this.prevInput = { ...this.input };
    this.emitHud(dt);
  }

  private justPressed(key: keyof InputState): boolean {
    return this.input[key] && !this.prevInput[key];
  }

  private updatePlayerInput(dt: number) {
    const p = this.player;
    if (!p.alive) return;

    if (this.justPressed("flyToggle")) {
      this.toggleFlight();
    }
    if (this.justPressed("sprintToggle")) {
      this.cycleSpeedTier();
    }

    // Transformation toggle
    if (this.justPressed("transform")) {
      if (p.transformed) {
        p.transformed = false;
        this.pushFeed("Transformation desactivee");
      } else if (p.ki >= p.maxKi * 0.35) {
        p.transformed = true;
        this.shake = 10;
        this.spawnParticles(p.x, p.y - 30, p.transformation.auraColor, 24, 260);
        this.spawnText(p.x, p.y - 90, p.transformation.name.toUpperCase(), p.transformation.auraColor);
        this.pushFeed(`${p.transformation.name} active !`);
      } else {
        this.pushFeed("KI INSUFFISANT (35% requis)");
      }
    }

    // Super Dash homing toward nearest alive enemy
    if (this.justPressed("superDash")) {
      const target = this.findNearestEnemy(p);
      if (target && p.ki >= 1.5) {
        p.ki = Math.max(0, p.ki - 1.5);
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        p.vx = (dx / dist) * 680;
        p.vy = (dy / dist) * 480;
        p.facing = dx >= 0 ? 1 : -1;
        p.flying = true;
        this.spawnParticles(p.x, p.y - 24, p.appearance.auraColor, 14, 200);
      } else if (p.ki < 1.5) {
        this.pushFeed("KI INSUFFISANT");
      }
    }

    // Active attack lock
    if (p.stateTimer > 0 && (p.state === "hit" || p.state === "ultimate")) {
      return;
    }

    // Ki Charge
    if (this.input.charge && !this.input.guard) {
      p.state = "charge";
      p.vx *= 0.78;
      p.ki = Math.min(p.maxKi, p.ki + (4.2 + p.maxKi * 0.14) * dt);
      if (Math.random() < 0.35) {
        this.spawnParticles(
          p.x + (Math.random() - 0.5) * 32,
          p.y - 10,
          p.transformed ? p.transformation.auraColor : p.appearance.auraColor,
          1,
          90,
        );
      }
      return;
    }

    // Guard / Z-Vanish
    if (this.input.guard) {
      if (this.justPressed("guard") && p.ki >= 2) {
        const threat = this.findNearestEnemy(p);
        if (threat && Math.hypot(threat.x - p.x, threat.y - p.y) < 160) {
          // Z-Vanish behind enemy!
          p.ki = Math.max(0, p.ki - 2);
          this.spawnParticles(p.x, p.y - 28, "#f8fafc", 10, 180);
          p.x = Math.max(40, Math.min(this.map.width - 40, threat.x - threat.facing * 58));
          p.y = threat.y;
          p.facing = threat.facing;
          p.invulnTimer = 0.28;
          this.spawnText(p.x, p.y - 78, "VANISH!", "#38bdf8");
        }
      }
      p.state = "guard";
      p.vx *= 0.7;
      return;
    }

    // Attacks (FighterZ-style auto-combo chain: L -> L -> L -> H, M -> M -> S)
    if (this.justPressed("light")) {
      this.performMelee(p, "light");
      return;
    }
    if (this.justPressed("medium")) {
      this.performMelee(p, "medium");
      return;
    }
    if (this.justPressed("heavy")) {
      this.performMelee(p, "heavy");
      return;
    }
    if (this.justPressed("special")) {
      this.performSpecial(p);
      return;
    }
    if (this.justPressed("ultimate")) {
      this.performUltimate(p);
      return;
    }

    // Movement
    const speedMult = p.transformed ? p.transformation.speedMultiplier : 1;
    const weaponSpd = p.weapon !== "none" ? WEAPONS[p.weapon].speedBonus : 0;
    const activeSpeed =
      (p.speedTier === 3 && p.canMaxSprint
        ? p.sprintSpeed
        : p.speedTier === 2
          ? p.runSpeed
          : p.walkSpeed) *
        speedMult +
      weaponSpd;

    let moveX = 0;
    if (this.input.left) moveX -= 1;
    if (this.input.right) moveX += 1;

    if (moveX !== 0) {
      p.vx = moveX * activeSpeed;
      p.facing = moveX > 0 ? 1 : -1;
      if (p.stateTimer <= 0) {
        p.state = p.flying
          ? "fly"
          : p.speedTier === 3 && p.canMaxSprint
            ? "sprint"
            : p.speedTier === 2
              ? "run"
              : "walk";
      }
    } else {
      p.vx *= p.onGround ? 0.75 : 0.92;
      if (p.stateTimer <= 0) p.state = p.flying ? "fly" : "idle";
    }

    if (p.flying) {
      if (this.input.up) p.vy = -activeSpeed * 0.75;
      else if (this.input.down) p.vy = activeSpeed * 0.75;
      else p.vy *= 0.8;
      p.ki = Math.max(0, p.ki - 0.55 * dt);
      if (p.ki <= 0) {
        p.flying = false;
        this.pushFeed("KI INSUFFISANT (atterrissage)");
      }
    } else if (this.justPressed("up") && p.onGround) {
      p.vy = -610;
      p.onGround = false;
      p.state = "jump";
    }
  }

  private performMelee(attacker: FighterEntity, kind: "light" | "medium" | "heavy") {
    const weaponDef = attacker.weapon !== "none" ? WEAPONS[attacker.weapon] : null;
    const masteryBonus = attacker.weaponMasteryLevel * 0.45;
    const mult = attacker.transformed ? attacker.transformation.powerMultiplier : 1;
    const baseDmg =
      kind === "light" ? attacker.force * 1.15 : kind === "medium" ? attacker.force * 1.65 : attacker.force * 2.4;
    const damage = Math.max(
      1,
      Math.round((baseDmg + (weaponDef ? weaponDef.damageBonus + masteryBonus : 0)) * mult),
    );
    const range = (weaponDef ? weaponDef.range : 58) + (kind === "heavy" ? 18 : 0);

    attacker.state = kind;
    attacker.stateTimer = kind === "light" ? 0.16 : kind === "medium" ? 0.24 : 0.34;
    attacker.comboStep = attacker.comboWindow > 0 ? (attacker.comboStep + 1) % 4 : 1;
    attacker.comboWindow = 0.7;
    attacker.vx = attacker.facing * (kind === "heavy" ? 170 : 95);

    const targets = attacker.isPlayer ? this.bots : [this.player];
    for (const t of targets) {
      if (!t.alive || t.invulnTimer > 0) continue;
      const dx = (t.x - attacker.x) * attacker.facing;
      const dy = Math.abs(t.y - attacker.y);
      if (dx >= -18 && dx <= range + 34 && dy <= 76) {
        const kb = kind === "heavy" ? 420 : kind === "medium" ? 210 : 110;
        const launchY = kind === "heavy" ? -280 : -90;
        this.applyDamage(attacker, t, damage, kb, launchY);
      }
    }
  }

  private performSpecial(attacker: FighterEntity) {
    const cost = 2;
    if (attacker.ki < cost) {
      if (attacker.isPlayer) this.pushFeed("KI INSUFFISANT");
      return;
    }
    attacker.ki -= cost;
    attacker.state = "special";
    attacker.stateTimer = 0.22;
    const mult = attacker.transformed ? attacker.transformation.powerMultiplier : 1;
    const weaponDef = attacker.weapon !== "none" ? WEAPONS[attacker.weapon] : null;
    const isShuriken = attacker.weapon === "katana";
    const isWave = attacker.weapon === "faux";
    const color = weaponDef?.hasProjectile
      ? weaponDef.accentColor
      : attacker.transformed
        ? attacker.transformation.auraColor
        : attacker.appearance.kiBlastColor;
    this.projectiles.push({
      x: attacker.x + attacker.facing * 26,
      y: attacker.y - 42,
      vx: attacker.facing * (attacker.weapon === "pistolet" ? 760 : 560),
      vy: 0,
      ownerId: attacker.id,
      color,
      radius: isWave ? 22 : isShuriken ? 10 : 12,
      damage: Math.max(2, Math.round((attacker.force * 2.2 + (attacker.weaponMasteryLevel * 0.6)) * mult)),
      life: 1.6,
      kind: isShuriken ? "shuriken" : isWave ? "wave" : "blast",
    });
  }

  private performUltimate(attacker: FighterEntity) {
    const cost = Math.min(attacker.maxKi, 6);
    if (attacker.ki < cost) {
      if (attacker.isPlayer) this.pushFeed("KI INSUFFISANT (Ultime)");
      return;
    }
    attacker.ki -= cost;
    attacker.state = "ultimate";
    attacker.stateTimer = 0.45;
    attacker.vx = 0;
    this.shake = 12;
    const mult = attacker.transformed ? attacker.transformation.powerMultiplier : 1;
    const color = attacker.transformed
      ? attacker.transformation.auraColor
      : attacker.appearance.kiBlastColor;
    this.projectiles.push({
      x: attacker.x + attacker.facing * 36,
      y: attacker.y - 44,
      vx: attacker.facing * 820,
      vy: 0,
      ownerId: attacker.id,
      color,
      radius: 34,
      damage: Math.max(8, Math.round((attacker.force * 5.2 + attacker.weaponMasteryLevel * 1.4) * mult)),
      life: 1.1,
      kind: "beam",
    });
    if (attacker.isPlayer) {
      this.spawnText(attacker.x, attacker.y - 96, "ULTIME !", color);
    }
  }

  private applyDamage(
    attacker: FighterEntity,
    target: FighterEntity,
    rawDmg: number,
    knockbackX: number,
    launchY: number,
  ) {
    const guarded = target.state === "guard";
    const dmg = guarded ? Math.max(1, Math.round(rawDmg * 0.25)) : rawDmg;
    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 0.14;
    target.vx = attacker.facing * (guarded ? knockbackX * 0.3 : knockbackX);
    if (!guarded) {
      target.vy = launchY;
      target.onGround = false;
      target.state = "hit";
      target.stateTimer = 0.2;
      this.hitstop = Math.min(0.06, 0.025 + dmg * 0.002);
      this.shake = Math.min(12, 3 + dmg * 0.4);
      attacker.comboCount += 1;
      attacker.comboDamage += dmg;
      attacker.comboWindow = 1.6;
    }

    // Small ki gain on hit (FighterZ loop)
    attacker.ki = Math.min(attacker.maxKi, attacker.ki + 0.65);

    this.spawnParticles(
      target.x,
      target.y - 38,
      guarded ? "#93c5fd" : attacker.transformed ? attacker.transformation.auraColor : "#facc15",
      guarded ? 5 : 10,
      200,
    );
    this.spawnText(
      target.x + (Math.random() - 0.5) * 20,
      target.y - 76,
      guarded ? `PARÉ -${dmg}` : `-${dmg}`,
      guarded ? "#bae6fd" : "#fef08a",
    );

    if (target.hp <= 0 && target.alive) {
      this.handleKo(attacker, target);
    }
  }

  private handleKo(attacker: FighterEntity, victim: FighterEntity) {
    victim.alive = false;
    victim.state = "ko";
    this.shake = 16;
    this.spawnParticles(victim.x, victim.y - 32, "#f97316", 32, 320);

    if (this.mode === "battle_royale") {
      if (attacker.isPlayer) {
        this.brStreak += 1;
        const reward = battleRoyaleKillReward(this.brStreak);
        this.brTotalEarned += reward;
        this.koBanner = `KO x${this.brStreak} ! +${reward} Ryoki`;
        this.koTimer = 2.0;
        this.pushFeed(`KO sur ${victim.name} — Serie x${this.brStreak} (+${reward} Ryoki)`);
        this.callbacks.onBrKill(this.brStreak, reward, victim.name);
      } else if (victim.isPlayer) {
        this.brStreak = 0;
        this.phase = "defeat";
        this.koBanner = "K.O. — Serie reinitialisee";
        this.koTimer = 3.0;
      }
      victim.respawnTimer = 2.8;
      return;
    }

    if (this.mode === "pvp") {
      if (victim.isPlayer) {
        this.phase = "defeat";
        this.koBanner = "DEFAITE (-10 Ryoki)";
        this.callbacks.onMatchEnd("loss", attacker.name);
      } else {
        this.phase = "victory";
        this.koBanner = "VICTOIRE ! (+30 Ryoki)";
        this.callbacks.onMatchEnd("win", victim.name);
      }
    }
  }

  private updateBotAi(bot: FighterEntity, dt: number) {
    if (!bot.alive) return;
    const target = this.player;
    if (!target.alive) return;
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = Math.hypot(dx, dy);
    bot.facing = dx >= 0 ? 1 : -1;

    bot.aiTimer -= dt;
    if (bot.aiTimer <= 0) {
      bot.aiTimer = 0.25 + Math.random() * 0.45;
      if (dist > 280) {
        bot.aiAction = Math.random() < 0.35 && bot.ki >= 2 ? "special" : "approach";
      } else if (dist > 95) {
        bot.aiAction = Math.random() < 0.5 ? "approach" : Math.random() < 0.6 ? "special" : "charge";
      } else {
        const roll = Math.random();
        bot.aiAction = roll < 0.4 ? "light" : roll < 0.65 ? "medium" : roll < 0.8 ? "heavy" : "guard";
      }
    }

    if (bot.stateTimer > 0) return;

    if (bot.aiAction === "approach") {
      bot.vx = bot.facing * bot.runSpeed * 0.82;
      if (dy < -90 && bot.onGround) {
        bot.vy = -590;
        bot.onGround = false;
      }
      bot.state = "run";
    } else if (bot.aiAction === "light" || bot.aiAction === "medium" || bot.aiAction === "heavy") {
      this.performMelee(bot, bot.aiAction);
      bot.aiAction = "approach";
    } else if (bot.aiAction === "special") {
      this.performSpecial(bot);
      bot.aiAction = "approach";
    } else if (bot.aiAction === "charge") {
      bot.state = "charge";
      bot.vx *= 0.7;
      bot.ki = Math.min(bot.maxKi, bot.ki + 3 * dt);
    } else if (bot.aiAction === "guard") {
      bot.state = "guard";
      bot.vx *= 0.7;
    }
  }

  private updateFighterPhysics(f: FighterEntity, dt: number) {
    if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.stateTimer > 0) f.stateTimer = Math.max(0, f.stateTimer - dt);
    if (f.comboWindow > 0) {
      f.comboWindow = Math.max(0, f.comboWindow - dt);
      if (f.comboWindow === 0) {
        f.comboCount = 0;
        f.comboDamage = 0;
      }
    }

    // Transformation ki drain
    if (f.transformed && f.alive) {
      f.ki = Math.max(0, f.ki - f.transformation.kiDrainPerSecond * dt);
      if (f.ki <= 0) {
        f.transformed = false;
        if (f.isPlayer) this.pushFeed("Transformation terminee (Ki vide)");
      }
    } else if (f.alive) {
      f.ki = Math.min(f.maxKi, f.ki + 0.35 * dt);
    }

    const prevY = f.y;
    if (!f.flying) {
      f.vy += 1450 * dt;
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    // Horizontal bounds
    f.x = Math.max(30, Math.min(this.map.width - 30, f.x));
    f.y = Math.max(70, f.y);

    // Platform collision
    f.onGround = false;
    for (const plat of this.map.platforms) {
      if (f.x >= plat.x - 14 && f.x <= plat.x + plat.w + 14) {
        if (f.vy >= 0 && prevY <= plat.y + 12 && f.y >= plat.y) {
          f.y = plat.y;
          f.vy = 0;
          f.onGround = true;
          f.flying = false;
          break;
        }
      }
    }

    // Lava hazard bounce
    if (this.map.hazardY && f.y >= this.map.hazardY && f.alive) {
      f.y = this.map.hazardY;
      f.vy = -560;
      f.hp = Math.max(1, f.hp - 4);
      f.hitFlash = 0.2;
      this.spawnParticles(f.x, f.y, "#f97316", 12, 220);
      this.spawnText(f.x, f.y - 60, "LAVE -4", "#fb923c");
    }

    if (f.y > this.map.height - 16) {
      f.y = this.map.height - 16;
      f.vy = 0;
      f.onGround = true;
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i]!;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (pr.life <= 0 || pr.x < -60 || pr.x > this.map.width + 60) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const targets = pr.ownerId === "player" ? this.bots : [this.player];
      let hit = false;
      for (const t of targets) {
        if (!t.alive || t.invulnTimer > 0) continue;
        if (Math.hypot(pr.x - t.x, pr.y - (t.y - 36)) <= pr.radius + 26) {
          const attacker =
            pr.ownerId === "player"
              ? this.player
              : this.bots.find((b) => b.id === pr.ownerId) ?? this.player;
          this.applyDamage(attacker, t, pr.damage, pr.kind === "beam" ? 480 : 180, -140);
          hit = true;
          break;
        }
      }
      if (hit && pr.kind !== "beam") {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i]!;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const tx = this.texts[i]!;
      tx.y += tx.vy * dt;
      tx.life -= dt;
      if (tx.life <= 0) this.texts.splice(i, 1);
    }
  }

  private findNearestEnemy(from: FighterEntity): FighterEntity | null {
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

  private emitHud(dt: number) {
    this.hudThrottle += dt;
    if (this.hudThrottle < 0.08) return;
    this.hudThrottle = 0;
    const opp = this.findNearestEnemy(this.player) ?? this.bots[0] ?? this.player;
    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      timerSec: Math.floor(this.time),
      player: {
        name: this.player.name,
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        ki: this.player.ki,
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
        hp: opp.hp,
        maxHp: opp.maxHp,
        ki: opp.ki,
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
      },
      aliveBots: this.bots.filter((b) => b.alive).length,
      brStreak: this.brStreak,
      brTotalEarned: this.brTotalEarned,
      lastFeed: this.feed,
      koBanner: this.koBanner,
      ryokiBalance: this.ryokiBalance,
      canSprintMax: this.player.canMaxSprint,
      muted: this.muted,
    });
  }

  public render(ctx: CanvasRenderingContext2D) {
    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate(
        (Math.random() - 0.5) * this.shake * 1.4,
        (Math.random() - 0.5) * this.shake * 1.4,
      );
    }

    drawArenaBackground(ctx, this.map, this.time);

    // Bots
    for (const b of this.bots) {
      if (!b.alive && b.respawnTimer <= 1.2 && this.mode === "battle_royale") continue;
      drawPixelFighter(ctx, {
        x: b.x,
        y: b.y,
        facing: b.facing,
        state: b.state,
        time: this.time,
        appearance: b.appearance,
        transformation: b.transformation,
        transformed: b.transformed,
        charging: b.state === "charge",
        flying: b.flying,
        weapon: b.weapon,
        hitFlash: b.hitFlash,
        hpRatio: b.hp / Math.max(1, b.maxHp),
        kiRatio: b.ki / Math.max(1, b.maxKi),
        label: b.name,
        labelColor: "#f8fafc",
      });
    }

    // Player
    drawPixelFighter(ctx, {
      x: this.player.x,
      y: this.player.y,
      facing: this.player.facing,
      state: this.player.state,
      time: this.time,
      appearance: this.player.appearance,
      transformation: this.player.transformation,
      transformed: this.player.transformed,
      charging: this.player.state === "charge",
      flying: this.player.flying,
      weapon: this.player.weapon,
      hitFlash: this.player.hitFlash,
      hpRatio: this.player.hp / Math.max(1, this.player.maxHp),
      kiRatio: this.player.ki / Math.max(1, this.player.maxKi),
      label: this.player.name,
      labelColor: "#4ade80",
    });

    // Projectiles
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.fillStyle = pr.color;
      if (pr.kind === "beam") {
        ctx.fillRect(pr.x - 140, pr.y - pr.radius, 180, pr.radius * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(pr.x - 130, pr.y - pr.radius * 0.45, 160, pr.radius * 0.9);
      } else if (pr.kind === "shuriken") {
        ctx.translate(pr.x, pr.y);
        ctx.rotate(this.time * 22);
        ctx.fillRect(-10, -3, 20, 6);
        ctx.fillRect(-3, -10, 6, 20);
      } else {
        ctx.fillRect(pr.x - pr.radius, pr.y - pr.radius, pr.radius * 2, pr.radius * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(pr.x - pr.radius * 0.45, pr.y - pr.radius * 0.45, pr.radius * 0.9, pr.radius * 0.9);
      }
      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      ctx.restore();
    }

    // Floating combat text
    ctx.font = "bold 18px monospace";
    ctx.textAlign = "center";
    for (const tx of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, tx.life * 2);
      ctx.fillStyle = "#000000";
      ctx.fillText(tx.text, Math.round(tx.x) + 2, Math.round(tx.y) + 2);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, Math.round(tx.x), Math.round(tx.y));
      ctx.restore();
    }

    ctx.restore();
  }
}
