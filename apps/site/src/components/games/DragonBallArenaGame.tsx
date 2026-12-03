// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Gamepad2, Swords, Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Bouclier,
  DragonBall,
  Eclair,
  Etincelle,
  Flamme,
  Recherche,
  Reinitialiser,
  Scouter,
  Trophee,
} from "@aphrody/shenron-ui/icones";
import type { GpuRuntimeManifest } from "@aphrody/shenron-engine";
import { ShenronWebGpuCanvas } from "./ShenronWebGpuCanvas";
import { DragonBallAudioEngine } from "./arena-audio";

export interface ArenaFighter {
  id: string;
  name: string;
  race: string;
  ki: string;
  power: number;
  image: string;
  auraHex: string;
  ultimate: string;
  transformations: string[];
}

export interface ArenaStage {
  id: string;
  name: string;
  subtitle: string;
  image: string;
}

export interface StoryBossStage {
  step: number;
  sagaTitle: string;
  bossId: string;
  bossName: string;
  bossImage: string;
  stageId: string;
  stageName: string;
  powerLabel: string;
  auraHex: string;
  difficulty: number;
}

export interface DragonBallArenaProps {
  fighters: ArenaFighter[];
  stages: ArenaStage[];
  techniques: string[];
  storyStages?: StoryBossStage[];
  gpuManifest: GpuRuntimeManifest;
}

type GameMode = "duel" | "story" | "tournament" | "training" | "webgpu";
type ScreenPhase = "select" | "fight" | "result";

interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  alpha: number;
  color: string;
}

interface CombatantState {
  fighter: ArenaFighter;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  ki: number;
  stamina: number;
  combo: number;
  formIndex: number;
  guarding: boolean;
  charging: boolean;
  hitTimer: number;
  attackTimer: number;
  ultimateTimer: number;
  afterimages: Afterimage[];
}

interface EnergyProjectile {
  owner: 0 | 1;
  x: number;
  y: number;
  vx: number;
  radius: number;
  damage: number;
  color: string;
  beam: boolean;
  life: number;
}

