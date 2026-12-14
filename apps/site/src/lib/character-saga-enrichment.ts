// SPDX-License-Identifier: Apache-2.0
/**
 * Curated saga & rubric enrichments for Son Goku (missing GT, Daima, and
 * Bardock sagas) and Kid Buu / Majin Buu Pur (infobox stats, techniques,
 * complementary databook/canon sections, and sources).
 *
 * Pure & client-safe: no database or server imports.
 * Never overrides existing DB rows; only fills missing sagas or empty rubrics.
 */
import type { CharacterRelationItem, CharacterVariant, WikiSource } from "@/lib/shenron";
import {
  buildCuratedImageEvidence,
  resolveCharacterSagaVisual,
} from "@/lib/character-manga-panels";
import { verifiedCharacterVariantImage } from "@/lib/wiki-image-evidence";

export interface SupplementalCharacterTechnique {
  id: number;
  name: string;
  slug: string;
  description: string;
  sourceLabel: string;
  sourceUrl?: string;
}

const GOKU_SUPPLEMENTAL_SAGAS: ReadonlyArray<{
  sagaSlug: string;
  variant: CharacterVariant;
}> = [
  {
    sagaSlug: "saga_bardock",
    variant: {
      id: -8101,
      slug: "goku-bardock",
      label: "Saga Bardock",
      displayName: "Son Goku (Kakarot) — Saga Bardock",
      nameJa: "カカロット",
      form: "Nourrisson Saiyan",
      image: null,
      age: 0,
      powerLevel: "2 BP (Daizenshuu 7, pl. 76)",
      ki: "2",
      maxKi: "2",
      role: "Origine",
      affiliation: "Planète Vegeta",
      summary:
        "Né sur la planète Vegeta en l'an 737 sous le nom de **Kakarot**, second fils de Bardock et Gine. Classé guerrier de basse classe avec une puissance de 2 BP, il est envoyé sur Terre juste avant la destruction de sa planète natale par Freezer (*TV Special : Le Père de Son Gokū*, *Dragon Ball Minus* / *DBS: Broly*).",
      article:
        "## Histoire\n\nNé sur la planète Vegeta en **An 737** (Daizenshuu 7), Kakarot est le second fils de Bardock et de Gine. Considéré comme un Saiyan de basse classe avec un relevé de **2 BP** au scouter (Daizenshuu 7, pl. 76), il est envoyé sur la Terre à bord d'une capsule spatiale peu avant que Freezer ne détruise la planète Vegeta.\n\nRecueilli par le vieux Son Gohan près du Mont Paozu, il reçoit le nom de **Son Goku** et perd sa nature agressive de Saiyan après une chute dans un ravin (Manga, Tome 17, chap. 195).",
      highlights: [
        "Naît sur la planète Vegeta en An 737 sous le nom de Kakarot.",
        "Relevé officiel de 2 BP au scouter (Daizenshuu 7, pl. 76).",
        "Envoyé sur Terre juste avant la destruction de la planète Vegeta par Freezer.",
      ],
      firstVolume: 17,
      lastVolume: 17,
      firstEpisode: null,
      lastEpisode: null,
      keyEpisodes: null,
      episodeSeries: "DBZ",
      origin: "editorial",
      evidence: null,
      transformationIds: [],
      techniqueIds: [],
      sagaId: 30,
      sagaName: "Saga Bardock",
      sagaSlug: "saga_bardock",
      sagaSeries: "DBZ",
      sagaImage: null,
    },
  },
  {
    sagaSlug: "gt-black-star",
    variant: {
      id: -8201,
      slug: "goku-gt-black-star",
      label: "Saga Black Star Dragon Balls",
      displayName: "Son Goku (GT) — Saga Black Star Dragon Balls",
      nameJa: "孫悟空",
      form: "Base (rajeuni) · Super Saiyan · Super Saiyan 3",
      image: null,
      age: 52,
      powerLevel: "Supérieur à fin DBZ en base (dérivé GT)",
      ki: null,
      maxKi: null,
      role: "Protagoniste",
      affiliation: "Guerriers Z",
      summary:
        "Cinq ans après la fin de *Dragon Ball Z*, Pilaf utilise par accident les Black Star Dragon Balls pour rajeunir Goku en enfant. Accompagné de Trunks et de sa petite-fille Pan, Goku parcourt la galaxie pendant un an pour retrouver les boules avant l'explosion de la Terre (DBGT, ép. 1-24).",
      article:
        "## Histoire\n\nAprès avoir achevé l'entraînement d'Oob au Palais de Dieu, Son Goku est accidentellement transformé en enfant par le vœu de Pilaf sur les Black Star Dragon Balls (DBGT, ép. 1). Parce que ces Dragon Balls se dispersent dans tout l'univers et condamnent la Terre à exploser si elles ne sont pas réunies sous un an, Goku embarque avec Pan et Trunks à bord du vaisseau spatial de Capsule Corporation.\n\n### Périple galactique et premiers adversaires\n\nSur les planètes Imegga, Gelbo et M-2, Goku affronte Ledgic, les frères Para Para, le Docteur Myū et le Général Rilldo, dont la force dépasse celle de Majin Buu. Malgré son corps rajeuni qui perturbe sa téléportation instantanée et raccourcit la durée de son Super Saiyan 3, il déjoue les plans du Docteur Myū jusqu'à l'éveil du parasite Baby.",
      highlights: [
        "Rajeuni en enfant par le vœu accidentel de Pilaf sur les Black Star Dragon Balls.",
        "Explore la galaxie avec Pan et Trunks à la recherche des sept Dragon Balls à étoiles noires.",
        "Affronte Ledgic et le Général Rilldo sur la planète M-2.",
      ],
      firstVolume: null,
      lastVolume: null,
      firstEpisode: 1,
      lastEpisode: 24,
      keyEpisodes: null,
      episodeSeries: "DBGT",
      origin: "editorial",
      evidence: null,
      transformationIds: [],
      techniqueIds: [],
      sagaId: 15,
      sagaName: "Saga Black Star Dragon Balls",
      sagaSlug: "gt-black-star",
      sagaSeries: "DBGT",
      sagaImage: null,
    },
  },
  {
    sagaSlug: "gt-baby",
    variant: {
      id: -8202,
      slug: "goku-gt-baby",
      label: "Saga Baby",
      displayName: "Son Goku (GT) — Saga Baby",
      nameJa: "孫悟空",
      form: "Golden Ōzaru → Super Saiyan 4",
      image: null,
      age: 52,
      powerLevel: "Super Saiyan 4 (10x Kamehameha)",
      ki: null,
      maxKi: null,
      role: "Protagoniste",
      affiliation: "Famille Son · Guerriers Z",
      summary:
        "De retour sur Terre, Goku découvre que le parasite Tsuful Baby a pris le contrôle de toute l'humanité et du corps de Vegeta. Vaincu en SSJ3, Goku fait repousser sa queue grâce au Vieux Kaïōshin, devient Golden Ōzaru face à la Terre pleine, puis atteint le **Super Saiyan 4** grâce aux larmes de Pan et détruit Baby d'un 10x Kamehameha (DBGT, ép. 25-40).",
      article:
        "## Histoire\n\nRevenu sur Terre, Goku découvre ses proches parasités par Baby, ultime création des Tsufuls qui s'empare du corps de Vegeta. Impuissant en Super Saiyan 3 face à Baby Vegeta, Goku est sauvé de justesse par Kibito-Shin et emmené au Kaiōshinkai.\n\n### Éveil du Super Saiyan 4\n\nLe Vieux Kaïōshin lui fait repousser sa queue de singe. Sur la planète Tsuful recréée, Goku absorbe les ondes Blutz de la Terre pleine, se transforme en **Golden Ōzaru** déchaîné puis retrouve la raison en reconnaissant Pan. Il fusionne ainsi la puissance du Grand Singe et du Super Saiyan pour devenir **Super Saiyan 4**, retrouve sa stature adulte et finit par projeter Baby dans le Soleil avec un **10x Kamehameha** (DBGT, ép. 34-39).",
      highlights: [
        "Fait repousser sa queue de singe au Kaiōshinkai grâce au Vieux Kaïōshin.",
        "Se transforme en Golden Ōzaru devant la Terre pleine, puis s'éveille au Super Saiyan 4 grâce à Pan.",
        "Vainc Baby Vegeta et l'anéantit dans le Soleil d'un 10x Kamehameha.",
      ],
      firstVolume: null,
      lastVolume: null,
      firstEpisode: 25,
      lastEpisode: 40,
      keyEpisodes: null,
      episodeSeries: "DBGT",
      origin: "editorial",
      evidence: null,
      transformationIds: [],
      techniqueIds: [],
      sagaId: 16,
      sagaName: "Saga Baby",
      sagaSlug: "gt-baby",
      sagaSeries: "DBGT",
      sagaImage: null,
    },
  },
  {
    sagaSlug: "gt-super-17",
    variant: {
      id: -8203,
      slug: "goku-gt-super-17",
      label: "Saga Super C-17",
      displayName: "Son Goku (GT) — Saga Super C-17",
      nameJa: "孫悟空",
      form: "Super Saiyan 4",
      image: null,
      age: 53,
      powerLevel: "Super Saiyan 4 + Ryūken (Poing du Dragon)",
      ki: null,
      maxKi: null,
      role: "Protagoniste",
      affiliation: "Guerriers Z",
      summary:
        "Attiré en Enfer par le piège du Docteur Gero et du Docteur Myū, Goku affronte Cell et Freezer avant de regagner la Terre grâce à Piccolo et Dende. Face à Super C-17 qui absorbe toute attaque de ki, il triomphe avec l'aide de C-18 en le transperçant du **Ryūken** (Poing du Dragon) suivi d'un Kamehameha (DBGT, ép. 41-47).",
      article:
        "## Histoire\n\nLorsque les Docteurs Gero et Myū ouvrent une brèche entre la Terre et les Enfers, Goku descend en Enfer pour enquêter et s'y retrouve piégé face à Cell et Freezer, désormais immortels dans l'Au-delà. Grâce au sacrifice de Piccolo qui reste en Enfer pour synchroniser son ki avec Dende, Goku parvient à revenir sur Terre.\n\n### Duel contre Super C-17\n\nLes deux C-17 fusionnent en **Super C-17**, dont les paumes absorbent toute vague de ki — y compris le 10x Kamehameha. Comprenant la faille grâce à la diversion de C-18 venue venger Krilin, Goku perfore Super C-17 de part en part avec le **Poing du Dragon (Ryūken)** puis l'achève d'un Kamehameha (DBGT, ép. 47).",
      highlights: [
        "Piégé en Enfer face à Cell et Freezer, s'évade grâce au lien télépathique de Piccolo et Dende.",
        "Découvre le mécanisme d'absorption énergétique de Super C-17.",
        "Perfore Super C-17 avec le Poing du Dragon (Ryūken) et un Kamehameha grâce à C-18.",
      ],
      firstVolume: null,
      lastVolume: null,
      firstEpisode: 41,
      lastEpisode: 47,
      keyEpisodes: null,
      episodeSeries: "DBGT",
      origin: "editorial",
      evidence: null,
      transformationIds: [],
      techniqueIds: [],
      sagaId: 17,
      sagaName: "Saga Super C-17",
      sagaSlug: "gt-super-17",
      sagaSeries: "DBGT",
      sagaImage: null,
    },
  },
  {
    sagaSlug: "gt-shadow-dragons",
    variant: {
      id: -8204,
      slug: "goku-gt-shadow-dragons",
      label: "Saga Dragons Maléfiques",
      displayName: "Son Goku (GT) — Saga Dragons Maléfiques",
      nameJa: "孫悟空",
      form: "Super Saiyan 4 Full Power · Gogeta SSJ4",
      image: null,
      age: 53,
      powerLevel: "Super Saiyan 4 Full Power · Super Genkidama Universel",
      ki: null,
      maxKi: null,
      role: "Protagoniste",
      affiliation: "Guerriers Z",
      summary:
        "Fissurées par un excès d'énergie négative, les Dragon Balls engendrent sept Dragons Maléfiques. Goku les affronte un à un, fusionne avec Vegeta en **Gogeta Super Saiyan 4** contre Omega Shenron, puis rassemble l'énergie de tout l'univers dans un ultime **Super Genkidama** avant de partir avec Shenron (DBGT, ép. 48-64).",
      article:
        "## Histoire\n\nL'accumulation d'énergie négative dans les Dragon Balls libère sept Dragons Maléfiques. Accompagné de Pan puis de Vegeta, Goku élimine successivement les dragons élémentaires (Ryan, Woo, Ryū, Chii, San et Sū Shenron), recevant même le respect de Sū Shenron (le dragon à quatre étoiles).\n\n### Gogeta SSJ4 et l'ultime Genkidama\n\nFace à Li Shenron devenu **Omega Shenron** en absorbant les sept Dragon Balls, Goku et Vegeta fusionnent en **Gogeta Super Saiyan 4**, mais la fusion expire avant le coup de grâce. Sauvé des profondeurs du cratère, Goku forme un **Super Genkidama universel** alimenté par les habitants de la Terre et de toute la galaxie pour anéantir Omega Shenron, puis s'en va sur le dos de Shenron (DBGT, ép. 63-64).",
      highlights: [
        "Affronte les sept Dragons Maléfiques à travers la Terre avec Pan et Vegeta.",
        "Fusionne en Gogeta Super Saiyan 4 contre Omega Shenron.",
        "Anéantit Omega Shenron avec un Super Genkidama alimenté par tout l'univers avant de partir avec Shenron.",
      ],
      firstVolume: null,
      lastVolume: null,
      firstEpisode: 48,
      lastEpisode: 64,
      keyEpisodes: null,
      episodeSeries: "DBGT",
      origin: "editorial",
      evidence: null,
      transformationIds: [],
      techniqueIds: [],
      sagaId: 18,
      sagaName: "Saga Dragons Maléfiques",
      sagaSlug: "gt-shadow-dragons",
      sagaSeries: "DBGT",
      sagaImage: null,
    },
  },
  {
    sagaSlug: "daima",
    variant: {
      id: -8301,
      slug: "goku-daima",
      label: "Saga Daima",
      displayName: "Son Goku (Daima) — Saga Daima",
      nameJa: "孫悟空",
      form: "Base (mini) · SSJ1 · SSJ2 · SSJ3 · SSJ4 Daima",
      image: null,
      age: 46,
      powerLevel: "SSJ3 → SSJ4 Daima (Royaume des Démons)",
      ki: null,
      maxKi: null,
      role: "Protagoniste",
      affiliation: "Guerriers Z",
      summary:
        "Peu après la défaite de Majin Buu, le roi Gomah utilise les Dragon Balls de la Terre pour rajeunir Goku et ses compagnons en enfants. Goku reprend le **Nyoibō**, explore les trois mondes du Royaume des Démons avec Shin, Glorio et Panzy, bat Tamagami Numéro Trois et éveille le **Super Saiyan 4** face à Gomah (*Dragon Ball Daima*).",
      article:
        "## Histoire\n\nPeu après les événements de la saga Majin Boo, Gomah, nouveau roi suprême du Royaume des Démons, souhaite auprès de Shenron que Goku et ses alliés redeviennent des enfants afin d'écarter toute menace. Pour secourir Dende enlevé par Gomah, Goku reprend son fidèle **Nyoibō** (bâton magique) et part avec Kaïōshin, Glorio et Panzy à travers les trois strates du Royaume des Démons (*Dragon Ball Daima*).\n\n### Les Tamagami et le Super Saiyan 4 dans le Royaume des Démons\n\nGoku s'adapte à son corps miniaturisé, vainc **Tamagami Numéro Trois** pour remporter la première Dragon Ball démoniaque, puis rejoint Vegeta, Piccolo et Bulma dans le Premier Monde des Démons. Face à **Gomah** investi du pouvoir du Troisième Œil Maléfique, Goku déploie le Super Saiyan 3 puis reçoit l'impulsion magique du Namek **Neva** pour éveiller une nouvelle forme de **Super Saiyan 4**, avant de retrouver sa taille adulte et de terrasser Gomah d'un puissant Kamehameha.",
      highlights: [
        "Rajeuni en enfant par le vœu de Gomah peu après la défaite de Majin Buu.",
        "Reprend le Nyoibō et explore les trois mondes du Royaume des Démons.",
        "Vainc Tamagami Numéro Trois et éveille le Super Saiyan 4 contre Gomah.",
      ],
      firstVolume: null,
      lastVolume: null,
      firstEpisode: 1,
      lastEpisode: 20,
      keyEpisodes: null,
      episodeSeries: "DB_DAIMA",
      origin: "editorial",
      evidence: null,
      transformationIds: [],
      techniqueIds: [],
      sagaId: 29,
      sagaName: "Saga Daima",
      sagaSlug: "daima",
      sagaSeries: "DB_DAIMA",
      sagaImage: null,
    },
  },
  {
    sagaSlug: "end-of-z",
    variant: {
      id: -8102,
      slug: "goku-end-of-z",
      label: "28e Tenkaichi Budōkai (End of Z)",
      displayName: "Son Goku — 28e Tenkaichi Budōkai (End of Z)",
      nameJa: "孫悟空（第28回天下一武道会）",
      form: "Base · Super Saiyan 1–3",
      image: null,
      age: 47,
      powerLevel: "Maître accompli (An 784)",
      ki: null,
      maxKi: null,
      role: "Maître & Participant",
      affiliation: "Guerriers Z",
      summary:
        "Dix ans après la défaite de Majin Buu (An 784), Son Goku participe au **28e Tenkaichi Budōkai** avec Vegeta, Gohan, Goten, Trunks et sa petite-fille Pan. Il y affronte **Oob**, la réincarnation humaine de Kid Buu, révèle son potentiel latent puis quitte le tournoi pour devenir son maître (*Manga Dragon Ball, Tome 42, chap. 518–519 · DBZ ép. 289–291*).",
      article:
        "## Histoire\n\nEn **An 784**, dix ans après la destruction de Kid Buu, Goku participe au **28e Tenkaichi Budōkai** aux côtés de Pan, Vegeta, Goten, Trunks et Mr. Buu. Lors du tirage au sort, il demande à Mr. Buu d'arranger la grille pour affronter immédiatement le mystérieux jeune garçon nommé **Oob** — la réincarnation de Majin Buu Pur née selon son vœu (Manga, Tome 42, chap. 518).\n\n### Le duel face à Oob et la relève de la Terre\n\nVoyant qu'Oob combat par nécessité pour nourrir son village et reste paralysé par la trac, Goku le provoque verbalement afin de libérer son immense ki latent. Impressionné par la puissance brute du garçon qui lui tient tête au corps à corps sans aucune formation martiale, Goku interrompt le match et lui propose de venir l'entraîner dans son village pour en faire le futur protecteur de la Terre (Tome 42, chap. 519 · DBZ ép. 291).",
      highlights: [
        "Retrouve ses proches au 28e Tenkaichi Budōkai dix ans après Majin Buu (An 784).",
        "Affronte Oob, la réincarnation humaine de Kid Buu, et réveille son potentiel caché.",
        "Quitte le tournoi sur le Kinto-un / en vol pour entraîner Oob comme successeur.",
      ],
      firstVolume: 42,
      lastVolume: 42,
      firstEpisode: 289,
      lastEpisode: 291,
      keyEpisodes: null,
      episodeSeries: "DBZ",
      origin: "editorial",
      evidence: null,
      transformationIds: [],
      techniqueIds: [],
      sagaId: 99,
      sagaName: "28e Tenkaichi Budōkai (End of Z)",
      sagaSlug: "end-of-z",
      sagaSeries: "DBZ",
      sagaImage: null,
    },
  },
];

