// SPDX-License-Identifier: Apache-2.0
/**
 * Dragon Ball Chroniques RPG Engine:
 *   - 6 iconic Dragon Ball zones unlocked by RPG + Discord level
 *   - Branching narrative events with 3 tactical choices each (loot, XP, stat buffs, ambushes)
 *   - Turn-based combat with Race Ultimates, Guard/Ki, Senzu healing & Boss encounters
 *   - Persistent RPG profile (RPG level, relics, energy regen, victories, Chronicle log)
 *   - 2x Skia Canvas renderers (Hub banner, Event card, Battle arena) — emoji-free inside Canvas
 */
import { createCanvas } from "@napi-rs/canvas";
import { drawScanlines, font, rgba, roundRectPath, textWithShadow } from "~/lib/canvas-kit";
import type { RaceId } from "@aphrody/shenron-config/races";

export const RPG_MAX_ENERGY = 8;
export const RPG_ENERGY_REGEN_MS = 30 * 60_000; // +1 energy every 30 min

export interface RpgZoneDef {
  id: string;
  name: string;
  minLevel: number;
  accent: string;
  accentDark: string;
  rewardMult: number;
  enemies: readonly RpgEnemyDef[];
}

export interface RpgEnemyDef {
  id: string;
  name: string;
  title: string;
  hp: number;
  atk: number;
  def: number;
  zeni: number;
  rpgXp: number;
  isBoss?: boolean;
  senzuDropChance?: number;
}

export interface RpgChoiceDef {
  id: "a" | "b" | "c";
  label: string;
  style: "bold" | "tactical" | "safe";
  /** Base probability of the clean/favorable outcome (boosted by player stats). */
  successChance: number;
  successText: string;
  successZeni: number;
  successRpgXp: number;
  /** If true, a failed roll triggers an immediate combat ambush. */
  failTriggersCombat?: boolean;
  failText: string;
  failZeni?: number;
  failRpgXp?: number;
  /** Forces a high-reward heroic battle immediately. */
  heroicBattle?: boolean;
  relicDropId?: string;
}

export interface RpgEventDef {
  id: string;
  zoneId: string;
  title: string;
  narrative: string;
  choices: readonly [RpgChoiceDef, RpgChoiceDef, RpgChoiceDef];
}

export interface RpgRelicDef {
  id: string;
  name: string;
  atkBonus: number;
  defBonus: number;
  hpBonus: number;
  description: string;
}

export const RPG_RELICS: readonly RpgRelicDef[] = [
  {
    id: "nyoibo",
    name: "Baton Magique",
    atkBonus: 18,
    defBonus: 5,
    hpBonus: 40,
    description: "+18 ATQ, +5 DEF, +40 PV",
  },
  {
    id: "kinto",
    name: "Nuage Magique",
    atkBonus: 10,
    defBonus: 16,
    hpBonus: 80,
    description: "+10 ATQ, +16 DEF, +80 PV",
  },
  {
    id: "scouter",
    name: "Detecteur Capsule",
    atkBonus: 26,
    defBonus: 10,
    hpBonus: 60,
    description: "+26 ATQ, +10 DEF, +60 PV",
  },
  {
    id: "saiyan_armor",
    name: "Armure Saiyan",
    atkBonus: 22,
    defBonus: 28,
    hpBonus: 140,
    description: "+22 ATQ, +28 DEF, +140 PV",
  },
  {
    id: "potara",
    name: "Boucles Potaras",
    atkBonus: 45,
    defBonus: 32,
    hpBonus: 200,
    description: "+45 ATQ, +32 DEF, +200 PV",
  },
  {
    id: "whis_staff",
    name: "Sceptre de Whis",
    atkBonus: 65,
    defBonus: 45,
    hpBonus: 280,
    description: "+65 ATQ, +45 DEF, +280 PV",
  },
] as const;

