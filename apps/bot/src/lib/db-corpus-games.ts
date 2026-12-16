// SPDX-License-Identifier: Apache-2.0
/**
 * Pure verified Dragon Ball corpus data & logic for Shenron's 4 exclusive DB games:
 * - DragonBalldle (/dbdle)
 * - Guess Technique from Databook (/guess-technique)
 * - Canon True/False (/canon-quiz)
 * - Mystery Episode Frame Canvas (/guess-episode)
 */
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { drawScanlines, font, rgba, roundRectPath } from "~/lib/canvas-kit";

// ─── 1. DragonBalldle (Daily Mystery Character) ─────────────────────────────

export interface DbdleCharacter {
  id: string;
  name: string;
  aliases?: string[];
  race: string;
  firstSaga: string;
  sagaOrder: number; // 1=DB, 2=Saiyan, 3=Namek, 4=Cyborgs/Cell, 5=Boo, 6=DBS, 7=Daima/Films
  alignment: "Héros" | "Rival" | "Antagoniste" | "Neutre";
  planet: string;
  transforms: "Oui" | "Non";
  canon: "Canon Absolu" | "Canon Supervisé" | "Non-canon";
}

export const DBDLE_ROSTER: readonly DbdleCharacter[] = [
  {
    id: "goku",
    name: "Son Goku",
    aliases: ["goku", "kakarot", "kakarotto"],
    race: "Saiyan",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Vegeta",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "vegeta",
    name: "Vegeta",
    race: "Saiyan",
    firstSaga: "Saiyan",
    sagaOrder: 2,
    alignment: "Rival",
    planet: "Vegeta",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "gohan",
    name: "Son Gohan",
    aliases: ["gohan"],
    race: "Hybride Saiyan",
    firstSaga: "Saiyan",
    sagaOrder: 2,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "piccolo",
    name: "Piccolo",
    race: "Namek",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "krilin",
    name: "Krilin",
    aliases: ["kuririn", "krillin"],
    race: "Humain",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "bulma",
    name: "Bulma",
    race: "Humain",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "tortue_geniale",
    name: "Tortue Géniale",
    aliases: ["muten roshi", "roshi", "kame sennin"],
    race: "Humain",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "yamcha",
    name: "Yamcha",
    race: "Humain",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "tenshinhan",
    name: "Tenshinhan",
    aliases: ["tien"],
    race: "Humain",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "chaozu",
    name: "Chaozu",
    aliases: ["chiaotzu"],
    race: "Humain",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "chichi",
    name: "Chichi",
    race: "Humain",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "piccolo_daimao",
    name: "Piccolo Daimaô",
    aliases: ["roi demon piccolo"],
    race: "Namek",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Antagoniste",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "raditz",
    name: "Raditz",
    race: "Saiyan",
    firstSaga: "Saiyan",
    sagaOrder: 2,
    alignment: "Antagoniste",
    planet: "Vegeta",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "nappa",
    name: "Nappa",
    race: "Saiyan",
    firstSaga: "Saiyan",
    sagaOrder: 2,
    alignment: "Antagoniste",
    planet: "Vegeta",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "freezer",
    name: "Freezer",
    aliases: ["frieza"],
    race: "Démon du Froid",
    firstSaga: "Namek",
    sagaOrder: 3,
    alignment: "Antagoniste",
    planet: "Inconnue",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "ginyu",
    name: "Capitaine Ginyu",
    aliases: ["ginyu"],
    race: "Extraterrestre",
    firstSaga: "Namek",
    sagaOrder: 3,
    alignment: "Antagoniste",
    planet: "Inconnue",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "dende",
    name: "Dendé",
    aliases: ["dende"],
    race: "Namek",
    firstSaga: "Namek",
    sagaOrder: 3,
    alignment: "Héros",
    planet: "Namek",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "nail",
    name: "Nail",
    race: "Namek",
    firstSaga: "Namek",
    sagaOrder: 3,
    alignment: "Héros",
    planet: "Namek",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "bardock",
    name: "Bardock",
    aliases: ["baddack"],
    race: "Saiyan",
    firstSaga: "Namek",
    sagaOrder: 3,
    alignment: "Neutre",
    planet: "Vegeta",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "trunks_futur",
    name: "Trunks du Futur",
    aliases: ["trunks"],
    race: "Hybride Saiyan",
    firstSaga: "Cyborgs / Cell",
    sagaOrder: 4,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "c17",
    name: "C-17",
    aliases: ["android 17", "lapis"],
    race: "Cyborg",
    firstSaga: "Cyborgs / Cell",
    sagaOrder: 4,
    alignment: "Rival",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "c18",
    name: "C-18",
    aliases: ["android 18", "lazuli"],
    race: "Cyborg",
    firstSaga: "Cyborgs / Cell",
    sagaOrder: 4,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "c16",
    name: "C-16",
    aliases: ["android 16"],
    race: "Cyborg",
    firstSaga: "Cyborgs / Cell",
    sagaOrder: 4,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "cell",
    name: "Cell",
    race: "Bio-Cyborg",
    firstSaga: "Cyborgs / Cell",
    sagaOrder: 4,
    alignment: "Antagoniste",
    planet: "Terre",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "mr_satan",
    name: "Mr. Satan",
    aliases: ["hercule", "satan"],
    race: "Humain",
    firstSaga: "Cyborgs / Cell",
    sagaOrder: 4,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "goten",
    name: "Son Goten",
    aliases: ["goten"],
    race: "Hybride Saiyan",
    firstSaga: "Boo",
    sagaOrder: 5,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "videl",
    name: "Videl",
    race: "Humain",
    firstSaga: "Boo",
    sagaOrder: 5,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "majin_buu",
    name: "Majin Boo",
    aliases: ["buu", "boo", "kid buu"],
    race: "Majin",
    firstSaga: "Boo",
    sagaOrder: 5,
    alignment: "Antagoniste",
    planet: "Inconnue",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "dabura",
    name: "Dabra",
    aliases: ["dabura"],
    race: "Démon",
    firstSaga: "Boo",
    sagaOrder: 5,
    alignment: "Antagoniste",
    planet: "Royaume des Démons",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "vegito",
    name: "Vegetto",
    aliases: ["vegito", "begetto"],
    race: "Fusion Saiyan",
    firstSaga: "Boo",
    sagaOrder: 5,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "gotenks",
    name: "Gotenks",
    race: "Fusion Hybride",
    firstSaga: "Boo",
    sagaOrder: 5,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "kaio_shin",
    name: "Shin (Kaio Shin)",
    aliases: ["shin", "kaioshin"],
    race: "Divinité",
    firstSaga: "Boo",
    sagaOrder: 5,
    alignment: "Héros",
    planet: "Planète Kaio Shin",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "beerus",
    name: "Beerus",
    race: "Divinité",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Neutre",
    planet: "Planète de Beerus",
    transforms: "Non",
    canon: "Canon Supervisé",
  },
  {
    id: "whis",
    name: "Whis",
    race: "Ange",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Neutre",
    planet: "Planète de Beerus",
    transforms: "Non",
    canon: "Canon Supervisé",
  },
  {
    id: "hit",
    name: "Hit",
    race: "Extraterrestre",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Rival",
    planet: "Univers 6",
    transforms: "Non",
    canon: "Canon Supervisé",
  },
  {
    id: "goku_black",
    name: "Goku Black",
    aliases: ["black", "zamasu"],
    race: "Divinité",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Antagoniste",
    planet: "Univers 10",
    transforms: "Oui",
    canon: "Canon Supervisé",
  },
  {
    id: "jiren",
    name: "Jiren",
    race: "Extraterrestre",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Rival",
    planet: "Univers 11",
    transforms: "Oui",
    canon: "Canon Supervisé",
  },
  {
    id: "broly_dbs",
    name: "Broly (DBS)",
    aliases: ["broly"],
    race: "Saiyan",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Rival",
    planet: "Vampa",
    transforms: "Oui",
    canon: "Canon Supervisé",
  },
  {
    id: "gogeta",
    name: "Gogeta",
    race: "Fusion Saiyan",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Oui",
    canon: "Canon Supervisé",
  },
  {
    id: "moro",
    name: "Moro",
    race: "Démon",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Antagoniste",
    planet: "Inconnue",
    transforms: "Oui",
    canon: "Canon Supervisé",
  },
  {
    id: "granolah",
    name: "Granola",
    aliases: ["granolah"],
    race: "Céréalien",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Rival",
    planet: "Cereal",
    transforms: "Non",
    canon: "Canon Supervisé",
  },
  {
    id: "gamma_2",
    name: "Gamma 2",
    aliases: ["gamma"],
    race: "Cyborg",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Supervisé",
  },
  {
    id: "glorio",
    name: "Glorio",
    race: "Démon",
    firstSaga: "Dragon Ball Daima",
    sagaOrder: 7,
    alignment: "Héros",
    planet: "Royaume des Démons",
    transforms: "Non",
    canon: "Canon Supervisé",
  },
  {
    id: "cooler",
    name: "Cooler",
    aliases: ["coola"],
    race: "Démon du Froid",
    firstSaga: "Films DBZ",
    sagaOrder: 7,
    alignment: "Antagoniste",
    planet: "Inconnue",
    transforms: "Oui",
    canon: "Non-canon",
  },
  {
    id: "janemba",
    name: "Janemba",
    race: "Démon",
    firstSaga: "Films DBZ",
    sagaOrder: 7,
    alignment: "Antagoniste",
    planet: "Au-delà",
    transforms: "Oui",
    canon: "Non-canon",
  },
  {
    id: "tao_pai_pai",
    name: "Tao Pai Pai",
    aliases: ["taopaipai"],
    race: "Humain",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Antagoniste",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "pilaf",
    name: "Empereur Pilaf",
    aliases: ["pilaf"],
    race: "Monstre",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Antagoniste",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "lunch",
    name: "Lunch",
    aliases: ["launch"],
    race: "Humain",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "yajirobe",
    name: "Yajirobé",
    aliases: ["yajirobe"],
    race: "Humain",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "kami",
    name: "Tout-Puissant (Kami)",
    aliases: ["kami", "dieu"],
    race: "Namek",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Namek",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "mr_popo",
    name: "Mr. Popo",
    aliases: ["popo"],
    race: "Génie",
    firstSaga: "Dragon Ball",
    sagaOrder: 1,
    alignment: "Héros",
    planet: "Au-delà",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "kaio_nord",
    name: "Kaio du Nord",
    aliases: ["kaio", "king kai"],
    race: "Divinité",
    firstSaga: "Saiyan",
    sagaOrder: 2,
    alignment: "Héros",
    planet: "Planète de Kaio",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "zarbon",
    name: "Zarbon",
    race: "Extraterrestre",
    firstSaga: "Namek",
    sagaOrder: 3,
    alignment: "Antagoniste",
    planet: "Inconnue",
    transforms: "Oui",
    canon: "Canon Absolu",
  },
  {
    id: "dodoria",
    name: "Dodoria",
    race: "Extraterrestre",
    firstSaga: "Namek",
    sagaOrder: 3,
    alignment: "Antagoniste",
    planet: "Inconnue",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "recoome",
    name: "Recoom",
    aliases: ["recoome"],
    race: "Extraterrestre",
    firstSaga: "Namek",
    sagaOrder: 3,
    alignment: "Antagoniste",
    planet: "Inconnue",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "roi_cold",
    name: "Roi Cold",
    aliases: ["king cold", "cold"],
    race: "Démon du Froid",
    firstSaga: "Cyborgs / Cell",
    sagaOrder: 4,
    alignment: "Antagoniste",
    planet: "Inconnue",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "dr_gero",
    name: "Dr. Gero (C-20)",
    aliases: ["gero", "c20"],
    race: "Cyborg",
    firstSaga: "Cyborgs / Cell",
    sagaOrder: 4,
    alignment: "Antagoniste",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "babidi",
    name: "Babidi",
    race: "Sorcier",
    firstSaga: "Boo",
    sagaOrder: 5,
    alignment: "Antagoniste",
    planet: "Inconnue",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "oob",
    name: "Oob",
    aliases: ["uub"],
    race: "Humain",
    firstSaga: "Boo",
    sagaOrder: 5,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "pan",
    name: "Pan",
    race: "Hybride Saiyan",
    firstSaga: "Boo",
    sagaOrder: 5,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Absolu",
  },
  {
    id: "cabba",
    name: "Cabba",
    aliases: ["cabe"],
    race: "Saiyan",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Héros",
    planet: "Sadala",
    transforms: "Oui",
    canon: "Canon Supervisé",
  },
  {
    id: "caulifla",
    name: "Caulifla",
    race: "Saiyan",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Rival",
    planet: "Sadala",
    transforms: "Oui",
    canon: "Canon Supervisé",
  },
  {
    id: "kale",
    name: "Kale",
    race: "Saiyan",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Rival",
    planet: "Sadala",
    transforms: "Oui",
    canon: "Canon Supervisé",
  },
  {
    id: "toppo",
    name: "Toppo",
    race: "Extraterrestre",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Rival",
    planet: "Univers 11",
    transforms: "Oui",
    canon: "Canon Supervisé",
  },
  {
    id: "zeno",
    name: "Zeno (Roi de Tout)",
    aliases: ["zeno"],
    race: "Divinité",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Neutre",
    planet: "Palais de Zeno",
    transforms: "Non",
    canon: "Canon Supervisé",
  },
  {
    id: "gamma_1",
    name: "Gamma 1",
    race: "Cyborg",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Héros",
    planet: "Terre",
    transforms: "Non",
    canon: "Canon Supervisé",
  },
  {
    id: "gomah",
    name: "Roi Gomah",
    aliases: ["gomah"],
    race: "Démon",
    firstSaga: "Dragon Ball Daima",
    sagaOrder: 7,
    alignment: "Antagoniste",
    planet: "Royaume des Démons",
    transforms: "Oui",
    canon: "Canon Supervisé",
  },
  {
    id: "jaco",
    name: "Jaco",
    race: "Extraterrestre",
    firstSaga: "Dragon Ball Super",
    sagaOrder: 6,
    alignment: "Héros",
    planet: "Inconnue",
    transforms: "Non",
    canon: "Canon Absolu",
  },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export function dailyCharacterForDate(dateKey: string): DbdleCharacter {
  const idx = hashString(`dbdle:${dateKey}`) % DBDLE_ROSTER.length;
  return DBDLE_ROSTER[idx]!;
}

export function findDbdleCharacter(query: string): DbdleCharacter | undefined {
  const q = query
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return DBDLE_ROSTER.find((c) => {
    const names = [c.id, c.name, ...(c.aliases ?? [])].map((n) =>
      n
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, ""),
    );
    return names.includes(q) || names.some((n) => n.startsWith(q));
  });
}