export const KID_BUU_SUPPLEMENTAL_STATS: ReadonlyArray<{
  label: string;
  value: string;
  accent?: string;
}> = [
  {
    label: "Appellation japonaise",
    value: "魔人ブウ（純粋） (Junsui no Majin Bū)",
    accent: "orange",
  },
  { label: "Première apparition (Manga)", value: "Tome 42, chapitre 508", accent: "cyan" },
  { label: "Première apparition (Anime)", value: "Dragon Ball Z, épisode 276", accent: "cyan" },
  {
    label: "Origine",
    value: "Forme originelle de Majin Buu (Bibidi / Marba dans Daima)",
    accent: "orange",
  },
  { label: "Régénération", value: "Cellulaire / moléculaire quasi infinie", accent: "purple" },
  { label: "Réincarnation", value: "Oob (ウーブ, An 784 — Tome 42, chap. 518)", accent: "gold" },
  {
    label: "Classification éditoriale",
    value: "Forme ultime et la plus puissante de Majin Buu (Kid Buu > Buuhan)",
    accent: "red",
  },
];

export const KID_BUU_SUPPLEMENTAL_TECHNIQUES: readonly SupplementalCharacterTechnique[] = [
  {
    id: -9001,
    name: "Planet Burst (Vanishing Ball)",
    slug: "vanishing-ball",
    description:
      "Sphère de ki destructrice capable de pulvériser une planète entière d'un seul geste ; utilisée par Kid Buu dès sa réapparition pour détruire la Terre (Manga, Tome 42, chap. 508).",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 508",
    sourceUrl: "/wiki/manga/20508",
  },
  {
    id: -9002,
    name: "Kamehameha (imité)",
    slug: "kamehameha",
    description:
      "Reproduit instantanément le Kamehameha après avoir observé Son Goku l'exécuter une seule fois pendant leur duel sur le Kaiōshinkai (Manga, Tome 42, chap. 510).",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 510",
    sourceUrl: "/wiki/manga/20510",
  },
  {
    id: -9003,
    name: "Kaikai (Téléportation des Kaïōshin)",
    slug: "kaikai",
    description:
      "Copie la téléportation divine de Kibito-Shin au premier coup d'œil pour poursuivre Goku et Vegeta jusque dans l'Au-delà puis sur le Kaiōshinkai (Manga, Tome 42, chap. 509).",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 509",
    sourceUrl: "/wiki/manga/20509",
  },
  {
    id: -9004,
    name: "Régénération infinie",
    slug: "regeneration",
    description:
      "Se reconstitue à partir de la moindre particule de fumée ou de matière rose sans perte apparente d'endurance, même après la destruction de la Terre ou un Kamehameha à bout portant (Manga, Tome 42, chap. 508-512).",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 508-512",
    sourceUrl: "/wiki/manga/20508",
  },
  {
    id: -9005,
    name: "Mystic Attack (Étirement & Détachement)",
    slug: "mystic-attack",
    description:
      "Allonge ses bras, jambes et antenne à des angles imprévisibles ou détache des fragments de son propre corps pour piéger l'adversaire (Manga, Tome 42, chap. 510-511).",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 510-511",
    sourceUrl: "/wiki/manga/20510",
  },
  {
    id: -9006,
    name: "Rayon transfigurateur (Chocolat / Bonbon)",
    slug: "rayon-transfigurateur",
    description:
      "Rayon émis par l'antenne céphalique permettant de transformer sa cible en friandise — hérité de la nature même de Majin Buu (Daizenshuu 7).",
    sourceLabel: "Daizenshuu 7 · Saga Majin Boo",
  },
  {
    id: -9007,
    name: "Assault Rain / Pluie de Ki destructrice",
    slug: "assault-rain",
    description:
      "Rafale omnidirectionnelle de rayons d'énergie balayant le champ de bataille et rasant la surface du Kaiōshinkai sans aucun avertissement (Manga, Tome 42, chap. 510).",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 510",
    sourceUrl: "/wiki/manga/20510",
  },
  {
    id: -9008,
    name: "Endurance illimitée & absence d'entrave mentale",
    slug: "endurance-illimitee",
    description:
      "À la différence de Goku Super Saiyan 3 dont le ki s'effondre sur la durée, Kid Buu ne ressent aucune fatigue physique et maintient un débit énergétique constant malgré des désintégrations répétées (Manga, Tome 42, chap. 510–513).",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 510–513",
    sourceUrl: "/wiki/manga/20510",
  },
  {
    id: -9009,
    name: "Absorption originelle (Kaïōshin du Sud & Grand Kaïōshin)",
    slug: "absorption-majin",
    description:
      "Capacité d'absorber des adversaires pour en assimiler la puissance — bien que l'assimilation du Grand Kaïōshin ait paradoxalement bridé sa dangerosité et sa puissance brute (Manga, Tome 42, chap. 508).",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 508",
    sourceUrl: "/wiki/manga/20508",
  },
];

