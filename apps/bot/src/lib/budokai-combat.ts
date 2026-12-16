// SPDX-License-Identifier: Apache-2.0
/**
 * Pure Budokai tactical combat engine + Race War normalized scoring
 * + Canvas Skia renderers for Race War 6-faction banners & Tournament Brackets.
 */
import { createCanvas } from "@napi-rs/canvas";
import { drawScanlines, font, rgba, roundRectPath, textWithShadow } from "~/lib/canvas-kit";
import { RACE_IDS, RACES, type RaceId } from "@aphrody/shenron-config/races";
import { randomInt } from "~/lib/xp";

// ─── 1. Budokai Tactical Combat Engine ──────────────────────────────────────

export type BudokaiMove = "strike" | "blast" | "guard" | "ultimate" | "senzu";

export interface BudokaiFighter {
  id: string;
  name: string;
  race: RaceId | null;
  hp: number;
  maxHp: number;
  ki: number; // 0..100
  attackBonus: number;
  senzuUsed: boolean;
  isBot?: boolean;
}

export const RACE_ULTIMATES: Record<RaceId | "default", string> = {
  saiyan: "Super Kaméhaméha ×10",
  humain: "Shin Kikoho Ultime",
  namek: "Makankosappo Orange",
  mutant: "Supernova Dorée",
  cyborg: "Barrière & Canon Infini",
  majin: "Pluie d'Extinction",
  default: "Vague Déferlante Ultime",
};

export function createBudokaiFighter(input: {
  id: string;
  name: string;
  race?: RaceId | null;
  maxHp?: number;
  attackBonus?: number;
  isBot?: boolean;
}): BudokaiFighter {
  const maxHp = input.maxHp ?? 1_000;
  return {
    id: input.id,
    name: input.name,
    race: input.race ?? null,
    hp: maxHp,
    maxHp,
    ki: 30,
    attackBonus: input.attackBonus ?? 1,
    senzuUsed: false,
    isBot: input.isBot,
  };
}

export function chooseAiMove(ai: BudokaiFighter): BudokaiMove {
  if (ai.ki >= 100) return "ultimate";
  const r = randomInt(1, 100);
  if (ai.ki >= 30 && r <= 38) return "blast";
  if (r <= 74) return "strike";
  return "guard";
}

export interface TurnResolution {
  log: string[];
  finished: boolean;
  winnerId: string | null;
}

