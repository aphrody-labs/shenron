// SPDX-License-Identifier: Apache-2.0
import type { WaveMobId, WaveUpgradeChoice, WaveUpgradeRarity } from "./types";

export interface WaveUpgradeDef {
  id: string;
  name: string;
  desc: string;
  rarity: WaveUpgradeRarity;
  /** Icon frame index inside /dragon-pixel/ui/wave_upgrades_strip8.png (0..7) */
  iconFrame: number;
  accentColor: string;
  maxStacks: number;
}

export const WAVE_UPGRADES_CATALOG: readonly WaveUpgradeDef[] = [
  {
    id: "melee_fury",
    name: "Fureur Martiale",
    desc: "+22 % de dégâts sur tous les coups de corps-à-corps.",
    rarity: "commun",
    iconFrame: 2,
    accentColor: "#f97316",
    maxStacks: 5,
  },
  {
    id: "ki_mastery",
    name: "Flux de Ki Infini",
    desc: "+3,5 Ki/s de régénération passive et +18 % dégâts Spéciales.",
    rarity: "commun",
    iconFrame: 5,
    accentColor: "#38bdf8",
    maxStacks: 5,
  },
  {
    id: "vital_boost",
    name: "Vitalité Saiyan",
    desc: "+55 PV max permanents pour la partie et soin immédiat de +55 PV.",
    rarity: "commun",
    iconFrame: 1,
    accentColor: "#22c55e",
    maxStacks: 5,
  },
  {
    id: "senzu_heal",
    name: "Senzu d'Urgence",
    desc: "Restaure immédiatement 55 % de vos PV max et remplit 100 % du Ki.",
    rarity: "commun",
    iconFrame: 3,
    accentColor: "#4ade80",
    maxStacks: 9,
  },
  {
    id: "swift_wind",
    name: "Vitesse Supersonique",
    desc: "+16 % vitesse de course, de vol et de Super Dash.",
    rarity: "commun",
    iconFrame: 7,
    accentColor: "#22d3ee",
    maxStacks: 4,
  },
  {
    id: "crit_focus",
    name: "Regard Perçant",
    desc: "+12 % chance de coup critique et +25 % dégâts critiques.",
    rarity: "rare",
    iconFrame: 6,
    accentColor: "#facc15",
    maxStacks: 4,
  },
  {
    id: "vampire_strike",
    name: "Drain d'Énergie",
    desc: "Récupère 8 % des dégâts infligés en PV à chaque coup.",
    rarity: "rare",
    iconFrame: 0,
    accentColor: "#f43f5e",
    maxStacks: 3,
  },
  {
    id: "guard_fortress",
    name: "Rempart de Ki",
    desc: "-18 % dégâts subis et jauge de garde renforcée.",
    rarity: "rare",
    iconFrame: 4,
    accentColor: "#60a5fa",
    maxStacks: 3,
  },
  {
    id: "regen_aura",
    name: "Régénération Cellulaire",
    desc: "Soigne automatiquement +4 PV par seconde pendant tout le combat.",
    rarity: "rare",
    iconFrame: 0,
    accentColor: "#10b981",
    maxStacks: 3,
  },
  {
    id: "giant_slayer",
    name: "Tueur de Boss",
    desc: "+35 % dégâts contre les Boss de vague et les Tanks blindés.",
    rarity: "rare",
    iconFrame: 2,
    accentColor: "#fb7185",
    maxStacks: 3,
  },
  {
    id: "zeni_magnet",
    name: "Fortune du Guerrier",
    desc: "+35 % de Zeni et d'XP gagnés à la fin de chaque vague.",
    rarity: "rare",
    iconFrame: 5,
    accentColor: "#fde047",
    maxStacks: 3,
  },
  {
    id: "double_volley",
    name: "Double Salve",
    desc: "Ajoute un projectile supplémentaire à toutes vos Spéciales Ki.",
    rarity: "epique",
    iconFrame: 7,
    accentColor: "#a855f7",
    maxStacks: 2,
  },
  {
    id: "vanish_master",
    name: "Maître Z-Vanish",
    desc: "Réduit le coût du Z-Vanish de 50 % et inflige une onde à l'arrivée.",
    rarity: "epique",
    iconFrame: 6,
    accentColor: "#c084fc",
    maxStacks: 2,
  },
  {
    id: "lightning_field",
    name: "Champ Foudroyant",
    desc: "Déclenche un éclair automatique autour de vous toutes les 2,5 s.",
    rarity: "epique",
    iconFrame: 4,
    accentColor: "#facc15",
    maxStacks: 3,
  },
  {
    id: "ult_overdrive",
    name: "Surcharge Ultime",
    desc: "+45 % dégâts Ultimes et coût en Ki réduit de 25 %.",
    rarity: "divin",
    iconFrame: 7,
    accentColor: "#f43f5e",
    maxStacks: 2,
  },
  {
    id: "divine_awakening",
    name: "Éveil Transcendant",
    desc: "+25 % tous dégâts, +20 % vitesse et +40 PV max d'un seul coup !",
    rarity: "divin",
    iconFrame: 5,
    accentColor: "#fbbf24",
    maxStacks: 2,
  },
] as const;

