// SPDX-License-Identifier: Apache-2.0
/**
 * Authoritative Power Scaling calibration for:
 * 1. Dragon Ball Heroes (DBH) & Super Dragon Ball Heroes (SDBH) / Xenoverse / Games (`sdbh-xenoverse`)
 *    Calibrated from all 52 DBH & SDBH screenshots (Dark Demon Realm, Dark Dragon Balls,
 *    Dark King Mechikabura, Universe Mission, Big Bang Mission, Ultra God Mission, Meteor Mission),
 *    strictly adapted to DBFR Doctrine:
 *    - Locked Top 6 global (#1..#6) are NEVER modified or moved.
 *    - SSJ4 / SSJ4 Limit Breaker holds the highest Saiyan transformation multiplier.
 *    - Potara ((A+B)×10)×[rivalry ~×20] > Metamoran (A+B)×5.
 *    - Anchored above DBGT via DBH Dark King arc (Xeno Gogeta SSJ4 = 30× GT Gogeta SSJ4;
 *      Xeno Goku SSJ4 >= Super Yi Xing Long GT).
 * 2. Hors-Série (`hors-serie`) coherent placement (Neko Majin Z, Kreeza, Ackman; Narrateur hidden).
 * 3. Film 1 Garlic Jr. & Saiyan/Namek outlier anchor fixes (Garlic Jr., Roi Vegeta, Guldo, Apple,
 *    and tier corrections for Gohan 200k, Goku KK×3, Krilin 206).
 * 4. Global unified ranking (`#7..N`) strictly sorted by computed power (`logPowerById`) so EVERY
 *    saga (SDBH -> DBGT -> Kid Buu -> 28e TB -> DBS -> Daima -> Films DBZ -> Buu -> Cell -> Namek -> Saiyan -> DB Classique)
 *    is 100% monotonic and coherent while preserving the Top 6 and all 27 custom portraits.
 */

import type {
  PowerConsensusSagaId,
  PowerConsensusTierId,
  PowerGapConfidence,
  PowerGapDirection,
} from "@/lib/power-consensus-shared";

/**
 * ISO timestamp marking this DBH/SDBH + Films + Unified Global Ranking calibration.
 * Saved admin configs older than this timestamp receive the full coherent global ordering
 * while keeping #1..#6 locked untouched and preserving 100% of custom imageUrl/feats/reviewNotes.
 */
export const GLOBAL_CALIBRATION_TIMESTAMP = "2026-12-16T19:00:00.000Z";

/**
 * Immutable Top 6 global characters — NEVER modified, NEVER reordered, custom portraits preserved.
 */
export const LOCKED_TOP_6_IDS = [
  "pws-goku-100-ans-gt",
  "pws-goku-fortnite",
  "wiki-var-2571",
  "wiki-var-2572",
  "wiki-char-arale-norimaki",
  "wiki-char-tori",
] as const;

export const LOCKED_TOP_6_SET = new Set<string>(LOCKED_TOP_6_IDS);

export interface SdbhFilmSeedEntry {
  id: string;
  sagaId: PowerConsensusSagaId;
  name: string;
  formLabel: string;
  wikiSlug: string;
  tempGameArtUrl: string;
  tempGameArtLabel: "Dokkan Battle" | "DB Legends" | null;
  preferTempGameArt?: boolean;
  officialPowerNote?: string;
  justification: string;
  source: string;
}

export interface SdbhGlobalScaleRule {
  sagaId: PowerConsensusSagaId;
  /** Monotonic rank order inside its saga (ignored if hidden) */
  order: number;
  name?: string;
  formLabel?: string;
  hidden?: boolean;
  tiedWithPrev?: boolean;
  tieGroupLabel?: string;
  tierId: PowerConsensusTierId;
  officialPowerNote?: string | null;
  gapOverNext?: number;
  gapTargetId?: string;
  gapDirection?: PowerGapDirection;
  gapConfidence?: PowerGapConfidence;
  gapNote?: string;
  justification: string;
  source: string;
}

export const SDBH_FILM_NEW_CURATED_ENTRIES: readonly SdbhFilmSeedEntry[] = [
  {
    id: "pws-gogeta-xeno-lb",
    sagaId: "sdbh-xenoverse",
    name: "Gogeta Xeno (SSJ4 Limit Breaker · BBM/UGM)",
    formLabel: "Fusion Métamol Patrouille du Temps · Ultra Full Power SSJ4 Limite Dépassée",
    wikiSlug: "gogeta-dbz-gt",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1020990_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Fusion Métamol des Patrouilleurs du Temps poussée en Super Saiyan 4 Ultra Full Power Limit Breaker (×100 SSJ4) : affronte Broly Xeno SSJ4 Limit Breaker à armes égales et domine Oméga Shenron Xeno Transcendé (BBM & UGM).",
    source: "SDBH Big Bang Mission & Ultra God Mission (Ch. 13)",
  },
  {
    id: "pws-demigra-tpu",
    sagaId: "sdbh-xenoverse",
    name: "Roi Sombre Demigra (Pouvoir du Temps Libéré · UGM)",
    formLabel: "Dark King Domigra · Time Power Unleashed (Boss Final UGM)",
    wikiSlug: "demigra",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    justification:
      "Après avoir absorbé le Pouvoir du Temps dans Ultra God Mission, Demigra dépasse largement les fusions SSGSS/SSJ4 standards et rivalise avec Bardock Guerrier en Noir SSJ4, nécessitant le Kamehameha des Trois Générations (Bardock + Goku + Gohan + Chronoa) pour contrer son Chaotic Gigantes.",
    source: "SDBH Ultra God Mission",
  },
  {
    id: "pws-fu-dark-king",
    sagaId: "sdbh-xenoverse",
    name: "Roi Sombre Fu (Dogi-Dogi Complet · BBM)",
    formLabel: "Dark King Fu · Absorption complète des oiseaux du temps (Dogi-Dogi)",
    wikiSlug: "fu",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    justification:
      "Devenu Roi Sombre puis amplifié par l'absorption totale de Dogi-Dogi, Fu dépasse largement les fusions de base (Vegetto Blue / Gogeta SSJ4) et Beerus avant de céder face à Goku CC imprégné du pouvoir de l'Arbre Universel.",
    source: "SDBH Big Bang Mission",
  },
  {
    id: "pws-bio-broly",
    sagaId: "films-dbz",
    name: "Bio-Broly (Super Saiyan Légendaire · Pré-dissolution · Film 11)",
    formLabel: "Clone issu du sang de Broly (Zenkai) · Chute ÷10 en dissolution",
    wikiSlug: "broly-dbz",
    tempGameArtUrl: "",
    tempGameArtLabel: null,
    justification:
      "Clone bio-guerrier ressuscité à partir du sang de Broly (Film 10) : bénéficie du trait Zenkai des Saiyans pour dépasser Broly Film 10 avant que le fluide de culture ne le fasse entrer en dissolution (chute ÷10 permettant à Goten, Trunks et C-18 de lui résister).",
    source: "Film DBZ n°11 (Bio-Broly)",
  },
];

