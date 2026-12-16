// SPDX-License-Identifier: Apache-2.0
/**
 * Pure models & Canvas Skia renderer for Shenron's retention systems:
 * - Capsule Corp Collectible Card Gacha (100% Zeni, zero pay-to-win)
 * - Salle de l'Esprit et du Temps (Voice session milestones)
 * - Daily Dragon Ball Debate bank
 */
import { createCanvas } from "@napi-rs/canvas";
import { drawScanlines, font, rgba, roundRectPath, textWithShadow } from "~/lib/canvas-kit";
import { randomInt } from "~/lib/xp";

// ─── 1. Capsule Corp Collectible Cards (Gacha 100 % Zénis) ──────────────────

export type CapsuleRarity = "N" | "R" | "SR" | "SSR" | "LR";

export interface CapsuleCardDef {
  id: string;
  name: string;
  title: string;
  saga: string;
  rarity: CapsuleRarity;
  power: number;
}

export const RARITY_META: Record<
  CapsuleRarity,
  { label: string; color: string; dupZeni: number; weight: number }
> = {
  N: { label: "N · Commune", color: "#94a3b8", dupZeni: 75, weight: 46 },
  R: { label: "R · Rare", color: "#38bdf8", dupZeni: 140, weight: 30 },
  SR: { label: "SR · Super Rare", color: "#a855f7", dupZeni: 260, weight: 15 },
  SSR: { label: "SSR · Légende", color: "#f59e0b", dupZeni: 500, weight: 7 },
  LR: { label: "LR · ULTRA", color: "#ef4444", dupZeni: 1_200, weight: 2 },
};

export const CAPSULE_PULL_COST = 500;
export const CAPSULE_MULTI_COST = 2_250; // 5 pulls with SR+ guaranteed

