// SPDX-License-Identifier: Apache-2.0

import {
  CHARACTERS,
  getCharacter,
  type AnimState,
  type CharacterDefinition,
} from "./sprite-loader";

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 540;
export const GROUND_Y = 448;
export const ARENA_LEFT = 36;
export const ARENA_RIGHT = ARENA_WIDTH - 36;
export const ARENA_TOP = 64;

export type ArenaId = "budokai" | "paozu" | "wasteland" | "namek" | "cell_games" | "kaiohshin";
export type Difficulty = "easy" | "normal" | "hard";
export type SoloMode = "quick" | "tournament";

export interface FighterState {
  slot: "p1" | "p2";
  character: CharacterDefinition;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  ki: number;
  kiMax: number;
  formLevel: number;
  flying: boolean;
  guarding: boolean;
  charging: boolean;
  anim: AnimState;
  animTimer: number;
  animTime: number;
  comboStep: 0 | 1 | 2 | 3;
  comboResetTimer: number;
  attackCooldown: number;
  iFrames: number;
  hitstun: number;
  vanishCooldown: number;
  comboCount: number;
}

export interface Projectile {
  id: number;
  owner: "p1" | "p2";
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  isBeam: boolean;
  width: number;
  height: number;
  color: string;
  life: number;
}

export interface BeamClashState {
  active: boolean;
  x: number;
  y: number;
  tension: number; // -100 (p2 wins) to +100 (p1 wins)
  timer: number;
  p1Color: string;
  p2Color: string;
  damage: number;
}

export interface CombatParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingDamage {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface CombatInput {
  left?: boolean;
  right?: boolean;
  up?: boolean;
  down?: boolean;
  melee?: boolean;
  blast?: boolean;
  charge?: boolean;
  guardOrVanish?: boolean;
  special?: boolean;
  ultimate?: boolean;
  transform?: boolean;
  mash?: boolean;
}

export interface CombatCallbacks {
  onSfx?: (
    kind: "punch" | "blast" | "beam" | "transform" | "vanish" | "clash" | "ko" | "victory",
  ) => void;
  onWaveClear?: (wave: number, defeatedCharacterId: string) => void;
}

export interface MatchState {
  mode: SoloMode;
  difficulty: Difficulty;
  arena: ArenaId;
  wave: number;
  score: number;
  time: number;
  hitstop: number;
  screenShake: number;
  status: "playing" | "won" | "lost";
  p1: FighterState;
  p2: FighterState;
  projectiles: Projectile[];
  clash: BeamClashState | null;
  particles: CombatParticle[];
  floatingTexts: FloatingDamage[];
  nextId: number;
  aiDecisionTimer: number;
  aiDesiredAction: "approach" | "retreat" | "charge" | "guard" | "shoot";
}

function createFighter(slot: "p1" | "p2", characterId: string, x: number): FighterState {
  const def = getCharacter(characterId);
  return {
    slot,
    character: def,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: slot === "p1" ? 1 : -1,
    hp: def.stats.hp,
    maxHp: def.stats.hp,
    ki: Math.round(def.stats.kiMax * 0.4),
    kiMax: def.stats.kiMax,
    formLevel: 0,
    flying: false,
    guarding: false,
    charging: false,
    anim: "idle",
    animTimer: 0,
    animTime: 0,
    comboStep: 0,
    comboResetTimer: 0,
    attackCooldown: 0,
    iFrames: 0,
    hitstun: 0,
    vanishCooldown: 0,
    comboCount: 0,
  };
}

export function createMatch(opts: {
  p1Id: string;
  p2Id: string;
  arena: ArenaId;
  mode: SoloMode;
  difficulty: Difficulty;
}): MatchState {
  const p2 = createFighter("p2", opts.p2Id, ARENA_WIDTH - 200);
  if (opts.mode === "tournament") {
    p2.maxHp = Math.round(p2.maxHp * 0.9);
    p2.hp = p2.maxHp;
  }
  return {
    mode: opts.mode,
    difficulty: opts.difficulty,
    arena: opts.arena,
    wave: 1,
    score: 0,
    time: 0,
    hitstop: 0,
    screenShake: 0,
    status: "playing",
    p1: createFighter("p1", opts.p1Id, 200),
    p2,
    projectiles: [],
    clash: null,
    particles: [],
    floatingTexts: [],
    nextId: 1,
    aiDecisionTimer: 0,
    aiDesiredAction: "approach",
  };
}

function statMult(f: FighterState): number {
  const form =
    f.character.transformations[Math.min(f.formLevel, f.character.transformations.length - 1)] ??
    f.character.transformations[0]!;
  return form.statMultiplier;
}

function addParticles(m: MatchState, x: number, y: number, color: string, count: number): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 70 + Math.random() * 210;
    m.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      size: 3 + Math.random() * 5,
      color,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
    });
  }
}