export const KID_BUU_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS: ReadonlyArray<{
  key: string;
  label: string;
  accent: "gold" | "cyan" | "green" | "orange";
  body: string;
}> = [
  {
    key: "puissance-kid-buu-demonstration",
    label: "Pourquoi Kid Buu est le Majin le plus puissant (Dossier sourcé)",
    accent: "orange",
    body: "L'analyse croisée du manga original, des transcriptions de l'anime, des encyclopédies japonaises et des commentaires d'Akira Toriyama converge vers un constat unanime : **Majin Buu Pur (Kid Buu)** représente le sommet de la lignée Majin.\n\n### 1. Le retrait de l'entrave du Grand Kaïōshin (*Manga*, Tome 42 & *DBS* Tome 6)\n- ***Dragon Ball*, Tome 42 (chap. 508)** : Kaïōshin explique explicitement que les absorptions des Kaïōshin avaient *réduit et bridé* la puissance originelle de Buu (*« La bonté qu'il avait obtenue par absorption et qui diminuait sa puissance a disparu… Maintenant, c'est le mal à l'état pur ! »*) et conclut qu'il est revenu à sa forme **« la plus redoutable et dangereuse de toutes »** (*一番厄介な魔人ブウ*).\n- ***Dragon Ball Super*, Tome 6** : confirmant rétrospectivement ce statut : *« L'âme de la partie maléfique de Majin Boo, qui était ton plus fort adversaire, a été purifiée pour renaître en tant qu'humain. »*\n\n### 2. L'illusion de la taille et la raison du duel loyal (Chap. 508–512 & *Full Color* Vol. 6)\nAu premier regard sur la silhouette juvénile de Kid Buu (chap. 508), Goku et Vegeta sous-estiment brièvement sa force *avant* qu'il ne libère son véritable ki et ne pulvérise la Terre. Quant au refus des Potara sur le Kaiōshinkai (chap. 509), **Akira Toriyama** explique dans *Dragon Ball Full Color : Majin Boo Arc* Vol. 6 (juillet 2014) que *« le véritable désir de Goku était de se battre en tête-à-tête »* contre un ennemi redevenu seul — un pari que Goku paie dès que l'endurance illimitée et la puissance réelle de Kid Buu épuisent son Super Saiyan 3.\n\n### 3. Transcriptions officielles de l'Anime (*Dragon Ball Z* & *Dragon Ball Kai*)\n- ***DBZ*, épisode 278** : *« Il est redevenu lui-même, le plus coriace et le plus puissant Majin Boo ! »*\n- ***DBZ*, épisode 279** : *« Majin Boo, t'es un mec débile, mais ta puissance, ta vitesse et tes pouvoirs de régénération sont vraiment incroyables ! T'es d'un niveau complètement différent de tous les Boo jusqu'à maintenant ! »*\n- ***DBZ*, épisode 280** : *« Majin Boo est trop fort. Plus fort que tous ceux que j'ai combattus auparavant. »*\n- ***DBZ*, épisode 284** : *« Le démon Boo s'est montré bien plus fort que tous les ennemis précédents. »*\n- ***DBZ*, épisode 285** : *« C'est le mal à l'état pur ! Le plus puissant de tous ! L'ultime Majin Boo ! »*\n- ***Dragon Ball Kai*, épisode 153** : *« La puissance de Boo est inimaginable. »*\n\n### 4. Encyclopédies, Databooks, Guides DVD & Carddass\n- ***Dragon Ball Forever* (version japonaise)** : *« Goku décide de se battre sans utiliser les Potalas. Le Super Saiyan 3 est face à un power-up (パワーアップ / Pawāappu) Majin Boo ! »*\n- ***Dragon Box* Vol. 2 (version japonaise)** : *« C'est sa forme sans absorption. Il est plus petit et ressemble à un enfant, mais il possède la plus grande puissance et habileté. »*\n- ***Dragon Book Z* Vol. 7** : *« La vraie forme pure de Boo, possédant la plus grande force [...] a aussi les plus grands pouvoirs et capacités. »*\n- ***Son Goku Densetsu* (Shueisha)** : *« C'est à ce moment qu'il a affronté le plus puissant Majin Boo. »*\n- ***Daizenshuu 2 : Story Guide* & *Chōzenshū* Vol. 1, 2 & 4 (pl. 24)** : *« L'avènement du Boo suprême »* (*Chōzenshū* Vol. 2), *« Boo est devenu si fort qu'il fait sauter la Terre en une seule attaque »* (*Chōzenshū* Vol. 1), *« l'ennemi le plus fort de l'univers »* (*Daizenshuu 2* / *Chōzenshū 4*).\n- ***Daizenshuu Carddass Part 1* & *Carddass n°293*** : *« La forme la plus forte de Majin »*, *« Transformé en le plus ancien Majin Buu pur, mais son pouvoir est plus fort ! »*, *« Il a le pouvoir étonnamment le plus fort »*, *« Buu est à sa puissance maximum »*.\n- ***Dragon Ball Z : Vol. 5 Part 13 (DVD)*** : *« Majin Buu devait muter en une forme beaucoup plus faible. Mais au lieu de cela, il devient plus fort ! »*\n\n### 5. Déclarations d'Akira Toriyama, Staff & Adaptations officielles\n- **Akira Toriyama (*Shōnen Jump*, janvier 2003)** : *« Quand vous dessinez un manga de combat, des ennemis de plus en plus forts continuent d'apparaître. Si un nouvel ennemi est plus faible que le précédent, les lecteurs ne seront pas satisfaits. »*\n- **Akira Toriyama (Toei *DB Kai* Press Screening, 2014 & *V-Jump*, mai 2014)** : *« Buu et les Saiyans, qui continuent de se transformer pour devenir de plus en plus forts […] »* ; Masako Nozawa ajoute dans le même *V-Jump* (p. 42) qu'il s'agit de *« l'adversaire le plus fort de l'œuvre de Toriyama »*.\n- ***Shōnen Jump* (novembre 2007)** : *« Dans plusieurs parties de Dragon Ball, le personnage le plus puissant est en réalité le plus petit, mignon et jeune physiquement. Par exemple, Goku petit, ou Freezer et Majin Boo dans leurs transformations finales. »*\n- **Jeux officiels supervisés** : *DBZ: Kakarot* (*« La puissance de Buu dépasse l'entendement ! Je n'avais jamais affronté quelqu'un d'aussi fort ! »* / *« Tu veux dire que ce petit Buu est encore plus puissant que son prédécesseur ? — Oui… »*), *DBZ: Budokai Tenkaichi 3* (*« Tu es le plus puissant adversaire qu'il m'ait été donné d'affronter… »*), *DBZ: Budokai 2* (*« Sa puissance est encore plus grande ! »*) et *DBZ: Buu's Fury* (*« Buu est encore plus puissant qu'il ne l'a jamais été »*).\n\n### 6. L'épreuve matérielle du Super Genkidama & le ki divin d'Oob\nPour vaincre Kid Buu, Goku SSJ3 à pleine puissance, Vegeta SSJ2 et Mr. Buu réunis échouent : il faut restaurer la Terre, mobiliser le **Super Genkidama** alimenté par toute la Terre (incluant Gohan Ultime, Goten, Trunks et Piccolo), Namek et l'Autre Monde, puis un vœu à Porunga pour restaurer la force de Goku (chap. 516–517). Enfin, ***Dragon Ball Super* (Tome 15, chap. 66)** révèle qu'**Oob** — sa réincarnation directe — hérite du colossal **ki divin** du Grand Kaïōshin qui sommeillait en Kid Buu, suffisant à lui seul pour recharger Goku jusqu'à l'Ultra Instinct Maîtrisé face à Moro-73.",
  },
  {
    key: "origine-du-nom",
    label: "Origine du nom",
    accent: "cyan",
    body: "Les noms de **Bibidi**, **Babidi** et **Buu** reprennent la formule magique *« Bibbidi-Bobbidi-Boo »* issue du film d'animation *Cendrillon* (1950). Dans le manga japonais, cette forme est désignée sous le nom de **魔人ブウ（純粋）** (*Junsui no Majin Bū*, littéralement « Majin Buu pur »), tandis que le surnom occidental **Kid Buu** vient de son apparence juvénile et de sa taille réduite par rapport à Super Buu.",
  },
  {
    key: "apparitions",
    label: "Apparitions",
    accent: "green",
    body: "- **Manga original (*Dragon Ball*)** : Tome 42, chapitres 508 à 517 (de sa régression hors de Super Buu jusqu'à sa désintégration par le Super Genkidama) et mention/réincarnation au chapitre 518.\n- **Anime *Dragon Ball Z*** : Épisodes 276 à 286 (et *Dragon Ball Z Kai*, épisodes 159 à 165).\n- ***Dragon Ball Super* & *Dragon Ball Daima*** : Évoqué comme l'ennemi le plus terrible du passé de Goku (flashbacks de l'arc Survie de l'Univers, arc Moro avec la réserve de ki divin du Dai Kaïōshin transmise à Oob, et prologue récapitulatif de *Dragon Ball Daima*).",
  },
  {
    key: "donnees-canoniques-databooks",
    label: "Données & Databooks Officiels",
    accent: "orange",
    body: "Le *Daizenshuu 2 : Story Guide* et le *Chōzenshū 4* (planche 24) présentent **Majin Buu Pur (Kid Buu)** comme la forme originelle et ultime de Majin Buu, qualifiée d'« ennemi le plus fort de l'univers » dans le récit final de *Dragon Ball Z*. Contrairement au Gros Buu adouci par l'absorption du Grand Kaïōshin, Kid Buu n'a plus aucune entrave morale ni frein émotionnel : il incarne la destruction pure (Manga, Tome 42, chap. 508).\n\nIl est également l'un des rares antagonistes de l'œuvre à avoir **détruit la Terre** dès son entrée en scène (chap. 508), contraignant Goku et Vegeta à utiliser les Dragon Balls de Namek et le Super Genkidama alimenté par la Terre, Namek et l'Au-delà pour l'anéantir définitivement (chap. 516).",
  },
  {
    key: "anecdotes",
    label: "Anecdotes",
    accent: "gold",
    body: "- **Mimétisme instantané** : Kid Buu apprend le **Kaikai** (téléportation divine des Kaïōshin) et le **Kamehameha** après ne les avoir vus qu'une seule fois (Manga, Tome 42, chap. 509-510).\n- **Provoquant jusqu'au bout** : En plein affrontement sur le Kaiōshinkai, Kid Buu s'endort sur place pour narguer Goku et Vegeta, puis se frappe la poitrine comme un primate avant de charger (Manga, Tome 42, chap. 509-510).\n- **Réincarnation souhaitée** : Juste avant d'envoyer le Super Genkidama final, Goku souhaite que Kid Buu revienne un jour sous les traits d'une bonne personne pour pouvoir l'affronter de nouveau — vœu exaucé par Enma Daiō avec la naissance d'**Oob** (Manga, Tome 42, chap. 517-518).",
  },
];

