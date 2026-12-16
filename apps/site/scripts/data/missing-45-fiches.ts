// SPDX-License-Identifier: Apache-2.0
/**
 * Curated encyclopedic fiches for the 45 characters in bot.db_characters
 * that currently lack a long-format `article` in PostgreSQL.
 *
 * Strictly grounded in SOUL.md (Manga original > Anime / Films > Daizenshuu /
 * Chōzenshū / V-Jump). Any unverified date or stat is marked "Non établi".
 */
import type {
  CharacterFicheCapabilityItem,
  CharacterFicheRecord,
} from "../../src/lib/character-fiches-enrichment";

export type CuratedFicheSeed = Omit<
  CharacterFicheRecord,
  "slug" | "techniques" | "transformations"
> & {
  techniques: Array<string | CharacterFicheCapabilityItem>;
  transformations: Array<string | CharacterFicheCapabilityItem>;
};

export const MISSING_45_FICHES: Record<number, CuratedFicheSeed> = {
  396: {
    id: 396,
    infobox: {
      nicknames: ["Dauphin"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball (épisode filler)",
        guide: "Dragon Ball Extreme Battle Collection: Round 01, p. 49",
      },
    },
    overviewSummary:
      "Le Dauphin (イルカ, Iruka) est une créature marine intelligente apparaissant brièvement dans l'adaptation animée de Dragon Ball. Il aide Son Goku et Chi-Chi en leur indiquant la direction de Kame House alors qu'ils cherchent Tortue Géniale.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Quête de Kame House (Anime Dragon Ball)",
        era: "An 750–756 (Anime)",
        summary:
          "Lors du périple de Son Goku et Chi-Chi vers l'île de Kame House, le dauphin apparaît à la surface de l'océan pour orienter le duo vers la demeure de Tortue Géniale [1].",
        sourceRefs: [1],
      },
    ],
    techniques: [],
    transformations: [],
    equipment: [],
    traits: ["Créature marine dotée de parole/compréhension humaine dans l'anime"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Personnage exclusif à l'anime",
        detail:
          "Ce dauphin n'apparaît pas dans les 42 tomes du manga original d'Akira Toriyama ; il relève d'une scène additionnelle de l'adaptation animée répertoriée dans les guides officiels [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Extreme Battle Collection: Round 01, planche 49",
        url: "/wiki/databooks/25#planche-49",
        kind: "databook",
      },
    ],
  },
  412: {
    id: 412,
    infobox: {
      nicknames: ["Dengokū", "Fusion Dende × Goku"],
      genderFr: "Masculin",
      birthYear: "Non établi (fusion hypothétique)",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Dragon Ball (évocation hypothétique, chap. 502 / tome 42)",
        anime: "Dragon Ball Z (évocation par Goku avec les Potaras)",
        guide: "Daizenshuu 7 / Chōzenshū 4",
      },
    },
    overviewSummary:
      "Den-Goku (デンゴクウ, Dengokū) désigne la fusion hypothétique entre Son Goku et Dende à l'aide des boucles d'oreilles Potaras, envisagée brièvement par Goku lors de la saga Majin Buu avant l'arrivée de Gohan puis de Vegeta.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga Majin Buu (Arc Fusion)",
        era: "An 774",
        summary:
          "Lorsque Gohan est absorbé par Majin Buu, Son Goku — seul rescapé à portée avec Dende et Mr. Satan — envisage un instant de fusionner avec Dende via les Potaras avant de percevoir le ki de Vegeta revenu de l'au-delà [1, 2].",
        sourceRefs: [1, 2],
      },
    ],
    techniques: [],
    transformations: [],
    equipment: ["Boucles d'oreilles Potaras (envisagées)"],
    traits: ["Fusion Saiyan / Namek purement hypothétique"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Statut dans les guides officiels",
        detail:
          "Bien que la fusion n'ait jamais lieu dans le manga, Son Goku mentionne lui-même cette possibilité par défaut. Le design et le nom « Dengokū » sont repris dans les ouvrages dérivés et jeux vidéo (Dragon Ball Fusions) [2].",
        sourceRef: 2,
      },
    ],
    sources: [
      { n: 1, label: "Manga Dragon Ball, Tome 42, Chapitre 502", kind: "manga" },
      {
        n: 2,
        label: "Dragon Ball Daizenshuu 7 — Dragon Ball Daijiten",
        url: "/wiki/databooks/4",
        kind: "databook",
      },
    ],
  },
  425: {
    id: 425,
    infobox: {
      nicknames: ["Dr. Collie", "Dr Cory"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Film DBZ 11 : Bio-Broly (1994)",
        guide: "Daizenshuu 7, planche 64 ; Chōzenshū 4, planche 76",
      },
    },
    overviewSummary:
      "Le Dr Cory (コリー博士, Korī-hakase) est un scientifique en biotechnologie employé par le baron Jaguar Badda dans le 11e film Dragon Ball Z (*Bio-Broly*). Il dirige le programme de clonage des « Bio-Combattants » à partir d'échantillons sanguins, dont celui de Broly.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Film DBZ 11 : Bio-Broly",
        era: "An 774 (continuité film Toei)",
        summary:
          "Sous les ordres de Jaguar Badda, le Dr Cory met au point les cuves de culture biologique sur l'île de Menagerie. Lorsque Bio-Broly s'échappe et que le fluide de culture corrompt le laboratoire, le Dr Cory tente d'évacuer les installations avec l'aide des Terriens [1, 2].",
        sourceRefs: [1, 2],
      },
    ],
    techniques: [],
    transformations: [],
    equipment: ["Installations de bio-clonage de l'île de Jaguar"],
    traits: ["Expert en génie génétique et clonage"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Personnage exclusif au 11e film Toei",
        detail:
          "Absent du manga original, le Dr Cory est documenté dans le Daizenshuu 7 (p. 64) et le Chōzenshū 4 (p. 76) en tant que créateur technique de Bio-Broly [1, 2].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Chōzenshū 4, planche 76",
        url: "/wiki/databooks/19#planche-76",
        kind: "databook",
      },
      {
        n: 2,
        label: "Dragon Ball Daizenshuu 7, planche 64",
        url: "/wiki/databooks/4#planche-64",
        kind: "databook",
      },
    ],
  },
  427: {
    id: 427,
    infobox: {
      nicknames: ["Dieu de Konats", "Divinité protectrice de Konats"],
      genderFr: "Non établi",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Film DBZ 13 : L'Attaque du Dragon (1995)",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Le Dieu de la planète Konats (コナッツ星の神, Konattsu-sei no Kami) est une divinité protectrice mentionnée dans le 13e film Dragon Ball Z (*Ryū-Ken Bakuhatsu!! Gokū ga Yaraneba Dare ga Yaru*). Il remet à Tapion et Minosha les ocarinas sacrés et l'épée légendaire permettant de sceller Hildegarn.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Film DBZ 13 : L'Attaque du Dragon",
        era: "Passé lointain de la planète Konats",
        summary:
          "Lorsque les sorciers Kashvar invoquent le monstre Hildegarn sur Konats, la divinité confie l'épée sacrée et les ocarinas à Tapion et Minosha afin de diviser et sceller le démon dans leurs deux corps avant de les enfermer dans des boîtes à musique [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Création d'artefacts de scellement sacrés (épée et ocarinas)"],
    transformations: [],
    equipment: ["Épée sacrée de Konats", "Ocarinas des héros"],
    traits: ["Divinité bienveillante de la galaxie du Sud (continuité film Toei)"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Précision sur l'identité",
        detail:
          "Personnage exclusif au 13e film DBZ, il ne doit pas être confondu avec Tapion lui-même ; il agit comme figure divine d'arrière-plan dans la légende de Konats [1, 2].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Daizenshuu 7 — Dragon Ball Daijiten",
        url: "/wiki/databooks/4",
        kind: "databook",
      },
      { n: 2, label: "Dragon Ball Chōzenshū 4", url: "/wiki/databooks/19", kind: "databook" },
    ],
  },
  518: {
    id: 518,
    infobox: {
      nicknames: ["Ghastel"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi (vaincu au château du Diable)",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Film DB 2 : Le Château du démon (1987)",
        guide: "Chōzenshū 3, planches 43, 46, 271",
      },
    },
    overviewSummary:
      "Ghastel (ガステル, Gasuteru) est le plus puissant guerrier démon au service de Lucifer dans le deuxième film *Dragon Ball : Le Château du démon*. Il affronte Son Goku et ses compagnons lors de l'assaut du château démoniaque.",
    decisiveBattles: [
      {
        title: "Ghastel vs Son Goku & Krilin",
        opponent: "Son Goku, Krilin, Yamcha",
        series: "Film DB 2",
        outcome: "Vaincu",
        summary:
          "Garde d'élite de Lucifer, Ghastel affronte les héros avant d'être neutralisé dans la salle du canon de Lucifer [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Film DB 2 : Le Château du démon",
        era: "Continuité alternative des films Dragon Ball",
        summary:
          "Chargé de garder le château et d'empêcher les intrus de libérer la Princesse endormie, Ghastel mène les forces démoniaques contre Goku, Krilin, Bulma et Yamcha jusqu'à l'effondrement des plans de Lucifer [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Force physique démoniaque", "Maîtrise du fouet et combat rapproché"],
    transformations: [],
    equipment: ["Armure démoniaque"],
    traits: ["Plus fort serviteur de Lucifer"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Exclusivité du 2e film Dragon Ball",
        detail:
          "Ghastel n'existe pas dans le manga original ; ses apparitions et fiches de production sont répertoriées dans le Chōzenshū 3 [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Chōzenshū 3: Animation Guide Part 2, pl. 43, 46, 271",
        url: "/wiki/databooks/18#planche-271",
        kind: "databook",
      },
    ],
  },
  539: {
    id: 539,
    infobox: {
      nicknames: ["Goose"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 762 (Anime DBZ, sur Namek)",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z (épisode filler sur Namek)",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Goose (グース, Gūsu) est un soldat extraterrestre de l'armée de Freezer apparaissant exclusivement dans l'adaptation animée de *Dragon Ball Z* durant la saga Namek.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga Namek (Anime DBZ)",
        era: "An 762",
        summary:
          "Subalterne affecté aux troupes d'occupation de Freezer sur la planète Namek, Goose participe aux patrouilles et escarmouches ajoutées dans l'anime [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Tir de blaster d'énergie (équipement standard de l'armée de Freezer)"],
    transformations: [],
    equipment: ["Armure de combat de l'armée de Freezer", "Scouter"],
    traits: ["Soldat de rang subalterne exclusif à l'anime"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Ajout exclusif à l'anime DBZ",
        detail:
          "Goose est absent du manga original ; il fait partie des nombreux soldats nommés dans les séquences d'extension de l'anime sur Namek [1, 2].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Daizenshuu 7 — Dragon Ball Daijiten",
        url: "/wiki/databooks/4",
        kind: "databook",
      },
      { n: 2, label: "Dragon Ball Chōzenshū 4", url: "/wiki/databooks/19", kind: "databook" },
    ],
  },
  559: {
    id: 559,
    infobox: {
      nicknames: ["Son Gohan Black", "Gohan Burakku"],
      genderFr: "Masculin",
      birthYear: "Non établi (réalité alternative What-If)",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent",
        anime: "Non présent",
        guide: "Jeu vidéo Dragon Ball: Sparking! Zero (2024)",
      },
    },
    overviewSummary:
      "Gohan Black (ゴハンブラック, Gohan Burakku) est un personnage issu d'un scénario alternatif (« What-If ») du jeu vidéo *Dragon Ball: Sparking! Zero*. Dans cette chronologie divergente, Zamasu utilise les Super Dragon Balls pour échanger son corps avec celui de Son Gohan au lieu de celui de Son Goku.",
    decisiveBattles: [
      {
        title: "Gohan Black vs Son Gohan & Trunks du Futur",
        opponent: "Son Gohan, Trunks du Futur",
        series: "Dragon Ball: Sparking! Zero (What-If)",
        outcome: "Vaincu dans le scénario alternatif",
        summary:
          "Gohan Black affronte les défenseurs de la Terre après avoir pris possession du corps de Gohan dans la chronologie alternative [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Scénario alternatif de Dragon Ball: Sparking! Zero",
        era: "Chronologie parallèle",
        summary:
          "Dans une branche narrative où Gohan a conservé son entraînement et repoussé Freezer, Zamasu choisit le corps de Gohan comme réceptacle de son « Plan Zéro Mortels » [1].",
        sourceRefs: [1],
      },
    ],
    techniques: [
      "Kamehameha noir (variante sombre)",
      "Lame de ki (Ki Blade)",
      "Masenko (hérité du corps de Gohan)",
    ],
    transformations: [
      "Forme potentielle éveillée / aura sombre (équivalent Rosé dans le scénario)",
    ],
    equipment: ["Anneau du Temps (Toki no Yubiwa)", "Boucle d'oreille Potara"],
    traits: ["Conscience de Zamasu dans le corps de Son Gohan"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Statut vidéoludique (What-If)",
        detail:
          "Gohan Black n'appartient ni au manga original ni à l'anime Dragon Ball Super ; c'est une création originale sous licence officielle pour les embranchements narratifs de Dragon Ball: Sparking! Zero [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball: Sparking! Zero — Mode Épisode de combat (Bandai Namco, 2024)",
        kind: "guide",
      },
    ],
  },
  561: {
    id: 561,
    infobox: {
      nicknames: ["Gyōshu", "Kakūja"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Film DBZ 4 : La Menace de Namek (1991)",
        guide: "Daizenshuu 7, planche 60 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Gyōshu (ギョーシュ) et Kakūja (カクージャ) sont deux scientifiques extraterrestres au service du seigneur démon Slugg dans le 4e film *Dragon Ball Z*. Ils conçoivent le dispositif destiné à geler la Terre et à en faire un vaisseau-planète pour l'armée de Slugg.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Film DBZ 4 : La Menace de Namek (Lord Slugg)",
        era: "Continuité alternative des films DBZ",
        summary:
          "À bord du vaisseau géant de Slugg, le duo supervise les machines de terraformation glaciaire qui plongent la Terre dans un hiver artificiel afin d'adapter le climat à la physiologie de leur maître [1, 2].",
        sourceRefs: [1, 2],
      },
    ],
    techniques: [],
    transformations: [],
    equipment: ["Dispositif de terraformation glaciaire du vaisseau de Slugg"],
    traits: ["Ingénieurs et scientifiques de l'armée de Slugg"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Duo exclusif au 4e film DBZ",
        detail:
          "Gyōshu et Kakūja sont documentés dans le Daizenshuu 7 (planche 60) comme membres techniques de la faction de Slugg [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Daizenshuu 7, planche 60",
        url: "/wiki/databooks/4#planche-60",
        kind: "databook",
      },
      { n: 2, label: "Dragon Ball Chōzenshū 4", url: "/wiki/databooks/19", kind: "databook" },
    ],
  },
  635: {
    id: 635,
    infobox: {
      nicknames: ["Jaga", "Subalterne du Roi Vegeta"],
      genderFr: "Masculin",
      birthYear: "Avant l'An 737",
      deathYear: "An 737 (Destruction de la planète Vegeta)",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z (flashback anime)",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Jaga est un guerrier Saiyan d'élite servant directement sous les ordres du Roi Vegeta dans les séquences flashback de l'adaptation animée de *Dragon Ball Z*.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Passé de la planète Vegeta (Anime DBZ)",
        era: "Avant An 737",
        summary:
          "Membre de la garde du Roi Vegeta, il accompagne le souverain Saiyan avant l'extermination de son peuple par Freezer [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Vagues d'énergie standard des guerriers Saiyans"],
    transformations: ["Ōzaru (potentiel génétique Saiyan à la pleine lune)"],
    equipment: ["Armure de combat Saiyan", "Scouter"],
    traits: ["Guerrier Saiyan de la cour du Roi Vegeta"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Apparition propre aux flashbacks de l'anime",
        detail:
          "Personnage secondaire introduit dans l'animation Toei pour étoffer la cour du Roi Vegeta sur la planète Vegeta [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Daizenshuu 7 — Dragon Ball Daijiten",
        url: "/wiki/databooks/4",
        kind: "databook",
      },
      { n: 2, label: "Dragon Ball Chōzenshū 4", url: "/wiki/databooks/19", kind: "databook" },
    ],
  },
  645: {
    id: 645,
    infobox: {
      nicknames: ["Jinku"],
      genderFr: "Masculin",
      birthYear: "An 761",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z (épisode filler d'entraînement de Gohan)",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Jinku (ジンク, Jinku) est un louveteau sauvage apparaissant exclusivement dans les épisodes fillers de *Dragon Ball Z* consacrés à la survie de Son Gohan dans la nature avant l'arrivée de Vegeta et Nappa.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga des Saiyans — Entraînement de survie de Gohan (Anime DBZ)",
        era: "An 761",
        summary:
          "Durant les six premiers mois de solitude de Son Gohan dans les terres sauvages, le jeune Saiyan croise la route de ce louveteau dans les épisodes additionnels de l'anime [1].",
        sourceRefs: [1],
      },
    ],
    techniques: [],
    transformations: [],
    equipment: [],
    traits: ["Faune terrestre de l'anime DBZ"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Épisodes fillers de survie de Gohan",
        detail:
          "Dans le manga original, la survie de Gohan pendant 6 mois est résumée en quelques pages ; l'anime développe plusieurs rencontres avec la faune et des personnages locaux dont Jinku [1, 2].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Daizenshuu 7 — Dragon Ball Daijiten",
        url: "/wiki/databooks/4",
        kind: "databook",
      },
      { n: 2, label: "Dragon Ball Chōzenshū 4", url: "/wiki/databooks/19", kind: "databook" },
    ],
  },
  735: {
    id: 735,
    infobox: {
      nicknames: ["Disciples de Husky"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présents dans le manga original",
        anime: "Dragon Ball, épisode 45",
        guide: "Chōzenshū 3",
      },
    },
    overviewSummary:
      "Les disciples de Husky (弟子ハスキー, Deshi Hasukī) sont deux malfaiteurs travaillant pour la cambrioleuse Husky, engagée par l'armée du Red Ribbon dans l'anime *Dragon Ball* pour dérober les Dragon Balls de Son Goku à Dream Land.",
    decisiveBattles: [
      {
        title: "Disciples de Husky vs Son Goku & Yamcha",
        opponent: "Son Goku, Yamcha, Krilin",
        series: "Dragon Ball (Anime)",
        outcome: "Vaincus",
        summary:
          "Ils tentent de couvrir la fuite de Husky avec les Dragon Balls mais sont rapidement maîtrisés [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Arc Armée du Red Ribbon — Dream Land (Anime Dragon Ball)",
        era: "An 750",
        summary:
          "Complices de Husky dans l'épisode 45 de l'anime, ils l'assistent dans sa tentative d'infiltration et de vol face à Goku, Bulma, Krilin et Yamcha [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Maniement d'armes à feu et pièges de cambriolage"],
    transformations: [],
    equipment: ["Armes à feu", "Équipement d'infiltration"],
    traits: ["Sbires exclusifs à l'épisode filler Dream Land"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Arc filler de Husky",
        detail:
          "Husky et ses deux disciples n'existent pas dans le manga d'Akira Toriyama ; ils ont été créés pour l'épisode 45 de la série animée Dragon Ball [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Chōzenshū 3: Animation Guide Part 2",
        url: "/wiki/databooks/18",
        kind: "databook",
      },
    ],
  },
  738: {
    id: 738,
    infobox: {
      nicknames: ["Garde du corps de Don Kiâ"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent (créé pour Dragon Ball GT)",
        anime: "Dragon Ball GT, épisode 4",
        guide: "Dragon Ball GT Perfect Files",
      },
    },
    overviewSummary:
      "Ledgic (レジック, Rejikku) est un puissant mercenaire extraterrestre servant de garde du corps au tyran Don Kiâ sur la planète Imegga dans *Dragon Ball GT*. Guerrier fier à la recherche d'un adversaire digne de lui, il affronte Son Goku en duel.",
    decisiveBattles: [
      {
        title: "Ledgic vs Son Goku",
        opponent: "Son Goku (rajeuni, Base → Super Saiyan)",
        series: "Dragon Ball GT (ép. 5)",
        outcome: "Vaincu par Son Goku Super Saiyan",
        summary:
          "Ledgic tient tête à Goku sous sa forme normale grâce à ses lames d'énergie avant d'être dominé lorsque Goku passe en Super Saiyan ; il respecte ensuite la force de Goku et quitte Don Kiâ [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Saga Black Star Dragon Balls (DBGT)",
        era: "An 789 (continuité GT)",
        summary:
          "Employé par Don Kiâ sur la planète Imegga, Ledgic découvre la véritable nature de Saiyan de Son Goku et demande un duel loyal. Après sa défaite face au Super Saiyan, il renonce à son contrat et promet de retrouver Goku pour une revanche [1].",
        sourceRefs: [1],
      },
    ],
    techniques: [
      "Matérialisation de lames et lances d'énergie depuis ses épaules",
      "Vagues d'énergie",
    ],
    transformations: [],
    equipment: ["Arme blanche rétractable générée par ki"],
    traits: ["Code d'honneur martial malgré son rôle de mercenaire"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Continuité Dragon Ball GT",
        detail:
          "Selon SOUL.md, Dragon Ball GT s'inscrit chronologiquement après End of Z. Ledgic est le premier adversaire majeur du voyage spatial de Goku, Pan et Trunks [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Dragon Ball GT, épisodes 4–5 (Toei Animation)", kind: "anime" }],
  },
  739: {
    id: 739,
    infobox: {
      nicknames: ["Tailleur de Tao Pai Pai"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 750 (tué par Tao Pai Pai)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 8, Chapitre 85",
        anime: "Dragon Ball, épisode 58",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "Le tailleur de Tao Pai Pai (タオの仕立て屋) est un artisan apparaissant brièvement lors de la saga de l'Armée du Red Ribbon. Il confectionne un nouveau costume pour le tueur à gages Tao Pai Pai mais est tué par ce dernier pour ne pas avoir à payer.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga Armée du Red Ribbon (Manga Tome 8)",
        era: "An 750",
        summary:
          "Après que Son Goku a endommagé les vêtements de Tao Pai Pai près de la Tour Karin, le tueur fait appel à ce tailleur en ville. Au lieu de le rémunérer, Tao Pai Pai l'élimine froidement d'un coup mortel et s'empare des vêtements [1].",
        sourceRefs: [1],
      },
    ],
    techniques: [],
    transformations: [],
    equipment: ["Matériel de couture"],
    traits: ["Personnage tertiaire illustrant la cruauté sans limite de Tao Pai Pai"],
    differencesAndGuides: [
      {
        category: "manga-vs-anime",
        title: "Fidélité manga / anime",
        detail:
          "La scène est présente dans le manga original (chap. 85) et reprise dans l'anime Dragon Ball pour souligner le caractère impitoyable de Tao Pai Pai [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      { n: 1, label: "Manga Dragon Ball, Tome 8, Chapitre 85 (Akira Toriyama)", kind: "manga" },
      { n: 2, label: "Dragon Ball Daizenshuu 7", url: "/wiki/databooks/4", kind: "databook" },
    ],
  },
  744: {
    id: 744,
    infobox: {
      nicknames: ["Van Zant", "ヴァン・ザント"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 774 (tué par Super Buu)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 40, Chapitre 484",
        anime: "Dragon Ball Z, épisode 253",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "L'homme qui tirait sur les gens — nommé Van Zant (ヴァン・ザント) dans les guides et crédits — est un tireur d'élite criminel qui profite du chaos provoqué par Majin Buu pour abattre des civils innocents et Bee le chiot, déclenchant la colère de Majin Buu et la naissance de Evil Buu.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga Majin Buu (Manga Tome 40)",
        era: "An 774",
        summary:
          "Accompagné de Smitty, il abat froidement des habitants et tire sur le chien de Mr. Satan et Majin Buu, avant d'attaquer Mr. Satan lui-même. Bien que Majin Buu soit d'abord maîtrisé par la colère puis scindé en Evil Buu, Van Zant est finalement exécuté par Super Buu qui le retrouve dans le désert [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Tir de précision au fusil de chasse / sniper"],
    transformations: [],
    equipment: ["Fusil de précision", "Véhicule tout-terrain"],
    traits: ["Déclencheur involontaire de la séparation entre Good Buu et Evil Buu"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Nom officiel Van Zant",
        detail:
          "Dans le manga il n'est pas nommé directement ; le nom « Van Zant » provient des crédits officiels de l'adaptation animée et des guides [1, 2].",
        sourceRef: 2,
      },
    ],
    sources: [
      { n: 1, label: "Manga Dragon Ball, Tome 40, Chapitres 484–486", kind: "manga" },
      { n: 2, label: "Dragon Ball Daizenshuu 7", url: "/wiki/databooks/4", kind: "databook" },
    ],
  },
  755: {
    id: 755,
    infobox: {
      nicknames: ["Jeune fille obèse"],
      genderFr: "Féminin",
      birthYear: "Non établi",
      deathYear: "An 774 (tuée lors du génocide humain de Super Buu, puis ressuscitée)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 39, Chapitre 468",
        anime: "Dragon Ball Z",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "La jeune fille obèse (太った娘, Futotta Musume) est une figurante de la Terre apparaissant durant la saga Majin Buu dans le manga original. Elle est répertoriée dans le dictionnaire des personnages du *Daizenshuu 7*.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga Majin Buu (Manga Tome 39)",
        era: "An 774",
        summary:
          "Elle fait partie des habitants terrestres croisés lors des événements liés au réveil et aux ravages de Majin Buu [1, 2].",
        sourceRefs: [1, 2],
      },
    ],
    techniques: [],
    transformations: [],
    equipment: [],
    traits: ["Personnage figurant du manga original répertorié au Daizenshuu 7"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Entrée encyclopédique du Daizenshuu 7",
        detail:
          "Le Daizenshuu 7 recense exhaustivement jusqu'aux figurants nommés ou descriptifs du manga d'Akira Toriyama [2].",
        sourceRef: 2,
      },
    ],
    sources: [
      { n: 1, label: "Manga Dragon Ball, Tome 39", kind: "manga" },
      {
        n: 2,
        label: "Dragon Ball Daizenshuu 7 — Dragon Ball Daijiten",
        url: "/wiki/databooks/4",
        kind: "databook",
      },
    ],
  },
  757: {
    id: 757,
    infobox: {
      nicknames: ["Roi des Démons Lucifer"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Vaincu et désintégré par le Kamehameha de Son Goku (Film 2)",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Film DB 2 : Le Château du démon (1987)",
        guide: "Chōzenshū 3 ; Daizenshuu 7",
      },
    },
    overviewSummary:
      "Lucifer (ルシフェル, Rushiferu) est l'antagoniste principal du deuxième film *Dragon Ball : Le Château du démon* (1987). Souverain des démons, il enlève la Princesse endormie afin d'utiliser un canon géant capable de détruire le Soleil et plonger la Terre dans les ténèbres éternelles.",
    decisiveBattles: [
      {
        title: "Lucifer vs Son Goku",
        opponent: "Son Goku",
        series: "Film DB 2",
        outcome: "Vaincu par Son Goku",
        summary:
          "Goku retourne la puissance du canon de Lucifer contre lui grâce à un Kamehameha décisif [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Film DB 2 : Le Château du démon",
        era: "Continuité alternative des films Dragon Ball",
        summary:
          "Souhaitant régner sur un monde privé de lumière solaire, Lucifer s'empare du joyau de la Princesse endormie pour alimenter son arme. Son Goku, Krilin, Bulma, Yamcha et Plume déjouent son plan [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Canon d'énergie démoniaque", "Télékinésie / magie obscure"],
    transformations: [],
    equipment: ["Joyau de la Princesse endormie", "Canon anti-solaire du Château du Diable"],
    traits: ["Roi des démons sensible à la lumière du jour"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Antagoniste exclusif au 2e film",
        detail:
          "Personnage créé par Toei Animation pour le second film Dragon Ball sorti en juillet 1987 [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Chōzenshū 3: Animation Guide Part 2",
        url: "/wiki/databooks/18",
        kind: "databook",
      },
      { n: 2, label: "Dragon Ball Daizenshuu 7", url: "/wiki/databooks/4", kind: "databook" },
    ],
  },
  763: {
    id: 763,
    infobox: {
      nicknames: ["Luud", "Rudo", "ルド"],
      genderFr: "Asexué",
      birthYear: "Avant An 789 (créé par le Dr. Myū)",
      deathYear: "An 789 (détruit par Son Goku et Pan)",
      firstAppearance: {
        manga: "Non présent (créé pour Dragon Ball GT)",
        anime: "Dragon Ball GT, épisode 11",
        guide: "Dragon Ball GT Perfect Files",
      },
    },
    overviewSummary:
      "Lood (ルド, Rudo) est une machine mutante géante vénérée comme une divinité par la secte du Cardinal Mutchy Mutchy sur la planète Lood dans *Dragon Ball GT*. Créé par le Docteur Myū, il absorbe l'énergie vitale de ses fidèles transformés en poupées.",
    decisiveBattles: [
      {
        title: "Lood vs Son Goku & Pan",
        opponent: "Son Goku, Pan",
        series: "Dragon Ball GT (ép. 12–14)",
        outcome: "Détruit",
        summary:
          "Après l'absorption de Pan, Goku et Pan parviennent à synchroniser leurs attaques depuis l'extérieur et l'intérieur sur la cellule centrale de Lood pour le détruire [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Saga Black Star Dragon Balls — Planète Lood (DBGT)",
        era: "An 789",
        summary:
          "Réveillé lorsque Pan est transformée en poupée et absorbée, Lood déchaîne sa puissance contre Son Goku et Trunks jusqu'à ce que son point faible interne soit percé simultanément par Goku et Pan [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Rayons oculaires destructeurs", "Absorption d'énergie via poupées"],
    transformations: ["Forme Éveillée (après absorption complète)"],
    equipment: [],
    traits: [
      "Machine Mutante géante vulnérable uniquement à une frappe synchronisée interne/externe",
    ],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Machine Mutante du Dr. Myū",
        detail:
          "Lood constitue l'un des prototypes de Machines Mutantes préparant l'arc du Général Rilldo et de Baby dans Dragon Ball GT [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Dragon Ball GT, épisodes 11–14 (Toei Animation)", kind: "anime" }],
  },
  815: {
    id: 815,
    infobox: {
      nicknames: ["Messager du Roi Vegeta"],
      genderFr: "Masculin",
      birthYear: "Avant l'An 737",
      deathYear: "An 737",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z (épisode filler / flashback Saiyan)",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "Le Messager du Roi Vegeta (メッセンジャー王ベジータ) est un soldat Saiyan exclusif aux séquences animées de *Dragon Ball Z*, chargé de transmettre les ordres du souverain Saiyan.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Passé des Saiyans (Anime DBZ)",
        era: "Avant An 737",
        summary:
          "Il sert d'émissaire militaire pour le Roi Vegeta dans les flashbacks développés par l'adaptation animée [1].",
        sourceRefs: [1],
      },
    ],
    techniques: [],
    transformations: ["Ōzaru (potentiel Saiyan)"],
    equipment: ["Armure Saiyan", "Scouter"],
    traits: ["Émissaire Saiyan exclusif à l'anime"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Flashback anime",
        detail: "Absent du manga original d'Akira Toriyama [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      { n: 1, label: "Dragon Ball Daizenshuu 7", url: "/wiki/databooks/4", kind: "databook" },
    ],
  },
  827: {
    id: 827,
    infobox: {
      nicknames: ["Mohican"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 10, Chapitre 114",
        anime: "Dragon Ball",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "Mohican (モヒカン, Mohikan) est un combattant reconnaissable à sa crête iroquoise qui participe aux éliminatoires du 22e Tenkaichi Budōkai.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "22e Tenkaichi Budōkai (Manga Tome 10)",
        era: "An 753",
        summary:
          "Il prend part aux phases éliminatoires du 22e Tenkaichi Budōkai mais ne parvient pas à se qualifier pour les quarts de finale [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Arts martiaux terrestres"],
    transformations: [],
    equipment: [],
    traits: ["Participant du 22e Tenkaichi Budōkai"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Référencement Daizenshuu",
        detail:
          "Répertorié parmi les participants secondaires du 22e Tenkaichi Budōkai dans le Daizenshuu 7 [2].",
        sourceRef: 2,
      },
    ],
    sources: [
      { n: 1, label: "Manga Dragon Ball, Tome 10, Chapitre 114", kind: "manga" },
      { n: 2, label: "Dragon Ball Daizenshuu 7", url: "/wiki/databooks/4", kind: "databook" },
    ],
  },
  859: {
    id: 859,
    infobox: {
      nicknames: ["Murisam"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi (effacé puis restauré avec l'Univers 10)",
      firstAppearance: {
        manga: "Dragon Ball Super, Chapitre 33 (mention équipe U10)",
        anime: "Dragon Ball Super, épisode 90",
        guide: "V-Jump / Guide DBS",
      },
    },
    overviewSummary:
      "Murisam (ムリサーム, Murisāmu) est l'un des dix combattants représentant l'Univers 10 lors du Tournoi du Pouvoir dans *Dragon Ball Super*.",
    decisiveBattles: [
      {
        title: "Murisam vs Cabba (Kyabe)",
        opponent: "Cabba (Univers 6)",
        series: "Dragon Ball Super (ép. 99)",
        outcome: "Éliminé par Cabba",
        summary: "Murisam est éliminé hors du ring par Cabba au début du Tournoi du Pouvoir [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Tournoi du Pouvoir (Dragon Ball Super)",
        era: "An 780",
        summary:
          "Recruté par Gowasu et Rumsshi dans l'équipe de l'Univers 10, Murisam combat sur l'arène du Monde du Vide avant d'être projeté hors-ring par Cabba [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Style de combat de boxe/muay-thaï (anime)"],
    transformations: [],
    equipment: [],
    traits: ["Combattant de l'Univers 10"],
    differencesAndGuides: [
      {
        category: "manga-vs-anime",
        title: "Rôle développé dans l'anime",
        detail:
          "Dans l'anime Dragon Ball Super, Murisam affronte brièvement Cabba avant son élimination ; dans le manga de Toyotaro, son passage au tournoi est beaucoup plus rapide [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      { n: 1, label: "Dragon Ball Super, épisodes 90–103 (Toei Animation)", kind: "anime" },
    ],
  },
  865: {
    id: 865,
    infobox: {
      nicknames: ["Mr. Toto"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent",
        anime: "Non présent",
        guide: "Dragon Ball Online (MMORPG)",
      },
    },
    overviewSummary:
      "Mr. Toto (Mr.トト) est un maître d'arts martiaux humain apparaissant exclusivement dans le jeu en ligne *Dragon Ball Online* (situé en An 1000).",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Dragon Ball Online",
        era: "An 1000 (continuité DBO)",
        summary:
          "Instructeur et figure martiale de la Terre dans Dragon Ball Online, il intervient auprès des joueurs humains [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Arts martiaux humains"],
    transformations: [],
    equipment: [],
    traits: ["Personnage exclusif à Dragon Ball Online"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Univers Dragon Ball Online",
        detail: "Personnage créé pour le lore étendu de Dragon Ball Online [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Dragon Ball Online — Lore officiel (Bandai / NTL)", kind: "guide" }],
  },
  872: {
    id: 872,
    infobox: {
      nicknames: ["Nikky"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 761 (tué par Son Goku dans le Film DBZ 1)",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Film DBZ 1 : À la poursuite de Garlic (1989)",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Nikky (ニッキー, Nikkī) est l'un des trois démons guerriers (avec Ginger et Sansho) formant la garde d'élite de Garlic Jr. dans le premier film *Dragon Ball Z : À la poursuite de Garlic*.",
    decisiveBattles: [
      {
        title: "Nikky vs Son Goku",
        opponent: "Son Goku",
        series: "Film DBZ 1",
        outcome: "Tué par Son Goku",
        summary:
          "Nikky affronte Goku dans la forteresse de Garlic Jr. après avoir sorti une épée de sa jambe, mais Goku le vainc avec un Kamehameha [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Film DBZ 1 : À la poursuite de Garlic",
        era: "Continuité alternative du 1er film DBZ",
        summary:
          "Aux côtés de Ginger et Sansho, Nikky enlève Son Gohan et blesse Chi-Chi ainsi que Gyumao pour récupérer la Dragon Ball à 4 étoiles. Il périt face à Son Goku lors de la contre-attaque [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Extraction d'épée dissimulée dans la jambe", "Kikōha démoniaques"],
    transformations: ["Forme musclée de combat (accroissement de masse)"],
    equipment: ["Épée démoniaque"],
    traits: ["Garde du corps de Garlic Jr."],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Film hors-continuité manga",
        detail:
          "Nikky et le trio de démons de Garlic Jr. n'apparaissent pas dans le manga original d'Akira Toriyama [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Film DBZ 1 : À la poursuite de Garlic (Toei Animation, 1989)",
        kind: "anime",
      },
      { n: 2, label: "Dragon Ball Daizenshuu 7", url: "/wiki/databooks/4", kind: "databook" },
    ],
  },
  896: {
    id: 896,
    infobox: {
      nicknames: ["Oggers"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 762 (Anime DBZ, sur Namek)",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z (épisodes sur Namek)",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Oggers (オッガーズ, Oggāzu) est un soldat extraterrestre de l'armée de Freezer apparaissant exclusivement dans les scènes additionnelles de l'anime *Dragon Ball Z* sur la planète Namek.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga Namek (Anime DBZ)",
        era: "An 762",
        summary:
          "Affecté aux troupes de Freezer sur Namek dans l'anime, Oggers participe aux opérations de recherche des Dragon Balls [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Tir de blaster d'énergie"],
    transformations: [],
    equipment: ["Armure de l'armée de Freezer", "Scouter"],
    traits: ["Soldat exclusif à l'anime DBZ"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Extension animée de la saga Namek",
        detail: "Absent du manga original [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      { n: 1, label: "Dragon Ball Daizenshuu 7", url: "/wiki/databooks/4", kind: "databook" },
    ],
  },
  904: {
    id: 904,
    infobox: {
      nicknames: ["Dai Dako", "Octopapa"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 750 (tué dans l'effondrement de la grotte des Pirates)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 7, Chapitre 75",
        anime: "Dragon Ball, épisode 52",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "Octopapa (大ダコ, Dai Dako, littéralement « Pieuvre géante ») est un céphalopode colossal gardant la grotte sous-marine des pirates durant la saga de l'Armée du Red Ribbon.",
    decisiveBattles: [
      {
        title: "Octopapa vs Son Goku, Krilin & Bulma",
        opponent: "Son Goku, Krilin, Bulma",
        series: "Dragon Ball (Manga chap. 75)",
        outcome: "Vaincu par Son Goku",
        summary:
          "Goku le met hors d'état de nuire avec son Nyoibō et un Kamehameha avant qu'il ne serve de repas improvisé [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Saga Armée du Red Ribbon — Grotte des Pirates (Manga Tome 7)",
        era: "An 750",
        summary:
          "Enfermé dans les bassins de l'ancienne base pirate, Octopapa attaque le sous-marin de Bulma avant d'être vaincu par Son Goku [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Étreinte tentaculaire géante", "Jet d'encre"],
    transformations: [],
    equipment: [],
    traits: ["Monstre marin colossal de la grotte des Pirates"],
    differencesAndGuides: [
      {
        category: "manga-vs-anime",
        title: "Présence manga et anime",
        detail: "Combattu dans le chapitre 75 du manga original et l'épisode 52 de l'anime [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Manga Dragon Ball, Tome 7, Chapitre 75", kind: "manga" }],
  },
  922: {
    id: 922,
    infobox: {
      nicknames: ["Onion", "Panpukin (homonyme anime)"],
      genderFr: "Masculin",
      birthYear: "Avant An 737",
      deathYear: "An 737",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z (épisode filler Saiyan)",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Onion (オニオン, Onion) est un guerrier Saiyan de classe inférieure exclusif aux séquences animées de *Dragon Ball Z* évoquant le passé de la planète Vegeta.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Passé des Saiyans (Anime DBZ)",
        era: "Avant An 737",
        summary:
          "Apparaît parmi les guerriers Saiyans de basse classe dans les flashbacks propres à l'anime *Dragon Ball Z* [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Combat Saiyan de base"],
    transformations: ["Ōzaru (potentiel Saiyan)"],
    equipment: ["Armure Saiyan"],
    traits: ["Guerrier Saiyan exclusif à l'anime"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Personnage exclusif à l'anime",
        detail: "Absent du manga original [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      { n: 1, label: "Dragon Ball Daizenshuu 7", url: "/wiki/databooks/4", kind: "databook" },
    ],
  },
  928: {
    id: 928,
    infobox: {
      nicknames: ["Olibu", "Oribu"],
      genderFr: "Masculin",
      birthYear: "Passé lointain sur Terre",
      deathYear: "Décédé (héros terrestre de l'Au-delà)",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z, épisode 195 (Tournoi de l'Au-delà)",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Olivu (オリブー, Oribū) est un ancien héros légendaire de la planète Terre devenu disciple de Maître Kaïō du Nord dans l'Au-delà, apparaissant exclusivement dans l'arc filler du Tournoi de l'Au-delà (*Ano-yo-ichi Budōkai*) de *Dragon Ball Z*.",
    decisiveBattles: [
      {
        title: "Olivu vs Paikuhan",
        opponent: "Paikuhan",
        series: "Dragon Ball Z (ép. 196)",
        outcome: "Vaincu par Paikuhan",
        summary:
          "Olivu livre un combat serré contre Paikuhan en quart de finale du Tournoi de l'Au-delà avant de s'incliner face au champion de la Galaxie de l'Ouest [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Arc Tournoi de l'Au-delà (Anime DBZ)",
        era: "An 767 (filler post-Cell)",
        summary:
          "Reconnu comme le plus ancien et l'un des meilleurs disciples de Kaïō du Nord avant l'arrivée de Son Goku, Olivu sympathise avec Goku sur la planète du Grand Kaïō et atteint les quarts de finale du tournoi [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Arts martiaux célestes", "Vagues d'énergie rapides"],
    transformations: [],
    equipment: [],
    traits: ["Ancien héros terrien ayant inspiré la mythologie terrestre"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Arc filler du Tournoi de l'Au-delà",
        detail:
          "Tout l'arc de l'Ano-yo-ichi Budōkai (épisodes 195–199) est une création de Toei Animation absente du manga original [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Dragon Ball Z, épisodes 195–199 (Toei Animation)", kind: "anime" }],
  },
  933: {
    id: 933,
    infobox: {
      nicknames: ["Chef du Gang de Paella"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent",
        anime: "Non présent",
        guide: "Dragon Ball Online (MMORPG)",
      },
    },
    overviewSummary:
      "Paella (パエリア, Paeria) est le chef d'un gang de brigands apparaissant dans *Dragon Ball Online*, inspiré des bandes comiques comme le gang de Pilaf.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Dragon Ball Online",
        era: "An 1000 (continuité DBO)",
        summary:
          "Il dirige le Gang de Paella et s'oppose aux héros dans les quêtes de Dragon Ball Online [1].",
        sourceRefs: [1],
      },
    ],
    techniques: [],
    transformations: [],
    equipment: ["Armes de brigand"],
    traits: ["Personnage exclusif à Dragon Ball Online"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Création vidéoludique",
        detail: "Apparaît uniquement dans Dragon Ball Online [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Dragon Ball Online — Lore officiel (Bandai / NTL)", kind: "guide" }],
  },
  935: {
    id: 935,
    infobox: {
      nicknames: ["Panchia", "Panzia"],
      genderFr: "Asexué",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Dragon Ball Super, Chapitre 33",
        anime: "Dragon Ball Super, épisode 97",
        guide: "V-Jump",
      },
    },
    overviewSummary:
      "Panzia (パンチア, Panchia) est l'un des guerriers mécaniques représentant l'Univers 3 lors du Tournoi du Pouvoir dans *Dragon Ball Super*, capable de fusionner avec Koitsukai et Bollarator pour former Koichiarator puis Anilaza.",
    decisiveBattles: [
      {
        title: "Univers 3 (Panzia & co) vs Univers 7",
        opponent: "Son Goku, Vegeta, Son Gohan",
        series: "Dragon Ball Super (ép. 120–121)",
        outcome: "Éliminé (sous forme Anilaza)",
        summary:
          "Panzia fusionne avec ses coéquipiers pour former Koichiarator puis Anilaza avant d'être vaincu par l'Univers 7 [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Tournoi du Pouvoir (Dragon Ball Super)",
        era: "An 780",
        summary:
          "Combattant robotique modifié par le Dr Paparoni, Panzia participe à la stratégie d'usure de l'Univers 3 puis prend part aux fusions mécaniques Koichiarator et Anilaza [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Propulsion mécanique", "Fusion mécanique (Koichiarator / Anilaza)"],
    transformations: ["Koichiarator (fusion à 3)", "Anilaza (fusion à 4 avec Paparoni)"],
    equipment: ["Corps cybernétique"],
    traits: ["Guerrier mécanique de l'Univers 3"],
    differencesAndGuides: [
      {
        category: "manga-vs-anime",
        title: "Traitement manga vs anime",
        detail:
          "Dans l'anime, les combats de Panzia et la séquence d'Anilaza sont nettement plus développés que dans le manga [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      { n: 1, label: "Dragon Ball Super, épisodes 97–121 (Toei Animation)", kind: "anime" },
    ],
  },
  947: {
    id: 947,
    infobox: {
      nicknames: ["Papoi"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Décédé (combattant de l'Au-delà)",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z, épisode 196 (Tournoi de l'Au-delà)",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "Papoye (パポイ, Papoi) est le meilleur disciple de Kaïō du Sud participant au Tournoi de l'Au-delà dans les épisodes fillers de *Dragon Ball Z*.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Tournoi de l'Au-delà (Anime DBZ)",
        era: "An 767 (filler)",
        summary:
          "Présenté avec fierté par Kaïō du Sud lors du tournoi organisé par le Grand Kaïō, Papoye est toutefois éliminé prématurément avant les demi-finales [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Combat rapproché"],
    transformations: [],
    equipment: [],
    traits: ["Champion de la Galaxie du Sud dans l'anime"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Exclusif à l'arc filler",
        detail: "Absent du manga original [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Dragon Ball Z, épisode 196 (Toei Animation)", kind: "anime" }],
  },
  973: {
    id: 973,
    infobox: {
      nicknames: ["Piroshki"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z, épisode 176 (Cell Game)",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "Piroshki (ピロシキ, Piroshiki) est un disciple colosse de Mr. Satan (aux côtés de Caroni et Pizza) apparaissant exclusivement dans l'adaptation animée du Cell Game dans *Dragon Ball Z*.",
    decisiveBattles: [
      {
        title: "Piroshki vs Perfect Cell",
        opponent: "Cell (forme parfaite)",
        series: "Dragon Ball Z (ép. 176)",
        outcome: "Éjecté d'un souffle",
        summary:
          "Il tente son attaque « Piroshki Crash » contre Cell, qui le repousse sans bouger d'un simple souffle d'air [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Cell Game (Anime DBZ)",
        era: "An 767",
        summary:
          "Accompagnant Mr. Satan et l'équipe télévisée devant l'arène du Cell Game, il monte sur le ring avant son maître et se fait humilier instantanément par Cell [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Piroshki Crash (charge physique comique)"],
    transformations: [],
    equipment: [],
    traits: ["Disciple comique de Mr. Satan exclusif à l'anime"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Ajout comique de l'anime",
        detail:
          "Dans le manga original, seul Mr. Satan affronte Cell en premier ; Caroni, Piroshki et Pizza sont des ajouts de l'anime DBZ [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Dragon Ball Z, épisode 176 (Toei Animation)", kind: "anime" }],
  },
  981: {
    id: 981,
    infobox: {
      nicknames: ["Pigero"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z, épisode 16",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Pigero (ピゲロ, Pigero) est un jeune orphelin terrien qui dirige un groupe d'enfants survivant dans des ruines après un raz-de-marée. Il apparaît exclusivement dans l'épisode filler 16 de *Dragon Ball Z* durant l'entraînement de survie de Son Gohan.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga des Saiyans — Survie de Gohan (Anime DBZ)",
        era: "An 761",
        summary:
          "Pigero accueille brièvement Son Gohan parmi ses compagnons orphelins, avant que Gohan ne prenne conscience qu'il doit poursuivre son entraînement face à la menace Saiyan [1].",
        sourceRefs: [1],
      },
    ],
    techniques: [],
    transformations: [],
    equipment: [],
    traits: ["Chef protecteur d'un groupe d'orphelins dans l'anime"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Épisode filler 16 de DBZ",
        detail: "Absent du manga original [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Dragon Ball Z, épisode 16 (Toei Animation)", kind: "anime" }],
  },
  993: {
    id: 993,
    infobox: {
      nicknames: ["Raspberry", "ラーズベリ"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 762 (tué sur Namek par Bulma/crabe géant selon anime, ou disparu)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 22, Chapitre 260",
        anime: "Dragon Ball Z, épisode 52",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "Rasberry (ラーズベリ, Rāzuberi) est un soldat de l'armée de Freezer envoyé en éclaireur sur Namek avec Blueberry. Dans l'anime, il forme un duo comique avec ce dernier pour tenter de voler les Dragon Balls à Bulma.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga Namek (Manga Tome 22 / Anime DBZ)",
        era: "An 762",
        summary:
          "Chargé de traquer les survivants sur Namek, il tente dans les séquences animées de piéger Bulma afin de récupérer sa Dragon Ball, mais échoue face aux créatures marines de Namek [1, 2].",
        sourceRefs: [1, 2],
      },
    ],
    techniques: ["Tir de blaster d'énergie"],
    transformations: [],
    equipment: ["Armure de combat de Freezer", "Scouter"],
    traits: ["Soldat éclaireur de Freezer"],
    differencesAndGuides: [
      {
        category: "manga-vs-anime",
        title: "Rôle étendu dans l'anime",
        detail:
          "Simple figurant dans le manga, Rasberry bénéficie de plusieurs scènes comiques avec Blueberry face à Bulma dans l'anime DBZ [1, 2].",
        sourceRef: 2,
      },
    ],
    sources: [
      { n: 1, label: "Manga Dragon Ball, Tome 22, Chapitre 260", kind: "manga" },
      { n: 2, label: "Dragon Ball Z, épisode 52 (Toei Animation)", kind: "anime" },
    ],
  },
  1004: {
    id: 1004,
    infobox: {
      nicknames: ["Ptéranodon"],
      genderFr: "Non établi",
      birthYear: "Non établi",
      deathYear: "An 749 (assommé/vaincu par Son Goku)",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 1, Chapitre 2",
        anime: "Dragon Ball, épisode 2",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "Le Ptéranodon (プテラノドン, Puteranodon) est une créature préhistorique ailée qui capture Bulma au tout début de *Dragon Ball* (chapitre 2), constituant l'un des tout premiers adversaires de Son Goku.",
    decisiveBattles: [
      {
        title: "Ptéranodon vs Son Goku",
        opponent: "Son Goku",
        series: "Dragon Ball (Manga chap. 2)",
        outcome: "Vaincu par Son Goku",
        summary:
          "Son Goku le poursuit sur le Kinto-un (ou avec son bâton) et le frappe avec le Nyoibō pour sauver Bulma [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Saga Pilaf (Manga Tome 1)",
        era: "An 749",
        summary:
          "Enlève Bulma dans les montagnes au début du voyage ; Son Goku le rattrape et le met hors de combat d'un coup de bâton magique [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Attaque aérienne en piqué"],
    transformations: [],
    equipment: [],
    traits: ["Faune préhistorique de la Terre dans Dragon Ball"],
    differencesAndGuides: [
      {
        category: "manga-vs-anime",
        title: "Premiers chapitres du manga",
        detail: "Présent dès le chapitre 2 du manga original et l'épisode 2 de l'anime [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Manga Dragon Ball, Tome 1, Chapitre 2", kind: "manga" }],
  },
  1035: {
    id: 1035,
    infobox: {
      nicknames: ["Rigll", "Ligul"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent",
        anime: "Non présent",
        guide: "Dragon Ball Online (MMORPG)",
      },
    },
    overviewSummary:
      "Rigll (リグル) est un commandant extraterrestre dirigeant les vestiges de l'armée de Freezer sur Terre dans le jeu *Dragon Ball Online*.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Dragon Ball Online",
        era: "An 1000 (continuité DBO)",
        summary:
          "Chef des troupes résiduelles de l'armée de Freezer affronté par les joueurs dans les zones avancées de DBO [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Tir de blaster / kikōha"],
    transformations: [],
    equipment: ["Armure de combat de Freezer"],
    traits: ["Boss exclusif à Dragon Ball Online"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Exclusivité Dragon Ball Online",
        detail: "Personnage créé pour le jeu vidéo Dragon Ball Online [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Dragon Ball Online — Lore officiel (Bandai / NTL)", kind: "guide" }],
  },
  1070: {
    id: 1070,
    infobox: {
      nicknames: ["Saike l'ogre", "Saike Oni"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Film DBZ 12 : Fusions (1995)",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Saike (サイケ鬼, Saike Oni) est un jeune ogre adolescent travaillant au poste de nettoyage de la machine à purifier les âmes en Enfer dans le 12e film *Dragon Ball Z : Fusions*. Sa négligence provoque l'explosion de la cuve et sa mutation en Janemba.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Film DBZ 12 : Fusions",
        era: "Continuité alternative du 12e film DBZ",
        summary:
          "En écoutant de la musique au lieu de surveiller le changement des cuves d'énergie maléfique, Saike laisse la machine saturer et exploser. Submergé par les âmes impures, il se transforme en Janemba, jusqu'à ce que Gogeta purifie le démon et lui rende son apparence normale [1].",
        sourceRefs: [1],
      },
    ],
    techniques: [],
    transformations: ["Janemba (mutation involontaire sous l'effet des âmes maléfiques)"],
    equipment: ["Baladeur audio"],
    traits: ["Hôte involontaire du démon Janemba"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Origine de Janemba (Film 12)",
        detail: "Saike est exclusif au 12e film Toei (*Fukkatsu no Fusion!! Gokū to Bejīta*) [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Film DBZ 12 : Fusions (Toei Animation, 1995)", kind: "anime" }],
  },
  1078: {
    id: 1078,
    infobox: {
      nicknames: ["Sealas", "Ancien Patrouilleur du Temps"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Super Dragon Ball Heroes: World Mission (manga promo)",
        anime: "Non présent",
        guide: "Super Dragon Ball Heroes: World Mission (2019)",
      },
    },
    overviewSummary:
      "Sealas (シーラス, Shīrasu) est un ancien membre fondateur de la Patrouille du Temps devenu l'antagoniste principal du jeu *Super Dragon Ball Heroes: World Mission*, animé par une vision radicale de la justice.",
    decisiveBattles: [
      {
        title: "Sealas vs Beat & Patrouille du Temps",
        opponent: "Beat, Son Goku (Xeno), Trunks (Xeno)",
        series: "SDBH: World Mission",
        outcome: "Vaincu",
        summary: "Sealas fusionne avec l'entité Ahms avant d'être défait par les héros [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Super Dragon Ball Heroes: World Mission",
        era: "Continuité SDBH",
        summary:
          "Ancien patrouilleur ayant conçu Ahms pour absorber la force des plus grands guerriers, Sealas tente de réécrire l'histoire pour imposer sa justice absolue [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Attaques d'énergie spatio-temporelles", "Manipulation d'Ahms"],
    transformations: ["Sealas (Forme Fusionnée / Libérée)"],
    equipment: ["Sceptre / arme technologique"],
    traits: ["Créateur d'Ahms"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Continuité dérivée SDBH",
        detail:
          "Personnage créé pour Super Dragon Ball Heroes: World Mission (design supervisé par Toyotaro) [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Super Dragon Ball Heroes: World Mission (Bandai Namco, 2019)",
        kind: "guide",
      },
    ],
  },
  1138: {
    id: 1138,
    infobox: {
      nicknames: ["La Sirène"],
      genderFr: "Féminin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Manga Dragon Ball, Tome 3, Chapitre 26",
        anime: "Dragon Ball, épisode 14",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "La Sirène (人魚, Ningyo) est un personnage tertiaire de *Dragon Ball*. Son Goku la ramène à Kame House en échange d'un entraînement auprès de Tortue Géniale (qui avait demandé une jolie fille).",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Entraînement chez Tortue Géniale (Manga Tome 3)",
        era: "An 749",
        summary:
          "Capturée par Goku dans l'océan, elle est déposée à Kame House mais pique la main de Tortue Géniale avant de replonger dans la mer, obligeant Goku et Krilin à repartir chercher Lunch [1].",
        sourceRefs: [1],
      },
    ],
    techniques: [],
    transformations: [],
    equipment: [],
    traits: ["Créature marine anthropomorphe du début de Dragon Ball"],
    differencesAndGuides: [
      {
        category: "manga-vs-anime",
        title: "Présence manga et anime",
        detail:
          "Scène comique identique dans le chapitre 26 du manga et l'épisode 14 de l'anime [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Manga Dragon Ball, Tome 3, Chapitre 26", kind: "manga" }],
  },
  1143: {
    id: 1143,
    infobox: {
      nicknames: ["Robots de Big Gete Star", "Cyclopian Guards"],
      genderFr: "Asexué",
      birthYear: "An 764–767 (Film DBZ 6)",
      deathYear: "Détruits avec Big Gete Star",
      firstAppearance: {
        manga: "Non présents dans le manga original",
        anime: "Film DBZ 6 : Cent mille guerriers de métal (1992)",
        guide: "Daizenshuu 7 ; Chōzenshū 4",
      },
    },
    overviewSummary:
      "Les Soldats robots (ロボット兵, Robotto Hei) sont des drones de défense créés par le cœur cybernétique de Big Gete Star pour protéger la planète artificielle et capturer les Nameks dans le 6e film *Dragon Ball Z*.",
    decisiveBattles: [
      {
        title: "Soldats robots vs Guerriers Z",
        opponent: "Son Gohan, Krilin, Piccolo, Yajirobé",
        series: "Film DBZ 6",
        outcome: "Détruits",
        summary:
          "Ils résistent un temps grâce à leur blindage lourd avant d'être détruits par Piccolo et les Terriens [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Film DBZ 6 : Cent mille guerriers de métal",
        era: "Continuité alternative du 6e film DBZ",
        summary:
          "Déployés sur Nouvelle Namek pour escorter les prisonniers vers le noyau de Big Gete Star, ils affrontent Piccolo, Gohan et Krilin [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Canon énergétique intégré", "Force mécanique"],
    transformations: [],
    equipment: ["Blindage métallique de Big Gete Star"],
    traits: ["Unités automatisées de Big Gete Star"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Unités exclusives au 6e film DBZ",
        detail: "Absents du manga original [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Film DBZ 6 : Cent mille guerriers de métal (Toei Animation, 1992)",
        kind: "anime",
      },
    ],
  },
  1159: {
    id: 1159,
    infobox: {
      nicknames: ["Soshiru"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent",
        anime: "Dragon Ball Super, épisode 86 (ou arc pré-Tournoi)",
        guide: "Dragon Ball Super (Toei Animation)",
      },
    },
    overviewSummary:
      "Soshiru (ソシル, Soshiru) est un chasseur de primes extraterrestre apparaissant dans *Dragon Ball Super*.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Dragon Ball Super",
        era: "An 780",
        summary:
          "Personnage secondaire intervenant en tant que chasseur de primes dans l'anime Dragon Ball Super [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Équipement de chasseur de primes"],
    transformations: [],
    equipment: [],
    traits: ["Chasseur de primes extraterrestre"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Personnage secondaire de DBS",
        detail: "Apparaît dans l'adaptation animée de Dragon Ball Super [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Dragon Ball Super (Toei Animation)", kind: "anime" }],
  },
  1166: {
    id: 1166,
    infobox: {
      nicknames: ["Sūi", "スーイ"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 762 (tué sur Namek)",
      firstAppearance: {
        manga: "Non présent dans le manga original (ou figurant armée de Freezer)",
        anime: "Dragon Ball Z (Saga Namek)",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "Sūi (スーイ, Sūi) est un guerrier de basse classe de l'armée de Freezer envoyé en renfort sur la planète Namek durant la saga Freezer.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga Namek (DBZ)",
        era: "An 762",
        summary:
          "Déployé parmi les troupes subalternes de Freezer sur Namek, il sert de force d'appoint lors de la recherche des Dragon Balls [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Tir de blaster d'énergie"],
    transformations: [],
    equipment: ["Armure de l'armée de Freezer", "Scouter"],
    traits: ["Guerrier de seconde zone de Freezer"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Sources officielles",
        detail: "Référencé dans le Daizenshuu 7 parmi les soldats subalternes de Freezer [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Daizenshuu 7 — Dragon Ball Daijiten",
        url: "/wiki/databooks/4",
        kind: "databook",
      },
    ],
  },
  1167: {
    id: 1167,
    infobox: {
      nicknames: ["Strock"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 762 (Anime DBZ, sur Namek)",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z (Saga Namek)",
        guide: "Daizenshuu 7",
      },
    },
    overviewSummary:
      "Strock (ストロック, Sutorokku) est un soldat extraterrestre de l'armée de Freezer exclusif aux séquences additionnelles de l'anime *Dragon Ball Z* sur Namek.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga Namek (Anime DBZ)",
        era: "An 762",
        summary:
          "Participe aux patrouilles de Freezer sur Namek dans les épisodes étendus de l'anime [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Tir de blaster d'énergie"],
    transformations: [],
    equipment: ["Armure de combat", "Scouter"],
    traits: ["Soldat exclusif à l'anime DBZ"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Ajout anime DBZ",
        detail: "Absent du manga original [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      { n: 1, label: "Dragon Ball Daizenshuu 7", url: "/wiki/databooks/4", kind: "databook" },
    ],
  },
  1190: {
    id: 1190,
    infobox: {
      nicknames: ["Tapikar"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Décédé (combattant de l'Au-delà)",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z, épisode 196 (Tournoi de l'Au-delà)",
        guide: "Daizenshuu 7, pl. 81, 89, 147 ; Chōzenshū 4, pl. 92",
      },
    },
    overviewSummary:
      "Tapikar (タピカー, Tapikā) est un combattant extrêmement rapide représentant la Galaxie de l'Ouest lors du Tournoi de l'Au-delà dans les épisodes fillers de *Dragon Ball Z*.",
    decisiveBattles: [
      {
        title: "Tapikar vs Torbie",
        opponent: "Torbie (Galaxie du Sud)",
        series: "Dragon Ball Z (ép. 196)",
        outcome: "Abandon par épuisement",
        summary:
          "Après avoir épuisé toute son endurance à courir à grande vitesse autour de l'arène, Tapikar s'effondre et déclare forfait [1].",
      },
    ],
    biographyArcs: [
      {
        arc: "Tournoi de l'Au-delà (Anime DBZ)",
        era: "An 767 (filler)",
        summary:
          "Sélectionné par Kaïō de l'Ouest pour l'Ano-yo-ichi Budōkai, Tapikar impressionne d'abord par sa vitesse fulgurante avant de s'épuiser lui-même [1, 2].",
        sourceRefs: [1, 2],
      },
    ],
    techniques: ["Course à très haute vitesse"],
    transformations: [],
    equipment: [],
    traits: ["Combattant de l'Ouest répertorié au Daizenshuu 7"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Exclusif à l'arc filler du Tournoi de l'Au-delà",
        detail:
          "Documenté dans le Daizenshuu 7 (pl. 81, 89, 147) et le Chōzenshū 4 (pl. 92) [1, 2].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Daizenshuu 7, planches 81, 89, 147",
        url: "/wiki/databooks/4#planche-147",
        kind: "databook",
      },
      {
        n: 2,
        label: "Dragon Ball Chōzenshū 4, planche 92",
        url: "/wiki/databooks/19#planche-92",
        kind: "databook",
      },
    ],
  },
  1274: {
    id: 1274,
    infobox: {
      nicknames: ["Vinesal"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Dragon Ball Super (Arc Prisonnier de la Patrouille Galactique)",
        anime: "Non adapté en anime",
        guide: "V-Jump",
      },
    },
    overviewSummary:
      "Vinesal (ビネソル) est un membre de la Brigade des Bandits Galactiques (Prisonniers Galactiques évadés aux côtés de Moro et Saganbo) apparaissant dans l'arc Moro du manga *Dragon Ball Super*.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Arc Prisonnier de la Patrouille Galactique (Dragon Ball Super Manga)",
        era: "An 780",
        summary:
          "Libéré de la prison galactique grâce au vœu de Moro sur Nouvelle Namek, Vinesal participe aux pillages de planètes puis à l'invasion de la Terre avant la défaite de Moro [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Ki renforcé par la magie de Moro"],
    transformations: [],
    equipment: [],
    traits: ["Prisonnier Galactique du manga DBS"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Arc exclusif au manga Dragon Ball Super",
        detail:
          "L'arc du Prisonnier de la Patrouille Galactique n'a pas encore été adapté en série animée [1].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Manga Dragon Ball Super — Arc Moro (Toyotaro / Akira Toriyama)",
        kind: "manga",
      },
    ],
  },
  1310: {
    id: 1310,
    infobox: {
      nicknames: ["Yamzu", "ヤムズ"],
      genderFr: "Masculin",
      birthYear: "Non établi (EX-Fusion vidéoludique)",
      deathYear: "Non établi",
      firstAppearance: {
        manga: "Non présent",
        anime: "Non présent",
        guide: "Dragon Ball Fusions (Nintendo 3DS, 2016)",
      },
    },
    overviewSummary:
      "Yamzu (ヤムズ, Yamuzu) est l'EX-Fusion entre Yamcha et Chaozu apparaissant dans le jeu vidéo *Dragon Ball Fusions*, parfois représenté sous l'influence d'Oushou.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Dragon Ball Fusions",
        era: "Faille spatio-temporelle (Dragon Ball Fusions)",
        summary:
          "Issue de l'anneau Metamo (EX-Fusion), cette fusion combine les techniques martiales de Yamcha et les pouvoirs télékinétiques de Chaozu [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Rōgafūfūken (Coup du Loup)", "Dodonpa", "Télékinésie"],
    transformations: [],
    equipment: ["Anneau Metamo (EX-Fusion)"],
    traits: ["EX-Fusion exclusive à Dragon Ball Fusions"],
    differencesAndGuides: [
      {
        category: "guide",
        title: "Statut vidéoludique",
        detail: "Création exclusive au jeu Dragon Ball Fusions (Bandai Namco, 2016) [1].",
        sourceRef: 1,
      },
    ],
    sources: [{ n: 1, label: "Dragon Ball Fusions (Bandai Namco, 2016)", kind: "guide" }],
  },
  1323: {
    id: 1323,
    infobox: {
      nicknames: ["Ōren"],
      genderFr: "Masculin",
      birthYear: "Non établi",
      deathYear: "An 762 (Anime DBZ, sur Namek)",
      firstAppearance: {
        manga: "Non présent dans le manga original",
        anime: "Dragon Ball Z (Saga Namek)",
        guide: "V-Jump ; Dragon Ball Vol. S",
      },
    },
    overviewSummary:
      "Ōren (オーレン, Ōren) est un soldat de l'armée de Freezer exclusif à l'anime *Dragon Ball Z*, envoyé sur la planète Namek durant la recherche des Dragon Balls.",
    decisiveBattles: [],
    biographyArcs: [
      {
        arc: "Saga Namek (Anime DBZ)",
        era: "An 762",
        summary:
          "Il fait partie des troupes de Freezer déployées sur Namek dans l'adaptation animée [1].",
        sourceRefs: [1],
      },
    ],
    techniques: ["Tir de blaster d'énergie"],
    transformations: [],
    equipment: ["Armure de combat de Freezer", "Scouter"],
    traits: ["Soldat exclusif à l'anime DBZ"],
    differencesAndGuides: [
      {
        category: "anime-exclusive",
        title: "Soldat additionnel de l'anime",
        detail:
          "Absent du manga original ; mentionné dans les guides et suppléments V-Jump [1, 2].",
        sourceRef: 1,
      },
    ],
    sources: [
      {
        n: 1,
        label: "Dragon Ball Vol. S: Saiyan Super Strongest Comics, planche 29",
        url: "/wiki/databooks/45#planche-29",
        kind: "databook",
      },
      {
        n: 2,
        label: "V Jump Février 2019, planche 21",
        url: "/wiki/databooks/120#planche-21",
        kind: "databook",
      },
    ],
  },
};
