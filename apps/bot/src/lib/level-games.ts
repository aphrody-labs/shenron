// SPDX-License-Identifier: Apache-2.0
/**
 * Level-linked Dragon Ball games:
 *   1. Tour de Karin & Ascension Céleste (floors 1..10 unlocked & scaled by real Discord Level)
 *   2. Salle de Gravité ×100 (push-your-luck training scaled by real Discord Level & Race)
 */
import { createCanvas } from "@napi-rs/canvas";
import { drawScanlines, font, rgba, roundRectPath, textWithShadow } from "~/lib/canvas-kit";
import type { RaceId } from "@aphrody/shenron-config/races";

// ─── Tour de Karin ─────────────────────────────────────────────────────────

export interface KarinFloorDef {
  floor: number;
  requiredLevel: number;
  bossName: string;
  title: string;
  saga: string;
  bossHp: number;
  bossAtk: number;
  firstClearZeni: number;
  firstClearSenzu: number;
  repeatZeni: number;
  accent: string;
  accentDark: string;
}

export const KARIN_FLOORS: readonly KarinFloorDef[] = [
  {
    floor: 1,
    requiredLevel: 0,
    bossName: "Bande à Pilaf",
    title: "Robo-Pilaf · Étage 1",
    saga: "Dragon Ball",
    bossHp: 420,
    bossAtk: 55,
    firstClearZeni: 350,
    firstClearSenzu: 0,
    repeatZeni: 120,
    accent: "#38bdf8",
    accentDark: "#0c4a6e",
  },
  {
    floor: 2,
    requiredLevel: 2,
    bossName: "Tao Pai Pai",
    title: "Tueur à Gages · Étage 2",
    saga: "Armée du Ruban Rouge",
    bossHp: 620,
    bossAtk: 78,
    firstClearZeni: 500,
    firstClearSenzu: 0,
    repeatZeni: 160,
    accent: "#ec4899",
    accentDark: "#500724",
  },
  {
    floor: 3,
    requiredLevel: 4,
    bossName: "Piccolo Daimaô",
    title: "Roi des Démons · Étage 3",
    saga: "Saga Daimaô",
    bossHp: 850,
    bossAtk: 102,
    firstClearZeni: 700,
    firstClearSenzu: 0,
    repeatZeni: 210,
    accent: "#22c55e",
    accentDark: "#052e16",
  },
  {
    floor: 4,
    requiredLevel: 6,
    bossName: "Vegeta (Saga Saiyan)",
    title: "Prince des Saiyans · Étage 4",
    saga: "Saga Saiyan",
    bossHp: 1120,
    bossAtk: 130,
    firstClearZeni: 950,
    firstClearSenzu: 0,
    repeatZeni: 260,
    accent: "#3b82f6",
    accentDark: "#172554",
  },
  {
    floor: 5,
    requiredLevel: 8,
    bossName: "Freezer 100 %",
    title: "Empereur Galactique · Boss Étage 5",
    saga: "Saga Namek",
    bossHp: 1450,
    bossAtk: 162,
    firstClearZeni: 1500,
    firstClearSenzu: 1,
    repeatZeni: 340,
    accent: "#a855f7",
    accentDark: "#2e1065",
  },
  {
    floor: 6,
    requiredLevel: 10,
    bossName: "Cell Parfait",
    title: "Être Parfait · Étage 6",
    saga: "Cell Games",
    bossHp: 1820,
    bossAtk: 196,
    firstClearZeni: 1800,
    firstClearSenzu: 0,
    repeatZeni: 420,
    accent: "#10b981",
    accentDark: "#022c22",
  },
  {
    floor: 7,
    requiredLevel: 12,
    bossName: "Kid Boo",
    title: "Destruction Pure · Étage 7",
    saga: "Saga Boo",
    bossHp: 2250,
    bossAtk: 234,
    firstClearZeni: 2200,
    firstClearSenzu: 0,
    repeatZeni: 500,
    accent: "#f43f5e",
    accentDark: "#4c0519",
  },
  {
    floor: 8,
    requiredLevel: 15,
    bossName: "Beerus",
    title: "Dieu de la Destruction · Boss Étage 8",
    saga: "Battle of Gods",
    bossHp: 2800,
    bossAtk: 280,
    firstClearZeni: 3000,
    firstClearSenzu: 1,
    repeatZeni: 620,
    accent: "#c084fc",
    accentDark: "#3b0764",
  },
  {
    floor: 9,
    requiredLevel: 18,
    bossName: "Jiren Pleine Puissance",
    title: "Pride Trooper · Étage 9",
    saga: "Tournoi du Pouvoir",
    bossHp: 3450,
    bossAtk: 332,
    firstClearZeni: 4000,
    firstClearSenzu: 1,
    repeatZeni: 760,
    accent: "#ef4444",
    accentDark: "#450a0a",
  },
  {
    floor: 10,
    requiredLevel: 20,
    bossName: "Whis · Maître Ange",
    title: "Sommet Divin · Boss Final Étage 10",
    saga: "Univers 7",
    bossHp: 4200,
    bossAtk: 390,
    firstClearZeni: 6000,
    firstClearSenzu: 2,
    repeatZeni: 950,
    accent: "#fbbf24",
    accentDark: "#422006",
  },
] as const;