export interface DbdleFeedbackRow {
  guess: DbdleCharacter;
  won: boolean;
  cells: {
    race: "🟩" | "🟨" | "🟥";
    saga: "🟩" | "⬆️" | "⬇️";
    alignment: "🟩" | "🟥";
    planet: "🟩" | "🟥";
    transforms: "🟩" | "🟥";
    canon: "🟩" | "🟨" | "🟥";
  };
}

export function evaluateDbdleGuess(
  guess: DbdleCharacter,
  target: DbdleCharacter,
): DbdleFeedbackRow {
  const raceMatch =
    guess.race === target.race
      ? "🟩"
      : guess.race.includes("Saiyan") && target.race.includes("Saiyan")
        ? "🟨"
        : guess.race.includes("Cyborg") && target.race.includes("Cyborg")
          ? "🟨"
          : "🟥";
  const sagaMatch =
    guess.firstSaga === target.firstSaga ? "🟩" : guess.sagaOrder < target.sagaOrder ? "⬆️" : "⬇️";
  const canonMatch =
    guess.canon === target.canon
      ? "🟩"
      : guess.canon.startsWith("Canon") && target.canon.startsWith("Canon")
        ? "🟨"
        : "🟥";
  return {
    guess,
    won: guess.id === target.id,
    cells: {
      race: raceMatch,
      saga: sagaMatch,
      alignment: guess.alignment === target.alignment ? "🟩" : "🟥",
      planet: guess.planet === target.planet ? "🟩" : "🟥",
      transforms: guess.transforms === target.transforms ? "🟩" : "🟥",
      canon: canonMatch,
    },
  };
}