export const KID_BUU_SUPPLEMENTAL_SOURCES: readonly WikiSource[] = [
  {
    n: 1,
    kind: "manga",
    label: "Manga Dragon Ball — Tome 42, chap. 508–518 & Dragon Ball Super Tome 6 & 15",
    url: "/wiki/sagas/buu",
  },
  {
    n: 2,
    kind: "anime",
    label: "Anime Dragon Ball Z (ép. 278–285) & Dragon Ball Kai (ép. 153–165)",
    url: "/wiki/episodes",
  },
  {
    n: 3,
    kind: "databook",
    label: "Daizenshuu 2 & 7 · Chōzenshū Vol. 1, 2 & 4 (pl. 24) · Carddass n°293",
    url: "/wiki/databooks/19",
  },
  {
    n: 4,
    kind: "databook",
    label: "Dragon Ball Forever · Dragon Box Vol. 2 · Dragon Book Z Vol. 7 · Son Goku Densetsu",
    url: "/wiki/databooks/4",
  },
  {
    n: 5,
    kind: "interview",
    label: "Shōnen Jump (2003, 2007), Full Color Vol. 6, V-Jump (2014) & Saikyō Jump (2014)",
    url: "/wiki/interviews/db-full-color-majin-buu-arc-06",
  },
];

export const KID_BUU_SUPPLEMENTAL_RELATIONS: ReadonlyArray<
  Omit<CharacterRelationItem, "id" | "characterId" | "variantId" | "relatedCharacterId">
> = [
  {
    category: "family",
    relationType: "Créateur (Manga)",
    name: "Bibidi",
    nameJa: "ビビディ",
    image: null,
    slug: "bibidi",
    description: "Sorcier qui a réveillé et scellé Majin Buu dans le manga original.",
    sortOrder: 1,
  },
  {
    category: "family",
    relationType: "Réincarnation",
    name: "Oob",
    nameJa: "ウーブ",
    image: null,
    slug: "uub",
    description: "Réincarnation humaine et bienveillante de Kid Buu (An 784, Tome 42, chap. 518).",
    sortOrder: 2,
  },
  {
    category: "enemy",
    relationType: "Némésis ultime",
    name: "Son Goku",
    nameJa: "孫悟空",
    image: null,
    slug: "son-goku",
    description: "L'affronte en Super Saiyan 3 puis l'anéantit avec le Super Genkidama.",
    sortOrder: 1,
  },
  {
    category: "enemy",
    relationType: "Adversaire",
    name: "Vegeta",
    nameJa: "ベジータ",
    image: null,
    slug: "vegeta",
    description: "Gagne du temps en SSJ2 et conçoit le plan du Super Genkidama avec Porunga.",
    sortOrder: 2,
  },
  {
    category: "enemy",
    relationType: "Adversaire (ex-double)",
    name: "Majin Boo (Bon)",
    nameJa: "魔人ブウ（善）",
    image: null,
    slug: "majin-buu",
    description:
      "Expulsé du corps de Buu ; défend Mr. Satan et affronte Kid Buu sur le Kaiōshinkai (chap. 512–516).",
    sortOrder: 3,
  },
  {
    category: "enemy",
    relationType: "Adversaire décisif",
    name: "Mr. Satan",
    nameJa: "ミスター・サタン",
    image: null,
    slug: "mr-satan",
    description:
      "Distrait Kid Buu sur le Kaiōshinkai et convainc l'humanité de donner son ki pour le Super Genkidama.",
    sortOrder: 4,
  },
  {
    category: "enemy",
    relationType: "Victime & Adversaire",
    name: "Grand Kaïōshin",
    nameJa: "大界王神",
    image: null,
    slug: "dai-kaioshin",
    description:
      "Absorbé il y a des millions d'années par Kid Buu ; son cœur pur brida la férocité et la puissance du Majin.",
    sortOrder: 5,
  },
  {
    category: "enemy",
    relationType: "Victime & Adversaire",
    name: "Kaïōshin du Sud",
    nameJa: "南の界王神",
    image: null,
    slug: "south-supreme-kai",
    description:
      "Le plus puissant des Kaïōshin d'époque ; résista à Kid Buu avant d'être absorbé (Tome 42, chap. 508).",
    sortOrder: 6,
  },
  {
    category: "enemy",
    relationType: "Adversaire historique",
    name: "Kibito-Shin (Kaïōshin)",
    nameJa: "キビト神",
    image: null,
    slug: "shin",
    description:
      "Survivant du massacre des Kaïōshin ; sauve Goku et Vegeta lors de la destruction de la Terre.",
    sortOrder: 7,
  },
  {
    category: "enemy",
    relationType: "Soutien du Genkidama",
    name: "Dende",
    nameJa: "デンデ",
    image: null,
    slug: "dende",
    description:
      "Coordonne les vœux à Porunga sur Nouvelle Namek pour restaurer la Terre et l'endurance de Goku.",
    sortOrder: 8,
  },
  {
    category: "enemy",
    relationType: "Victimes & Donneurs de ki",
    name: "Son Gohan, Piccolo, Goten & Trunks",
    nameJa: "孫悟飯・ピッコロ・悟天・トランクス",
    image: null,
    slug: "son-gohan",
    description:
      "Périssent lors de la destruction instantanée de la Terre (chap. 508), puis alimentent le Super Genkidama après résurrection.",
    sortOrder: 9,
  },
];

export interface SupplementalCharacterTransformation {
  id: number;
  name: string;
  nameJa: string;
  slug: string;
  description: string;
  sourceLabel: string;
  sourceUrl?: string;
}

export function isMajinBooMainCharacter(character: {
  id: number;
  slug: string;
  name: string;
}): boolean {
  return (
    character.id === 32 ||
    character.id === 89 ||
    character.slug === "majin-boo" ||
    character.slug === "super-buu" ||
    (/^majin\s*boo|super\s*buu/i.test(character.name) && !isKidBuuCharacter(character))
  );
}

export const MAJIN_BOO_SUPPLEMENTAL_STATS: ReadonlyArray<{
  label: string;
  value: string;
  accent?: string;
}> = [
  { label: "Appellation japonaise", value: "魔人ブウ (Majin Bū)", accent: "orange" },
  { label: "Première apparition (Manga)", value: "Tome 39, chapitre 460", accent: "cyan" },
  { label: "Première apparition (Anime)", value: "Dragon Ball Z, épisode 232", accent: "cyan" },
  {
    label: "Formes principales",
    value: "Gros Buu (Innocent) · Buu Maléfique · Super Buu (Buutenks / Buuhan) · Kid Buu",
    accent: "purple",
  },
  {
    label: "Influence",
    value: "Absorption du Grand Kaïōshin (tempérament joueur & bon cœur)",
    accent: "gold",
  },
  { label: "Meilleur ami", value: "Mr Satan & le chien Bee", accent: "green" },
];