export const WAVE_UPGRADE_BY_ID = new Map(WAVE_UPGRADES_CATALOG.map((u) => [u.id, u]));

export interface WaveUpgradeModifiers {
  meleeDmgMul: number;
  kiDmgMul: number;
  ultDmgMul: number;
  ultCostMul: number;
  kiRegenBonus: number;
  maxHpBonus: number;
  speedMul: number;
  critChanceBonus: number;
  lifestealPct: number;
  damageTakenMul: number;
  passiveHpRegen: number;
  bossDmgMul: number;
  zeniMul: number;
  extraProjectiles: number;
  vanishCost: number;
  lightningPulseLevel: number;
}

export function computeWaveUpgradeModifiers(
  stacks: Record<string, number>,
): WaveUpgradeModifiers {
  const s = (id: string) => Math.max(0, Math.floor(stacks[id] ?? 0));
  const divine = s("divine_awakening");
  return {
    meleeDmgMul: 1 + s("melee_fury") * 0.22 + divine * 0.25,
    kiDmgMul: 1 + s("ki_mastery") * 0.18 + divine * 0.25,
    ultDmgMul: 1 + s("ult_overdrive") * 0.45 + divine * 0.25,
    ultCostMul: Math.max(0.45, 1 - s("ult_overdrive") * 0.25),
    kiRegenBonus: s("ki_mastery") * 3.5,
    maxHpBonus: s("vital_boost") * 55 + divine * 40,
    speedMul: 1 + s("swift_wind") * 0.16 + divine * 0.2,
    critChanceBonus: s("crit_focus") * 0.12,
    lifestealPct: s("vampire_strike") * 0.08,
    damageTakenMul: Math.max(0.45, 1 - s("guard_fortress") * 0.18),
    passiveHpRegen: s("regen_aura") * 4,
    bossDmgMul: 1 + s("giant_slayer") * 0.35,
    zeniMul: 1 + s("zeni_magnet") * 0.35,
    extraProjectiles: s("double_volley"),
    vanishCost: s("vanish_master") >= 2 ? 2 : s("vanish_master") === 1 ? 4 : 8,
    lightningPulseLevel: s("lightning_field"),
  };
}

