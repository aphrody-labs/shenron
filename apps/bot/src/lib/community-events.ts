// SPDX-License-Identifier: Apache-2.0
/**
 * Pure models & Canvas Skia renderer for Shenron collective events:
 * - World Boss Raids (Freezer, Cell, Kid Boo, Broly, Beerus, Zamasu, Cell Max)
 * - Server-wide 7 Dragon Balls hunt & Shenron Collective Wishes
 * - Weekly Community Challenge
 */
import { createCanvas } from "@napi-rs/canvas";
import { drawScanlines, font, rgba, roundRectPath, textWithShadow } from "~/lib/canvas-kit";
import { isoWeekKey } from "~/lib/fusion-synergy";
import type { RaceId } from "@aphrody/shenron-config/races";

export interface WorldBossDef {
  id: string;
  name: string;
  title: string;
  saga: string;
  maxHp: number;
  accent: string;
  accentDark: string;
  quote: string;
  rewardZeniPool: number;
}

export const WORLD_BOSSES: readonly WorldBossDef[] = [
  {
    id: "freezer",
    name: "Freezer Forme Finale",
    title: "Empereur de l'Univers · 100 %",
    saga: "Saga Namek",
    maxHp: 12_000,
    accent: "#a855f7",
    accentDark: "#2e1065",
    quote: "« Cinq minutes avant l'explosion de la planète… voyons ce que vous valez ! »",
    rewardZeniPool: 8_000,
  },
  {
    id: "cell",
    name: "Cell Parfait",
    title: "Être Ultime du Dr. Gero",
    saga: "Cell Games",
    maxHp: 15_000,
    accent: "#22c55e",
    accentDark: "#052e16",
    quote: "« Que le Cell Game commence ! Un seul de mes Kaméhaméha rasera le système solaire. »",
    rewardZeniPool: 10_000,
  },
  {
    id: "kid_buu",
    name: "Kid Boo",
    title: "Incarnation du Chaos Pur",
    saga: "Saga Boo",
    maxHp: 18_000,
    accent: "#ec4899",
    accentDark: "#500724",
    quote: "« Hahahaha !! » — L'énergie destructrice pure menace toute la galaxie.",
    rewardZeniPool: 12_000,
  },
  {
    id: "broly",
    name: "Broly Super Saiyan",
    title: "Fureur Déchaînée · Pleine Puissance",
    saga: "Film DBS : Broly",
    maxHp: 22_000,
    accent: "#84cc16",
    accentDark: "#1a2e05",
    quote: "« Sa puissance augmente encore à chaque seconde ! »",
    rewardZeniPool: 14_000,
  },
  {
    id: "beerus",
    name: "Beerus",
    title: "Dieu de la Destruction · Univers 7",
    saga: "Battle of Gods",
    maxHp: 26_000,
    accent: "#c084fc",
    accentDark: "#3b0764",
    quote: "« Avant la création vient la destruction… amusez-moi un peu. »",
    rewardZeniPool: 16_000,
  },
  {
    id: "zamasu",
    name: "Zamasu Fusionné",
    title: "Dieu Immortel · Plan Zéro Mortel",
    saga: "Saga Trunks du Futur",
    maxHp: 24_000,
    accent: "#14b8a6",
    accentDark: "#042f2e",
    quote: "« Contemplez la splendeur divine et inclinez-vous, mortels ! »",
    rewardZeniPool: 15_000,
  },
  {
    id: "cell_max",
    name: "Cell Max",
    title: "Arme Bio-Mécanique Hors de Contrôle",
    saga: "DBS : Super Hero",
    maxHp: 28_000,
    accent: "#ef4444",
    accentDark: "#450a0a",
    quote: "« Alerte maximale Red Ribbon : un géant déchaîné fonce sur le sanctuaire ! »",
    rewardZeniPool: 18_000,
  },
];

export const RACE_SPECIAL_ATTACKS: Record<
  RaceId | "default",
  { name: string; emoji: string; minDmg: number; maxDmg: number }