/** Resolves one simultaneous Budokai combat turn between two fighters. */
export function resolveBudokaiTurn(
  a: BudokaiFighter,
  moveA: BudokaiMove,
  b: BudokaiFighter,
  moveB: BudokaiMove,
): TurnResolution {
  const log: string[] = [];

  const applyOne = (
    atk: BudokaiFighter,
    atkMove: BudokaiMove,
    def: BudokaiFighter,
    defMove: BudokaiMove,
  ) => {
    if (atkMove === "senzu") {
      if (!atk.senzuUsed) {
        atk.senzuUsed = true;
        const heal = Math.round(atk.maxHp * 0.4);
        atk.hp = Math.min(atk.maxHp, atk.hp + heal);
        atk.ki = Math.min(100, atk.ki + 25);
        log.push(`🌿 **${atk.name}** croque un Haricot Senzu (+${heal} PV, +25 % Ki) !`);
      } else {
        log.push(`⚠️ **${atk.name}** n'a plus de Senzu pour ce combat !`);
      }
      return;
    }

    if (atkMove === "guard") {
      atk.ki = Math.min(100, atk.ki + 40);
      log.push(`🛡️ **${atk.name}** se met en garde et concentre son Ki (+40 % Ki).`);
      return;
    }

    let rawDmg = 0;
    let label = "";
    if (atkMove === "ultimate") {
      if (atk.ki >= 100) {
        atk.ki = 0;
        rawDmg = randomInt(320, 440);
        label = `🔥 ${RACE_ULTIMATES[atk.race ?? "default"]}`;
      } else {
        // Fallback to strike if not enough Ki
        atk.ki = Math.min(100, atk.ki + 25);
        rawDmg = randomInt(130, 190);
        label = "👊 Frappe";
      }
    } else if (atkMove === "blast") {
      if (atk.ki >= 30) {
        atk.ki -= 30;
        rawDmg = randomInt(200, 290);
        label = "⚡ Vague d'Énergie";
      } else {
        atk.ki = Math.min(100, atk.ki + 25);
        rawDmg = randomInt(125, 185);
        label = "👊 Frappe";
      }
    } else {
      atk.ki = Math.min(100, atk.ki + 25);
      rawDmg = randomInt(140, 210);
      label = "👊 Frappe";
    }

    let finalDmg = Math.round(rawDmg * atk.attackBonus);
    // Tactical triangle: Guard halves Strike, Blast pierces Guard (+20%!), Strike counters Blast slightly
    if (defMove === "guard" && atkMove === "strike") {
      finalDmg = Math.round(finalDmg * 0.45);
      log.push(`${label} de **${atk.name}** bloquée par la garde de **${def.name}** (-${finalDmg} PV).`);
    } else if (defMove === "guard" && atkMove === "blast") {
      finalDmg = Math.round(finalDmg * 1.15);
      log.push(`${label} de **${atk.name}** brise la garde de **${def.name}** (-${finalDmg} PV) !`);
    } else if (defMove === "guard" && atkMove === "ultimate") {
      finalDmg = Math.round(finalDmg * 0.75);
      log.push(`${label} de **${atk.name}** transperce la défense de **${def.name}** (-${finalDmg} PV) !`);
    } else {
      log.push(`${label} de **${atk.name}** touche **${def.name}** (-${finalDmg} PV) !`);
    }

    def.hp = Math.max(0, def.hp - finalDmg);
  };

  applyOne(a, moveA, b, moveB);
  applyOne(b, moveB, a, moveA);

  if (a.hp <= 0 && b.hp <= 0) {
    return { log, finished: true, winnerId: null };
  }
  if (b.hp <= 0) return { log, finished: true, winnerId: a.id };
  if (a.hp <= 0) return { log, finished: true, winnerId: b.id };
  return { log, finished: false, winnerId: null };
}

// ─── 2. Race War Normalized Scoring & Canvas Banner ─────────────────────────

export interface RaceWarFactionEntry {
  race: RaceId;
  rawPoints: number;
  activeUserIds: string[];
}

export interface RaceWarState {
  weekKey: string;
  factions: Record<RaceId, RaceWarFactionEntry>;
  championRace: RaceId | null;
  championWeekKey: string | null;
}

export interface RankedRaceFaction {
  race: RaceId;
  name: string;
  rawPoints: number;
  activeWarriors: number;
  normalizedScore: number;
}

export const RACE_COLORS: Record<RaceId, string> = {
  saiyan: "#f59e0b",
  humain: "#38bdf8",
  namek: "#22c55e",
  mutant: "#a855f7",
  cyborg: "#06b6d4",
  majin: "#ec4899",
};

export function rankRaceWarFactions(state: RaceWarState): RankedRaceFaction[] {
  return RACE_IDS.map((race) => {
    const entry = state.factions[race] ?? { race, rawPoints: 0, activeUserIds: [] };
    const warriors = entry.activeUserIds.length;
    const normalizedScore =
      warriors > 0 ? Math.round(entry.rawPoints / Math.sqrt(warriors)) : 0;
    return {
      race,
      name: RACES[race].name,
      rawPoints: entry.rawPoints,
      activeWarriors: warriors,
      normalizedScore,
    };
  }).toSorted((a, b) => b.normalizedScore - a.normalizedScore || b.rawPoints - a.rawPoints);
}