export const CAPSULE_CARDS: readonly CapsuleCardDef[] = [
  // LR · ULTRA (10)
  {
    id: "lr_goku_ui",
    name: "Son Goku",
    title: "Ultra Instinct Maîtrisé",
    saga: "Tournoi du Pouvoir",
    rarity: "LR",
    power: 9999,
  },
  {
    id: "lr_vegeta_ue",
    name: "Vegeta",
    title: "Ultra Ego Déchaîné",
    saga: "Arc Granola",
    rarity: "LR",
    power: 9950,
  },
  {
    id: "lr_gohan_beast",
    name: "Son Gohan",
    title: "Forme Beast Éveillée",
    saga: "DBS : Super Hero",
    rarity: "LR",
    power: 9900,
  },
  {
    id: "lr_gogeta_blue",
    name: "Gogeta",
    title: "Super Saiyan Blue · Fusion Ultime",
    saga: "DBS : Broly",
    rarity: "LR",
    power: 9980,
  },
  {
    id: "lr_vegito_blue",
    name: "Vegetto",
    title: "Super Saiyan Blue · Potalas",
    saga: "Arc Trunks du Futur",
    rarity: "LR",
    power: 9970,
  },
  {
    id: "lr_goku_ssj_namek",
    name: "Son Goku",
    title: "L'Éveil du Super Saiyan Légendaire",
    saga: "Saga Namek",
    rarity: "LR",
    power: 9850,
  },
  {
    id: "lr_shenron_sacred",
    name: "Shenron",
    title: "Dragon Sacré des 7 Boules",
    saga: "Dragon Ball",
    rarity: "LR",
    power: 9990,
  },
  {
    id: "lr_gogeta_ssj4",
    name: "Gogeta SSJ4",
    title: "Big Bang Kaméhaméha ×100",
    saga: "Dragon Ball GT",
    rarity: "LR",
    power: 9920,
  },
  {
    id: "lr_whis_angel",
    name: "Whis",
    title: "Ange Maître de l'Ultra Instinct",
    saga: "Dragon Ball Super",
    rarity: "LR",
    power: 9995,
  },
  {
    id: "lr_black_freezer",
    name: "Freezer",
    title: "Black Freezer · Empereur Absolu",
    saga: "Arc Granola",
    rarity: "LR",
    power: 9960,
  },
  // SSR · Légende (14)
  {
    id: "ssr_gohan_ssj2",
    name: "Son Gohan",
    title: "Colère Super Saiyan 2",
    saga: "Cell Games",
    rarity: "SSR",
    power: 8800,
  },
  {
    id: "ssr_piccolo_orange",
    name: "Piccolo",
    title: "Orange Piccolo",
    saga: "DBS : Super Hero",
    rarity: "SSR",
    power: 8700,
  },
  {
    id: "ssr_broly_fp",
    name: "Broly",
    title: "Super Saiyan Pleine Puissance",
    saga: "DBS : Broly",
    rarity: "SSR",
    power: 8900,
  },
  {
    id: "ssr_beerus",
    name: "Beerus",
    title: "Dieu de la Destruction",
    saga: "Battle of Gods",
    rarity: "SSR",
    power: 9100,
  },
  {
    id: "ssr_majin_vegeta",
    name: "Majin Vegeta",
    title: "Fierté du Prince · Adieu",
    saga: "Saga Boo",
    rarity: "SSR",
    power: 8600,
  },
  {
    id: "ssr_jiren",
    name: "Jiren",
    title: "Le Gris · Pleine Puissance",
    saga: "Tournoi du Pouvoir",
    rarity: "SSR",
    power: 8850,
  },
  {
    id: "ssr_cell_perfect",
    name: "Cell",
    title: "Forme Parfaite",
    saga: "Cell Games",
    rarity: "SSR",
    power: 8500,
  },
  {
    id: "ssr_zamasu_fused",
    name: "Zamasu Fusionné",
    title: "Justice Divine Immortelle",
    saga: "Arc Trunks du Futur",
    rarity: "SSR",
    power: 8750,
  },
  {
    id: "ssr_trunks_hope",
    name: "Trunks du Futur",
    title: "Épée Genki de l'Espoir",
    saga: "Arc Trunks du Futur",
    rarity: "SSR",
    power: 8650,
  },
  {
    id: "ssr_goku_ssj3",
    name: "Son Goku",
    title: "Super Saiyan 3 · Éclair d'Or",
    saga: "Saga Boo",
    rarity: "SSR",
    power: 8550,
  },
  {
    id: "ssr_vegito_ssj",
    name: "Super Vegetto",
    title: "Guerrier Invincible de la Saga Boo",
    saga: "Saga Boo",
    rarity: "SSR",
    power: 8950,
  },
  {
    id: "ssr_gohan_ultimate",
    name: "Son Gohan Ultime",
    title: "Potentiel Libéré du Doyen",
    saga: "Saga Boo",
    rarity: "SSR",
    power: 8620,
  },
  {
    id: "ssr_moro",
    name: "Moro",
    title: "Dévoreur de Planètes",
    saga: "Dragon Ball Super",
    rarity: "SSR",
    power: 8880,
  },
  {
    id: "ssr_cell_max",
    name: "Cell Max",
    title: "Cataclysme Red Ribbon",
    saga: "DBS : Super Hero",
    rarity: "SSR",
    power: 8780,
  },
  // SR · Super Rare (14)
  {
    id: "sr_trunks_sword",
    name: "Trunks du Futur",
    title: "L'Épée de l'Espoir",
    saga: "Saga Cyborgs",
    rarity: "SR",
    power: 6800,
  },
  {
    id: "sr_kid_buu",
    name: "Kid Boo",
    title: "Destruction Pure",
    saga: "Saga Boo",
    rarity: "SR",
    power: 7100,
  },
  {
    id: "sr_goku_black",
    name: "Goku Black",
    title: "Super Saiyan Rosé",
    saga: "Arc Trunks du Futur",
    rarity: "SR",
    power: 7200,
  },
  {
    id: "sr_hit",
    name: "Hit",
    title: "Assassin de l'Univers 6",
    saga: "Tournoi U6 vs U7",
    rarity: "SR",
    power: 7000,
  },
  {
    id: "sr_bardock",
    name: "Bardock",
    title: "Dernier Rempart Saiyan",
    saga: "Destruction de Vegeta",
    rarity: "SR",
    power: 6400,
  },
  {
    id: "sr_gotenks_ssj3",
    name: "Gotenks",
    title: "Super Saiyan 3",
    saga: "Saga Boo",
    rarity: "SR",
    power: 6900,
  },
  {
    id: "sr_c17_mvp",
    name: "C-17",
    title: "Vainqueur du Tournoi du Pouvoir",
    saga: "Tournoi du Pouvoir",
    rarity: "SR",
    power: 7050,
  },
  {
    id: "sr_goku_ssj4_daima",
    name: "Son Goku (Daima)",
    title: "Éveil du Royaume des Démons",
    saga: "Dragon Ball Daima",
    rarity: "SR",
    power: 7150,
  },
  {
    id: "sr_cooler_final",
    name: "Cooler",
    title: "Forme Finale · Supernova",
    saga: "Films DBZ",
    rarity: "SR",
    power: 6950,
  },
  {
    id: "sr_janemba",
    name: "Super Janemba",
    title: "Épée Dimensionnelle",
    saga: "Films DBZ",
    rarity: "SR",
    power: 7120,
  },
  {
    id: "sr_granolah",
    name: "Granola",
    title: "Dernier Céréalien",
    saga: "Arc Granola",
    rarity: "SR",
    power: 7250,
  },
  {
    id: "sr_vegeta_ssj3_daima",
    name: "Vegeta (Daima)",
    title: "Super Saiyan 3 du Prince",
    saga: "Dragon Ball Daima",
    rarity: "SR",
    power: 7180,
  },
  {
    id: "sr_porunga",
    name: "Porunga",
    title: "Dragon Sacré de Namek",
    saga: "Saga Namek",
    rarity: "SR",
    power: 6900,
  },
  {
    id: "sr_super_buu",
    name: "Super Boo",
    title: "Terreur du Palais de Kami",
    saga: "Saga Boo",
    rarity: "SR",
    power: 6850,
  },
  // R · Rare (11)
  {
    id: "r_krilin",
    name: "Krilin",
    title: "Maître du Kienzan",
    saga: "Saga Saiyan",
    rarity: "R",
    power: 4200,
  },
  {
    id: "r_tenshinhan",
    name: "Tenshinhan",
    title: "Shin Kikoho Héroïque",
    saga: "Saga Cell",
    rarity: "R",
    power: 4400,
  },
  {
    id: "r_c18",
    name: "C-18",
    title: "Combattante Implacable",
    saga: "Saga Cyborgs",
    rarity: "R",
    power: 4800,
  },
  {
    id: "r_roshi_max",
    name: "Tortue Géniale",
    title: "Puissance Maximale",
    saga: "Dragon Ball",
    rarity: "R",
    power: 4100,
  },
  {
    id: "r_ginyu",
    name: "Capitaine Ginyu",
    title: "Commando Ginyu",
    saga: "Saga Namek",
    rarity: "R",
    power: 4500,
  },
  {
    id: "r_piccolo_daimao",
    name: "Piccolo Daimaô",
    title: "Roi Démon",
    saga: "Dragon Ball",
    rarity: "R",
    power: 4300,
  },
  {
    id: "r_gamma2",
    name: "Gamma 2",
    title: "Super Héros du Sacrifice",
    saga: "DBS : Super Hero",
    rarity: "R",
    power: 4900,
  },
  {
    id: "r_gamma1",
    name: "Gamma 1",
    title: "Justice Red Ribbon",
    saga: "DBS : Super Hero",
    rarity: "R",
    power: 4850,
  },
  {
    id: "r_c16",
    name: "C-16",
    title: "Protecteur de la Nature",
    saga: "Cell Games",
    rarity: "R",
    power: 4700,
  },
  {
    id: "r_dabura",
    name: "Dabra",
    title: "Roi du Royaume des Démons",
    saga: "Saga Boo",
    rarity: "R",
    power: 4650,
  },
  {
    id: "r_glorio",
    name: "Glorio",
    title: "Guide du Royaume des Démons",
    saga: "Dragon Ball Daima",
    rarity: "R",
    power: 4550,
  },
  // N · Commune (11)
  {
    id: "n_goku_kid",
    name: "Son Goku Enfant",
    title: "Début de l'Aventure",
    saga: "Dragon Ball",
    rarity: "N",
    power: 1800,
  },
  {
    id: "n_bulma",
    name: "Bulma",
    title: "Inventrice du Radar Dragon",
    saga: "Dragon Ball",
    rarity: "N",
    power: 1200,
  },
  {
    id: "n_yamcha",
    name: "Yamcha",
    title: "Morsure du Loup",
    saga: "Dragon Ball",
    rarity: "N",
    power: 2100,
  },
  {
    id: "n_chaozu",
    name: "Chaozu",
    title: "Télékinésie de la Grue",
    saga: "Dragon Ball",
    rarity: "N",
    power: 1700,
  },
  {
    id: "n_raditz",
    name: "Raditz",
    title: "Éclaireur Saiyan",
    saga: "Saga Saiyan",
    rarity: "N",
    power: 2400,
  },
  {
    id: "n_mr_satan",
    name: "Mr. Satan",
    title: "Champion du Monde",
    saga: "Cell Games",
    rarity: "N",
    power: 1500,
  },
  {
    id: "n_dende",
    name: "Dendé",
    title: "Gardien de la Terre",
    saga: "Saga Cell",
    rarity: "N",
    power: 1600,
  },
  {
    id: "n_nappa",
    name: "Nappa",
    title: "Général Saiyan",
    saga: "Saga Saiyan",
    rarity: "N",
    power: 2600,
  },
  {
    id: "n_videl",
    name: "Videl",
    title: "Justicière de Satan City",
    saga: "Saga Boo",
    rarity: "N",
    power: 1900,
  },
  {
    id: "n_pan",
    name: "Pan",
    title: "Relève de la Famille Son",
    saga: "DBS : Super Hero",
    rarity: "N",
    power: 2000,
  },
  {
    id: "n_uub",
    name: "Oob",
    title: "Réincarnation de Kid Boo",
    saga: "Fin du Manga",
    rarity: "N",
    power: 2900,
  },
];