> = {
  saiyan: { name: "Final Kaméhaméha", emoji: "⚡", minDmg: 420, maxDmg: 680 },
  humain: { name: "Shin Kikoho", emoji: "🔶", minDmg: 400, maxDmg: 660 },
  namek: { name: "Makankosappo", emoji: "🌀", minDmg: 410, maxDmg: 670 },
  mutant: { name: "Supernova Dorée", emoji: "❄️", minDmg: 420, maxDmg: 680 },
  cyborg: { name: "Vague Photonique Infinie", emoji: "🤖", minDmg: 410, maxDmg: 670 },
  majin: { name: "Assaut d'Extinction", emoji: "💥", minDmg: 430, maxDmg: 690 },
  default: { name: "Vague d'Énergie", emoji: "🔥", minDmg: 380, maxDmg: 620 },
};

export interface RaidParticipant {
  userId: string;
  username: string;
  damage: number;
  hits: number;
  lastKikohaAt: number;
  lastSpecialAt: number;
  genkiCharged: boolean;
}

export interface ActiveWorldRaid {
  id: string;
  bossId: string;
  hp: number;
  maxHp: number;
  startedAt: number;
  expiresAt: number;
  channelId: string;
  messageId: string | null;
  senzuBoostUntil: number;
  genkiCharges: number;
  genkiRequired: number;
  participants: Record<string, RaidParticipant>;
  finished: boolean;
  lastHitBy: string | null;
  lastLog: string;
}

export function pickBossForIndex(seed: number): WorldBossDef {
  return WORLD_BOSSES[Math.abs(seed) % WORLD_BOSSES.length]!;
}

export function bossById(id: string): WorldBossDef {
  return WORLD_BOSSES.find((b) => b.id === id) ?? WORLD_BOSSES[0]!;
}

export function topRaidParticipants(
  raid: ActiveWorldRaid,
  limit = 5,
): RaidParticipant[] {
  return Object.values(raid.participants)
    .toSorted((a, b) => b.damage - a.damage)
    .slice(0, limit);
}

export function bossPhaseOf(raid: ActiveWorldRaid): {
  phase: 1 | 2 | 3;
  label: string;
  color: string;
} {
  const ratio = raid.hp / Math.max(1, raid.maxHp);
  if (ratio <= 0.2) {
    return { phase: 3, label: "PHASE 3 · AURA MAXIMALE", color: "#ef4444" };
  }
  if (ratio <= 0.5) {
    return { phase: 2, label: "PHASE 2 · ENRAGÉ", color: "#f97316" };
  }
  return { phase: 1, label: "PHASE 1 · ASSAUT", color: "#38bdf8" };
}

