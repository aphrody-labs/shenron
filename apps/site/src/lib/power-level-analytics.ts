// SPDX-License-Identifier: Apache-2.0
import type { PowerLevel } from "@/lib/db-universe";

export type PowerEraId = "dragon-ball" | "saiyans" | "namek" | "cell" | "buu" | "movies-gt";

export const POWER_ERA_ORDER: readonly PowerEraId[] = [
  "dragon-ball",
  "saiyans",
  "namek",
  "cell",
  "buu",
  "movies-gt",
];

function fold(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function isKiriReading(
  p: Pick<PowerLevel, "source_kind" | "battle_power_display">,
): boolean {
  return p.source_kind === "kiri_babidi" || /kiri|kili/i.test(p.battle_power_display);
}

export function isUnfathomableReading(p: Pick<PowerLevel, "battle_power_display">): boolean {
  return /insondable|unfathomable/i.test(p.battle_power_display);
}

/**
 * Classifies a power-level entry into one of 6 narrative eras for filtering and
 * chronological ordering.
 */
export function classifyPowerEra(
  sagaName: string | null | undefined,
  sourceKind?: string | null,
  formOrName?: string | null,
): PowerEraId {
  const s = fold(sagaName);
  const src = fold(sourceKind);
  const extra = fold(formOrName);

  if (
    s.includes("prologue") ||
    s.includes("origine") ||
    s.includes("naissance") ||
    extra.includes("nouveau-ne") ||
    extra.includes("kakarot")
  ) {
    return "dragon-ball";
  }
  if (
    s.includes("film") ||
    s.includes("movie") ||
    s.includes("tv special") ||
    s.includes("dragon ball gt") ||
    s.includes(" gt") ||
    s.endsWith("gt") ||
    s.includes("cooler") ||
    s.includes("broly") ||
    s.includes("arbre du pouvoir") ||
    s.includes("bardock") ||
    src === "anime_special"
  ) {
    return "movies-gt";
  }
  if (s.includes("buu") || s.includes("boo") || s.includes("babidi") || src === "kiri_babidi") {
    return "buu";
  }
  if (s.includes("cell") || s.includes("cyborg") || s.includes("android")) {
    return "cell";
  }
  if (s.includes("namek") || s.includes("freeza") || s.includes("freezer") || s.includes("ginyu")) {
    return "namek";
  }
  if (s.includes("saiyan") || s.includes("raditz") || s.includes("nappa")) {
    return "saiyans";
  }
  if (
    s.includes("dragon ball") ||
    s.includes("tenkaichi") ||
    s.includes("budokai") ||
    s.includes("pilaf") ||
    s.includes("ruban rouge") ||
    s.includes("red ribbon") ||
    s.includes("daimao") ||
    s.includes("classique")
  ) {
    return "dragon-ball";
  }
  return "movies-gt";
}

/**
 * Computes a deterministic manga-chronological sort key (era -> sub-milestone -> battle power).
 */
export function chronologicalSortKey(p: PowerLevel): number {
  const era = classifyPowerEra(p.saga_name, p.source_kind, `${p.character_name} ${p.form ?? ""}`);
  const eraBase = POWER_ERA_ORDER.indexOf(era) * 1000;
  const s = `${fold(p.saga_name)} ${fold(p.form)} ${fold(p.character_name)}`;

  let sub = 500;
  if (era === "dragon-ball") {
    if (
      s.includes("nouveau-ne") ||
      s.includes("kakarot") ||
      s.includes("naissance") ||
      s.includes("prologue")
    )
      sub = 30;
    else if (s.includes("pilaf") || s.includes("debut")) sub = 100;
    else if (s.includes("21e")) sub = 200;
    else if (s.includes("ruban rouge") || s.includes("tao")) sub = 300;
    else if (s.includes("22e")) sub = 400;
    else if (
      s.includes("daimao") ||
      s.includes("karin") ||
      s.includes("popo") ||
      s.includes("kami")
    )
      sub = 550;
    else if (s.includes("23e") || s.includes("ma junior")) sub = 750;
  } else if (era === "saiyans") {
    if (s.includes("fermier") || s.includes("raditz")) sub = 150;
    else if (s.includes("saibaiman") || s.includes("nappa") || s.includes("kaio")) sub = 400;
    else if (s.includes("vegeta") || s.includes("kaioken") || s.includes("ozaru")) sub = 700;
  } else if (era === "namek") {
    if (s.includes("arrivee") || s.includes("dodoria") || s.includes("zarbon") || s.includes("cui"))
      sub = 150;
    else if (
      s.includes("ginyu") ||
      s.includes("recoome") ||
      s.includes("jeice") ||
      s.includes("burter") ||
      s.includes("guldo") ||
      s.includes("nail")
    )
      sub = 400;
    else if (s.includes("1re forme") || s.includes("2e forme") || s.includes("3e forme")) sub = 600;
    else if (s.includes("forme finale") || s.includes("kaioken") || s.includes("100")) sub = 750;
    else if (s.includes("super saiyan") || s.includes("ssj")) sub = 900;
  } else if (era === "cell") {
    if (s.includes("trunks") || s.includes("mecha")) sub = 200;
    else if (s.includes("cyborg") || s.includes("c-17") || s.includes("c-18")) sub = 450;
    else sub = 750;
  } else if (era === "buu") {
    if (isKiriReading(p) || s.includes("yakon") || s.includes("babidi")) sub = 250;
    else if (s.includes("kid buu") || s.includes("pur")) sub = 900;
    else sub = 600;
  } else {
    if (s.includes("bardock")) sub = 100;
    else if (s.includes("film 3") || s.includes("arbre")) sub = 200;
    else if (s.includes("film 4") || s.includes("slug")) sub = 300;
    else if (s.includes("film 5") || s.includes("cooler") || s.includes("coola")) sub = 400;
    else if (s.includes("film 8") || s.includes("broly")) sub = 550;
    else if (s.includes("gt") || s.includes("baby") || s.includes("rild") || s.includes("shenron"))
      sub = 850;
  }

  const bpTie =
    p.battle_power != null && p.battle_power > 0
      ? Math.min(99, Math.log10(p.battle_power) * 10)
      : isUnfathomableReading(p)
        ? 99
        : 0;

  return eraBase + sub + bpTie * 0.01;
}

export interface EscalationPoint<T extends PowerLevel = PowerLevel> {
  row: T;
  era: PowerEraId;
  logValue: number;
  bp: number;
}

/**
 * Picks up to `maxPoints` representative canonical numerical Battle Power milestones
 * (excluding Kiri & unfathomable entries) ordered chronologically across the manga.
 */
export function buildCanonicalEscalationCurve<T extends PowerLevel>(
  powers: readonly T[],
  maxPoints = 14,
): EscalationPoint<T>[] {
  const candidates = powers
    .filter(
      (p) =>
        p.canon &&
        p.battle_power != null &&
        p.battle_power > 0 &&
        !isKiriReading(p) &&
        !isUnfathomableReading(p) &&
        classifyPowerEra(p.saga_name, p.source_kind, `${p.character_name} ${p.form ?? ""}`) !==
          "movies-gt",
    )
    .toSorted((a, b) => {
      const diff = chronologicalSortKey(a) - chronologicalSortKey(b);
      if (Math.abs(diff) > 0.001) return diff;
      return (a.battle_power ?? 0) - (b.battle_power ?? 0);
    });

  if (candidates.length === 0) return [];

  // Keep a readable ascending envelope of canonical milestones across the manga
  // (plus the very first reading) so low side-characters later in an arc don't zig-zag the curve.
  const envelope: T[] = [];
  let runningMax = 0;
  for (const item of candidates) {
    const bp = item.battle_power ?? 0;
    if (envelope.length === 0 || bp >= runningMax * 1.45) {
      envelope.push(item);
      if (bp > runningMax) runningMax = bp;
    }
  }

  let sampled = envelope;
  if (envelope.length > maxPoints) {
    sampled = [];
    for (let i = 0; i < maxPoints; i++) {
      const idx = Math.round((i * (envelope.length - 1)) / (maxPoints - 1));
      const item = envelope[idx];
      if (item && sampled.at(-1)?.id !== item.id) sampled.push(item);
    }
  }

  return sampled.map((row) => ({
    row,
    era: classifyPowerEra(
      row.saga_name,
      row.source_kind,
      `${row.character_name} ${row.form ?? ""}`,
    ),
    bp: row.battle_power ?? 1,
    logValue: Math.log10(Math.max(1, row.battle_power ?? 1)),
  }));
}

export type DuelComparison =
  | {
      kind: "numeric";
      winner: "a" | "b" | "tie";
      ratio: number;
      diff: number;
      logDelta: number;
      pctA: number;
      pctB: number;
      scale: "bp" | "kiri";
    }
  | {
      kind: "unfathomable";
      winner: "a" | "b" | "tie";
    }
  | {
      kind: "mixed-scale";
    };

/**
 * Compares two power-level entries faithfully without inventing cross-scale conversions.
 */
export function comparePowerLevels(a: PowerLevel, b: PowerLevel): DuelComparison {
  const aUnf = isUnfathomableReading(a);
  const bUnf = isUnfathomableReading(b);
  if (aUnf || bUnf) {
    return {
      kind: "unfathomable",
      winner: aUnf && bUnf ? "tie" : aUnf ? "a" : "b",
    };
  }

  const aKiri = isKiriReading(a);
  const bKiri = isKiriReading(b);
  if (aKiri !== bKiri) {
    return { kind: "mixed-scale" };
  }

  const valA = a.battle_power ?? 0;
  const valB = b.battle_power ?? 0;
  if (valA <= 0 || valB <= 0) {
    return { kind: "mixed-scale" };
  }

  const winner = valA === valB ? "tie" : valA > valB ? "a" : "b";
  const high = Math.max(valA, valB);
  const low = Math.min(valA, valB);
  const ratio = high / low;
  const diff = high - low;
  const logA = Math.log10(valA);
  const logB = Math.log10(valB);
  const maxLog = Math.max(logA, logB, 1);

  return {
    kind: "numeric",
    winner,
    ratio,
    diff,
    logDelta: Math.abs(logA - logB),
    pctA: Math.max(8, Math.min(100, (logA / maxLog) * 100)),
    pctB: Math.max(8, Math.min(100, (logB / maxLog) * 100)),
    scale: aKiri ? "kiri" : "bp",
  };
}

/** Canonical attested base power presets for the interactive multiplier simulator. */
export interface CanonicalBasePreset {
  id: "goku-earth" | "vegeta-earth" | "goku-namek-arrival" | "goku-namek-freeza";
  baseBp: number;
}

export const CANONICAL_BASE_PRESETS: readonly CanonicalBasePreset[] = [
  { id: "goku-earth", baseBp: 8000 },
  { id: "vegeta-earth", baseBp: 18000 },
  { id: "goku-namek-arrival", baseBp: 90000 },
  { id: "goku-namek-freeza", baseBp: 3000000 },
];

export interface CanonicalMultiplierOption {
  id:
    | "oozaru"
    | "kaioken2"
    | "kaioken3"
    | "kaioken4"
    | "kaioken10"
    | "kaioken20"
    | "ssj1"
    | "ssj2"
    | "ssj3";
  factor: number;
  tone: "amber" | "red" | "yellow" | "gold";
}

export const CANONICAL_MULTIPLIERS: readonly CanonicalMultiplierOption[] = [
  { id: "oozaru", factor: 10, tone: "amber" },
  { id: "kaioken2", factor: 2, tone: "red" },
  { id: "kaioken3", factor: 3, tone: "red" },
  { id: "kaioken4", factor: 4, tone: "red" },
  { id: "kaioken10", factor: 10, tone: "red" },
  { id: "kaioken20", factor: 20, tone: "red" },
  { id: "ssj1", factor: 50, tone: "yellow" },
  { id: "ssj2", factor: 100, tone: "gold" },
  { id: "ssj3", factor: 400, tone: "gold" },
];

/**
 * Finds the closest numerical Battle Power reading in the dataset to a simulated value.
 */
export function findClosestPowerReading<T extends PowerLevel>(
  powers: readonly T[],
  targetBp: number,
): T | null {
  if (!Number.isFinite(targetBp) || targetBp <= 0) return null;
  const targetLog = Math.log10(targetBp);
  let best: T | null = null;
  let bestDist = Infinity;

  for (const p of powers) {
    if (p.battle_power == null || p.battle_power <= 0) continue;
    if (isKiriReading(p) || isUnfathomableReading(p)) continue;
    const dist = Math.abs(Math.log10(p.battle_power) - targetLog);
    if (dist < bestDist) {
      bestDist = dist;
      best = p;
    }
  }
  return best;
}