/** 2× Canvas Skia 6-Faction Banner Card for /race-war (900×420). */
export async function renderRaceWarCard(
  state: RaceWarState,
): Promise<Buffer> {
  const ranked = rankRaceWarFactions(state);
  const W = 900;
  const H = 420;
  const canvas = createCanvas(W * 2, H * 2);
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#07080d");
  bg.addColorStop(0.5, "#111827");
  bg.addColorStop(1, "#090a10");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawScanlines(ctx, 0, 0, W, H, "rgba(250, 204, 21, 0.05)");

  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 3;
  roundRectPath(ctx, 8, 8, W - 16, H - 16, 18);
  ctx.stroke();

  textWithShadow(ctx, "GUERRE DES RACES · CLASSEMENT HEBDO", 28, 52, {
    font: font("900 28px"),
    color: "#ffffff",
    shadow: "rgba(245, 158, 11, 0.8)",
    blur: 10,
  });

  ctx.textAlign = "right";
  ctx.fillStyle = "#facc15";
  ctx.font = font("800 14px");
  ctx.fillText(`SEMAINE ${state.weekKey}`, W - 28, 48);
  ctx.textAlign = "left";

  const maxScore = Math.max(1, ranked[0]?.normalizedScore ?? 1);
  ranked.forEach((f, idx) => {
    const y = 84 + idx * 50;
    const color = RACE_COLORS[f.race];
    const pct = Math.max(0.03, f.normalizedScore / maxScore);

    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    roundRectPath(ctx, 28, y, W - 56, 40, 10);
    ctx.fill();

    ctx.fillStyle = rgba(color, 0.25);
    roundRectPath(ctx, 28, y, Math.max(24, (W - 56) * pct), 40, 10);
    ctx.fill();

    ctx.strokeStyle = idx === 0 ? "#facc15" : rgba(color, 0.5);
    ctx.lineWidth = idx === 0 ? 2 : 1;
    roundRectPath(ctx, 28, y, W - 56, 40, 10);
    ctx.stroke();

    ctx.fillStyle = idx === 0 ? "#facc15" : "#f8fafc";
    ctx.font = font("800 17px");
    ctx.fillText(`#${idx + 1}  ${f.name.toUpperCase()}`, 44, y + 26);

    ctx.textAlign = "right";
    ctx.fillStyle = "#e2e8f0";
    ctx.font = font("700 14px");
    ctx.fillText(
      `${f.normalizedScore.toLocaleString("fr-FR")} pts norm.  ·  ${f.activeWarriors} guerrier(s)  ·  ${f.rawPoints.toLocaleString("fr-FR")} brut`,
      W - 44,
      y + 25,
    );
    ctx.textAlign = "left";
  });

  ctx.fillStyle = "#94a3b8";
  ctx.font = font("600 13px");
  const champText = state.championRace
    ? `Champion en titre : ${RACES[state.championRace].name} (+10 % Zénis toute la semaine !)`
    : "Score normalisé = points bruts / √(guerriers actifs) — chaque faction a sa chance !";
  ctx.fillText(champText, 28, H - 22);

  return canvas.encode("png");
}

// ─── 3. Tenkaichi Budokai Tournament Bracket Renderer ───────────────────────

export interface BudokaiMatch {
  round: number;
  fighterA: { id: string; name: string };
  fighterB: { id: string; name: string };
  winnerId: string;
  summary: string;
}