export const RPG_ZONES: readonly RpgZoneDef[] = [
  {
    id: "paozu",
    name: "Mont Paozu",
    minLevel: 1,
    accent: "#22c55e",
    accentDark: "#052e16",
    rewardMult: 1.0,
    enemies: [
      {
        id: "pilaf_bot",
        name: "Robo-Pilaf",
        title: "Machine de la Bande a Pilaf",
        hp: 320,
        atk: 44,
        def: 8,
        zeni: 180,
        rpgXp: 55,
      },
      {
        id: "pterodactyl",
        name: "Pterodactyle Geant",
        title: "Predateur du Mont Paozu",
        hp: 380,
        atk: 52,
        def: 10,
        zeni: 210,
        rpgXp: 65,
      },
      {
        id: "yamcha_bandit",
        name: "Yamcha du Desert",
        title: "Boss · Technique du Loup",
        hp: 460,
        atk: 62,
        def: 14,
        zeni: 320,
        rpgXp: 95,
        isBoss: true,
        senzuDropChance: 0.25,
      },
    ],
  },
  {
    id: "red_ribbon",
    name: "Base du Ruban Rouge",
    minLevel: 3,
    accent: "#ef4444",
    accentDark: "#450a0a",
    rewardMult: 1.25,
    enemies: [
      {
        id: "metallic",
        name: "Sergent Metallic",
        title: "Cyborg de la Tour du Muscle",
        hp: 540,
        atk: 74,
        def: 20,
        zeni: 280,
        rpgXp: 90,
      },
      {
        id: "general_blue",
        name: "General Blue",
        title: "Pouvoirs Telekinetiques",
        hp: 620,
        atk: 84,
        def: 22,
        zeni: 330,
        rpgXp: 110,
      },
      {
        id: "tao_pai_pai",
        name: "Tao Pai Pai",
        title: "Boss · Dodompa Mortel",
        hp: 760,
        atk: 98,
        def: 26,
        zeni: 480,
        rpgXp: 155,
        isBoss: true,
        senzuDropChance: 0.3,
      },
    ],
  },
  {
    id: "karin_palace",
    name: "Sanctuaire & Daimaô",
    minLevel: 5,
    accent: "#38bdf8",
    accentDark: "#0c4a6e",
    rewardMult: 1.5,
    enemies: [
      {
        id: "tambourine",
        name: "Tambourine",
        title: "Chasseur de Guerriers",
        hp: 820,
        atk: 110,
        def: 30,
        zeni: 390,
        rpgXp: 140,
      },
      {
        id: "drum",
        name: "Drum",
        title: "Demon Vitesse Eclair",
        hp: 920,
        atk: 122,
        def: 32,
        zeni: 430,
        rpgXp: 160,
      },
      {
        id: "piccolo_daimao",
        name: "Piccolo Daimao",
        title: "Boss · Roi des Demons",
        hp: 1150,
        atk: 142,
        def: 38,
        zeni: 650,
        rpgXp: 230,
        isBoss: true,
        senzuDropChance: 0.35,
      },
    ],
  },
  {
    id: "namek",
    name: "Planete Namek",
    minLevel: 8,
    accent: "#a855f7",
    accentDark: "#2e1065",
    rewardMult: 1.85,
    enemies: [
      {
        id: "dodoria",
        name: "Dodoria",
        title: "Bras Droit de Freezer",
        hp: 1250,
        atk: 156,
        def: 44,
        zeni: 520,
        rpgXp: 210,
      },
      {
        id: "ginyu",
        name: "Capitaine Ginyu",
        title: "Chef du Commando Ginyu",
        hp: 1480,
        atk: 175,
        def: 50,
        zeni: 640,
        rpgXp: 260,
      },
      {
        id: "freezer_namek",
        name: "Freezer Forme Finale",
        title: "Boss · Empereur de l'Univers",
        hp: 1850,
        atk: 205,
        def: 58,
        zeni: 950,
        rpgXp: 360,
        isBoss: true,
        senzuDropChance: 0.45,
      },
    ],
  },
  {
    id: "cell_games",
    name: "Arene des Cell Games",
    minLevel: 12,
    accent: "#10b981",
    accentDark: "#022c22",
    rewardMult: 2.25,
    enemies: [
      {
        id: "c17",
        name: "C-17",
        title: "Energie Infinie",
        hp: 1950,
        atk: 225,
        def: 66,
        zeni: 760,
        rpgXp: 320,
      },
      {
        id: "cell_jr",
        name: "Cell Jr.",
        title: "Clone de Terreur",
        hp: 2200,
        atk: 245,
        def: 72,
        zeni: 850,
        rpgXp: 370,
      },
      {
        id: "cell_perfect",
        name: "Cell Parfait",
        title: "Boss · Etre Ultime",
        hp: 2700,
        atk: 275,
        def: 82,
        zeni: 1300,
        rpgXp: 500,
        isBoss: true,
        senzuDropChance: 0.5,
      },
    ],
  },
  {
    id: "universe7",
    name: "Domaine Divin · Univers 7",
    minLevel: 16,
    accent: "#fbbf24",
    accentDark: "#422006",
    rewardMult: 2.8,
    enemies: [
      {
        id: "goku_black",
        name: "Goku Black Rose",
        title: "Faux Dieu Immortel",
        hp: 2950,
        atk: 305,
        def: 90,
        zeni: 1050,
        rpgXp: 470,
      },
      {
        id: "broly_rage",
        name: "Broly Furie",
        title: "Puissance Sans Limite",
        hp: 3400,
        atk: 335,
        def: 98,
        zeni: 1250,
        rpgXp: 560,
      },
      {
        id: "beerus_rpg",
        name: "Beerus",
        title: "Boss Divin · Dieu de la Destruction",
        hp: 4100,
        atk: 380,
        def: 112,
        zeni: 1900,
        rpgXp: 780,
        isBoss: true,
        senzuDropChance: 0.65,
      },
    ],
  },
] as const;