function addFloatingText(m: MatchState, x: number, y: number, text: string, color: string): void {
  m.floatingTexts.push({
    id: m.nextId++,
    x,
    y,
    text,
    color,
    life: 0.85,
    maxLife: 0.85,
  });
}

function applyDamage(
  m: MatchState,
  attacker: FighterState,
  defender: FighterState,
  rawDamage: number,
  knockbackX: number,
  knockbackY: number,
  heavy: boolean,
  cb?: CombatCallbacks,
): void {
  if (defender.iFrames > 0 || defender.hp <= 0) return;

  const dmg = defender.guarding ? Math.max(1, Math.round(rawDamage * 0.2)) : Math.round(rawDamage);
  defender.hp = Math.max(0, defender.hp - dmg);

  if (defender.guarding) {
    addParticles(m, defender.x, defender.y - 36, "#38bdf8", 6);
    addFloatingText(m, defender.x, defender.y - 82, `${dmg}`, "#7dd3fc");
    defender.vx = knockbackX * 0.35;
  } else {
    attacker.comboCount += 1;
    defender.hitstun = heavy ? 0.32 : 0.16;
    defender.anim = "hit";
    defender.animTimer = defender.hitstun;
    defender.vx = knockbackX;
    defender.vy = knockbackY;
    if (heavy) {
      defender.iFrames = 0.75; // Anti-stunlock i-frames after launcher/special
      m.hitstop = 0.045;
      m.screenShake = 8;
    } else {
      m.hitstop = 0.022;
      m.screenShake = 3;
    }
    addParticles(m, defender.x, defender.y - 36, "#facc15", heavy ? 14 : 7);
    addFloatingText(m, defender.x, defender.y - 82, `-${dmg}`, heavy ? "#facc15" : "#fde047");
  }

  cb?.onSfx?.("punch");
}