export async function renderTournamentBracketCard(input: {
  title: string;
  participants: Array<{ id: string; name: string }>;
  matches: BudokaiMatch[];
  championName?: string | null;
}): Promise<Buffer> {
  const W = 900;
  const H = 440;
  const canvas = createCanvas(W * 2, H * 2);
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#140b05");
  bg.addColorStop(0.5, "#241106");
  bg.addColorStop(1, "#0c0a09");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "#f97316";
  ctx.lineWidth = 3;
  roundRectPath(ctx, 8, 8, W - 16, H - 16, 18);
  ctx.stroke();

  textWithShadow(ctx, input.title.toUpperCase(), 28, 52, {
    font: font("900 28px"),
    color: "#fef08a",
    shadow: "rgba(249, 115, 22, 0.9)",
    blur: 10,
  });

  if (input.matches.length === 0) {
    ctx.fillStyle = "#fdba74";
    ctx.font = font("700 16px");
    ctx.fillText(
      `Inscriptions ouvertes — ${input.participants.length} combattant(s) prêt(s) :`,
      28,
      94,
    );
    input.participants.slice(0, 16).forEach((p, idx) => {
      const col = Math.floor(idx / 8);
      const row = idx % 8;
      const x = 32 + col * 420;
      const y = 128 + row * 34;
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      roundRectPath(ctx, x, y - 20, 390, 28, 7);
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.font = font("700 14px");
      ctx.fillText(`#${idx + 1}  ${p.name.slice(0, 28)}`, x + 12, y - 1);
    });
  } else {
    const rounds = [...new Set(input.matches.map((m) => m.round))].toSorted((a, b) => a - b);
    const colW = Math.min(270, Math.floor((W - 60) / Math.max(1, rounds.length)));
    rounds.forEach((r, colIdx) => {
      const x = 28 + colIdx * (colW + 14);
      const rMatches = input.matches.filter((m) => m.round === r);
      ctx.fillStyle = "#fb923c";
      ctx.font = font("800 13px");
      ctx.fillText(
        colIdx === rounds.length - 1 ? "FINALE" : `TOUR ${r}`,
        x,
        88,
      );
      rMatches.forEach((m, mIdx) => {
        const y = 104 + mIdx * 74;
        if (y + 56 > H - 46) return;
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        roundRectPath(ctx, x, y, colW, 56, 8);
        ctx.fill();
        ctx.strokeStyle = "rgba(249, 115, 22, 0.55)";
        ctx.lineWidth = 1;
        roundRectPath(ctx, x, y, colW, 56, 8);
        ctx.stroke();

        ctx.font = font("700 13px");
        ctx.fillStyle = m.winnerId === m.fighterA.id ? "#4ade80" : "#94a3b8";
        ctx.fillText(
          `${m.winnerId === m.fighterA.id ? "▶ " : "  "}${m.fighterA.name.slice(0, 20)}`,
          x + 10,
          y + 22,
        );
        ctx.fillStyle = m.winnerId === m.fighterB.id ? "#4ade80" : "#94a3b8";
        ctx.fillText(
          `${m.winnerId === m.fighterB.id ? "▶ " : "  "}${m.fighterB.name.slice(0, 20)}`,
          x + 10,
          y + 44,
        );
      });
    });
  }

  if (input.championName) {
    ctx.fillStyle = "#facc15";
    ctx.font = font("900 18px");
    ctx.fillText(`👑 CHAMPION DU TENKAICHI BUDOKAI : ${input.championName}`, 28, H - 22);
  }

  return canvas.encode("png");
}

