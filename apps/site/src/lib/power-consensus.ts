// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { assetUrl } from "@/lib/assets";

export type PowerConsensusEra = "divin" | "dbs" | "daima" | "dbz_buu" | "dbz_classic";

export interface PowerConsensusEntry {
  id: string;
  rank: number;
  tier: "S+" | "S" | "A" | "B" | "C" | "D";
  era: PowerConsensusEra;
  name: string;
  formLabel: string;
  wikiSlug: string;
  variantHint?: string;
  /** Official Dokkan Battle / DB Legends artwork used as temporary visual when wiki portrait/form is missing */
  tempGameArtUrl: string;
  tempGameArtLabel: "Dokkan Battle" | "DB Legends";
  /** Prefer temp game art when the form (e.g. Gohan Beast, Goku SSJ4 Daima) has no dedicated wiki portrait yet */
  preferTempGameArt?: boolean;
  officialPowerNote?: string;
  justification: string;
  source: string;
}

export interface ResolvedPowerConsensusEntry extends PowerConsensusEntry {
  imageUrl: string;
  fallbackImageUrl: string;
  imageOrigin: "wiki" | "dokkan" | "legends";
  wikiTitle: string | null;
}

export interface PowerConsensusTierMeta {
  id: PowerConsensusEntry["tier"];
  title: string;
  subtitle: string;
  accent: string;
  badgeCls: string;
}

export const POWER_CONSENSUS_TIERS: readonly PowerConsensusTierMeta[] = [
  {
    id: "S+",
    title: "Strate S+ · Sommet Cosmique & Divinités",
    subtitle: "Entités multiverselles, Anges et Dieux de la Destruction au sommet absolu de la hiérarchie",
    accent: "from-amber-400/25 via-yellow-500/10 to-transparent border-amber-400/40",
    badgeCls: "bg-amber-400 text-black",
  },
  {
    id: "S",
    title: "Strate S · Sommet Mortel Actuel (DBS : Granola · Super Hero · Broly)",
    subtitle: "Les mortels et fusions au niveau divin établis dans le manga DBS et les films supervisés",
    accent: "from-cyan-400/20 via-sky-500/10 to-transparent border-cyan-400/35",
    badgeCls: "bg-cyan-400 text-black",
  },
  {
    id: "A",
    title: "Strate A · Champions Multiversels & Menaces Majeures DBS",
    subtitle: "Tournoi du Pouvoir, Arc Moro et Arc Goku Black",
    accent: "from-purple-400/20 via-fuchsia-500/10 to-transparent border-purple-400/35",
    badgeCls: "bg-purple-400 text-black",
  },
  {
    id: "B",
    title: "Strate B · Ère Dragon Ball Daima (Royaume des Démons)",
    subtitle: "Hiérarchie canonique post-Majin Buu / pré-Battle of Gods (supervision Akira Toriyama)",
    accent: "from-rose-400/20 via-orange-500/10 to-transparent border-rose-400/35",
    badgeCls: "bg-rose-400 text-black",
  },
  {
    id: "C",
    title: "Strate C · Sommet du Manga Original (Saga Majin Buu — Tomes 36 à 42)",
    subtitle: "Consensus strict manga original : Vegetto > Gohan Ultime > Super Buu > Goku SSJ3 / Kid Buu",
    accent: "from-orange-400/20 via-amber-500/10 to-transparent border-orange-400/35",
    badgeCls: "bg-orange-400 text-black",
  },
  {
    id: "D",
    title: "Strate D · Paliers Historiques (Cell · Namek · Dragon Ball Classique)",
    subtitle: "Repères chiffrés officiels du Daizenshuu 7 et jalons majeurs du manga original",
    accent: "from-emerald-400/20 via-teal-500/10 to-transparent border-emerald-400/35",
    badgeCls: "bg-emerald-400 text-black",
  },
] as const;