/** 2× Skia Canvas card for a World Boss Raid (900×360 visual). */
export async function renderBossRaidCard(raid: ActiveWorldRaid): Promise<Buffer> {
  const boss = bossById(raid.bossId);
  const phase = bossPhaseOf(raid);
  const frameAccent = raid.hp <= 0 ? "#4ade80" : phase.phase === 3 ? "#ef4444" : boss.accent;
  const W = 900;
  const H = 360;
  const canvas = createCanvas(W * 2, H * 2);
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#08080c");
  bg.addColorStop(0.55, boss.accentDark);
  bg.addColorStop(1, "#09090d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawScanlines(ctx, 0, 0, W, H, rgba(frameAccent, 0.08));

  // Outer glowing border
  ctx.strokeStyle = frameAccent;
  ctx.lineWidth = 3;
  roundRectPath(ctx, 8, 8, W - 16, H - 16, 18);
  ctx.stroke();

  // Header badge
  ctx.fillStyle = rgba(boss.accent, 0.22);
  roundRectPath(ctx, 28, 24, 240, 28, 8);
  ctx.fill();
  ctx.fillStyle = boss.accent;
  ctx.font = font("800 13px");
  ctx.fillText(`RAID BOSS · ${boss.saga.toUpperCase()}`, 40, 42);

  // Phase badge center
  if (!raid.finished) {
    ctx.fillStyle = rgba(phase.color, 0.22);
    roundRectPath(ctx, 280, 24, 220, 28, 8);
    ctx.fill();
    ctx.fillStyle = phase.color;
    ctx.font = font("800 12px");
    ctx.fillText(phase.label, 294, 42);
  }

  // Status badge top-right
  const statusLabel = raid.finished
    ? raid.hp <= 0
      ? "VAINCU !"
      : "ENFUI"
    : raid.senzuBoostUntil > Date.now()
      ? "ÉVEIL SENZU ×2 ACTIF"
      : "COMBAT EN COURS";
  ctx.textAlign = "right";
  ctx.fillStyle = raid.hp <= 0 ? "#4ade80" : raid.senzuBoostUntil > Date.now() ? "#facc15" : "#f8fafc";
  ctx.font = font("800 14px");
  ctx.fillText(statusLabel, W - 28, 42);
  ctx.textAlign = "left";

  // Boss Name & Title
  textWithShadow(ctx, boss.name.toUpperCase(), 28, 92, {
    font: font("900 36px"),
    color: "#ffffff",
    shadow: rgba(boss.accent, 0.9),
    blur: 14,
  });
  ctx.fillStyle = "#cbd5e1";
  ctx.font = font("600 15px");
  ctx.fillText(boss.title, 28, 116);

  // HP Bar
  const ratio = Math.max(0, Math.min(1, raid.hp / Math.max(1, raid.maxHp)));
  const barX = 28;
  const barY = 138;
  const barW = W - 56;
  const barH = 34;

  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  roundRectPath(ctx, barX, barY, barW, barH, 10);
  ctx.fill();

  if (ratio > 0) {
    const hpGrad = ctx.createLinearGradient(barX, barY, barX + barW * ratio, barY);
    hpGrad.addColorStop(0, boss.accent);
    hpGrad.addColorStop(1, "#facc15");
    ctx.fillStyle = hpGrad;
    roundRectPath(ctx, barX + 2, barY + 2, Math.max(12, (barW - 4) * ratio), barH - 4, 8);
    ctx.fill();
  }

  ctx.strokeStyle = rgba(boss.accent, 0.65);
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, barX, barY, barW, barH, 10);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = font("800 16px");
  ctx.textAlign = "center";
  ctx.fillText(
    `PV : ${raid.hp.toLocaleString("fr-FR")} / ${raid.maxHp.toLocaleString("fr-FR")} (${Math.round(ratio * 100)} %)`,
    W / 2,
    barY + 23,
  );
  ctx.textAlign = "left";

  // Genki Dama charge bar
  const genkiRatio = Math.min(1, raid.genkiCharges / Math.max(1, raid.genkiRequired));
  ctx.fillStyle = "#94a3b8";
  ctx.font = font("700 13px");
  ctx.fillText(
    `GENKI DAMA COLLECTIF : ${raid.genkiCharges} / ${raid.genkiRequired} guerriers`,
    28,
    198,
  );
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  roundRectPath(ctx, 28, 206, 360, 14, 7);
  ctx.fill();
  if (genkiRatio > 0) {
    ctx.fillStyle = "#38bdf8";
    roundRectPath(ctx, 30, 208, Math.max(10, 356 * genkiRatio), 10, 5);
    ctx.fill();
  }

  // Last action log
  ctx.fillStyle = "#e2e8f0";
  ctx.font = font("600 13px");
  const clippedLog = raid.lastLog.length > 56 ? `${raid.lastLog.slice(0, 55)}…` : raid.lastLog;
  ctx.fillText(clippedLog, 28, 248);

  // Reward pool info
  ctx.fillStyle = "#fbbf24";
  ctx.font = font("700 14px");
  ctx.fillText(
    `Cagnotte : ${boss.rewardZeniPool.toLocaleString("fr-FR")} Zénis + XP équilibrée + Pts Guerre des Races`,
    28,
    330,
  );

  // Right column: Top 5 DPS contributors
  const top = topRaidParticipants(raid, 5);
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  roundRectPath(ctx, 430, 188, 442, 128, 12);
  ctx.fill();
  ctx.strokeStyle = rgba(boss.accent, 0.4);
  ctx.lineWidth = 1;
  roundRectPath(ctx, 430, 188, 442, 128, 12);
  ctx.stroke();

  ctx.fillStyle = boss.accent;
  ctx.font = font("800 13px");
  ctx.fillText("TOP COMBATTANTS DU RAID", 446, 209);

  if (top.length === 0) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = font("600 13px");
    ctx.fillText("Clique sur un bouton pour lancer le premier assaut !", 446, 242);
  } else {
    top.forEach((p, idx) => {
      const y = 232 + idx * 18;
      const pct = Math.round((p.damage / Math.max(1, raid.maxHp)) * 100);
      ctx.fillStyle = idx === 0 ? "#facc15" : "#f1f5f9";
      ctx.font = font("700 13px");
      const name = p.username.length > 18 ? `${p.username.slice(0, 17)}…` : p.username;
      ctx.fillText(`#${idx + 1} ${name}`, 446, y);
      ctx.textAlign = "right";
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText(`${p.damage.toLocaleString("fr-FR")} dég. (${pct}%)`, 856, y);
      ctx.textAlign = "left";
    });
  }

  return canvas.encode("png");
}