export const RPG_EVENTS: readonly RpgEventDef[] = [
  // Mont Paozu
  {
    id: "paozu_capsule",
    zoneId: "paozu",
    title: "Une Capsule Hoipoi abandonnee",
    narrative:
      "Au pied d'une cascade du Mont Paozu, tu reperes une capsule Capsule Corp scintillante gardee par un robot de Pilaf.",
    choices: [
      {
        id: "a",
        label: "L'ouvrir de force sous son nez",
        style: "bold",
        successChance: 0.6,
        successText: "Tu arraches la capsule et decouvres une bourse de Zenis et un artefact !",
        successZeni: 260,
        successRpgXp: 75,
        failTriggersCombat: true,
        failText: "Le robot declenche l'alarme et te charge immediatement !",
        relicDropId: "nyoibo",
      },
      {
        id: "b",
        label: "Attirer le robot avec une pierre",
        style: "tactical",
        successChance: 0.78,
        successText: "Ruse parfaite ! Tu recuperes la capsule sans une egratignure.",
        successZeni: 210,
        successRpgXp: 65,
        failTriggersCombat: true,
        failText: "Le robot te repere dans les fourres -- prepare-toi au combat !",
      },
      {
        id: "c",
        label: "T'entrainer calmement pres de la cascade",
        style: "safe",
        successChance: 1.0,
        successText: "Ta concentration sous la cascade renforce ton Ki et ton experience.",
        successZeni: 110,
        successRpgXp: 85,
        failText: "",
      },
    ],
  },
  {
    id: "paozu_roshi",
    zoneId: "paozu",
    title: "Le Defi de Tortue Geniale",
    narrative:
      "Kame Sennin t'observe depuis son rocher : 'Prouve-moi que tu merites de monter sur le Nuage Magique !'",
    choices: [
      {
        id: "a",
        label: "Relever son epreuve de force",
        style: "bold",
        successChance: 0.65,
        successText: "Impressionne par ta fougue, le Maitre te recompense genereusement !",
        successZeni: 240,
        successRpgXp: 90,
        failTriggersCombat: false,
        failText: "Tu trebuches sur le dernier rocher, mais le Maitre salue ton courage.",
        failZeni: 90,
        failRpgXp: 55,
        relicDropId: "kinto",
      },
      {
        id: "b",
        label: "Demander un duel d'entrainement",
        style: "tactical",
        successChance: 0.5,
        successText: "Un adversaire du Mont Paozu accepte ton defi !",
        successZeni: 0,
        successRpgXp: 0,
        heroicBattle: true,
        failText: "",
      },
      {
        id: "c",
        label: "Livrer le lait a travers la montagne",
        style: "safe",
        successChance: 1.0,
        successText: "Entrainement classique de l'ecole de la Tortue : endurance et Zenis gagnes !",
        successZeni: 150,
        successRpgXp: 75,
        failText: "",
      },
    ],
  },
  // Ruban Rouge
  {
    id: "rr_convoy",
    zoneId: "red_ribbon",
    title: "Convoi Blinde du Ruban Rouge",
    narrative:
      "Un convoi transporte des detecteurs prototypes et une caisse de Zenis pres de la Tour du Muscle.",
    choices: [
      {
        id: "a",
        label: "Lancer un assaut frontal heroique",
        style: "bold",
        successChance: 0.5,
        successText: "Les gardes s'enfuient, mais un officier du Ruban Rouge bloque la route !",
        successZeni: 0,
        successRpgXp: 0,
        heroicBattle: true,
        failText: "",
        relicDropId: "scouter",
      },
      {
        id: "b",
        label: "Pirater la porte arriere du camion",
        style: "tactical",
        successChance: 0.72,
        successText: "Tu subtilises les prototypes Capsule et la caisse de Zenis !",
        successZeni: 340,
        successRpgXp: 115,
        failTriggersCombat: true,
        failText: "Une sirene retentit : un cyborg surgit du camion !",
        relicDropId: "scouter",
      },
      {
        id: "c",
        label: "Espionner les plans depuis la crete",
        style: "safe",
        successChance: 1.0,
        successText: "Tes observations tactiques te rapportent un beau gain d'experience.",
        successZeni: 170,
        successRpgXp: 120,
        failText: "",
      },
    ],
  },
  // Tour de Karin
  {
    id: "karin_water",
    zoneId: "karin_palace",
    title: "L'Eau Sacree de Maitre Karin",
    narrative:
      "Au sommet de la Tour, Maitre Karin tient la jarre d'Eau Sacree. Ses yeux malicieux te defient.",
    choices: [
      {
        id: "a",
        label: "Tenter de saisir la jarre d'un bond",
        style: "bold",
        successChance: 0.62,
        successText: "Tu effleures la jarre et bois une goutte : ton Ki explose !",
        successZeni: 420,
        successRpgXp: 195,
        failTriggersCombat: false,
        failText: "Karin esquive avec un sourire, mais l'effort aiguise tes reflexes.",
        failZeni: 160,
        failRpgXp: 110,
      },
      {
        id: "b",
        label: "Affronter les sbires de Daimao en bas",
        style: "tactical",
        successChance: 0.5,
        successText: "Tu plonges defendre les villageois contre les demons !",
        successZeni: 0,
        successRpgXp: 0,
        heroicBattle: true,
        failText: "",
      },
      {
        id: "c",
        label: "Mediter dans le Sanctuaire Celeste",
        style: "safe",
        successChance: 1.0,
        successText: "Mr. Popo t'enseigne a vider ton esprit : +XP et Zenis de discipline.",
        successZeni: 240,
        successRpgXp: 160,
        failText: "",
      },
    ],
  },
  // Planete Namek
  {
    id: "namek_village",
    zoneId: "namek",
    title: "Village Namek en Danger",
    narrative:
      "Des soldats de Freezer encerclent la maison du Doyen pour voler une Dragon Ball de Namek !",
    choices: [
      {
        id: "a",
        label: "Intervenir immediatement en combat !",
        style: "bold",
        successChance: 0.5,
        successText: "Tu t'interposes devant le Doyen -- un lieutenant de Freezer avance !",
        successZeni: 0,
        successRpgXp: 0,
        heroicBattle: true,
        failText: "",
        relicDropId: "saiyan_armor",
      },
      {
        id: "b",
        label: "Masquer ton Ki et exfiltrer la Dragon Ball",
        style: "tactical",
        successChance: 0.72,
        successText: "Sauvetage eclair ! Le Doyen libere une partie de ton potentiel cache.",
        successZeni: 620,
        successRpgXp: 290,
        failTriggersCombat: true,
        failText: "Un detecteur capte ton Ki -- combat inevitable !",
        relicDropId: "saiyan_armor",
      },
      {
        id: "c",
        label: "Aider les villageois a se mettre a l'abri",
        style: "safe",
        successChance: 1.0,
        successText: "Les Nameks te remercient avec des offrandes et une benediction de Ki.",
        successZeni: 360,
        successRpgXp: 230,
        failText: "",
      },
    ],
  },
  // Cell Games
  {
    id: "cell_chamber",
    zoneId: "cell_games",
    title: "L'Entree de la Salle du Temps",
    narrative:
      "Avant de monter sur le ring des Cell Games, tu peux pousser ton corps a sa limite ou defier l'elite.",
    choices: [
      {
        id: "a",
        label: "Monter directement sur le ring !",
        style: "bold",
        successChance: 0.5,
        successText: "Les projecteurs s'allument : un combattant surpuissant t'attend !",
        successZeni: 0,
        successRpgXp: 0,
        heroicBattle: true,
        failText: "",
        relicDropId: "potara",
      },
      {
        id: "b",
        label: "Pousser le Super Saiyan au-dela du seuil",
        style: "tactical",
        successChance: 0.68,
        successText:
          "Percee d'energie ! Ton aura illumine le sanctuaire et attire de belles primes.",
        successZeni: 880,
        successRpgXp: 420,
        failTriggersCombat: true,
        failText: "Un Cell Jr. surgi de nulle part profite de ta fatigue pour t'attaquer !",
        relicDropId: "potara",
      },
      {
        id: "c",
        label: "Analyser les failles de Cell avec Bulma",
        style: "safe",
        successChance: 1.0,
        successText: "Bulma te remet une prime Capsule Corp et des donnees precieuses.",
        successZeni: 520,
        successRpgXp: 340,
        failText: "",
      },
    ],
  },
  // Univers 7
  {
    id: "u7_whis",
    zoneId: "universe7",
    title: "L'Invitation de Whis",
    narrative:
      "Sur la planete de Beerus, Whis fait tournoyer son sceptre : 'Montrez-moi la lueur de l'Ultra Instinct.'",
    choices: [
      {
        id: "a",
        label: "Defier un champion de l'Univers 7",
        style: "bold",
        successChance: 0.5,
        successText: "Le ciel s'embrase : un adversaire divin descend dans l'arene !",
        successZeni: 0,
        successRpgXp: 0,
        heroicBattle: true,
        failText: "",
        relicDropId: "whis_staff",
      },
      {
        id: "b",
        label: "Tenter de toucher la main de Whis",
        style: "tactical",
        successChance: 0.64,
        successText: "Incroyable ! Tu froles la manche de Whis -- recompense divine !",
        successZeni: 1350,
        successRpgXp: 640,
        failTriggersCombat: true,
        failText: "Beerus se reveille agace par le vacarme -- defends-toi !",
        relicDropId: "whis_staff",
      },
      {
        id: "c",
        label: "Offrir un festin terrestre a Beerus",
        style: "safe",
        successChance: 1.0,
        successText: "Beerus savoure le ramen : il t'epargne et t'accorde sa faveur royale.",
        successZeni: 760,
        successRpgXp: 510,
        failText: "",
      },
    ],
  },
] as const;

