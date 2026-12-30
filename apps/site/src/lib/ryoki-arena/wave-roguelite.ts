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
  {
    id: "berserk_aura",
    name: "Rage du Guerrier",
    desc: "+28 % dégâts mêlée et Ki tant que vos PV sont sous 50 %.",
    rarity: "epique",
    iconFrame: 3,
    accentColor: "#ef4444",
    maxStacks: 2,
  },
  {
    id: "cosmic_shield",
    name: "Égide Cosmique",
    desc: "+70 PV max permanents, -15 % dégâts subis et +10 % vitesse !",
    rarity: "divin",
    iconFrame: 1,
    accentColor: "#38bdf8",
    maxStacks: 2,
  },
] as const;

export const WAVE_UPGRADE_BY_ID = new Map(WAVE_UPGRADES_CATALOG.map((u) => [u.id, u]));

export interface WaveSynergyDef {
  id: string;
  name: string;
  desc: string;
  requires: readonly [string, string];
  accentColor: string;
}

export const WAVE_SYNERGIES_CATALOG: readonly WaveSynergyDef[] = [
  {
    id: "syn_bloodlust",
    name: "Soif de Combat",
    desc: "Synergie : +15 % dégâts mêlée et +4 % vol de vie bonus.",
    requires: ["melee_fury", "vampire_strike"],
    accentColor: "#f43f5e",
  },
  {
    id: "syn_ki_storm",
    name: "Orage de Ki",
    desc: "Synergie : +20 % dégâts Spéciales et +2,5 Ki/s bonus.",
    requires: ["ki_mastery", "double_volley"],
    accentColor: "#38bdf8",
  },
  {
    id: "syn_living_thunder",
    name: "Foudre Vivante",
    desc: "Synergie : éclairs plus rapides (1,7 s) et +12 % vitesse.",
    requires: ["lightning_field", "swift_wind"],
    accentColor: "#facc15",
  },
  {
    id: "syn_immortal_fortress",
    name: "Forteresse Immortelle",
    desc: "Synergie : -10 % dégâts subis et +3 PV/s de régénération.",
    requires: ["guard_fortress", "regen_aura"],
    accentColor: "#10b981",
  },
] as const;

export function computeActiveWaveSynergies(stacks: Record<string, number>): WaveSynergyDef[] {
  return WAVE_SYNERGIES_CATALOG.filter(
    (syn) => (stacks[syn.requires[0]] ?? 0) > 0 && (stacks[syn.requires[1]] ?? 0) > 0,
  );
}

export function resolveWaveMedal(wave: number): { frame: number; label: string } | null {
  if (wave >= 20) return { frame: 16, label: "Divin" };
  if (wave >= 15) return { frame: 13, label: "Platine" };
  if (wave >= 10) return { frame: 9, label: "Or" };
  if (wave >= 5) return { frame: 5, label: "Argent" };
  if (wave >= 3) return { frame: 1, label: "Bronze" };
  return null;
}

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
  lightningIntervalSec: number;
  lowHpBerserkMul: number;
}

export function computeWaveUpgradeModifiers(
  stacks: Record<string, number>,
): WaveUpgradeModifiers {
  const s = (id: string) => Math.max(0, Math.floor(stacks[id] ?? 0));
  const divine = s("divine_awakening");
  const cosmic = s("cosmic_shield");
  const activeSyns = new Set(computeActiveWaveSynergies(stacks).map((syn) => syn.id));
  const hasBloodlust = activeSyns.has("syn_bloodlust");
  const hasKiStorm = activeSyns.has("syn_ki_storm");
  const hasLivingThunder = activeSyns.has("syn_living_thunder");
  const hasFortress = activeSyns.has("syn_immortal_fortress");

  return {
    meleeDmgMul: 1 + s("melee_fury") * 0.22 + divine * 0.25 + (hasBloodlust ? 0.15 : 0),
    kiDmgMul: 1 + s("ki_mastery") * 0.18 + divine * 0.25 + (hasKiStorm ? 0.2 : 0),
    ultDmgMul: 1 + s("ult_overdrive") * 0.45 + divine * 0.25,
    ultCostMul: Math.max(0.45, 1 - s("ult_overdrive") * 0.25),
    kiRegenBonus: s("ki_mastery") * 3.5 + (hasKiStorm ? 2.5 : 0),
    maxHpBonus: s("vital_boost") * 55 + divine * 40 + cosmic * 70,
    speedMul: 1 + s("swift_wind") * 0.16 + divine * 0.2 + cosmic * 0.1 + (hasLivingThunder ? 0.12 : 0),
    critChanceBonus: s("crit_focus") * 0.12,
    lifestealPct: s("vampire_strike") * 0.08 + (hasBloodlust ? 0.04 : 0),
    damageTakenMul: Math.max(0.35, 1 - s("guard_fortress") * 0.18 - cosmic * 0.15 - (hasFortress ? 0.1 : 0)),
    passiveHpRegen: s("regen_aura") * 4 + (hasFortress ? 3 : 0),
    bossDmgMul: 1 + s("giant_slayer") * 0.35,
    zeniMul: 1 + s("zeni_magnet") * 0.35,
    extraProjectiles: s("double_volley"),
    vanishCost: s("vanish_master") >= 2 ? 2 : s("vanish_master") === 1 ? 4 : 8,
    lightningPulseLevel: s("lightning_field"),
    lightningIntervalSec: hasLivingThunder ? 1.7 : 2.5,
    lowHpBerserkMul: 1 + s("berserk_aura") * 0.28,
  };
}

export function rollWaveUpgradeChoices(
  wave: number,
  currentStacks: Record<string, number>,
  count = 3,
  playerHpRatio = 0.75,
): WaveUpgradeChoice[] {
  const eligible = WAVE_UPGRADES_CATALOG.filter((u) => {
    if ((currentStacks[u.id] ?? 0) >= u.maxStacks) return false;
    // Smart roll: skip emergency heal when player is already near full HP
    if (u.id === "senzu_heal" && playerHpRatio >= 0.92) return false;
    return true;
  });
  if (eligible.length === 0) return [];

  const weightOf = (rarity: WaveUpgradeRarity): number => {
    if (rarity === "divin") return wave >= 5 ? 0.8 + wave * 0.12 : 0.18;
    if (rarity === "epique") return wave >= 3 ? 1.4 + wave * 0.1 : 0.55;
    if (rarity === "rare") return 2.4;
    return 3.2;
  };

  const pool = [...eligible];
  const picked: WaveUpgradeChoice[] = [];

  const pushChosen = (idx: number) => {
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
  };

  // Guarantee at least 1 Epic or Divine upgrade after clearing a Boss wave (5, 10, 15...)
  if (wave > 0 && wave % 5 === 0) {
    const highIndices = pool
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => item.rarity === "epique" || item.rarity === "divin");
    if (highIndices.length > 0) {
      const pick = highIndices[Math.floor(Math.random() * highIndices.length)]!;
      pushChosen(pick.idx);
    }
  }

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
    pushChosen(idx);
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

  // Thematic special waves (Wave 3 Aerial Assault, Wave 7 Volt Storm, Wave 9 Heavy Guard)
  const mobPool: WaveMobId[] =
    safeWave === 1
      ? ["zombie", "minion"]
      : safeWave === 2
        ? ["zombie", "zjumper", "minion"]
        : safeWave === 3
          ? ["zjumper", "minion"]
          : safeWave === 7
            ? ["zvoltz", "reaper"]
            : safeWave === 9
              ? ["ztank", "zberserk"]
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