// ─── 2. Devine la Technique (Citations de Databooks / Manga) ────────────────

export interface TechniqueQuizEntry {
  id: string;
  name: string;
  user: string;
  source: string;
  clue: string;
}

export const TECHNIQUE_QUIZ_BANK: readonly TechniqueQuizEntry[] = [
  {
    id: "kamehameha",
    name: "Kaméhaméha",
    user: "Tortue Géniale / Son Goku",
    source: "Daizenshuu 7 · Dictionnaire des Techniques",
    clue: "Technique inventée par Muten Roshi après 50 ans d'entraînement : elle concentre le Ki latent du corps entre les paumes jointes pour le libérer en une vague destructrice.",
  },
  {
    id: "makankosappo",
    name: "Makankosappo",
    user: "Piccolo",
    source: "Manga Tome 17 · Ch. 201 / Daizenshuu 7",
    clue: "Rayon perforant concentré au bout de deux doigts posés sur le front, entouré d'un second faisceau spiralé conçu à l'origine pour vaincre Goku.",
  },
  {
    id: "kikoho",
    name: "Kikoho",
    user: "Tenshinhan",
    source: "Manga Tome 11 · Ch. 132 / Daizenshuu 7",
    clue: "Technique secrète de l'école de la Grue projetée à travers un losange formé avec les mains ; sa puissance colossale consomme directement l'énergie vitale de son utilisateur.",
  },
  {
    id: "genki_dama",
    name: "Genki Dama",
    user: "Kaio du Nord / Son Goku",
    source: "Manga Tome 18 · Ch. 212 / Daizenshuu 7",
    clue: "Sphère d'énergie rassemblant une fraction du Genki de la faune, de la flore et des êtres vivants ; seul un cœur pur peut la repousser.",
  },
  {
    id: "kaioken",
    name: "Kaioken",
    user: "Kaio du Nord / Son Goku",
    source: "Manga Tome 19 · Ch. 227 / Daizenshuu 7",
    clue: "Technique de contrôle instantané du Ki qui multiplie force, vitesse et réflexes au prix d'une pression physique extrême sur le corps.",
  },
  {
    id: "garric_ho",
    name: "Canon Garric (Galick Ho)",
    user: "Vegeta",
    source: "Manga Tome 20 · Ch. 231 / Daizenshuu 7",
    clue: "Vague d'énergie violette chargée sur le côté du corps et tirée à deux mains, capable de rivaliser avec un Kaméhaméha Kaioken ×3.",
  },
  {
    id: "kienzan",
    name: "Kienzan",
    user: "Krilin",
    source: "Manga Tome 19 · Ch. 222 / Daizenshuu 7",
    clue: "Disque plat de Ki extrêmement tranchant tournant à grande vitesse, capable de sectionner des adversaires bien plus puissants que son lanceur.",
  },
  {
    id: "taiyoken",
    name: "Taiyoken (Morsure du Soleil)",
    user: "Tenshinhan / Krilin / Goku",
    source: "Manga Tome 11 · Ch. 124 / Daizenshuu 7",
    clue: "Mains portées au visage pour convertir le Ki en un flash lumineux aveuglant temporairement tout adversaire qui le regarde.",
  },
  {
    id: "mafuba",
    name: "Mafuba",
    user: "Mutaito / Tortue Géniale",
    source: "Manga Tome 12 · Ch. 135 / Daizenshuu 7",
    clue: "Tourbillon de confinement spirituel qui aspire un ennemi pour le sceller dans un récipient muni d'un talisman, au péril de la vie du lanceur.",
  },
  {
    id: "final_flash",
    name: "Final Flash",
    user: "Vegeta",
    source: "Manga Tome 32 · Ch. 384 / Daizenshuu 7",
    clue: "Après avoir écarté les bras pour accumuler un Ki doré immense puis ramené ses paumes devant lui, le guerrier libère un faisceau concentré qui arrache le bras de Cell Parfait.",
  },
  {
    id: "big_bang_attack",
    name: "Big Bang Attack",
    user: "Vegeta",
    source: "Manga Tome 29 · Ch. 344 / Daizenshuu 7",
    clue: "Sphère de Ki condensée tirée d'une seule paume tendue en avant, utilisée pour pulvériser C-19.",
  },
  {
    id: "shunkan_ido",
    name: "Déplacement Instantané (Shunkan Ido)",
    user: "Yardrats / Son Goku",
    source: "Manga Tome 28 · Ch. 336 / Daizenshuu 7",
    clue: "Technique apprise sur Yardrat permettant de se téléporter instantanément vers n'importe quel Ki identifiable en posant deux doigts sur le front.",
  },
  {
    id: "masenko",
    name: "Masenko",
    user: "Piccolo / Son Gohan",
    source: "Manga Tome 19 · Ch. 223 / Daizenshuu 7",
    clue: "Décharge d'énergie jaune chargée avec les deux mains superposées au-dessus du front, enseignée au jeune Gohan par Piccolo.",
  },
  {
    id: "rogafufuken",
    name: "Morsure du Loup (Rogafufuken)",
    user: "Yamcha",
    source: "Manga Tome 1 · Ch. 8 / Daizenshuu 7",
    clue: "Enchaînement fulgurant de coups de griffes et de paumes inspiré de la férocité d'un loup affamé.",
  },
  {
    id: "sokidan",
    name: "Sokidan",
    user: "Yamcha",
    source: "Manga Tome 15 · Ch. 175 / Daizenshuu 7",
    clue: "Boule d'énergie jaune guidée librement à distance par les mouvements des doigts, capable de plonger sous terre pour surprendre l'adversaire.",
  },
  {
    id: "dodonpa",
    name: "Dodonpa",
    user: "Tao Pai Pai / École de la Grue",
    source: "Manga Tome 8 · Ch. 86 / Daizenshuu 7",
    clue: "Rayon d'énergie brûlant et rapide tiré du bout de l'index, technique signature de l'école rivale de Tortue Géniale.",
  },
  {
    id: "death_beam",
    name: "Rayon de la Mort (Death Beam)",
    user: "Freezer",
    source: "Manga Tome 26 · Ch. 304 / Daizenshuu 7",
    clue: "Faisceau fin et ultra-rapide tiré du bout de l'index qui transperce instantanément Dendé puis Vegeta sur Namek.",
  },
  {
    id: "final_explosion",
    name: "Final Explosion",
    user: "Majin Vegeta",
    source: "Manga Tome 39 · Ch. 467 / Chozenshu 4",
    clue: "Libération totale de l'énergie vitale en un dôme destructeur qui transforme le lanceur en statue de cendre pour tenter d'anéantir Majin Boo.",
  },
  {
    id: "ghost_kamikaze",
    name: "Super Ghost Kamikaze Attack",
    user: "Gotenks",
    source: "Manga Tome 41 · Ch. 490 / Chozenshu 4",
    clue: "Le combattant souffle des fantômes blancs à son effigie qui explosent violemment au moindre contact.",
  },
  {
    id: "hakai",
    name: "Hakai (Destruction)",
    user: "Beerus / Dieux de la Destruction",
    source: "Dragon Ball Super · Ch. 25 / Film BoG",
    clue: "Technique divine qui efface purement et simplement la matière ou l'âme ciblée en énergie pure.",
  },
  {
    id: "soul_punisher",
    name: "Stardust Breaker (Soul Punisher)",
    user: "Gogeta",
    source: "Film DBZ : Fusions / DBS : Broly",
    clue: "Sphère arc-en-ciel scintillante formée au creux de la main puis projetée pour purifier ou pulvériser l'énergie maléfique de l'adversaire.",
  },
  {
    id: "tokitobashi",
    name: "Saut Temporel (Tokitobashi)",
    user: "Hit",
    source: "Dragon Ball Super · Ch. 12",
    clue: "Technique d'assassinat de l'Univers 6 qui saute une fraction de seconde dans le temps pour frapper l'adversaire figé.",
  },
  {
    id: "burning_attack",
    name: "Burning Attack",
    user: "Trunks du Futur",
    source: "Manga Tome 28 · Ch. 331 / Daizenshuu 7",
    clue: "Série ultra-rapide de gestes des mains visant à distraire l'ennemi avant de projeter une sphère de Ki incandescente sur Mecha-Freezer.",
  },
  {
    id: "hellzone_grenade",
    name: "Grenade Infernale (Hellzone Grenade)",
    user: "Piccolo",
    source: "Manga Tome 31 · Ch. 369 / Daizenshuu 7",
    clue: "Dizaines de boules de Ki lancées volontairement autour de la cible pour l'encercler avant de converger toutes en même temps sur C-17.",
  },
  {
    id: "supernova",
    name: "Supernova / Death Ball",
    user: "Freezer",
    source: "Manga Tome 27 · Ch. 318 / Daizenshuu 7",
    clue: "Gigantesque sphère d'énergie concentrée au bout d'un seul doigt, capable de fendre le noyau d'une planète entière comme Vegeta ou Namek.",
  },
  {
    id: "spirit_sword",
    name: "Épée Spirituelle (Spirit Sword)",
    user: "Vegetto",
    source: "Manga Tome 42 · Ch. 506 / Chozenshu 4",
    clue: "Lame de Ki dorée extensible générée depuis la main du guerrier fusionné pour transpercer Super Boo à distance.",
  },
  {
    id: "rayon_bonbon",
    name: "Rayon Transmutateur (Bonbon)",
    user: "Majin Boo",
    source: "Manga Tome 39 · Ch. 464 / Chozenshu 4",
    clue: "Faisceau rose tiré depuis l'antenne crânienne qui transforme instantanément la cible en friandise, chocolat ou cookie.",
  },
  {
    id: "kamehameha_pere_fils",
    name: "Kaméhaméha Père-Fils",
    user: "Son Gohan (soutenu par Son Goku)",
    source: "Manga Tome 35 · Ch. 415–416",
    clue: "Vague d'énergie ultime tirée d'un seul bras par Gohan SSJ2 blessé pour désintégrer Cell Super Parfait.",
  },
  {
    id: "big_bang_kamehameha",
    name: "Big Bang Kaméhaméha",
    user: "Gogeta",
    source: "Dragon Ball GT / Guides Officiels",
    clue: "Fusion explosive entre l'attaque phare de Vegeta et celle de Goku, concentrée devant les paumes tendues vers l'avant.",
  },
  {
    id: "kakusandan",
    name: "Kakusandan (Vague Dispersée)",
    user: "Krilin",
    source: "Manga Tome 19 · Ch. 216 / Daizenshuu 7",
    clue: "Salve de Ki projetée dans les airs qui se divise soudainement en plusieurs rayons guidés pour éliminer plusieurs Saibamen d'un coup.",
  },
  {
    id: "goku_dragon_fist",
    name: "Poing du Dragon (Ryūken)",
    user: "Son Goku",
    source: "Film DBZ 13 (L'Attaque du Dragon) / DBGT",
    clue: "Percée fulgurante où l'aura de Goku prend la forme d'un immense dragon doré qui s'enroule autour de l'adversaire pour le transpercer.",
  },
  {
    id: "special_beam_gohan",
    name: "Makankosappo (Version Gohan Beast)",
    user: "Son Gohan",
    source: "Film DBS : Super Hero (2022)",
    clue: "Gohan reprend en secret la technique perforante de son mentor Piccolo pour achever le noyau de Cell Max.",
  },
];