export const CAPSULE_PITY_THRESHOLD = 10;

export function rollCapsuleCard(minRarity?: "SR" | "SSR"): CapsuleCardDef {
  const allowed: CapsuleRarity[] =
    minRarity === "SSR"
      ? ["SSR", "LR"]
      : minRarity === "SR"
        ? ["SR", "SSR", "LR"]
        : ["N", "R", "SR", "SSR", "LR"];
  const totalWeight = allowed.reduce((s, r) => s + RARITY_META[r].weight, 0);
  let pick = randomInt(1, totalWeight);
  let chosenRarity: CapsuleRarity = allowed[0]!;
  for (const r of allowed) {
    pick -= RARITY_META[r].weight;
    if (pick <= 0) {
      chosenRarity = r;
      break;
    }
  }
  const pool = CAPSULE_CARDS.filter((c) => c.rarity === chosenRarity);
  return pool[randomInt(0, pool.length - 1)]!;
}

/** 2× Canvas Skia reveal card for Capsule Corp Summon (880×320). */
export async function renderCapsulePullCard(
  cards: CapsuleCardDef[],
  username: string,
): Promise<Buffer> {
  const W = 880;
  const H = 320;
  const canvas = createCanvas(W * 2, H * 2);
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);

  const bestOrder: CapsuleRarity[] = ["LR", "SSR", "SR", "R", "N"];
  const topRarity = bestOrder.find((r) => cards.some((c) => c.rarity === r)) ?? "N";
  const accent = RARITY_META[topRarity].color;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#08090f");
  bg.addColorStop(0.5, "#15192a");
  bg.addColorStop(1, "#090a10");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawScanlines(ctx, 0, 0, W, H, rgba(accent, 0.08));

  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundRectPath(ctx, 8, 8, W - 16, H - 16, 18);
  ctx.stroke();

  textWithShadow(ctx, `INVOCATION CAPSULE CORP · ${username.toUpperCase().slice(0, 18)}`, 28, 46, {
    font: font("900 22px"),
    color: "#ffffff",
    shadow: rgba(accent, 0.85),
    blur: 10,
  });

  const count = cards.length;
  const cardW = count === 1 ? 480 : 156;
  const gap = 12;
  const startX = Math.floor((W - (cardW * count + gap * (count - 1))) / 2);

  cards.forEach((c, idx) => {
    const x = startX + idx * (cardW + gap);
    const y = 72;
    const h = 216;
    const col = RARITY_META[c.rarity].color;

    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    roundRectPath(ctx, x, y, cardW, h, 12);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = c.rarity === "LR" || c.rarity === "SSR" ? 3 : 1.5;
    roundRectPath(ctx, x, y, cardW, h, 12);
    ctx.stroke();

    // Rarity pill
    ctx.fillStyle = rgba(col, 0.22);
    roundRectPath(ctx, x + 10, y + 10, cardW - 20, 26, 6);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.font = font("900 13px");
    ctx.textAlign = "center";
    ctx.fillText(c.rarity === "LR" ? "★ LR ULTRA ★" : c.rarity, x + cardW / 2, y + 28);

    // Name
    ctx.fillStyle = "#ffffff";
    ctx.font = font(count === 1 ? "900 26px" : "800 14px");
    ctx.fillText(
      c.name.slice(0, count === 1 ? 30 : 16),
      x + cardW / 2,
      y + (count === 1 ? 92 : 76),
    );

    // Title
    ctx.fillStyle = "#cbd5e1";
    ctx.font = font(count === 1 ? "600 16px" : "600 11px");
    ctx.fillText(
      c.title.slice(0, count === 1 ? 42 : 20),
      x + cardW / 2,
      y + (count === 1 ? 124 : 102),
    );

    // Saga
    ctx.fillStyle = "#94a3b8";
    ctx.font = font(count === 1 ? "600 13px" : "600 10px");
    ctx.fillText(
      c.saga.slice(0, count === 1 ? 34 : 18),
      x + cardW / 2,
      y + (count === 1 ? 156 : 138),
    );

    // Power
    ctx.fillStyle = col;
    ctx.font = font(count === 1 ? "800 18px" : "800 13px");
    ctx.fillText(`KI ${c.power.toLocaleString("fr-FR")}`, x + cardW / 2, y + h - 22);
    ctx.textAlign = "left";
  });

  return canvas.encode("png");
}

