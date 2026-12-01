// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CanonGameEngine,
  getCanonSagasWithChapters,
  type CanonChapter,
} from "@aphrody/shenron-engine";
import { RotateCcw, Sparkles, Swords, Zap } from "lucide-react";

const W = 960;
const H = 480;
const GROUND_Y = 390;

export function ShenronCanonEngineMount() {
  const sagas = useMemo(() => getCanonSagasWithChapters(), []);
  const allChapters = useMemo(() => sagas.flatMap((s) => s.chapters), [sagas]);
  const [chapterId, setChapterId] = useState<number>(() => allChapters[0]?.id ?? 1);
  const activeChapter: CanonChapter | undefined =
    allChapters.find((c) => c.id === chapterId) ?? allChapters[0];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CanonGameEngine | null>(null);
  const keysRef = useRef<Set<string>>(new Set());

  const [hud, setHud] = useState({
    pName: "",
    pHp: 100,
    pMaxHp: 100,
    pKi: 100,
    pCombo: 0,
    eName: "",
    eHp: 150,
    eMaxHp: 150,
    eKi: 100,
    balls: 0,
    matchState: "intro" as CanonGameEngine["matchState"],
    beamClash: false,
    dramaticFinish: false,
  });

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
    if (!activeChapter) return;
    const engine = new CanonGameEngine({ chapter: activeChapter, renderMode: "2.5d_webgpu" });
    engine.matchState = "fighting";
    engineRef.current = engine;

    let raf = 0;
    let tickCount = 0;

    const frame = () => {
      const k = keysRef.current;
      engine.tick({
        left: k.has("ArrowLeft") || k.has("KeyA"),
        right: k.has("ArrowRight") || k.has("KeyD"),
        up: k.has("ArrowUp") || k.has("KeyW"),
        down: k.has("ArrowDown") || k.has("KeyS"),
        lightAttack: k.has("KeyJ") || k.has("KeyZ"),
        heavyAttack: k.has("KeyK") || k.has("KeyX"),
        kiBlast: k.has("KeyL") || k.has("KeyC"),
        superMove: k.has("KeyI") || k.has("KeyV"),
        summonShenron: k.has("KeyT") || k.has("Space"),
      });

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        ctx.save();
        if (engine.camera.shake > 0) {
          ctx.translate(
            (Math.random() - 0.5) * engine.camera.shake * 2,
            (Math.random() - 0.5) * engine.camera.shake * 2,
          );
        }

        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#0b1120");
        bg.addColorStop(0.7, "#1e293b");
        bg.addColorStop(1, "#0f172a");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = "#f97316";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, GROUND_Y);
        ctx.lineTo(W, GROUND_Y);
        ctx.stroke();

        const px = W / 2 + engine.player.x;
        const py = GROUND_Y - engine.player.y;
        const ex = W / 2 + engine.enemy.x;
        const ey = GROUND_Y - engine.enemy.y;

        for (const [x, y, color, label] of [
          [px, py, "#f97316", engine.player.name],
          [ex, ey, "#a855f7", engine.enemy.name],
        ] as const) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y - 42, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 12px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(label, x, y - 72);
        }

        for (const pt of engine.particles) {
          ctx.globalAlpha = Math.max(0, pt.life / Math.max(1, pt.maxLife));
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(W / 2 + pt.x, GROUND_Y - pt.y, Math.max(2, pt.size), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        for (const ono of engine.onomatopoeias) {
          ctx.fillStyle = ono.color;
          ctx.font = `900 ${Math.round(18 * ono.scale)}px sans-serif`;
          ctx.textAlign = "center";
          ctx.fillText(ono.text, W / 2 + ono.x, GROUND_Y - ono.y);
        }

        ctx.restore();
      }

      tickCount += 1;
      if (tickCount % 3 === 0) {
        setHud({
          pName: engine.player.name,
          pHp: Math.max(0, Math.round(engine.player.hp)),
          pMaxHp: Math.round(engine.player.maxHp),
          pKi: Math.round(engine.player.ki),
          pCombo: engine.player.comboCount,
          eName: engine.enemy.name,
          eHp: Math.max(0, Math.round(engine.enemy.hp)),
          eMaxHp: Math.round(engine.enemy.maxHp),
          eKi: Math.round(engine.enemy.ki),
          balls: engine.dragonBallsCollected,
          matchState: engine.matchState,
          beamClash: engine.beamClash.active,
          dramaticFinish: engine.dramaticFinishTriggered,
        });
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [activeChapter]);

  if (!activeChapter) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-black text-white">{activeChapter.title}</h1>
          <p className="text-xs text-white/60">
            {activeChapter.player.name} vs {activeChapter.enemy.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            id="canon-chapter-select"
            name="canon-chapter"
            aria-label="Choisir un chapitre canon"
            value={chapterId}
            onChange={(e) => setChapterId(Number(e.target.value))}
            className="rounded-lg border border-white/15 bg-[#0d1018] px-3 py-2 text-xs font-semibold text-white"
          >
            {sagas.map((saga) => (
              <optgroup key={saga.id} label={saga.name}>
                {saga.chapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    #{ch.id} — {ch.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setChapterId((id) => id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Rejouer
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 bg-[#0b0e14] px-4 py-3">
          <div>
            <div className="flex justify-between text-xs font-black text-white">
              <span>{hud.pName}</span>
              {hud.pCombo > 1 && <span className="text-amber-400">{hud.pCombo} HITS</span>}
            </div>
            <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-lime-400"
                style={{ width: `${(hud.pHp / Math.max(1, hud.pMaxHp)) * 100}%` }}
              />
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-sky-400"
                style={{ width: `${Math.min(100, (hud.pKi / 700) * 100)}%` }}
              />
            </div>
          </div>

          <div className="text-center font-mono text-xs font-black text-amber-400">
            <div>{hud.balls}/7 ★</div>
            <div className="text-[10px] text-white/60 uppercase">{hud.matchState}</div>
          </div>

          <div>
            <div className="flex justify-end text-xs font-black text-white">{hud.eName}</div>
            <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className="ml-auto h-full bg-gradient-to-l from-rose-500 to-amber-400"
                style={{ width: `${(hud.eHp / Math.max(1, hud.eMaxHp)) * 100}%` }}
              />
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="ml-auto h-full bg-purple-400"
                style={{ width: `${Math.min(100, (hud.eKi / 700) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="block aspect-[2/1] w-full bg-black"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0b0e14] px-4 py-2.5 text-[11px] font-mono text-white/70">
          <span>←/→ Bouger · ↑ Saut · ↓ Garde · J/K Combos · L Ki · I Ultime · T Shenron</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onPointerDown={() => keysRef.current.add("KeyJ")}
              onPointerUp={() => keysRef.current.delete("KeyJ")}
              className="rounded bg-white/10 px-2 py-1 font-bold text-white"
            >
              <Swords className="inline h-3 w-3" /> Coup
            </button>
            <button
              type="button"
              onPointerDown={() => keysRef.current.add("KeyL")}
              onPointerUp={() => keysRef.current.delete("KeyL")}
              className="rounded bg-white/10 px-2 py-1 font-bold text-sky-300"
            >
              <Zap className="inline h-3 w-3" /> Ki
            </button>
            <button
              type="button"
              onPointerDown={() => keysRef.current.add("KeyI")}
              onPointerUp={() => keysRef.current.delete("KeyI")}
              className="rounded bg-dbz-orange px-2 py-1 font-black text-black"
            >
              <Sparkles className="inline h-3 w-3" /> Ultime
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