function stepFighter(
  m: MatchState,
  f: FighterState,
  other: FighterState,
  input: CombatInput,
  dt: number,
  cb?: CombatCallbacks,
): void {
  f.animTime += dt;
  f.attackCooldown = Math.max(0, f.attackCooldown - dt);
  f.iFrames = Math.max(0, f.iFrames - dt);
  f.hitstun = Math.max(0, f.hitstun - dt);
  f.vanishCooldown = Math.max(0, f.vanishCooldown - dt);
  f.comboResetTimer = Math.max(0, f.comboResetTimer - dt);
  if (f.comboResetTimer === 0) f.comboStep = 0;

  if (f.animTimer > 0) {
    f.animTimer = Math.max(0, f.animTimer - dt);
    if (f.animTimer === 0 && f.hp > 0) f.anim = f.flying ? "fly" : "idle";
  }

  // Passive Ki regen
  f.ki = Math.min(f.kiMax, f.ki + f.character.stats.kiRegen * dt);

  if (f.hp <= 0) {
    f.anim = "ko";
    return;
  }

  // Always face opponent when neutral
  if (f.hitstun <= 0 && f.animTimer <= 0) {
    f.facing = other.x >= f.x ? 1 : -1;
  }

  const mult = statMult(f);
  const moveSpeed = f.character.stats.speed * mult;

  // Hitstun physics only
  if (f.hitstun > 0) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 680 * dt;
    f.vx *= 0.94;
  } else {
    // Guard & Z-Vanish
    f.guarding = Boolean(input.guardOrVanish);
    if (input.guardOrVanish && other.attackCooldown > 0.12 && f.vanishCooldown <= 0 && f.ki >= 20) {
      const dist = Math.abs(f.x - other.x);
      if (dist < 140) {
        f.ki -= 20;
        f.vanishCooldown = 1.4;
        f.iFrames = 0.25;
        f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, other.x - other.facing * 58));
        f.y = other.y;
        f.facing = other.x >= f.x ? 1 : -1;
        f.anim = "teleport";
        f.animTimer = 0.16;
        addParticles(m, f.x, f.y - 36, "#38bdf8", 10);
        cb?.onSfx?.("vanish");
      }
    }

    // Ki Charge
    f.charging = Boolean(input.charge && !f.guarding && f.animTimer <= 0);
    if (f.charging) {
      f.ki = Math.min(f.kiMax, f.ki + 38 * dt);
      f.anim = "ki_charge";
      m.screenShake = Math.max(m.screenShake, 1.5);
    }

    // Transformation
    if (input.transform && f.formLevel < f.character.transformations.length - 1 && f.ki >= 35) {
      f.ki -= 35;
      f.formLevel += 1;
      f.anim = "transform";
      f.animTimer = 0.35;
      f.iFrames = 0.4;
      const form = f.character.transformations[f.formLevel]!;
      addParticles(m, f.x, f.y - 36, form.auraColor, 22);
      addFloatingText(m, f.x, f.y - 96, form.name, form.auraColor);
      m.screenShake = 6;
      cb?.onSfx?.("transform");
    }

    // Movement & Free Flight
    if (!f.guarding && !f.charging) {
      let mx = 0;
      if (input.left) mx -= 1;
      if (input.right) mx += 1;
      f.vx = mx * moveSpeed;
      f.x += f.vx * dt;

      if (input.up) {
        if (f.y >= GROUND_Y - 2 && !f.flying) {
          f.vy = -340;
          f.flying = true;
        } else {
          f.flying = true;
          f.vy = -moveSpeed * 0.78;
        }
      } else if (input.down) {
        if (f.y < GROUND_Y) {
          f.flying = true;
          f.vy = moveSpeed * 0.85;
        }
      } else if (f.flying) {
        f.vy *= 0.85;
      }

      if (!f.flying && f.y < GROUND_Y) {
        f.vy += 680 * dt;
      }
      f.y += f.vy * dt;

      if (f.animTimer <= 0) {
        if (f.y < GROUND_Y - 4) f.anim = "fly";
        else if (mx !== 0) f.anim = "move";
        else f.anim = "idle";
      }
    } else if (f.y < GROUND_Y && !f.flying) {
      f.vy += 680 * dt;
      f.y += f.vy * dt;
    }

    // Attacks
    if (f.attackCooldown <= 0 && !f.guarding && !f.charging) {
      // Melee 3-hit combo with pursuit step
      if (input.melee) {
        f.comboStep = ((f.comboStep % 3) + 1) as 1 | 2 | 3;
        f.comboResetTimer = 0.65;
        f.attackCooldown = f.comboStep === 3 ? 0.36 : 0.18;
        f.anim = `melee_${f.comboStep}`;
        f.animTimer = 0.18;

        // Pursuit step toward opponent
        const distX = other.x - f.x;
        if (Math.abs(distX) > 42 && Math.abs(distX) < 160) {
          f.x += Math.sign(distX) * 28;
        }

        const hitDistX = Math.abs(other.x - f.x);
        const hitDistY = Math.abs(other.y - f.y);
        if (hitDistX < 74 && hitDistY < 64) {
          const isFinisher = f.comboStep === 3;
          const dmg = f.character.stats.attack * mult * (isFinisher ? 1.55 : 0.85);
          applyDamage(
            m,
            f,
            other,
            dmg,
            f.facing * (isFinisher ? 440 : 120),
            isFinisher ? -220 : -40,
            isFinisher,
            cb,
          );
        }
      } else if (input.blast && f.ki >= 12) {
        f.ki -= 12;
        f.attackCooldown = 0.28;
        f.anim = "ki_blast";
        f.animTimer = 0.18;
        m.projectiles.push({
          id: m.nextId++,
          owner: f.slot,
          x: f.x + f.facing * 28,
          y: f.y - 36,
          vx: f.facing * 560,
          vy: 0,
          damage: Math.round(f.character.stats.attack * 0.9 * mult),
          isBeam: false,
          width: 18,
          height: 18,
          color: f.character.moves.beamColor,
          life: 1.8,
        });
        cb?.onSfx?.("blast");
      } else if (input.special && f.ki >= 40) {
        f.ki -= 40;
        f.attackCooldown = 0.65;
        f.anim = "special";
        f.animTimer = 0.4;
        m.screenShake = 6;
        m.projectiles.push({
          id: m.nextId++,
          owner: f.slot,
          x: f.x + f.facing * 56,
          y: f.y - 36,
          vx: f.facing * 720,
          vy: 0,
          damage: Math.round(f.character.stats.attack * 2.1 * mult),
          isBeam: true,
          width: 150,
          height: 28,
          color: f.character.moves.beamColor,
          life: 0.75,
        });
        addFloatingText(
          m,
          f.x,
          f.y - 96,
          f.character.moves.specialName,
          f.character.moves.beamColor,
        );
        cb?.onSfx?.("beam");
      } else if (input.ultimate && f.ki >= 75) {
        f.ki -= 75;
        f.attackCooldown = 0.85;
        f.anim = "special";
        f.animTimer = 0.52;
        m.screenShake = 10;
        m.projectiles.push({
          id: m.nextId++,
          owner: f.slot,
          x: f.x + f.facing * 64,
          y: f.y - 36,
          vx: f.facing * 780,
          vy: 0,
          damage: Math.round(f.character.stats.attack * 3.1 * mult),
          isBeam: true,
          width: 190,
          height: 38,
          color: f.character.moves.ultimateColor,
          life: 0.85,
        });
        addFloatingText(
          m,
          f.x,
          f.y - 98,
          f.character.moves.ultimateName,
          f.character.moves.ultimateColor,
        );
        cb?.onSfx?.("beam");
      }
    }
  }

  // Arena bounds & wall/floor bounce
  if (f.x < ARENA_LEFT) {
    f.x = ARENA_LEFT;
    if (f.hitstun > 0) f.vx = Math.abs(f.vx) * 0.65;
  } else if (f.x > ARENA_RIGHT) {
    f.x = ARENA_RIGHT;
    if (f.hitstun > 0) f.vx = -Math.abs(f.vx) * 0.65;
  }

  if (f.y > GROUND_Y) {
    f.y = GROUND_Y;
    if (f.hitstun > 0 && f.vy > 180) {
      f.vy = -f.vy * 0.45;
    } else {
      f.vy = 0;
      f.flying = false;
    }
  } else if (f.y < ARENA_TOP) {
    f.y = ARENA_TOP;
    f.vy = Math.max(0, f.vy);
  }
}