// ─── 3. Vrai ou Faux Canon (Doctrine Shenron) ───────────────────────────────

export interface CanonQuizStatement {
  id: string;
  statement: string;
  isTrue: boolean;
  explanation: string;
  source: string;
}

export const CANON_QUIZ_BANK: readonly CanonQuizStatement[] = [
  {
    id: "kid_buu_genki",
    statement:
      "Dans le manga original d'Akira Toriyama, Son Goku élimine Kid Boo grâce au Genki Dama et non en Super Saiyan 3.",
    isTrue: true,
    explanation:
      "Exact ! En SSJ3, le corps vivant de Goku ne parvient pas à accumuler assez de Ki ; il achève Kid Boo avec le Genki Dama alimenté par la Terre entière.",
    source: "Manga original · Tome 42, Ch. 516",
  },
  {
    id: "bardock_manga",
    statement:
      "Bardock (le père de Goku) n'apparaît jamais dans les 42 tomes du manga original de Toriyama.",
    isTrue: false,
    explanation:
      "Faux ! Toriyama a été tellement marqué par le TV Special de 1990 qu'il a dessiné Bardock face à Freezer dans deux cases du manga original.",
    source: "Manga original · Tome 26, Ch. 307",
  },
  {
    id: "gt_canon",
    statement: "Dragon Ball GT fait partie du Canon Absolu des 42 tomes d'Akira Toriyama.",
    isTrue: false,
    explanation:
      "Faux ! Dragon Ball GT est une suite animée originale de Toei Animation (non écrite par Toriyama, qui l'a qualifiée de « grande histoire parallèle »).",
    source: "Doctrine Shenron · Déclaration d'Akira Toriyama (Dragon Box GT)",
  },
  {
    id: "trunks_ssj_base",
    statement:
      "Dans le chapitre spécial du manga sur Trunks du Futur, Trunks savait déjà se transformer en Super Saiyan AVANT la mort de Gohan du Futur.",
    isTrue: true,
    explanation:
      "Vrai ! Contrairement au TV Special animé, dans le chapitre spécial du manga Trunks s'entraîne déjà en Super Saiyan aux côtés de Gohan vivant.",
    source: "Manga original · Tome 33, chapitre spécial « Trunks The History »",
  },
  {
    id: "broly_dbs_canon",
    statement:
      "Le film Dragon Ball Super: Broly (2018) a été scénarisé directement par Akira Toriyama.",
    isTrue: true,
    explanation:
      "Vrai ! Toriyama a écrit le scénario et redessiné Broly et Gogeta pour les intégrer officiellement dans la continuité Supervisée de DBS.",
    source: "Canon Supervisé · Crédits & interviews DBS: Broly (2018)",
  },
  {
    id: "pikkon_canon",
    statement: "Paikuhan (Pikkon) participe au tournoi de l'Au-delà dans le manga original.",
    isTrue: false,
    explanation:
      "Faux ! Le tournoi de l'Au-delà et Paikuhan sont des ajouts filler de l'anime Dragon Ball Z (épisodes 195–199), totalement absents du manga.",
    source: "Manga original · Tome 35–36 (ellipse directe vers les 7 ans après Cell)",
  },
  {
    id: "vegeta_ssj3_daima",
    statement:
      "Dans Dragon Ball Daima (supervisé par Toriyama), Vegeta atteint la transformation Super Saiyan 3.",
    isTrue: true,
    explanation:
      "Vrai ! Vegeta dévoile le Super Saiyan 3 contre Tamagami Numéro Deux puis Gomah dans Dragon Ball Daima.",
    source: "Canon Supervisé · Dragon Ball Daima (2024–2025)",
  },
  {
    id: "krilin_no_nose",
    statement:
      "L'absence de nez de Krilin est expliquée dans le manga comme un avantage réel lors de son combat contre Bacterian.",
    isTrue: true,
    explanation:
      "Vrai ! Goku lui rappelle en plein 21e Tenkaichi Budokai qu'il n'a pas de nez, ce qui le rend immédiatement immunisé à l'odeur de Bacterian.",
    source: "Manga original · Tome 4, Ch. 38",
  },
  {
    id: "goku_driving",
    statement:
      "L'épisode où Goku et Piccolo passent leur permis de conduire est adapté d'un chapitre du manga original.",
    isTrue: false,
    explanation:
      "Faux ! L'épisode 125 de DBZ est l'un des fillers les plus célèbres de Toei Animation, totalement absent du manga de Toriyama.",
    source: "Anime DBZ · Épisode 125 (filler)",
  },
  {
    id: "cooler_canon",
    statement: "Cooler, le frère aîné de Freezer, est mentionné dans le manga original sur Namek.",
    isTrue: false,
    explanation:
      "Faux ! Cooler est un personnage exclusif aux films Toei (films 5 et 6 de DBZ) et n'est jamais mentionné dans le manga de Toriyama.",
    source: "Doctrine Shenron · Films Toei DBZ (non-canon)",
  },
  {
    id: "cell_core_head",
    statement:
      "Cell explique que son noyau régénérateur se trouve dans sa tête, alors que Goku lui avait détruit toute la partie supérieure du corps quelques chapitres plus tôt.",
    isTrue: true,
    explanation:
      "Vrai ! C'est l'une des incohérences célèbres du manga original (Tome 34 vs Tome 35), reconnue par les lecteurs et les guides.",
    source: "Manga original · Tome 34 Ch. 401 & Tome 35 Ch. 413",
  },
  {
    id: "goku_never_kissed",
    statement:
      "Dans Dragon Ball Super, Goku avoue à Vegeta qu'il n'a jamais embrassé quelqu'un sur la bouche.",
    isTrue: true,
    explanation:
      "Vrai ! Dans l'arc Goku Black, Goku est surpris en voyant Trunks donner un Senzu bouche-à-bouche à Mai, à la grande stupéfaction de Vegeta.",
    source: "Canon Supervisé · DBS Manga Ch. 18 / Anime Ép. 60",
  },
  {
    id: "ssj_tail_hair",
    statement:
      "Akira Toriyama a décidé de rendre les cheveux du Super Saiyan blonds (blancs sur les planches) principalement pour économiser du temps d'encrage noir à son assistant.",
    isTrue: true,
    explanation:
      "Vrai ! Toriyama a confirmé en interview que colorier en noir les cheveux de Goku prenait énormément de temps à son assistant Matsuyama.",
    source: "Super Exciting Guide · Interview d'Akira Toriyama",
  },
  {
    id: "janemba_canon",
    statement: "Janemba apparaît dans la continuité canonique de Dragon Ball Super.",
    isTrue: false,
    explanation:
      "Faux ! Janemba appartient exclusivement au 12e film DBZ (« Fusions », 1995) de Toei Animation et n'a pas été canonisé.",
    source: "Doctrine Shenron · Film DBZ 12 (non-canon)",
  },
  {
    id: "c17_c18_names",
    statement:
      "Les vrais prénoms humains de C-17 et C-18 révélés par Akira Toriyama sont Lapis et Lazuli.",
    isTrue: true,
    explanation:
      "Vrai ! Toriyama a révélé leurs prénoms d'origine (en référence au lapis-lazuli) dans le Q&A du Full Color Manga arc Cyborgs/Cell.",
    source: "Dragon Ball Full Color · Q&A d'Akira Toriyama (2014)",
  },
  {
    id: "gregory_manga",
    statement: "Gregory (le criquet sur la planète de Kaio) existe dans le manga original.",
    isTrue: false,
    explanation:
      "Faux ! Sur la planète de Kaio du Nord dans le manga, il n'y a que Kaio et Bubbles ; Gregory est un ajout exclusif de l'anime (repris ensuite dans DBS anime).",
    source: "Manga original · Tome 18, Ch. 211",
  },
  {
    id: "jaco_canon",
    statement:
      "Le manga court « Jaco the Galactic Patrolman » d'Akira Toriyama est un préquel canonique direct de Dragon Ball.",
    isTrue: true,
    explanation:
      "Vrai ! Il se conclut par « Dragon Ball Minus » et Jaco devient ensuite un personnage récurrent de Dragon Ball Super.",
    source: "Canon Absolu · Jaco the Galactic Patrolman (Toriyama, 2013)",
  },
  {
    id: "vegito_permanent_retcon",
    statement:
      "Dans Dragon Ball Super, Gowasu explique que la fusion Potalas dure 1 heure pour les mortels (et n'est permanente que pour les Kaio Shin).",
    isTrue: true,
    explanation:
      "Vrai ! C'est l'explication officielle donnée dans l'arc Trunks du Futur pour clarifier la défusion de Vegetto.",
    source: "Canon Supervisé · DBS Manga Ch. 23 / Anime Ép. 66",
  },
  {
    id: "gohan_ssj2_name",
    statement:
      "Le nom « Super Saiyan 2 » a été prononcé pour la première fois par Goku lors de la saga Boo, et non pendant le Cell Game.",
    isTrue: true,
    explanation:
      "Vrai ! Pendant le Cell Game on parlait simplement de « dépasser le stade du Super Saiyan » ; Goku nomme officiellement SSJ1, SSJ2 et SSJ3 face à Babidi et Majin Boo.",
    source: "Manga original · Tome 40, Ch. 474",
  },
  {
    id: "garlic_jr_canon",
    statement:
      "L'arc Garlic Jr. entre Namek et l'arrivée de Trunks du Futur existe dans le manga original de Toriyama.",
    isTrue: false,
    explanation:
      "Faux ! L'arc Garlic Jr. (épisodes 108–117 de DBZ) est un arc filler de Toei Animation faisant suite au premier film DBZ.",
    source: "Anime DBZ · Épisodes 108–117 (filler)",
  },
  {
    id: "piccolo_water_only",
    statement:
      "Dans le manga original, les Nameks se nourrissent uniquement d'eau et n'ont pas besoin de manger de nourriture solide.",
    isTrue: true,
    explanation:
      "Vrai ! Dendé le précise sur Namek (et Piccolo ne boit que de l'eau tout au long du manga).",
    source: "Manga original · Tome 22, Ch. 262",
  },
  {
    id: "vegeta_never_beat_goku",
    statement:
      "Dans la continuité canonique jusqu'à DBS: Super Hero, Vegeta n'a jamais battu Goku dans un combat singulier.",
    isTrue: false,
    explanation:
      "Faux ! Non seulement Vegeta a dominé Goku en 1v1 lors de la saga Saiyan (Goku a eu besoin de Krilin, Gohan et Yajirobé), mais Vegeta remporte aussi officiellement leur duel d'entraînement à la fin de DBS: Super Hero.",
    source: "Manga Tome 20 & Film DBS : Super Hero (scène post-générique)",
  },
  {
    id: "mr_satan_never_died",
    statement:
      "Mr. Satan est le seul personnage humain principal du manga original à ne jamais être mort une seule fois durant les 42 tomes.",
    isTrue: true,
    explanation:
      "Vrai ! Grâce à son amitié avec Boo puis son sauvetage par Goku avant l'explosion de la Terre, Mr. Satan traverse les 42 tomes sans jamais mourir (il meurt seulement dans la ligne brisée par Freezer dans Résurrection 'F', remontée par Whis).",
    source: "Manga original · Tomes 1 à 42",
  },
  {
    id: "yamcha_baseball_manga",
    statement:
      "Le métier de joueur de baseball professionnel de Yamcha est mentionné dans le manga original.",
    isTrue: false,
    explanation:
      "Faux ! La carrière de baseball de Yamcha est un ajout de l'anime DBZ (épisode 10) repris ensuite dans DBS, mais elle n'apparaît pas dans les 42 tomes de Toriyama.",
    source: "Anime DBZ Ép. 10 (filler) / DBS Ép. 70",
  },
  {
    id: "senzu_heal_illness",
    statement:
      "Les Haricots Senzu guérissent les blessures physiques instantanément mais ne soignent pas les maladies naturelles comme le virus cardiaque de Goku.",
    isTrue: true,
    explanation:
      "Vrai ! Trunks du Futur avertit Goku que même les Senzu sont impuissants contre le virus cardiaque.",
    source: "Manga original · Tome 28, Ch. 335",
  },
  {
    id: "frieza_never_trained",
    statement:
      "Avant Dragon Ball Z : La Résurrection de 'F', Freezer affirme ne s'être jamais entraîné de toute sa vie.",
    isTrue: true,
    explanation:
      "Vrai ! C'est ce qui explique sa progression fulgurante en 4 mois d'entraînement pour atteindre Golden Freezer.",
    source: "Canon Supervisé · Film Résurrection 'F' (scénario Toriyama, 2015)",
  },
  {
    id: "goku_age_budokai",
    statement:
      "Lors du 21e Tenkaichi Budokai, Goku pense avoir 14 ans avant de découvrir grâce à Tortue Géniale qu'il n'en a en réalité que 12.",
    isTrue: true,
    explanation:
      "Vrai ! Goku ne savait pas compter correctement après 11 et sautait de 11 à 14 avant que Tortue Géniale ne lui apprenne à compter.",
    source: "Manga original · Tome 3, Ch. 32",
  },
];