export interface RpgPlayerProfile {
  userId: string;
  username: string;
  rpgLevel: number;
  rpgXp: number;
  wins: number;
  eventsCompleted: number;
  relics: string[];
  energy: number;
  lastEnergyAt: number;
  totalZeniEarned: number;
  updatedAt: number;
}

export interface RpgChronicleEntry {
  at: number;
  text: string;
}

export interface RpgGlobalState {
  profiles: Record<string, RpgPlayerProfile>;
  chronicles: RpgChronicleEntry[];
  totalQuests: number;
  /** channelId -> { webhookId, webhookToken, messageId } */
  webhooks: Record<string, { webhookId: string; webhookToken: string; messageId: string }>;
}

export function emptyRpgGlobalState(): RpgGlobalState {
  return { profiles: {}, chronicles: [], totalQuests: 0, webhooks: {} };
}

export function rpgXpForNextLevel(level: number): number {
  return Math.round(120 * Math.pow(Math.max(1, level), 1.45));
}

export function computeRefreshedEnergy(
  profile: RpgPlayerProfile,
  now = Date.now(),
): { energy: number; lastEnergyAt: number; nextInMs: number } {
  if (profile.energy >= RPG_MAX_ENERGY) {
    return { energy: RPG_MAX_ENERGY, lastEnergyAt: now, nextInMs: 0 };
  }
  const elapsed = Math.max(0, now - profile.lastEnergyAt);
  const gained = Math.floor(elapsed / RPG_ENERGY_REGEN_MS);
  if (gained <= 0) {
    return {
      energy: profile.energy,
      lastEnergyAt: profile.lastEnergyAt,
      nextInMs: Math.max(0, RPG_ENERGY_REGEN_MS - elapsed),
    };
  }
  const nextEnergy = Math.min(RPG_MAX_ENERGY, profile.energy + gained);
  const nextAt =
    nextEnergy >= RPG_MAX_ENERGY ? now : profile.lastEnergyAt + gained * RPG_ENERGY_REGEN_MS;
  const rem = nextEnergy >= RPG_MAX_ENERGY ? 0 : Math.max(0, RPG_ENERGY_REGEN_MS - (now - nextAt));
  return { energy: nextEnergy, lastEnergyAt: nextAt, nextInMs: rem };
}