export const SDBH_GLOBAL_SCALE_MAP: Record<string, SdbhGlobalScaleRule> = {
  // =========================================================================
  // 1. DBH / SDBH / XENOVERSE & JEUX (sdbh-xenoverse — hors Top 6 verrouillé)
  // =========================================================================
  // NOTE: pws-goku-fortnite (#2), wiki-var-2571 (#3), wiki-var-2572 (#4) are LOCKED in Top 6!

  "wiki-transfo-20": {
    sagaId: "sdbh-xenoverse",
    order: 1,
    name: "Son Goku CC (Arbre de l'Univers · Universal Tree / UI)",
    formLabel: "Capsule Corp · Pouvoir de l'Arbre Universel (BBM) & Ultra Instinct (UGM/MM)",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 2.0,
    gapTargetId: "pws-vegetto-xeno",
    gapDirection: "stronger",
    gapConfidence: "tres-probable",
    gapNote: "Sommet SDBH (9-D · 1-C, évalué indépendamment du Top 6) · Dépasse Dark King Fu Complet & les fusions",
    justification:
      "Forme ultime de Son Goku Capsule Corp ayant absorbé le pouvoir cosmique de l'Arbre de l'Univers (Big Bang Mission) : pulvérise Roi Sombre Fu (Dogi-Dogi Complet) et constitue le sommet absolu de la cosmologie SDBH (6-D à 9-D · 1-C).",
    source: "SDBH Big Bang Mission · Ultra God Mission · Meteor Mission",
  },
  "pws-vegetto-xeno": {
    sagaId: "sdbh-xenoverse",
    order: 2,
    name: "Vegetto Xeno (SSJ4 Limit Breaker · BBM)",
    formLabel: "Fusion Potara ((A+B)×10)×[rivalité ~×20] · SSJ4 Limite Dépassée",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 3.0,
    gapTargetId: "pws-gogeta-xeno-lb",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "Doctrine DBFR : Fusion Potara > Fusion Métamol à base égale · SSJ4 Limit Breaker (×100 SSJ4)",
    justification:
      "Sommet des fusions Xeno dans Big Bang Mission : combine le multiplicateur suprême du Super Saiyan 4 Limit Breaker (×100 SSJ4) avec la supériorité intrinsèque des Potalas sur la danse Métamol (doctrine DBFR), forçant Roi Sombre Fu à éviter l'affrontement direct.",
    source: "SDBH Big Bang Mission · Doctrine DBFR (Potara > Métamol)",
  },
  "pws-gogeta-xeno-lb": {
    sagaId: "sdbh-xenoverse",
    order: 3,
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 100.0,
    gapTargetId: "pws-mechikabura",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "×100 Xeno Gogeta SSJ4 (Limit Breaker) · Égal à Broly Xeno SSJ4 Limit Breaker (UGM Ch. 13)",
    justification:
      "Xeno Gogeta en Super Saiyan 4 Ultra Full Power Limit Breaker (×100 sa forme SSJ4, qui vaut déjà 30× Gogeta SSJ4 GT selon DBH) : combat Broly Xeno SSJ4 Limit Breaker à pleine puissance grâce au soutien d'Aeos (UGM Ch. 13) et écrase Oméga Shenron Xeno Transcendé.",
    source: "SDBH Big Bang Mission & Ultra God Mission Ch. 13",
  },
  "pws-broly-xeno": {
    sagaId: "sdbh-xenoverse",
    order: 4,
    name: "Broly Xeno (SSJ4 Limit Breaker · BBM/UGM)",
    formLabel: "Super Saiyan 4 Ultra Full Power Limit Breaker · Égal à Gogeta Xeno SSJ4 LB",
    tiedWithPrev: true,
    tieGroupLabel: "Égalité SSJ4 Limit Breaker : Gogeta Xeno / Broly Xeno",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-gogeta-xeno-lb",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "×100 Broly SSJ4 (= fusions de base) · Égal à Gogeta Xeno SSJ4 Limit Breaker (BBM/UGM)",
    justification:
      "Déjà égal à Vegetto Blue et Gogeta Xeno SSJ4 en simple SSJ4, Broly Xeno atteint le SSJ4 Limit Breaker (×100) et rivalise frontalement avec Gogeta Xeno SSJ4 Limit Breaker dans Big Bang Mission puis Ultra God Mission.",
    source: "SDBH Big Bang Mission & Ultra God Mission",
  },
  "pws-gogeta-cc": {
    sagaId: "sdbh-xenoverse",
    order: 5,
    name: "Gogeta CC (Super Saiyan Blue Évolué · BBM)",
    formLabel: "Fusion Métamol Capsule Corp · Écrase Goku Black Rosé Pleine Puissance",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 2.0,
    gapTargetId: "pws-gogeta-xeno-lb",
    gapDirection: "weaker",
    gapConfidence: "tres-probable",
    gapNote: "Écrase Crimson Masked Saiyan Rosé FP · Sous SSJ4 Limit Breaker (doctrine DBFR : SSJ4 > Blue)",
    justification:
      "Fusion Métamol de Goku CC et Vegeta CC en Super Saiyan Blue Évolué : surclasse totalement Goku Black Rosé Pleine Puissance dans Big Bang Mission. Conformément à la doctrine DBFR (SSJ4 = plus haut multiplicateur Saiyan), il reste légèrement derrière Gogeta Xeno SSJ4 Limit Breaker.",
    source: "SDBH Big Bang Mission · Doctrine DBFR (SSJ4 > Blue)",
  },
  "pws-demigra-tpu": {
    sagaId: "sdbh-xenoverse",
    order: 6,
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 10.0,
    gapTargetId: "pws-gogeta-xeno-lb",
    gapDirection: "weaker",
    gapConfidence: "certain",
    gapNote: "×10 Dark King Demigra FP (= fusions SSJ4/Blue) · ÷10 Gogeta Xeno SSJ4 LB · Égal à Bardock SSJ4",
    justification:
      "Roi Sombre Demigra après libération du Pouvoir du Temps (UGM) : 10× supérieur aux fusions SSGSS/SSJ4 de base et égal à Bardock Guerrier en Noir SSJ4 ; seul le Kamehameha des Trois Générations renforcé par Chronoa parvient à briser son Chaotic Gigantes.",
    source: "SDBH Ultra God Mission",
  },
  "wiki-char-bardack-xeno": {
    sagaId: "sdbh-xenoverse",
    order: 7,
    name: "Bardock Xeno / Guerrier en Noir (SSJ4 · UGM)",
    formLabel: "Base niveau SSG · SSJ3 = UI Sign · SSJ4 = Demigra Pouvoir du Temps",
    tiedWithPrev: true,
    tieGroupLabel: "Égalité Sommet UGM : Demigra TPU / Bardock SSJ4",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-demigra-tpu",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "SSJ3 = Goku UI Sign · SSJ4 (plus haut multiplicateur Saiyan) égale Demigra Time Power Unleashed",
    justification:
      "Guerrier en Noir d'Ultra God Mission : déjà égal à Goku UI Sign en SSJ3, son passage en Super Saiyan 4 (plus grand multiplicateur Saiyan) le propulse 10× au-dessus des fusions Blue/SSJ4 de base, à égalité directe avec Demigra Time Power Unleashed.",
    source: "SDBH Ultra God Mission",
  },
  "pws-fu-dark-king": {
    sagaId: "sdbh-xenoverse",
    order: 8,
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 2.0,
    gapTargetId: "pws-demigra-tpu",
    gapDirection: "weaker",
    gapConfidence: "certain",
    gapNote: "×5 Dark King Fu (= fusions base) · Domine Beerus mais vaincu par Goku Universal Tree",
    justification:
      "Fu Roi Sombre après absorption complète de Dogi-Dogi (BBM) : 5× supérieur aux fusions Vegetto Blue / Gogeta SSJ4 de base, vaincu uniquement par l'éveil de Goku CC à l'Arbre Universel.",
    source: "SDBH Big Bang Mission",
  },
  "pws-hearts": {
    sagaId: "sdbh-xenoverse",
    order: 9,
    name: "Super Hearts (Fusion Graine de l'Univers · UM)",
    formLabel: "Tueur de Dieux Ultime · ×2 Gogeta Blue base · Vaincu par Gogeta Blue Complet",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 5.0,
    gapTargetId: "pws-fu-dark-king",
    gapDirection: "weaker",
    gapConfidence: "certain",
    gapNote: "×10 Super Hearts (UI Goku) · Éclipse tous les guerriers UM jusqu'à Gogeta Blue Complet",
    justification:
      "Fusionné avec la Graine de l'Univers à la fin de Universe Mission, Hearts surpasse largement Goku UI, Jiren et Hit réunis (niveau fusion Blue/SSJ4), avant d'être pulvérisé par le Divine Kamehameha de Gogeta Blue Complet.",
    source: "SDBH Universe Mission & Meteor Mission",
  },
  "pws-mechikabura": {
    sagaId: "sdbh-xenoverse",
    order: 10,
    name: "Roi Sombre Mechikabura (Pouvoir du Temps Libéré · DBH)",
    formLabel: "Roi du Royaume des Démons · Égal à Xeno Vegetto & Gogeta SSJ4 (DBH)",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 30.0,
    gapTargetId: "pws-gogeta-ssj4-gt",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "DBH Dark King : égal à Xeno Gogeta/Vegetto SSJ4 (= ×30 Gogeta SSJ4 GT) · Scellé par l'Épée de Clé",
    justification:
      "Antagoniste majeur de Dragon Ball Heroes (Arc Dark King) : après avoir retrouvé sa jeunesse et absorbé le Pouvoir du Temps, il égale Xeno Vegetto SSJ4 et Xeno Gogeta SSJ4 (30× Gogeta SSJ4 GT) et n'est scellé que grâce à Trunks Xeno SSG assisté de Chronoa, Demigra et l'Épée de Clé.",
    source: "DBH Dark King Mechikabura (Ch. 14+)",
  },
  "pws-crimson-masked": {
    sagaId: "sdbh-xenoverse",
    order: 11,
    name: "Saiyan au Masque Pourpre (Goku Black Rosé Pleine Puissance · BBM)",
    formLabel: "Super Saiyan Rosé 3 & Rosé Full Power · Surclasse Goku UI & Vegeta Berserk",
    tiedWithPrev: true,
    tieGroupLabel: "Palier Fusions Base / Dark King : Mechikabura / Crimson Masked FP",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-mechikabura",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "Rosé 3 = Vegeta Controlled Berserk / UI Sign · Rosé Full Power ×10 (= niveau fusions base)",
    justification:
      "Goku Black issu d'une chronologie ayant tué 99 Goku : atteint le Rosé 2, le Rosé 3 (égal à Vegeta CC Controlled Berserk et Goku UI Sign) puis le Rosé Full Power (×10, niveau fusion de base), forçant la naissance de Gogeta CC SSBE dans Big Bang Mission.",
    source: "SDBH Big Bang Mission",
  },
  "wiki-var-2576": {
    sagaId: "sdbh-xenoverse",
    order: 12,
    name: "Son Goku CC (Ultra Instinct Maîtrisé · UGM/MM)",
    formLabel: "Plateau BBM → UGM → MM · ×2 UI Sign · Égal à Jiren SDBH & Dark King Demigra base",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 2.5,
    gapTargetId: "pws-mechikabura",
    gapDirection: "weaker",
    gapConfidence: "certain",
    gapNote: "×2 Goku UI Sign / Xeno SSJ4 LB · Égal à Jiren SDBH & Super Hearts (BBM/UGM/MM)",
    justification:
      "Son Goku Capsule Corp en Ultra Instinct Maîtrisé de Big Bang Mission à Meteor Mission : double son UI Sign, égale Jiren SDBH et Super Hearts, et reste constant entre BBM, UGM et MM sans temps mort inter-arcs.",
    source: "SDBH Big Bang Mission · Ultra God Mission · Meteor Mission",
  },
  "pws-goku-xeno": {
    sagaId: "sdbh-xenoverse",
    order: 13,
    name: "Son Goku Xeno (SSJ4 Limit Breaker · BBM/UGM/MM)",
    formLabel: "Patrouille du Temps · ×100 SSJ4 · Égal à Goku CC UI Sign & Vegeta CC Berserk",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.5,
    gapTargetId: "wiki-var-2576",
    gapDirection: "weaker",
    gapConfidence: "certain",
    gapNote: "×100 Xeno Goku SSJ4 (BBM/UGM/MM) · Surclasse Black Janemba · Égal à Vegeta Xeno SSJ4 LB",
    justification:
      "Après avoir reçu le Ki divin de ses alliés, Goku Xeno éveille le Super Saiyan 4 Ultra Full Power Limit Breaker (×100 SSJ4) : terrasse Black Janemba et se maintient au niveau de Goku CC UI Sign et Vegeta CC SSGSS Controlled Berserk jusqu'à Meteor Mission.",
    source: "SDBH Big Bang Mission · Ultra God Mission · Meteor Mission",
  },
  "pws-vegeta-xeno": {
    sagaId: "sdbh-xenoverse",
    order: 14,
    name: "Vegeta Xeno (SSJ4 Limit Breaker · BBM/UGM)",
    formLabel: "Patrouille du Temps · Strictement égal à Son Goku Xeno SSJ4 Limit Breaker",
    tiedWithPrev: true,
    tieGroupLabel: "Égalité SSJ4 Limit Breaker : Goku Xeno / Vegeta Xeno",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-goku-xeno",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "Strictement égal à Goku Xeno SSJ4 Limit Breaker (BBM & UGM)",
    justification:
      "Strictement égal à Son Goku Xeno dans toutes ses formes jusqu'au Super Saiyan 4 Ultra Full Power Limit Breaker, formant avec lui Vegetto Xeno et Gogeta Xeno Limit Breaker.",
    source: "SDBH Big Bang Mission & Ultra God Mission",
  },
  "pws-vegeta-cc": {
    sagaId: "sdbh-xenoverse",
    order: 15,
    name: "Vegeta CC (SSGSS Berserk Maîtrisé · BBM/UGM/MM)",
    formLabel: "Capsule Corp · Ki Maléfique dompté (×100 SSGSS) · Bat Goku Black Rosé 3",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.1,
    gapTargetId: "pws-goku-xeno",
    gapDirection: "weaker",
    gapConfidence: "certain",
    gapNote: "×100 SSGSS (×5 SSBE) · Rivalise avec Goku Black Rosé 3 & Evil Saiyan Thalès (UGM)",
    justification:
      "En domptant le Ki maléfique de Cumber/Thalès dans son Super Saiyan Blue, Vegeta CC atteint le SSGSS Controlled Berserk (×100 SSGSS) : surclasse Goku Black Rosé 2, rivalise avec Rosé 3, Goku UI Sign et Evil Saiyan Thalès (UGM).",
    source: "SDBH Big Bang Mission · Ultra God Mission · Meteor Mission",
  },
  "wiki-char-aeos": {
    sagaId: "sdbh-xenoverse",
    order: 16,
    name: "Aeos (Ancienne Kaïōshin du Temps · Pouvoir du Temps · UGM)",
    formLabel: "Forme Libérée (×1 000 Base) · Comparable à Goku CC Ultra Instinct Signe",
    tiedWithPrev: true,
    tieGroupLabel: "Palier UI Signe / Berserk Maîtrisé / Aeos",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-vegeta-cc",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "UGM : Pouvoir du Temps (×1 000 Base) strictement comparable à Goku CC UI Signe",
    justification:
      "Ancienne Kaïōshin du Temps organisatrice du Super Tournoi Spatio-Temporel : en libérant son Pouvoir du Temps (×1 000 sa base), elle fait jeu égal avec Son Goku CC Ultra Instinct Signe (Ultra God Mission).",
    source: "SDBH Ultra God Mission & Meteor Mission",
  },
  "pws-cumber": {
    sagaId: "sdbh-xenoverse",
    order: 17,
    name: "Cumber (SSJ3 Pleine Puissance Zenkai / Oozaru Doré · UM/BBM)",
    formLabel: "Saiyan Maléfique · Zenkai Senzu (BBM) = Vegeta Berserk · Golden Oozaru force Vegetto KK×20",
    tiedWithPrev: true,
    tieGroupLabel: "Palier UI Signe / Berserk Maîtrisé / Aeos",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-vegeta-cc",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "BBM Ch. 15 : SSJ3 Full Power Zenkai = UI Sign / Controlled Berserk · Golden Oozaru défie Vegetto Blue",
    justification:
      "Antagoniste de la Planète Prison (UM) puis renforcé par un Zenkai grâce au Senzu de Hearts (BBM) : son SSJ3 Pleine Puissance Zenkai égale Goku UI Sign / Vegeta Controlled Berserk, et son Oozaru Doré avait contraint Vegetto Blue au Kaiōken ×20.",
    source: "SDBH Universe Mission & Big Bang Mission (Ch. 15)",
  },
  "wiki-var-2575": {
    sagaId: "sdbh-xenoverse",
    order: 18,
    name: "Son Goku CC (Mission Big Bang · UI Signe)",
    formLabel: "Capsule Corp · Ultra Instinct Signe (×100 SSGSS BBM)",
    tiedWithPrev: true,
    tieGroupLabel: "Palier UI Signe / Berserk Maîtrisé / Aeos",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-vegeta-cc",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "×2 sa version Universe Mission · Égal à Vegeta Controlled Berserk & Aeos Power of Time",
    justification:
      "Progression ×2 entre Universe Mission et Big Bang Mission : en Ultra Instinct Signe, Goku CC égale Vegeta SSGSS Controlled Berserk et Xeno Goku SSJ4 Limit Breaker.",
    source: "SDBH Big Bang Mission",
  },
  "wiki-var-2574": {
    sagaId: "sdbh-xenoverse",
    order: 19,
    name: "Son Goku CC (Nouvelle Guerre Spatio-Temporelle · SSGSS Berserk Maîtrisé)",
    formLabel: "Capsule Corp · SSGSS Berserk Maîtrisé (×100 SSGSS BBM · Égal à UI Signe)",
    tiedWithPrev: true,
    tieGroupLabel: "Palier UI Signe / Berserk Maîtrisé / Aeos",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "wiki-var-2575",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "×100 SSGSS BBM · Égal à UI Signe & Vegeta CC Berserk Maîtrisé (strictement > Gogeta SSJ4 GT)",
    justification:
      "Stade SSGSS Berserk Maîtrisé de Goku CC lors de la Nouvelle Guerre Spatio-Temporelle (BBM) : 100× supérieur à son SSGSS BBM et égal à son Ultra Instinct Signe et à Vegeta CC Berserk Maîtrisé.",
    source: "SDBH Big Bang Mission",
  },
  "wiki-var-2573": {
    sagaId: "sdbh-xenoverse",
    order: 20,
    name: "Son Goku CC (Création de l'Univers · SSGSS BBM)",
    formLabel: "Capsule Corp · Super Saiyan Blue standard (BBM/UGM/MM · ×3 Oméga Shenron GT)",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 3.0,
    gapTargetId: "pws-omega-shenron",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "Pont DBH/SDBH : ×3 Oméga Shenron GT (×2 sa version UM) · Égal à Xeno Goku SSJ4 BBM & Xeno Trunks SSG",
    justification:
      "Forme Super Saiyan Blue de référence de Goku CC dans la seconde moitié de SDBH (BBM → MM), doublée par rapport à Universe Mission (×1,5 Oméga Shenron GT) et égale à Xeno Goku SSJ4 BBM et Xeno Trunks SSG.",
    source: "SDBH Big Bang Mission",
  },
  "pws-trunks-xeno": {
    sagaId: "sdbh-xenoverse",
    order: 21,
    name: "Trunks Xeno (Super Saiyan God · Épée de Clé · DBH/BBM/UGM)",
    formLabel: "Patrouilleur du Temps · SSG Pleine Puissance = Xeno Goku SSJ4 & Goku CC Blue",
    tiedWithPrev: true,
    tieGroupLabel: "Palier SSGSS BBM / SSJ4 Xeno / SSG Trunks Xeno",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "wiki-var-2573",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "Rituel SSG (DBH Dark King) · Reste au niveau de Goku CC Blue & Xeno Goku SSJ4 jusqu'à MM",
    justification:
      "Doté du Super Saiyan God par ses camarades contre Mechikabura (DBH Dark King) et armé de l'Épée de Clé (qui divise par 100 les Dieux Démons Forme 2), Trunks Xeno reste au palier de Goku CC Blue et Xeno Goku SSJ4 jusqu'à Meteor Mission.",
    source: "DBH Dark King · SDBH BBM / UGM / MM",
  },
  "wiki-char-mira": {
    sagaId: "sdbh-xenoverse",
    order: 22,
    name: "Mira (Fusionné avec Towa · DBH/BBM)",
    formLabel: "Post-résurrection (Zenkai ×100) + Absorption de Towa (×1 000)",
    tiedWithPrev: true,
    tieGroupLabel: "Palier SSGSS BBM / SSJ4 Xeno / SSG Trunks Xeno",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "wiki-var-2573",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "DBH & BBM : fusionné à Towa, atteint le palier exact de Xeno Goku SSJ4 & Goku CC Blue",
    justification:
      "Après un Zenkai massif (×100) à sa résurrection puis sa fusion définitive avec Towa (×1 000), Mira égale Xeno Goku SSJ4 dans DBH puis Goku CC SSGSS dans Big Bang Mission.",
    source: "DBH Dark Dragon Balls · SDBH Big Bang Mission",
  },
  "wiki-var-2570": {
    sagaId: "sdbh-xenoverse",
    order: 23,
    name: "Son Goku CC (Planète Prison · SSGSS · UM)",
    formLabel: "Capsule Corp · Début Universe Mission (×0,5 sa version BBM)",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 2.0,
    gapTargetId: "wiki-var-2573",
    gapDirection: "weaker",
    gapConfidence: "certain",
    gapNote: "Moitié de Goku CC SSGSS BBM (progression ×2 entre Universe Mission et Big Bang Mission)",
    justification:
      "Son Goku CC au début de Universe Mission (Planète Prison), post-Broly et avant son entraînement avec le Grand Prêtre et son passage ×2 dans Big Bang Mission.",
    source: "SDBH Universe Mission (Planète Prison)",
  },
  "wiki-var-2569": {
    sagaId: "sdbh-xenoverse",
    order: 24,
    name: "Son Goku Xeno (Planète Prison · SSJ4 · UM)",
    formLabel: "Patrouille du Temps · Post-Mechikabura · Égal à Goku CC SSGSS (UM) & > Oméga Shenron GT",
    tiedWithPrev: true,
    tieGroupLabel: "Égalité Planète Prison : Goku CC Blue / Goku Xeno SSJ4",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "wiki-var-2570",
    gapDirection: "stronger",
    gapConfidence: "certain",
    gapNote: "DBH : Xeno Goku SSJ4 dépasse déjà Oméga Shenron GT · Égal à Goku CC Blue (Planète Prison)",
    justification:
      "Son Goku Xeno en Super Saiyan 4 lors de l'arc Planète Prison (renforcé après Mechikabura) : fait jeu égal avec Son Goku CC Super Saiyan Blue et surpasse déjà Oméga Shenron de Dragon Ball GT.",
    source: "DBH Dark King · SDBH Universe Mission",
  },
  "wiki-char-sealas": {
    sagaId: "sdbh-xenoverse",
    order: 25,
    name: "Sealas (Forme Ultime · World Mission)",
    formLabel: "Premier Patrouilleur du Temps renégat · Rivalise avec les héros SDBH",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.2,
    gapTargetId: "wiki-var-2569",
    gapDirection: "weaker",
    gapConfidence: "probable",
    gapNote: "Antagoniste majeur de SDBH World Mission · Combattu par Beat & la Patrouille du Temps",
    justification:
      "Ancien premier Patrouilleur du Temps créé par Toyotarō pour Super Dragon Ball Heroes: World Mission ; sa forme ultime menace de réécrire l'ensemble des lignes temporelles.",
    source: "Super Dragon Ball Heroes: World Mission",
  },
  "wiki-char-beat": {
    sagaId: "sdbh-xenoverse",
    order: 26,
    name: "Beat (Héros SDBH · Super Saiyan Blue / UI)",
    formLabel: "Descendant de Goku · Vainqueur de Sealas (World Mission)",
    tiedWithPrev: true,
    tieGroupLabel: "Duel World Mission : Sealas / Beat",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "wiki-char-sealas",
    gapDirection: "stronger",
    gapConfidence: "probable",
    gapNote: "Protagoniste de SDBH World Mission · Triomphe de Sealas avec la Patrouille du Temps",
    justification:
      "Avatar héroïque de Super Dragon Ball Heroes et descendant lointain de Goku : maîtrise le Super Saiyan Blue et l'Ultra Instinct pour vaincre Sealas dans World Mission.",
    source: "Super Dragon Ball Heroes · World Mission",
  },
  "wiki-char-kaio-shin-du-temps": {
    sagaId: "sdbh-xenoverse",
    order: 27,
    name: "Chronoa (Kaïōshin du Temps · Pouvoir du Temps Libéré · UGM)",
    formLabel: "Gardienne du Nid du Temps · ×1 000 Base = Aeos Base & Dieux Démons Forme 2",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 10.0,
    gapTargetId: "wiki-var-2573",
    gapDirection: "weaker",
    gapConfidence: "certain",
    gapNote: "UGM : Pouvoir du Temps Libéré (÷10 Goku CC Blue) = Aeos Base = Dieux Démons Forme 2",
    justification:
      "Gardienne de l'Histoire et chef de la Patrouille du Temps : en libérant son Pouvoir du Temps dans Ultra God Mission (×1 000 sa base), elle atteint le palier d'Aeos Base et des Dieux Démons Forme 2, et amplifie le Kamehameha des Trois Générations final.",
    source: "DBH Dark Demon Realm · SDBH Ultra God Mission",
  },
  "wiki-char-towa": {
    sagaId: "sdbh-xenoverse",
    order: 28,
    name: "Towa (Dieu Démon Forme 2 · DBH/BBM)",
    formLabel: "Scientifique du Royaume des Démons · ÷10 Dieux Démons Forme 2 majeurs",
    tierId: "1-C",
    officialPowerNote: null,
    gapOverNext: 10.0,
    gapTargetId: "wiki-char-kaio-shin-du-temps",
    gapDirection: "weaker",
    gapConfidence: "certain",
    gapNote: "BBM : Demon God Form 2 = Roberu Demon God = ÷10 Chronoa Power of Time & Dabra/Gravy Forme 2",
    justification:
      "Sœur de Dabra et stratège du Royaume des Démons : sa forme Dieu Démon niveau 2 (DBH/BBM) reste 10× inférieure à Dabra/Gravy/Chamel Dieu Démon Forme 2 mais lui permet de fusionner avec Mira pour atteindre le palier SSJ4/Blue.",
    source: "DBH Dark King · SDBH Big Bang Mission",
  },
  // Non-SDBH video-game entries placed coherently at their actual DBS-comparable combat tier!
  "wiki-char-shallet": {
    sagaId: "sdbh-xenoverse",
    order: 29,
    name: "Shallet (Fusion Shallot + Giblet SSG · DB Legends)",
    formLabel: "Fusion Métamol Super Saiyan God · Dragon Ball Legends",
    tierId: "Low 1-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-gogeta-blue",
    gapDirection: "stronger",
    gapConfidence: "probable",
    gapNote: "Fusion Métamol de deux Saiyans Divins antiques (DB Legends) · Palier Gogeta Blue DBS",
    justification:
      "Fusion Métamol des frères jumeaux Saiyans antiques Shallot et Giblet en Super Saiyan God dans Dragon Ball Legends : surclasse les antagonistes de niveau dieu du Tournoi du Temps.",
    source: "Dragon Ball Legends (Histoire principale)",
  },
  "pws-giblet": {
    sagaId: "sdbh-xenoverse",
    order: 30,
    name: "Giblet (Super Saiyan God · Ki Sombre · DB Legends)",
    formLabel: "Frère jumeau de Shallot · Saiyan antique maîtrisant le Ki Sombre",
    tierId: "2-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-goku-ssjb-broly",
    gapDirection: "stronger",
    gapConfidence: "probable",
    gapNote: "Rivalise avec Shallot SSG/SSB dans DB Legends · Palier Goku SSB post-TdP",
    justification:
      "Saiyan antique de Dragon Ball Legends ayant maîtrisé le Super Saiyan God et le Ki Sombre avant de s'allier à son frère Shallot pour former Shallet.",
    source: "Dragon Ball Legends (Histoire principale)",
  },
  "pws-c21-majin": {
    sagaId: "sdbh-xenoverse",
    order: 31,
    name: "C-21 (Forme Majin · Mal Pur · FighterZ)",
    formLabel: "Cellules de Majin Buu, Freezer, Cell & Saiyans · Dragon Ball FighterZ",
    tierId: "2-C",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-goku-ssjb-rf",
    gapDirection: "stronger",
    gapConfidence: "probable",
    gapNote: "FighterZ (ère post-RF / pré-TdP) · Affronte les guerriers affaiblis par les ondes et requiert un Genki Dama",
    justification:
      "Bio-androïde créée par le Dr. Gero (modélisée d'après Vomi) intégrant des cellules de Majin Buu et des plus puissants guerriers : sous sa forme Mal Pur (après absorption de Cell), elle nécessite l'alliance des héros et un Genki Dama dans Dragon Ball FighterZ.",
    source: "Dragon Ball FighterZ",
  },
  "wiki-char-gohan-black": {
    sagaId: "sdbh-xenoverse",
    order: 32,
    name: "Gohan Black (What-If · Sparking! ZERO)",
    formLabel: "Zamasu dans le corps de Son Gohan Ultime · Dragon Ball: Sparking! ZERO",
    tierId: "2-C",
    officialPowerNote: null,
    gapOverNext: 1.15,
    gapTargetId: "pws-goku-black-rose",
    gapDirection: "stronger",
    gapConfidence: "probable",
    gapNote: "What-If Sparking! ZERO : potentiel de Gohan Ultime exploité par Zamasu > Goku Black Rosé",
    justification:
      "Scénario alternatif de Dragon Ball: Sparking! ZERO dans lequel Zamasu s'empare du corps de Son Gohan après son éveil en Super Hero / pré-TdP, surpassant Goku Black Rosé.",
    source: "Dragon Ball: Sparking! ZERO",
  },
  // Duplicate hidden entry (covered by wiki-transfo-20 with custom portrait at #7)
  "pws-goku-cc": {
    sagaId: "sdbh-xenoverse",
    order: 900,
    hidden: true,
    tierId: "1-C",
    officialPowerNote: null,
    justification: "Doublon de wiki-transfo-20 (Son Goku CC Arbre de l'Univers, #7 global).",
    source: "SDBH",
  },
  // Hidden minor SDBH / DB Fusions / DB Online / Red Pants fodder (58 entries preserved hidden)
  "wiki-transfo-25": { sagaId: "sdbh-xenoverse", order: 901, hidden: true, tierId: "3-A", officialPowerNote: null, justification: "Transformation Namek aux Yeux Rouges (DB Online / Heroes).", source: "DBH / DBO" },
  "wiki-char-den-goku": { sagaId: "sdbh-xenoverse", order: 902, hidden: true, tierId: "3-A", officialPowerNote: null, justification: "Fusion what-if mineure (DB Fusions).", source: "DB Fusions" },
  "wiki-char-fooler": { sagaId: "sdbh-xenoverse", order: 903, hidden: true, tierId: "3-A", officialPowerNote: null, justification: "Fusion what-if Freezer + Cooler (DB Fusions).", source: "DB Fusions" },
  "wiki-char-psycho-freezer": { sagaId: "sdbh-xenoverse", order: 904, hidden: true, tierId: "3-A", officialPowerNote: null, justification: "Variante mineure de jeu vidéo.", source: "Jeux DB" },
  "wiki-char-baby-hatchiyack": { sagaId: "sdbh-xenoverse", order: 905, hidden: true, tierId: "High 3-A", officialPowerNote: null, justification: "Carte promotionnelle what-if (DBH).", source: "DBH" },
  "wiki-char-phantom-tullece": { sagaId: "sdbh-xenoverse", order: 906, hidden: true, tierId: "5-A", officialPowerNote: null, justification: "Fantôme secondaire de jeu vidéo.", source: "Jeux DB" },
  "wiki-char-ackmans-de-la-malchance": { sagaId: "sdbh-xenoverse", order: 907, hidden: true, tierId: "8-C", officialPowerNote: null, justification: "Ennemi générique mineur (DB Online).", source: "DB Online" },
  "wiki-char-ackmans-supers": { sagaId: "sdbh-xenoverse", order: 908, hidden: true, tierId: "8-C", officialPowerNote: null, justification: "Ennemi générique mineur (DB Online).", source: "DB Online" },
  "wiki-char-ahms": { sagaId: "sdbh-xenoverse", order: 909, hidden: true, tierId: "2-A", officialPowerNote: null, justification: "Création de Sealas (SDBH World Mission).", source: "SDBH World Mission" },
  "wiki-char-baby-janenba": { sagaId: "sdbh-xenoverse", order: 910, hidden: true, tierId: "2-C", officialPowerNote: null, justification: "Carte what-if DBH (Baby + Janemba).", source: "DBH" },
  "wiki-char-belettes": { sagaId: "sdbh-xenoverse", order: 911, hidden: true, tierId: "10-B", officialPowerNote: null, justification: "Faune générique mineure (DB Online).", source: "DB Online" },
  "wiki-char-bongos": { sagaId: "sdbh-xenoverse", order: 912, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "Créature mineure (DB Online).", source: "DB Online" },
  "wiki-char-c-1617": { sagaId: "sdbh-xenoverse", order: 913, hidden: true, tierId: "3-A", officialPowerNote: null, justification: "EX-Fusion mineure (DB Fusions).", source: "DB Fusions" },
  "wiki-char-chocolay": { sagaId: "sdbh-xenoverse", order: 914, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "PNJ mineur (DB Fusions).", source: "DB Fusions" },
  "wiki-char-chat-blanc-de-l-espace": { sagaId: "sdbh-xenoverse", order: 915, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "PNJ mineur de jeu vidéo.", source: "Jeux DB" },
  "wiki-char-colohan": { sagaId: "sdbh-xenoverse", order: 916, hidden: true, tierId: "3-A", officialPowerNote: null, justification: "EX-Fusion mineure (DB Fusions).", source: "DB Fusions" },
  "wiki-char-dr-auto": { sagaId: "sdbh-xenoverse", order: 917, hidden: true, tierId: "10-B", officialPowerNote: null, justification: "PNJ mineur non-combattant.", source: "Jeux DB" },
  "wiki-char-dragons-nameks": { sagaId: "sdbh-xenoverse", order: 918, hidden: true, tierId: "5-B", officialPowerNote: null, justification: "Classe générique (DB Online).", source: "DB Online" },
  "wiki-char-ex-piririn": { sagaId: "sdbh-xenoverse", order: 919, hidden: true, tierId: "3-A", officialPowerNote: null, justification: "EX-Fusion mineure (DB Fusions).", source: "DB Fusions" },
  "wiki-char-gamelan": { sagaId: "sdbh-xenoverse", order: 920, hidden: true, tierId: "5-B", officialPowerNote: null, justification: "PNJ mineur (DB Online).", source: "DB Online" },
  "wiki-char-gotan": { sagaId: "sdbh-xenoverse", order: 921, hidden: true, tierId: "3-A", officialPowerNote: null, justification: "Fusion gag Goku + Mr. Satan (Budokai 2).", source: "DBZ Budokai 2" },
  "wiki-char-gohanks-futur": { sagaId: "sdbh-xenoverse", order: 922, hidden: true, tierId: "2-A", officialPowerNote: null, justification: "Fusion what-if (DBH / DB Fusions).", source: "DBH" },
  "wiki-char-july": { sagaId: "sdbh-xenoverse", order: 923, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "PNJ mineur (DB Online).", source: "DB Online" },
  "wiki-char-karoly-black": { sagaId: "sdbh-xenoverse", order: 924, hidden: true, tierId: "2-C", officialPowerNote: null, justification: "EX-Fusion mineure (DB Fusions).", source: "DB Fusions" },
  "wiki-char-kettleens-et-bowleens": { sagaId: "sdbh-xenoverse", order: 925, hidden: true, tierId: "10-B", officialPowerNote: null, justification: "Espèce secondaire mineure.", source: "Jeux DB" },
  "wiki-char-mixaileens": { sagaId: "sdbh-xenoverse", order: 926, hidden: true, tierId: "10-B", officialPowerNote: null, justification: "Espèce secondaire mineure.", source: "Jeux DB" },
  "wiki-char-mr-poko-poko": { sagaId: "sdbh-xenoverse", order: 927, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "PNJ mineur (DB Online).", source: "DB Online" },
  "wiki-char-mr-toto": { sagaId: "sdbh-xenoverse", order: 928, hidden: true, tierId: "10-B", officialPowerNote: null, justification: "PNJ mineur (DB Online).", source: "DB Online" },
  "wiki-char-namek-noir-dissolu": { sagaId: "sdbh-xenoverse", order: 929, hidden: true, tierId: "5-B", officialPowerNote: null, justification: "Ennemi générique (DB Online).", source: "DB Online" },
  "wiki-char-nimu": { sagaId: "sdbh-xenoverse", order: 930, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "PNJ mineur (DB Online).", source: "DB Online" },
  "wiki-char-narak": { sagaId: "sdbh-xenoverse", order: 931, hidden: true, tierId: "5-B", officialPowerNote: null, justification: "PNJ mineur (DB Online).", source: "DB Online" },
  "wiki-char-n-76": { sagaId: "sdbh-xenoverse", order: 932, hidden: true, tierId: "5-B", officialPowerNote: null, justification: "PNJ mineur (DB Online).", source: "DB Online" },
  "wiki-char-paella": { sagaId: "sdbh-xenoverse", order: 933, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "Ennemi mineur (DB Online).", source: "DB Online" },
  "wiki-char-piccohan": { sagaId: "sdbh-xenoverse", order: 934, hidden: true, tierId: "3-A", officialPowerNote: null, justification: "EX-Fusion mineure (DB Fusions).", source: "DB Fusions" },
  "wiki-char-pinich": { sagaId: "sdbh-xenoverse", order: 935, hidden: true, tierId: "3-A", officialPowerNote: null, justification: "Rival secondaire (DB Fusions).", source: "DB Fusions" },
  "wiki-char-pollans": { sagaId: "sdbh-xenoverse", order: 936, hidden: true, tierId: "10-B", officialPowerNote: null, justification: "Espèce secondaire mineure.", source: "Jeux DB" },
  "wiki-char-rigll": { sagaId: "sdbh-xenoverse", order: 937, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "PNJ mineur de jeu vidéo.", source: "Jeux DB" },
  "wiki-char-saibaiman-piquant": { sagaId: "sdbh-xenoverse", order: 938, hidden: true, tierId: "5-C", officialPowerNote: null, justification: "Variante générique Saibaiman (DB Online).", source: "DB Online" },
  "wiki-char-regineens": { sagaId: "sdbh-xenoverse", order: 939, hidden: true, tierId: "10-B", officialPowerNote: null, justification: "Espèce secondaire mineure.", source: "Jeux DB" },
  "wiki-char-seeker": { sagaId: "sdbh-xenoverse", order: 940, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "PNJ mineur (DB Online).", source: "DB Online" },
  "wiki-char-sergent-backhand": { sagaId: "sdbh-xenoverse", order: 941, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "Sbire Red Pants (DB Online).", source: "DB Online" },
  "wiki-char-soldat-chauve-souris-du-red-pants": { sagaId: "sdbh-xenoverse", order: 942, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "Soldat générique Red Pants (DB Online).", source: "DB Online" },
  "wiki-char-soldats-cochons-du-red-pants": { sagaId: "sdbh-xenoverse", order: 943, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "Soldat générique Red Pants (DB Online).", source: "DB Online" },
  "wiki-char-soldats-buffles-du-red-pants": { sagaId: "sdbh-xenoverse", order: 944, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "Soldat générique Red Pants (DB Online).", source: "DB Online" },
  "wiki-char-soldats-rats-du-red-pants": { sagaId: "sdbh-xenoverse", order: 945, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "Soldat générique Red Pants (DB Online).", source: "DB Online" },
  "wiki-char-soldats-morses-phoques-du-red-pants": { sagaId: "sdbh-xenoverse", order: 946, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "Soldat générique Red Pants (DB Online).", source: "DB Online" },
  "wiki-char-soldats-sangliers-du-red-pants": { sagaId: "sdbh-xenoverse", order: 947, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "Soldat générique Red Pants (DB Online).", source: "DB Online" },
  "wiki-char-soldats-pandas-du-red-pants": { sagaId: "sdbh-xenoverse", order: 948, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "Soldat générique Red Pants (DB Online).", source: "DB Online" },
  "wiki-char-soldats-nameks-des-time-breakers": { sagaId: "sdbh-xenoverse", order: 949, hidden: true, tierId: "5-B", officialPowerNote: null, justification: "Troupes génériques Time Breakers (DB Online).", source: "DB Online" },
  "wiki-char-tama-chan": { sagaId: "sdbh-xenoverse", order: 950, hidden: true, tierId: "10-B", officialPowerNote: null, justification: "PNJ guide non-combattante.", source: "Jeux DB" },
  "wiki-char-towale": { sagaId: "sdbh-xenoverse", order: 951, hidden: true, tierId: "2-A", officialPowerNote: null, justification: "EX-Fusion mineure Towa + Aralé (DB Fusions).", source: "DB Fusions" },
  "wiki-char-vagabond-du-camp": { sagaId: "sdbh-xenoverse", order: 952, hidden: true, tierId: "9-B", officialPowerNote: null, justification: "PNJ mineur (DB Online).", source: "DB Online" },
  "wiki-char-yang-yang": { sagaId: "sdbh-xenoverse", order: 953, hidden: true, tierId: "10-B", officialPowerNote: null, justification: "PNJ mineur (DB Online).", source: "DB Online" },
  "wiki-char-oren": { sagaId: "sdbh-xenoverse", order: 954, hidden: true, tierId: "2-A", officialPowerNote: null, justification: "Néo-Tsuful secondaire de SDBH Universe Mission (absorbé dans Kamioren).", source: "SDBH Universe Mission" },
  "wiki-char-elite-majin": { sagaId: "sdbh-xenoverse", order: 955, hidden: true, tierId: "3-A", officialPowerNote: null, justification: "Classe générique Majin (DB Online).", source: "DB Online" },
  "wiki-char-combattantes-de-l-armee-de-freezer": { sagaId: "sdbh-xenoverse", order: 956, hidden: true, tierId: "5-C", officialPowerNote: null, justification: "Soldates génériques de l'Armée de Freezer.", source: "Jeux DB" },

  // =========================================================================
  // 2. HORS-SÉRIE (cohérence globale : Neko Majin Z, Kreeza, Ackman)
  // =========================================================================
  "wiki-char-neko-majin-z": {
    sagaId: "hors-serie",
    order: 1,
    name: "Neko Majin Z (Super Neko Majin)",
    formLabel: "Disciple de Goku post-Buu · Domine Kreeza & échange avec Vegeta SSJ",
    tierId: "3-A",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-goku-ssj-cell",
    gapDirection: "stronger",
    gapConfidence: "pas-trop-sur",
    gapNote: "Manga parodique de Toriyama (post-Buu) : écrase Kreeza et rivalise avec Vegeta SSJ",
    justification:
      "Disciple félin de Son Goku dans le manga parodique Neko Majin d'Akira Toriyama : surclasse aisément Kreeza (fils de Freezer) grâce à son Super Neko Majin et tient tête à Vegeta Super Saiyan.",
    source: "Manga Neko Majin (Akira Toriyama)",
  },
  "wiki-char-kreeza": {
    sagaId: "hors-serie",
    order: 2,
    name: "Kreeza (Kuriza · Forme Finale)",
    formLabel: "Fils de Freezer · Manga Neko Majin",
    tierId: "3-A",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-freezer-100",
    gapDirection: "stronger",
    gapConfidence: "pas-trop-sur",
    gapNote: "Comparable à Freezer Namek 100 % · Dominé par Super Neko Majin Z",
    justification:
      "Fils de Freezer créé par Akira Toriyama dans Neko Majin : dispose d'une forme finale puissante comparable à son père sur Namek mais est facilement dépassé par Super Neko Majin Z.",
    source: "Manga Neko Majin (Akira Toriyama)",
  },
  "wiki-char-ackman-go-go-ackman": {
    sagaId: "hors-serie",
    order: 3,
    name: "Ackman (Go! Go! Ackman)",
    formLabel: "Enfant démon · Manga d'Akira Toriyama",
    tierId: "8-C",
    officialPowerNote: null,
    gapOverNext: 2.0,
    gapTargetId: "wiki-var-2109",
    gapDirection: "stronger",
    gapConfidence: "speculatif",
    gapNote: "Démon surhumain (bâtiment/ville) · Comparable au tout début de Dragon Ball Classique",
    justification:
      "Protagoniste démoniaque du manga court Go! Go! Ackman d'Akira Toriyama, doté d'une force surhumaine et d'armes explosives.",
    source: "Manga Go! Go! Ackman (Akira Toriyama)",
  },
  "wiki-char-narrateur": {
    sagaId: "hors-serie",
    order: 901,
    hidden: true,
    tierId: "10-B",
    officialPowerNote: null,
    justification: "Voix narrative hors-diégèse (non-combattant).",
    source: "Dragon Ball",
  },

  // =========================================================================
  // 3. CORRECTIFS D'ANCRES SAIYAN / NAMEK & FILM 1 GARLIC JR.
  // =========================================================================
  "pws-super-garlic-jr": {
    sagaId: "saiyan",
    order: 50,
    name: "Super Garlic Jr. (Forme Géante · Film 1)",
    formLabel: "Chronologie principale DBFR (pré-Raditz) · ×2 sa forme de base",
    tierId: "Low 5-B",
    officialPowerNote: null,
    gapOverNext: 1.73,
    gapTargetId: "pws-goku-raditz",
    gapDirection: "stronger",
    gapConfidence: "tres-probable",
    gapNote: "Film 1 (pré-Raditz) : surpasse Goku (416) et Piccolo (408) seuls, peine face au duo combiné",
    justification:
      "Chronologie principale DBFR (juste avant l'arrivée de Raditz) : immortel et transformé en géant (×2 sa forme de base), Garlic Jr. surclasse individuellement Goku (416 BP) et Piccolo (408 BP), avant de céder face à leur duo et à la colère de Gohan (1 307 BP).",
    source: "Film DBZ n°1 (À la poursuite de Garlic)",
  },
  "wiki-var-2404": {
    sagaId: "saiyan",
    order: 55,
    name: "Garlic Jr. (Base · Film 1)",
    formLabel: "Chronologie principale DBFR · Supérieur à Dieu (Kami-sama)",
    tierId: "Low 5-B",
    officialPowerNote: null,
    gapOverNext: 1.15,
    gapTargetId: "pws-goku-raditz",
    gapDirection: "weaker",
    gapConfidence: "tres-probable",
    gapNote: "Film 1 : domine Kami-sama (220 BP) mais inférieur à Goku (416) et Piccolo (408) avant transformation",
    justification:
      "Fils de Garlic aspirant au trône de Dieu : en forme normale il domine Kami-sama, puis double sa puissance en Forme Géante face à Goku et Piccolo (Film DBZ n°1).",
    source: "Film DBZ n°1 (À la poursuite de Garlic)",
  },
  "wiki-char-roi-vegeta": {
    sagaId: "saiyan",
    order: 20,
    name: "Roi Vegeta (Père de Vegeta)",
    formLabel: "Saiyan le plus puissant avant la destruction de la planète Vegeta (Daizenshuu 7)",
    tierId: "High 5-A",
    officialPowerNote: null,
    gapOverNext: 1.3,
    gapTargetId: "wiki-char-bardock",
    gapDirection: "stronger",
    gapConfidence: "tres-probable",
    gapNote: "Daizenshuu 7 : Saiyan le plus fort avant l'anéantissement de la planète Vegeta (> Bardock ~10k)",
    justification:
      "Souverain du peuple Saiyan désigné par le Daizenshuu 7 comme le plus puissant Saiyan avant la destruction de la planète Vegeta, surpassant Bardock (~10 000 BP) avant d'être tué en un coup par Freezer 1ère Forme.",
    source: "Daizenshuu 7 · Anime DBZ · Film Broly",
  },
  "pws-goku-kk3-saiyan": {
    sagaId: "saiyan",
    order: 4,
    tierId: "High 5-A",
    officialPowerNote: "24 000+ BP (8 000+ × 3 · Manga T.20)",
    justification:
      "Kaiōken ×3 poussant Goku au-delà des 18 000 BP de Vegeta pour dominer le combat sur Terre avant le canon Garric.",
    source: "Manga DB T.20 · Daizenshuu 7",
  },
  "pws-krilin-raditz": {
    sagaId: "saiyan",
    order: 60,
    tierId: "5-C",
    officialPowerNote: "206 BP (Scouter de Bulma · Manga T.18 Ch. 209)",
    justification:
      "Puissance officielle mesurée par Bulma sur le détecteur de Raditz au début de l'arc Saiyan (supérieure aux 139 BP de Tortue Géniale).",
    source: "Manga DB T.18 Ch. 209 · Daizenshuu 7",
  },
  "pws-freezer-form3": {
    sagaId: "namek",
    order: 6,
    tierId: "3-A",
    officialPowerNote: null,
    gapOverNext: 2.0,
    gapTargetId: "pws-freezer-form2",
    gapDirection: "stronger",
    gapConfidence: "tres-probable",
    gapNote: "×2 sa 2ème Forme (> 1M BP) · Surclasse Piccolo fusionné avec Nail avant la Forme Finale",
    justification:
      "Troisième forme de Freezer sur Namek : double sa puissance de 2ème forme (> 1 000 000 BP) et domine nettement Piccolo (fusionné avec Nail) avant de passer en Forme Finale (Manga T.25-26).",
    source: "Manga DB T.25-26 Ch. 302-304",
  },
  "pws-gohan-namek-200k": {
    sagaId: "namek",
    order: 13,
    tierId: "Low 4-C",
    officialPowerNote: "200 000 BP (V-Jump)",
    justification:
      "Après le Zenkai post-Recoome, Gohan rivalise brièvement avec Freezer 2ème Forme dans un accès de rage.",
    source: "Manga DB T.25 · V-Jump",
  },
  "wiki-var-2325": {
    sagaId: "namek",
    order: 32,
    name: "Guldo (Commando Ginyu)",
    formLabel: "Télékinésie & arrêt du temps · Membre le plus faible du Commando",
    tierId: "5-B",
    officialPowerNote: null,
    gapOverNext: 1.3,
    gapTargetId: "pws-krilin-namek-13k",
    gapDirection: "weaker",
    gapConfidence: "certain",
    gapNote: "Inférieur à Gohan (14k+) et Krilin (13k+) sur Namek · Compense par son arrêt du temps",
    justification:
      "Membre le moins puissant physiquement du Commando Ginyu (inférieur à Krilin 13 000+ et Gohan 14 000+ en force brute), qui compense grâce à son pouvoir psychique d'arrêt du temps avant d'être décapité par Vegeta (Manga T.23).",
    source: "Manga DB T.23 Ch. 273-274",
  },
  "wiki-char-apple": {
    sagaId: "namek",
    order: 33,
    name: "Apple (Soldat de Freezer · Namek)",
    formLabel: "Soldat de rang standard · Surveillant de Vegeta en cuve",
    tierId: "Low 5-B",
    officialPowerNote: null,
    gapOverNext: 1.0,
    gapTargetId: "pws-raditz",
    gapDirection: "stronger",
    gapConfidence: "probable",
    gapNote: "Soldat ordinaire de l'Armée de Freezer (~1 500 BP), tué instantanément par Vegeta au réveil",
    justification:
      "Soldat standard de l'Armée de Freezer chargé de surveiller Vegeta dans la cuve médicale sur Namek ; éliminé en un instant par Vegeta dès son rétablissement (Manga T.22).",
    source: "Manga DB T.22 Ch. 263",
  },
};