// ─── 4. Devine l'Épisode (Mystery Frame Canvas) ─────────────────────────────

export interface EpisodeFrameClue {
  id: string;
  imageUrl: string;
  answer: string;
  series: string;
  choices: string[];
}

export const FALLBACK_EPISODE_FRAMES: readonly EpisodeFrameClue[] = [
  {
    id: "banner-17",
    imageUrl: "https://dragonballfr.com/banners/banner-17.jpg",
    answer: "Dragon Ball Z — Saga Namek / Super Saiyan",
    series: "DBZ",
    choices: [
      "Dragon Ball Z — Saga Namek / Super Saiyan",
      "Dragon Ball — 21e Tenkaichi Budokai",
      "Dragon Ball GT — Saga Baby",
      "Dragon Ball Daima — Royaume des Démons",
    ],
  },
  {
    id: "banner-08",
    imageUrl: "https://dragonballfr.com/banners/banner-08.jpg",
    answer: "Dragon Ball Z — Cell Games",
    series: "DBZ",
    choices: [
      "Dragon Ball Z — Cell Games",
      "Dragon Ball — Armée du Ruban Rouge",
      "Dragon Ball Super — Univers 6",
      "Dragon Ball GT — Dragons Maléfiques",
    ],
  },
  {
    id: "banner-15",
    imageUrl: "https://dragonballfr.com/banners/banner-15.jpg",
    answer: "Dragon Ball Super — Tournoi du Pouvoir",
    series: "DBS",
    choices: [
      "Dragon Ball Super — Tournoi du Pouvoir",
      "Dragon Ball Z — Saga Saiyan",
      "Dragon Ball — Piccolo Daimaô",
      "Film DBZ — Fusions",
    ],
  },
];