export const MAJIN_BOO_SUPPLEMENTAL_TECHNIQUES: readonly SupplementalCharacterTechnique[] = [
  {
    id: -9101,
    name: "Rayon transfigurateur (Chocolat / Bonbon)",
    slug: "rayon-transfigurateur",
    description:
      "Rayon émis par l'antenne céphalique transformant sa cible en friandise, utilisé contre Dabra, Chi-Chi et les habitants de la Terre (Manga, Tomes 39–41).",
    sourceLabel: "Manga Dragon Ball, Tomes 39–41",
    sourceUrl: "/wiki/sagas/buu",
  },
  {
    id: -9102,
    name: "Absorption corporelle",
    slug: "absorption",
    description:
      "Enveloppe un adversaire avec un fragment de son corps détaché pour assimiler sa puissance, son intelligence et ses techniques (Gotenks, Piccolo, Gohan).",
    sourceLabel: "Manga Dragon Ball, Tomes 41–42",
    sourceUrl: "/wiki/sagas/buu",
  },
  {
    id: -9103,
    name: "Régénération cellulaire",
    slug: "regeneration",
    description:
      "Se reconstitue à partir de la moindre particule de fumée ou de matière rose, même après l'explosion finale de Majin Vegeta (Manga, Tome 39, chap. 467).",
    sourceLabel: "Manga Dragon Ball, Tome 39, chap. 467",
    sourceUrl: "/wiki/sagas/buu",
  },
  {
    id: -9104,
    name: "Vice Shout (Cri dimensionnel)",
    slug: "vice-shout",
    description:
      "Hurlement d'une intensité telle qu'il déchire la barrière dimensionnelle de la Salle de l'Esprit et du Temps pour en sortir (Super Buu, Tome 41, chap. 492).",
    sourceLabel: "Manga Dragon Ball, Tome 41, chap. 492",
    sourceUrl: "/wiki/sagas/buu",
  },
  {
    id: -9105,
    name: "Human Extinction Attack",
    slug: "human-extinction-attack",
    description:
      "Salve de rayons téléguidés depuis le Palais de Dieu éliminant presque toute l'humanité en quelques instants (Super Buu, Tome 41, chap. 489).",
    sourceLabel: "Manga Dragon Ball, Tome 41, chap. 489",
    sourceUrl: "/wiki/sagas/buu",
  },
  {
    id: -9106,
    name: "Guérison instantanée",
    slug: "guerison",
    description:
      "Soigne instantanément les blessures et rend la vue au jeune garçon aveugle avant de se lier d'amitié avec Mr Satan et Bee (Manga, Tome 40, chap. 483).",
    sourceLabel: "Manga Dragon Ball, Tome 40, chap. 483",
    sourceUrl: "/wiki/sagas/buu",
  },
];

export const MAJIN_BOO_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS: ReadonlyArray<{
  key: string;
  label: string;
  accent: "gold" | "cyan" | "green" | "orange";
  body: string;
}> = [
  KID_BUU_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS[0]!,
  {
    key: "origine-du-nom",
    label: "Origine du nom",
    accent: "cyan",
    body: "Comme **Bibidi** et **Babidi**, le nom **Buu** (魔人ブウ, *Majin Bū*) provient de la formule magique *« Bibbidi-Bobbidi-Boo »* de *Cendrillon* (1950). Akira Toriyama a conçu ces trois noms comme un trio magique cohérent.",
  },
  {
    key: "apparitions",
    label: "Apparitions",
    accent: "green",
    body: "- **Manga original (*Dragon Ball*)** : Tomes 39 à 42 (chapitres 460 à 519), de sa sortie du cocon jusqu'à sa vie paisible aux côtés de Mr Satan.\n- **Anime *Dragon Ball Z* / *Kai*** : Épisodes 232 à 291 (*DBZ*).\n- ***Dragon Ball Super* & *Dragon Ball GT*** : Membre comique et attachant de l'entourage de Mr Satan ; s'endort avant le Tournoi du Pouvoir dans *DBS* (après un combat d'entraînement en forme mince) et fusionne avec Oob dans *DBGT*.",
  },
  {
    key: "donnees-canoniques-databooks",
    label: "Données & Databooks Officiels",
    accent: "orange",
    body: "Selon le *Daizenshuu 7*, le Gros Buu porte l'empreinte du **Grand Kaïōshin** qu'il avait absorbé des millions d'années plus tôt, ce qui explique son caractère naïf, gourmand et finalement pacifique auprès de Mr Satan. Lorsque sa part maléfique se sépare (Tome 41, chap. 485) et l'absorbe, elle devient **Super Buu**, au corps plus athlétique et agressif.",
  },
  {
    key: "anecdotes",
    label: "Anecdotes",
    accent: "gold",
    body: "- **Nom civil** : Lors de l'arc final et dans *Dragon Ball Super*, le Gros Buu devient officiellement **Mr Boo** et vit chez Mr Satan.\n- **Passion culinaire** : Il transforme ses adversaires en bonbons et chocolats mais voue une véritable passion aux gâteaux, puddings et glaces.",
  },
];

export const MAJIN_BOO_SUPPLEMENTAL_SOURCES: readonly WikiSource[] = [
  {
    n: 1,
    kind: "canon_reference",
    label: "Manga Dragon Ball, Tomes 39–42, chapitres 460–519 (Akira Toriyama, Shueisha)",
    url: "/wiki/sagas/buu",
  },
  {
    n: 2,
    kind: "databook",
    label: "Daizenshuu 7 : Daijiten — Fiche Majin Boo & absorptions",
    url: "/wiki/databooks/4",
  },
  {
    n: 3,
    kind: "databook",
    label: "Chōzenshū 4 : Dragon Ball Super Encyclopedia",
    url: "/wiki/databooks/19",
  },
];

/**
 * Provides sourced fallback transformations and techniques for Son Goku sagas
 * (especially GT, Daima, Bardock, DBS manga arcs, and alternate versions)
 * when the DB variant row has empty `transformationIds` or `techniqueIds`.
 */