export const POWER_CONSENSUS_ENTRIES: readonly PowerConsensusEntry[] = [
  // ── S+ : DIVINITÉS SUPRÊMES ──
  {
    id: "pws-zeno",
    rank: 1,
    tier: "S+",
    era: "divin",
    name: "Zen'ō",
    formLabel: "Roi de Tout",
    wikiSlug: "zen-o",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1019360_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    justification:
      "Autorité suprême du multivers : peut effacer instantanément des univers entiers et des entités immortelles (Zamasu Infini).",
    source: "Manga Dragon Ball Super, Chapitre 26",
  },
  {
    id: "pws-grand-pretre",
    rank: 2,
    tier: "S+",
    era: "divin",
    name: "Grand Prêtre (Daishinkan)",
    formLabel: "Père des Anges",
    wikiSlug: "grand-pretre",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0732_Whis_732.webp",
    tempGameArtLabel: "DB Legends",
    justification:
      "Whis affirme explicitement que le Grand Prêtre possède une puissance de combat bien supérieure à la sienne (Top 5 de tous les univers).",
    source: "Manga Dragon Ball Super, Chapitre 18",
  },
  {
    id: "pws-whis",
    rank: 3,
    tier: "S+",
    era: "divin",
    name: "Whis & Vados",
    formLabel: "Anges Guides · Ultra Instinct permanent",
    wikiSlug: "whis",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0732_Whis_732.webp",
    tempGameArtLabel: "DB Legends",
    justification:
      "Maîtres des Dieux de la Destruction en état d'Ultra Instinct perpétuel ; Whis neutralise Beerus d'un seul coup.",
    source: "Dragon Ball Z : Battle of Gods · Manga DBS",
  },
  {
    id: "pws-beerus",
    rank: 4,
    tier: "S+",
    era: "divin",
    name: "Beerus",
    formLabel: "Dieu de la Destruction (Univers 7)",
    wikiSlug: "bills",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0616_Beerus_616.webp",
    tempGameArtLabel: "DB Legends",
    justification:
      "Reste la cible inatteinte de Goku et Vegeta dans le manga DBS ; domine facilement Vegeta Blue Évolué et enseigne l'Ultra Ego.",
    source: "Manga Dragon Ball Super, Chapitres 27, 69 et 103",
  },

  // ── S : SOMMET MORTEL ACTUEL (DBS) ──
  {
    id: "pws-black-freezer",
    rank: 5,
    tier: "S",
    era: "dbs",
    name: "Black Freezer",
    formLabel: "10 ans en Salle dimensionnelle",
    wikiSlug: "freezer",
    variantHint: "black",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1024510_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Élimine Gas d'un coup puis met K.O. simultanément Goku (True Ultra Instinct) et Vegeta (Ultra Ego) en pleine forme.",
    source: "Manga Dragon Ball Super, Chapitre 87",
  },
  {
    id: "pws-gogeta-blue",
    rank: 6,
    tier: "S",
    era: "dbs",
    name: "Gogeta Super Saiyan Blue",
    formLabel: "Fusion Métamol · DBS : Broly",
    wikiSlug: "gogeta",
    variantHint: "blue",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0729_GogetaSSGSS_729.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    justification:
      "Surclasse totalement Broly Super Saiyan Full Power sans encaisser un seul coup sérieux et brise les dimensions au combat.",
    source: "Film Dragon Ball Super : Broly (2018)",
  },
  {
    id: "pws-vegetto-blue",
    rank: 7,
    tier: "S",
    era: "dbs",
    name: "Vegetto Super Saiyan Blue",
    formLabel: "Fusion Potara · Arc Goku Black",
    wikiSlug: "vegetto",
    variantHint: "blue",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1009330_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Domine nettement Zamasu Fusionné ; Shin estime dans le manga que sa puissance pourrait déjà rivaliser avec celle de Beerus.",
    source: "Manga Dragon Ball Super, Chapitre 23",
  },
  {
    id: "pws-gohan-beast",
    rank: 8,
    tier: "S",
    era: "dbs",
    name: "Son Gohan Beast",
    formLabel: "Éveil Ultime · Super Hero",
    wikiSlug: "son-gohan",
    variantHint: "beast",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034340_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Encaisse un coup de Cell Max sans broncher, le détruit au Makankōsappō et rivalise en sparring avec Goku Ultra Instinct Maîtrisé.",
    source: "DBS : Super Hero (2022) · Manga DBS, Chapitres 102–103",
  },
  {
    id: "pws-goku-ui",
    rank: 9,
    tier: "S",
    era: "dbs",
    name: "Son Goku (Ultra Instinct)",
    formLabel: "Maîtrisé & True Ultra Instinct",
    wikiSlug: "son-goku",
    variantHint: "ultra instinct",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1020310_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Surclasse Moro 7-3, rivalise avec Gas/Granola et mène un duel d'égal à égal avec Gohan Beast au sommet des Saiyans.",
    source: "Manga Dragon Ball Super, Chapitres 64, 85 et 102–103",
  },
  {
    id: "pws-vegeta-ue",
    rank: 10,
    tier: "S",
    era: "dbs",
    name: "Vegeta (Ultra Ego)",
    formLabel: "Voie de la Destruction",
    wikiSlug: "vegeta",
    variantHint: "ultra ego",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1032920_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Développé sous la tutelle de Beerus : convertit son esprit combatif en puissance pure, au niveau de Goku UI et Broly.",
    source: "Manga Dragon Ball Super, Chapitres 74 à 103",
  },
  {
    id: "pws-broly-dbs",
    rank: 11,
    tier: "S",
    era: "dbs",
    name: "Broly (DBS)",
    formLabel: "Super Saiyan Maîtrisé / Full Power",
    wikiSlug: "broly",
    variantHint: "super",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0519_BrolyBSS1MAX_519.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    justification:
      "Contraint Goku et Vegeta à fusionner en Gogeta ; apprend ensuite à contrôler son Super Saiyan face à Gohan Beast sur la planète de Beerus.",
    source: "DBS : Broly (2018) · Manga DBS, Chapitre 103",
  },
  {
    id: "pws-orange-piccolo",
    rank: 12,
    tier: "S",
    era: "dbs",
    name: "Orange Piccolo",
    formLabel: "Bonus de Shenron · Super Hero",
    wikiSlug: "piccolo",
    variantHint: "orange",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1025590_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Akira Toriyama déclare officiellement qu'Orange Piccolo a rattrapé Goku et ses amis ; met K.O. Gamma 2 d'un coup de poing.",
    source: "DBS : Super Hero (2022) · Commentaire officiel Akira Toriyama",
  },
  {
    id: "pws-cell-max",
    rank: 13,
    tier: "S",
    era: "dbs",
    name: "Cell Max",
    formLabel: "Incomplet · Armée du Ruban Rouge",
    wikiSlug: "cell-max",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034380_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Domine Orange Piccolo, Gamma 1 et 2 réunis ; Toriyama précise que s'il avait été achevé, même Broly n'aurait pu le battre.",
    source: "DBS : Super Hero (2022) · Q&A officiel Akira Toriyama",
  },

  // ── A : CHAMPIONS MULTIVERSELS DBS ──
  {
    id: "pws-jiren",
    rank: 14,
    tier: "A",
    era: "dbs",
    name: "Jiren",
    formLabel: "Pleine Puissance · Univers 11",
    wikiSlug: "jiren",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0683_JirenFP_683.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    justification:
      "Mortel dépassant en force de combat son propre Dieu de la Destruction Vermoudh ; pousse Goku à éveiller l'Ultra Instinct.",
    source: "Dragon Ball Super, Arc Survie de l'Univers",
  },
  {
    id: "pws-moro",
    rank: 15,
    tier: "A",
    era: "dbs",
    name: "Moro (7-3 Absorbé)",
    formLabel: "Dévoreur de Planètes",
    wikiSlug: "moro",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1024660_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    justification:
      "Combine magie d'absorption planétaire et copie des pouvoirs de Merus, exigeant l'Ultra Instinct complet de Goku pour être vaincu.",
    source: "Manga Dragon Ball Super, Chapitres 61 à 66",
  },
  {
    id: "pws-zamasu-fusion",
    rank: 16,
    tier: "A",
    era: "dbs",
    name: "Zamasu Fusionné",
    formLabel: "Fusion Potara Goku Black × Zamasu",
    wikiSlug: "zamasu",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0704_ZamasMD_704.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    justification:
      "Corps immortel et puissance divine colossale ; nécessite Vegetto Blue puis l'intervention de Zen'ō du Futur.",
    source: "Manga Dragon Ball Super, Chapitres 22 à 26",
  },
  {
    id: "pws-hit",
    rank: 17,
    tier: "A",
    era: "dbs",
    name: "Hit",
    formLabel: "Assassin de l'Univers 6 · Saut Temporel",
    wikiSlug: "hit",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0511_Hit_511.webp",
    tempGameArtLabel: "DB Legends",
    justification:
      "Bat Vegeta Super Saiyan Blue au Tournoi U6 et tient tête à Goku SSB grâce au Saut Temporel et à ses progrès en combat.",
    source: "Dragon Ball Super, Arc Univers 6 & Survie de l'Univers",
  },
  {
    id: "pws-kefla",
    rank: 18,
    tier: "A",
    era: "dbs",
    name: "Kefla",
    formLabel: "Fusion Potara Caulifla × Kale",
    wikiSlug: "kefla",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0696_KeflaSS2_696.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    justification:
      "Livre un combat égal face à Son Gohan (double élimination) dans le manga DBS, et pousse Goku à l'Ultra Instinct Signes dans l'anime.",
    source: "Manga DBS, Chapitre 39 · Anime DBS, Épisode 116",
  },

  // ── B : ÈRE DAIMA ──
  {
    id: "pws-goku-ssj4-daima",
    rank: 19,
    tier: "B",
    era: "daima",
    name: "Son Goku Super Saiyan 4 (Daima)",
    formLabel: "Éveil au-delà du SSJ3 · Dai-Makaï",
    wikiSlug: "son-goku",
    variantHint: "daima",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1032550_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Forme ultime atteinte par Goku dans Dragon Ball Daima (mini puis adulte) face au Roi Gomah porteur du Troisième Œil.",
    source: "Dragon Ball Daima, Épisodes 18 à 20",
  },
  {
    id: "pws-gomah",
    rank: 20,
    tier: "B",
    era: "daima",
    name: "Roi Gomah (Troisième Œil)",
    formLabel: "Roi Suprême des Démons",
    wikiSlug: "gomah",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034300_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    justification:
      "Amplifié et régénéré en continu par le Troisième Œil Démoniaque ; surclasse Goku SSJ3 et Vegeta avant d'être vaincu en perdant l'œil.",
    source: "Dragon Ball Daima, Épisodes 16 à 20",
  },
  {
    id: "pws-vegeta-ssj3-daima",
    rank: 21,
    tier: "B",
    era: "daima",
    name: "Vegeta Super Saiyan 3 (Daima)",
    formLabel: "« Ultra Vegeta 1 »",
    wikiSlug: "vegeta",
    variantHint: "daima",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1032580_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Dévoile son Super Saiyan 3 entraîné après Buu et terrasse nettement le Tamagami n°2 même boosté par Neva.",
    source: "Dragon Ball Daima, Épisodes 12 et 19",
  },

  // ── C : SOMMET MANGA ORIGINAL (BUU) ──
  {
    id: "pws-vegetto-ssj",
    rank: 22,
    tier: "C",
    era: "dbz_buu",
    name: "Vegetto (Super Saiyan)",
    formLabel: "Fusion Potara · Tome 42",
    wikiSlug: "vegetto",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0717_VegitoSV_717.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    justification:
      "Sommet incontesté des 42 tomes du manga original : domine totalement Super Buu (Gohan absorbé) même changé en bonbon.",
    source: "Manga Dragon Ball, Tome 42 · Super Exciting Guide",
  },
  {
    id: "pws-gohan-ultime",
    rank: 23,
    tier: "C",
    era: "dbz_buu",
    name: "Son Gohan Ultime",
    formLabel: "Potentiel libéré · Tome 41",
    wikiSlug: "son-gohan",
    variantHint: "ultime",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1025560_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Personnage individuel (hors fusions) le plus puissant du manga original : surclasse aisément Super Buu, que Goku refuse d'affronter sans fusion.",
    source: "Manga Dragon Ball, Tomes 41 et 42",
  },
  {
    id: "pws-super-buu",
    rank: 24,
    tier: "C",
    era: "dbz_buu",
    name: "Super Buu",
    formLabel: "Base & Absorptions (Gotenks / Gohan)",
    wikiSlug: "majin-boo",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1026430_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Plus puissant que Kid Buu en force pure (Goku affirme au tome 42 qu'il les tuerait lui et Vegeta sans fusion).",
    source: "Manga Dragon Ball, Tome 42, Chapitre 507",
  },
  {
    id: "pws-gotenks-ssj3",
    rank: 25,
    tier: "C",
    era: "dbz_buu",
    name: "Gotenks Super Saiyan 3",
    formLabel: "Fusion Métamol · Tome 41",
    wikiSlug: "gotenks",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0639_GotenksSS3_639.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    justification:
      "Prend le dessus sur Super Buu au Palais de Kami avant que la consommation d'énergie ne mette fin prématurément à la fusion.",
    source: "Manga Dragon Ball, Tome 41, Chapitres 494–495",
  },
  {
    id: "pws-goku-ssj3",
    rank: 26,
    tier: "C",
    era: "dbz_buu",
    name: "Son Goku Super Saiyan 3",
    formLabel: "Multiplicateur ×400 (SEG) · Tome 40–42",
    wikiSlug: "son-goku",
    variantHint: "ssj3",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034200_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Rivalise d'égal à égal avec Kid Buu au Kaiōshinkai mais souffre de la perte d'endurance dans un corps vivant.",
    source: "Manga Dragon Ball, Tomes 40 et 42 · Super Exciting Guide",
  },
  {
    id: "pws-kid-buu",
    rank: 27,
    tier: "C",
    era: "dbz_buu",
    name: "Kid Buu (Majin Buu Pur)",
    formLabel: "Forme originelle · Tome 42",
    wikiSlug: "majin-boo",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034150_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Forme la plus dangereuse et imprévisible par sa folie destructrice et sa régénération infinie ; détruit par le Genkidama terrien.",
    source: "Manga Dragon Ball, Tome 42, Chapitres 508 à 516",
  },

  // ── D : PALIERS HISTORIQUES MANGA ORIGINAL ──
  {
    id: "pws-gohan-ssj2",
    rank: 28,
    tier: "D",
    era: "dbz_classic",
    name: "Son Gohan Super Saiyan 2",
    formLabel: "Cell Game · Tome 34–35",
    wikiSlug: "son-gohan",
    variantHint: "ssj2",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0599_GohanTeenSS2_599.webp",
    tempGameArtLabel: "DB Legends",
    preferTempGameArt: true,
    justification:
      "Premier guerrier à franchir le mur du Super Saiyan (×2 le SSJ / ×100 la base) ; pulvérise les Cell Jr. et Cell Super Parfait.",
    source: "Manga Dragon Ball, Tomes 34 et 35 · Super Exciting Guide",
  },
  {
    id: "pws-perfect-cell",
    rank: 29,
    tier: "D",
    era: "dbz_classic",
    name: "Perfect Cell (Super Parfait)",
    formLabel: "Forme Parfaite · Tome 32–35",
    wikiSlug: "cell",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034120_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    preferTempGameArt: true,
    justification:
      "Domine Goku SSJ Full Power puis revient après son autodestruction avec un Zenkai lui permettant de rivaliser avec Gohan SSJ2 blessé.",
    source: "Manga Dragon Ball, Tomes 32 à 35",
  },
  {
    id: "pws-goku-ssj-namek",
    rank: 30,
    tier: "D",
    era: "dbz_classic",
    name: "Son Goku Super Saiyan (Namek)",
    formLabel: "Éveil légendaire · Tome 27",
    wikiSlug: "son-goku",
    variantHint: "namek",
    tempGameArtUrl: "https://dokkanbattle.net/assets/character/thumb/card_1034870_thumb.webp",
    tempGameArtLabel: "Dokkan Battle",
    officialPowerNote: "150 000 000 (Daizenshuu 7)",
    justification:
      "Premier Super Saiyan de l'histoire moderne (×50 la base de 3 000 000) ; surclasse Freezer 100 % sur Namek.",
    source: "Manga Dragon Ball, Tome 27 · Daizenshuu 7",
  },
  {
    id: "pws-freezer-namek",
    rank: 31,
    tier: "D",
    era: "dbz_classic",
    name: "Freezer 100 % (Namek)",
    formLabel: "Forme Finale · Tome 27",
    wikiSlug: "freezer",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0694_FriezaFP_694.webp",
    tempGameArtLabel: "DB Legends",
    officialPowerNote: "120 000 000 (Daizenshuu 7)",
    justification:
      "Empereur galactique le plus puissant connu avant les Cyborgs ; perd rapidement son endurance à pleine puissance.",
    source: "Manga Dragon Ball, Tome 27 · Daizenshuu 7",
  },
  {
    id: "pws-piccolo-kami",
    rank: 32,
    tier: "D",
    era: "dbz_classic",
    name: "Piccolo (Réunifié avec Kami)",
    formLabel: "Super Namek · Arc Cyborgs",
    wikiSlug: "piccolo",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0719_Piccolo_719.webp",
    tempGameArtLabel: "DB Legends",
    justification:
      "Dépasse temporairement tous les Super Saiyans au moment de sa fusion avec Kami et fait jeu égal en force brute avec C-17.",
    source: "Manga Dragon Ball, Tome 31, Chapitres 367–370",
  },
  {
    id: "pws-piccolo-daimao",
    rank: 33,
    tier: "D",
    era: "dbz_classic",
    name: "Piccolo Daimaō (Rajeuni)",
    formLabel: "Roi Démon · Dragon Ball Classique",
    wikiSlug: "piccolo-daimao",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0673_PiccoloKing_673.webp",
    tempGameArtLabel: "DB Legends",
    officialPowerNote: "260 (Daizenshuu 7)",
    justification:
      "Sommet de menace de l'enfance de Goku ; seul Son Goku après l'Eau Ultra-Divine parvient à le transpercer.",
    source: "Manga Dragon Ball, Tomes 13 et 14 · Daizenshuu 7",
  },
  {
    id: "pws-roshi",
    rank: 34,
    tier: "D",
    era: "dbz_classic",
    name: "Tortue Géniale (Jackie Chun)",
    formLabel: "Maître des Arts Martiaux · 21e Tournoi",
    wikiSlug: "tortue-geniale",
    tempGameArtUrl: "https://fr.dblegends.net/assets/card_icons/BChaIco_0676_JackyCheung_676.webp",
    tempGameArtLabel: "DB Legends",
    officialPowerNote: "139 (Scouter, Tome 18)",
    justification:
      "Vainqueur du 21e Tenkaichi Budōkai, capable de pulvériser la Lune d'un Kamehameha maximal et d'esquiver brièvement Jiren par pure technique dans le manga DBS.",
    source: "Manga Dragon Ball, Tome 5 · Manga DBS, Chapitre 39",
  },
];

function toRows<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (
    res &&
    typeof res === "object" &&
    "rows" in res &&
    Array.isArray((res as { rows: unknown }).rows)
  ) {
    return (res as { rows: T[] }).rows;
  }
  return [];
}