export interface PlayerCombatStats {
  maxHp: number;
  atk: number;
  def: number;
  critChance: number;
  raceLabel: string;
}

/** Computes player's Tour de Karin stats directly from their real Discord Level, Race & Fusion rank. */
export function computeTowerStats(
  level: number,
  race: RaceId | null,
  fusionRank = 0,
): PlayerCombatStats {
  const lvl = Math.max(0, Math.floor(level));
  let maxHp = 480 + lvl * 135;
  let atk = 85 + lvl * 28;
  let def = 15 + lvl * 6;
  let critChance = 0.12 + Math.min(0.25, lvl * 0.01);
  let raceLabel = "Guerrier";

  if (race === "saiyan") {
    atk = Math.round(atk * 1.12);
    critChance += 0.05;
    raceLabel = "Saiyan (+12% ATQ)";
  } else if (race === "namek") {
    maxHp = Math.round(maxHp * 1.15);
    raceLabel = "Namek (+15% PV)";
  } else if (race === "cyborg") {
    def = Math.round(def * 1.25);
    raceLabel = "Cyborg (+25% DÉF)";
  } else if (race === "mutant") {
    critChance += 0.09;
    raceLabel = "Mutant (+9% CRIT)";
  } else if (race === "majin") {
    maxHp = Math.round(maxHp * 1.08);
    atk = Math.round(atk * 1.06);
    raceLabel = "Majin (+8% PV, +6% ATQ)";
  } else if (race === "humain") {
    atk = Math.round(atk * 1.05);
    def = Math.round(def * 1.1);
    critChance += 0.04;
    raceLabel = "Humain (Équilibré)";
  }

  if (fusionRank > 0) {
    const mult = 1 + Math.min(0.2, fusionRank * 0.04);
    maxHp = Math.round(maxHp * mult);
    atk = Math.round(atk * mult);
  }

  return { maxHp, atk, def, critChance: Math.min(0.6, critChance), raceLabel };
}

export interface TowerBattleState {
  id: string;
  userId: string;
  username: string;
  level: number;
  floor: KarinFloorDef;
  playerHp: number;
  playerMaxHp: number;
  playerKi: number;
  stats: PlayerCombatStats;
  bossHp: number;
  bossMaxHp: number;
  turn: number;
  senzuUsed: boolean;
  lastLog: string;
  status: "fighting" | "won" | "lost";
}

