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
    label: "Statut canon (DBFR)",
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
];

export const KID_BUU_SUPPLEMENTAL_COMPLEMENTARY_SECTIONS: ReadonlyArray<{
  key: string;
  label: string;
  accent: "gold" | "cyan" | "green" | "orange";
  body: string;
}> = [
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
    label: "Données Canoniques & Databooks Officiels",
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
    kind: "canon_reference",
    label: "Manga Dragon Ball, Tome 42, chapitres 508–517 (Akira Toriyama, Shueisha)",
    url: "/wiki/manga/20508",
  },
  {
    n: 2,
    kind: "databook",
    label: "Daizenshuu 2 : Story Guide — Chapitre final & portrait de Majin Buu Pur",
    url: "/wiki/databooks/2",
  },
  {
    n: 3,
    kind: "databook",
    label: "Chōzenshū 4 : Dragon Ball Super Encyclopedia (planche 24)",
    url: "/wiki/databooks/19",
  },
  {
    n: 4,
    kind: "databook",
    label: "Daizenshuu 7 : Daijiten — Dictionnaire des techniques & personnages",
    url: "/wiki/databooks/4",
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
    relationType: "Autre incarnation",
    name: "Majin Boo (Bon)",
    nameJa: "魔人ブウ（善）",
    image: null,
    slug: "majin-boo",
    description: "Expulsé du corps de Buu ; protège Mr Satan face à Kid Buu sur le Kaiōshinkai.",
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
    relationType: "Témoin / Distraction décisive",
    name: "Mr Satan",
    nameJa: "ミスター・サタン",
    image: null,
    slug: "mr-satan",
    description: "Convainc les Terriens de donner leur ki pour le Super Genkidama.",
    sortOrder: 3,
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
    label: "Données Canoniques & Databooks Officiels",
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
      transformations: [
        {
          id: -9201,
          name: "Super Saiyan 4 (Limit Breaker)",
          nameJa: "超サイヤ人4（限界突破）",
          slug: "super-saiyan-4",
          description:
            "Forme signature de Xeno Goku dans Super Dragon Ball Heroes, si puissante que Chronoa en restreint l'usage.",
          sourceLabel: "Super Dragon Ball Heroes",
          sourceUrl: "/wiki/sagas/prison-planet",
        },
      ],
      techniques: [
        {
          id: -9301,
          name: "10x Kamehameha & Ryūken",
          slug: "kamehameha",
          description:
            "Combine le Kamehameha rouge décuplé, le Nyoibō et le Poing du Dragon pour protéger les lignes temporelles.",
          sourceLabel: "Super Dragon Ball Heroes",
          sourceUrl: "/wiki/techniques/kamehameha",
        },
      ],
    };
  }

  if (characterSlug === "son-goku-cc") {
    return {
      transformations: [
        {
          id: -9202,
          name: "Super Saiyan Blue & Ultra Instinct",
          nameJa: "超サイヤ人ブルー・身勝手の極意",
          slug: "ultra-instinct",
          description:
            "Goku Capsule Corp maîtrise le Super Saiyan Blue, l'Ultra Instinct et l'énergie de l'Arbre Universel.",
          sourceLabel: "Super Dragon Ball Heroes",
          sourceUrl: "/wiki/sagas/big-bang-mission",
        },
      ],
      techniques: [
        {
          id: -9302,
          name: "Kamehameha Divin & Shunkan Idō",
          slug: "kamehameha",
          description: "Enchaînements divins et téléportation instantanée en combat multiversel.",
          sourceLabel: "Super Dragon Ball Heroes",
          sourceUrl: "/wiki/techniques/kamehameha",
        },
      ],
    };
  }

  if (s === "daima" || s.includes("daima")) {
    return {
      transformations: [
        {
          id: -9203,
          name: "Super Saiyan 1 / 2 / 3 & Super Saiyan 4 (Daima)",
          nameJa: "超サイヤ人4（DAIMA）",
          slug: "super-saiyan-4",
          description:
            "Éveille le SSJ1, SSJ2, SSJ3 dans son corps miniaturisé puis débloque le Super Saiyan 4 dans le Royaume des Démons grâce à Neva.",
          sourceLabel: "Dragon Ball Daima",
          sourceUrl: "/wiki/sagas/daima",
        },
      ],
      techniques: [
        {
          id: -9303,
          name: "Nyoibō & Kamehameha",
          slug: "kamehameha",
          description:
            "Reprend le bâton magique Nyoibō pour compenser sa taille réduite et achève Gomah d'un Kamehameha.",
          sourceLabel: "Dragon Ball Daima",
          sourceUrl: "/wiki/techniques/kamehameha",
        },
      ],
    };
  }

  if (s.startsWith("gt-")) {
    return {
      transformations:
        s === "gt-black-star"
          ? [
              {
                id: -9204,
                name: "Super Saiyan & Super Saiyan 3 (mini)",
                nameJa: "超サイヤ人3",
                slug: "super-saiyan-3",
                description:
                  "Conserve l'accès au Super Saiyan et brièvement au SSJ3 malgré son rajeunissement.",
                sourceLabel: "Dragon Ball GT, ép. 1–24",
                sourceUrl: "/wiki/sagas/gt-black-star",
              },
            ]
          : [
              {
                id: -9205,
                name: "Golden Ōzaru & Super Saiyan 4",
                nameJa: "黄金大猿・超サイヤ人4",
                slug: "super-saiyan-4",
                description:
                  "Fusionne la puissance du Grand Singe Doré et la raison humaine pour atteindre le Super Saiyan 4.",
                sourceLabel: "Dragon Ball GT, ép. 34–64",
                sourceUrl: "/wiki/sagas/gt-baby",
              },
            ],
      techniques: [
        {
          id: -9304,
          name: "10x Kamehameha · Ryūken · Super Genkidama",
          slug: "kamehameha",
          description:
            "Déploie le Kamehameha x10 contre Baby, le Poing du Dragon contre Super C-17 et le Super Genkidama universel contre Omega Shenron.",
          sourceLabel: "Dragon Ball GT",
          sourceUrl: "/wiki/techniques/kamehameha",
        },
      ],
    };
  }

  return {
    transformations: [],
    techniques: [
      {
        id: -9305,
        name: "Kamehameha & arts martiaux de l'École de la Tortue",
        slug: "kamehameha",
        description:
          "Technique signature transmise par Tortue Géniale et déclinée à chaque palier de puissance de Son Goku.",
        sourceLabel: "Manga Dragon Ball · Daizenshuu 7",
        sourceUrl: "/wiki/techniques/kamehameha",
      },
    ],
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

/**
 * Appends missing canonical sagas (Bardock, GT, Daima) for Son Goku when they
 * are not yet present in `bot.db_character_variants`.
 */
export function enrichSonGokuVariants(loadedVariants: CharacterVariant[]): CharacterVariant[] {
  const existingSagaSlugs = new Set(loadedVariants.map((v) => v.sagaSlug));
  const missing = GOKU_SUPPLEMENTAL_SAGAS.filter(
    ({ sagaSlug }) => !existingSagaSlugs.has(sagaSlug),
  ).map(({ variant }) => variant);
  if (missing.length === 0) return loadedVariants;
  return [...loadedVariants, ...missing];
}