/**
 * Resolves live Wiki character portraits from PostgreSQL (`bot.db_characters` & `bot.db_character_variants`),
 * falling back to verified official Dokkan Battle / DB Legends artworks for characters or forms
 * that don't yet have a custom Wiki portrait uploaded.
 */
export async function resolvePowerConsensusEntries(): Promise<ResolvedPowerConsensusEntry[]> {
  const [charsRes, varsRes] = await Promise.all([
    db
      .execute(sql`
        SELECT id, slug, name, image
        FROM bot.db_characters
        WHERE COALESCE(image, '') <> ''
      `)
      .catch(() => []),
    db
      .execute(sql`
        SELECT character_id, label, image
        FROM bot.db_character_variants
        WHERE COALESCE(image, '') <> ''
      `)
      .catch(() => []),
  ]);

  const chars = toRows<{ id: number; slug: string | null; name: string; image: string | null }>(charsRes);
  const vars = toRows<{ character_id: number; label: string | null; image: string | null }>(varsRes);

  const bySlug = new Map<string, { id: number; name: string; image: string | null }>();
  for (const c of chars) {
    if (c.slug) bySlug.set(c.slug.toLowerCase(), { id: c.id, name: c.name, image: c.image });
  }
  const varsByCharId = new Map<number, Array<{ label: string; image: string }>>();
  for (const v of vars) {
    if (!v.image) continue;
    const list = varsByCharId.get(v.character_id) ?? [];
    list.push({ label: (v.label ?? "").toLowerCase(), image: v.image });
    varsByCharId.set(v.character_id, list);
  }

  return POWER_CONSENSUS_ENTRIES.map((entry) => {
    const wikiChar = bySlug.get(entry.wikiSlug.toLowerCase()) ?? null;
    let wikiImgUrl: string | null = null;

    if (wikiChar) {
      // Check if a matching form variant portrait exists in the wiki
      if (entry.variantHint) {
        const hint = entry.variantHint.toLowerCase();
        const varMatch = (varsByCharId.get(wikiChar.id) ?? []).find((v) => v.label.includes(hint));
        if (varMatch?.image) {
          wikiImgUrl = assetUrl(varMatch.image) || null;
        }
      }
      // If no specific form variant was required (or no variant matched and not preferring game art)
      if (!wikiImgUrl && !entry.preferTempGameArt && wikiChar.image) {
        wikiImgUrl = assetUrl(wikiChar.image) || null;
      }
    }

    const useWiki = Boolean(wikiImgUrl);
    const fallbackWiki = wikiChar?.image ? assetUrl(wikiChar.image) : null;

    return {
      ...entry,
      imageUrl: useWiki ? wikiImgUrl! : entry.tempGameArtUrl,
      fallbackImageUrl: useWiki
        ? entry.tempGameArtUrl
        : (fallbackWiki || entry.tempGameArtUrl),
      imageOrigin: useWiki
        ? "wiki"
        : entry.tempGameArtLabel === "Dokkan Battle"
          ? "dokkan"
          : "legends",
      wikiTitle: wikiChar?.name ?? null,
    };
  });
}