const GOKU_TECH_CATALOG: Record<string, Omit<SupplementalCharacterTechnique, "id">> = {
  nyoibo: {
    name: "Nyoibō (Bâton Magique)",
    slug: "nyoibo",
    description:
      "Bâton extensible légué par Son Gohan l'ancien, arme de prédilection de Goku enfant puis repris dans Dragon Ball Daima.",
    sourceLabel: "Manga Dragon Ball, Tome 1, chap. 1",
    sourceUrl: "/wiki/techniques/nyoibo",
  },
  "kinto-un": {
    name: "Kinto-un (Nuage Magique)",
    slug: "kinto-un",
    description: "Nuage supersonique offert par Tortue Géniale, réservé aux personnes au cœur pur.",
    sourceLabel: "Manga Dragon Ball, Tome 1, chap. 4",
    sourceUrl: "/wiki/techniques/kinto-un",
  },
  janken: {
    name: "Janken (Pierre-Feuille-Ciseaux)",
    slug: "janken",
    description:
      "Enchaînement à mains nues (coup de poing, paume ouverte, pique aux yeux) enseigné par Son Gohan.",
    sourceLabel: "Manga Dragon Ball, Tome 1, chap. 7",
    sourceUrl: "/wiki/techniques/janken",
  },
  kamehameha: {
    name: "Kamehameha",
    slug: "kamehameha",
    description:
      "Vague d'énergie de l'École de la Tortue reproduite par Goku au premier regard (Tome 2, chap. 14) et déclinée à chaque palier.",
    sourceLabel: "Manga Dragon Ball, Tome 2, chap. 14",
    sourceUrl: "/wiki/techniques/kamehameha",
  },
  zanzoken: {
    name: "Zanzōken (Image Rémanente)",
    slug: "zanzoken",
    description:
      "Déplacement à très haute vitesse laissant des images rémanentes pour tromper l'adversaire.",
    sourceLabel: "Manga Dragon Ball, Tome 4, chap. 45",
    sourceUrl: "/wiki/techniques/zanzoken",
  },
  kyoken: {
    name: "Kyōken (Chien Enragé)",
    slug: "kyoken",
    description:
      "Attaque sauvage et imprévisible improvisée par Goku contre Jackie Chun lors du 21e Tenkaichi Budōkai.",
    sourceLabel: "Manga Dragon Ball, Tome 5, chap. 51",
    sourceUrl: "/wiki/techniques/kyoken",
  },
  "saru-ken": {
    name: "Saru-ken (Technique du Singe)",
    slug: "saru-ken",
    description:
      "Imitation acrobatique des mouvements d'un singe pour esquiver et contre-attaquer.",
    sourceLabel: "Manga Dragon Ball, Tome 5, chap. 51",
    sourceUrl: "/wiki/techniques/saru-ken",
  },
  "hasshu-ken": {
    name: "Hasshu-ken (Poing des Huit Mains)",
    slug: "hasshu-ken",
    description:
      "Parade et frappe ultra-rapides donnant l'illusion de huit bras simultanés face au Shiyō-ken de Ten Shin Han.",
    sourceLabel: "Manga Dragon Ball, Tome 11, chap. 130",
    sourceUrl: "/wiki/techniques/hasshu-ken",
  },
  "chobakuretsumaha-kamehameha": {
    name: "Super Kamehameha (Chō Kamehameha)",
    slug: "super-kamehameha",
    description:
      "Version concentrée et surpuissante du Kamehameha développée pour vaincre Piccolo Jr. au 23e Tournoi.",
    sourceLabel: "Manga Dragon Ball, Tome 16, chap. 187",
    sourceUrl: "/wiki/techniques/kamehameha",
  },
  "ashi-kamehameha": {
    name: "Kamehameha des Pieds",
    slug: "ashi-kamehameha",
    description:
      "Kamehameha projeté par les pieds pour se propulser en plein ciel avant de maîtriser le Bukūjutsu.",
    sourceLabel: "Manga Dragon Ball, Tome 16, chap. 186",
    sourceUrl: "/wiki/techniques/kamehameha",
  },
  "magari-kamehameha": {
    name: "Kamehameha Téléguidé",
    slug: "magari-kamehameha",
    description:
      "Kamehameha dont Goku courbe la trajectoire en plein vol contre Piccolo Jr. puis Raditz.",
    sourceLabel: "Manga Dragon Ball, Tome 16, chap. 188",
    sourceUrl: "/wiki/techniques/kamehameha",
  },
  bukujutsu: {
    name: "Bukūjutsu (Danse de l'Air)",
    slug: "bukujutsu",
    description:
      "Lévitation et vol par maîtrise du ki, dévoilés par Goku en finale du 23e Tenkaichi Budōkai.",
    sourceLabel: "Manga Dragon Ball, Tome 16, chap. 193",
    sourceUrl: "/wiki/techniques/bukujutsu",
  },
  "ki-sensing": {
    name: "Perception du Ki (Ki o kanjiru)",
    slug: "perception-du-ki",
    description:
      "Détection des auras et de la puissance à distance, apprise auprès de Mr. Popo et Kami-sama.",
    sourceLabel: "Manga Dragon Ball, Tome 14, chap. 164",
    sourceUrl: "/wiki/techniques/perception-du-ki",
  },
  kiai: {
    name: "Kiai (Onde de choc de ki)",
    slug: "kiai",
    description:
      "Projection d'une onde de pression invisible par les yeux ou la paume pour repousser ou creuser.",
    sourceLabel: "Manga Dragon Ball, Tome 27, chap. 318",
    sourceUrl: "/wiki/techniques/kiai",
  },
  taiyoken: {
    name: "Taiyōken (Morsure du Soleil)",
    slug: "taiyoken",
    description:
      "Éclair aveuglant émis depuis le visage, emprunté à Ten Shin Han et utilisé contre Ten Shin Han, Vegeta Ōzaru et Freezer.",
    sourceLabel: "Manga Dragon Ball, Tome 15, chap. 178",
    sourceUrl: "/wiki/techniques/taiyoken",
  },
  kaioken: {
    name: "Kaiōken",
    slug: "kaioken",
    description:
      "Technique de Maître Kaiō multipliant brièvement la force, la vitesse et le ki (×2, ×3, ×4, ×10, ×20).",
    sourceLabel: "Manga Dragon Ball, Tome 19, chap. 226",
    sourceUrl: "/wiki/techniques/kaioken",
  },
  genkidama: {
    name: "Genkidama",
    slug: "genkidama",
    description:
      "Sphère d'énergie vitale recueillie auprès des êtres vivants et astres, enseignée par Maître Kaiō.",
    sourceLabel: "Manga Dragon Ball, Tome 19, chap. 212",
    sourceUrl: "/wiki/techniques/genkidama",
  },
  telepathie: {
    name: "Télépathie & Lecture des souvenirs",
    slug: "telepathie",
    description:
      "Lecture directe des souvenirs par contact (Krilin sur Namek) et communication mentale à distance.",
    sourceLabel: "Manga Dragon Ball, Tome 24, chap. 279",
    sourceUrl: "/wiki/techniques/telepathie",
  },
  "shunkan-ido": {
    name: "Shunkan Idō (Déplacement Instantané)",
    slug: "shunkan-ido",
    description:
      "Téléportation instantanée par verrouillage d'une signature de ki, apprise sur la planète Yardrat.",
    sourceLabel: "Manga Dragon Ball, Tome 28, chap. 336",
    sourceUrl: "/wiki/techniques/shunkan-ido",
  },
  kienzan: {
    name: "Kienzan (Disque Destructeur)",
    slug: "kienzan",
    description:
      "Disque de ki tranchant utilisé contre Super Buu (Gotenks), Jiren au Tournoi du Pouvoir et Moro.",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 502",
    sourceUrl: "/wiki/techniques/kienzan",
  },
  "fusion-metamol": {
    name: "Danse de la Fusion (Metamol)",
    slug: "fusion-metamol",
    description:
      "Technique de fusion apprise dans l'Autre Monde et transmise à Goten et Trunks, puis réalisée avec Vegeta (Gogeta).",
    sourceLabel: "Manga Dragon Ball, Tome 39, chap. 469",
    sourceUrl: "/wiki/techniques/fusion-metamol",
  },
  potara: {
    name: "Fusion Potara (Vegetto)",
    slug: "fusion-potara",
    description:
      "Fusion divine grâce aux Potara des Kaïōshin pour former Vegetto contre Super Buu puis Zamasu.",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 503",
    sourceUrl: "/wiki/techniques/fusion-potara",
  },
  mafuba: {
    name: "Mafūba (Vague d'Emprisonnement)",
    slug: "mafuba",
    description:
      "Technique de scellement démoniaque apprise auprès de Tortue Géniale pour tenter de sceller Zamasu.",
    sourceLabel: "Dragon Ball Super · Saga Trunks du Futur",
    sourceUrl: "/wiki/techniques/mafuba",
  },
  hakai: {
    name: "Hakai (Destruction — Manga DBS)",
    slug: "hakai",
    description:
      "Reproduction imparfaite du ki de Destruction de Beerus contre Fusion Zamasu dans le manga Dragon Ball Super.",
    sourceLabel: "Dragon Ball Super Manga, chap. 25",
    sourceUrl: "/wiki/techniques/hakai",
  },
  ryuken: {
    name: "Ryūken (Poing du Dragon)",
    slug: "ryuken",
    description:
      "Frappe perforante invoquant un dragon d'énergie doré, employée contre Hirudegarn puis dans Dragon Ball GT.",
    sourceLabel: "Film DBZ 13 · Dragon Ball GT, ép. 47",
    sourceUrl: "/wiki/techniques/ryuken",
  },
  "10x-kamehameha": {
    name: "10x Kamehameha",
    slug: "10x-kamehameha",
    description: "Variante écarlate décuplée du Kamehameha propre au Super Saiyan 4.",
    sourceLabel: "Dragon Ball GT, ép. 35 · Super Dragon Ball Heroes",
    sourceUrl: "/wiki/techniques/kamehameha",
  },
  "kaiten-kogeki": {
    name: "Kaiten Kōgeki (Attaque Tornade)",
    slug: "kaiten-kogeki",
    description:
      "Rotation aérienne rapide utilisée dès le 21e Tenkaichi Budōkai pour briser la garde adverse.",
    sourceLabel: "Manga Dragon Ball, Tome 4, chap. 49",
    sourceUrl: "/wiki/techniques/kaiten-kogeki",
  },
  tsuranuke: {
    name: "Tsuranuke ! (Poing Perforant du Singe)",
    slug: "tsuranuke",
    description:
      "Assaut propulsé d'un seul bras concentrant toute l'énergie restante pour transpercer Piccolo Daimaō.",
    sourceLabel: "Manga Dragon Ball, Tome 14, chap. 161",
    sourceUrl: "/wiki/techniques/tsuranuke",
  },
  "meteor-combination": {
    name: "Meteor Combination",
    slug: "meteor-combination",
    description:
      "Enchaînement foudroyant de coups directs conclu par un Kaméhaméha à bout portant contre Piccolo Jr.",
    sourceLabel: "Manga Dragon Ball, Tome 16, chap. 189 · DB ép. 146",
    sourceUrl: "/wiki/techniques/meteor-combination",
  },
  "angry-kamehameha": {
    name: "Kaméhaméha Colérique (« Bakayarō ! »)",
    slug: "angry-kamehameha",
    description:
      "Vague d'énergie dorée projetée d'une seule main en Super Saiyan pour riposter à la trahison de Freezer.",
    sourceLabel: "Manga Dragon Ball, Tome 28, chap. 327",
    sourceUrl: "/wiki/techniques/kamehameha",
  },
  "barriere-ki": {
    name: "Barrière de Ki (Ki Barrier)",
    slug: "barriere-ki",
    description:
      "Bouclier protecteur de ki utilisé contre le poison du Trio de Dangers et pour préserver l'intégrité de Vegetto dans le corps de Buu.",
    sourceLabel: "Manga Dragon Ball, Tome 42, chap. 506 · DBS ép. 98",
    sourceUrl: "/wiki/techniques/barriere-ki",
  },
  "shunkan-kamehameha": {
    name: "Kaméhaméha Instantané (Warp Kamehameha)",
    slug: "shunkan-kamehameha",
    description:
      "Combinaison du Shunkan Idō et du Kaméhaméha chargé à bout portant pour désintégrer le haut du corps de Cell Parfait.",
    sourceLabel: "Manga Dragon Ball, Tome 34, chap. 401",
    sourceUrl: "/wiki/techniques/shunkan-idō",
  },
  "renzoku-energy-dan": {
    name: "Renzoku Energy Dan (Rafales de Ki)",
    slug: "renzoku-energy-dan",
    description:
      "Pluie ininterrompue de boules de ki à haute cadence déployée contre Cell Parfait puis Freezer.",
    sourceLabel: "Manga Dragon Ball, Tome 34, chap. 402",
    sourceUrl: "/wiki/techniques/renzoku-energy-dan",
  },
  "kiai-mines": {
    name: "Mines de Ki explosives",
    slug: "kiai-mines",
    description:
      "Sphères de ki dissimulées dans le sol de l'arène pour piéger Jiren au Tournoi du Pouvoir.",
    sourceLabel: "Dragon Ball Super, ép. 123",
    sourceUrl: "/wiki/sagas/tournament-of-power",
  },
  "god-bind": {
    name: "God Bind (Immobilisation Divine)",
    slug: "god-bind",
    description:
      "Technique de contention par ki divin utilisée en Super Saiyan God pour paralyser Broly en plein assaut.",
    sourceLabel: "Film Dragon Ball Super : Broly",
    sourceUrl: "/wiki/sagas/broly",
  },
  "ui-avatar": {
    name: "Avatar Géant de Ki (Ultra Instinct)",
    slug: "ui-avatar",
    description:
      "Projection colossale de ki prenant l'apparence de Goku en Ultra Instinct Maîtrisé pour maîtriser Moro-73.",
    sourceLabel: "Dragon Ball Super Manga, chap. 66",
    sourceUrl: "/wiki/sagas/moro",
  },
};

const GOKU_TRANSFORMATION_CATALOG: Record<
  string,
  Omit<SupplementalCharacterTransformation, "id">