export function grantRpgXp(profile: RpgPlayerProfile, deltaXp: number): { leveledUp: boolean } {
  profile.rpgXp += Math.max(0, Math.round(deltaXp));
  let leveledUp = false;
  while (profile.rpgXp >= rpgXpForNextLevel(profile.rpgLevel) && profile.rpgLevel < 50) {
    profile.rpgXp -= rpgXpForNextLevel(profile.rpgLevel);
    profile.rpgLevel++;
    leveledUp = true;
  }
  return { leveledUp };
}

export function getUnlockedZones(rpgLevel: number, discordLevel: number): RpgZoneDef[] {
  const effective = Math.max(rpgLevel, Math.floor(discordLevel * 0.85) + 1);
  return RPG_ZONES.filter((z) => effective >= z.minLevel);
}

export function pickZoneForPlayer(
  rpgLevel: number,
  discordLevel: number,
  zoneId?: string,
): RpgZoneDef {
  const unlocked = getUnlockedZones(rpgLevel, discordLevel);
  if (zoneId) {
    const found = unlocked.find((z) => z.id === zoneId);
    if (found) return found;
  }
  return unlocked[unlocked.length - 1] ?? RPG_ZONES[0]!;
}

export function pickEventForZone(zoneId: string): RpgEventDef {
  const pool = RPG_EVENTS.filter((e) => e.zoneId === zoneId);
  const list = pool.length > 0 ? pool : RPG_EVENTS;
  return list[Math.floor(Math.random() * list.length)]!;
}

