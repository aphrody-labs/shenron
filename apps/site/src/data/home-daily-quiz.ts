// SPDX-License-Identifier: Apache-2.0
/**
 * Daily Quiz question bank (105 questions) for the homepage & admin editor.
 * Every question carries a verified source label and a direct link to the
 * corresponding page on dragonballfr.com.
 */
export type DailyQuizCategory =
  | "traps"
  | "manga"
  | "techniques"
  | "interviews"
  | "universe"
  | "superDaimaGt";

export interface DailyQuizEntry {
  id: string;
  category: DailyQuizCategory;
  question: string;
  choices: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  source: string;
  href: string;
  enabled?: boolean;
}

export const DAILY_QUIZ_MAX_PER_DAY = 5;
export const DAILY_QUIZ_REWARD_ZENI = 50;
export const DAILY_QUIZ_REWARD_XP = 35;
export const DAILY_QUIZ_PERFECT_BONUS_ZENI = 100;
export const DAILY_QUIZ_PERFECT_BONUS_XP = 50;

export const DEFAULT_DAILY_QUIZ_BANK: readonly DailyQuizEntry[] = [
  // === 1. QUESTIONS PIÈGES & IDÉES REÇUES (1–15) ===
  {
    id: "trap-gt-continuity",
    category: "traps",
    question:
      "Dragon Ball GT s'inscrit-il dans la continuité officielle de l'histoire après la fin de Dragon Ball Z (End of Z) ?",
    choices: [
      "Non, c'est une histoire totalement séparée",
      "Oui, il se situe dans la continuité après End of Z",
      "Uniquement les 10 premiers épisodes",
      "Seulement dans les jeux vidéo",
    ],
    correctIndex: 1,
    explanation:
      "Malgré une idée reçue très répandue, Dragon Ball GT prend bien place dans la continuité officielle après le 28e Tenkaichi Budokai (End of Z), prolongeant l'aventure de Goku et Uub.",
    source: "Chronologie officielle Dragon Ball FR — Sagas",
    href: "/wiki/sagas",
  },
  {
    id: "trap-strongest-majin-buu",
    category: "traps",
    question: "Quel est le Majin Buu le plus puissant de tout l'arc Buu ?",
    choices: [
      "Super Buu (Gohan absorbé / Buuhan)",
      "Super Buu (Gotenks absorbé)",
      "Kid Buu (Buu pur)",
      "Gros Buu (Innocent)",
    ],
    correctIndex: 2,
    explanation:
      "Contrairement à une croyance tenace qui place Buuhan devant, c'est bien Kid Buu (la forme originelle pure) qui est présenté comme le Majin Buu le plus puissant et le plus dangereux de l'arc.",
    source: "Manga original (Tome 42) & Guides officiels",
    href: "/wiki/characters",
  },
  {
    id: "trap-goku-ssj3-vs-ultimate-gohan",
    category: "traps",
    question:
      "À la fin de l'arc Majin Buu, qui est le combattant individuel le plus puissant entre Son Goku SSJ3 et Gohan Ultime ?",
    choices: [
      "Son Gohan Ultime",
      "Son Goku Super Saiyan 3",
      "Vegeta Majin",
      "Gotenks Super Saiyan",
    ],
    correctIndex: 1,
    explanation:
      "Son Goku en Super Saiyan 3 est établi comme le numéro 1 capable de tenir tête à Kid Buu, dépassant Gohan Ultime malgré l'idée reçue inverse.",
    source: "Manga original (Tome 42) & Fiches personnages DBFR",
    href: "/wiki/characters",
  },
  {
    id: "trap-perfect-cell-vs-gohan-ssj2",
    category: "traps",
    question:
      "Lors de l'affrontement final du Cell Game, comment se situe Cell Parfait (forme à éclairs) face à Son Gohan SSJ2 ?",
    choices: [
      "Cell Parfait est largement inférieur",
      "Cell Parfait surpasse Gohan SSJ2 en puissance brute",
      "Ils n'ont jamais échangé le moindre coup",
      "Cell perd ses éclairs avant le duel",
    ],
    correctIndex: 1,
    explanation:
      "De retour après son autodestruction sous sa forme à éclairs (Cell Parfait), Cell surpasse Gohan SSJ2 blessé ; il faut le soutien moral de Goku et la diversion décisive de Vegeta pour faire basculer le Kamehameha final.",
    source: "Manga original, Tome 35 — Chapitres 414–416",
    href: "/wiki/sagas",
  },
  {
    id: "trap-anime-manga-continuity",
    category: "traps",
    question:
      "Le manga original Dragon Ball et l'anime Dragon Ball / Dragon Ball Z forment-ils deux continuités opposées ?",
    choices: [
      "Oui, l'anime contredit systématiquement le manga",
      "Non, le manga et l'anime s'inscrivent dans une même continuité",
      "Uniquement à partir de la saga Freezer",
      "Seulement dans les films",
    ],
    correctIndex: 1,
    explanation:
      "Le manga d'Akira Toriyama et son adaptation animée racontent une continuité unifiée, les compléments de l'anime enrichissant les ellipses du manga.",
    source: "Dossiers Sagas & Chronologie DBFR",
    href: "/wiki/sagas",
  },
  {
    id: "trap-daima-timeline",
    category: "traps",
    question:
      "À peu près combien de temps après la défaite de Majin Buu se déroulent les événements de Dragon Ball Daima ?",
    choices: [
      "Environ 1 an après",
      "Environ 6 ans après",
      "10 ans après, après End of Z",
      "Avant la saga Cell",
    ],
    correctIndex: 0,
    explanation:
      "Dragon Ball Daima se situe environ 1 an après la bataille contre Majin Buu, soit plusieurs années avant l'arrivée de Beerus dans Dragon Ball Super.",
    source: "Chronologie officielle Dragon Ball FR",
    href: "/wiki/sagas",
  },
  {
    id: "trap-super-timeline",
    category: "traps",
    question:
      "Combien de temps environ après la défaite de Majin Buu débute l'intrigue principale de Dragon Ball Super ?",
    choices: [
      "2 semaines après",
      "Environ 6 ans après",
      "20 ans après",
      "Juste après Dragon Ball GT",
    ],
    correctIndex: 1,
    explanation:
      "L'arc Battle of Gods / Dragon Ball Super démarre environ 6 ans après l'arc Majin Buu, dans l'ellipse qui précède le 28e Tenkaichi Budokai.",
    source: "Chronologie officielle Dragon Ball FR",
    href: "/wiki/sagas",
  },
  {
    id: "trap-kakarot-lore-bridge",
    category: "traps",
    question:
      "Quel jeu vidéo supervisé par Akira Toriyama relie l'histoire principale aux univers de Xenoverse, SDBH et Fusions ?",
    choices: [
      "Dragon Ball FighterZ",
      "Dragon Ball Z: Budokai 3",
      "Dragon Ball Z: Kakarot",
      "Dragon Ball: The Breakers",
    ],
    correctIndex: 2,
    explanation:
      "Dragon Ball Z: Kakarot intègre des quêtes et éléments supervisés par Toriyama (dont Towa, Mira et des précisions de lore) faisant le pont avec Xenoverse, SDBH et Fusions.",
    source: "Catalogue Jeux Dragon Ball FR",
    href: "/games",
  },
  {
    id: "trap-nakazawa-yajirobe",
    category: "traps",
    question:
      "D'après le sculpteur officiel Hiroyuki Nakazawa, quel personnage a été le plus difficile à sculpter en 3D ?",
    choices: ["Cell forme parfaite", "Son Goku Super Saiyan 3", "Yajirobe", "Freezer forme finale"],
    correctIndex: 2,
    explanation:
      "C'est Yajirobe ! Dessiné tout en contours au début du manga, sa coiffure en pointes a donné beaucoup plus de fil à retordre au sculpteur que les formes complexes plus tardives.",
    source: "30th Anniversary Super History Book, p. 197",
    href: "/wiki/interviews/30th-anniversary-creator-interview-197",
  },
  {
    id: "trap-vegeta-kills-frieza",
    category: "traps",
    question:
      "Qui porte finalement le coup fatal à Freezer lors de sa résurrection dans La Résurrection de 'F' ?",
    choices: [
      "Vegeta en Super Saiyan Blue",
      "Son Goku après le retour en arrière de Whis",
      "Beerus avec un Hakai",
      "Son Gohan",
    ],
    correctIndex: 1,
    explanation:
      "Vegeta domine Freezer mais hésite une fraction de seconde, laissant Freezer détruire la Terre ; Whis remonte alors le temps de 3 minutes et Goku achève Freezer d'un Kamehameha.",
    source: "Dragon Ball Z : La Résurrection de 'F' / DBS",
    href: "/wiki/sagas",
  },
  {
    id: "trap-krillin-not-most-deaths",
    category: "traps",
    question:
      "Beaucoup pensent que Krilin détient le record absolu de morts à lui seul. Combien de fois Krilin meurt-il dans le manga original (Tomes 1–42) ?",
    choices: ["3 fois (Tambourine, Freezer, Super Buu)", "7 fois", "1 seule fois", "5 fois"],
    correctIndex: 0,
    explanation:
      "Dans les 42 tomes du manga original, Krilin meurt exactement 3 fois : tué par Tambourine, désintégré par Freezer sur Namek, puis transformé en chocolat par Super Buu.",
    source: "Manga original, Tomes 12, 27 & 41",
    href: "/wiki/characters",
  },
  {
    id: "trap-goku-never-won-budokai-until",
    category: "traps",
    question:
      "Quel numéro de Tenkaichi Budokai Son Goku remporte-t-il pour la toute première fois ?",
    choices: ["Le 21e tournoi", "Le 22e tournoi", "Le 23e tournoi", "Le 25e tournoi"],
    correctIndex: 2,
    explanation:
      "Goku termine finaliste au 21e (contre Jackie Chun) et au 22e (contre Ten Shin Han) ; il ne décroche sa toute première victoire qu'au 23e tournoi face à Piccolo !",
    source: "Manga original, Tome 16 — Chapitre 193",
    href: "/wiki/sagas",
  },
  {
    id: "trap-cell-name-stages",
    category: "traps",
    question:
      "Comment distingue-t-on la forme de Cell après avoir absorbé C-17 et C-18 de sa forme à éclairs après son retour de chez Kaïo ?",
    choices: [
      "Semi-Parfait puis Ultra-Cell",
      "Cell forme parfaite, puis Cell Parfait (forme à éclairs)",
      "Cell 100 % puis Golden Cell",
      "Il n'y a aucune différence de puissance",
    ],
    correctIndex: 1,
    explanation:
      "On distingue « Cell forme parfaite » (après l'absorption de C-17 et C-18) de « Cell Parfait » (sa résurrection entourée d'éclairs après son autodestruction).",
    source: "Manga original, Tomes 32 & 35",
    href: "/wiki/characters",
  },
  {
    id: "trap-goku-heart-virus",
    category: "traps",
    question:
      "Pourquoi Son Goku n'est-il pas tombé malade au même moment que dans la chronologie de Trunks du futur ?",
    choices: [
      "Il avait déjà pris le médicament avant le combat",
      "Les perturbations temporelles ont décalé le déclenchement du virus",
      "Bulma a inventé un vaccin sur place",
      "Piccolo a absorbé le virus",
    ],
    correctIndex: 1,
    explanation:
      "Les voyages temporels de Trunks et de Cell ont altéré la chronologie : Goku n'a pas pris le remède préventivement (il attendait les symptômes) et la maladie s'est déclarée plus tard, en plein combat contre C-19.",
    source: "Manga original, Tome 29 — Chapitre 341",
    href: "/wiki/sagas",
  },
  {
    id: "trap-frieza-first-form-power",
    category: "traps",
    question:
      "Quelle force de combat officielle Freezer annonce-t-il lui-même sous sa 1re forme face à Nail sur Namek ?",
    choices: ["120 000", "530 000", "1 000 000", "12 000 000"],
    correctIndex: 1,
    explanation:
      "Freezer déclare calmement à Nail que sa force de combat est de 530 000 sous sa première forme, avant même la moindre transformation.",
    source: "Manga original, Tome 24 — Chapitre 286",
    href: "/wiki/characters",
  },

  // === 2. MANGA ORIGINAL — TOMES 1 À 42 (16–45) ===
  {
    id: "manga-ch1-bulma-radar",
    category: "manga",
    question: "Qui a fabriqué le tout premier Dragon Radar présenté dès le chapitre 1 du manga ?",
    choices: ["Dr. Brief", "Bulma", "Pilaf", "Kamé Sennin"],
    correctIndex: 1,
    explanation:
      "C'est Bulma elle-même qui a conçu le Dragon Radar pour détecter les faibles ondes électromagnétiques émises par les Dragon Balls.",
    source: "Manga original, Tome 1 — Chapitre 1",
    href: "/wiki/items",
  },
  {
    id: "manga-ch1-goku-ball",
    category: "manga",
    question:
      "Quelle Dragon Ball Son Goku garde-t-il comme souvenir de son grand-père Son Gohan au début du manga ?",
    choices: [
      "La boule à 1 étoile",
      "La boule à 3 étoiles",
      "La boule à 4 étoiles",
      "La boule à 7 étoiles",
    ],
    correctIndex: 2,
    explanation:
      "La Dragon Ball à 4 étoiles (Sūshinchū) est le précieux souvenir laissé par grand-père Son Gohan.",
    source: "Manga original, Tome 1 — Chapitre 1",
    href: "/wiki/items",
  },
  {
    id: "manga-ch14-kamehameha",
    category: "manga",
    question:
      "Dans le manga original, qui exécute le tout premier Kamehameha pour éteindre l'incendie du mont Frypan ?",
    choices: ["Son Goku", "Kamé Sennin", "Son Gohan (grand-père)", "Gyūmaō"],
    correctIndex: 1,
    explanation:
      "Kamé Sennin déploie le Kamehameha devant Son Goku, qui parvient aussitôt à l'imiter sur une voiture — alors que le maître avait mis 50 ans à le maîtriser.",
    source: "Manga original, Tome 2 — Chapitres 14 & 15",
    href: "/wiki/techniques",
  },
  {
    id: "manga-first-wish-oolong",
    category: "manga",
    question: "Quel est le tout premier vœu jamais exaucé par Shenron dans le manga original ?",
    choices: [
      "Devenir le maître du monde",
      "Ressusciter Bora",
      "Une culotte de fille (demandée par Oolong)",
      "Avoir un petit ami parfait",
    ],
    correctIndex: 2,
    explanation:
      "Pour empêcher Pilaf de devenir maître du monde, Oolong coupe l'herbe sous le pied à l'empereur en criant le premier vœu qui lui passe par la tête.",
    source: "Manga original, Tome 2 — Chapitre 20",
    href: "/wiki/dragons",
  },
  {
    id: "manga-kinto-un-gift",
    category: "manga",
    question:
      "Pourquoi Kamé Sennin offre-t-il le nuage Kinto'un à Son Goku au début de l'histoire ?",
    choices: [
      "En récompense de sa victoire au tournoi",
      "Pour le remercier d'avoir ramené sa tortue Umigame à la mer",
      "En échange de la boule à 4 étoiles",
      "Pour qu'il aille chercher du lait",
    ],
    correctIndex: 1,
    explanation:
      "Goku aide Umigame perdue loin de l'océan ; en remerciement, Kamé Sennin lui offre le nuage Kinto'un que seuls les cœurs purs peuvent chevaucher.",
    source: "Manga original, Tome 1 — Chapitre 4",
    href: "/wiki/items",
  },
  {
    id: "manga-jackie-chun-identity",
    category: "manga",
    question:
      "Pourquoi Kamé Sennin participe-t-il au 21e Tenkaichi Budokai sous le pseudonyme de Jackie Chun ?",
    choices: [
      "Pour gagner l'argent du prix",
      "Pour éviter que Goku et Krilin ne prennent la grosse tête trop vite",
      "Parce qu'il était banni du tournoi",
      "Pour affronter Ten Shin Han",
    ],
    correctIndex: 1,
    explanation:
      "Kamé Sennin voulait montrer à ses disciples qu'il existe toujours plus fort qu'eux afin qu'ils continuent à s'entraîner avec humilité.",
    source: "Manga original, Tome 4 — Chapitre 48",
    href: "/wiki/sagas",
  },
  {
    id: "manga-tao-pai-pai-transport",
    category: "manga",
    question:
      "Quel moyen de transport insolite le tueur à gages Tao Pai Pai utilise-t-il pour rejoindre la Tour Karin ?",
    choices: [
      "Un jet de l'Armée du Ruban Rouge",
      "Un pilier de pierre qu'il lance lui-même avant de sauter dessus",
      "Le nuage noir de Baba",
      "Un dragon mécanique",
    ],
    correctIndex: 1,
    explanation:
      "Tao Pai Pai arrache un pilier, le projette sur 2 300 km et bondit dessus en plein vol, illustrant sa puissance terrifiante à ce stade du manga.",
    source: "Manga original, Tome 8 — Chapitre 85",
    href: "/wiki/characters",
  },
  {
    id: "manga-karin-water-secret",
    category: "manga",
    question:
      "Quel était le véritable secret de la première « Eau sacrée » (Chōseisui) que Goku poursuit au sommet de la Tour Karin ?",
    choices: [
      "Elle décuple instantanément le Ki",
      "C'était de l'eau ordinaire : seul l'entraînement pour l'attraper renforce le guerrier",
      "Elle guérit toutes les blessures",
      "Elle venait de la planète Namek",
    ],
    correctIndex: 1,
    explanation:
      "Maître Karin révèle à Goku que l'eau du flacon est une eau banale : c'est l'escalade de la tour et les trois jours de poursuite qui ont décuplé sa force.",
    source: "Manga original, Tome 8 — Chapitre 89",
    href: "/wiki/sagas",
  },
  {
    id: "manga-piccolo-daimao-mafuba",
    category: "manga",
    question:
      "Qui a inventé la technique du Mafūba (Vague de l'enfermement démoniaque) pour sceller Piccolo Daimaō ?",
    choices: ["Kamé Sennin", "Maître Mutaito", "Kami-sama", "Tsuru Sennin"],
    correctIndex: 1,
    explanation:
      "C'est Maître Mutaito, le propre maître de Kamé Sennin et de Tsuru Sennin, qui a mis au point le Mafūba au prix de sa vie pour enfermer Piccolo Daimaō dans un autocuiseur.",
    source: "Manga original, Tome 12 — Chapitre 135",
    href: "/wiki/techniques",
  },
  {
    id: "manga-goku-chichi-promise",
    category: "manga",
    question: "Pourquoi Son Goku a-t-il promis d'épouser Chichi lorsqu'ils étaient enfants ?",
    choices: [
      "Il était déjà amoureux d'elle",
      "Il pensait que « se marier » (yome ni morau) était un plat à manger",
      "Gyūmaō le lui avait ordonné",
      "Bulma le lui avait conseillé",
    ],
    correctIndex: 1,
    explanation:
      "Goku a cru que le mariage était quelque chose de délicieux à manger ! Il tient néanmoins sa promesse des années plus tard lors du 23e Tenkaichi Budokai.",
    source: "Manga original, Tome 15 — Chapitre 171",
    href: "/wiki/characters",
  },
  {
    id: "manga-raditz-goku-tail",
    category: "manga",
    question: "Quelle révélation majeure Raditz fait-il à Son Goku dès son arrivée sur Terre ?",
    choices: [
      "Goku est un Namek",
      "Goku est son frère cadet, un Saiyan nommé Kakarot",
      "Goku a été créé par le Dr. Gero",
      "Goku est le fils du roi Vegeta",
    ],
    correctIndex: 1,
    explanation:
      "Raditz révèle à Goku ses origines extraterrestres : il est un Saiyan envoyé sur Terre bébé et son vrai nom est Kakarot.",
    source: "Manga original, Tome 17 — Chapitre 197",
    href: "/wiki/sagas",
  },
  {
    id: "manga-piccolo-kills-raditz",
    category: "manga",
    question:
      "Quelle technique Piccolo utilise-t-il pour transpercer à la fois Raditz et Son Goku ?",
    choices: ["Masenko", "Makankōsappō", "Bakurikimaha", "Chō Bakuretsumaha"],
    correctIndex: 1,
    explanation:
      "Goku immobilise Raditz dans son dos afin que le Makankōsappō concentré de Piccolo les transperce tous les deux.",
    source: "Manga original, Tome 17 — Chapitre 203",
    href: "/wiki/techniques",
  },
  {
    id: "manga-snake-way-length",
    category: "manga",
    question:
      "Quelle longueur officielle mesure le Chemin du Serpent (Hebi no Michi) menant à la planète de Maître Kaïo ?",
    choices: ["100 000 km", "500 000 km", "1 000 000 km", "10 000 000 km"],
    correctIndex: 2,
    explanation:
      "Le guide de l'Au-delà précise à Goku que le Chemin du Serpent s'étend sur environ un million de kilomètres.",
    source: "Manga original, Tome 18 — Chapitre 205",
    href: "/wiki/sagas",
  },
  {
    id: "manga-kaio-gravity",
    category: "manga",
    question: "Quelle est la gravité sur la planète de Maître Kaïo par rapport à la Terre ?",
    choices: [
      "5 fois la gravité terrestre",
      "10 fois la gravité terrestre",
      "50 fois la gravité terrestre",
      "100 fois la gravité terrestre",
    ],
    correctIndex: 1,
    explanation:
      "La petite planète de Maître Kaïo possède une gravité 10 fois supérieure à celle de la Terre — identique à celle de la planète Vegeta.",
    source: "Manga original, Tome 18 — Chapitre 211",
    href: "/wiki/sagas",
  },
  {
    id: "manga-yajirobe-vegeta-tail",
    category: "manga",
    question: "Qui coupe la queue de Vegeta transformé en singe géant (Ōzaru) sur Terre ?",
    choices: [
      "Krilin avec un Kienzan",
      "Yajirobe avec son katana",
      "Son Gohan",
      "Son Goku avec un Genki Dama",
    ],
    correctIndex: 1,
    explanation:
      "Alors que Krilin venait de rater son Kienzan, Yajirobe surgit par derrière et tranche net la queue de Vegeta Ōzaru d'un coup de sabre.",
    source: "Manga original, Tome 20 — Chapitre 235",
    href: "/wiki/characters",
  },
  {
    id: "manga-namek-porunga-wishes",
    category: "manga",
    question:
      "Combien de vœux Polunga, le Dragon Sacré de Namek, accorde-t-il à chaque invocation ?",
    choices: ["1 vœu", "2 vœux", "3 vœux", "7 vœux"],
    correctIndex: 2,
    explanation:
      "Polunga exauce 3 vœux par invocation (avec l'exigence de les formuler en langue namek).",
    source: "Manga original, Tome 25 — Chapitre 292",
    href: "/wiki/dragons",
  },
  {
    id: "manga-ssj-ch317",
    category: "manga",
    question:
      "Dans quel chapitre du manga original Son Goku s'éveille-t-il pour la toute première fois en Super Saiyan ?",
    choices: ["Chapitre 280", "Chapitre 305", "Chapitre 317", "Chapitre 342"],
    correctIndex: 2,
    explanation:
      "C'est dans le chapitre 317 (Tome 27), juste après la mort de Krilin sur la planète Namek face à Freezer.",
    source: "Manga original, Tome 27 — Chapitre 317",
    href: "/wiki/sagas",
  },
  {
    id: "manga-yardrat-technique",
    category: "manga",
    question:
      "Quelle technique emblématique Son Goku apprend-il sur la planète Yardrat après l'explosion de Namek ?",
    choices: [
      "La Fusion Metamol",
      "Le Déplacement instantané (Shunkan Idō)",
      "Le Kaioken",
      "Le Final Flash",
    ],
    correctIndex: 1,
    explanation:
      "Les habitants de Yardrat enseignent à Goku le Shunkan Idō (Déplacement instantané), qui lui permet de se téléporter vers n'importe quel Ki qu'il perçoit.",
    source: "Manga original, Tome 28 — Chapitre 336",
    href: "/wiki/techniques",
  },
  {
    id: "manga-trunks-first-kill",
    category: "manga",
    question: "Qui élimine Mecha Freezer et le roi Cold dès leur arrivée sur Terre ?",
    choices: ["Son Goku", "Vegeta", "Trunks du futur", "Piccolo"],
    correctIndex: 2,
    explanation:
      "Un mystérieux jeune homme venu du futur, Trunks, se transforme en Super Saiyan et découpe Mecha Freezer avant d'éliminer le roi Cold en quelques instants.",
    source: "Manga original, Tome 28 — Chapitres 331–332",
    href: "/wiki/characters",
  },
  {
    id: "manga-gero-android-number",
    category: "manga",
    question: "Sous quel numéro de cyborg le Dr. Gero s'est-il lui-même transformé ?",
    choices: ["C-16", "C-19", "C-20", "C-21"],
    correctIndex: 2,
    explanation:
      "Le Dr. Gero a fait transférer son cerveau dans un corps mécanique par C-19, devenant ainsi le cyborg C-20.",
    source: "Manga original, Tome 29 — Chapitre 347",
    href: "/wiki/characters",
  },
  {
    id: "manga-room-spirit-time-ratio",
    category: "manga",
    question:
      "Dans la Salle de l'Esprit et du Temps, à combien de temps correspond une journée passée à l'extérieur ?",
    choices: ["1 mois", "6 mois", "1 an complet", "10 ans"],
    correctIndex: 2,
    explanation:
      "Une année entière s'écoule à l'intérieur de la Salle de l'Esprit et du Temps tandis qu'une seule journée passe sur Terre.",
    source: "Manga original, Tome 31 — Chapitre 365",
    href: "/wiki/sagas",
  },
  {
    id: "manga-c16-triggers-gohan",
    category: "manga",
    question:
      "La destruction de quel personnage déclenche la transformation de Son Gohan en Super Saiyan 2 lors du Cell Game ?",
    choices: ["Krilin", "C-16", "Piccolo", "Trunks du futur"],
    correctIndex: 1,
    explanation:
      "Après un dernier discours émouvant demandant à Gohan de protéger la nature et les animaux qu'il aimait, Cell écrase la tête de C-16, faisant exploser la colère de Gohan.",
    source: "Manga original, Tome 34 — Chapitre 407",
    href: "/wiki/sagas",
  },
  {
    id: "manga-cell-game-finisher",
    category: "manga",
    question:
      "Dans le manga original, qui porte le coup final qui désintègre Cell lors du Cell Game ?",
    choices: ["Son Goku", "Vegeta", "Son Gohan", "Trunks du futur"],
    correctIndex: 2,
    explanation:
      "Son Gohan, soutenu par la voix de Son Goku depuis l'au-delà et aidé par la diversion décisive de Vegeta, pulvérise Cell avec un Kamehameha à une main.",
    source: "Manga original, Tome 35 — Chapitre 416",
    href: "/wiki/sagas",
  },
  {
    id: "manga-gohan-great-saiyaman",
    category: "manga",
    question: "Quel nom de super-héros Son Gohan adopte-t-il au lycée d'Orange Star ?",
    choices: ["Super Saiyaman", "Great Saiyaman", "Golden Fighter", "Captain Saiya"],
    correctIndex: 1,
    explanation:
      "Gohan demande à Bulma de lui concevoir un costume pour protéger Satan City incognito sous l'identité du Great Saiyaman.",
    source: "Manga original, Tome 36 — Chapitre 423",
    href: "/wiki/characters",
  },
  {
    id: "manga-majin-vegeta-sacrifice",
    category: "manga",
    question:
      "Contre quel adversaire Vegeta utilise-t-il son sacrifice explosif (Final Explosion) ?",
    choices: ["Cell forme parfaite", "Gros Majin Buu", "Kid Buu", "Dabra"],
    correctIndex: 1,
    explanation:
      "Vegeta embrasse Trunks pour la première fois, assomme les enfants et libère toute son énergie vitale pour tenter de désintégrer Gros Majin Buu.",
    source: "Manga original, Tome 39 — Chapitre 467",
    href: "/wiki/characters",
  },
  {
    id: "manga-potara-time-limit-kaioshin",
    category: "manga",
    question:
      "Qui remet les boucles d'oreilles Potara à Son Goku pour qu'il fusionne contre Super Buu ?",
    choices: ["Kaïoshin de l'Est", "Le Vieux Kaïoshin (Rō Kaïoshin)", "Maître Kaïo", "Kibito"],
    correctIndex: 1,
    explanation:
      "Le Vieux Kaïoshin confie ses propres Potara à Goku après lui avoir donné sa vie afin qu'il puisse retourner sur Terre affronter Super Buu.",
    source: "Manga original, Tome 41 — Chapitre 501",
    href: "/wiki/items",
  },
  {
    id: "manga-vegetto-name",
    category: "manga",
    question: "Quel guerrier naît de la fusion par Potara entre Vegeta et Son Goku (Kakarot) ?",
    choices: ["Gogeta", "Vegetto", "Veku", "Gotenks"],
    correctIndex: 1,
    explanation:
      "Vegetto (Bejītto) combine les noms de Vegeta et Kakarot, tandis que Gogeta est issu de la danse de la fusion Metamol.",
    source: "Manga original, Tome 42 — Chapitre 504",
    href: "/wiki/characters",
  },
  {
    id: "manga-mr-satan-genkidama",
    category: "manga",
    question:
      "Qui parvient à convaincre tous les Terriens de lever les mains pour alimenter le Super Genki Dama contre Kid Buu ?",
    choices: ["Son Goku", "Vegeta", "Mr. Satan", "Dende"],
    correctIndex: 2,
    explanation:
      "Alors que les Terriens ignorent les appels de Vegeta et de Goku, la voix de leur champion Mr. Satan les décide instantanément à donner leur énergie.",
    source: "Manga original, Tome 42 — Chapitre 515",
    href: "/wiki/characters",
  },
  {
    id: "manga-uub-reincarnation",
    category: "manga",
    question:
      "Qui est le jeune garçon que Son Goku part entraîner à la toute fin du tome 42 (28e Tenkaichi Budokai) ?",
    choices: ["Pan", "Uub (la réincarnation humaine de Kid Buu)", "Goten", "Bra"],
    correctIndex: 1,
    explanation:
      "Enma a exaucé le souhait de Goku : Kid Buu s'est réincarné en un garçon au cœur pur nommé Uub (l'anagramme de Buu).",
    source: "Manga original, Tome 42 — Chapitre 518",
    href: "/wiki/characters",
  },
  {
    id: "manga-total-volumes",
    category: "manga",
    question:
      "Combien de tomes (tankōbon) compte exactement le manga original Dragon Ball d'Akira Toriyama ?",
    choices: ["34 tomes", "42 tomes", "50 tomes", "28 tomes"],
    correctIndex: 1,
    explanation:
      "L'édition originale tankōbon de Dragon Ball compte exactement 42 tomes (519 chapitres publiés de 1984 à 1995 ; l'édition Kanzenban en compte 34).",
    source: "Bibliothèque Manga DBFR",
    href: "/wiki/manga",
  },

  // === 3. TECHNIQUES & ARTS MARTIAUX (46–65) ===
  {
    id: "tech-taiyoken-creator",
    category: "techniques",
    question:
      "Quel combattant utilise le Taiyōken (Morsure du Soleil) pour la toute première fois dans le manga ?",
    choices: ["Krilin", "Son Goku", "Ten Shin Han", "Yamcha"],
    correctIndex: 2,
    explanation:
      "Ten Shin Han, disciple de l'école de la Grue, inaugure le Taiyōken face à Jackie Chun lors du 22e Tenkaichi Budokai.",
    source: "Manga original, Tome 11 — Chapitre 124",
    href: "/wiki/techniques",
  },
  {
    id: "tech-kienzan-creator",
    category: "techniques",
    question: "Qui est le créateur original du Kienzan (Disque tranchant de Ki) ?",
    choices: ["Freezer", "Krilin", "Vegeta", "C-18"],
    correctIndex: 1,
    explanation:
      "Krilin met au point le Kienzan pour affronter Nappa et Vegeta ; ce disque rasoir est capable de trancher des adversaires bien plus puissants que son lanceur.",
    source: "Manga original, Tome 19 — Chapitre 222",
    href: "/wiki/techniques",
  },
  {
    id: "tech-kikoho-school",
    category: "techniques",
    question:
      "Quelle technique dévastatrice de l'école de la Grue consomme directement l'énergie vitale de son utilisateur ?",
    choices: ["Dodonpa", "Kikōhō", "Sokidan", "Rōgafūfūken"],
    correctIndex: 1,
    explanation:
      "Le Kikōhō de Ten Shin Han est infiniment plus puissant qu'un Kamehameha classique, mais il puise dans la propre espérance de vie du combattant.",
    source: "Manga original, Tome 11 — Chapitre 132",
    href: "/wiki/techniques",
  },
  {
    id: "tech-sokidan-user",
    category: "techniques",
    question:
      "Quel combattant a inventé le Sōkidan, une sphère d'énergie guidée à distance par les mouvements des mains ?",
    choices: ["Yamcha", "Chaozu", "Krilin", "Piccolo"],
    correctIndex: 0,
    explanation:
      "Yamcha crée le Sōkidan pour le 23e Tenkaichi Budokai et parvient même à surprendre Shen (Kami-sama) avec sa trajectoire imprévisible.",
    source: "Manga original, Tome 15 — Chapitre 174",
    href: "/wiki/techniques",
  },
  {
    id: "tech-kaioken-inventor",
    category: "techniques",
    question:
      "Qui a inventé la technique du Kaioken, même s'il n'a jamais réussi à la maîtriser lui-même ?",
    choices: ["Son Goku", "Maître Kaïo du Nord", "Le Grand Kaïo", "Whis"],
    correctIndex: 1,
    explanation:
      "Maître Kaïo du Nord a créé le Kaioken mais avoue à Goku qu'il n'avait jamais réussi à l'exécuter parfaitement lui-même.",
    source: "Manga original, Tome 18 — Chapitre 211",
    href: "/wiki/techniques",
  },
  {
    id: "tech-genkidama-requirement",
    category: "techniques",
    question: "D'où provient l'énergie qui compose un Genki Dama ?",
    choices: [
      "Uniquement du Ki personnel du lanceur",
      "De la nature et des êtres vivants alentour qui partagent une part de leur énergie",
      "Des Dragon Balls",
      "De la lune artificielle",
    ],
    correctIndex: 1,
    explanation:
      "Le Genki Dama collecte une infime fraction d'énergie (genki) auprès des plantes, des océans, du soleil et des êtres vivants.",
    source: "Manga original, Tome 18 — Chapitre 212",
    href: "/wiki/techniques",
  },
  {
    id: "tech-final-flash-target",
    category: "techniques",
    question:
      "Contre quel adversaire Vegeta dévoile-t-il son Final Flash pour la toute première fois ?",
    choices: ["Freezer", "C-19", "Cell forme parfaite", "Majin Buu"],
    correctIndex: 2,
    explanation:
      "Vegeta concentre toute son énergie pendant de longues secondes et arrache le bras droit et une partie du torse de Cell forme parfaite.",
    source: "Manga original, Tome 32 — Chapitre 384",
    href: "/wiki/techniques",
  },
  {
    id: "tech-galick-gun-mirror",
    category: "techniques",
    question:
      "Quelle attaque emblématique de Vegeta affronte le Kamehameha Kaioken ×3/×4 de Son Goku sur Terre ?",
    choices: ["Big Bang Attack", "Final Flash", "Canon Garric (Galick Hō)", "Gamma Burst Flash"],
    correctIndex: 2,
    explanation:
      "Le duel mythique entre le Canon Garric de Vegeta et le Kamehameha Kaioken ×4 de Goku reste l'un des affrontements les plus célèbres du manga.",
    source: "Manga original, Tome 20 — Chapitre 231",
    href: "/wiki/techniques",
  },
  {
    id: "tech-masenko-meaning",
    category: "techniques",
    question: "Qui a enseigné le Masenko (魔閃光) à Son Gohan enfant ?",
    choices: ["Son Goku", "Piccolo", "Kamé Sennin", "Maître Kaïo"],
    correctIndex: 1,
    explanation:
      "Durant l'année d'entraînement avant l'arrivée des Saiyans, Piccolo forme Gohan et lui transmet le Masenko, une technique de la lignée démoniaque.",
    source: "Manga original, Tome 19 — Chapitre 223",
    href: "/wiki/techniques",
  },
  {
    id: "tech-fusion-dance-origin",
    category: "techniques",
    question:
      "De quel peuple extraterrestre Son Goku apprend-il la danse de la Fusion dans l'Au-delà ?",
    choices: ["Les Yardrats", "Les Métamols", "Les Tsufurs", "Les Céréaliens"],
    correctIndex: 1,
    explanation:
      "Goku a rencontré deux guerriers de la planète Métamol dans l'Au-delà qui lui ont enseigné la danse de la Fusion, qu'il transmet ensuite à Goten et Trunks.",
    source: "Manga original, Tome 39 — Chapitre 469",
    href: "/wiki/techniques",
  },
  {
    id: "tech-fusion-dance-duration",
    category: "techniques",
    question: "Quelle est la durée normale d'une fusion réussie par la danse Métamol ?",
    choices: ["5 minutes", "15 minutes", "30 minutes", "1 heure"],
    correctIndex: 2,
    explanation:
      "La fusion Métamol dure normalement 30 minutes, mais une dépense d'énergie extrême (comme le Super Saiyan 3 de Gotenks) réduit fortement cette durée.",
    source: "Manga original, Tome 40 — Chapitre 477",
    href: "/wiki/techniques",
  },
  {
    id: "tech-bukujutsu-origin",
    category: "techniques",
    question:
      "Quelle école d'arts martiaux a popularisé la technique de vol (Bukūjutsu) dans Dragon Ball ?",
    choices: [
      "L'école de la Tortue (Kamé Sennin)",
      "L'école de la Grue (Tsuru Sennin, Ten Shin Han & Chaozu)",
      "L'école du Taureau",
      "Les guerriers de la Tour Karin",
    ],
    correctIndex: 1,
    explanation:
      "Le Bukūjutsu était à l'origine une technique signature de l'école de la Grue, avant que presque tous les combattants de la Terre ne l'apprennent.",
    source: "Manga original, Tome 10 — Chapitre 119",
    href: "/wiki/techniques",
  },
  {
    id: "tech-hakai-meaning",
    category: "techniques",
    question:
      "Que signifie littéralement le mot japonais « Hakai » (破壊), la technique des Dieux de la Destruction ?",
    choices: ["Éclipse", "Destruction", "Néant divin", "Châtiment"],
    correctIndex: 1,
    explanation:
      "« Hakai » (破壊) signifie tout simplement « Destruction » ; elle permet d'effacer totalement la matière et l'âme d'une cible.",
    source: "Dossier Technique Hakai — Dragon Ball Super",
    href: "/wiki/techniques",
  },
  {
    id: "tech-migatte-meaning",
    category: "techniques",
    question: "Comment s'appelle l'Ultra Instinct en version originale japonaise ?",
    choices: [
      "Kami no Ki",
      "Migatte no Gokui (身勝手の極意)",
      "Kyūkyoku no Chikara",
      "Shinka no Kō",
    ],
    correctIndex: 1,
    explanation:
      "Migatte no Gokui (身勝手の極意) désigne la maîtrise absolue permettant au corps de réagir et combattre de lui-même sans passer par la pensée consciente.",
    source: "Dossiers Techniques Dragon Ball Super",
    href: "/wiki/techniques",
  },
  {
    id: "tech-soul-punisher-user",
    category: "techniques",
    question:
      "Quel guerrier fusionné est célèbre pour utiliser le Soul Punisher (Stardust Breaker) ?",
    choices: ["Vegetto", "Gogeta", "Gotenks", "Kefla"],
    correctIndex: 1,
    explanation:
      "Gogeta crée une sphère d'énergie irisée qui purifie le mal (inaugurée contre Janemba dans Fusion Reborn et reprise contre Broly).",
    source: "Dossiers Techniques & Films DBFR",
    href: "/wiki/techniques",
  },
  {
    id: "tech-zanzoken",
    category: "techniques",
    question: "Quel est l'effet de la technique Zanzōken (残像拳) utilisée dès le 21e tournoi ?",
    choices: [
      "Paralyser l'adversaire par télékinésie",
      "Laisser une image rémanente illusoire grâce à une vitesse extrême",
      "Créer un bouclier de Ki",
      "Multiplier sa taille par dix",
    ],
    correctIndex: 1,
    explanation:
      "En se déplaçant plus vite que l'œil ne peut suivre, le combattant laisse derrière lui une image rémanente que l'adversaire frappe dans le vide.",
    source: "Manga original, Tome 4 — Chapitre 46",
    href: "/wiki/techniques",
  },
  {
    id: "tech-super-ghost-kamikaze",
    category: "techniques",
    question:
      "Qui a inventé la technique loufoque mais redoutable du Super Ghost Kamikaze Attack ?",
    choices: ["Majin Buu", "Gotenks", "Son Goku", "Piccolo"],
    correctIndex: 1,
    explanation:
      "Gotenks crache des fantômes de Ki à son effigie qui explosent violemment au moindre contact — même lorsqu'ils se serrent la main entre eux !",
    source: "Manga original, Tome 41 — Chapitre 491",
    href: "/wiki/techniques",
  },
  {
    id: "tech-rogafufuken",
    category: "techniques",
    question:
      "Quelle est la technique fétiche de Yamcha lors de sa toute première rencontre avec Son Goku ?",
    choices: ["Kamehameha", "Rōgafūfūken (Morsure du Loup)", "Dodonpa", "Sōkidan"],
    correctIndex: 1,
    explanation:
      "Le Rōgafūfūken (狼牙風風拳, litt. Poing du vent des crocs du loup) est l'enchaînement signature de Yamcha dans le désert.",
    source: "Manga original, Tome 1 — Chapitre 8",
    href: "/wiki/techniques",
  },
  {
    id: "tech-dodonpa-master",
    category: "techniques",
    question: "Quel adversaire emploie le Dodonpa contre Son Goku pour la toute première fois ?",
    choices: ["Ten Shin Han", "Tao Pai Pai", "Commandant Blue", "Piccolo Daimaō"],
    correctIndex: 1,
    explanation:
      "Tao Pai Pai terrasse Goku d'un seul Dodonpa en plein cœur ; seule la Dragon Ball à 4 étoiles glissée dans son kimono sauve la vie de Goku.",
    source: "Manga original, Tome 8 — Chapitre 86",
    href: "/wiki/techniques",
  },
  {
    id: "tech-forced-spirit-fission",
    category: "techniques",
    question:
      "Quelle technique Vegeta apprend-il sur la planète Yardrat dans l'arc Moro de Dragon Ball Super ?",
    choices: [
      "Le Hakai",
      "La Partition forcée de l'Esprit (Forced Spirit Fission)",
      "L'Ultra Instinct",
      "Le Mafūba",
    ],
    correctIndex: 1,
    explanation:
      "Vegeta maîtrise la Partition forcée de l'Esprit pour séparer l'énergie volée ou absorbée par Moro et la restituer à ses propriétaires légitimes.",
    source: "Manga Dragon Ball Super — Arc Moro",
    href: "/wiki/techniques",
  },

  // === 4. INTERVIEWS, DATABOOKS & COULISSES (66–80) ===
  {
    id: "int-nozawa-audition",
    category: "interviews",
    question:
      "Comment Akira Toriyama a-t-il choisi Masako Nozawa pour incarner la voix japonaise de Son Goku ?",
    choices: [
      "Après 3 tours d'auditions",
      "Dès la première écoute de sa bande, sans la moindre hésitation",
      "Sur recommandation de Toei uniquement",
      "Par tirage au sort en studio",
    ],
    correctIndex: 1,
    explanation:
      "Masako Nozawa raconte que Toriyama lui a confié avoir décidé du premier coup, sans hésiter, dès qu'il a entendu sa voix sur la bande d'audition.",
    source: "30th Anniversary Super History Book, p. 129",
    href: "/wiki/interviews/30th-anniversary-nozawa-p129-visual",
  },
  {
    id: "int-toriyama-humble-hero",
    category: "interviews",
    question:
      "Dans le 30th Anniversary Super History Book (p. 88), quel type de héros Akira Toriyama dit-il adorer dessiner ?",
    choices: [
      "Un colosse musclé à l'air menaçant",
      "Un personnage d'apparence simple et modeste qui se révèle surpuissant",
      "Un héros silencieux en armure",
      "Un méchant repenti",
    ],
    correctIndex: 1,
    explanation:
      "Toriyama explique adorer le cliché des films de kung-fu où un personnage qui n'a pas l'air fort (comme un vieil homme maigre ou un petit garçon) se révèle être un maître imbattable.",
    source: "30th Anniversary Super History Book, p. 88",
    href: "/wiki/interviews/30th-anniversary-toriyama-interview-body",
  },
  {
    id: "int-takeda-ending",
    category: "interviews",
    question:
      "Que dit Akira Toriyama à Fuyuto Takeda (son 3e éditeur) lors de leur toute première rencontre ?",
    choices: [
      "Qu'il veut dessiner encore 50 tomes",
      "Qu'il est désolé car il compte terminer Dragon Ball à la fin de l'arc en cours",
      "Qu'il veut faire un spin-off sur Yamcha",
      "Qu'il arrête la couleur",
    ],
    correctIndex: 1,
    explanation:
      "Takeda raconte avoir été pris de court lorsque Toriyama s'est excusé dès les présentations en lui annonçant vouloir conclure Dragon Ball après l'arc en cours.",
    source: "30th Anniversary Super History Book, p. 70",
    href: "/wiki/interviews/30th-anniversary-takeda-editor-interview-3-70-71",
  },
  {
    id: "int-hetappi-deforme",
    category: "interviews",
    question:
      "Dans « Akira Toriyama Hetappi Manga Kenkyūjo » (p. 96), quel conseil donne Toriyama pour rendre les personnages vivants ?",
    choices: [
      "Dessiner des gens parfaitement ordinaires et réalistes",
      "Exagérer leurs réactions et leurs expressions (la déformation)",
      "Ne jamais dessiner de colère",
      "Cacher leurs visages dans l'ombre",
    ],
    correctIndex: 1,
    explanation:
      "Toriyama explique qu'une histoire avec uniquement des gens ordinaires n'est pas drôle : il faut faire grandir chaque personnage en exagérant ses réactions.",
    source: "Akira Toriyama Hetappi Manga Kenkyūjo, p. 96",
    href: "/wiki/databooks/92?page=96",
  },
  {
    id: "int-torishima-goku-appeal",
    category: "interviews",
    question:
      "Selon Kazuhiko Torishima (1er éditeur de Dragon Ball), quelle est la plus grande force de Son Goku ?",
    choices: [
      "Son passé tragique complexe",
      "D'être immédiatement compréhensible par tout le monde",
      "Son goût pour la politique",
      "Ses monologues philosophiques",
    ],
    correctIndex: 1,
    explanation:
      "Torishima souligne que Dragon Ball séduit parce qu'il est limpide pour tous, et que Goku incarne directement ce que les jeunes lecteurs aiment et rêvent de devenir.",
    source: "30th Anniversary Super History Book, p. 38",
    href: "/wiki/interviews/30th-anniversary-torishima-editor-interview-1-38-40",
  },
  {
    id: "int-kido-goku-smile",
    category: "interviews",
    question:
      "Pour le producteur Toei Atsushi Kido, qu'est-ce qui fait briller le sourire de Son Goku en plein combat ?",
    choices: [
      "La musique d'ambiance",
      "La tension extrême des combats au bord du gouffre",
      "Les blagues de Krilin",
      "Les transformations colorées",
    ],
    correctIndex: 1,
    explanation:
      "Atsushi Kido explique que c'est précisément parce que la tension est à son comble que le sourire de Goku et les gags de Toriyama prennent toute leur force.",
    source: "30th Anniversary Super History Book, p. 148",
    href: "/wiki/interviews/30th-anniversary-kido-148-149",
  },
  {
    id: "int-nakatsuru-first-series",
    category: "interviews",
    question:
      "Quelle a été la toute première série TV sur laquelle l'animateur légendaire Katsuyoshi Nakatsuru a travaillé régulièrement ?",
    choices: ["Dr. Slump", "Dragon Ball", "Saint Seiya", "One Piece"],
    correctIndex: 1,
    explanation:
      "Katsuyoshi Nakatsuru confie que Dragon Ball a été sa toute première série régulière en tant que jeune animateur clé, et que c'est l'œuvre qui l'a formé.",
    source: "30th Anniversary Super History Book, p. 141",
    href: "/wiki/interviews/30th-anniversary-nakatsuru-141",
  },
  {
    id: "int-ssj-blonde-ink",
    category: "interviews",
    question:
      "Quelle raison pratique Akira Toriyama a-t-il souvent évoquée pour avoir laissé les cheveux du Super Saiyan blancs (blonds en couleur) dans le manga ?",
    choices: [
      "Pour imiter un acteur précis",
      "Pour éviter à son assistant de passer des heures à noircir la chevelure de Goku à l'encre",
      "Parce qu'il n'avait plus d'encre noire ce jour-là",
      "Sur demande de la télévision",
    ],
    correctIndex: 1,
    explanation:
      "Laisser les cheveux non encrés faisait gagner un temps précieux à son assistant sur les planches hebdomadaires tout en créant un contraste visuel instantané.",
    source: "Interviews Akira Toriyama — Archives DBFR",
    href: "/wiki/interviews",
  },
  {
    id: "int-toriyama-favorite-character",
    category: "interviews",
    question:
      "Quel personnage (hors Goku) Akira Toriyama a-t-il fréquemment cité comme l'un de ses préférés à dessiner ?",
    choices: ["Raditz", "Piccolo", "Dodoria", "Nappa"],
    correctIndex: 1,
    explanation:
      "Akira Toriyama a souvent cité Piccolo (ainsi que Mr. Satan) parmi ses personnages favoris, appréciant particulièrement son évolution de démon en mentor.",
    source: "Interviews Akira Toriyama — Archives DBFR",
    href: "/wiki/interviews",
  },
  {
    id: "int-daizenshuu-count",
    category: "interviews",
    question:
      "Combien de volumes principaux compte la collection encyclopédique officielle « Daizenshuu » parue en 1995–1996 ?",
    choices: ["4 volumes", "7 volumes", "10 volumes", "12 volumes"],
    correctIndex: 1,
    explanation:
      "La série principale des Daizenshuu compte 7 volumes majeurs (complétés par 3 suppléments : TV Animation Part 3, Carddass Perfect File 1 & 2).",
    source: "Bibliothèque Databooks DBFR",
    href: "/wiki/databooks",
  },
  {
    id: "int-chozenshu-count",
    category: "interviews",
    question:
      "Combien de volumes compte l'édition révisée et augmentée des encyclopédies « Chōzenshū » parue en 2013 ?",
    choices: ["2 volumes", "4 volumes", "7 volumes", "6 volumes"],
    correctIndex: 1,
    explanation:
      "Les Chōzenshū (超全集) compilent et mettent à jour les Daizenshuu en 4 gros volumes publiés par Shueisha en 2013.",
    source: "Bibliothèque Databooks DBFR",
    href: "/wiki/databooks",
  },
  {
    id: "int-journey-to-the-west",
    category: "interviews",
    question:
      "De quel grand classique littéraire chinois Dragon Ball s'inspire-t-il librement à ses débuts ?",
    choices: [
      "Les Trois Royaumes",
      "La Pérégrination vers l'Ouest (Saiyūki)",
      "Au bord de l'eau",
      "Le Rêve dans le pavillon rouge",
    ],
    correctIndex: 1,
    explanation:
      "Son Goku (Sun Wukong), son bâton magique Nyoibō, son nuage Kinto'un et Oolong (Zhu Bajie) s'inspirent directement de La Pérégrination vers l'Ouest.",
    source: "Mémorial Akira Toriyama — DBFR",
    href: "/wiki/toriyama",
  },
  {
    id: "int-dr-slump-crossover",
    category: "interviews",
    question:
      "Dans quel village issu d'un autre manga d'Akira Toriyama Son Goku poursuit-il le Général Blue ?",
    choices: ["Satan City", "Le Village Pingouin (Dr. Slump)", "West City", "Ginger Town"],
    correctIndex: 1,
    explanation:
      "Son Goku débarque au Village Pingouin et y rencontre Arale Norimaki, qui neutralise le Général Blue avec une facilité déconcertante.",
    source: "Manga original, Tome 7 — Chapitres 81–83",
    href: "/wiki/toriyama",
  },
  {
    id: "int-beerus-cat-model",
    category: "interviews",
    question:
      "De quel animal de compagnie réel d'Akira Toriyama l'apparence du Dieu de la Destruction Beerus est-elle inspirée ?",
    choices: [
      "Son chien Shiba Inu",
      "Son chat Cornish Rex âgé de 14 ans",
      "Un renard du désert",
      "Un lynx du zoo de Nagoya",
    ],
    correctIndex: 1,
    explanation:
      "Toriyama s'est inspiré de son propre chat Cornish Rex (qui avait miraculeusement survécu à une grave maladie) en lui ajoutant une esthétique égyptienne.",
    source: "Interviews Battle of Gods — Archives DBFR",
    href: "/wiki/interviews",
  },
  {
    id: "int-dragon-ball-debut-year",
    category: "interviews",
    question:
      "En quelle année le tout premier chapitre de Dragon Ball est-il paru dans le Weekly Shōnen Jump au Japon ?",
    choices: ["1980", "1984", "1986", "1989"],
    correctIndex: 1,
    explanation:
      "Le chapitre 1 (« Bulma et Son Goku ») est paru dans le Weekly Shōnen Jump n°51 le 20 novembre 1984.",
    source: "Mémorial Akira Toriyama — DBFR",
    href: "/wiki/toriyama",
  },

  // === 5. UNIVERS, RACES, PLANÈTES, OBJETS & DRAGONS (81–95) ===
  {
    id: "univ-saiyan-etymology",
    category: "universe",
    question: "De quel mot japonais le nom « Saiyan » (Saiya-jin) est-il l'anagramme ?",
    choices: ["Sora (ciel)", "Yasai (légume)", "Hoshi (étoile)", "Chikara (force)"],
    correctIndex: 1,
    explanation:
      "« Saiya » est l'anagramme de « Yasai » (légume) ; les noms des Saiyans purs (Kakarot, Vegeta, Raditz, Nappa, Broly…) sont tous des jeux de mots sur des légumes.",
    source: "Races & Lexique Dragon Ball FR",
    href: "/wiki/characters",
  },
  {
    id: "univ-namek-etymology",
    category: "universe",
    question: "De quel mot japonais le nom « Namek » est-il dérivé ?",
    choices: ["Namekuji (limace)", "Nami (vague)", "Mori (forêt)", "Kame (tortue)"],
    correctIndex: 0,
    explanation:
      "Namek vient de « Namekuji » (limace) ; les noms des Nameks (Slug, Dende, Cargo, Nail…) font écho aux limaces et escargots (ou aux instruments pour le clan Piccolo).",
    source: "Races & Lexique Dragon Ball FR",
    href: "/wiki/characters",
  },
  {
    id: "univ-earth-dragon-balls-creator",
    category: "universe",
    question: "Qui a créé les Dragon Balls de la Terre à l'origine ?",
    choices: ["Dende", "Kami-sama (le Tout-Puissant)", "Maître Karin", "Mr. Popo"],
    correctIndex: 1,
    explanation:
      "Kami-sama (le fils de Katattsu venu de Namek) a façonné les Dragon Balls terrestres ; Dende les a ensuite réactivées et améliorées avant le Cell Game.",
    source: "Manga original, Tomes 14 & 33",
    href: "/wiki/dragons",
  },
  {
    id: "univ-senzu-grower",
    category: "universe",
    question:
      "Qui cultive les haricots Senzu capables de soigner instantanément les blessures et de rassasier pour 10 jours ?",
    choices: ["Kami-sama", "Maître Karin", "Yajirobe", "Maître Kaïo"],
    correctIndex: 1,
    explanation:
      "Maître Karin cultive les Senzu au sommet de sa tour — et Yajirobe en mange régulièrement des poignées entières !",
    source: "Manga original, Tome 8 — Chapitre 88",
    href: "/wiki/items",
  },
  {
    id: "univ-nyoibo-purpose",
    category: "universe",
    question: "À quoi servait à l'origine le bâton magique Nyoibō de Son Goku ?",
    choices: [
      "À combattre les démons du Royaume des Démons",
      "À relier le sommet de la Tour Karin au Palais de Kami-sama",
      "À invoquer Shenron",
      "À mesurer la puissance de combat",
    ],
    correctIndex: 1,
    explanation:
      "Le Nyoibō s'allonge à volonté parce qu'il sert de passerelle entre la Tour Karin et le Palais céleste de Kami-sama.",
    source: "Manga original, Tome 14 — Chapitre 162",
    href: "/wiki/items",
  },
  {
    id: "univ-twelve-universes",
    category: "universe",
    question:
      "Combien d'univers existent actuellement dans le multivers présenté dans Dragon Ball Super ?",
    choices: ["7 univers", "12 univers", "18 univers", "6 univers"],
    correctIndex: 1,
    explanation:
      "Il existe 12 univers actuels (regroupés en paires dont la somme vaut 13, comme l'Univers 7 et l'Univers 6) ; 6 autres avaient autrefois été effacés par Zen'ō.",
    source: "Dragon Ball Super — Cosmologie",
    href: "/wiki/sagas",
  },
  {
    id: "univ-u7-twin",
    category: "universe",
    question: "Quel est l'univers jumeau de l'Univers 7 (celui de Goku et Beerus) ?",
    choices: [
      "L'Univers 1",
      "L'Univers 6 (celui de Champa)",
      "L'Univers 11 (celui de Jiren)",
      "L'Univers 12",
    ],
    correctIndex: 1,
    explanation:
      "Les univers jumeaux additionnent leurs numéros à 13 : l'Univers 7 (Beerus) est donc le jumeau de l'Univers 6 (Champa).",
    source: "Dragon Ball Super — Arc Univers 6",
    href: "/wiki/sagas",
  },
  {
    id: "univ-super-shenron-creator",
    category: "universe",
    question:
      "Comment s'appelle le Dieu Dragon qui a créé les Super Dragon Balls de taille planétaire ?",
    choices: ["Shenron", "Zalama", "Rymus", "Grand Prêtre"],
    correctIndex: 1,
    explanation:
      "Les Super Dragon Balls ont été créées par le Dieu Dragon Zalama en l'an 41 du calendrier divin.",
    source: "Dragon Ball Super — Dragons Sacrés",
    href: "/wiki/dragons",
  },
  {
    id: "univ-capsule-corp-founder",
    category: "universe",
    question: "Qui a fondé la Capsule Corporation et inventé les capsules Hoi-Poi ?",
    choices: ["Bulma", "Le Dr. Brief", "Le Dr. Gero", "Le Roi de la Terre"],
    correctIndex: 1,
    explanation:
      "Le père de Bulma, le Dr. Brief, a inventé les capsules Hoi-Poi capables de miniaturiser maisons, véhicules et vaisseaux spatiaux.",
    source: "Manga original, Tome 6 — Chapitre 69",
    href: "/wiki/items",
  },
  {
    id: "univ-king-of-earth",
    category: "universe",
    question: "Quelle est la particularité physique du Roi de la Terre dans Dragon Ball ?",
    choices: [
      "C'est un robot",
      "C'est un chien anthropomorphe (Roi Furry)",
      "C'est un Namek",
      "C'est un Saiyan exilé",
    ],
    correctIndex: 1,
    explanation:
      "Le Roi de la Terre est un chien anthropomorphe au grand cœur qui remet même une médaille à Son Goku enfant après sa victoire contre Piccolo Daimaō.",
    source: "Manga original, Tome 13 — Chapitre 148",
    href: "/wiki/characters",
  },
  {
    id: "univ-planet-vegeta-old-name",
    category: "universe",
    question:
      "Quel nom portait la planète Vegeta avant d'être conquise et rebaptisée par les Saiyans ?",
    choices: ["Planète Sadala", "Planète Plant", "Planète Kanassa", "Planète Yardrat"],
    correctIndex: 1,
    explanation:
      "Les Saiyans originaires de la planète Sadala ont migré sur la planète Plant avant de la renommer planète Vegeta en l'honneur de leur roi.",
    source: "Univers & Planètes Dragon Ball FR",
    href: "/wiki/sagas",
  },
  {
    id: "univ-baba-brother",
    category: "universe",
    question: "Quel lien de parenté unit Mamie Voyante (Uranai Baba) à Kamé Sennin ?",
    choices: [
      "Elle est sa mère",
      "Elle est sa sœur aînée",
      "Elle est son ancienne élève",
      "Aucun lien de parenté",
    ],
    correctIndex: 1,
    explanation:
      "Mamie Voyante est la sœur aînée de Kamé Sennin — et tout comme lui, elle vit depuis plusieurs siècles.",
    source: "Manga original, Tome 9 — Chapitre 98",
    href: "/wiki/characters",
  },
  {
    id: "univ-c17-c18-real-names",
    category: "universe",
    question:
      "Quels sont les véritables prénoms humains de C-17 et C-18 révélés par Akira Toriyama ?",
    choices: ["Lapis et Lazuli", "Luke et Leia", "Leo et Luna", "Kaito et Ren"],
    correctIndex: 0,
    explanation:
      "Avant d'être kidnappés et modifiés par le Dr. Gero, les jumeaux C-17 et C-18 s'appelaient Lapis et Lazuli (en référence à la pierre lapis-lazuli).",
    source: "Interviews Akira Toriyama — Archives DBFR",
    href: "/wiki/characters",
  },
  {
    id: "univ-mr-satan-real-name",
    category: "universe",
    question: "Quel est le véritable prénom de Mr. Satan révélé par Akira Toriyama ?",
    choices: ["Hercule", "Mark", "Victor", "Bruce"],
    correctIndex: 1,
    explanation:
      "Mr. Satan est un nom de scène : son vrai nom est Mark (Maaku, anagramme de « akuma », démon), tandis que sa fille Videl est l'anagramme de « devil ».",
    source: "Super Exciting Guide — Character Volume",
    href: "/wiki/characters",
  },
  {
    id: "univ-scouter-inventor",
    category: "universe",
    question: "À quoi sert principalement le Scouter porté par les soldats de l'armée de Freezer ?",
    choices: [
      "Uniquement à téléphoner",
      "À détecter la position et mesurer numériquement la force de combat",
      "À absorber le Ki des ennemis",
      "À respirer dans l'espace",
    ],
    correctIndex: 1,
    explanation:
      "Le Scouter sert à la fois de détecteur de puissance de combat, de radar de position et de communicateur longue distance — mais il explose lorsque la puissance mesurée dépasse sa limite.",
    source: "Manga original, Tome 17 — Chapitre 195",
    href: "/wiki/items",
  },

  // === 6. DRAGON BALL SUPER, DAIMA, GT & FILMS (96–105) ===
  {
    id: "sdg-top-winner",
    category: "superDaimaGt",
    question:
      "Qui reste le tout dernier combattant debout sur l'arène et remporte le Tournoi du Pouvoir ?",
    choices: ["Son Goku", "Freezer", "C-17", "Vegeta"],
    correctIndex: 2,
    explanation:
      "Après l'élimination mutuelle de Goku, Freezer et Jiren, C-17 est le dernier survivant sur le ring et utilise le vœu des Super Dragon Balls pour restaurer tous les univers effacés.",
    source: "Dragon Ball Super — Tournoi du Pouvoir",
    href: "/wiki/sagas",
  },
  {
    id: "sdg-whis-role",
    category: "superDaimaGt",
    question: "Quel est le véritable rôle de Whis auprès de Beerus ?",
    choices: [
      "Son simple serviteur sans pouvoir",
      "Son Ange guide et son propre maître d'arts martiaux",
      "Le frère jumeau de Beerus",
      "Le Dieu de la Création",
    ],
    correctIndex: 1,
    explanation:
      "Whis est l'Ange attitré de l'Univers 7 : il sert de guide à Beerus, mais il est aussi son maître d'arts martiaux et lui est nettement supérieur.",
    source: "Dragon Ball Super — Fiches personnages",
    href: "/wiki/characters",
  },
  {
    id: "sdg-gohan-beast-opponent",
    category: "superDaimaGt",
    question:
      "Contre quel adversaire Son Gohan éveille-t-il sa forme « Gohan Beast » dans Dragon Ball Super: Super Hero ?",
    choices: ["Gamma 1", "Gamma 2", "Cell Max", "Broly"],
    correctIndex: 2,
    explanation:
      "Croyant Piccolo mort sous les coups de Cell Max, Gohan libère sa colère et accède à la forme Beast, achevant Cell Max d'un Makankōsappō.",
    source: "Dragon Ball Super: Super Hero",
    href: "/wiki/sagas",
  },
  {
    id: "sdg-orange-piccolo-wish",
    category: "superDaimaGt",
    question:
      "Comment Piccolo obtient-il sa nouvelle puissance menant à la forme « Orange Piccolo » ?",
    choices: [
      "En fusionnant avec Dende",
      "En demandant à Shenron de libérer son potentiel caché (avec un bonus offert par le dragon)",
      "En s'entraînant avec Whis",
      "En absorbant un Senzu divin",
    ],
    correctIndex: 1,
    explanation:
      "Shenron libère le potentiel enfoui de Piccolo et ajoute « un petit quelque chose en plus », donnant naissance à Orange Piccolo.",
    source: "Dragon Ball Super: Super Hero",
    href: "/wiki/characters",
  },
  {
    id: "sdg-broly-friend-ba",
    category: "superDaimaGt",
    question:
      "Dans Dragon Ball Super: Broly, que représente la fourrure verte que Broly porte autour de la taille ?",
    choices: [
      "Un trophée de son père Paragus",
      "L'oreille de Ba, une créature géante de la planète Vampa qui était son seul ami",
      "Un uniforme de l'armée de Freezer",
      "Un cadeau de Cheelai",
    ],
    correctIndex: 1,
    explanation:
      "Broly garde l'oreille de Ba en souvenir de la seule créature avec laquelle il s'était lié d'amitié sur la planète hostile Vampa.",
    source: "Dragon Ball Super: Broly",
    href: "/wiki/characters",
  },
  {
    id: "sdg-daima-demon-world",
    category: "superDaimaGt",
    question:
      "Combien de mondes composent le Royaume des Démons (Makai) exploré dans Dragon Ball Daima ?",
    choices: [
      "1 seul monde",
      "3 mondes (Premier, Deuxième et Troisième Monde Démoniaque)",
      "7 mondes",
      "12 mondes",
    ],
    correctIndex: 1,
    explanation:
      "Le Royaume des Démons est divisé en trois mondes distincts, gouvernés par le Roi Gomah après la chute de Dabra.",
    source: "Dragon Ball Daima — Sagas DBFR",
    href: "/wiki/sagas",
  },
  {
    id: "sdg-daima-tamagami",
    category: "superDaimaGt",
    question:
      "Comment s'appellent les trois gardiens mécaniques qui protègent les Dragon Balls du Royaume des Démons dans Dragon Ball Daima ?",
    choices: ["Les Pride Troopers", "Les Tamagami", "Les Shadow Dragons", "Les Anges"],
    correctIndex: 1,
    explanation:
      "Les trois Tamagami, créés par le Namek Neva, protègent chacun une Dragon Ball du Royaume des Démons et imposent un duel à quiconque veut la réclamer.",
    source: "Dragon Ball Daima — Sagas DBFR",
    href: "/wiki/sagas",
  },
  {
    id: "sdg-gt-ssj4-trigger",
    category: "superDaimaGt",
    question:
      "Dans Dragon Ball GT, quelle étape intermédiaire précède directement l'éveil de Son Goku en Super Saiyan 4 ?",
    choices: [
      "Le Super Saiyan God",
      "Le Singe Géant Doré (Golden Ōzaru) maîtrisé par la raison",
      "L'Ultra Instinct",
      "La fusion avec Pan",
    ],
    correctIndex: 1,
    explanation:
      "En contemplant la Terre depuis la planète Plant, Goku se transforme en Golden Ōzaru, retrouve sa conscience grâce aux larmes de Pan et condense cette puissance en Super Saiyan 4.",
    source: "Dragon Ball GT — Saga Baby",
    href: "/wiki/sagas",
  },
  {
    id: "sdg-gt-final-villain",
    category: "superDaimaGt",
    question:
      "Quel adversaire issu de l'énergie négative accumulée par les Dragon Balls affronte Goku à la fin de Dragon Ball GT ?",
    choices: ["Super C-17", "Baby Vegeta", "Yi Shenron (Omega Shenron)", "Janemba"],
    correctIndex: 2,
    explanation:
      "Yi Shenron (le dragon maléfique à 1 étoile), qui absorbe les six autres boules pour devenir Omega Shenron, est le dernier grand adversaire de Dragon Ball GT.",
    source: "Dragon Ball GT — Saga des Dragons Maléfiques",
    href: "/wiki/sagas",
  },
  {
    id: "sdg-zamasu-plan",
    category: "superDaimaGt",
    question:
      "Quel nom Zamasu et Goku Black donnent-ils à leur plan visant à éradiquer tous les mortels ?",
    choices: [
      "Le Plan Zéro Humain (Ningen Zero Keikaku)",
      "L'Opération Ruban Rouge",
      "Le Projet Éclipse",
      "Le Jugement de Zen'ō",
    ],
    correctIndex: 0,
    explanation:
      "Convaincu que les mortels souillent la création des dieux, Zamasu baptise son projet le « Plan Zéro Humain ».",
    source: "Dragon Ball Super — Arc Trunks du futur",
    href: "/wiki/sagas",
  },
];

/** Deterministic daily window of 5 questions rotated every UTC day across the full bank. */
export function dailyQuizSelection(
  bank: readonly DailyQuizEntry[],
  nowMs = Date.now(),
  count = DAILY_QUIZ_MAX_PER_DAY,
): DailyQuizEntry[] {
  const active = bank.filter((q) => q.enabled !== false);
  if (active.length <= count) return [...active];
  const day = Math.floor(nowMs / 86_400_000);
  const start = (((day * count) % active.length) + active.length) % active.length;
  return Array.from({ length: count }, (_, idx) => active[(start + idx) % active.length]!);
}

/** Back-compat helper returning the first daily index. */
export function dailyQuizIndex(nowMs = Date.now()): number {
  const day = Math.floor(nowMs / 86_400_000);
  return (
    (((day * DAILY_QUIZ_MAX_PER_DAY) % DEFAULT_DAILY_QUIZ_BANK.length) +
      DEFAULT_DAILY_QUIZ_BANK.length) %
    DEFAULT_DAILY_QUIZ_BANK.length
  );
}