function computeAiInput(m: MatchState, dt: number): CombatInput {
  const ai = m.p2;
  const target = m.p1;
  const distX = target.x - ai.x;
  const distY = target.y - ai.y;
  const absX = Math.abs(distX);

  const aggression = m.difficulty === "hard" ? 0.9 : m.difficulty === "normal" ? 0.65 : 0.4;

  m.aiDecisionTimer -= dt;
  if (m.aiDecisionTimer <= 0) {
    m.aiDecisionTimer = m.difficulty === "hard" ? 0.25 : 0.45;
    if (ai.ki < 25) m.aiDesiredAction = "charge";
    else if (absX < 75 && Math.random() < 0.25 * aggression) m.aiDesiredAction = "guard";
    else if (absX > 220 && ai.ki >= 40 && Math.random() < 0.45 * aggression)
      m.aiDesiredAction = "shoot";
    else m.aiDesiredAction = "approach";
  }

  const input: CombatInput = {};

  if (m.clash?.active) {
    if (Math.random() < (m.difficulty === "hard" ? 0.32 : m.difficulty === "normal" ? 0.2 : 0.1)) {
      input.mash = true;
    }
    return input;
  }

  if (
    ai.formLevel < ai.character.transformations.length - 1 &&
    ai.ki >= 55 &&
    Math.random() < 0.03 * aggression
  ) {
    input.transform = true;
  }

  if (m.aiDesiredAction === "charge" && absX > 130) {
    input.charge = true;
    return input;
  }

  if (
    m.aiDesiredAction === "guard" ||
    (target.attackCooldown > 0.15 && absX < 90 && Math.random() < 0.35 * aggression)
  ) {
    input.guardOrVanish = true;
    return input;
  }

  // Altitude alignment
  if (distY < -35) input.up = true;
  else if (distY > 35 && ai.y < GROUND_Y) input.down = true;

  if (absX > 62) {
    if (distX > 0) input.right = true;
    else input.left = true;
  }

  if (absX < 72 && Math.abs(distY) < 60 && Math.random() < aggression) {
    input.melee = true;
  } else if (m.aiDesiredAction === "shoot" || (absX > 160 && Math.random() < 0.04 * aggression)) {
    if (ai.ki >= 75 && Math.random() < 0.35) input.ultimate = true;
    else if (ai.ki >= 40 && Math.random() < 0.6) input.special = true;
    else if (ai.ki >= 12) input.blast = true;
  }

  return input;
}