// ─── 7 Dragon Balls & Shenron Collective Wishes ─────────────────────────────

export type ShenronWishId = "xp" | "zeni" | "senzu";

export interface DragonBallHolder {
  star: number; // 1..7
  userId: string;
  username: string;
  foundAt: number;
}

export interface DragonBallsState {
  found: Record<string, DragonBallHolder>; // "1".."7"
  wishOpen: boolean;
  wishVotes: Record<string, ShenronWishId>; // userId -> wish
  wishOpenedAt: number | null;
  totalSummons: number;
  lastDropAt: number;
}

export const SHENRON_WISHES: Record<
  ShenronWishId,
  { label: string; emoji: string; description: string }
> = {
  xp: {
    label: "Pluie d'XP ×2 (1 h)",
    emoji: "⚡",
    description: "Active un multiplicateur ×2 XP sur tout le serveur pendant 1 heure !",
  },
  zeni: {
    label: "Pluie de Zénis (+1 000 Ƶ)",
    emoji: "💰",
    description: "Offre +1 000 Zénis à chaque participant de la chasse aux Dragon Balls !",
  },
  senzu: {
    label: "Récolte de Senzu (+1 🌿)",
    emoji: "🌿",
    description: "Offre 1 Haricot Senzu à chaque chasseur ayant contribué ou voté !",
  },
};

export function emptyDragonBallsState(): DragonBallsState {
  return {
    found: {},
    wishOpen: false,
    wishVotes: {},
    wishOpenedAt: null,
    totalSummons: 0,
    lastDropAt: 0,
  };
}

export function missingDragonBallStars(state: DragonBallsState): number[] {
  const out: number[] = [];
  for (let s = 1; s <= 7; s++) {
    if (!state.found[String(s)]) out.push(s);
  }
  return out;
}

// ─── Weekly Community Challenge ─────────────────────────────────────────────

export interface WeeklyChallengeGoals {
  messages: number;
  voiceMinutes: number;
  gamesWon: number;
  raidsCleared: number;
}

export interface WeeklyChallengeState {
  weekKey: string;
  goals: WeeklyChallengeGoals;
  progress: WeeklyChallengeGoals;
  completedAt: number | null;
  claimedBy: string[];
  contributors: string[];
}

export const DEFAULT_WEEKLY_GOALS: WeeklyChallengeGoals = {
  messages: 2_500,
  voiceMinutes: 3_600, // 60 h cumulées
  gamesWon: 35,
  raidsCleared: 4,
};

export function createWeeklyChallenge(nowMs = Date.now()): WeeklyChallengeState {
  return {
    weekKey: isoWeekKey(nowMs),
    goals: { ...DEFAULT_WEEKLY_GOALS },
    progress: { messages: 0, voiceMinutes: 0, gamesWon: 0, raidsCleared: 0 },
    completedAt: null,
    claimedBy: [],
    contributors: [],
  };
}

export function isWeeklyChallengeComplete(state: WeeklyChallengeState): boolean {
  return (
    state.progress.messages >= state.goals.messages &&
    state.progress.voiceMinutes >= state.goals.voiceMinutes &&
    state.progress.gamesWon >= state.goals.gamesWon &&
    state.progress.raidsCleared >= state.goals.raidsCleared
  );
}

export function weeklyChallengePct(state: WeeklyChallengeState): number {
  const parts = [
    Math.min(1, state.progress.messages / Math.max(1, state.goals.messages)),
    Math.min(1, state.progress.voiceMinutes / Math.max(1, state.goals.voiceMinutes)),
    Math.min(1, state.progress.gamesWon / Math.max(1, state.goals.gamesWon)),
    Math.min(1, state.progress.raidsCleared / Math.max(1, state.goals.raidsCleared)),
  ];
  return Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100);
}
