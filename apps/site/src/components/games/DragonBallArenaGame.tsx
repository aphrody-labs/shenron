// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Flame,
  Gamepad2,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from "lucide-react";
import type { GpuRuntimeManifest } from "@aphrody/shenron-engine";
import { ShenronWebGpuCanvas } from "./ShenronWebGpuCanvas";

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

export interface DragonBallArenaProps {
  fighters: ArenaFighter[];
  stages: ArenaStage[];
  techniques: string[];
  gpuManifest: GpuRuntimeManifest;
}

type GameMode = "duel" | "tournament" | "training" | "webgpu";
type ScreenPhase = "select" | "fight" | "result";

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
  hitTimer: number;
  attackTimer: number;
  ultimateTimer: number;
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
  size: number;
}

const ARENA_W = 1280;
const ARENA_H = 620;
const GROUND_Y = 515;

export function DragonBallArenaGame({
  fighters,
  stages,
  techniques,
  gpuManifest,
}: DragonBallArenaProps) {
  const [mode, setMode] = useState<GameMode>("duel");
  const [phase, setPhase] = useState<ScreenPhase>("select");
  const [query, setQuery] = useState("");
  const [p1Id, setP1Id] = useState<string>(fighters[0]?.id ?? "");
  const [p2Id, setP2Id] = useState<string>(fighters[1]?.id ?? fighters[0]?.id ?? "");
  const [stageId, setStageId] = useState<string>(stages[0]?.id ?? "");
  const [pickingSlot, setPickingSlot] = useState<1 | 2>(1);
  const [tournamentRound, setTournamentRound] = useState(1);
  const [wins, setWins] = useState(0);
  const [winnerName, setWinnerName] = useState<string | null>(null);
  const [playerWon, setPlayerWon] = useState(false);

  const [hud, setHud] = useState({
    p1Hp: 100,
    p1Ki: 35,
    p1Combo: 0,
    p1Form: "Base",
    p2Hp: 100,
    p2Ki: 35,
    p2Combo: 0,
    p2Form: "Base",
    timer: 99,
    banner: "",
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const actionQueueRef = useRef<string[]>([]);
  const stageImgRef = useRef<HTMLImageElement | null>(null);
  const fighterImgsRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const p1 = useMemo(() => fighters.find((f) => f.id === p1Id) ?? fighters[0], [fighters, p1Id]);
  const p2 = useMemo(
    () => fighters.find((f) => f.id === p2Id) ?? fighters[1] ?? fighters[0],
    [fighters, p2Id],
  );
  const stage = useMemo(() => stages.find((s) => s.id === stageId) ?? stages[0], [stages, stageId]);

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

  // Preload active fighter portraits & stage backdrop for crisp 60fps rendering.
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

  // Main 60 FPS Dragon Ball combat simulation & renderer
  useEffect(() => {
    if (phase !== "fight" || mode === "webgpu" || !p1 || !p2) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const makeState = (fighter: ArenaFighter, x: number, facing: 1 | -1): CombatantState => {
      const maxHp = Math.round(1000 + Math.min(400, fighter.power * 4));
      return {
        fighter,
        x,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        facing,
        hp: maxHp,
        maxHp,
        ki: 40,
        stamina: 100,
        combo: 0,
        formIndex: -1,
        guarding: false,
        hitTimer: 0,
        attackTimer: 0,
        ultimateTimer: 0,
      };
    };

    const fightersState: [CombatantState, CombatantState] = [
      makeState(p1, 280, 1),
      makeState(p2, ARENA_W - 280, -1),
    ];
    const projectiles: EnergyProjectile[] = [];
    const particles: HitParticle[] = [];
    let shake = 0;
    let clock = 99;
    let lastTime = performance.now();
    let hudSync = 0;
    let bannerText = "COMBAT !";
    let bannerTimer = 1.6;
    let ended = false;
    let raf = 0;

    const spawnSparks = (x: number, y: number, color: string, count = 14) => {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 120 + Math.random() * 340;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color,
          life: 0.35 + Math.random() * 0.3,
          size: 3 + Math.random() * 5,
        });
      }
    };

    const performAction = (idx: 0 | 1, action: string) => {
      const actor = fightersState[idx];
      const foe = fightersState[idx === 0 ? 1 : 0];
      if (actor.hitTimer > 0.1) return;
      const mult = 1 + Math.max(0, actor.formIndex + 1) * 0.16;

      if (action === "melee" && actor.attackTimer <= 0) {
        actor.attackTimer = 0.24;
        actor.vx = actor.facing * 420;
        const dist = Math.hypot(foe.x - actor.x, foe.y - actor.y);
        if (dist < 175) {
          const dmg = Math.round((foe.guarding ? 18 : 62) * mult);
          foe.hp = Math.max(0, foe.hp - dmg);
          foe.hitTimer = foe.guarding ? 0.08 : 0.24;
          foe.vx = actor.facing * (foe.guarding ? 160 : 380);
          actor.ki = Math.min(100, actor.ki + 12);
          actor.combo += 1;
          shake = Math.max(shake, foe.guarding ? 4 : 11);
          spawnSparks((actor.x + foe.x) / 2, foe.y - 65, actor.fighter.auraHex, 16);
        }
      } else if (action === "blast" && actor.ki >= 15 && actor.attackTimer <= 0) {
        actor.ki -= 15;
        actor.attackTimer = 0.28;
        projectiles.push({
          owner: idx,
          x: actor.x + actor.facing * 65,
          y: actor.y - 72,
          vx: actor.facing * 760,
          radius: 18,
          damage: Math.round(78 * mult),
          color: actor.fighter.auraHex,
          beam: false,
          life: 2.0,
        });
      } else if (action === "ultimate" && actor.ki >= 55 && actor.ultimateTimer <= 0) {
        actor.ki -= 55;
        actor.ultimateTimer = 0.75;
        actor.attackTimer = 0.55;
        bannerText = `${actor.fighter.name.toUpperCase()} — ${actor.fighter.ultimate.toUpperCase()} !`;
        bannerTimer = 1.6;
        shake = 18;
        projectiles.push({
          owner: idx,
          x: actor.x + actor.facing * 80,
          y: actor.y - 75,
          vx: actor.facing * 980,
          radius: 46,
          damage: Math.round(215 * mult),
          color: actor.fighter.auraHex,
          beam: true,
          life: 1.4,
        });
        spawnSparks(actor.x + actor.facing * 60, actor.y - 75, "#ffffff", 28);
      } else if (action === "transform" && actor.ki >= 35) {
        if (actor.formIndex < actor.fighter.transformations.length - 1) {
          actor.ki -= 35;
          actor.formIndex += 1;
          actor.hp = Math.min(actor.maxHp, actor.hp + 95);
          const form = actor.fighter.transformations[actor.formIndex] ?? "Super";
          bannerText = `${actor.fighter.name.toUpperCase()} → ${form.toUpperCase()} !`;
          bannerTimer = 1.8;
          shake = 14;
          spawnSparks(actor.x, actor.y - 70, "#facc15", 32);
        }
      } else if (action === "vanish" && actor.stamina >= 25) {
        actor.stamina -= 25;
        actor.x = Math.max(90, Math.min(ARENA_W - 90, foe.x - foe.facing * 120));
        actor.y = foe.y;
        spawnSparks(actor.x, actor.y - 70, "#38bdf8", 14);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.add(k);
      if (k === "j" || k === "z") queueAction("melee");
      if (k === "k" || k === "x") queueAction("blast");
      if (k === "l" || k === "c") queueAction("ultimate");
      if (k === "t" || k === "shift") queueAction("transform");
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

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!ended) {
        if (mode !== "training") {
          clock = Math.max(0, clock - dt);
        }
        bannerTimer = Math.max(0, bannerTimer - dt);
        shake = Math.max(0, shake - dt * 36);

        // Drain player actions
        while (actionQueueRef.current.length > 0) {
          const act = actionQueueRef.current.shift();
          if (act) performAction(0, act);
        }

        // Player movement
        const keys = keysRef.current;
        const a0 = fightersState[0];
        const a1 = fightersState[1];
        a0.facing = a1.x >= a0.x ? 1 : -1;
        a1.facing = a0.x >= a1.x ? 1 : -1;

        const moveSpeed = 380;
        if (a0.hitTimer <= 0) {
          if (keys.has("a") || keys.has("arrowleft")) a0.vx = -moveSpeed;
          else if (keys.has("d") || keys.has("arrowright")) a0.vx = moveSpeed;
          else a0.vx *= 0.78;
          if ((keys.has("w") || keys.has("arrowup")) && a0.y >= GROUND_Y - 2) {
            a0.vy = -560;
          }
          a0.guarding = keys.has("s") || keys.has("arrowdown");
        }

        // Responsive Dragon Ball CPU opponent
        aiCooldown -= dt;
        if (mode !== "training" && a1.hitTimer <= 0) {
          const dx = a0.x - a1.x;
          const absDx = Math.abs(dx);
          if (absDx > 160) {
            a1.vx = Math.sign(dx) * (250 + tournamentRound * 28);
          } else {
            a1.vx *= 0.8;
          }
          if (aiCooldown <= 0) {
            aiCooldown = Math.max(0.28, 0.78 - tournamentRound * 0.1);
            if (a1.ki >= 55 && Math.random() < 0.45) {
              performAction(1, "ultimate");
            } else if (
              a1.ki >= 35 &&
              a1.formIndex < a1.fighter.transformations.length - 1 &&
              Math.random() < 0.35
            ) {
              performAction(1, "transform");
            } else if (absDx < 165) {
              performAction(1, "melee");
            } else if (a1.ki >= 15) {
              performAction(1, "blast");
            }
          }
        } else if (mode === "training") {
          a1.hp = Math.min(a1.maxHp, a1.hp + dt * 160);
        }

        // Physics & regen
        for (const f of fightersState) {
          f.hitTimer = Math.max(0, f.hitTimer - dt);
          f.attackTimer = Math.max(0, f.attackTimer - dt);
          f.ultimateTimer = Math.max(0, f.ultimateTimer - dt);
          f.ki = Math.min(100, f.ki + dt * 7.5);
          f.stamina = Math.min(100, f.stamina + dt * 14);
          f.vy += 1400 * dt;
          f.x = Math.max(75, Math.min(ARENA_W - 75, f.x + f.vx * dt));
          f.y += f.vy * dt;
          if (f.y >= GROUND_Y) {
            f.y = GROUND_Y;
            f.vy = 0;
          }
        }

        // Projectiles & Beam clashes
        for (let i = projectiles.length - 1; i >= 0; i -= 1) {
          const pr = projectiles[i]!;
          pr.x += pr.vx * dt;
          pr.life -= dt;
          const target = fightersState[pr.owner === 0 ? 1 : 0];
          const attacker = fightersState[pr.owner];
          if (Math.hypot(pr.x - target.x, pr.y - (target.y - 72)) < pr.radius + 54) {
            const dmg = target.guarding ? Math.round(pr.damage * 0.35) : pr.damage;
            target.hp = Math.max(0, target.hp - dmg);
            target.hitTimer = pr.beam ? 0.45 : 0.22;
            target.vx = Math.sign(pr.vx) * (pr.beam ? 540 : 280);
            attacker.combo += pr.beam ? 5 : 1;
            shake = Math.max(shake, pr.beam ? 20 : 9);
            spawnSparks(pr.x, pr.y, pr.color, pr.beam ? 34 : 14);
            projectiles.splice(i, 1);
            continue;
          }
          if (pr.life <= 0 || pr.x < -100 || pr.x > ARENA_W + 100) {
            projectiles.splice(i, 1);
          }
        }

        // Particles
        for (let i = particles.length - 1; i >= 0; i -= 1) {
          const pt = particles[i]!;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }

        // Check KO / Timeout
        if (mode !== "training" && (a0.hp <= 0 || a1.hp <= 0 || clock <= 0)) {
          ended = true;
          const p1Wins = a0.hp >= a1.hp;
          setPlayerWon(p1Wins);
          setWinnerName(p1Wins ? a0.fighter.name : a1.fighter.name);
          if (p1Wins) setWins((w) => w + 1);
          setPhase("result");
        }
      }

      // Draw frame
      ctx.save();
      if (shake > 0.5) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // Stage backdrop
      const stImg = stageImgRef.current;
      if (stImg && stImg.complete && stImg.naturalWidth > 0) {
        ctx.drawImage(stImg, 0, 0, ARENA_W, ARENA_H);
        const veil = ctx.createLinearGradient(0, 0, 0, ARENA_H);
        veil.addColorStop(0, "rgba(8,10,18,0.45)");
        veil.addColorStop(0.65, "rgba(8,10,18,0.28)");
        veil.addColorStop(1, "rgba(8,10,18,0.88)");
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      } else {
        const bg = ctx.createLinearGradient(0, 0, 0, ARENA_H);
        bg.addColorStop(0, "#10162b");
        bg.addColorStop(1, "#090b12");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      }

      // Arena ground ring
      ctx.strokeStyle = "rgba(255, 168, 52, 0.35)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(40, GROUND_Y + 26);
      ctx.lineTo(ARENA_W - 40, GROUND_Y + 26);
      ctx.stroke();

      // Fighters
      for (const f of fightersState) {
        const pulse = 0.85 + Math.sin(now * 0.012) * 0.15;
        const auraR = (f.formIndex >= 0 ? 96 : 74) * pulse;
        const aura = ctx.createRadialGradient(f.x, f.y - 72, 16, f.x, f.y - 72, auraR);
        aura.addColorStop(0, `${f.fighter.auraHex}aa`);
        aura.addColorStop(0.55, `${f.fighter.auraHex}33`);
        aura.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(f.x, f.y - 72, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Ground shadow
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        ctx.beginPath();
        ctx.ellipse(f.x, GROUND_Y + 22, 48, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // Portrait medallion
        const img = fighterImgsRef.current.get(f.fighter.id);
        ctx.save();
        ctx.beginPath();
        ctx.arc(f.x, f.y - 72, 56, 0, Math.PI * 2);
        ctx.clip();
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, f.x - 58, f.y - 134, 116, 128);
        } else {
          ctx.fillStyle = "#1f2937";
          ctx.fillRect(f.x - 56, f.y - 128, 112, 112);
        }
        ctx.restore();

        // Ring border
        ctx.lineWidth = f.hitTimer > 0 ? 6 : 4;
        ctx.strokeStyle = f.hitTimer > 0 ? "#ef4444" : f.guarding ? "#38bdf8" : f.fighter.auraHex;
        ctx.beginPath();
        ctx.arc(f.x, f.y - 72, 56, 0, Math.PI * 2);
        ctx.stroke();

        // Nameplate
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 15px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(f.fighter.name, f.x, f.y - 142);
      }

      // Projectiles & Kamehameha beams
      for (const pr of projectiles) {
        if (pr.beam) {
          const beamLen = 280;
          const startX = pr.x - Math.sign(pr.vx) * beamLen;
          const grad = ctx.createLinearGradient(startX, pr.y, pr.x, pr.y);
          grad.addColorStop(0, "rgba(255,255,255,0)");
          grad.addColorStop(0.5, pr.color);
          grad.addColorStop(1, "#ffffff");
          ctx.strokeStyle = grad;
          ctx.lineWidth = pr.radius * 1.35;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(startX, pr.y);
          ctx.lineTo(pr.x, pr.y);
          ctx.stroke();
        }
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Hit sparks
      for (const pt of particles) {
        ctx.globalAlpha = Math.max(0, pt.life * 2);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      hudSync += dt;
      if (hudSync >= 0.08) {
        hudSync = 0;
        const a0 = fightersState[0];
        const a1 = fightersState[1];
        setHud({
          p1Hp: Math.round((a0.hp / a0.maxHp) * 100),
          p1Ki: Math.round(a0.ki),
          p1Combo: a0.combo,
          p1Form:
            a0.formIndex >= 0 ? (a0.fighter.transformations[a0.formIndex] ?? "Super") : "Base",
          p2Hp: Math.round((a1.hp / a1.maxHp) * 100),
          p2Ki: Math.round(a1.ki),
          p2Combo: a1.combo,
          p2Form:
            a1.formIndex >= 0 ? (a1.fighter.transformations[a1.formIndex] ?? "Super") : "Base",
          timer: Math.ceil(clock),
          banner: bannerTimer > 0 ? bannerText : "",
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
  }, [mode, p1, p2, phase, queueAction, tournamentRound]);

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

  return (
    <div className="space-y-6">
      {/* Top Mode & Telemetry Strip */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-dbz-card/90 p-5">
        <div>
          <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
            Tenkaichi Arena — Dragon Ball
          </h1>
          <p className="mt-1 text-sm text-white/70">
            {fighters.length} combattants de l&apos;encyclopédie · {stages.length} arènes ·{" "}
            {techniques.length} techniques canoniques
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "duel", label: "Duel 1v1", Icon: Swords },
              { id: "tournament", label: "Tournoi Tenkaichi", Icon: Trophy },
              { id: "training", label: "Entraînement", Icon: Flame },
              { id: "webgpu", label: "Arène WebGPU 3D", Icon: Gamepad2 },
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
          {wins > 0 && (
            <span className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-dbz-gold/40 bg-dbz-gold/10 px-3 text-xs font-bold text-dbz-gold">
              <Trophy size={14} aria-hidden="true" />
              {wins} victoire{wins > 1 ? "s" : ""}
            </span>
          )}
        </div>
      </header>

      {mode === "webgpu" ? (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-black">
          <ShenronWebGpuCanvas manifest={gpuManifest} />
        </div>
      ) : phase === "select" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          {/* Left: Real DB Roster Grid */}
          <section className="rounded-2xl border border-white/10 bg-dbz-card/75 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPickingSlot(1)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    pickingSlot === 1
                      ? "border-dbz-orange bg-dbz-orange/20 text-white"
                      : "border-white/10 text-white/65"
                  }`}
                >
                  J1 : {p1?.name}
                </button>
                <button
                  type="button"
                  onClick={() => setPickingSlot(2)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    pickingSlot === 2
                      ? "border-violet-400 bg-violet-500/20 text-white"
                      : "border-white/10 text-white/65"
                  }`}
                >
                  Adversaire : {p2?.name}
                </button>
              </div>
              <div className="relative w-full sm:w-64">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/45"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Filtrer un guerrier ou une race"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filtrer un guerrier ou une race…"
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
                      if (pickingSlot === 1) setP1Id(f.id);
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
                          {isP1 ? "J1" : "CPU"}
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
                  { label: "Joueur 1", f: p1, accent: "border-dbz-orange/50" },
                  { label: "Adversaire", f: p2, accent: "border-violet-400/50" },
                ].map(({ label, f, accent }) => (
                  <div
                    key={label}
                    className={`rounded-xl border ${accent} bg-black/40 p-3 text-center`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                      {label}
                    </span>
                    <img
                      src={f.image}
                      alt={f.name}
                      className="mx-auto mt-2 h-20 w-20 rounded-full border-2 border-white/20 object-cover object-top"
                    />
                    <p className="mt-2 truncate text-sm font-black text-white">{f.name}</p>
                    <p className="truncate text-[11px] text-dbz-gold">{f.ultimate}</p>
                  </div>
                ))}
              </div>
            )}

            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-white/60">
                Arène de combat ({stages.length})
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
                        selected ? "border-dbz-orange ring-2 ring-dbz-orange/50" : "border-white/10"
                      }`}
                    >
                      <img
                        src={st.image}
                        alt={st.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent px-2 py-1 text-[10px] font-bold text-white truncate">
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
              <Swords size={18} aria-hidden="true" />
              Lancer le combat
            </button>
            <p className="text-center text-[11px] text-white/55">
              Clavier : Q/D ou ←/→ bouger · Z/J mêlée · X/K Ki · C/L Ultime · T Transfo · Espace
              Téléportation
            </p>
          </aside>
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
                <span className="tabular-nums">{hud.p1Hp}%</span>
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
                  KI {hud.p1Ki}
                </span>
              </div>
            </div>

            <div className="text-center">
              <div className="rounded-xl border border-white/15 bg-black/50 px-4 py-2 font-display text-2xl font-black tabular-nums text-white">
                {mode === "training" ? "∞" : hud.timer}
              </div>
              {mode === "tournament" && (
                <p className="mt-1 text-[10px] font-bold uppercase text-dbz-gold">
                  Manche {tournamentRound}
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
                  KI {hud.p2Ki}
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
              className="block aspect-[1280/620] w-full"
            />
            {hud.banner && phase === "fight" && (
              <div className="pointer-events-none absolute inset-x-0 top-6 flex justify-center">
                <span className="rounded-full border border-dbz-gold/50 bg-black/80 px-5 py-1.5 font-display text-sm font-black uppercase tracking-wider text-dbz-gold shadow-xl">
                  {hud.banner}
                </span>
              </div>
            )}
            {phase === "result" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/75 p-6 text-center backdrop-blur-sm">
                <Trophy size={48} className="text-dbz-gold" aria-hidden="true" />
                <h2 className="font-display text-3xl font-black uppercase text-white">
                  Victoire de {winnerName} !
                </h2>
                <div className="flex flex-wrap justify-center gap-3">
                  {mode === "tournament" && playerWon && (
                    <button
                      type="button"
                      onClick={nextTournamentOpponent}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-dbz-orange px-5 text-sm font-black text-black"
                    >
                      <Swords size={16} aria-hidden="true" />
                      Combat suivant (Manche {tournamentRound + 1})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startFight()}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 text-sm font-bold text-white"
                  >
                    <RotateCcw size={16} aria-hidden="true" />
                    Revanche
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhase("select")}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-black/50 px-5 text-sm font-bold text-white/80"
                  >
                    Changer de combattant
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
                <Swords size={15} aria-hidden="true" /> Mêlée (J)
              </button>
              <button
                type="button"
                onClick={() => queueAction("blast")}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 px-4 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
              >
                <Zap size={15} aria-hidden="true" /> Kikoha (K)
              </button>
              <button
                type="button"
                onClick={() => queueAction("ultimate")}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-dbz-orange/50 bg-dbz-orange/20 px-4 text-xs font-black text-dbz-gold hover:bg-dbz-orange/30"
              >
                <Flame size={15} aria-hidden="true" /> {p1?.ultimate ?? "Ultime"} (L)
              </button>
              <button
                type="button"
                onClick={() => queueAction("transform")}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-dbz-gold/45 bg-dbz-gold/15 px-4 text-xs font-bold text-dbz-gold hover:bg-dbz-gold/25"
              >
                <Sparkles size={15} aria-hidden="true" /> Transformation (T)
              </button>
              <button
                type="button"
                onClick={() => queueAction("vanish")}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-4 text-xs font-bold text-white/80 hover:text-white"
              >
                <Shield size={15} aria-hidden="true" /> Téléportation (Espace)
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPhase("select")}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 px-3.5 text-xs font-semibold text-white/75 hover:text-white"
            >
              Retour au roster
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