export function stepMatch(
  m: MatchState,
  p1Input: CombatInput,
  dt: number,
  cb?: CombatCallbacks,
  p2InputOverride?: CombatInput,
): void {
  if (m.status !== "playing") return;
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  m.time += clampedDt;
  m.screenShake = Math.max(0, m.screenShake - clampedDt * 18);

  // Update particles & floating texts even during hitstop
  m.particles = m.particles
    .map((pt) => ({
      ...pt,
      x: pt.x + pt.vx * clampedDt,
      y: pt.y + pt.vy * clampedDt,
      vy: pt.vy + 240 * clampedDt,
      life: pt.life - clampedDt,
    }))
    .filter((pt) => pt.life > 0);

  m.floatingTexts = m.floatingTexts
    .map((ft) => ({
      ...ft,
      y: ft.y - 40 * clampedDt,
      life: ft.life - clampedDt,
    }))
    .filter((ft) => ft.life > 0);

  if (m.hitstop > 0) {
    m.hitstop = Math.max(0, m.hitstop - clampedDt);
    return;
  }

  const p2Input = p2InputOverride ?? computeAiInput(m, clampedDt);

  // Beam Clash state
  if (m.clash?.active) {
    if (p1Input.mash) m.clash.tension += 11;
    if (p2Input.mash) m.clash.tension -= 10;
    m.clash.timer -= clampedDt;
    m.screenShake = 5;

    if (m.clash.tension >= 100 || m.clash.tension <= -100 || m.clash.timer <= 0) {
      const p1Won = m.clash.tension >= 0;
      const winner = p1Won ? m.p1 : m.p2;
      const loser = p1Won ? m.p2 : m.p1;
      applyDamage(m, winner, loser, m.clash.damage, winner.facing * 520, -260, true, cb);
      m.clash = null;
    }
    return;
  }

  stepFighter(m, m.p1, m.p2, p1Input, clampedDt, cb);
  stepFighter(m, m.p2, m.p1, p2Input, clampedDt, cb);

  // Move & collide projectiles
  for (const pr of m.projectiles) {
    pr.x += pr.vx * clampedDt;
    pr.y += pr.vy * clampedDt;
    pr.life -= clampedDt;
  }

  // Beam vs Beam clash detection
  const p1Beam = m.projectiles.find((p) => p.owner === "p1" && p.isBeam);
  const p2Beam = m.projectiles.find((p) => p.owner === "p2" && p.isBeam);
  if (
    p1Beam &&
    p2Beam &&
    Math.abs(p1Beam.x - p2Beam.x) < 120 &&
    Math.abs(p1Beam.y - p2Beam.y) < 55
  ) {
    m.clash = {
      active: true,
      x: (p1Beam.x + p2Beam.x) / 2,
      y: p1Beam.y,
      tension: 0,
      timer: 3.5,
      p1Color: p1Beam.color,
      p2Color: p2Beam.color,
      damage: Math.max(p1Beam.damage, p2Beam.damage),
    };
    m.projectiles = [];
    cb?.onSfx?.("clash");
    return;
  }

  m.projectiles = m.projectiles.filter((pr) => {
    if (pr.life <= 0 || pr.x < -100 || pr.x > ARENA_WIDTH + 100) return false;
    const target = pr.owner === "p1" ? m.p2 : m.p1;
    const attacker = pr.owner === "p1" ? m.p1 : m.p2;
    const halfW = pr.isBeam ? pr.width / 2 : 16;
    const halfH = pr.isBeam ? pr.height / 2 + 24 : 36;

    if (Math.abs(target.x - pr.x) < halfW + 18 && Math.abs(target.y - 36 - pr.y) < halfH) {
      applyDamage(
        m,
        attacker,
        target,
        pr.damage,
        Math.sign(pr.vx) * (pr.isBeam ? 380 : 140),
        pr.isBeam ? -180 : -30,
        pr.isBeam,
        cb,
      );
      return false;
    }
    return true;
  });

  // Win / Loss / Tournament Wave transition
  if (m.p1.hp <= 0) {
    m.status = "lost";
    cb?.onSfx?.("ko");
    return;
  }

  if (m.p2.hp <= 0) {
    const tierBonus = (m.p2.character.tier + 1) * 150;
    m.score += tierBonus;
    cb?.onWaveClear?.(m.wave, m.p2.character.id);

    if (m.mode === "tournament") {
      m.wave += 1;
      const nextIdx = (m.wave - 1) % CHARACTERS.length;
      const nextDef = CHARACTERS[nextIdx]!;
      m.p2 = createFighter("p2", nextDef.id, ARENA_WIDTH - 200);
      const scale = 1 + (m.wave - 1) * 0.12;
      m.p2.maxHp = Math.round(m.p2.maxHp * scale);
      m.p2.hp = m.p2.maxHp;
      m.p1.hp = Math.min(m.p1.maxHp, m.p1.hp + Math.round(m.p1.maxHp * 0.25));
      addFloatingText(m, m.p1.x, m.p1.y - 105, `VAGUE ${m.wave}`, "#facc15");
    } else {
      m.status = "won";
      cb?.onSfx?.("victory");
    }
  }
}