> = {
  ozaru: {
    name: "Ōzaru (Grand Singe)",
    nameJa: "大猿",
    slug: "ozaru",
    description:
      "Transformation géante déclenchée à la pleine lune grâce à la queue de Saiyan (château de Pilaf et 21e Tournoi).",
    sourceLabel: "Manga Dragon Ball, Tome 2, chap. 21",
    sourceUrl: "/wiki/transformations/ozaru",
  },
  ssj: {
    name: "Super Saiyan",
    nameJa: "超サイヤ人",
    slug: "super-saiyan",
    description:
      "Éveil légendaire déclenché par la colère après la mort de Krilin sur Namek (×50, Super Exciting Guide).",
    sourceLabel: "Manga Dragon Ball, Tome 27, chap. 317",
    sourceUrl: "/wiki/transformations/super-saiyan",
  },
  "ssj-grade2": {
    name: "Super Saiyan Dai Ni Dankai / Dai San Dankai",
    nameJa: "超サイヤ人第2段階・第3段階",
    slug: "super-saiyan-grade-2",
    description:
      "Stades intermédiaires testés dans la Salle de l'Esprit et du Temps, écartés par Goku au profit du Full Power.",
    sourceLabel: "Manga Dragon Ball, Tome 33, chap. 387",
    sourceUrl: "/wiki/transformations/super-saiyan",
  },
  "ssj-fp": {
    name: "Super Saiyan Full Power",
    nameJa: "超サイヤ人フルパワー",
    slug: "super-saiyan-full-power",
    description:
      "Maîtrise totale du Super Saiyan à l'état naturel, éliminant la tension nerveuse et la perte d'endurance.",
    sourceLabel: "Manga Dragon Ball, Tome 33, chap. 390",
    sourceUrl: "/wiki/transformations/super-saiyan",
  },
  ssj2: {
    name: "Super Saiyan 2",
    nameJa: "超サイヤ人2",
    slug: "super-saiyan-2",
    description:
      "Débloqué durant les sept années d'entraînement dans l'Autre Monde (×100, Super Exciting Guide).",
    sourceLabel: "Manga Dragon Ball, Tome 38, chap. 458",
    sourceUrl: "/wiki/transformations/super-saiyan-2",
  },
  ssj3: {
    name: "Super Saiyan 3",
    nameJa: "超サイヤ人3",
    slug: "super-saiyan-3",
    description:
      "Forme ultime du Super Saiyan classique atteinte dans l'Autre Monde, extrêmement coûteuse en énergie sur Terre.",
    sourceLabel: "Manga Dragon Ball, Tome 40, chap. 474",
    sourceUrl: "/wiki/transformations/super-saiyan-3",
  },
  ssjg: {
    name: "Super Saiyan God",
    nameJa: "超サイヤ人ゴッド",
    slug: "super-saiyan-god",
    description:
      "Transformation au ki divin obtenue par le rituel des six Saiyans au cœur pur puis assimilée par Goku.",
    sourceLabel: "Dragon Ball Super · Saga Battle of Gods",
    sourceUrl: "/wiki/transformations/super-saiyan-god",
  },
  ssjb: {
    name: "Super Saiyan Blue (SSGSS)",
    nameJa: "超サイヤ人ブルー",
    slug: "super-saiyan-blue",
    description:
      "Combinaison du Super Saiyan avec le ki divin du Super Saiyan God, forgée sous l'entraînement de Whis.",
    sourceLabel: "Dragon Ball Super · Saga Résurrection de 'F'",
    sourceUrl: "/wiki/transformations/super-saiyan-blue",
  },
  kaioken: {
    name: "Kaiōken (×2)",
    nameJa: "界王拳（2倍）",
    slug: "kaioken",
    description:
      "Aura écarlate apprise auprès de Maître Kaiō multipliant brièvement la puissance, la vitesse et le ki (×2 contre Nappa et Vegeta).",
    sourceLabel: "Manga Dragon Ball, Tome 19, chap. 226–228",
    sourceUrl: "/wiki/transformations/kaioken",
  },
  "kaioken-x3": {
    name: "Kaiōken ×3",
    nameJa: "界王拳3倍",
    slug: "kaioken-x3",
    description:
      "Surcharge au-delà des limites corporelles recommandées par Kaiō, permettant à Goku de dominer Vegeta (18 000 BP) au corps à corps.",
    sourceLabel: "Manga Dragon Ball, Tome 19, chap. 229",
    sourceUrl: "/wiki/transformations/kaioken",
  },
  "kaioken-x4": {
    name: "Kaiōken ×4",
    nameJa: "界王拳4倍",
    slug: "kaioken-x4",
    description:
      "Poussée critique déployée pour repousser le Canon Garric de Vegeta lors du duel sur Terre.",
    sourceLabel: "Manga Dragon Ball, Tome 19, chap. 231",
    sourceUrl: "/wiki/transformations/kaioken",
  },
  "kaioken-x10": {
    name: "Kaiōken ×10",
    nameJa: "界王拳10倍",
    slug: "kaioken-x10",
    description:
      "Atteint après l'entraînement à 100 G vers Namek ; employé face à Freezer (forme finale) et plus tard combiné au Super Saiyan Blue contre Hit.",
    sourceLabel: "Manga Dragon Ball, Tome 24 & 26, chap. 270 / 311",
    sourceUrl: "/wiki/transformations/kaioken",
  },
  "kaioken-x20": {
    name: "Kaiōken ×20",
    nameJa: "界王拳20倍",
    slug: "kaioken-x20",
    description:
      "Palier maximal du Kaiōken classique déclenché contre Freezer à 50 % sur Namek, puis superposé au Super Saiyan Blue au Tournoi du Pouvoir.",
    sourceLabel: "Manga Dragon Ball, Tome 26, chap. 313",
    sourceUrl: "/wiki/transformations/kaioken",
  },
  "super-kaioken": {
    name: "Super Kaiōken (Super Saiyan + Kaiōken)",
    nameJa: "超界王拳",
    slug: "super-kaioken",
    description:
      "Combinaison du Super Saiyan et du Kaiōken utilisée par Goku dans l'Au-delà face à Paikuhan en finale du Tournoi de l'Au-delà (Anime DBZ ép. 199).",
    sourceLabel: "Anime Dragon Ball Z, ép. 199",
    sourceUrl: "/wiki/transformations/super-kaioken",
  },
  "ssjb-kaioken": {
    name: "Super Saiyan Blue Kaiōken",
    nameJa: "超サイヤ人ブルー界王拳",
    slug: "super-saiyan-blue-kaioken",
    description:
      "Superposition du Kaiōken (×10 contre Hit, ×20 au Tournoi du Pouvoir) au contrôle parfait du Super Saiyan Blue.",
    sourceLabel: "Dragon Ball Super, ép. 39 & 109",
    sourceUrl: "/wiki/transformations/super-saiyan-blue",
  },
  "ui-sign": {
    name: "Ultra Instinct Sign (Omen)",
    nameJa: "身勝手の極意“兆”",
    slug: "ultra-instinct-sign",
    description:
      "Prémice de l'état autonome divin permettant d'esquiver instinctivement sans passer par la pensée.",
    sourceLabel: "Dragon Ball Super · Tournoi du Pouvoir",
    sourceUrl: "/wiki/transformations/ultra-instinct",
  },
  ui: {
    name: "Ultra Instinct Maîtrisé (Migatte no Gokui)",
    nameJa: "身勝手の極意",
    slug: "ultra-instinct",
    description:
      "Accomplissement complet de la technique des Anges aux cheveux argentés, porté à la maîtrise volontaire contre Moro.",
    sourceLabel: "Dragon Ball Super · Tournoi du Pouvoir / Saga Moro",
    sourceUrl: "/wiki/transformations/ultra-instinct",
  },
  "true-ui": {
    name: "Véritable Ultra Instinct (True UI)",
    nameJa: "真・身勝手の極意",
    slug: "ultra-instinct",
    description:
      "Variante personnelle forgée contre Gas permettant à Goku d'employer l'Ultra Instinct tout en canalisant ses émotions Saiyan.",
    sourceLabel: "Dragon Ball Super Manga · Saga Granolah, chap. 85",
    sourceUrl: "/wiki/transformations/ultra-instinct",
  },
  "golden-ozaru": {
    name: "Golden Ōzaru (Grand Singe Doré)",
    nameJa: "黄金大猿",
    slug: "golden-ozaru",
    description:
      "Stade intermédiaire de Grand Singe doré précédant l'éveil du Super Saiyan 4 sur la planète Tsuful.",
    sourceLabel: "Dragon Ball GT, ép. 33–34",
    sourceUrl: "/wiki/transformations/super-saiyan-4",
  },
  ssj4: {
    name: "Super Saiyan 4",
    nameJa: "超サイヤ人4",
    slug: "super-saiyan-4",
    description:
      "Synthèse du pouvoir du Golden Ōzaru et de la raison humaine (DBGT) ou éveil par la magie de Neva (Daima).",
    sourceLabel: "Dragon Ball GT, ép. 34 · Dragon Ball Daima",
    sourceUrl: "/wiki/transformations/super-saiyan-4",
  },
  "ssj4-limit-breaker": {
    name: "Super Saiyan 4 Limit Breaker",
    nameJa: "超サイヤ人4・限界突破",
    slug: "super-saiyan-4",
    description: "Forme transcendée propre à Xeno Goku dans Super Dragon Ball Heroes.",
    sourceLabel: "Super Dragon Ball Heroes · Big Bang Mission",
    sourceUrl: "/wiki/transformations/super-saiyan-4",
  },
};

function buildTechniques(
  keys: readonly string[],
  seedOffset: number,
): SupplementalCharacterTechnique[] {
  return keys
    .map((key, idx) => {
      const entry = GOKU_TECH_CATALOG[key];
      if (!entry) return null;
      return { id: -(9300 + seedOffset * 40 + idx), ...entry };
    })
    .filter((item): item is SupplementalCharacterTechnique => item !== null);
}

function buildTransformations(
  keys: readonly string[],
  seedOffset: number,
): SupplementalCharacterTransformation[] {
  return keys
    .map((key, idx) => {
      const entry = GOKU_TRANSFORMATION_CATALOG[key];
      if (!entry) return null;
      return { id: -(9200 + seedOffset * 20 + idx), ...entry };
    })
    .filter((item): item is SupplementalCharacterTransformation => item !== null);
}

const SAGA_PROGRESSION_ORDER = [
  "pilaf",
  "tournament-21",
  "red-ribbon",
  "uranai-baba",
  "tournament-22b",
  "piccolo-daimao",
  "tournament-23",
  "saiyan",
  "namek",
  "saga_freezer",
  "retour_sur_terre",
  "androids",
  "cell",
  "great-saiyaman",
  "buu",
  "oav2008",
  "end-of-z",
  "god",
  "golden-frieza",
  "champa",
  "future-trunks",
  "tournament-of-power",
  "broly",
  "moro",
  "granolah",
  "black-frieza",
  "super-hero",
] as const;

