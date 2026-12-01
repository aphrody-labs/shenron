// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Shield, Sparkles, Swords, Trophy, Volume2, VolumeX, Zap } from "lucide-react";

interface FighterSpec {
  readonly id: string;
  readonly name: string;
  readonly title: string;
  readonly ultimate: string;
  readonly giColor: string;
  readonly accentColor: string;
  readonly hairColor: string;
  readonly transformedHair: string;
  readonly auraColor: string;
  readonly beamColor: string;
  readonly maxHp: number;
  readonly speed: number;
  readonly power: number;
}

interface StageSpec {
  readonly id: string;
  readonly name: string;
  readonly skyTop: string;
  readonly skyBottom: string;
  readonly groundTop: string;
  readonly groundBottom: string;
  readonly accent: string;
}

const FIGHTERS: readonly FighterSpec[] = [
  {
    id: "goku",
    name: "Son Goku",
    title: "Super Saiyan",
    ultimate: "Kamehameha",
    giColor: "#ea580c",
    accentColor: "#1d4ed8",
    hairColor: "#0f172a",
    transformedHair: "#facc15",
    auraColor: "#fbbf24",
    beamColor: "#38bdf8",
    maxHp: 1000,
    speed: 5.4,
    power: 1.05,
  },
  {
    id: "vegeta",
    name: "Vegeta",
    title: "Prince des Saiyans",
    ultimate: "Final Flash",
    giColor: "#1e3a8a",
    accentColor: "#f8fafc",
    hairColor: "#0f172a",
    transformedHair: "#fde047",
    auraColor: "#facc15",
    beamColor: "#fde047",
    maxHp: 960,
    speed: 5.7,
    power: 1.12,
  },
  {
    id: "gohan",
    name: "Son Gohan",
    title: "Super Saiyan 2",
    ultimate: "Masenko",
    giColor: "#581c87",
    accentColor: "#dc2626",
    hairColor: "#0f172a",
    transformedHair: "#fef08a",
    auraColor: "#a855f7",
    beamColor: "#fbbf24",
    maxHp: 940,
    speed: 5.9,
    power: 1.15,
  },
  {
    id: "piccolo",
    name: "Piccolo",
    title: "Guerrier Namek",
    ultimate: "Makankōsappō",
    giColor: "#4c1d95",
    accentColor: "#ef4444",
    hairColor: "#16a34a",
    transformedHair: "#22c55e",
    auraColor: "#4ade80",
    beamColor: "#a855f7",
    maxHp: 1060,
    speed: 5.1,
    power: 1.04,
  },
  {
    id: "freezer",
    name: "Freezer",
    title: "Empereur Galactique",
    ultimate: "Supernova",
    giColor: "#f8fafc",
    accentColor: "#9333ea",
    hairColor: "#7e22ce",
    transformedHair: "#f59e0b",
    auraColor: "#c084fc",
    beamColor: "#e879f9",
    maxHp: 980,
    speed: 5.8,
    power: 1.1,
  },
  {
    id: "cell",
    name: "Cell Parfait",
    title: "Être Suprême",
    ultimate: "Kamehameha Solaire",
    giColor: "#15803d",
    accentColor: "#0f172a",
    hairColor: "#166534",
    transformedHair: "#fde047",
    auraColor: "#84cc16",
    beamColor: "#22d3ee",
    maxHp: 1080,
    speed: 5.3,
    power: 1.12,
  },
] as const;

const STAGES: readonly StageSpec[] = [
  {
    id: "budokai",
    name: "Tenkaichi Budokai",
    skyTop: "#0c4a6e",
    skyBottom: "#f97316",
    groundTop: "#d6d3d1",
    groundBottom: "#78716c",
    accent: "#fbbf24",
  },
  {
    id: "namek",
    name: "Planète Namek",
    skyTop: "#064e3b",
    skyBottom: "#34d399",
    groundTop: "#0f766e",
    groundBottom: "#134e4a",
    accent: "#6ee7b7",
  },
  {
    id: "hyperbolic",
    name: "Salle de l'Esprit et du Temps",
    skyTop: "#e2e8f0",
    skyBottom: "#f8fafc",
    groundTop: "#cbd5e1",
    groundBottom: "#94a3b8",
    accent: "#f59e0b",
  },
] as const;