/** 2× Canvas Skia Battle Arena VS Card for /duel & /duel-fusion (900×340). */
export async function renderBudokaiDuelCard(input: {
  mode: "solo" | "fusion";
  turn: number;
  stake: number;
  fighterA: BudokaiFighter;
  fighterB: BudokaiFighter;
  lastLine: string;
  finished: boolean;
}): Promise<Buffer> {
  const W = 900;
  const H = 340;
  const canvas = createCanvas(W * 2, H * 2);
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);

  const colA = input.fighterA.race ? RACE_COLORS[input.fighterA.race] : "#f59e0b";
  const colB = input.fighterB.race ? RACE_COLORS[input.fighterB.race] : "#ef4444";

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0b0d14");
  bg.addColorStop(0.5, "#15111a");
  bg.addColorStop(1, "#0b0d14");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawScanlines(ctx, 0, 0, W, H, "rgba(255, 255, 255, 0.04)");

  // Split aura glows left & right
  const glowA = ctx.createRadialGradient(180, 150, 10, 180, 150, 220);
  glowA.addColorStop(0, rgba(colA, 0.28));
  glowA.addColorStop(1, rgba(colA, 0));
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, W / 2, H);

  const glowB = ctx.createRadialGradient(W - 180, 150, 10, W - 180, 150, 220);
  glowB.addColorStop(0, rgba(colB, 0.28));
  glowB.addColorStop(1, rgba(colB, 0));
  ctx.fillStyle = glowB;
  ctx.fillRect(W / 2, 0, W / 2, H);

  ctx.strokeStyle = input.finished ? "#facc15" : "#f97316";
  ctx.lineWidth = 3;
  roundRectPath(ctx, 8, 8, W - 16, H - 16, 18);
  ctx.stroke();

  // Header
  ctx.fillStyle = "#facc15";
  ctx.font = font("900 16px");
  ctx.textAlign = "center";
  const header =
    input.mode === "fusion"
      ? `DUEL DE FUSIONS 2v2 · TOUR ${input.turn}`
      : `ARÈNE TENKAICHI BUDOKAI · TOUR ${input.turn}${input.stake > 0 ? ` · MISE ${input.stake.toLocaleString("fr-FR")} Ƶ` : ""}`;
  ctx.fillText(header, W / 2, 36);

  // Center VS badge
  textWithShadow(ctx, "VS", W / 2, 168, {
    font: font("900 54px"),
    color: "#fef08a",
    shadow: "rgba(249, 115, 22, 0.95)",
    blur: 14,
  });
  ctx.textAlign = "left";

  const drawFighterPanel = (f: BudokaiFighter, col: string, x: number, alignRight: boolean) => {
    const pw = 365;
    const py = 58;
    const ph = 188;
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
    roundRectPath(ctx, x, py, pw, ph, 14);
    ctx.fill();
    ctx.strokeStyle = f.ki >= 100 ? "#facc15" : rgba(col, 0.75);
    ctx.lineWidth = f.ki >= 100 ? 2.5 : 1.5;
    roundRectPath(ctx, x, py, pw, ph, 14);
    ctx.stroke();

    const tx = alignRight ? x + pw - 16 : x + 16;
    ctx.textAlign = alignRight ? "right" : "left";

    // Name & Race
    ctx.fillStyle = "#ffffff";
    ctx.font = font("900 20px");
    ctx.fillText(f.name.slice(0, 24), tx, py + 34);

    ctx.fillStyle = col;
    ctx.font = font("700 13px");
    const raceLabel = f.race ? RACES[f.race].name : "Guerrier";
    ctx.fillText(
      f.ki >= 100 ? `${raceLabel.toUpperCase()} · 🔥 ULTIME PRÊT !` : raceLabel.toUpperCase(),
      tx,
      py + 54,
    );

    // HP Bar
    const bx = x + 16;
    const bw = pw - 32;
    const hpPct = Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp)));
    ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
    roundRectPath(ctx, bx, py + 76, bw, 26, 8);
    ctx.fill();
    if (hpPct > 0) {
      ctx.fillStyle = hpPct > 0.35 ? "#22c55e" : "#ef4444";
      roundRectPath(ctx, bx + 2, py + 78, Math.max(10, (bw - 4) * hpPct), 22, 6);
      ctx.fill();
    }
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = font("800 13px");
    ctx.fillText(`PV  ${f.hp} / ${f.maxHp}`, bx + bw / 2, py + 94);

    // Ki Bar
    const kiPct = Math.max(0, Math.min(1, f.ki / 100));
    ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
    roundRectPath(ctx, bx, py + 116, bw, 22, 7);
    ctx.fill();
    if (kiPct > 0) {
      ctx.fillStyle = f.ki >= 100 ? "#facc15" : "#38bdf8";
      roundRectPath(ctx, bx + 2, py + 118, Math.max(10, (bw - 4) * kiPct), 18, 5);
      ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    ctx.font = font("800 12px");
    ctx.fillText(`KI  ${f.ki}%`, bx + bw / 2, py + 131);

    // Ultimate preview
    ctx.textAlign = alignRight ? "right" : "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = font("600 12px");
    ctx.fillText(`Ultime : ${RACE_ULTIMATES[f.race ?? "default"]}`, tx, py + 168);
    ctx.textAlign = "left";
  };

  drawFighterPanel(input.fighterA, colA, 24, false);
  drawFighterPanel(input.fighterB, colB, W - 24 - 365, true);

  // Bottom action ticker
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  roundRectPath(ctx, 24, 266, W - 48, 48, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(250, 204, 21, 0.35)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, 24, 266, W - 48, 48, 10);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#f1f5f9";
  ctx.font = font("700 14px");
  const cleanLine = input.lastLine.replace(/\*\*/g, "").slice(0, 88);
  ctx.fillText(cleanLine, W / 2, 296);
  ctx.textAlign = "left";

  return canvas.encode("png");
}