const GOKU_NEW_TECHNIQUES_BY_SAGA: Record<string, readonly string[]> = {
  pilaf: ["nyoibo", "kinto-un", "janken", "kamehameha"],
  "tournament-21": ["zanzoken", "kyoken", "saru-ken", "kaiten-kogeki"],
  "red-ribbon": [],
  "uranai-baba": [],
  "tournament-22b": ["hasshu-ken"],
  "piccolo-daimao": ["tsuranuke"],
  "tournament-23": [
    "ki-sensing",
    "taiyoken",
    "ashi-kamehameha",
    "chobakuretsumaha-kamehameha",
    "magari-kamehameha",
    "bukujutsu",
    "meteor-combination",
    "kiai",
  ],
  saiyan: ["kaioken", "genkidama"],
  namek: ["telepathie"],
  saga_freezer: ["angry-kamehameha"],
  retour_sur_terre: ["shunkan-ido"],
  androids: [],
  cell: ["shunkan-kamehameha", "renzoku-energy-dan"],
  "great-saiyaman": [],
  buu: ["fusion-metamol", "potara", "kienzan", "barriere-ki", "ryuken"],
  oav2008: [],
  "end-of-z": [],
  god: [],
  "golden-frieza": [],
  champa: [],
  "future-trunks": ["mafuba", "hakai"],
  "tournament-of-power": ["kiai-mines"],
  broly: ["god-bind"],
  moro: ["ui-avatar"],
  granolah: [],
  "black-frieza": [],
  "super-hero": [],
};

function resolveCumulativeTechniques(sagaKey: string): string[] {
  const idx = SAGA_PROGRESSION_ORDER.indexOf(sagaKey as (typeof SAGA_PROGRESSION_ORDER)[number]);
  const limit = idx >= 0 ? idx : SAGA_PROGRESSION_ORDER.length - 1;
  const collected: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i <= limit; i++) {
    const step = SAGA_PROGRESSION_ORDER[i]!;
    for (const tech of GOKU_NEW_TECHNIQUES_BY_SAGA[step] ?? []) {
      if (seen.has(tech)) continue;
      seen.add(tech);
      collected.push(tech);
    }
  }
  return collected;
}

/**
 * Provides complete cumulative transformations and techniques for every
 * Son Goku saga and alternate version so Goku retains all earlier abilities
 * as the story progresses.
 */
export function resolveSupplementalGokuSagaAbilities(
  characterSlug: string,
  sagaSlug: string | null | undefined,
): {
  transformations: readonly SupplementalCharacterTransformation[];
  techniques: readonly SupplementalCharacterTechnique[];
} {
  const s = (sagaSlug ?? "").toLowerCase();

  if (characterSlug === "son-goku-xeno") {
    return {
      transformations: buildTransformations(
        ["ssj", "ssj2", "ssj3", "ssj4", "ssj4-limit-breaker"],
        1,
      ),
      techniques: buildTechniques([...resolveCumulativeTechniques("buu"), "10x-kamehameha"], 1),
    };
  }

  if (characterSlug === "son-goku-cc") {
    return {
      transformations: buildTransformations(
        ["ssj", "ssj2", "ssj3", "ssjg", "ssjb", "ssjb-kaioken", "ui-sign", "ui"],
        2,
      ),
      techniques: buildTechniques(resolveCumulativeTechniques("super-hero"), 2),
    };
  }

  if (characterSlug === "son-goku-god-fusion" || characterSlug === "son-goku-jump-force") {
    return {
      transformations: buildTransformations(["ssj", "ssj2", "ssj3", "ssjg", "ssjb", "ui"], 3),
      techniques: buildTechniques(resolveCumulativeTechniques("tournament-of-power"), 3),
    };
  }

  if (s === "saga_bardock") {
    return { transformations: [], techniques: [] };
  }

  if (s === "daima" || s.includes("daima")) {
    return {
      transformations: buildTransformations(["kaioken", "ssj", "ssj2", "ssj3", "ssj4"], 26),
      techniques: buildTechniques(resolveCumulativeTechniques("buu"), 26),
    };
  }
  if (s === "gt-black-star") {
    return {
      transformations: buildTransformations(["kaioken", "ssj", "ssj2", "ssj3"], 27),
      techniques: buildTechniques(resolveCumulativeTechniques("buu"), 27),
    };
  }
  if (s.startsWith("gt-")) {
    return {
      transformations: buildTransformations(
        ["kaioken", "ssj", "ssj2", "ssj3", "golden-ozaru", "ssj4"],
        28,
      ),
      techniques: buildTechniques([...resolveCumulativeTechniques("buu"), "10x-kamehameha"], 28),
    };
  }

  const transformsBySaga: Record<string, readonly string[]> = {
    pilaf: ["ozaru"],
    "tournament-21": ["ozaru"],
    "red-ribbon": ["ozaru"],
    "uranai-baba": ["ozaru"],
    "tournament-22b": ["ozaru"],
    "piccolo-daimao": ["ozaru"],
    "tournament-23": [],
    saiyan: ["kaioken", "kaioken-x3", "kaioken-x4"],
    namek: ["kaioken", "kaioken-x3", "kaioken-x4", "kaioken-x10"],
    saga_freezer: ["kaioken", "kaioken-x3", "kaioken-x4", "kaioken-x10", "kaioken-x20", "ssj"],
    retour_sur_terre: ["kaioken", "kaioken-x10", "kaioken-x20", "ssj"],
    androids: ["kaioken", "kaioken-x10", "kaioken-x20", "ssj"],
    cell: ["kaioken", "kaioken-x10", "kaioken-x20", "ssj", "ssj-grade2", "ssj-fp"],
    "great-saiyaman": ["kaioken", "kaioken-x10", "kaioken-x20", "ssj", "super-kaioken", "ssj2"],
    buu: ["kaioken", "kaioken-x10", "kaioken-x20", "ssj", "super-kaioken", "ssj2", "ssj3"],
    oav2008: ["kaioken", "kaioken-x10", "kaioken-x20", "ssj", "super-kaioken", "ssj2", "ssj3"],
    "end-of-z": ["kaioken", "kaioken-x10", "kaioken-x20", "ssj", "super-kaioken", "ssj2", "ssj3"],
    god: ["kaioken", "kaioken-x20", "ssj", "ssj2", "ssj3", "ssjg"],
    "golden-frieza": ["kaioken", "kaioken-x20", "ssj", "ssj2", "ssj3", "ssjg", "ssjb"],
    champa: [
      "kaioken",
      "kaioken-x10",
      "kaioken-x20",
      "ssj",
      "ssj2",
      "ssj3",
      "ssjg",
      "ssjb",
      "ssjb-kaioken",
    ],
    "future-trunks": [
      "kaioken",
      "kaioken-x10",
      "kaioken-x20",
      "ssj",
      "ssj2",
      "ssj3",
      "ssjg",
      "ssjb",
      "ssjb-kaioken",
    ],
    "tournament-of-power": [
      "kaioken",
      "kaioken-x20",
      "ssj",
      "ssj2",
      "ssj3",
      "ssjg",
      "ssjb",
      "ssjb-kaioken",
      "ui-sign",
      "ui",
    ],
    broly: [
      "kaioken",
      "kaioken-x20",
      "ssj",
      "ssj2",
      "ssj3",
      "ssjg",
      "ssjb",
      "ssjb-kaioken",
      "ui-sign",
      "ui",
    ],
    moro: [
      "kaioken",
      "kaioken-x20",
      "ssj",
      "ssj2",
      "ssj3",
      "ssjg",
      "ssjb",
      "ssjb-kaioken",
      "ui-sign",
      "ui",
    ],
    granolah: [
      "kaioken",
      "kaioken-x20",
      "ssj",
      "ssj2",
      "ssj3",
      "ssjg",
      "ssjb",
      "ssjb-kaioken",
      "ui-sign",
      "true-ui",
      "ui",
    ],
    "black-frieza": [
      "kaioken",
      "kaioken-x20",
      "ssj",
      "ssj2",
      "ssj3",
      "ssjg",
      "ssjb",
      "ssjb-kaioken",
      "ui-sign",
      "true-ui",
      "ui",
    ],
    "super-hero": [
      "kaioken",
      "kaioken-x20",
      "ssj",
      "ssj2",
      "ssj3",
      "ssjg",
      "ssjb",
      "ssjb-kaioken",
      "ui-sign",
      "true-ui",
      "ui",
    ],
  };

  const sagaIdx = SAGA_PROGRESSION_ORDER.indexOf(s as (typeof SAGA_PROGRESSION_ORDER)[number]);
  const seed = sagaIdx >= 0 ? sagaIdx + 4 : 29;
  const transformKeys = transformsBySaga[s] ?? [];
  const techKeys = resolveCumulativeTechniques(sagaIdx >= 0 ? s : "buu");

  return {
    transformations: buildTransformations(transformKeys, seed),
    techniques: buildTechniques(techKeys, seed),
  };
}

export function isKidBuuCharacter(character: { id: number; slug: string; name: string }): boolean {
  return (
    character.id === 90 ||
    character.slug === "kid-buu-majin-buu-pur" ||
    character.slug === "kid-buu" ||
    /kid\s*buu|majin\s*buu\s*pur/i.test(character.name)
  );
}

function withGokuCuratedVisual(variant: CharacterVariant): CharacterVariant {
  if (verifiedCharacterVariantImage(variant.image, variant.evidence)) return variant;
  const visual = resolveCharacterSagaVisual(variant.slug, 1, variant.sagaSlug);
  if (!visual) return variant;
  return {
    ...variant,
    image: visual.image,
    evidence: buildCuratedImageEvidence(visual.image, visual.sourceTitle),
  };
}

/**
 * Appends missing canonical sagas (Bardock, GT, Daima) for Son Goku when they
 * are not yet present in `bot.db_character_variants`, and attaches verified
 * manga panel visuals to any Goku saga variant lacking a verified image.
 */
export function enrichSonGokuVariants(loadedVariants: CharacterVariant[]): CharacterVariant[] {
  const existingSagaSlugs = new Set(loadedVariants.map((v) => v.sagaSlug));
  const missing = GOKU_SUPPLEMENTAL_SAGAS.filter(
    ({ sagaSlug }) => !existingSagaSlugs.has(sagaSlug),
  ).map(({ variant }) => variant);
  return [...loadedVariants, ...missing].map(withGokuCuratedVisual);
}