export function rollWaveUpgradeChoices(
  wave: number,
  currentStacks: Record<string, number>,
  count = 3,
): WaveUpgradeChoice[] {
  const eligible = WAVE_UPGRADES_CATALOG.filter(
    (u) => (currentStacks[u.id] ?? 0) < u.maxStacks,
  );
  if (eligible.length === 0) return [];

  const weightOf = (rarity: WaveUpgradeRarity): number => {
    if (rarity === "divin") return wave >= 5 ? 0.8 + wave * 0.12 : 0.18;
    if (rarity === "epique") return wave >= 3 ? 1.4 + wave * 0.1 : 0.55;
    if (rarity === "rare") return 2.4;
    return 3.2;
  };

  const pool = [...eligible];
  const picked: WaveUpgradeChoice[] = [];
  while (picked.length < count && pool.length > 0) {
    const totalW = pool.reduce((sum, item) => sum + weightOf(item.rarity), 0);
    let r = Math.random() * totalW;
    let idx = 0;
    for (let i = 0; i < pool.length; i++) {
      r -= weightOf(pool[i]!.rarity);
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    const chosen = pool.splice(idx, 1)[0]!;
    picked.push({
      id: chosen.id,
      name: chosen.name,
      desc: chosen.desc,
      rarity: chosen.rarity,
      iconFrame: chosen.iconFrame,
      accentColor: chosen.accentColor,
      currentStacks: currentStacks[chosen.id] ?? 0,
      maxStacks: chosen.maxStacks,
    });
  }
  return picked;
}

export interface WaveMobSpawnSpec {
  mobId: WaveMobId;
  name: string;
  roleLabel: string;
  isBoss: boolean;
  hp: number;
  force: number;
  speedPx: number;
  scale: number;
  aiLevel: number;
  jumpsOften?: boolean;
  rangedAttack?: boolean;
  superArmor?: boolean;
  toxicTouch?: boolean;
}

export function buildWaveRoster(wave: number, playerBaseHp: number, playerBaseForce: number): WaveMobSpawnSpec[] {
  const safeWave = Math.max(1, Math.floor(wave));
  const hpScale = 1 + (safeWave - 1) * 0.16;
  const dmgScale = 1 + (safeWave - 1) * 0.11;
  const baseHp = Math.max(52, Math.round(playerBaseHp * 0.42 * hpScale));
  const baseForce = Number((Math.max(1.6, playerBaseForce * 0.55) * dmgScale).toFixed(2));

  const isBossWave = safeWave % 5 === 0;
  const count = isBossWave ? Math.min(4, 1 + Math.floor(safeWave / 5)) : Math.min(10, 3 + safeWave);
  const out: WaveMobSpawnSpec[] = [];

  if (isBossWave) {
    const isZakius = safeWave % 10 === 0;
    out.push({
      mobId: isZakius ? "zakius" : "kashiw",
      name: isZakius ? "Zakius — Titan de l'Ombre" : "Kashiw — Seigneur des Corbeaux",
      roleLabel: `Boss Vague ${safeWave}`,
      isBoss: true,
      hp: Math.round(baseHp * (isZakius ? 5.2 : 4.2)),
      force: Number((baseForce * 1.65).toFixed(2)),
      speedPx: isZakius ? 275 : 310,
      scale: 2.85,
      aiLevel: Math.min(9, 5 + Math.floor(safeWave / 5)),
      rangedAttack: true,
      superArmor: true,
    });
  }

  const mobPool: WaveMobId[] =
    safeWave === 1
      ? ["zombie", "minion"]
      : safeWave === 2
        ? ["zombie", "zjumper", "minion"]
        : safeWave <= 4
          ? ["zombie", "zjumper", "zombietoxic", "ztank", "minion"]
          : ["zjumper", "ztank", "zombietoxic", "zberserk", "zvoltz", "reaper", "minion"];

  const addCount = isBossWave ? Math.max(2, count - 1) : count;
  for (let i = 0; i < addCount; i++) {
    const mobId = mobPool[(i + safeWave) % mobPool.length]!;
    if (mobId === "ztank") {
      out.push({
        mobId,
        name: "Colosse Blindé",
        roleLabel: "Tank",
        isBoss: false,
        hp: Math.round(baseHp * 2.1),
        force: Number((baseForce * 1.35).toFixed(2)),
        speedPx: 145,
        scale: 2.7,
        aiLevel: 4,
        superArmor: true,
      });
    } else if (mobId === "zjumper") {
      out.push({
        mobId,
        name: "Traqueur Bondissant",
        roleLabel: "Aérien",
        isBoss: false,
        hp: Math.round(baseHp * 0.9),
        force: Number((baseForce * 1.05).toFixed(2)),
        speedPx: 270,
        scale: 2.25,
        aiLevel: 5,
        jumpsOften: true,
      });
    } else if (mobId === "zombietoxic") {
      out.push({
        mobId,
        name: "Spectre Toxique",
        roleLabel: "Poison",
        isBoss: false,
        hp: Math.round(baseHp * 1.15),
        force: Number((baseForce * 1.1).toFixed(2)),
        speedPx: 190,
        scale: 2.35,
        aiLevel: 5,
        toxicTouch: true,
        rangedAttack: true,
      });
    } else if (mobId === "zberserk") {
      out.push({
        mobId,
        name: "Berserker Furieux",
        roleLabel: "Assaut",
        isBoss: false,
        hp: Math.round(baseHp * 1.25),
        force: Number((baseForce * 1.4).toFixed(2)),
        speedPx: 300,
        scale: 2.4,
        aiLevel: 6,
      });
    } else if (mobId === "zvoltz") {
      out.push({
        mobId,
        name: "Volt-Runner",
        roleLabel: "Éclair",
        isBoss: false,
        hp: Math.round(baseHp * 1.05),
        force: Number((baseForce * 1.25).toFixed(2)),
        speedPx: 335,
        scale: 2.35,
        aiLevel: 6,
        rangedAttack: true,
      });
    } else if (mobId === "reaper") {
      out.push({
        mobId,
        name: "Faucheur Spectral",
        roleLabel: "Élite",
        isBoss: false,
        hp: Math.round(baseHp * 1.75),
        force: Number((baseForce * 1.5).toFixed(2)),
        speedPx: 265,
        scale: 2.25,
        aiLevel: 7,
        jumpsOften: true,
      });
    } else if (mobId === "minion") {
      out.push({
        mobId,
        name: "Soldat Galactique",
        roleLabel: "Sbire",
        isBoss: false,
        hp: Math.round(baseHp * 0.95),
        force: baseForce,
        speedPx: 225,
        scale: 2.25,
        aiLevel: 4,
        rangedAttack: i % 2 === 1,
      });
    } else {
      out.push({
        mobId: "zombie",
        name: "Errant Obscur",
        roleLabel: "Vague",
        isBoss: false,
        hp: baseHp,
        force: baseForce,
        speedPx: 185,
        scale: 2.3,
        aiLevel: 3,
      });
    }
  }
  return out;
}