export function pickEnemyForZone(zone: RpgZoneDef, heroic = false): RpgEnemyDef {
  if (heroic) {
    const boss = zone.enemies.find((e) => e.isBoss);
    if (boss) return boss;
  }
  return zone.enemies[Math.floor(Math.random() * zone.enemies.length)]!;
}

export interface RpgCombatStats {
  maxHp: number;
  atk: number;
  def: number;
  critChance: number;
  ultimateName: string;
}

export function computeRpgCombatStats(
  profile: RpgPlayerProfile,
  discordLevel: number,
  race: RaceId | null,
): RpgCombatStats {
  const lvl = Math.max(1, profile.rpgLevel);
  const dLvl = Math.max(0, discordLevel);
  let maxHp = 360 + lvl * 85 + dLvl * 45;
  let atk = 68 + lvl * 17 + dLvl * 10;
  let def = 12 + lvl * 4 + dLvl * 2;
  let critChance = 0.14 + Math.min(0.2, lvl * 0.008);
  let ultimateName = "Kamehameha";

  for (const rid of profile.relics) {
    const relic = RPG_RELICS.find((r) => r.id === rid);
    if (relic) {
      maxHp += relic.hpBonus;
      atk += relic.atkBonus;
      def += relic.defBonus;
    }
  }

  if (race === "saiyan") {
    atk = Math.round(atk * 1.12);
    ultimateName = "Final Kamehameha";
  } else if (race === "namek") {
    maxHp = Math.round(maxHp * 1.14);
    ultimateName = "Makankosappo";
  } else if (race === "cyborg") {
    def = Math.round(def * 1.2);
    ultimateName = "Vague Photonique";
  } else if (race === "mutant") {
    critChance += 0.08;
    ultimateName = "Supernova Doree";
  } else if (race === "majin") {
    maxHp = Math.round(maxHp * 1.08);
    atk = Math.round(atk * 1.06);
    ultimateName = "Pluie d'Extinction";
  } else if (race === "humain") {
    atk = Math.round(atk * 1.05);
    def = Math.round(def * 1.08);
    ultimateName = "Shin Kikoho";
  }

  return { maxHp, atk, def, critChance: Math.min(0.55, critChance), ultimateName };
}

export interface ActiveRpgSession {
  id: string;
  userId: string;
  username: string;
  channelId: string;
  discordLevel: number;
  race: RaceId | null;
  zone: RpgZoneDef;
  phase: "event" | "battle" | "done";
  event?: RpgEventDef;
  enemy?: RpgEnemyDef;
  stats: RpgCombatStats;
  playerHp: number;
  playerMaxHp: number;
  playerKi: number;
  enemyHp: number;
  enemyMaxHp: number;
  turn: number;
  senzuUsed: boolean;
  heroicBonus: boolean;
  relicDropId?: string;
  lastLog: string;
}