export function renderKarinTowerCard(state: TowerBattleState): Promise<Buffer> {
  const W = 860;
  const H = 310;
  const SCALE = 2;
  const canvas = createCanvas(W * SCALE, H * SCALE);
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);

  const f = state.floor;
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#090d1a");
  bg.addColorStop(0.55, f.accentDark);
  bg.addColorStop(1, "#090d1a");
  ctx.fillStyle = bg;
  roundRectPath(ctx, 0, 0, W, H, 20);
  ctx.fill();
  drawScanlines(ctx, 0, 0, W, H, "rgba(255, 255, 255, 0.04)");

  ctx.strokeStyle = rgba(f.accent, 0.65);
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, 2, 2, W - 4, H - 4, 18);
  ctx.stroke();

  // Header pills
  ctx.fillStyle = rgba(f.accent, 0.2);
  roundRectPath(ctx, 24, 22, 260, 28, 8);
  ctx.fill();
  ctx.fillStyle = f.accent;
  ctx.font = font("800 13px");
  ctx.fillText(`TOUR DE KARIN · ÉTAGE ${f.floor}/10`, 36, 41);

  ctx.textAlign = "right";
  ctx.fillStyle = "#e2e8f0";
  ctx.font = font("700 13px");
  ctx.fillText(`NIVEAU REQUIS ${f.requiredLevel} · TOUR ${state.turn}`, W - 26, 41);
  ctx.textAlign = "left";

  // Left: Player panel
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  roundRectPath(ctx, 24, 68, 385, 162, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, 24, 68, 385, 162, 14);
  ctx.stroke();

  textWithShadow(ctx, state.username.slice(0, 18).toUpperCase(), 40, 102, {
    font: font("900 22px"),
    color: "#ffffff",
    shadow: "rgba(56, 189, 248, 0.7)",
    blur: 10,
  });
  ctx.fillStyle = "#38bdf8";
  ctx.font = font("700 13px");
  ctx.fillText(`Niv. ${state.level} · ${state.stats.raceLabel}`, 40, 124);

  // Player HP bar
  const pRatio = Math.max(0, Math.min(1, state.playerHp / Math.max(1, state.playerMaxHp)));
  ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
  roundRectPath(ctx, 40, 142, 353, 24, 8);
  ctx.fill();
  if (pRatio > 0) {
    ctx.fillStyle = pRatio < 0.25 ? "#ef4444" : "#22c55e";
    roundRectPath(ctx, 40, 142, Math.max(10, 353 * pRatio), 24, 8);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = font("800 13px");
  ctx.fillText(`PV : ${state.playerHp} / ${state.playerMaxHp}`, 52, 159);

  // Player Ki bar
  const kiRatio = Math.max(0, Math.min(1, state.playerKi / 100));
  ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
  roundRectPath(ctx, 40, 178, 353, 18, 6);
  ctx.fill();
  if (kiRatio > 0) {
    ctx.fillStyle = "#facc15";
    roundRectPath(ctx, 40, 178, Math.max(8, 353 * kiRatio), 18, 6);
    ctx.fill();
  }
  ctx.fillStyle = "#0f172a";
  ctx.font = font("800 11px");
  ctx.fillText(`KI : ${state.playerKi} / 100 (Ultime à 60 Ki)`, 52, 191);

  ctx.fillStyle = "#94a3b8";
  ctx.font = font("600 12px");
  ctx.fillText(
    `ATQ ${state.stats.atk} · DÉF ${state.stats.def} · CRIT ${Math.round(state.stats.critChance * 100)}%`,
    40,
    217,
  );

  // Right: Boss panel
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  roundRectPath(ctx, 451, 68, 385, 162, 14);
  ctx.fill();
  ctx.strokeStyle = rgba(f.accent, 0.55);
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, 451, 68, 385, 162, 14);
  ctx.stroke();

  textWithShadow(ctx, f.bossName.toUpperCase().slice(0, 20), 467, 102, {
    font: font("900 22px"),
    color: "#ffffff",
    shadow: rgba(f.accent, 0.85),
    blur: 10,
  });
  ctx.fillStyle = f.accent;
  ctx.font = font("700 13px");
  ctx.fillText(`${f.saga} · ATQ ${f.bossAtk}`, 467, 124);

  const bRatio = Math.max(0, Math.min(1, state.bossHp / Math.max(1, state.bossMaxHp)));
  ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
  roundRectPath(ctx, 467, 142, 353, 28, 8);
  ctx.fill();
  if (bRatio > 0) {
    ctx.fillStyle = f.accent;
    roundRectPath(ctx, 467, 142, Math.max(10, 353 * bRatio), 28, 8);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = font("800 13px");
  ctx.fillText(`PV BOSS : ${state.bossHp} / ${state.bossMaxHp}`, 479, 161);

  ctx.fillStyle = "#fde68a";
  ctx.font = font("700 13px");
  ctx.fillText(
    `1re victoire : +${f.firstClearZeni} Ƶ${f.firstClearSenzu > 0 ? ` + ${f.firstClearSenzu} Senzu` : ""}`,
    467,
    206,
  );

  // VS badge
  ctx.fillStyle = "#fbbf24";
  ctx.font = font("900 22px");
  ctx.textAlign = "center";
  ctx.fillText("VS", W / 2, 154);
  ctx.textAlign = "left";

  // Bottom combat log strip
  ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
  roundRectPath(ctx, 24, 246, W - 48, 44, 10);
  ctx.fill();
  ctx.fillStyle =
    state.status === "won" ? "#4ade80" : state.status === "lost" ? "#f87171" : "#e2e8f0";
  ctx.font = font("700 13px");
  ctx.fillText(state.lastLog.slice(0, 96), 40, 273, W - 80);

  return canvas.encode("png");
}

// ─── Salle de Gravité ×100 (Push-Your-Luck scaled by Level) ────────────────

export interface GravitySessionState {
  id: string;
  userId: string;
  username: string;
  level: number;
  gravityG: number;
  stability: number; // 0..100
  steps: number;
  senzuUsed: boolean;
  protectedNext: boolean;
  status: "active" | "cashed" | "overloaded";
  lastLog: string;
}