/** Renders a progressive-reveal mystery frame card (stage 1 = zoomed/masked, stage 2 = medium, stage 3 = full). */
export async function renderMysteryFrameCard(
  imageUrl: string,
  stage: 1 | 2 | 3,
  seriesHint?: string,
): Promise<Buffer> {
  const W = 800;
  const H = 450;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#09090d";
  ctx.fillRect(0, 0, W, H);

  try {
    const img = await loadImage(imageUrl);
    if (stage === 1) {
      // Zoom tight on center 42% so players only see a dramatic clue crop
      const sw = img.width * 0.44;
      const sh = img.height * 0.44;
      const sx = (img.width - sw) / 2;
      const sy = (img.height - sh) / 2;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    } else if (stage === 2) {
      const sw = img.width * 0.72;
      const sh = img.height * 0.72;
      const sx = (img.width - sw) / 2;
      const sy = (img.height - sh) / 2;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    } else {
      ctx.drawImage(img, 0, 0, W, H);
    }
  } catch {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(20, 20, W - 40, H - 40);
    ctx.fillStyle = "#f8fafc";
    ctx.font = font("800 26px");
    ctx.textAlign = "center";
    ctx.fillText("FRAME MYSTÈRE DRAGON BALL", W / 2, H / 2);
    ctx.textAlign = "left";
  }

  drawScanlines(ctx, 0, 0, W, H, rgba("#f59e0b", 0.08));

  // Top HUD badge
  ctx.fillStyle = "rgba(9, 9, 13, 0.82)";
  roundRectPath(ctx, 18, 16, 360, 38, 10);
  ctx.fill();
  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 2;
  roundRectPath(ctx, 18, 16, 360, 38, 10);
  ctx.stroke();

  ctx.fillStyle = "#facc15";
  ctx.font = font("800 15px");
  const stageText =
    stage === 1
      ? "INDICE 1/3 · ZOOM SERRÉ"
      : stage === 2
        ? `INDICE 2/3 · CADRE ÉLARGI${seriesHint ? ` (${seriesHint})` : ""}`
        : "INDICE 3/3 · IMAGE COMPLÈTE";
  ctx.fillText(stageText, 32, 41);

  return canvas.encode("png");
}