// ─── 2x Skia Canvas Renderers (strictly emoji-free inside Canvas) ──────────

export function renderRpgHubCard(state: RpgGlobalState): Promise<Buffer> {
  const W = 900;
  const H = 300;
  const SCALE = 2;
  const canvas = createCanvas(W * SCALE, H * SCALE);
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#090d1a");
  bg.addColorStop(0.5, "#1f1235");
  bg.addColorStop(1, "#2c1406");
  ctx.fillStyle = bg;
  roundRectPath(ctx, 0, 0, W, H, 20);
  ctx.fill();
  drawScanlines(ctx, 0, 0, W, H, "rgba(255,255,255,0.04)");

  ctx.strokeStyle = "rgba(251, 191, 36, 0.65)";
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, 2, 2, W - 4, H - 4, 18);
  ctx.stroke();

  // Top badge
  ctx.fillStyle = "rgba(251, 191, 36, 0.18)";
  roundRectPath(ctx, 28, 22, 310, 28, 8);
  ctx.fill();
  ctx.fillStyle = "#fde68a";
  ctx.font = font("800 12px");
  ctx.fillText("DRAGON BALL FR · RPG INTERACTIF", 42, 41);

  ctx.textAlign = "right";
  ctx.fillStyle = "#cbd5e1";
  ctx.font = font("700 13px");
  ctx.fillText(`${state.totalQuests.toLocaleString("fr-FR")} quetes accomplies`, W - 28, 41);
  ctx.textAlign = "left";

  textWithShadow(ctx, "CHRONIQUES DE SHENRON", 28, 102, {
    font: font("900 40px"),
    color: "#ffffff",
    shadow: "rgba(249, 115, 22, 0.85)",
    blur: 16,
  });

  ctx.fillStyle = "#cbd5e1";
  ctx.font = font("600 15px");
  ctx.fillText(
    "Evenements a choix multiples, combats de Boss, Reliques, XP & Zenis sur un meme Webhook",
    28,
    130,
    W - 56,
  );

  // Chronicle feed box
  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
  roundRectPath(ctx, 28, 154, W - 56, 118, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(251, 191, 36, 0.3)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, 28, 154, W - 56, 118, 12);
  ctx.stroke();

  ctx.fillStyle = "#facc15";
  ctx.font = font("800 12px");
  ctx.fillText("DERNIERS EXPLOITS EN DIRECT", 44, 176);

  const feed = state.chronicles.slice(-4).toReversed();
  if (feed.length === 0) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = font("600 14px");
    ctx.fillText(
      "Clique sur 'Partir en Quete' ci-dessous pour ecrire la premiere page !",
      44,
      214,
      W - 90,
    );
  } else {
    feed.forEach((item, idx) => {
      ctx.fillStyle = idx === 0 ? "#ffffff" : "#cbd5e1";
      ctx.font = font(idx === 0 ? "700 13px" : "600 13px");
      ctx.fillText(`> ${item.text}`, 44, 200 + idx * 20, W - 92);
    });
  }

  return canvas.encode("png");
}