interface FighterState {
  spec: FighterSpec;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  ki: number;
  transformed: boolean;
  guarding: boolean;
  charging: boolean;
  attackTimer: number;
  attackKind: "none" | "light" | "heavy" | "blast" | "ultimate";
  hitstun: number;
  combo: number;
  comboTimer: number;
  aiCooldown: number;
}

interface Projectile {
  owner: 0 | 1;
  x: number;
  y: number;
  vx: number;
  radius: number;
  damage: number;
  color: string;
  isBeam: boolean;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

const ARENA_W = 960;
const ARENA_H = 500;
const GROUND_Y = 418;

function createFighter(spec: FighterSpec, x: number, facing: 1 | -1): FighterState {
  return {
    spec,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: spec.maxHp,
    ki: 30,
    transformed: false,
    guarding: false,
    charging: false,
    attackTimer: 0,
    attackKind: "none",
    hitstun: 0,
    combo: 0,
    comboTimer: 0,
    aiCooldown: 20,
  };
}

function playTone(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  muted: boolean,
  freq: number,
  duration: number,
  type: OscillatorType = "triangle",
  gainValue = 0.08,
) {
  if (muted || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, freq * 0.45),
      ctx.currentTime + duration,
    );
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Ignore audio context restrictions
  }
}

export function DragonBallArenaGame() {
  const [phase, setPhase] = useState<"select" | "fight" | "result">("select");
  const [playerIdx, setPlayerIdx] = useState(0);
  const [cpuIdx, setCpuIdx] = useState(4);
  const [stageIdx, setStageIdx] = useState(0);
  const [difficulty, setDifficulty] = useState<1 | 2 | 3>(2);
  const [muted, setMuted] = useState(false);
  const [winner, setWinner] = useState<"player" | "cpu" | null>(null);
  const [winsStreak, setWinsStreak] = useState(0);
  const [hud, setHud] = useState({
    pHp: 1000,
    pMaxHp: 1000,
    pKi: 30,
    pCombo: 0,
    pTrans: false,
    cHp: 980,
    cMaxHp: 980,
    cKi: 30,
    cCombo: 0,
    cTrans: false,
    timer: 99,
    banner: "",
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const stateRef = useRef<{
    p: FighterState;
    c: FighterState;
    projectiles: Projectile[];
    particles: Particle[];
    shake: number;
    hitstop: number;
    timerFrames: number;
    banner: string;
    bannerTimer: number;
  } | null>(null);

  const startFight = useCallback(
    (pIndex = playerIdx, cIndex = cpuIdx) => {
      const pSpec = FIGHTERS[pIndex] ?? FIGHTERS[0]!;
      const cSpec = FIGHTERS[cIndex] ?? FIGHTERS[4]!;
      stateRef.current = {
        p: createFighter(pSpec, 240, 1),
        c: createFighter(cSpec, ARENA_W - 240, -1),
        projectiles: [],
        particles: [],
        shake: 0,
        hitstop: 0,
        timerFrames: 99 * 60,
        banner: "COMBAT !",
        bannerTimer: 70,
      };
      setWinner(null);
      setPhase("fight");
      playTone(audioRef, muted, 520, 0.25, "sawtooth", 0.08);
    },
    [playerIdx, cpuIdx, muted],
  );

  const triggerVirtualAction = useCallback((code: string, active: boolean) => {
    if (active) keysRef.current.add(code);
    else keysRef.current.delete(code);
  }, []);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  useEffect(() => {
    if (phase !== "fight") return;
    let rafId = 0;
    let frameCount = 0;

    const spawnParticles = (
      list: Particle[],
      x: number,
      y: number,
      color: string,
      count: number,
      speed = 6,
    ) => {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const mag = 1 + Math.random() * speed;
        list.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag - 1,
          size: 3 + Math.random() * 5,
          color,
          life: 18 + Math.random() * 18,
          maxLife: 36,
        });
      }
    };

    const applyHit = (
      attacker: FighterState,
      defender: FighterState,
      rawDamage: number,
      knockX: number,
      knockY: number,
      st: NonNullable<typeof stateRef.current>,
    ) => {
      const mult = attacker.spec.power * (attacker.transformed ? 1.25 : 1);
      const dmg = Math.round(rawDamage * mult * (defender.guarding ? 0.25 : 1));
      defender.hp = Math.max(0, defender.hp - dmg);
      defender.vx = attacker.facing * (defender.guarding ? knockX * 0.35 : knockX);
      if (!defender.guarding) {
        defender.vy = knockY;
        defender.hitstun = 14;
        attacker.combo += 1;
        attacker.comboTimer = 90;
        st.hitstop = 4;
        st.shake = Math.min(16, 4 + dmg / 18);
        playTone(audioRef, muted, 180 + attacker.combo * 25, 0.12, "square", 0.08);
      } else {
        playTone(audioRef, muted, 420, 0.06, "triangle", 0.05);
      }
      attacker.ki = Math.min(100, attacker.ki + 7);
      defender.ki = Math.min(100, defender.ki + 4);
      spawnParticles(st.particles, defender.x, defender.y - 45, attacker.spec.auraColor, 12, 7);
    };

    const performAttack = (
      actor: FighterState,
      target: FighterState,
      owner: 0 | 1,
      kind: "light" | "heavy" | "blast" | "ultimate",
      st: NonNullable<typeof stateRef.current>,
    ) => {
      if (actor.attackTimer > 0 || actor.hitstun > 0) return;
      if (kind === "blast" && actor.ki < 12) return;
      if (kind === "ultimate" && actor.ki < 50) return;

      actor.attackKind = kind;
      if (kind === "light") {
        actor.attackTimer = 14;
        if (Math.abs(actor.x - target.x) < 88 && Math.abs(actor.y - target.y) < 70) {
          applyHit(actor, target, 42, 4.5, -2.5, st);
        }
      } else if (kind === "heavy") {
        actor.attackTimer = 24;
        actor.vx = actor.facing * 5.5;
        if (Math.abs(actor.x - target.x) < 102 && Math.abs(actor.y - target.y) < 76) {
          applyHit(actor, target, 85, 11, -7.5, st);
        }
      } else if (kind === "blast") {
        actor.ki -= 12;
        actor.attackTimer = 18;
        st.projectiles.push({
          owner,
          x: actor.x + actor.facing * 38,
          y: actor.y - 48,
          vx: actor.facing * 13,
          radius: 13,
          damage: 62,
          color: actor.spec.beamColor,
          isBeam: false,
          life: 80,
        });
        playTone(audioRef, muted, 640, 0.14, "sawtooth", 0.06);
      } else if (kind === "ultimate") {
        actor.ki -= 50;
        actor.attackTimer = 38;
        st.banner = `${actor.spec.name.toUpperCase()} : ${actor.spec.ultimate.toUpperCase()} !`;
        st.bannerTimer = 65;
        st.shake = 10;
        st.projectiles.push({
          owner,
          x: actor.x + actor.facing * 44,
          y: actor.y - 48,
          vx: actor.facing * 16,
          radius: 30,
          damage: 175,
          color: actor.spec.beamColor,
          isBeam: true,
          life: 95,
        });
        spawnParticles(
          st.particles,
          actor.x + actor.facing * 30,
          actor.y - 48,
          actor.spec.beamColor,
          24,
          9,
        );
        playTone(audioRef, muted, 320, 0.42, "sawtooth", 0.1);
      }
    };

    const drawFighter = (ctx: CanvasRenderingContext2D, f: FighterState, tick: number) => {
      ctx.save();
      ctx.translate(f.x, f.y);

      // Shadow
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(0, 4, 28, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Aura when charging or transformed
      if (f.charging || f.transformed) {
        const pulse = 1 + Math.sin(tick * 0.35) * 0.12;
        const grad = ctx.createRadialGradient(0, -45, 8, 0, -45, 58 * pulse);
        grad.addColorStop(0, `${f.spec.auraColor}aa`);
        grad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, -45, 58 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.scale(f.facing, 1);

      // Legs / Gi
      ctx.fillStyle = f.spec.giColor;
      ctx.strokeStyle = "#09090b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-16, -54, 32, 34, 8);
      ctx.fill();
      ctx.stroke();

      // Belt / Accent
      ctx.fillStyle = f.spec.accentColor;
      ctx.fillRect(-16, -32, 32, 8);

      // Legs
      ctx.fillStyle = f.spec.giColor;
      ctx.fillRect(-14, -22, 11, 22);
      ctx.fillRect(3, -22, 11, 22);

      // Head
      ctx.fillStyle =
        f.spec.id === "piccolo" ? "#4ade80" : f.spec.id === "freezer" ? "#f8fafc" : "#fed7aa";
      ctx.beginPath();
      ctx.arc(0, -68, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Spiky hair
      ctx.fillStyle = f.transformed ? f.spec.transformedHair : f.spec.hairColor;
      ctx.beginPath();
      ctx.moveTo(-14, -72);
      ctx.lineTo(-22, -88);
      ctx.lineTo(-8, -84);
      ctx.lineTo(0, -98);
      ctx.lineTo(9, -84);
      ctx.lineTo(22, -88);
      ctx.lineTo(14, -72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Attack punch/kick extension
      if (f.attackTimer > 0 && (f.attackKind === "light" || f.attackKind === "heavy")) {
        ctx.fillStyle = f.spec.auraColor;
        ctx.beginPath();
        ctx.arc(34, -44, f.attackKind === "heavy" ? 18 : 11, 0, Math.PI * 2);
        ctx.fill();
      }

      // Guard shield
      if (f.guarding) {
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(12, -46, 36, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }

      ctx.restore();
    };

    const loop = () => {
      const st = stateRef.current;
      const canvas = canvasRef.current;
      if (!st || !canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      frameCount += 1;
      const { p, c } = st;
      const keys = keysRef.current;

      if (st.hitstop > 0) {
        st.hitstop -= 1;
      } else {
        st.timerFrames = Math.max(0, st.timerFrames - 1);
        if (st.bannerTimer > 0) st.bannerTimer -= 1;
        if (st.shake > 0) st.shake *= 0.84;

        // Player controls
        p.facing = p.x <= c.x ? 1 : -1;
        c.facing = c.x < p.x ? 1 : -1;

        const pSpeed = p.spec.speed * (p.transformed ? 1.2 : 1);
        p.guarding = keys.has("ArrowDown") || keys.has("KeyS");
        p.charging = (keys.has("KeyU") || keys.has("Space")) && !p.guarding && p.hitstun === 0;

        if (p.hitstun === 0 && !p.charging) {
          if (keys.has("ArrowLeft") || keys.has("KeyA")) p.vx = -pSpeed;
          else if (keys.has("ArrowRight") || keys.has("KeyD")) p.vx = pSpeed;
          else p.vx *= 0.72;

          if ((keys.has("ArrowUp") || keys.has("KeyW")) && p.y >= GROUND_Y - 1) {
            p.vy = -13.5;
          }
          if (keys.has("KeyJ") || keys.has("KeyZ")) performAttack(p, c, 0, "light", st);
          if (keys.has("KeyK") || keys.has("KeyX")) performAttack(p, c, 0, "heavy", st);
          if (keys.has("KeyL") || keys.has("KeyC")) performAttack(p, c, 0, "blast", st);
          if (keys.has("KeyI") || keys.has("KeyV")) performAttack(p, c, 0, "ultimate", st);
          if (keys.has("KeyT") && !p.transformed && p.ki >= 100) {
            p.transformed = true;
            p.ki = 60;
            st.shake = 14;
            st.banner = `${p.spec.name.toUpperCase()} : TRANSFORMATION !`;
            st.bannerTimer = 70;
            spawnParticles(st.particles, p.x, p.y - 45, p.spec.auraColor, 32, 10);
            playTone(audioRef, muted, 780, 0.45, "sawtooth", 0.1);
          }
        }
        if (p.charging) {
          p.vx *= 0.5;
          p.ki = Math.min(100, p.ki + 0.7);
          if (frameCount % 4 === 0)
            spawnParticles(st.particles, p.x, p.y - 20, p.spec.auraColor, 2, 4);
        }

        // AI Fighter logic
        c.aiCooldown = Math.max(0, c.aiCooldown - 1);
        const dist = Math.abs(c.x - p.x);
        const aiAggro = difficulty === 1 ? 0.025 : difficulty === 2 ? 0.05 : 0.085;
        if (c.hitstun === 0) {
          c.guarding = p.attackTimer > 0 && dist < 110 && Math.random() < difficulty * 0.22;
          if (!c.transformed && c.ki >= 100) {
            c.transformed = true;
            c.ki = 60;
            st.banner = `${c.spec.name.toUpperCase()} : TRANSFORMATION !`;
            st.bannerTimer = 60;
            spawnParticles(st.particles, c.x, c.y - 45, c.spec.auraColor, 28, 9);
          } else if (c.ki < 35 && dist > 260 && Math.random() < 0.05) {
            c.charging = true;
            c.vx *= 0.5;
            c.ki = Math.min(100, c.ki + 0.65);
          } else {
            c.charging = false;
            const cSpeed = c.spec.speed * (0.78 + difficulty * 0.1);
            if (dist > 95) c.vx = c.facing * cSpeed;
            else if (dist < 58) c.vx = -c.facing * cSpeed * 0.6;
            else c.vx *= 0.7;

            if (c.aiCooldown === 0 && Math.random() < aiAggro) {
              if (c.ki >= 50 && dist > 160 && Math.random() < 0.35) {
                performAttack(c, p, 1, "ultimate", st);
                c.aiCooldown = 48 - difficulty * 8;
              } else if (dist < 92) {
                performAttack(c, p, 1, Math.random() < 0.35 ? "heavy" : "light", st);
                c.aiCooldown = 26 - difficulty * 4;
              } else if (c.ki >= 15 && dist > 180) {
                performAttack(c, p, 1, "blast", st);
                c.aiCooldown = 36 - difficulty * 6;
              }
            }
          }
        }

        // Physics for both fighters
        for (const f of [p, c]) {
          f.x = Math.max(44, Math.min(ARENA_W - 44, f.x + f.vx));
          f.vy += 0.68;
          f.y = Math.min(GROUND_Y, f.y + f.vy);
          if (f.y >= GROUND_Y) f.vy = 0;
          if (f.attackTimer > 0) f.attackTimer -= 1;
          else f.attackKind = "none";
          if (f.hitstun > 0) f.hitstun -= 1;
          if (f.comboTimer > 0) f.comboTimer -= 1;
          else f.combo = 0;
        }

        // Projectiles & Beam Clash
        for (let i = st.projectiles.length - 1; i >= 0; i -= 1) {
          const proj = st.projectiles[i]!;
          proj.x += proj.vx;
          proj.life -= 1;
          const target = proj.owner === 0 ? c : p;
          const attacker = proj.owner === 0 ? p : c;
          if (
            Math.abs(proj.x - target.x) < proj.radius + 24 &&
            Math.abs(proj.y - (target.y - 46)) < proj.radius + 36
          ) {
            applyHit(
              attacker,
              target,
              proj.damage,
              proj.isBeam ? 15 : 6,
              proj.isBeam ? -9 : -3,
              st,
            );
            st.projectiles.splice(i, 1);
            continue;
          }
          if (proj.life <= 0 || proj.x < -50 || proj.x > ARENA_W + 50) {
            st.projectiles.splice(i, 1);
          }
        }

        // Particles
        for (let i = st.particles.length - 1; i >= 0; i -= 1) {
          const pt = st.particles[i]!;
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.life -= 1;
          if (pt.life <= 0) st.particles.splice(i, 1);
        }

        // Check KO / Timeout
        if (p.hp <= 0 || c.hp <= 0 || st.timerFrames <= 0) {
          const playerWon = p.hp >= c.hp;
          setWinner(playerWon ? "player" : "cpu");
          if (playerWon) setWinsStreak((w) => w + 1);
          else setWinsStreak(0);
          setPhase("result");
          playTone(audioRef, muted, playerWon ? 660 : 160, 0.5, "sawtooth", 0.1);
          return;
        }
      }

      // Render Stage
      const stage = STAGES[stageIdx] ?? STAGES[0]!;
      ctx.save();
      if (st.shake > 0.5) {
        ctx.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);
      }

      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, stage.skyTop);
      sky.addColorStop(1, stage.skyBottom);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, ARENA_W, GROUND_Y);

      const ground = ctx.createLinearGradient(0, GROUND_Y, 0, ARENA_H);
      ground.addColorStop(0, stage.groundTop);
      ground.addColorStop(1, stage.groundBottom);
      ctx.fillStyle = ground;
      ctx.fillRect(0, GROUND_Y, ARENA_W, ARENA_H - GROUND_Y);

      ctx.strokeStyle = stage.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(ARENA_W, GROUND_Y);
      ctx.stroke();

      // Fighters
      drawFighter(ctx, p, frameCount);
      drawFighter(ctx, c, frameCount);

      // Projectiles
      for (const proj of st.projectiles) {
        ctx.save();
        ctx.shadowBlur = proj.isBeam ? 24 : 12;
        ctx.shadowColor = proj.color;
        ctx.fillStyle = proj.color;
        ctx.beginPath();
        if (proj.isBeam) {
          ctx.roundRect(proj.x - 56, proj.y - proj.radius * 0.6, 112, proj.radius * 1.2, 16);
        } else {
          ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Particles
      for (const pt of st.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      if (frameCount % 3 === 0) {
        setHud({
          pHp: p.hp,
          pMaxHp: p.spec.maxHp,
          pKi: Math.round(p.ki),
          pCombo: p.combo,
          pTrans: p.transformed,
          cHp: c.hp,
          cMaxHp: c.spec.maxHp,
          cKi: Math.round(c.ki),
          cCombo: c.combo,
          cTrans: c.transformed,
          timer: Math.ceil(st.timerFrames / 60),
          banner: st.bannerTimer > 0 ? st.banner : "",
        });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [phase, stageIdx, difficulty, muted]);

  const pSpec = FIGHTERS[playerIdx] ?? FIGHTERS[0]!;
  const cSpec = FIGHTERS[cpuIdx] ?? FIGHTERS[4]!;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Swords className="h-5 w-5 text-dbz-orange" />
          <h1 className="font-display text-2xl font-black tracking-tight text-white">
            Tenkaichi Budokai — Combat d&apos;Arène
          </h1>
          {winsStreak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
              <Trophy className="h-3.5 w-3.5" /> {winsStreak} victoires
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "Activer le son" : "Couper le son"}
            className="rounded-lg border border-white/15 bg-white/5 p-2 text-white/80 hover:bg-white/10"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          {phase !== "select" && (
            <button
              type="button"
              onClick={() => setPhase("select")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Changer de combattant
            </button>
          )}
        </div>
      </div>

      {phase === "select" && (
        <div className="grid gap-6 rounded-2xl border border-white/10 bg-[#0d1018] p-6 lg:grid-cols-3">
          <div>
            <h2 className="text-sm font-black tracking-wider text-amber-400 uppercase">
              1. Choisis ton guerrier
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {FIGHTERS.map((f, idx) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPlayerIdx(idx)}
                  className={`rounded-xl border p-3 text-left transition ${
                    playerIdx === idx
                      ? "border-dbz-orange bg-dbz-orange/20 text-white"
                      : "border-white/10 bg-white/[0.03] text-white/75 hover:bg-white/[0.07]"
                  }`}
                >
                  <div className="text-sm font-black">{f.name}</div>
                  <div className="text-[11px] text-white/60">{f.ultimate}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-sm font-black tracking-wider text-rose-400 uppercase">
              2. Adversaire
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {FIGHTERS.map((f, idx) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCpuIdx(idx)}
                  className={`rounded-xl border p-3 text-left transition ${
                    cpuIdx === idx
                      ? "border-rose-500 bg-rose-500/20 text-white"
                      : "border-white/10 bg-white/[0.03] text-white/75 hover:bg-white/[0.07]"
                  }`}
                >
                  <div className="text-sm font-black">{f.name}</div>
                  <div className="text-[11px] text-white/60">{f.title}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-black tracking-wider text-sky-400 uppercase">
                  3. Arène &amp; Niveau
                </h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {STAGES.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStageIdx(idx)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                        stageIdx === idx
                          ? "border-sky-400 bg-sky-500/20 text-white"
                          : "border-white/10 bg-white/5 text-white/70"
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                {([1, 2, 3] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`flex-1 rounded-lg border py-1.5 text-xs font-bold ${
                      difficulty === lvl
                        ? "border-amber-400 bg-amber-500/20 text-amber-200"
                        : "border-white/10 bg-white/5 text-white/70"
                    }`}
                  >
                    {lvl === 1 ? "Guerrier" : lvl === 2 ? "Super Saiyan" : "Divin"}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => startFight()}
              className="w-full rounded-xl bg-dbz-orange py-3.5 font-display text-base font-black text-black shadow-lg transition hover:brightness-110"
            >
              LANCER LE COMBAT ({pSpec.name} vs {cSpec.name})
            </button>
          </div>
        </div>
      )}

      {phase !== "select" && (
        <div className="overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl">
          {/* HUD */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 bg-[#0b0e14] px-4 py-3">
            <div>
              <div className="flex items-center justify-between text-xs font-black text-white">
                <span>
                  {pSpec.name} {hud.pTrans ? "★" : ""}
                </span>
                {hud.pCombo > 1 && <span className="text-amber-400">{hud.pCombo} HITS!</span>}
              </div>
              <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all"
                  style={{ width: `${(hud.pHp / hud.pMaxHp) * 100}%` }}
                />
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-amber-400 transition-all"
                  style={{ width: `${hud.pKi}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-white/15 bg-black px-3 py-1.5 font-mono text-xl font-black text-amber-400">
              {hud.timer}
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-black text-white">
                {hud.cCombo > 1 ? (
                  <span className="text-rose-400">{hud.cCombo} HITS!</span>
                ) : (
                  <span />
                )}
                <span>
                  {hud.cTrans ? "★ " : ""}
                  {cSpec.name}
                </span>
              </div>
              <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/10">
                <div
                  className="ml-auto h-full bg-gradient-to-l from-rose-500 to-amber-400 transition-all"
                  style={{ width: `${(hud.cHp / hud.cMaxHp) * 100}%` }}
                />
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="ml-auto h-full bg-gradient-to-l from-purple-500 to-pink-400 transition-all"
                  style={{ width: `${hud.cKi}%` }}
                />
              </div>
            </div>
          </div>

          {/* Canvas */}
          <div className="relative">
            <canvas
              ref={canvasRef}
              width={ARENA_W}
              height={ARENA_H}
              className="block aspect-[960/500] w-full bg-black"
            />
            {hud.banner && phase === "fight" && (
              <div className="pointer-events-none absolute inset-x-0 top-6 text-center">
                <span className="rounded-full border border-amber-400/60 bg-black/80 px-5 py-1.5 font-display text-sm font-black tracking-widest text-amber-300 uppercase">
                  {hud.banner}
                </span>
              </div>
            )}
            {phase === "result" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/75 backdrop-blur-sm">
                <div className="font-display text-4xl font-black text-amber-400">
                  {winner === "player" ? `VICTOIRE DE ${pSpec.name.toUpperCase()} !` : "DÉFAITE !"}
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => startFight()}
                    className="rounded-xl bg-dbz-orange px-5 py-2.5 text-sm font-black text-black hover:brightness-110"
                  >
                    Revanche
                  </button>
                  <button
                    type="button"
                    onClick={() => startFight(playerIdx, (cpuIdx + 1) % FIGHTERS.length)}
                    className="rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/20"
                  >
                    Adversaire suivant
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Controls bar (Keyboard legend + touch buttons) */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0e14] px-4 py-3 text-xs text-white/75">
            <div className="flex flex-wrap gap-3 font-mono text-[11px]">
              <span>←/→ ou A/D : Bouger</span>
              <span>↑/W : Saut</span>
              <span>↓/S : Garde</span>
              <span>J/Z : Rapide</span>
              <span>K/X : Lourd</span>
              <span>L/C : Ki</span>
              <span>I/V : Ultime (50% Ki)</span>
              <span>Espace : Charger Ki</span>
              <span>T : Transformer (100% Ki)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onPointerDown={() => triggerVirtualAction("KeyJ", true)}
                onPointerUp={() => triggerVirtualAction("KeyJ", false)}
                className="rounded-lg bg-white/10 px-2.5 py-1.5 font-bold text-white active:bg-dbz-orange active:text-black"
              >
                <Swords className="inline h-3.5 w-3.5" /> Coup
              </button>
              <button
                type="button"
                onPointerDown={() => triggerVirtualAction("KeyS", true)}
                onPointerUp={() => triggerVirtualAction("KeyS", false)}
                className="rounded-lg bg-white/10 px-2.5 py-1.5 font-bold text-white active:bg-sky-400 active:text-black"
              >
                <Shield className="inline h-3.5 w-3.5" /> Garde
              </button>
              <button
                type="button"
                onPointerDown={() => triggerVirtualAction("Space", true)}
                onPointerUp={() => triggerVirtualAction("Space", false)}
                className="rounded-lg bg-white/10 px-2.5 py-1.5 font-bold text-amber-300 active:bg-amber-400 active:text-black"
              >
                <Zap className="inline h-3.5 w-3.5" /> Ki
              </button>
              <button
                type="button"
                onPointerDown={() => triggerVirtualAction("KeyI", true)}
                onPointerUp={() => triggerVirtualAction("KeyI", false)}
                className="rounded-lg bg-dbz-orange px-2.5 py-1.5 font-black text-black"
              >
                <Sparkles className="inline h-3.5 w-3.5" /> Ultime
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