/** Overload risk (0..0.85) for pushing gravity by `deltaG`, softened directly by Discord Level. */
export function computeGravityOverloadRisk(
  nextG: number,
  deltaG: number,
  level: number,
  stability: number,
): number {
  const base = Math.max(0.04, (nextG - 20) / 360);
  const deltaPenalty = deltaG >= 50 ? 0.14 : 0.03;
  const levelMitigation = Math.min(0.28, Math.max(0, level) * 0.014);
  const stabilityPenalty = Math.max(0, (100 - stability) / 260);
  return Math.max(0.03, Math.min(0.82, base + deltaPenalty + stabilityPenalty - levelMitigation));
}

/** Reward in Zénis for cashing out at `gravityG`, directly scaled by Discord Level. */
export function computeGravityReward(gravityG: number, level: number): number {
  if (gravityG <= 10) return 0;
  const levelMult = 1 + Math.min(1.5, Math.max(0, level) * 0.06);
  const base = Math.round(Math.pow(gravityG / 10, 1.38) * 18);
  return Math.min(4_500, Math.round(base * levelMult));
}

export function renderGravityCard(state: GravitySessionState): Promise<Buffer> {
  const W = 820;
  const H = 270;
  const SCALE = 2;
  const canvas = createCanvas(W * SCALE, H * SCALE);
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0b1120");
  bg.addColorStop(0.6, "#1e1b4b");
  bg.addColorStop(1, "#0f172a");
  ctx.fillStyle = bg;
  roundRectPath(ctx, 0, 0, W, H, 18);
  ctx.fill();
  drawScanlines(ctx, 0, 0, W, H, "rgba(255, 255, 255, 0.04)");

  const accent =
    state.status === "overloaded"
      ? "#ef4444"
      : state.status === "cashed"
        ? "#22c55e"
        : state.gravityG >= 200
          ? "#f97316"
          : "#38bdf8";

  ctx.strokeStyle = rgba(accent, 0.65);
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, 2, 2, W - 4, H - 4, 16);
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = font("800 13px");
  ctx.fillText("CAPSULE CORP · SALLE DE GRAVITÉ", 28, 38);

  ctx.textAlign = "right";
  ctx.fillStyle = "#cbd5e1";
  ctx.font = font("700 13px");
  ctx.fillText(`${state.username} · Niveau ${state.level}`, W - 28, 38);
  ctx.textAlign = "left";

  textWithShadow(ctx, `${state.gravityG} G`, 28, 120, {
    font: font("900 68px"),
    color: "#ffffff",
    shadow: rgba(accent, 0.9),
    blur: 16,
  });

  const potential = computeGravityReward(state.gravityG, state.level);
  ctx.fillStyle = "#facc15";
  ctx.font = font("800 22px");
  ctx.fillText(`Gain accumulé : +${potential.toLocaleString("fr-FR")} Ƶ`, 28, 162);

  // Stability gauge on right
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  roundRectPath(ctx, 440, 62, 352, 118, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, 440, 62, 352, 118, 14);
  ctx.stroke();

  ctx.fillStyle = "#94a3b8";
  ctx.font = font("700 13px");
  ctx.fillText("STABILITÉ DU CORPS", 460, 88);

  const stabRatio = Math.max(0, Math.min(1, state.stability / 100));
  ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
  roundRectPath(ctx, 460, 102, 312, 26, 8);
  ctx.fill();
  if (stabRatio > 0) {
    ctx.fillStyle = stabRatio < 0.35 ? "#ef4444" : stabRatio < 0.65 ? "#f59e0b" : "#22c55e";
    roundRectPath(ctx, 460, 102, Math.max(8, 312 * stabRatio), 26, 8);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = font("800 13px");
  ctx.fillText(
    `${state.stability}%${state.protectedNext ? " · [BOUCLIER SENZU]" : ""}`,
    472,
    120,
    290,
  );

  const risk20 = Math.round(
    computeGravityOverloadRisk(state.gravityG + 20, 20, state.level, state.stability) * 100,
  );
  const risk50 = Math.round(
    computeGravityOverloadRisk(state.gravityG + 50, 50, state.level, state.stability) * 100,
  );
  ctx.fillStyle = "#cbd5e1";
  ctx.font = font("600 13px");
  ctx.fillText(`Risque surcharge : +20G (${risk20}%) · +50G (${risk50}%)`, 460, 158);

  // Bottom status bar
  ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
  roundRectPath(ctx, 28, 204, W - 56, 44, 10);
  ctx.fill();
  ctx.fillStyle = "#f1f5f9";
  ctx.font = font("700 13px");
  ctx.fillText(state.lastLog.slice(0, 96), 44, 231, W - 88);

  return canvas.encode("png");
}