export function renderRpgBattleCard(session: ActiveRpgSession): Promise<Buffer> {
  const W = 860;
  const H = 310;
  const SCALE = 2;
  const canvas = createCanvas(W * SCALE, H * SCALE);
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);

  const z = session.zone;
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#090d1a");
  bg.addColorStop(0.55, z.accentDark);
  bg.addColorStop(1, "#090d1a");
  ctx.fillStyle = bg;
  roundRectPath(ctx, 0, 0, W, H, 20);
  ctx.fill();
  drawScanlines(ctx, 0, 0, W, H, "rgba(255,255,255,0.04)");

  ctx.strokeStyle = rgba(z.accent, 0.65);
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, 2, 2, W - 4, H - 4, 18);
  ctx.stroke();

  ctx.fillStyle = rgba(z.accent, 0.22);
  roundRectPath(ctx, 24, 20, 310, 28, 8);
  ctx.fill();
  ctx.fillStyle = z.accent;
  ctx.font = font("800 12px");
  ctx.fillText(`RPG · ${z.name.toUpperCase()}`, 36, 39, 286);

  ctx.textAlign = "right";
  ctx.fillStyle = "#e2e8f0";
  ctx.font = font("700 13px");
  ctx.fillText(
    `TOUR ${session.turn}${session.heroicBonus ? " · DEFI HEROIQUE x1.5" : ""}`,
    W - 26,
    39,
  );
  ctx.textAlign = "left";

  // Left: Hero
  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
  roundRectPath(ctx, 24, 66, 385, 162, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, 24, 66, 385, 162, 14);
  ctx.stroke();

  textWithShadow(ctx, session.username.slice(0, 18).toUpperCase(), 40, 100, {
    font: font("900 22px"),
    color: "#ffffff",
    shadow: "rgba(56, 189, 248, 0.7)",
    blur: 10,
  });
  ctx.fillStyle = "#38bdf8";
  ctx.font = font("700 13px");
  ctx.fillText(`Ultime : ${session.stats.ultimateName}`, 40, 122, 350);

  const pRatio = Math.max(0, Math.min(1, session.playerHp / Math.max(1, session.playerMaxHp)));
  ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
  roundRectPath(ctx, 40, 138, 353, 24, 8);
  ctx.fill();
  if (pRatio > 0) {
    ctx.fillStyle = pRatio < 0.25 ? "#ef4444" : "#22c55e";
    roundRectPath(ctx, 40, 138, Math.max(10, 353 * pRatio), 24, 8);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = font("800 13px");
  ctx.fillText(`PV : ${session.playerHp} / ${session.playerMaxHp}`, 52, 155);

  const kiRatio = Math.max(0, Math.min(1, session.playerKi / 100));
  ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
  roundRectPath(ctx, 40, 174, 353, 18, 6);
  ctx.fill();
  if (kiRatio > 0) {
    ctx.fillStyle = "#facc15";
    roundRectPath(ctx, 40, 174, Math.max(8, 353 * kiRatio), 18, 6);
    ctx.fill();
  }
  ctx.fillStyle = "#0f172a";
  ctx.font = font("800 11px");
  ctx.fillText(`KI : ${session.playerKi} / 100`, 52, 187);

  ctx.fillStyle = "#94a3b8";
  ctx.font = font("600 12px");
  ctx.fillText(
    `ATQ ${session.stats.atk} · DEF ${session.stats.def} · CRIT ${Math.round(session.stats.critChance * 100)}%`,
    40,
    214,
  );

  // Right: Enemy
  const enemy = session.enemy!;
  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
  roundRectPath(ctx, 451, 66, 385, 162, 14);
  ctx.fill();
  ctx.strokeStyle = rgba(z.accent, 0.55);
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, 451, 66, 385, 162, 14);
  ctx.stroke();

  textWithShadow(ctx, enemy.name.toUpperCase().slice(0, 20), 467, 100, {
    font: font("900 22px"),
    color: "#ffffff",
    shadow: rgba(z.accent, 0.85),
    blur: 10,
  });
  ctx.fillStyle = z.accent;
  ctx.font = font("700 13px");
  ctx.fillText(enemy.title, 467, 122, 350);

  const eRatio = Math.max(0, Math.min(1, session.enemyHp / Math.max(1, session.enemyMaxHp)));
  ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
  roundRectPath(ctx, 467, 140, 353, 28, 8);
  ctx.fill();
  if (eRatio > 0) {
    ctx.fillStyle = z.accent;
    roundRectPath(ctx, 467, 140, Math.max(10, 353 * eRatio), 28, 8);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = font("800 13px");
  ctx.fillText(`PV ENNEMI : ${session.enemyHp} / ${session.enemyMaxHp}`, 479, 159);

  ctx.fillStyle = "#fde68a";
  ctx.font = font("700 13px");
  ctx.fillText(
    `Prime : +${Math.round(enemy.zeni * (session.heroicBonus ? 1.5 : 1))} Z · +${enemy.rpgXp} XP RPG`,
    467,
    206,
  );

  // VS
  ctx.fillStyle = "#fbbf24";
  ctx.font = font("900 22px");
  ctx.textAlign = "center";
  ctx.fillText("VS", W / 2, 152);
  ctx.textAlign = "left";

  // Bottom combat log
  ctx.fillStyle = "rgba(2, 6, 23, 0.88)";
  roundRectPath(ctx, 24, 246, W - 48, 44, 10);
  ctx.fill();
  ctx.fillStyle = session.phase === "done" ? "#4ade80" : "#e2e8f0";
  ctx.font = font("700 13px");
  ctx.fillText(session.lastLog.slice(0, 100), 40, 273, W - 80);

  return canvas.encode("png");
}