interface HitParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface GroundCrater {
  x: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface BeamClashState {
  active: boolean;
  /** 0 = P2 wins completely, 1 = P1 wins completely, 0.5 = dead center */
  balance: number;
  timer: number;
  p1Color: string;
  p2Color: string;
  p1Damage: number;
  p2Damage: number;
}

const ARENA_W = 1280;
/** Key shown on the ultimate button (the handler also accepts "c"). */
const ULTIMATE_KEY = "L";
const ARENA_H = 620;
const GROUND_Y = 536;
const FIGHTER_W = 152;
const FIGHTER_H = 222;

const FORM_AURA_COLORS = ["#facc15", "#fde047", "#ef4444", "#38bdf8", "#e2e8f0"] as const;
const EMPTY_STORY_STAGES: StoryBossStage[] = [];

function resolveAuraColor(f: CombatantState): string {
  if (f.formIndex < 0) return f.fighter.auraHex;
  return FORM_AURA_COLORS[f.formIndex % FORM_AURA_COLORS.length] ?? f.fighter.auraHex;
}

export function DragonBallArenaGame({
  fighters,
  stages,
  techniques,
  storyStages = EMPTY_STORY_STAGES,
  gpuManifest,
}: DragonBallArenaProps) {
  const t = useTranslations("games.arena");
  const tKit = useTranslations("kit");
  const [mode, setMode] = useState<GameMode>("duel");
  const [phase, setPhase] = useState<ScreenPhase>("select");
  const [query, setQuery] = useState("");
  const [p1Id, setP1Id] = useState<string>(fighters[0]?.id ?? "");
  const [p2Id, setP2Id] = useState<string>(fighters[1]?.id ?? fighters[0]?.id ?? "");
  const [stageId, setStageId] = useState<string>(stages[0]?.id ?? "");
  const [pickingSlot, setPickingSlot] = useState<1 | 2>(1);
  const [tournamentRound, setTournamentRound] = useState(1);
  const [storyIndex, setStoryIndex] = useState(0);
  const [storyCleared, setStoryCleared] = useState<number[]>([]);
  const [wins, setWins] = useState(0);
  const [winnerName, setWinnerName] = useState<string | null>(null);
  const [playerWon, setPlayerWon] = useState(false);
  const [muted, setMuted] = useState(false);

  const [hud, setHud] = useState({
    p1Hp: 100,
    p1Ki: 40,
    p1Combo: 0,
    p1Form: t("formBase"),
    p2Hp: 100,
    p2Ki: 40,
    p2Combo: 0,
    p2Form: t("formBase"),
    timer: 99,
    banner: "",
    clashActive: false,
    clashBalance: 50,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const actionQueueRef = useRef<string[]>([]);
  const stageImgRef = useRef<HTMLImageElement | null>(null);
  const fighterImgsRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const audioRef = useRef<DragonBallAudioEngine | null>(null);

  useEffect(() => {
    const engine = new DragonBallAudioEngine();
    audioRef.current = engine;
    return () => {
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  const currentStoryBoss = storyStages[storyIndex] ?? null;

  const p1 = useMemo(() => fighters.find((f) => f.id === p1Id) ?? fighters[0], [fighters, p1Id]);
  const p2 = useMemo(() => {
    if (mode === "story" && currentStoryBoss) {
      return fighters.find((f) => f.id === currentStoryBoss.bossId) ?? fighters[1] ?? fighters[0];
    }
    return fighters.find((f) => f.id === p2Id) ?? fighters[1] ?? fighters[0];
  }, [fighters, mode, currentStoryBoss, p2Id]);

  const stage = useMemo(() => {
    if (mode === "story" && currentStoryBoss?.stageId) {
      return stages.find((s) => s.id === currentStoryBoss.stageId) ?? stages[0];
    }
    return stages.find((s) => s.id === stageId) ?? stages[0];
  }, [mode, currentStoryBoss, stages, stageId]);

  const filteredFighters = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return fighters;
    return fighters.filter(
      (f) => f.name.toLowerCase().includes(q) || f.race.toLowerCase().includes(q),
    );
  }, [fighters, query]);

  const queueAction = useCallback((action: string) => {
    actionQueueRef.current.push(action);
  }, []);

  // Preload active fighter full-body artworks & stage backdrop for crisp 60fps rendering.
  useEffect(() => {
    if (stage?.image) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = stage.image;
      stageImgRef.current = img;
    }
    for (const f of [p1, p2]) {
      if (!f || fighterImgsRef.current.has(f.id)) continue;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = f.image;
      fighterImgsRef.current.set(f.id, img);
    }
  }, [p1, p2, stage]);

  // Main 60 FPS AAA Dragon Ball combat simulation & renderer
  useEffect(() => {
    if (phase !== "fight" || mode === "webgpu" || !p1 || !p2) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const audio = audioRef.current;
    const difficultyTier = mode === "story" ? (currentStoryBoss?.difficulty ?? 1) : tournamentRound;

    const makeState = (
      fighter: ArenaFighter,
      x: number,
      facing: 1 | -1,
      isBoss: boolean,
    ): CombatantState => {
      const bossHpBonus = isBoss && mode === "story" ? difficultyTier * 140 : 0;
      const maxHp = Math.round(1050 + Math.min(420, fighter.power * 4) + bossHpBonus);
      return {
        fighter,
        x,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        facing,
        hp: maxHp,
        maxHp,
        ki: 45,
        stamina: 100,
        combo: 0,
        formIndex: -1,
        guarding: false,
        charging: false,
        hitTimer: 0,
        attackTimer: 0,
        ultimateTimer: 0,
        afterimages: [],
      };
    };

    const fightersState: [CombatantState, CombatantState] = [
      makeState(p1, 290, 1, false),
      makeState(p2, ARENA_W - 290, -1, true),
    ];
    const projectiles: EnergyProjectile[] = [];
    const particles: HitParticle[] = [];
    const craters: GroundCrater[] = [];
    const beamClash: BeamClashState = {
      active: false,
      balance: 0.5,
      timer: 0,
      p1Color: p1.auraHex,
      p2Color: p2.auraHex,
      p1Damage: 240,
      p2Damage: 240,
    };

    let shake = 0;
    let hitstop = 0;
    let speedLinesTimer = 0.65;
    let flashAlpha = 0;
    let clock = 99;
    let lastTime = performance.now();
    let hudSync = 0;
    let bannerText =
      mode === "story" && currentStoryBoss
        ? t("bannerBossRaid", {
            step: currentStoryBoss.step,
            boss: currentStoryBoss.bossName.toUpperCase(),
          })
        : t("bannerFight");
    let bannerTimer = 1.8;
    let ended = false;
    let raf = 0;
    let chargeSfxCooldown = 0;

    const spawnSparks = (x: number, y: number, color: string, count = 16) => {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const speed = 130 + Math.random() * 410;
        const maxLife = 0.28 + Math.random() * 0.34;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color,
          life: maxLife,
          maxLife,
          size: 2.5 + Math.random() * 5.5,
        });
      }
    };

    const spawnCrater = (x: number, radius: number, color: string) => {
      craters.push({
        x: Math.max(90, Math.min(ARENA_W - 90, x)),
        radius,
        color,
        life: 6.5,
        maxLife: 6.5,
      });
      if (craters.length > 10) craters.shift();
    };

    const startBeamClash = (p1Proj: EnergyProjectile, p2Proj: EnergyProjectile) => {
      beamClash.active = true;
      beamClash.balance = 0.5;
      beamClash.timer = 4.6;
      beamClash.p1Color = p1Proj.color;
      beamClash.p2Color = p2Proj.color;
      beamClash.p1Damage = Math.round(p1Proj.damage * 1.35);
      beamClash.p2Damage = Math.round(p2Proj.damage * 1.35);
      projectiles.length = 0;
      fightersState[0].x = 220;
      fightersState[0].y = GROUND_Y;
      fightersState[0].vx = 0;
      fightersState[0].vy = 0;
      fightersState[0].ultimateTimer = 4.8;
      fightersState[1].x = ARENA_W - 220;
      fightersState[1].y = GROUND_Y;
      fightersState[1].vx = 0;
      fightersState[1].vy = 0;
      fightersState[1].ultimateTimer = 4.8;
      bannerText = t("bannerBeamClash");
      bannerTimer = 4.6;
      speedLinesTimer = 4.8;
      shake = 18;
      flashAlpha = 0.55;
      spawnCrater(ARENA_W / 2, 130, "#facc15");
      audio?.playBeamRoar();
    };

    const performAction = (idx: 0 | 1, action: string) => {
      if (beamClash.active) {
        if (
          idx === 0 &&
          (action === "melee" ||
            action === "vanish" ||
            action === "ultimate" ||
            action === "clash_push")
        ) {
          beamClash.balance = Math.min(1, beamClash.balance + 0.068);
          shake = Math.max(shake, 12);
          spawnSparks(
            220 + (ARENA_W - 440) * beamClash.balance,
            GROUND_Y - 125,
            beamClash.p1Color,
            10,
          );
          audio?.playBeamClashPulse();
        }
        return;
      }

      const actor = fightersState[idx];
      const foe = fightersState[idx === 0 ? 1 : 0];
      if (actor.hitTimer > 0.1) return;
      const mult = 1 + Math.max(0, actor.formIndex + 1) * 0.18;
      const auraCol = resolveAuraColor(actor);

      if (action === "melee" && actor.attackTimer <= 0) {
        actor.attackTimer = 0.24;
        actor.vx = actor.facing * 480;
        actor.afterimages.push({
          x: actor.x,
          y: actor.y,
          facing: actor.facing,
          alpha: 0.55,
          color: auraCol,
        });
        const dist = Math.hypot(foe.x - actor.x, foe.y - actor.y);
        if (dist < 195) {
          const heavy = actor.combo >= 3;
          const dmg = Math.round((foe.guarding ? 20 : heavy ? 86 : 64) * mult);
          foe.hp = Math.max(0, foe.hp - dmg);
          foe.hitTimer = foe.guarding ? 0.1 : heavy ? 0.34 : 0.24;
          foe.vx = actor.facing * (foe.guarding ? 180 : heavy ? 540 : 390);
          if (heavy && !foe.guarding) {
            foe.vy = -260;
            spawnCrater(foe.x, 70, auraCol);
          }
          actor.ki = Math.min(100, actor.ki + 13);
          actor.combo += 1;
          hitstop = foe.guarding ? 0.035 : heavy ? 0.095 : 0.055;
          shake = Math.max(shake, foe.guarding ? 5 : heavy ? 17 : 12);
          if (heavy) {
            speedLinesTimer = Math.max(speedLinesTimer, 0.35);
            flashAlpha = Math.max(flashAlpha, 0.28);
          }
          spawnSparks((actor.x + foe.x) / 2, foe.y - 110, auraCol, heavy ? 28 : 16);
          audio?.playMeleeHit(heavy);
        }
      } else if (action === "blast" && actor.ki >= 15 && actor.attackTimer <= 0) {
        actor.ki -= 15;
        actor.attackTimer = 0.26;
        projectiles.push({
          owner: idx,
          x: actor.x + actor.facing * 82,
          y: actor.y - 118,
          vx: actor.facing * 820,
          radius: 19,
          damage: Math.round(80 * mult),
          color: auraCol,
          beam: false,
          life: 2.0,
        });
        audio?.playKikoha();
      } else if (action === "ultimate" && actor.ki >= 55 && actor.ultimateTimer <= 0) {
        actor.ki -= 55;
        actor.ultimateTimer = 0.85;
        actor.attackTimer = 0.6;
        bannerText = `${actor.fighter.name.toUpperCase()} — ${actor.fighter.ultimate.toUpperCase()} !`;
        bannerTimer = 1.7;
        shake = 20;
        speedLinesTimer = Math.max(speedLinesTimer, 1.15);
        flashAlpha = Math.max(flashAlpha, 0.35);
        spawnCrater(actor.x, 85, auraCol);

        const newBeam: EnergyProjectile = {
          owner: idx,
          x: actor.x + actor.facing * 95,
          y: actor.y - 122,
          vx: actor.facing * 1020,
          radius: 48,
          damage: Math.round(225 * mult),
          color: auraCol,
          beam: true,
          life: 1.5,
        };

        // Counter-Ultimate immediately triggers a real Beam Clash if an enemy beam is airborne!
        const opposingBeam = projectiles.find((p) => p.beam && p.owner !== idx);
        if (opposingBeam) {
          if (idx === 0) startBeamClash(newBeam, opposingBeam);
          else startBeamClash(opposingBeam, newBeam);
          return;
        }

        projectiles.push(newBeam);
        spawnSparks(actor.x + actor.facing * 75, actor.y - 122, "#ffffff", 32);
        audio?.playBeamRoar();
      } else if (action === "transform" && actor.ki >= 35) {
        if (actor.formIndex < actor.fighter.transformations.length - 1) {
          actor.ki -= 35;
          actor.formIndex += 1;
          actor.hp = Math.min(actor.maxHp, actor.hp + 110);
          const form = actor.fighter.transformations[actor.formIndex] ?? "Super";
          const nextCol = resolveAuraColor(actor);
          bannerText = `${actor.fighter.name.toUpperCase()} → ${form.toUpperCase()} !`;
          bannerTimer = 1.9;
          shake = 18;
          hitstop = 0.08;
          speedLinesTimer = Math.max(speedLinesTimer, 1.1);
          flashAlpha = 0.45;
          spawnCrater(actor.x, 115, nextCol);
          spawnSparks(actor.x, actor.y - 110, nextCol, 42);
          audio?.playTransform();
        }
      } else if (action === "vanish" && actor.stamina >= 25) {
        actor.stamina -= 25;
        actor.afterimages.push({
          x: actor.x,
          y: actor.y,
          facing: actor.facing,
          alpha: 0.85,
          color: "#38bdf8",
        });
        actor.x = Math.max(95, Math.min(ARENA_W - 95, foe.x - foe.facing * 135));
        actor.y = foe.y;
        spawnSparks(actor.x, actor.y - 110, "#38bdf8", 18);
        audio?.playVanish();
      } else if (action === "charge") {
        actor.ki = Math.min(100, actor.ki + 14);
        actor.charging = true;
        spawnCrater(actor.x, 58, auraCol);
        spawnSparks(actor.x, actor.y - 45, auraCol, 10);
        audio?.playKiCharge();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.add(k);
      if (k === "j" || k === "z") queueAction("melee");
      if (k === "k" || k === "x") queueAction("blast");
      if (k === ULTIMATE_KEY.toLowerCase() || k === "c") queueAction("ultimate");
      if (k === "t" || k === "shift") queueAction("transform");
      if (k === "e") queueAction("charge");
      if (k === " ") {
        e.preventDefault();
        queueAction("vanish");
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let aiCooldown = 0.65;

    const drawToriyamaSpeedLines = (intensity: number) => {
      ctx.save();
      const cx = ARENA_W / 2;
      const cy = ARENA_H / 2;
      const rays = 52;
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.45, intensity * 0.45)})`;
      for (let i = 0; i < rays; i += 1) {
        const angle = (Math.PI * 2 * i) / rays + Math.sin(nowRef * 0.02 + i) * 0.025;
        const innerR = 260 + ((i * 53) % 140);
        const outerR = 780;
        ctx.lineWidth = i % 3 === 0 ? 3.2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
        ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawPlasmaAura = (f: CombatantState, timeMs: number) => {
      const auraCol = resolveAuraColor(f);
      const empowered = f.formIndex >= 0 || f.charging || f.ultimateTimer > 0;
      const baseScale = empowered ? 1.28 : 0.92;
      const pulse = baseScale + Math.sin(timeMs * 0.016) * 0.09;
      const cx = f.x;
      const cy = f.y - FIGHTER_H * 0.48;

      ctx.save();
      // Layer 1: Wide outer plasma halo
      const outer = ctx.createRadialGradient(cx, cy, 24, cx, cy, 138 * pulse);
      outer.addColorStop(0, `${auraCol}99`);
      outer.addColorStop(0.5, `${auraCol}38`);
      outer.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 98 * pulse, 138 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      // Layer 2: Rising Super Saiyan / God Ki flame tongues
      const tongues = empowered ? 9 : 5;
      for (let i = 0; i < tongues; i += 1) {
        const spread = (i / (tongues - 1) - 0.5) * 116;
        const wave = Math.sin(timeMs * 0.02 + i * 1.7) * 16;
        const h = (empowered ? 180 : 120) + Math.cos(timeMs * 0.018 + i) * 28;
        ctx.fillStyle = i % 2 === 0 ? `${auraCol}66` : "rgba(255,255,255,0.28)";
        ctx.beginPath();
        ctx.moveTo(cx + spread - 20, f.y + 8);
        ctx.quadraticCurveTo(cx + spread + wave, f.y - h * 0.55, cx + spread * 0.45, f.y - h);
        ctx.quadraticCurveTo(cx + spread - wave * 0.6, f.y - h * 0.45, cx + spread + 20, f.y + 8);
        ctx.closePath();
        ctx.fill();
      }

      // Layer 3: Super Saiyan 2 / God Ki electric lightning arcs
      if (empowered) {
        ctx.strokeStyle = "#ffffff";
        ctx.shadowColor = auraCol;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.2;
        for (let b = 0; b < 3; b += 1) {
          const seed = Math.floor(timeMs / 65) + b * 17;
          const ang = ((seed * 73) % 360) * (Math.PI / 180);
          let bx = cx + Math.cos(ang) * 48;
          let by = cy + Math.sin(ang) * 76;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          for (let seg = 0; seg < 4; seg += 1) {
            bx += Math.cos(ang + (seg % 2 === 0 ? 0.8 : -0.8)) * 22;
            by += Math.sin(ang + (seg % 2 === 0 ? -0.6 : 0.7)) * 26;
            ctx.lineTo(bx, by);
          }
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      }
      ctx.restore();
    };

    const drawFullBodyFighter = (f: CombatantState, timeMs: number) => {
      const img = fighterImgsRef.current.get(f.fighter.id);
      const auraCol = resolveAuraColor(f);

      // Draw dash / vanish afterimages first
      for (const ghost of f.afterimages) {
        ctx.save();
        ctx.globalAlpha = ghost.alpha * 0.45;
        ctx.translate(ghost.x, ghost.y);
        ctx.scale(ghost.facing, 1);
        ctx.fillStyle = ghost.color;
        ctx.beginPath();
        ctx.roundRect(-FIGHTER_W / 2, -FIGHTER_H, FIGHTER_W, FIGHTER_H, [36, 36, 14, 14]);
        ctx.fill();
        ctx.restore();
      }

      // Dynamic pose transforms
      const airborne = f.y < GROUND_Y - 4;
      const breathY = airborne ? 0 : Math.sin(timeMs * 0.008) * 3;
      const lean =
        f.hitTimer > 0
          ? -0.22
          : f.attackTimer > 0
            ? 0.16
            : Math.max(-0.2, Math.min(0.2, f.vx * f.facing * 0.00038));
      const scaleX = f.attackTimer > 0 ? 1.07 : 1;
      const scaleY = f.charging ? 0.94 : 1 + Math.sin(timeMs * 0.008) * 0.015;

      ctx.save();
      ctx.translate(f.x, f.y + breathY);
      ctx.scale(f.facing * scaleX, scaleY);
      ctx.rotate(lean);

      // Full-body dynamic silhouette frame (NOT a circular portrait medallion!)
      ctx.save();
      ctx.shadowColor = f.hitTimer > 0 ? "#ef4444" : auraCol;
      ctx.shadowBlur = f.formIndex >= 0 || f.ultimateTimer > 0 ? 30 : 18;
      ctx.beginPath();
      ctx.moveTo(-FIGHTER_W * 0.44, -FIGHTER_H);
      ctx.lineTo(FIGHTER_W * 0.44, -FIGHTER_H);
      ctx.quadraticCurveTo(FIGHTER_W * 0.54, -FIGHTER_H, FIGHTER_W * 0.52, -FIGHTER_H * 0.84);
      ctx.lineTo(FIGHTER_W * 0.46, -12);
      ctx.quadraticCurveTo(FIGHTER_W * 0.44, 0, FIGHTER_W * 0.3, 0);
      ctx.lineTo(-FIGHTER_W * 0.3, 0);
      ctx.quadraticCurveTo(-FIGHTER_W * 0.44, 0, -FIGHTER_W * 0.46, -12);
      ctx.lineTo(-FIGHTER_W * 0.52, -FIGHTER_H * 0.84);
      ctx.quadraticCurveTo(-FIGHTER_W * 0.54, -FIGHTER_H, -FIGHTER_W * 0.44, -FIGHTER_H);
      ctx.closePath();
      ctx.clip();

      if (img && img.complete && img.naturalWidth > 0) {
        // Cover full-body aspect ratio anchored to head/torso
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const boxAspect = FIGHTER_W / FIGHTER_H;
        let dw = FIGHTER_W;
        let dh = FIGHTER_H;
        let dx = -FIGHTER_W / 2;
        let dy = -FIGHTER_H;
        if (imgAspect > boxAspect) {
          dw = FIGHTER_H * imgAspect;
          dx = -dw / 2;
        } else {
          dh = FIGHTER_W / imgAspect;
          dy = -FIGHTER_H;
        }
        ctx.drawImage(img, dx, dy, dw, dh);
      } else {
        const fallbackGrad = ctx.createLinearGradient(0, -FIGHTER_H, 0, 0);
        fallbackGrad.addColorStop(0, auraCol);
        fallbackGrad.addColorStop(1, "#0f172a");
        ctx.fillStyle = fallbackGrad;
        ctx.fillRect(-FIGHTER_W / 2, -FIGHTER_H, FIGHTER_W, FIGHTER_H);
      }

      // Soft feathered vignette along edges so fighter integrates cleanly without a card box
      const bottomFade = ctx.createLinearGradient(0, -FIGHTER_H, 0, 0);
      bottomFade.addColorStop(0, "rgba(0,0,0,0)");
      bottomFade.addColorStop(0.84, "rgba(0,0,0,0)");
      bottomFade.addColorStop(1, "rgba(6,8,16,0.55)");
      ctx.fillStyle = bottomFade;
      ctx.fillRect(-FIGHTER_W / 2, -FIGHTER_H, FIGHTER_W, FIGHTER_H);

      if (f.hitTimer > 0.14) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
        ctx.fillRect(-FIGHTER_W / 2, -FIGHTER_H, FIGHTER_W, FIGHTER_H);
      }
      ctx.restore();

      // Melee strike slash arc
      if (f.attackTimer > 0.08 && f.ultimateTimer <= 0) {
        ctx.strokeStyle = "#ffffff";
        ctx.shadowColor = auraCol;
        ctx.shadowBlur = 16;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(FIGHTER_W * 0.35, -FIGHTER_H * 0.52, 68, -0.9, 0.9);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Ultimate hand energy orb
      if (f.ultimateTimer > 0) {
        const orbR = 26 + Math.sin(timeMs * 0.05) * 7;
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = auraCol;
        ctx.shadowBlur = 32;
        ctx.beginPath();
        ctx.arc(FIGHTER_W * 0.55, -FIGHTER_H * 0.54, orbR, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Guarding Ki Barrier dome
      if (f.guarding) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
        ctx.strokeStyle = "rgba(125, 211, 252, 0.85)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, -FIGHTER_H * 0.5, FIGHTER_W * 0.72, FIGHTER_H * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();

      // Floating nameplate + form badge
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0,0,0,0.9)";
      ctx.shadowBlur = 8;
      ctx.fillText(f.fighter.name, f.x, f.y - FIGHTER_H - 14);
      ctx.restore();
    };

    let nowRef = performance.now();

    const loop = (now: number) => {
      nowRef = now;
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Hitstop freeze frames: pause physics while preserving shake & flash!
      if (hitstop > 0) {
        hitstop = Math.max(0, hitstop - rawDt);
        shake = Math.max(0, shake - rawDt * 24);
        flashAlpha = Math.max(0, flashAlpha - rawDt * 2.2);
      } else if (!ended) {
        const dt = rawDt;
        if (mode !== "training") {
          clock = Math.max(0, clock - dt);
        }
        bannerTimer = Math.max(0, bannerTimer - dt);
        shake = Math.max(0, shake - dt * 34);
        speedLinesTimer = Math.max(0, speedLinesTimer - dt);
        flashAlpha = Math.max(0, flashAlpha - dt * 2.4);
        chargeSfxCooldown = Math.max(0, chargeSfxCooldown - dt);

        // Drain player actions
        while (actionQueueRef.current.length > 0) {
          const act = actionQueueRef.current.shift();
          if (act) performAction(0, act);
        }

        const keys = keysRef.current;
        const a0 = fightersState[0];
        const a1 = fightersState[1];
        a0.facing = a1.x >= a0.x ? 1 : -1;
        a1.facing = a0.x >= a1.x ? 1 : -1;

        if (beamClash.active) {
          // Real Beam Clash Tug-of-War simulation!
          beamClash.timer -= dt;
          const cpuPushRate = 0.16 + difficultyTier * 0.028;
          beamClash.balance = Math.max(0, Math.min(1, beamClash.balance - cpuPushRate * dt));
          shake = Math.max(shake, 9);

          if (beamClash.balance >= 0.98 || beamClash.balance <= 0.02 || beamClash.timer <= 0) {
            const p1WinsClash = beamClash.balance >= 0.5;
            const loser = p1WinsClash ? a1 : a0;
            const winner = p1WinsClash ? a0 : a1;
            const dmg = p1WinsClash ? beamClash.p1Damage : beamClash.p2Damage;
            loser.hp = Math.max(0, loser.hp - dmg);
            loser.hitTimer = 0.7;
            loser.vx = (p1WinsClash ? 1 : -1) * 650;
            winner.combo += 8;
            beamClash.active = false;
            hitstop = 0.16;
            shake = 28;
            flashAlpha = 0.8;
            speedLinesTimer = 1.1;
            bannerText = p1WinsClash
              ? t("bannerClashP1", { name: a0.fighter.name.toUpperCase() })
              : t("bannerClashP2", { name: a1.fighter.name.toUpperCase() });
            bannerTimer = 2.0;
            spawnCrater(loser.x, 150, p1WinsClash ? beamClash.p1Color : beamClash.p2Color);
            spawnSparks(loser.x, loser.y - 110, "#ffffff", 48);
            audio?.playKoExplosion();
          }
        } else {
          // Normal fighter controls
          const moveSpeed = 400;
          a0.charging = false;
          if (a0.hitTimer <= 0) {
            if (keys.has("e")) {
              a0.charging = true;
              a0.vx *= 0.75;
              a0.ki = Math.min(100, a0.ki + dt * 28);
              if (chargeSfxCooldown <= 0) {
                audio?.playKiCharge();
                chargeSfxCooldown = 0.42;
              }
            } else {
              if (keys.has("a") || keys.has("q") || keys.has("arrowleft")) a0.vx = -moveSpeed;
              else if (keys.has("d") || keys.has("arrowright")) a0.vx = moveSpeed;
              else a0.vx *= 0.78;
              if ((keys.has("w") || keys.has("arrowup")) && a0.y >= GROUND_Y - 2) {
                a0.vy = -610;
              }
              a0.guarding = keys.has("s") || keys.has("arrowdown");
            }
          }

          // Responsive Dragon Ball CPU / Boss AI
          aiCooldown -= dt;
          if (mode !== "training" && a1.hitTimer <= 0) {
            const dx = a0.x - a1.x;
            const absDx = Math.abs(dx);
            if (absDx > 175) {
              a1.vx = Math.sign(dx) * (260 + difficultyTier * 26);
            } else {
              a1.vx *= 0.8;
            }
            if (aiCooldown <= 0) {
              aiCooldown = Math.max(0.24, 0.76 - difficultyTier * 0.08);
              // CPU tries to counter-beam if player fires an ultimate!
              const incomingBeam = projectiles.some((p) => p.beam && p.owner === 0);
              if (incomingBeam && a1.ki >= 55 && Math.random() < 0.75) {
                performAction(1, "ultimate");
              } else if (a1.ki >= 55 && Math.random() < 0.42) {
                performAction(1, "ultimate");
              } else if (
                a1.ki >= 35 &&
                a1.formIndex < a1.fighter.transformations.length - 1 &&
                Math.random() < 0.35
              ) {
                performAction(1, "transform");
              } else if (absDx < 185) {
                performAction(1, "melee");
              } else if (a1.ki >= 15) {
                performAction(1, "blast");
              }
            }
          } else if (mode === "training") {
            a1.hp = Math.min(a1.maxHp, a1.hp + dt * 160);
          }

          // Physics, regen & afterimages
          for (const f of fightersState) {
            f.hitTimer = Math.max(0, f.hitTimer - dt);
            f.attackTimer = Math.max(0, f.attackTimer - dt);
            f.ultimateTimer = Math.max(0, f.ultimateTimer - dt);
            f.ki = Math.min(100, f.ki + dt * 8.5);
            f.stamina = Math.min(100, f.stamina + dt * 15);
            f.vy += 1480 * dt;
            f.x = Math.max(85, Math.min(ARENA_W - 85, f.x + f.vx * dt));
            f.y += f.vy * dt;
            if (f.y >= GROUND_Y) {
              if (f.vy > 360) {
                spawnCrater(f.x, 55, resolveAuraColor(f));
              }
              f.y = GROUND_Y;
              f.vy = 0;
            }
            for (let g = f.afterimages.length - 1; g >= 0; g -= 1) {
              f.afterimages[g]!.alpha -= dt * 3.2;
              if (f.afterimages[g]!.alpha <= 0) f.afterimages.splice(g, 1);
            }
          }

          // Projectiles & Mid-Air Beam Clash detection
          for (let i = projectiles.length - 1; i >= 0; i -= 1) {
            const pr = projectiles[i];
            if (!pr) continue;
            pr.x += pr.vx * dt;
            pr.life -= dt;

            // Check beam-vs-beam collision
            if (pr.beam) {
              const otherIdx = projectiles.findIndex(
                (other, j) =>
                  j !== i &&
                  other.beam &&
                  other.owner !== pr.owner &&
                  Math.abs(other.x - pr.x) < 120,
              );
              if (otherIdx !== -1) {
                const other = projectiles[otherIdx]!;
                if (pr.owner === 0) startBeamClash(pr, other);
                else startBeamClash(other, pr);
                break;
              }
            }

            const target = fightersState[pr.owner === 0 ? 1 : 0];
            const attacker = fightersState[pr.owner];
            if (Math.hypot(pr.x - target.x, pr.y - (target.y - 115)) < pr.radius + 64) {
              const dmg = target.guarding ? Math.round(pr.damage * 0.35) : pr.damage;
              target.hp = Math.max(0, target.hp - dmg);
              target.hitTimer = pr.beam ? 0.5 : 0.24;
              target.vx = Math.sign(pr.vx) * (pr.beam ? 580 : 300);
              attacker.combo += pr.beam ? 5 : 1;
              hitstop = pr.beam ? 0.12 : 0.04;
              shake = Math.max(shake, pr.beam ? 24 : 10);
              if (pr.beam) {
                speedLinesTimer = Math.max(speedLinesTimer, 0.55);
                flashAlpha = Math.max(flashAlpha, 0.45);
                spawnCrater(target.x, 120, pr.color);
                audio?.playKoExplosion();
              } else {
                audio?.playMeleeHit(false);
              }
              spawnSparks(pr.x, pr.y, pr.color, pr.beam ? 38 : 16);
              projectiles.splice(i, 1);
              continue;
            }
            if (pr.life <= 0 || pr.x < -120 || pr.x > ARENA_W + 120) {
              projectiles.splice(i, 1);
            }
          }
        }

        // Particles & Craters decay
        for (let i = particles.length - 1; i >= 0; i -= 1) {
          const pt = particles[i]!;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }
        for (let i = craters.length - 1; i >= 0; i -= 1) {
          craters[i]!.life -= dt;
          if (craters[i]!.life <= 0) craters.splice(i, 1);
        }

        // Check KO / Timeout
        if (mode !== "training" && (a0.hp <= 0 || a1.hp <= 0 || clock <= 0)) {
          ended = true;
          hitstop = 0.16;
          flashAlpha = 0.75;
          audio?.playKoExplosion();
          const p1Wins = a0.hp >= a1.hp;
          setPlayerWon(p1Wins);
          setWinnerName(p1Wins ? a0.fighter.name : a1.fighter.name);
          if (p1Wins) {
            setWins((w) => w + 1);
            if (mode === "story" && currentStoryBoss) {
              setStoryCleared((prev) =>
                prev.includes(currentStoryBoss.step) ? prev : [...prev, currentStoryBoss.step],
              );
            }
          }
          setPhase("result");
        }
      }

      // === RENDER FRAME ===
      ctx.save();
      if (shake > 0.5) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // 1. 3D-Perspective Dragon Ball Arena Stage Backdrop (never a flat B&W map scan)
      const stImg = stageImgRef.current;
      const horizonY = Math.round(ARENA_H * 0.62);
      if (stage?.image && stImg && stImg.complete && stImg.naturalWidth > 0) {
        ctx.drawImage(stImg, 0, 0, ARENA_W, ARENA_H);
        const veil = ctx.createLinearGradient(0, 0, 0, ARENA_H);
        veil.addColorStop(0, "rgba(6,8,16,0.45)");
        veil.addColorStop(0.6, "rgba(6,8,16,0.28)");
        veil.addColorStop(1, "rgba(6,8,16,0.94)");
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      } else {
        const sid = stage?.id ?? "tenkaichi-budokai";
        const palette =
          sid === "planete-namek"
            ? {
                skyTop: "#064e3b",
                skyMid: "#10b981",
                skyBot: "#a7f3d0",
                groundA: "#0f766e",
                groundB: "#064e3b",
                grid: "rgba(167,243,208,0.28)",
                sun: "#bef264",
              }
            : sid === "planete-beerus"
              ? {
                  skyTop: "#1e1b4b",
                  skyMid: "#581c87",
                  skyBot: "#c084fc",
                  groundA: "#312e81",
                  groundB: "#1e1b4b",
                  grid: "rgba(216,180,254,0.28)",
                  sun: "#fde047",
                }
              : sid === "salle-esprit-temps"
                ? {
                    skyTop: "#cbd5e1",
                    skyMid: "#e2e8f0",
                    skyBot: "#f8fafc",
                    groundA: "#e2e8f0",
                    groundB: "#94a3b8",
                    grid: "rgba(71,85,105,0.22)",
                    sun: "#ffffff",
                  }
                : sid === "tournoi-du-pouvoir"
                  ? {
                      skyTop: "#090717",
                      skyMid: "#312e81",
                      skyBot: "#4c1d95",
                      groundA: "#1e293b",
                      groundB: "#0f172a",
                      grid: "rgba(129,140,248,0.3)",
                      sun: "#38bdf8",
                    }
                  : sid === "terres-desolees"
                    ? {
                        skyTop: "#1c1917",
                        skyMid: "#9a3412",
                        skyBot: "#fdba74",
                        groundA: "#78350f",
                        groundB: "#451a03",
                        grid: "rgba(253,186,116,0.24)",
                        sun: "#fb923c",
                      }
                    : {
                        skyTop: "#0c4a6e",
                        skyMid: "#0284c7",
                        skyBot: "#bae6fd",
                        groundA: "#d6d3d1",
                        groundB: "#78716c",
                        grid: "rgba(41,37,36,0.3)",
                        sun: "#fef08a",
                      };

        const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
        sky.addColorStop(0, palette.skyTop);
        sky.addColorStop(0.55, palette.skyMid);
        sky.addColorStop(1, palette.skyBot);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, ARENA_W, horizonY);

        // Celestial body / Sun / Nebula glow
        const sunGrad = ctx.createRadialGradient(
          ARENA_W * 0.72,
          horizonY * 0.34,
          10,
          ARENA_W * 0.72,
          horizonY * 0.34,
          130,
        );
        sunGrad.addColorStop(0, palette.sun);
        sunGrad.addColorStop(0.35, `${palette.sun}66`);
        sunGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = sunGrad;
        ctx.fillRect(ARENA_W * 0.5, 0, ARENA_W * 0.5, horizonY);

        // Distant jagged Dragon Ball mountain silhouettes
        ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        for (let mx = 0; mx <= ARENA_W; mx += 90) {
          const mh = 34 + Math.sin(mx * 0.017) * 28 + Math.cos(mx * 0.041) * 18;
          ctx.lineTo(mx, horizonY - Math.max(12, mh));
        }
        ctx.lineTo(ARENA_W, horizonY);
        ctx.closePath();
        ctx.fill();

        // 3D Perspective Arena Floor & Tiled Ring
        const floorGrad = ctx.createLinearGradient(0, horizonY, 0, ARENA_H);
        floorGrad.addColorStop(0, palette.groundA);
        floorGrad.addColorStop(1, palette.groundB);
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, horizonY, ARENA_W, ARENA_H - horizonY);

        ctx.strokeStyle = palette.grid;
        ctx.lineWidth = 1.5;
        // Perspective depth rays converging toward center horizon
        for (let i = -8; i <= 8; i += 1) {
          ctx.beginPath();
          ctx.moveTo(ARENA_W / 2 + i * 52, horizonY);
          ctx.lineTo(ARENA_W / 2 + i * 190, ARENA_H);
          ctx.stroke();
        }
        // Horizontal depth bands
        for (let r = 1; r <= 6; r += 1) {
          const depth = (r / 6) ** 1.55;
          const ry = horizonY + depth * (ARENA_H - horizonY);
          ctx.beginPath();
          ctx.moveTo(0, ry);
          ctx.lineTo(ARENA_W, ry);
          ctx.stroke();
        }
      }

      // 2. Arena floor horizon & energy ground craters
      ctx.strokeStyle = "rgba(255, 168, 52, 0.38)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(40, GROUND_Y + 14);
      ctx.lineTo(ARENA_W - 40, GROUND_Y + 14);
      ctx.stroke();

      for (const cr of craters) {
        const alpha = Math.min(1, cr.life / 1.5);
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        // Scorched crater pit
        ctx.fillStyle = "rgba(10, 8, 12, 0.85)";
        ctx.beginPath();
        ctx.ellipse(cr.x, GROUND_Y + 14, cr.radius, cr.radius * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        // Glowing energy crack rim
        ctx.strokeStyle = cr.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(cr.x, GROUND_Y + 14, cr.radius * 0.92, cr.radius * 0.2, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Radial fracture lines
        for (let k = 0; k < 6; k += 1) {
          const ang = (Math.PI * 2 * k) / 6 + 0.3;
          ctx.beginPath();
          ctx.moveTo(
            cr.x + Math.cos(ang) * cr.radius * 0.4,
            GROUND_Y + 14 + Math.sin(ang) * cr.radius * 0.1,
          );
          ctx.lineTo(
            cr.x + Math.cos(ang) * cr.radius * 1.15,
            GROUND_Y + 14 + Math.sin(ang) * cr.radius * 0.28,
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Full-body fighters with multi-layered plasma auras
      for (const f of fightersState) {
        // Ground contact shadow
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.beginPath();
        ctx.ellipse(f.x, GROUND_Y + 12, 68, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        drawPlasmaAura(f, now);
        drawFullBodyFighter(f, now);
      }

      // 4. Active Beam Clash Tug-of-War rendering
      if (beamClash.active) {
        const leftX = 290;
        const rightX = ARENA_W - 290;
        const beamY = GROUND_Y - 122;
        const clashX = leftX + (rightX - leftX) * beamClash.balance;

        // Left beam (Player)
        const g1 = ctx.createLinearGradient(leftX, beamY, clashX, beamY);
        g1.addColorStop(0, beamClash.p1Color);
        g1.addColorStop(1, "#ffffff");
        ctx.strokeStyle = g1;
        ctx.lineWidth = 64 + Math.sin(now * 0.04) * 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(leftX, beamY);
        ctx.lineTo(clashX, beamY);
        ctx.stroke();

        // Right beam (Opponent)
        const g2 = ctx.createLinearGradient(rightX, beamY, clashX, beamY);
        g2.addColorStop(0, beamClash.p2Color);
        g2.addColorStop(1, "#ffffff");
        ctx.strokeStyle = g2;
        ctx.lineWidth = 64 + Math.cos(now * 0.04) * 8;
        ctx.beginPath();
        ctx.moveTo(rightX, beamY);
        ctx.lineTo(clashX, beamY);
        ctx.stroke();

        // Central plasma clash core
        const coreR = 54 + Math.sin(now * 0.06) * 14;
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "#facc15";
        ctx.shadowBlur = 45;
        ctx.beginPath();
        ctx.arc(clashX, beamY, coreR, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // 5. Projectiles & Kamehameha beams
      for (const pr of projectiles) {
        if (pr.beam) {
          const beamLen = 360;
          const startX = pr.x - Math.sign(pr.vx) * beamLen;
          const grad = ctx.createLinearGradient(startX, pr.y, pr.x, pr.y);
          grad.addColorStop(0, "rgba(255,255,255,0)");
          grad.addColorStop(0.45, pr.color);
          grad.addColorStop(1, "#ffffff");
          ctx.strokeStyle = grad;
          ctx.lineWidth = pr.radius * 1.45;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(startX, pr.y);
          ctx.lineTo(pr.x, pr.y);
          ctx.stroke();
        }
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 28;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // 6. Hit sparks
      for (const pt of particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 7. Toriyama Speed-lines & impact white flash
      if (speedLinesTimer > 0) {
        drawToriyamaSpeedLines(Math.min(1, speedLinesTimer));
      }
      if (flashAlpha > 0.01) {
        ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      }

      ctx.restore();

      hudSync += rawDt;
      if (hudSync >= 0.07) {
        hudSync = 0;
        const a0 = fightersState[0];
        const a1 = fightersState[1];
        setHud({
          p1Hp: Math.round((a0.hp / a0.maxHp) * 100),
          p1Ki: Math.round(a0.ki),
          p1Combo: a0.combo,
          p1Form:
            a0.formIndex >= 0
              ? (a0.fighter.transformations[a0.formIndex] ?? "Super")
              : t("formBase"),
          p2Hp: Math.round((a1.hp / a1.maxHp) * 100),
          p2Ki: Math.round(a1.ki),
          p2Combo: a1.combo,
          p2Form:
            a1.formIndex >= 0
              ? (a1.fighter.transformations[a1.formIndex] ?? "Super")
              : t("formBase"),
          timer: Math.ceil(clock),
          banner: bannerTimer > 0 ? bannerText : "",
          clashActive: beamClash.active,
          clashBalance: Math.round(beamClash.balance * 100),
        });
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [currentStoryBoss, mode, p1, p2, phase, queueAction, t, tournamentRound]);

  const startFight = (selectedMode?: GameMode) => {
    const nextMode = selectedMode ?? mode;
    setMode(nextMode);
    if (nextMode === "tournament") {
      setTournamentRound(1);
    }
    setWinnerName(null);
    setPhase("fight");
  };

  const nextTournamentOpponent = () => {
    const pool = fighters.filter((f) => f.id !== p1?.id);
    const next = pool[(tournamentRound * 5) % Math.max(1, pool.length)];
    if (next) setP2Id(next.id);
    setTournamentRound((r) => r + 1);
    setPhase("fight");
  };

  const nextStoryBoss = () => {
    if (storyIndex < storyStages.length - 1) {
      setStoryIndex((i) => i + 1);
      setPhase("fight");
    } else {
      setPhase("select");
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Mode & Telemetry Strip */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-dbz-card/90 p-5">
        <div className="flex items-center gap-3">
          <DragonBall size={30} className="shrink-0 text-dbz-orange" aria-hidden="true" />
          <div>
            <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
              Tenkaichi Arena{" — "}Dragon Ball
            </h1>
            <p className="mt-0.5 text-sm text-white/70">
              {t("stats", {
                fighters: fighters.length,
                stages: stages.length,
                techniques: techniques.length,
              })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "duel", label: t("modeDuel"), Icon: Swords },
              { id: "story", label: t("modeStory"), Icon: Scouter },
              { id: "tournament", label: t("modeTournament"), Icon: Trophee },
              { id: "training", label: t("modeTraining"), Icon: Flamme },
              { id: "webgpu", label: t("modeWebgpu"), Icon: Gamepad2 },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id);
                  if (id === "webgpu") setPhase("fight");
                  else setPhase("select");
                }}
                className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition-colors ${
                  active
                    ? "border-dbz-orange bg-dbz-orange/20 text-white"
                    : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25 hover:text-white"
                }`}
              >
                <Icon size={15} aria-hidden="true" />
                {label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? t("soundOn") : t("soundOff")}
            title={muted ? t("soundOnTitle") : t("soundOffTitle")}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-bold text-white/75 hover:border-white/25 hover:text-white"
          >
            {muted ? (
              <VolumeX size={15} aria-hidden="true" />
            ) : (
              <Volume2 size={15} className="text-dbz-gold" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{muted ? t("muted") : t("sfx")}</span>
          </button>

          {wins > 0 && (
            <span className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-dbz-gold/40 bg-dbz-gold/10 px-3 text-xs font-bold text-dbz-gold">
              <Trophee size={14} aria-hidden="true" />
              {t("wins", { count: wins })}
            </span>
          )}
        </div>
      </header>

      {mode === "webgpu" ? (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-black">
          <ShenronWebGpuCanvas manifest={gpuManifest} />
        </div>
      ) : phase === "select" ? (
        <div className="space-y-6">
          {/* Mode Histoire / Boss Raid Progression Strip */}
          {mode === "story" && storyStages.length > 0 && (
            <section className="rounded-2xl border border-dbz-orange/30 bg-dbz-card/85 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Scouter size={18} className="text-dbz-gold" aria-hidden="true" />
                  <h2 className="font-display text-base font-black uppercase tracking-wide text-white">
                    {t("storyHeading", { cleared: storyCleared.length, total: storyStages.length })}
                  </h2>
                </div>
                <span className="text-xs text-white/65">
                  {storyStages.map((boss) => boss.bossName).join(" → ")}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                {storyStages.map((boss, idx) => {
                  const selected = idx === storyIndex;
                  const cleared = storyCleared.includes(boss.step);
                  return (
                    <button
                      key={boss.step}
                      type="button"
                      onClick={() => setStoryIndex(idx)}
                      className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border p-2 text-left transition-all ${
                        selected
                          ? "border-dbz-orange bg-dbz-orange/15 ring-2 ring-dbz-orange/40"
                          : cleared
                            ? "border-dbz-gold/40 bg-dbz-gold/10"
                            : "border-white/10 bg-black/40 hover:border-white/30"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-black uppercase">
                        <span className="text-white/60">{t("stage", { step: boss.step })}</span>
                        {cleared ? (
                          <Trophee size={13} className="text-dbz-gold" aria-hidden="true" />
                        ) : (
                          <DragonBall size={13} className="text-dbz-orange" aria-hidden="true" />
                        )}
                      </div>
                      <div className="relative mt-1.5 aspect-[4/5] w-full overflow-hidden rounded-lg bg-black/60">
                        {boss.bossImage && (
                          <img
                            src={boss.bossImage}
                            alt={boss.bossName}
                            loading="lazy"
                            className="h-full w-full object-cover object-top"
                          />
                        )}
                      </div>
                      <p className="mt-1.5 truncate text-xs font-black text-white">
                        {boss.bossName}
                      </p>
                      <p className="truncate text-[10px] text-dbz-gold">
                        {t("bossKi", { power: boss.powerLabel })}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            {/* Left: Real DB Roster Grid */}
            <section className="rounded-2xl border border-white/10 bg-dbz-card/75 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPickingSlot(1)}
                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold ${
                      pickingSlot === 1 || mode === "story"
                        ? "border-dbz-orange bg-dbz-orange/20 text-white"
                        : "border-white/10 text-white/65"
                    }`}
                  >
                    {t("p1Slot", { name: p1?.name ?? "" })}
                  </button>
                  {mode !== "story" && (
                    <button
                      type="button"
                      onClick={() => setPickingSlot(2)}
                      className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold ${
                        pickingSlot === 2
                          ? "border-violet-400 bg-violet-500/20 text-white"
                          : "border-white/10 text-white/65"
                      }`}
                    >
                      {t("opponentSlot", { name: p2?.name ?? "" })}
                    </button>
                  )}
                </div>
                <div className="relative w-full sm:w-64">
                  <Recherche
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/45"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label={t("filterLabel")}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t("filterPlaceholder")}
                    className="min-h-10 w-full rounded-xl border border-white/15 bg-black/40 pl-9 pr-3 text-xs text-white placeholder:text-white/40 focus:border-dbz-orange focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4 grid max-h-[30rem] grid-cols-3 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-5">
                {filteredFighters.map((f) => {
                  const isP1 = f.id === p1?.id;
                  const isP2 = f.id === p2?.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        if (mode === "story" || pickingSlot === 1) setP1Id(f.id);
                        else setP2Id(f.id);
                      }}
                      className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition-all ${
                        isP1
                          ? "border-dbz-orange ring-2 ring-dbz-orange/50"
                          : isP2
                            ? "border-violet-400 ring-2 ring-violet-400/50"
                            : "border-white/10 bg-black/35 hover:border-white/30"
                      }`}
                    >
                      <div className="relative aspect-[4/5] w-full overflow-hidden bg-black/60">
                        <img
                          src={f.image}
                          alt={f.name}
                          loading="lazy"
                          className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
                        />
                        {(isP1 || isP2) && (
                          <span
                            className={`absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-black uppercase ${
                              isP1 ? "bg-dbz-orange text-black" : "bg-violet-500 text-white"
                            }`}
                          >
                            {isP1 ? t("tagP1") : mode === "story" ? t("tagBoss") : t("tagCpu")}
                          </span>
                        )}
                      </div>
                      <div className="p-2">
                        <p className="truncate text-xs font-bold text-white">{f.name}</p>
                        <p className="truncate text-[10px] text-white/55">{f.race}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Right: Matchup Preview + Stage Picker + Launch */}
            <aside className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-dbz-card/85 p-5">
              {p1 && p2 && (
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: t("player1"), f: p1, accent: "border-dbz-orange/50" },
                    {
                      label:
                        mode === "story" ? t("bossNumber", { n: storyIndex + 1 }) : t("opponent"),
                      f: p2,
                      accent: "border-violet-400/50",
                    },
                  ].map(({ label, f, accent }) => (
                    <div
                      key={label}
                      className={`rounded-xl border ${accent} bg-black/40 p-3 text-center`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                        {label}
                      </span>
                      <div className="mx-auto mt-2 aspect-[3/4] w-20 overflow-hidden rounded-lg border border-white/20 bg-black/60">
                        <img
                          src={f.image}
                          alt={f.name}
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                      <p className="mt-2 truncate text-sm font-black text-white">{f.name}</p>
                      <p className="truncate text-[11px] text-dbz-gold">{f.ultimate}</p>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-white/60">
                  {t("stagesHeading", { count: stages.length })}
                </h2>
                <div className="mt-2 grid max-h-44 grid-cols-2 gap-2 overflow-y-auto pr-1">
                  {stages.map((st) => {
                    const selected = st.id === stage?.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStageId(st.id)}
                        className={`relative aspect-video cursor-pointer overflow-hidden rounded-lg border text-left ${
                          selected
                            ? "border-dbz-orange ring-2 ring-dbz-orange/50"
                            : "border-white/10"
                        }`}
                      >
                        {st.image ? (
                          <img
                            src={st.image}
                            alt={st.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div
                            className="h-full w-full bg-gradient-to-br from-sky-700/70 via-indigo-900/70 to-amber-600/50"
                            aria-hidden="true"
                          />
                        )}
                        <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black via-black/75 to-transparent px-2 py-1 text-[10px] font-bold text-white">
                          {st.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => startFight()}
                className="mt-auto inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-dbz-orange px-4 text-sm font-black uppercase tracking-wide text-black shadow-lg transition-transform hover:scale-[1.01] active:scale-[0.98]"
              >
                <Flamme size={18} aria-hidden="true" />
                {mode === "story" && currentStoryBoss
                  ? t("challenge", { boss: currentStoryBoss.bossName })
                  : t("launch")}
              </button>
              <p className="text-center text-[11px] text-white/55">{t("controls")}</p>
            </aside>
          </div>
        </div>
      ) : (
        /* Active 60 FPS Combat Arena + Live HUD */
        <div className="space-y-4">
          {/* Top Combat HUD */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 rounded-2xl border border-white/10 bg-dbz-card/90 p-4">
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-white">
                <span>
                  {p1?.name} <span className="text-dbz-gold">({hud.p1Form})</span>
                </span>
                <span className="tabular-nums">
                  {hud.p1Combo > 1 ? `${t("combo", { count: hud.p1Combo })} · ` : ""}
                  {hud.p1Hp}%
                </span>
              </div>
              <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-dbz-orange to-dbz-gold transition-all duration-100"
                  style={{ width: `${hud.p1Hp}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-sky-400 transition-all duration-100"
                    style={{ width: `${hud.p1Ki}%` }}
                  />
                </div>
                <span className="text-[11px] font-bold tabular-nums text-sky-300">
                  {t("kiValue", { value: hud.p1Ki })}
                </span>
              </div>
            </div>

            <div className="text-center">
              <div className="rounded-xl border border-white/15 bg-black/50 px-4 py-2 font-display text-2xl font-black tabular-nums text-white">
                {mode === "training" ? "∞" : hud.timer}
              </div>
              {mode === "tournament" && (
                <p className="mt-1 text-[10px] font-bold uppercase text-dbz-gold">
                  {t("round", { round: tournamentRound })}
                </p>
              )}
              {mode === "story" && currentStoryBoss && (
                <p className="mt-1 text-[10px] font-bold uppercase text-dbz-orange">
                  {t("bossProgress", { step: currentStoryBoss.step })}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-bold text-white">
                <span className="tabular-nums">{hud.p2Hp}%</span>
                <span>
                  <span className="text-violet-300">({hud.p2Form})</span> {p2?.name}
                </span>
              </div>
              <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-white/10">
                <div
                  className="ml-auto h-full rounded-full bg-gradient-to-l from-violet-500 to-fuchsia-400 transition-all duration-100"
                  style={{ width: `${hud.p2Hp}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="text-[11px] font-bold tabular-nums text-violet-300">
                  {t("kiValue", { value: hud.p2Ki })}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="ml-auto h-full rounded-full bg-violet-400 transition-all duration-100"
                    style={{ width: `${hud.p2Ki}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 60 FPS Combat Canvas */}
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black">
            <canvas
              ref={canvasRef}
              width={ARENA_W}
              height={ARENA_H}
              onClick={() => {
                if (hud.clashActive) queueAction("clash_push");
              }}
              className="block aspect-[1280/620] w-full cursor-pointer"
            />
            {hud.banner && phase === "fight" && (
              <div className="pointer-events-none absolute inset-x-0 top-5 flex justify-center px-4">
                <span className="rounded-full border border-dbz-gold/60 bg-black/85 px-5 py-1.5 font-display text-sm font-black uppercase tracking-wider text-dbz-gold shadow-xl">
                  {hud.banner}
                </span>
              </div>
            )}

            {/* Beam Clash Tug-of-War Interactive Overlay */}
            {hud.clashActive && phase === "fight" && (
              <div className="absolute inset-x-0 bottom-5 flex flex-col items-center gap-2 px-6">
                <div className="h-4 w-full max-w-md overflow-hidden rounded-full border border-dbz-gold/60 bg-black/80 p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-dbz-orange via-dbz-gold to-white transition-all duration-75"
                    style={{ width: `${hud.clashBalance}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => queueAction("clash_push")}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-dbz-gold px-6 text-xs font-black uppercase tracking-wider text-black shadow-2xl active:scale-95"
                >
                  <Eclair size={16} aria-hidden="true" />
                  {t("clashPush", { balance: hud.clashBalance })}
                </button>
              </div>
            )}

            {phase === "result" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/78 p-6 text-center backdrop-blur-sm">
                <Trophee size={52} className="text-dbz-gold" aria-hidden="true" />
                <h2 className="font-display text-3xl font-black uppercase text-white">
                  {t("victory", { name: winnerName ?? "" })}
                </h2>
                <div className="flex flex-wrap justify-center gap-3">
                  {mode === "story" && playerWon && storyIndex < storyStages.length - 1 && (
                    <button
                      type="button"
                      onClick={nextStoryBoss}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-dbz-orange px-5 text-sm font-black text-black"
                    >
                      <Scouter size={16} aria-hidden="true" />
                      {t("nextBoss", { name: storyStages[storyIndex + 1]?.bossName ?? "" })}
                    </button>
                  )}
                  {mode === "tournament" && playerWon && (
                    <button
                      type="button"
                      onClick={nextTournamentOpponent}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-dbz-orange px-5 text-sm font-black text-black"
                    >
                      <Swords size={16} aria-hidden="true" />
                      {t("nextRound", { round: tournamentRound + 1 })}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startFight()}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 text-sm font-bold text-white"
                  >
                    <Reinitialiser size={16} aria-hidden="true" />
                    {t("rematch")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhase("select")}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-black/50 px-5 text-sm font-bold text-white/80"
                  >
                    {t("changeFighter")}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Interactive Arcade Action Bar (Desktop + Mobile Touch) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-dbz-card/85 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => queueAction("melee")}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 text-xs font-bold text-white hover:border-dbz-orange"
              >
                <Swords size={15} aria-hidden="true" /> {t("actionMelee")}
              </button>
              <button
                type="button"
                onClick={() => queueAction("blast")}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 px-4 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
              >
                <Eclair size={15} aria-hidden="true" /> {t("actionBlast")}
              </button>
              <button
                type="button"
                onClick={() => queueAction("ultimate")}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-dbz-orange/50 bg-dbz-orange/20 px-4 text-xs font-black text-dbz-gold hover:bg-dbz-orange/30"
              >
                <Flamme size={15} aria-hidden="true" />{" "}
                {tKit("withShortcut", {
                  label: p1?.ultimate ?? t("ultimateFallback"),
                  key: ULTIMATE_KEY,
                })}
              </button>
              <button
                type="button"
                onClick={() => queueAction("charge")}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
              >
                <DragonBall size={15} aria-hidden="true" /> {t("actionCharge")}
              </button>
              <button
                type="button"
                onClick={() => queueAction("transform")}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-dbz-gold/45 bg-dbz-gold/15 px-4 text-xs font-bold text-dbz-gold hover:bg-dbz-gold/25"
              >
                <Etincelle size={15} aria-hidden="true" /> {t("actionTransform")}
              </button>
              <button
                type="button"
                onClick={() => queueAction("vanish")}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-4 text-xs font-bold text-white/80 hover:text-white"
              >
                <Bouclier size={15} aria-hidden="true" /> {t("actionVanish")}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPhase("select")}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 px-3.5 text-xs font-semibold text-white/75 hover:text-white"
            >
              {t("backToRoster")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