// ─── 2. Salle de l'Esprit et du Temps (Voice Milestones) ────────────────────

export interface ChamberMilestone {
  minutes: number;
  label: string;
  zeni: number;
  senzu: number;
}

export const CHAMBER_MILESTONES: readonly ChamberMilestone[] = [
  { minutes: 60, label: "1 heure d'entraînement continu", zeni: 300, senzu: 0 },
  { minutes: 180, label: "3 heures d'entraînement intensif", zeni: 800, senzu: 0 },
  { minutes: 360, label: "6 heures — Maîtrise de la Salle de l'Esprit", zeni: 1_500, senzu: 1 },
];

// ─── 3. Débat Dragon Ball du Jour ───────────────────────────────────────────

export interface DailyDebateTopic {
  id: string;
  question: string;
  optionA: string;
  optionB: string;
  context: string;
}

export const DAILY_DEBATES: readonly DailyDebateTopic[] = [
  {
    id: "arc_namek_vs_cell",
    question: "Quel est le meilleur arc du manga original ?",
    optionA: "Saga Namek / Freezer",
    optionB: "Saga Cyborgs / Cell Games",
    context: "L'avènement du Super Saiyan sur Namek face à l'éveil de Gohan SSJ2 au Cell Game.",
  },
  {
    id: "gogeta_vs_vegito",
    question: "Quelle est la fusion la plus stylée ?",
    optionA: "Gogeta (Danse Métamol)",
    optionB: "Vegetto (Potalas)",
    context: "L'efficacité implacable de Gogeta contre l'arrogance géniale de Vegetto.",
  },
  {
    id: "ssj1_vs_ui",
    question: "Transformation la plus iconique de Son Goku ?",
    optionA: "Super Saiyan (Namek)",
    optionB: "Ultra Instinct (Tournoi du Pouvoir)",
    context: "La légende dorée de 1991 face à l'éveil divin argenté de 2018.",
  },
  {
    id: "vegeta_redemption",
    question: "Le moment le plus marquant de Vegeta ?",
    optionA: "Son sacrifice contre Majin Boo",
    optionB: "Son discours « Tu es le numéro 1 »",
    context: "Deux sommets absolus de l'écriture d'Akira Toriyama dans la saga Boo.",
  },
  {
    id: "gohan_peak",
    question: "Meilleure version de Son Gohan ?",
    optionA: "Gohan Ado SSJ2 (Cell Games)",
    optionB: "Gohan Ultime / Beast",
    context: "L'explosion émotionnelle face à Cell ou le retour au sommet en adulte.",
  },
  {
    id: "best_villain",
    question: "Le plus grand antagoniste de tout Dragon Ball ?",
    optionA: "Freezer",
    optionB: "Cell",
    context: "La tyrannie galactique absolue contre la perfection bio-génétique.",
  },
  {
    id: "db_vs_dbz",
    question: "Quelle ambiance préfères-tu dans l'œuvre ?",
    optionA: "Aventure & arts martiaux (DB)",
    optionB: "Combats cosmiques & transformations (DBZ/DBS)",
    context: "L'humour et les tournois des débuts ou l'escalade dramatique des Saiyans.",
  },
  {
    id: "piccolo_mentor",
    question: "Le meilleur mentor de Son Gohan ?",
    optionA: "Piccolo",
    optionB: "Son Goku",
    context:
      "Celui qui l'a forgé et protégé dès 4 ans ou celui qui a révélé son potentiel dans la Salle de l'Esprit.",
  },
  {
    id: "dbs_manga_vs_anime",
    question: "Pour Dragon Ball Super, tu préfères…",
    optionA: "Le Manga (Toyotaro & Toriyama)",
    optionB: "L'Anime (Toei Animation)",
    context: "Cohérence et arcs Moro/Granola d'un côté, mise en scène et OST de l'autre.",
  },
  {
    id: "best_movie",
    question: "Meilleur film Dragon Ball de tous les temps ?",
    optionA: "DBS : Broly (2018)",
    optionB: "DBZ : Fusions (Janemba, 1995)",
    context: "L'animation moderne explosive de Shintani contre le charme culte des années 90.",
  },
  {
    id: "best_technique",
    question: "La technique la plus iconique hors Kaméhaméha ?",
    optionA: "Final Flash (Vegeta)",
    optionB: "Genki Dama (Goku)",
    context: "Le rayon dévastateur du Prince des Saiyans face à l'énergie de tout l'univers.",
  },
  {
    id: "krilin_vs_tenshinhan",
    question: "Qui est le Terrien le plus méritant au combat ?",
    optionA: "Krilin (Kienzan & courage)",
    optionB: "Tenshinhan (Shin Kikoho sur Cell)",
    context: "Deux humains qui ont tenu tête à des monstres mille fois plus forts qu'eux.",
  },
  {
    id: "broly_z_vs_dbs",
    question: "Quelle version de Broly préfères-tu ?",
    optionA: "Broly DBS (2018 · Canon Supervisé)",
    optionB: "Broly DBZ (1993 · Film Toei culte)",
    context:
      "Un Saiyan au cœur pur débordé par sa rage ou le démon sadique légendaire des années 90.",
  },
  {
    id: "ssj4_vs_ssjgod",
    question: "Design divin ou primal : quelle forme remporte ton vote ?",
    optionA: "Super Saiyan 4 (Primal)",
    optionB: "Super Saiyan God / Blue (Divin)",
    context: "Le retour aux racines Oozaru ou la maîtrise calme du Ki divin.",
  },
  {
    id: "goku_vs_vegeta_fight",
    question: "Le meilleur duel Goku vs Vegeta ?",
    optionA: "Saga Saiyan (Terre · Kaioken ×4 vs Garric Ho)",
    optionB: "Saga Boo (Majin Vegeta vs Goku SSJ2)",
    context: "Le choc brutal de la survie de la Terre face au règlement de comptes psychologique.",
  },
  {
    id: "daima_vs_gt",
    question: "Entre les deux aventures cosmiques de Goku rajeuni…",
    optionA: "Dragon Ball Daima (Toriyama)",
    optionB: "Dragon Ball GT (Toei)",
    context: "Le Royaume des Démons signé Toriyama face à la nostalgie de GT et du SSJ4.",
  },
  {
    id: "ost_vf_vs_vo",
    question: "Pour vibrer devant Dragon Ball Z…",
    optionA: "VOSTFR (Kikuchi & voix japonaises)",
    optionB: "VF culte (Brigitte Lecordier, Éric Legrand, Patrick Borg)",
    context: "L'authenticité originale face au doublage légendaire de toute une génération.",
  },
  {
    id: "kid_buu_vs_buuhan",
    question: "L'éternel débat de puissance de la Saga Boo :",
    optionA: "Super Boo (Gohan absorbé) est plus fort",
    optionB: "Kid Boo est le plus dangereux",
    context: "Puissance brute maximale contre imprévisibilité destructrice pure.",
  },
  {
    id: "trunks_future_arc",
    question: "Meilleure apparition de Trunks du Futur ?",
    optionA: "Saga Cyborgs / Cell (Mecha-Freezer tranché)",
    optionB: "Arc Goku Black / Zamasu (DBS)",
    context: "L'entrée la plus mythique du shonen face à son combat désespéré pour son monde.",
  },
  {
    id: "moro_vs_granolah",
    question: "Meilleur arc exclusif au manga Dragon Ball Super ?",
    optionA: "Arc Moro (Prisonnier de la Patrouille Galactique)",
    optionB: "Arc Granola (Ultra Ego & Black Freezer)",
    context:
      "Magie ancestrale et retour de toute la Z-Team contre révélations sur Bardock et Ultra Ego.",
  },
];

export function debateForDate(dateKey: string): DailyDebateTopic {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return DAILY_DEBATES[h % DAILY_DEBATES.length]!;
}
