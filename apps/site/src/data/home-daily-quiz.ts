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
      "Malgré une idée reçue très répandue, Dragon Ball GT prolonge directement la fin du 28e Tenkaichi Budokai (End of Z) où Son Goku part entraîner Uub. Les guides officiels Dragon Ball GT Perfect Files (Vol. 1 & 2) et le Dragon Book GT présentent la série comme la suite directe de Dragon Ball Z, accompagnée d'un message d'Akira Toriyama qui a dessiné le logo, les premiers designs des héros et plusieurs décors clés.",
    source: "Dragon Ball GT Perfect Files · Dragon Book GT · Chronologie DBFR",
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
      "Contrairement à une croyance tenace plaçant Buuhan devant, le manga original (Tome 42, chapitres 508–510), l'anime Dragon Ball Z (épisodes 279–285) et les guides officiels convergent : le Daizenshuu 2 : Story Guide qualifie Kid Buu d'« ennemi le plus fort de l'univers », et le Dragon Book ainsi que les dialogues de l'anime soulignent que la perte de ses absorptions (notamment le Grand Kaïoshin qui bridait sa nature) libère sa forme originelle ultime, exigeant le Super Genki Dama de tout l'univers.",
    source:
      "Manga original (Tome 42) · Daizenshuu 2 : Story Guide · Dragon Book · Anime DBZ ép. 279–285",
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
      "À l'issue de la saga Buu, Son Goku Super Saiyan 3 est établi comme le guerrier numéro 1 de l'univers : dans le manga (Tome 42, chapitres 509–510) et l'anime Dragon Ball Z (épisodes 280–281), Vegeta reconnaît que Goku est le seul capable de rivaliser au corps à corps avec Kid Buu (« Tu es le numéro un »). Le Daizenshuu 2 : Story Guide, les livrets Dragon Book et le film 13 (L'Attaque du Dragon, où Goku SSJ3 terrasse Hildegarn là où Gohan Ultime échoue) confirment tous cette hiérarchie.",
    source:
      "Manga original (Tome 42) · Daizenshuu 2 : Story Guide · Dragon Book · Anime DBZ ép. 280 · Film 13",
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
      "En revenant de son autodestruction grâce au Zenkai de ses cellules Saiyan, Cell Parfait (forme entourée d'éclairs, distincte de Cell forme parfaite) revient avec l'aura du Super Saiyan 2 et le Déplacement Instantané : le Daizenshuu 2 : Story Guide, le Daizenshuu 7 et le Dragon Book précisent qu'il atteint alors son apogée. Dans le manga (Tome 35, chap. 414–416) et l'anime DBZ (ép. 189–191), il brise le bras gauche de Gohan d'une seule attaque, réduit son Ki de moitié et le domine dans le choc des Kamehamehas jusqu'au soutien de Goku et à la diversion décisive de Vegeta.",
    source:
      "Manga original (Tome 35, chap. 414–416) · Daizenshuu 2 & 7 · Dragon Book · Anime DBZ ép. 189–191",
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
      "Le manga d'Akira Toriyama et les séries animées Dragon Ball / Dragon Ball Z forment une continuité unifiée : Toriyama a lui-même repris des créations issues de l'anime dans son manga (comme Bardock après le téléfilm spécial, expliqué dans le Daizenshuu 6 : Movies & TV Specials). Les guides Daizenshuu 3 & 5 (TV Animation) documentent l'ensemble comme un seul récit continu enrichissant les ellipses du manga.",
    source: "Daizenshuu 3, 5 & 6 · Dossiers Sagas & Chronologie DBFR",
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
      "Dès le premier épisode de Dragon Ball Daima (histoire et univers conçus par Akira Toriyama), l'intrigue démarre peu après la victoire contre Majin Buu — lors du 9e anniversaire de Trunks, soit environ 1 an après la bataille finale de l'arc Buu et plusieurs années avant le réveil de Beerus.",
    source: "Anime Dragon Ball Daima (épisode 1) · Chronologie officielle DBFR",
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
      "Dans Dragon Ball Super (et le film Battle of Gods supervisé par Toriyama), la saga Beerus se déroule en l'an 778, soit environ 4 à 6 ans après la défaite de Majin Buu (an 774) et avant le 28e Tenkaichi Budokai de l'an 784 (End of Z). Les guides V-Jump et la chronologie DBFR placent ainsi Super dans cette grande ellipse.",
    source: "Dragon Ball Super · Guides V-Jump · Chronologie officielle DBFR",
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
      "Dragon Ball Z: Kakarot intègre des quêtes annexes supervisées par Akira Toriyama (précisant notamment le sort de C-16, la génétique des animaux anthropomorphes et l'apparition de Towa et Mira), créant un pont officiel entre la trame principale et les univers de Dragon Ball Xenoverse, Super Dragon Ball Heroes et Dragon Ball Fusions.",
    source: "Dragon Ball Z: Kakarot (quêtes supervisées) · Catalogue Jeux DBFR",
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
      "Dans le 30th Anniversary Super History Book (p. 197), le sculpteur officiel Hiroyuki Nakazawa déclare mot pour mot : « 過去一番難しかったのはヤジロベー » (« Le plus difficile de toute ma carrière a été Yajirobe »). Les premiers personnages de Toriyama étant dessinés surtout par leurs contours, il était très complexe d'imaginer comment sa coiffure en pointes poussait en volume.",
    source: "30th Anniversary Super History Book, p. 197 — Interview Hiroyuki Nakazawa",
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
      "Bien que Vegeta Super Saiyan Blue domine largement Golden Freezer affaibli, son ultime hésitation permet à Freezer de détruire la Terre (film La Résurrection de 'F' & anime Dragon Ball Super ép. 27). Whis utilise alors son Pouvoir Temporel pour remonter 3 minutes en arrière, laissant Goku pulvériser Freezer d'un Kamehameha avant qu'il ne frappe le sol.",
    source: "Film DBZ : La Résurrection de 'F' · Anime Dragon Ball Super ép. 27",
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
      "Contrairement au mème très répandu, Krilin ne meurt exactement que 3 fois dans les 42 tomes du manga original : tué par Tambourine après le 22e tournoi (Tome 12, chap. 135), pulvérisé par Freezer sur Namek (Tome 27, chap. 317 — déclenchant le Super Saiyan de Goku), puis transformé en chocolat par Super Buu au Palais de Kami-sama (Tome 41, chap. 493). Le Daizenshuu 7 recense précisément ces 3 décès.",
    source: "Manga original (Tomes 12, 27 & 41) · Daizenshuu 7 : Le Grand Dictionnaire",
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
      "Goku échoue d'un cheveu en finale du 21e tournoi face à Jackie Chun (Tome 5, chap. 54) puis perd au 22e face à Ten Shin Han pour avoir touché le sol une fraction de seconde avant lui après avoir heurté une voiture (Tome 11, chap. 134). Il ne décroche son tout premier titre qu'au 23e tournoi contre Piccolo (Tome 16, chap. 193 ; anime DB ép. 148), comme le récapitule le Daizenshuu 2.",
    source: "Manga original (Tomes 5, 11 & 16, chap. 193) · Anime DB ép. 148 · Daizenshuu 2",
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
      "Le manga (Tomes 32 & 35) et les guides officiels (Daizenshuu 2 & 7, Chōzenshū 4) distinguent clairement « Cell forme parfaite » (完全体セル, atteint après l'absorption de C-17 et C-18) de « Cell Parfait » (パーフェクトセル), sa forme régénérée après son autodestruction, entourée d'éclairs bio-électriques comparables au Super Saiyan 2.",
    source: "Manga original (Tomes 32 & 35) · Daizenshuu 2 & 7 · Chōzenshū 4",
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
      "Comme le constate Trunks du futur dans le manga (Tome 29, chap. 341 & Tome 30, chap. 348) et l'anime DBZ (ép. 129), les voyages temporels ont décalé la chronologie : Goku n'a pas pris le remède en prévention (il devait être pris dès l'apparition des symptômes) et le virus cardiaque s'est déclenché plus tard, en plein combat contre C-19.",
    source: "Manga original (Tome 29, chap. 341 & Tome 30, chap. 348) · Anime DBZ ép. 129",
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
      "Avant même de commencer le combat contre Nail (qui plafonne à 42 000), Freezer déclare calmement dans le manga (Tome 24, chap. 286) et l'anime DBZ (ép. 70) : « Ma force de combat est de 530 000 ». Le Daizenshuu 7 (p. 82–83) confirme ce chiffre, avant de documenter son apogée à 120 000 000 face aux 150 000 000 de Goku Super Saiyan.",
    source: "Manga original (Tome 24, chap. 286) · Daizenshuu 7 (p. 82–83) · Anime DBZ ép. 70",
    href: "/wiki/characters",
  },
  {
    id: "manga-ch1-bulma-radar",
    category: "manga",
    question: "Qui a fabriqué le tout premier Dragon Radar présenté dès le chapitre 1 du manga ?",
    choices: ["Dr. Brief", "Bulma", "Pilaf", "Kamé Sennin"],
    correctIndex: 1,
    explanation:
      "Dès le chapitre 1 du manga (Tome 1) et l'épisode 1 de l'anime Dragon Ball, Bulma explique avoir fabriqué elle-même le Dragon Radar pour capter les faibles ondes émises par les Dragon Balls. Le Daizenshuu 4 (World Guide) et le Daizenshuu 7 classent cette invention parmi les plus grandes prouesses d'ingénierie de la Terre, bien plus précise que le radar géant de l'Armée du Ruban Rouge.",
    source: "Manga original (Tome 1, chap. 1) · Anime DB ép. 1 · Daizenshuu 4 & 7",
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
      "Dans le chapitre 1 du manga (Tome 1) et l'épisode 1 de l'anime Dragon Ball, Son Goku vénère la boule à 4 étoiles (Sūshinchū) comme le souvenir vivant de son grand-père adoptif Son Gohan. Cette boule devient l'emblème récurrent de la série, jusqu'au chapeau de Gohan enfant et au Dragon Maléfique à 4 étoiles dans GT.",
    source: "Manga original (Tome 1, chap. 1) · Anime DB ép. 1 · Daizenshuu 4",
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
      "Dans le Tome 2 (chapitres 14–15) et l'épisode 8 de l'anime Dragon Ball, Kamé Sennin concentre son Ki pour éteindre l'incendie du mont Frypan et détruit accidentellement toute la montagne. À la stupeur générale (confirmée dans le Daizenshuu 7), Goku reproduit instantanément cette technique sur une voiture alors que son maître avait mis 50 ans à la maîtriser.",
    source: "Manga original (Tome 2, chap. 14–15) · Anime DB ép. 8 · Daizenshuu 7",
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
      "Dans le Tome 2 (chapitre 20) et l'épisode 12 de l'anime Dragon Ball, alors que l'empereur Pilaf s'apprête à réclamer la domination du monde, Oolong bondit et crie le tout premier vœu qui lui traverse l'esprit (« Une culotte de fille ! »), forçant Shenron à l'exaucer et dispersant les Dragon Balls pour un an.",
    source: "Manga original (Tome 2, chap. 20) · Anime DB ép. 12 · Daizenshuu 2",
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
      "Dans le Tome 1 (chapitre 4) et l'épisode 3 de l'anime Dragon Ball, Goku ramène la tortue Umigame égarée jusqu'à la mer. En récompense, Kamé Sennin lui offre le nuage Kinto'un (qu'il avait lui-même reçu de Maître Karin selon le Daizenshuu 7), que seuls les cœurs purs peuvent chevaucher.",
    source: "Manga original (Tome 1, chap. 4) · Anime DB ép. 3 · Daizenshuu 7",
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
      "Dans les Tomes 4 et 5 (chapitres 48–54) et l'anime Dragon Ball (ép. 28), Kamé Sennin participe déguisé en Jackie Chun afin de prouver à Goku et Krilin qu'il existe toujours plus fort qu'eux, évitant qu'une victoire trop précoce ne mette fin à leur soif d'entraînement. Le Daizenshuu 2 souligne ce tournant pédagogique majeur.",
    source: "Manga original (Tomes 4–5, chap. 48–54) · Anime DB ép. 28 · Daizenshuu 2",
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
      "Dans le Tome 8 (chapitre 85) et l'épisode 58 de l'anime Dragon Ball, Tao Pai Pai brise un pilier de pierre, le projette sur 2 300 km en direction de la Tour Karin et saute dessus en plein vol. Le Daizenshuu 7 détaille cette démonstration de force qui marque le passage vers des combats beaucoup plus intenses.",
    source: "Manga original (Tome 8, chap. 85) · Anime DB ép. 58 · Daizenshuu 7",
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
      "Dans le Tome 8 (chapitre 89) et l'épisode 62 de l'anime Dragon Ball, Maître Karin révèle à Goku que la « Chōseisui » (Eau sacrée) qu'il vient de boire n'est que de l'eau ordinaire : c'est l'ascension de la tour et les trois jours d'entraînement acharné pour la lui subtiliser qui ont multiplié la force de Goku (à ne pas confondre avec la vraie Chōshinsui toxique du Tome 13).",
    source: "Manga original (Tome 8, chap. 89) · Anime DB ép. 62 · Daizenshuu 7",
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
      "Dans le Tome 12 (chapitre 135) et l'épisode 102 de l'anime Dragon Ball, Kamé Sennin raconte comment son propre maître, Mutaito, a mis au point le Mafūba après des années d'entraînement secret pour enfermer Piccolo Daimaō dans un autocuiseur au prix de sa propre vie — un événement détaillé dans la chronologie du Daizenshuu 7.",
    source: "Manga original (Tome 12, chap. 135) · Anime DB ép. 102 · Daizenshuu 7",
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
      "Dans le Tome 2 (chap. 15) puis rappelé au 23e Tenkaichi Budokai (Tome 15, chap. 171 ; anime DB ép. 137), Goku avait cru enfant que « se marier » (yome ni morau) désignait un plat délicieux ! Fidèle à sa parole, il accepte tout de même d'épouser Chichi sur le ring — un tempo comique que le producteur Atsushi Kido salue dans le 30th Anniversary Super History Book (p. 148).",
    source: "Manga original (Tome 15, chap. 171) · Anime DB ép. 137 · 30th Anniversary p. 148",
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
      "Dans le Tome 17 (chapitre 197) et l'épisode 2 de Dragon Ball Z, Raditz révèle à Goku ses origines extraterrestres : il est son frère cadet, un guerrier Saiyan nommé Kakarot envoyé bébé sur Terre. Dans le Daizenshuu 2 : Story Guide, Toriyama indique que cette révélation a donné un nouvel élan cosmique décisif au manga.",
    source: "Manga original (Tome 17, chap. 197) · Anime DBZ ép. 2 · Daizenshuu 2 : Story Guide",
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
      "Dans le Tome 17 (chapitres 202–203) et l'épisode 5 de Dragon Ball Z, Son Goku saisit Raditz par derrière en pleine clé de bras et demande à Piccolo de tirer son Makankōsappō concentré à travers eux deux, inaugurant la toute première mort de Goku dans l'œuvre.",
    source: "Manga original (Tome 17, chap. 202–203) · Anime DBZ ép. 5 · Daizenshuu 7",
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
      "Dans le Tome 18 (chapitre 205) et l'épisode 6 de Dragon Ball Z, le guide de l'Au-delà prévient Goku que le Chemin du Serpent (Hebi no Michi) menant chez Maître Kaïo mesure environ un million de kilomètres — et Goku met près de six mois à le parcourir à l'aller, mais moins de deux jours au retour grâce à son entraînement.",
    source: "Manga original (Tome 18, chap. 205) · Anime DBZ ép. 6 · Daizenshuu 4 : World Guide",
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
      "Dans le Tome 18 (chapitre 211) et l'épisode 19 de Dragon Ball Z, Maître Kaïo explique à Goku que sa minuscule planète exerce une gravité 10 fois supérieure à celle de la Terre — la même gravité que la planète Vegeta d'origine des Saiyans (confirmé dans le Daizenshuu 4 & le Super Exciting Guide).",
    source: "Manga original (Tome 18, chap. 211) · Anime DBZ ép. 19 · Daizenshuu 4",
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
      "Dans le Tome 20 (chapitre 235) et l'épisode 33 de Dragon Ball Z, alors que Vegeta transformé en singe géant (Ōzaru) vient de broyer les os de Goku et d'esquiver le Kienzan de Krilin, Yajirobe surgit courageusement par derrière et tranche net sa queue d'un coup de katana, sauvant littéralement la Terre.",
    source: "Manga original (Tome 20, chap. 235) · Anime DBZ ép. 33 · Daizenshuu 2",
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
      "Dans le Tome 25 (chapitre 292) et l'épisode 75 de Dragon Ball Z, Dende invoque Polunga en langue namek : contrairement au Shenron terrestre originel limité à 1 vœu, Polunga en accorde 3 par invocation et peut ressusciter une même personne plusieurs fois (détails recensés dans le Daizenshuu 4 & 7).",
    source: "Manga original (Tome 25, chap. 292) · Anime DBZ ép. 75 · Daizenshuu 4 & 7",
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
      "Dans le Tome 27 (chapitre 317) et l'épisode 95 de Dragon Ball Z, l'exécution impitoyable de Krilin par Freezer provoque la fureur absolue de Son Goku et son éveil légendaire en Super Saiyan. Le Daizenshuu 7 (p. 82–83) et le Super Exciting Guide (2009) établissent le multiplicateur officiel de cette transformation à ×50 la forme de base.",
    source:
      "Manga original (Tome 27, chap. 317) · Anime DBZ ép. 95 · Daizenshuu 7 (p. 82–83) · SEG",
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
      "Dans le Tome 28 (chapitre 336) et l'épisode 123 de Dragon Ball Z, Goku raconte son séjour sur la planète Yardrat après l'explosion de Namek : leurs habitants, faibles physiquement mais maîtres de l'esprit, lui ont enseigné le Shunkan Idō (Déplacement Instantané), qu'il démontre en allant chercher les lunettes de Kamé Sennin à des milliers de kilomètres en une seconde.",
    source: "Manga original (Tome 28, chap. 336) · Anime DBZ ép. 123 · Daizenshuu 7",
    href: "/wiki/techniques",
  },
  {
    id: "manga-trunks-first-kill",
    category: "manga",
    question: "Qui élimine Mecha Freezer et le roi Cold dès leur arrivée sur Terre ?",
    choices: ["Son Goku", "Vegeta", "Trunks du futur", "Piccolo"],
    correctIndex: 2,
    explanation:
      "Dans le Tome 28 (chapitres 331–332) et les épisodes 120–121 de Dragon Ball Z, un mystérieux adolescent venu du futur se transforme en Super Saiyan devant les guerriers Z stupéfaits, découpe Mecha Freezer à l'épée avant de le désintégrer, puis élimine le roi Cold en quelques instants.",
    source: "Manga original (Tome 28, chap. 331–332) · Anime DBZ ép. 120–121 · Daizenshuu 2",
    href: "/wiki/characters",
  },
  {
    id: "manga-gero-android-number",
    category: "manga",
    question: "Sous quel numéro de cyborg le Dr. Gero s'est-il lui-même transformé ?",
    choices: ["C-16", "C-19", "C-20", "C-21"],
    correctIndex: 2,
    explanation:
      "Dans le Tome 29 (chapitre 347) et l'épisode 132 de Dragon Ball Z, Piccolo et les guerriers découvrent que C-20 n'est autre que le Dr. Gero lui-même, qui a fait transplanter son propre cerveau dans un corps cybernétique par C-19 afin d'obtenir la vie éternelle et la puissance nécessaire pour se venger de Goku.",
    source: "Manga original (Tome 29, chap. 347) · Anime DBZ ép. 132 · Daizenshuu 7",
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
      "Dans le Tome 31 (chapitre 365) et l'épisode 148 de Dragon Ball Z, Goku explique à Vegeta et Trunks les règles de la Salle de l'Esprit et du Temps (Seishin to Toki no Heya) au Palais de Kami-sama : 1 jour extérieur équivaut à 1 an entier à l'intérieur, avec une gravité ×10 et un air raréfié (décrit dans le Daizenshuu 4 : World Guide).",
    source: "Manga original (Tome 31, chap. 365) · Anime DBZ ép. 148 · Daizenshuu 4",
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
      "Dans le Tome 34 (chapitre 407) et l'épisode 184 de Dragon Ball Z, Mr. Satan jette la tête de C-16 près de Gohan. C-16 lui adresse un dernier plaidoyer bouleversant pour protéger la nature avant que Cell ne l'écrase sous sa botte, brisant les barrières mentales de Gohan et libérant le Super Saiyan 2.",
    source: "Manga original (Tome 34, chap. 407) · Anime DBZ ép. 184 · Daizenshuu 2",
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
      "Dans le Tome 35 (chapitre 416) et l'épisode 191 de Dragon Ball Z, Gohan SSJ2, le bras gauche brisé et dominé par Cell Parfait, est encouragé par Goku depuis l'Au-delà ; lorsque Vegeta détourne l'attention de Cell par un tir dans le dos, Gohan libère toute sa puissance dans le Kamehameha Père-Fils et désintègre jusqu'à la dernière cellule de Cell.",
    source: "Manga original (Tome 35, chap. 416) · Anime DBZ ép. 191 · Daizenshuu 2",
    href: "/wiki/sagas",
  },
  {
    id: "manga-gohan-great-saiyaman",
    category: "manga",
    question: "Quel nom de super-héros Son Gohan adopte-t-il au lycée d'Orange Star ?",
    choices: ["Super Saiyaman", "Great Saiyaman", "Golden Fighter", "Captain Saiya"],
    correctIndex: 1,
    explanation:
      "Dans le Tome 36 (chapitre 423) et l'épisode 201 de Dragon Ball Z, ne voulant pas révéler ses pouvoirs au lycée d'Orange Star, Gohan demande à Bulma de lui concevoir une montre de transformation et un costume de justicier qu'il baptise fièrement « Great Saiyaman ».",
    source: "Manga original (Tome 36, chap. 423) · Anime DBZ ép. 201 · Daizenshuu 2",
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
      "Dans le Tome 39 (chapitre 467) et l'épisode 237 de Dragon Ball Z, Vegeta reconnaît pour la première fois son attachement à Bulma, Trunks et même Kakarot ; après avoir serré son fils dans ses bras, il libère toute son énergie vitale dans la Final Explosion pour tenter d'anéantir Gros Majin Buu, se transformant en statue de cendre.",
    source: "Manga original (Tome 39, chap. 467) · Anime DBZ ép. 237 · Daizenshuu 2",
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
      "Dans le Tome 41 (chapitre 501) et l'épisode 267 de Dragon Ball Z, le Vieux Kaïoshin (Rō Kaïoshin) donne sa propre vie à Goku pour qu'il revienne sur Terre et lui confie ses boucles d'oreilles Potara, lui expliquant que leur fusion surpasse la danse Métamol (confirmé dans le Daizenshuu 7 et le Super Exciting Guide).",
    source: "Manga original (Tome 41, chap. 501) · Anime DBZ ép. 267 · Daizenshuu 7 · SEG",
    href: "/wiki/items",
  },
  {
    id: "manga-vegetto-name",
    category: "manga",
    question: "Quel guerrier naît de la fusion par Potara entre Vegeta et Son Goku (Kakarot) ?",
    choices: ["Gogeta", "Vegetto", "Veku", "Gotenks"],
    correctIndex: 1,
    explanation:
      "Dans le Tome 42 (chapitre 504) et l'épisode 268 de Dragon Ball Z, le guerrier issu des Potara de Vegeta et Kakarot se baptise lui-même « Vegetto » (ベジット), en précisant qu'il réunit le début de Vegeta et la fin de Kakarot, tandis que la danse Métamol engendre Gogeta.",
    source: "Manga original (Tome 42, chap. 504) · Anime DBZ ép. 268 · Daizenshuu 7",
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
      "Dans le Tome 42 (chapitre 515) et l'épisode 285 de Dragon Ball Z, alors que les Terriens se méfient des voix télépathiques de Vegeta et de Goku, l'intervention passionnée de leur champion Mr. Satan emporte instantanément leur adhésion, permettant de charger le Super Genki Dama qui achève Kid Buu.",
    source: "Manga original (Tome 42, chap. 515) · Anime DBZ ép. 285 · Daizenshuu 2",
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
      "Dans le Tome 42 (chapitres 518–519) et l'épisode 291 de Dragon Ball Z, le Roi Enma a entendu le souhait formulé par Goku avant de détruire Kid Buu : le monstre s'est réincarné en un garçon humain au cœur pur nommé Uub (l'anagramme de Buu), que Goku décide de prendre comme disciple.",
    source: "Manga original (Tome 42, chap. 518–519) · Anime DBZ ép. 291 · Daizenshuu 2",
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
      "Publié de novembre 1984 à mai 1995 dans le Weekly Shōnen Jump, le manga original Dragon Ball d'Akira Toriyama compte exactement 519 chapitres regroupés en 42 volumes tankōbon (puis réédité en 34 volumes grand format Kanzenban en 2002–2004, documenté dans les Chōzenshū).",
    source: "Manga original (42 tomes / 519 chapitres) · Chōzenshū · Bibliothèque Manga DBFR",
    href: "/wiki/manga",
  },
  {
    id: "tech-taiyoken-creator",
    category: "techniques",
    question:
      "Quel combattant utilise le Taiyōken (Morsure du Soleil) pour la toute première fois dans le manga ?",
    choices: ["Krilin", "Son Goku", "Ten Shin Han", "Yamcha"],
    correctIndex: 2,
    explanation:
      "Dans le Tome 11 (chapitre 124) et l'épisode 92 de l'anime Dragon Ball, Ten Shin Han inaugure le Taiyōken (太陽拳, Morsure du Soleil) face à Jackie Chun. Le Daizenshuu 7 et le Super Exciting Guide (Character Volume, pp. 74–87) classent cette technique de l'école de la Grue parmi les attaques de soutien offensif, reprise ensuite par Goku, Krilin et même Cell.",
    source: "Manga original (Tome 11, chap. 124) · Anime DB ép. 92 · Daizenshuu 7 · SEG",
    href: "/wiki/techniques",
  },
  {
    id: "tech-kienzan-creator",
    category: "techniques",
    question: "Qui est le créateur original du Kienzan (Disque tranchant de Ki) ?",
    choices: ["Freezer", "Krilin", "Vegeta", "C-18"],
    correctIndex: 1,
    explanation:
      "Dans le Tome 19 (chapitre 222) et l'épisode 27 de Dragon Ball Z, Krilin dévoile sa technique originale, le Kienzan (気円斬), un disque de Ki ultra-tranchant qui manque de décapiter Nappa (sauvé de justesse par l'avertissement de Vegeta) puis tranche la queue de Freezer 2e forme sur Namek. Le Daizenshuu 7 souligne son pouvoir de coupe quasi absolu.",
    source: "Manga original (Tome 19, chap. 222) · Anime DBZ ép. 27 · Daizenshuu 7",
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
      "Dans le Tome 11 (chapitre 132) et l'épisode 99 de Dragon Ball, Kamé Sennin s'alarme lorsque Ten Shin Han prépare le Kikōhō (気功砲), expliquant que cette technique interdite de l'école de la Grue est bien plus destructrice qu'un Kamehameha mais consomme directement la propre force vitale de son lanceur (reprise en Shin Kikōhō face à Cell 2e forme, Tome 31).",
    source: "Manga original (Tomes 11 & 31) · Anime DB ép. 99 · Daizenshuu 7 · SEG",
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
      "Dans le Tome 15 (chapitre 174) et l'épisode 138 de l'anime Dragon Ball, Yamcha présente sa création personnelle, le Sōkidan (繰気弾), une sphère de Ki qu'il téléguide librement par les gestes des doigts — réussissant même à toucher Shen (Kami-sama) grâce à un rebond souterrain. Classée en « Ki de type guidé » dans le Super Exciting Guide.",
    source:
      "Manga original (Tome 15, chap. 174) · Anime DB ép. 138 · Super Exciting Guide · Daizenshuu 7",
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
      "Dans le Tome 18 (chapitre 211) et l'épisode 20 de Dragon Ball Z, Maître Kaïo du Nord révèle avoir inventé le Kaioken (界王拳), qui multiplie brièvement force, vitesse et sens au prix d'une pression immense sur le corps, tout en avouant que même lui n'avait jamais réussi à le maîtriser parfaitement avant Goku.",
    source: "Manga original (Tome 18, chap. 211) · Anime DBZ ép. 20 · Daizenshuu 7",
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
      "Dans le Tome 18 (chapitre 212) et l'épisode 21 de Dragon Ball Z, Maître Kaïo explique que le Genki Dama (元気玉) rassemble une infime part d'énergie vitale (genki) offerte par les plantes, les animaux, les océans, les astres et les êtres vivants. Le Daizenshuu 7 et le Super Exciting Guide précisent que seul un cœur pur peut la rassembler sans danger.",
    source: "Manga original (Tome 18, chap. 212) · Anime DBZ ép. 21 · Daizenshuu 7 · SEG",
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
      "Dans le Tome 32 (chapitre 384) et l'épisode 162 de Dragon Ball Z, Vegeta Super Saiyan de niveau 2 concentre toute son énergie pendant de longues secondes et déclenche le Final Flash : Cell forme parfaite, trop confiant pour esquiver à temps, perd tout son bras droit et une partie du torse avant de se régénérer grâce aux cellules de Piccolo.",
    source: "Manga original (Tome 32, chap. 384) · Anime DBZ ép. 162 · Daizenshuu 7",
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
      "Dans le Tome 20 (chapitre 231) et l'épisode 31 de Dragon Ball Z, Vegeta déclenche son Canon Garric (ギャリック砲, Galick Hō) menaçant de réduire la Terre en poussière, forçant Goku à pousser son Kamehameha au Kaioken ×3 puis ×4 pour le repousser dans l'espace — un duel iconique analysé dans le Daizenshuu 2.",
    source: "Manga original (Tome 20, chap. 231) · Anime DBZ ép. 31 · Daizenshuu 2 & 7",
    href: "/wiki/techniques",
  },
  {
    id: "tech-masenko-meaning",
    category: "techniques",
    question: "Qui a enseigné le Masenko (魔閃光) à Son Gohan enfant ?",
    choices: ["Son Goku", "Piccolo", "Kamé Sennin", "Maître Kaïo"],
    correctIndex: 1,
    explanation:
      "Dans le Tome 19 (chapitre 223) et l'épisode 28 de Dragon Ball Z, Gohan déclenche le Masenko (魔閃光, litt. Éclair démoniaque) contre Nappa après la mort de Piccolo. Le Daizenshuu 7 confirme que cette technique appartient à la lignée démoniaque de Piccolo et fut transmise à Gohan pendant son année de survie.",
    source: "Manga original (Tome 19, chap. 223) · Anime DBZ ép. 28 · Daizenshuu 7",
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
      "Dans le Tome 39 (chapitre 469) et l'épisode 239 de Dragon Ball Z, Goku explique à Piccolo qu'il a appris la danse de la Fusion auprès de deux guerriers de la planète Métamol rencontrés dans l'Au-delà. Le Daizenshuu 7 et le Super Exciting Guide décrivent la symétrie parfaite et l'égalisation de Ki indispensables pour éviter une fusion ratée.",
    source: "Manga original (Tome 39, chap. 469) · Anime DBZ ép. 239 · Daizenshuu 7 · SEG",
    href: "/wiki/techniques",
  },
  {
    id: "tech-fusion-dance-duration",
    category: "techniques",
    question: "Quelle est la durée normale d'une fusion réussie par la danse Métamol ?",
    choices: ["5 minutes", "15 minutes", "30 minutes", "1 heure"],
    correctIndex: 2,
    explanation:
      "Dans le Tome 40 (chapitre 477) et l'épisode 248 de Dragon Ball Z, Goku précise que la fusion Métamol dure exactement 30 minutes, avec un délai de récupération d'une heure avant de pouvoir refusionner. Comme le confirme le Daizenshuu 7, une consommation extrême de Ki (tel le Super Saiyan 3 de Gotenks) réduit cette durée à 5 minutes.",
    source: "Manga original (Tome 40, chap. 477) · Anime DBZ ép. 248 · Daizenshuu 7",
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
      "Dans le Tome 10 (chapitre 119) et l'épisode 88 de l'anime Dragon Ball, Chaozu et Ten Shin Han stupéfient le public en lévitant grâce au Bukūjutsu (舞空術), technique alors propre à l'école de la Grue de Tsuru Sennin, avant que Goku, Piccolo et les autres combattants ne la maîtrisent à leur tour (documenté dans le Daizenshuu 7).",
    source: "Manga original (Tome 10, chap. 119) · Anime DB ép. 88 · Daizenshuu 7",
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
      "« Hakai » (破壊) signifie littéralement « Destruction ». Inaugurée par Beerus contre Zamasu dans Dragon Ball Super (anime ép. 59 ; manga DBS chap. 19), puis utilisée par Goku dans le manga (chap. 25) et apprise par Vegeta dans l'arc Granola, cette technique divine efface intégralement matière et âme de l'existence.",
    source: "Anime Dragon Ball Super ép. 59 · Manga DBS chap. 19 & 25 · Dossiers Techniques DBFR",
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
      "En japonais, « Migatte no Gokui » (身勝手の極意) désigne l'état où chaque partie du corps juge et réagit d'elle-même sans transiter par la pensée consciente — un principe déjà évoqué par Whis lors de l'entraînement de Goku et Vegeta (DBS ép. 18) avant l'éveil complet au Tournoi du Pouvoir (anime DBS ép. 110 & 129 ; manga DBS chap. 39).",
    source:
      "Anime Dragon Ball Super ép. 18, 110 & 129 · Manga DBS chap. 39 · Dossiers Techniques DBFR",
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
      "Gogeta concentre une sphère d'énergie irisée qui désintègre toute énergie maléfique : inaugurée pour purifier Janemba dans le film 12 Dragon Ball Z : Fusions (1995, documenté dans le Daizenshuu 6 : Movies & TV Specials), cette technique signature est reprise en majesté contre Broly dans Dragon Ball Super: Broly (2018).",
    source: "Film DBZ : Fusions (1995) · Daizenshuu 6 · Film Dragon Ball Super: Broly (2018)",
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
      "Dès le 21e Tenkaichi Budokai (Tome 4, chap. 46 ; anime DB ép. 24), Jackie Chun et Son Goku rivalisent de Zanzōken (残像拳, Poing de l'image rémanente), poussant même l'illusion jusqu'au triple Zanzōken. Le Daizenshuu 7 et le Super Exciting Guide la classent parmi les techniques de déplacement ultra-rapide.",
    source: "Manga original (Tome 4, chap. 46) · Anime DB ép. 24 · Daizenshuu 7 · SEG",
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
      "Dans le Tome 41 (chapitre 491) et l'épisode 259 de Dragon Ball Z, Gotenks Super Saiyan expulse des fantômes de Ki blancs à son effigie dans la Salle de l'Esprit et du Temps ; ils explosent au moindre contact — y compris quand deux fantômes se tapent dans la main par mégarde ! Recensée parmi les techniques spéciales du Daizenshuu 7.",
    source: "Manga original (Tome 41, chap. 491) · Anime DBZ ép. 259 · Daizenshuu 7",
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
      "Dans le Tome 1 (chapitre 8) et l'épisode 5 de l'anime Dragon Ball, Yamcha accueille Son Goku dans le désert avec le Rōgafūfūken (狼牙風風拳, Morsure du Loup), son enchaînement signature rapide qu'il perfectionnera ensuite en « Shin Rōgafūfūken » au 22e tournoi (Daizenshuu 7).",
    source: "Manga original (Tome 1, chap. 8) · Anime DB ép. 5 · Daizenshuu 7",
    href: "/wiki/techniques",
  },
  {
    id: "tech-dodonpa-master",
    category: "techniques",
    question: "Quel adversaire emploie le Dodonpa contre Son Goku pour la toute première fois ?",
    choices: ["Ten Shin Han", "Tao Pai Pai", "Commandant Blue", "Piccolo Daimaō"],
    correctIndex: 1,
    explanation:
      "Dans le Tome 8 (chapitre 86) et l'épisode 59 de l'anime Dragon Ball, Tao Pai Pai frappe Son Goku en plein cœur avec le Dodonpa (どどん波, rayon concentré signature de l'école de la Grue) ; seule la Dragon Ball à 4 étoiles glissée contre sa poitrine encaisse le choc et sauve la vie de Goku.",
    source: "Manga original (Tome 8, chap. 86) · Anime DB ép. 59 · Daizenshuu 7",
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
      "Dans le manga Dragon Ball Super (arc Moro, chapitres 60–61), Vegeta s'entraîne auprès de Maître Pybara sur la planète Yardrat et maîtrise la Partition forcée de l'Esprit (スピリットの強制分離), qui lui permet de dissocier toute énergie volée ou fusionnée par Moro pour la rendre aux planètes et êtres vivants pillés.",
    source: "Manga Dragon Ball Super (chapitres 60–61) · Dossiers Techniques DBFR",
    href: "/wiki/techniques",
  },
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
      "Dans le 30th Anniversary Super History Book (p. 129), Masako Nozawa rapporte verbatim les mots d'Akira Toriyama : « テープを聞いて一発で決めたんです。迷いもなくこの人だって » (« J'ai écouté la bande d'audition et j'ai décidé du premier coup, sans la moindre hésitation : c'est elle ! »). Elle confie avoir été comblée de bonheur en l'apprenant.",
    source: "30th Anniversary Super History Book, p. 129 — Interview Masako Nozawa",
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
      "Dans le 30th Anniversary Super History Book (p. 88), Akira Toriyama explique verbatim : « なるべく強くなさそうな、地味そうな奴が強いほうが面白い » (« C'est bien plus amusant quand quelqu'un qui n'a pas l'air fort et semble modeste se révèle surpuissant »), citant son amour des films de kung-fu où un vieil homme tout maigre est en fait un maître d'arts martiaux.",
    source: "30th Anniversary Super History Book, p. 88 — Interview Akira Toriyama",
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
      "Dans le 30th Anniversary Super History Book (p. 70), le 3e éditeur Fuyuto Takeda raconte que dès leurs présentations, Toriyama lui a lancé : « それは申し訳ないことしましたね… 今のシリーズが終わったら『DB』終わりにしようと思っているんです » (« Je suis désolé pour vous… je compte terminer Dragon Ball dès la fin de l'arc en cours »), laissant son nouvel éditeur sous le choc.",
    source: "30th Anniversary Super History Book, p. 70 — Interview Fuyuto Takeda",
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
      "Dans son manuel Akira Toriyama Hetappi Manga Kenkyūjo (p. 96, databook 92 vérifié sur le scan original), Toriyama écrit : « さて、ひとりひとりのキャラクターをもっとまんがの中で暴れやすいような人間に育てていきます。ふつうの人間ばっかのドラマじゃおもしろくないもんね » — illustrant comment l'exagération des expressions (« déformation ») rend un personnage inoubliable.",
    source: "Akira Toriyama Hetappi Manga Kenkyūjo, p. 96 (Databook 92)",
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
      "Dans le 30th Anniversary Super History Book (p. 38), Kazuhiko Torishima (1er éditeur de Dragon Ball) résume ainsi le secret de la série : « 『DB』最大の魅力は『誰にでもわかりやすい』ところ » (« Le plus grand charme de Dragon Ball, c'est qu'il est limpide pour tout le monde »), Goku condensant tout ce que les jeunes lecteurs aiment et rêvent de devenir.",
    source: "30th Anniversary Super History Book, p. 38 — Interview Kazuhiko Torishima",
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
      "Dans le 30th Anniversary Super History Book (p. 148), le producteur Toei Atsushi Kido explique : « 私が常に考える『DB』らしさとは『緊張感』です。どんな土壇場の状態でも、悟空は笑いますよね » — soulignant que c'est précisément la tension extrême des combats qui fait briller le sourire de Goku et les traits d'humour de Toriyama.",
    source: "30th Anniversary Super History Book, p. 148 — Interview Atsushi Kido",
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
      "Dans le 30th Anniversary Super History Book (p. 141), l'animateur légendaire Katsuyoshi Nakatsuru (qui a aussi conçu le design du Super Saiyan 4) confie : « 初めてレギュラーとしてテレビシリーズに関わったのが『ドラゴンボール』でした。僕はこの作品で育ててもらいました » (« Dragon Ball a été la première série TV sur laquelle j'ai travaillé régulièrement ; cette œuvre m'a formé »).",
    source: "30th Anniversary Super History Book, p. 141 — Interview Katsuyoshi Nakatsuru",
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
      "Dans le Super Exciting Guide et plusieurs entretiens d'archives (dont le Daizenshuu), Akira Toriyama a confié avec humour qu'il avait laissé la chevelure du Super Saiyan blanche sur les planches (blonde en couleur) pour épargner à son assistant des heures de remplissage à l'encre noire chaque semaine, tout en donnant un impact visuel immédiat.",
    source: "Super Exciting Guide · Interviews Akira Toriyama — Archives DBFR",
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
      "Dans le Daizenshuu 2 : Story Guide (1995) puis à nouveau lors de l'interview promotionnelle de Dragon Ball Super: Super Hero (2022), Akira Toriyama a cité Piccolo parmi ses personnages préférés, expliquant que son passé de démon repenti en protecteur le rendait particulièrement passionnant à faire évoluer face à la pureté constante de Goku.",
    source: "Daizenshuu 2 : Story Guide (1995) · Interview Super Hero (2022)",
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
      "Publiée par Shueisha entre juin 1995 et février 1996, la collection officielle des Daizenshuu (大全集) compte exactement 7 volumes principaux (Illustrations, Story Guide, TV Animation 1, World Guide, TV Animation 2, Movies & TV Specials, Grand Dictionnaire), complétés par 3 volumes suppléments (TV Animation 3 et Carddass Perfect Files 1 & 2).",
    source: "Collection Daizenshuu (Shueisha, 1995–1996) · Bibliothèque Databooks DBFR",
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
      "Publiée par Shueisha en 2013 à l'occasion de la sortie de Battle of Gods, l'édition révisée Chōzenshū (超全集) condense et actualise l'intégralité du savoir des Daizenshuu en 4 volumes massifs (Story & World Guide, Animation Guide 1, Animation Guide 2 et Super Encyclopedia).",
    source: "Collection Chōzenshū (Shueisha, 2013) · Bibliothèque Databooks DBFR",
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
      "Dans le Daizenshuu 2 : Story Guide et le 30th Anniversary Super History Book, Akira Toriyama et Kazuhiko Torishima rappellent que les débuts de Dragon Ball revisitent librement le roman chinois La Pérégrination vers l'Ouest (Saiyūki) : Son Goku (Sun Wukong), son bâton Nyoibō, son nuage Kinto'un, Oolong (Zhu Bajie) et Bulma en quête des 7 boules.",
    source: "Daizenshuu 2 : Story Guide · 30th Anniversary Super History Book · Mémorial Toriyama",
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
      "Dans le Tome 7 (chapitres 81–83) et les épisodes 55–57 de l'anime Dragon Ball, la poursuite contre le Général Blue mène Son Goku au Village Pingouin de Dr. Slump, où Arale Norimaki envoie valser le Général Blue d'un seul coup de tête et répare le Dragon Radar avec Senbei Norimaki.",
    source: "Manga original (Tome 7, chap. 81–83) · Anime DB ép. 55–57 · Daizenshuu 2",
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
      "Dans les entretiens officiels accompagnant Battle of Gods (dont le Battle of Gods Official Movie Guide et Chōzenshū), Akira Toriyama révèle avoir calqué le visage et les grandes oreilles de Beerus sur son propre chat Cornish Rex de 14 ans, qui avait miraculeusement survécu à une grave maladie au point que le vétérinaire le disait peut-être un peu démon.",
    source: "Battle of Gods Official Movie Guide · Interviews Akira Toriyama — Archives DBFR",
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
      "Le chapitre 1 (« Bulma et Son Goku ») a été publié au Japon dans le Weekly Shōnen Jump n°51 du 20 novembre 1984 (daté du 3 décembre 1984 en couverture), lançant plus de dix ans de prépublication hebdomadaire jusqu'en mai 1995 (chronologie officielle du Daizenshuu 7 et du 30th Anniversary Super History Book).",
    source: "Weekly Shōnen Jump n°51 (1984) · Daizenshuu 7 · 30th Anniversary Super History Book",
    href: "/wiki/toriyama",
  },
  {
    id: "univ-saiyan-etymology",
    category: "universe",
    question: "De quel mot japonais le nom « Saiyan » (Saiya-jin) est-il l'anagramme ?",
    choices: ["Sora (ciel)", "Yasai (légume)", "Hoshi (étoile)", "Chikara (force)"],
    correctIndex: 1,
    explanation:
      "Comme l'expliquent le Daizenshuu 7 et le Super Exciting Guide : Character Volume, « Saiya » est l'anagramme du japonais « Yasai » (野菜, légume). Tous les Saiyans purs portent ainsi des noms dérivés de légumes : Kakarot (carotte), Vegeta (vegetable), Raditz (radis), Nappa (chou chinois), Broly (brocoli), Bardock (bardane).",
    source: "Daizenshuu 7 · Super Exciting Guide : Character Volume · Lexique DBFR",
    href: "/wiki/characters",
  },
  {
    id: "univ-namek-etymology",
    category: "universe",
    question: "De quel mot japonais le nom « Namek » est-il dérivé ?",
    choices: ["Namekuji (limace)", "Nami (vague)", "Mori (forêt)", "Kame (tortue)"],
    correctIndex: 0,
    explanation:
      "Selon le Daizenshuu 7 et les interviews d'Akira Toriyama, « Namek » vient du mot japonais « Namekuji » (ナメクジ, limace), ce qui explique leurs antennes et les noms des Nameks (Slug, Dende de « dendenmushi » escargot, Nail de « snail »), tandis que le clan de Piccolo s'inspire des instruments de musique (Piccolo, Tambourine, Cymbal, Drum).",
    source: "Daizenshuu 7 · Super Exciting Guide · Lexique DBFR",
    href: "/wiki/characters",
  },
  {
    id: "univ-earth-dragon-balls-creator",
    category: "universe",
    question: "Qui a créé les Dragon Balls de la Terre à l'origine ?",
    choices: ["Dende", "Kami-sama (le Tout-Puissant)", "Maître Karin", "Mr. Popo"],
    correctIndex: 1,
    explanation:
      "Dans le Tome 14 (chap. 165) puis le Tome 33 (chap. 394 ; anime DBZ ép. 173), il est établi que Kami-sama (le fils de Katattsu venu de Namek) a façonné les Dragon Balls terrestres originales, liées à sa vie. Après sa fusion avec Piccolo, Goku recrute Dende qui les réactive et porte leur capacité à 2 ou 3 vœux selon les règles du Daizenshuu 4.",
    source: "Manga original (Tomes 14 & 33) · Anime DBZ ép. 173 · Daizenshuu 4 & 7",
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
      "Dans le Tome 8 (chap. 88) puis le Tome 13 (chap. 151 ; anime DB ép. 61 & 112), Maître Karin cultive les haricots Senzu au sommet de sa tour : un seul grain nourrit pour 10 jours et guérit instantanément les blessures physiques graves (mais ne soigne pas les maladies comme le virus cardiaque de Goku, comme le rappelle le Daizenshuu 7).",
    source: "Manga original (Tomes 8 & 13) · Anime DB ép. 61 · Daizenshuu 7",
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
      "Dans le Tome 14 (chapitre 162) et l'épisode 124 de l'anime Dragon Ball, Maître Karin révèle le secret du bâton magique Nyoibō : il ne s'allonge pas par hasard, il a été conçu pour relier le sommet de la Tour Karin au socle du Palais céleste de Kami-sama (confirmé dans le Daizenshuu 4 : World Guide).",
    source: "Manga original (Tome 14, chap. 162) · Anime DB ép. 124 · Daizenshuu 4",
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
      "Dans Dragon Ball Super (anime ép. 28 & 41 ; manga DBS chap. 5), Whis explique l'architecture du multivers : il existe 12 univers actuels regroupés en paires dont la somme vaut 13 (7+6, 1+12, etc.). Il révèle aussi plus tard qu'il y avait autrefois 18 univers avant que Zen'ō n'en efface 6 dans un accès de colère.",
    source: "Anime Dragon Ball Super ép. 28 & 41 · Manga DBS chap. 5",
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
      "Dans Dragon Ball Super (anime ép. 28 ; manga DBS chap. 5), Whis montre à Goku et Vegeta que les univers jumeaux partagent les mêmes planètes et espèces (dont la Terre et les Saiyans) et totalisent toujours 13 : l'Univers 7 de Beerus est donc le jumeau de l'Univers 6 de son frère Champa.",
    source: "Anime Dragon Ball Super ép. 28 · Manga DBS chap. 5",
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
      "Dans Dragon Ball Super (anime ép. 31 ; manga DBS chap. 7), Zuno révèle que les Super Dragon Balls de la taille d'une planète ont été créées en l'an 41 du calendrier divin par le Dieu Dragon Zalama, capable d'exaucer absolument n'importe quel vœu dans la langue des dieux.",
    source: "Anime Dragon Ball Super ép. 31 · Manga DBS chap. 7",
    href: "/wiki/dragons",
  },
  {
    id: "univ-capsule-corp-founder",
    category: "universe",
    question: "Qui a fondé la Capsule Corporation et inventé les capsules Hoi-Poi ?",
    choices: ["Bulma", "Le Dr. Brief", "Le Dr. Gero", "Le Roi de la Terre"],
    correctIndex: 1,
    explanation:
      "Dans le Tome 6 (chapitre 69) et l'épisode 43 de l'anime Dragon Ball, Goku rencontre le Dr. Brief, père de Bulma et fondateur de la Capsule Corporation, inventeur des capsules Hoi-Poi capables de stocker véhicules, maisons et vaisseaux spatiaux — un pilier technologique détaillé dans le Daizenshuu 4 : World Guide.",
    source: "Manga original (Tome 6, chap. 69) · Anime DB ép. 43 · Daizenshuu 4",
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
      "Dans le Tome 13 (chapitre 148) et l'épisode 116 de l'anime Dragon Ball, Piccolo Daimaō renverse le Roi de la Terre, un chien anthropomorphe au grand cœur nommé Roi Furry dans les guides (Daizenshuu 7), qui réapparaît ensuite face à Cell (Tome 33) en reconnaissant le petit garçon qui avait sauvé le monde.",
    source: "Manga original (Tomes 13 & 33) · Anime DB ép. 116 · Daizenshuu 7",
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
      "Évoqué dans l'anime Dragon Ball Z (ép. 20), le téléfilm spécial Bardock, les guides Daizenshuu 4 & 7 et Dragon Ball Super (arc Univers 6), le peuple Saiyan originaire de la planète Sadala s'est installé sur la planète Plant avant d'en prendre le contrôle et de la rebaptiser planète Vegeta en l'honneur de son roi.",
    source: "Anime DBZ ép. 20 · Daizenshuu 4 & 7 · Dragon Ball Super",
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
      "Dans le Tome 9 (chapitre 98) et l'épisode 69 de l'anime Dragon Ball, Kamé Sennin avoue à Goku et Krilin que la redoutable Mamie Voyante (Uranai Baba) est sa propre sœur aînée — et le Daizenshuu 7 précise qu'elle est âgée de plus de 500 ans.",
    source: "Manga original (Tome 9, chap. 98) · Anime DB ép. 69 · Daizenshuu 7",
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
      "Dans son Q&A officiel du Dragon Ball Full Color (Cell Arc Vol. 6, 2014), Akira Toriyama révèle les prénoms humains des jumeaux avant que le Dr. Gero ne les transforme en cyborgs : C-17 s'appelait Lapis et C-18 s'appelait Lazuli (clin d'œil à la pierre lapis-lazuli).",
    source: "Dragon Ball Full Color (Cell Arc Vol. 6, Q&A Akira Toriyama) · Archives DBFR",
    href: "/wiki/characters",
  },
  {
    id: "univ-mr-satan-real-name",
    category: "universe",
    question: "Quel est le véritable prénom de Mr. Satan révélé par Akira Toriyama ?",
    choices: ["Hercule", "Mark", "Victor", "Bruce"],
    correctIndex: 1,
    explanation:
      "Dans le Super Exciting Guide : Character Volume (2009), Akira Toriyama révèle que « Mr. Satan » est un pseudonyme de ring : son vrai nom est Mark (マーク, anagramme de « akuma », démon en japonais), en cohérence avec le prénom de sa fille Videl (anagramme de « devil »).",
    source: "Super Exciting Guide : Character Volume (2009) · Fiches personnages DBFR",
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
      "Introduit dès le Tome 17 (chapitre 195 ; anime DBZ ép. 1) sur l'œil de Raditz, le Scouter permet de localiser les cibles, de communiquer à distance et de chiffrer la force de combat. Le Daizenshuu 7 rappelle que son affichage explose dès que le Ki mesuré dépasse la capacité du modèle (comme lorsque Goku passe au Kaioken ou déploie 180 000 face à Ginyū).",
    source: "Manga original (Tome 17, chap. 195) · Anime DBZ ép. 1 · Daizenshuu 7",
    href: "/wiki/items",
  },
  {
    id: "sdg-top-winner",
    category: "superDaimaGt",
    question:
      "Qui reste le tout dernier combattant debout sur l'arène et remporte le Tournoi du Pouvoir ?",
    choices: ["Son Goku", "Freezer", "C-17", "Vegeta"],
    correctIndex: 2,
    explanation:
      "Dans l'épisode 131 de Dragon Ball Super (et le chapitre 42 du manga DBS), Son Goku et Freezer s'allient dans un dernier assaut pour entraîner Jiren hors de l'arène avec eux. C-17, resté seul survivant sur le ring, remporte le Tournoi du Pouvoir et formule auprès de Super Shenron le vœu désintéressé de restaurer tous les univers effacés — exactement l'épreuve morale voulue par Zen'ō et le Grand Prêtre.",
    source: "Anime Dragon Ball Super ép. 131 · Manga DBS chap. 42",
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
      "Révélé dès le film Battle of Gods puis confirmé dans l'anime Dragon Ball Super (ép. 14) et le Battle of Gods Official Movie Guide, Whis est l'Ange attitré de l'Univers 7 et le propre maître d'arts martiaux de Beerus, capable d'assommer le Dieu de la Destruction d'un seul coup sur la nuque lorsqu'il perd son sang-froid.",
    source: "Film Battle of Gods · Anime DBS ép. 14 · Battle of Gods Official Movie Guide",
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
      "Dans le film Dragon Ball Super: Super Hero (scénario et dialogues d'Akira Toriyama) et son adaptation manga (DBS chap. 99–100), Gohan croit Piccolo tué par Cell Max : sa colère déclenche l'éveil « Gohan Beast » (cheveux argentés hérissés et yeux rouges), lui permettant d'encaisser un coup sans broncher et d'achever Cell Max d'un Makankōsappō.",
    source: "Film Dragon Ball Super: Super Hero · Manga DBS chap. 99–100",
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
      "Dans Dragon Ball Super: Super Hero (et le manga DBS chap. 93 & 96), Piccolo demande à Shenron d'éveiller son potentiel latent comme le Grand Doyen l'avait fait sur Namek. En signe de respect envers son créateur, Shenron y ajoute « un petit quelque chose en plus », donnant naissance à la forme Orange Piccolo face à Gamma 2.",
    source: "Film Dragon Ball Super: Super Hero · Manga DBS chap. 93 & 96",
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
      "Dans Dragon Ball Super: Broly (écrit par Akira Toriyama), Broly confie à Cheelai et Lemo que cette fourrure verte est l'oreille de Ba, une bête géante de la planète Vampa avec qui il s'était lié d'amitié en s'entraînant, jusqu'à ce que Paragus tire sur la créature pour l'éloigner et forcer Broly à ne se consacrer qu'au combat.",
    source: "Film Dragon Ball Super: Broly (script Akira Toriyama)",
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
      "Dragon Ball Daima (épisodes 1 à 4, histoire et univers conçus par Akira Toriyama) révèle que le Royaume des Démons (Makai) est stratifié en trois mondes distincts (Troisième, Deuxième et Premier Monde Démoniaque), gouvernés par le Roi Gomah après la chute de Dabra dans l'arc Majin Buu.",
    source: "Anime Dragon Ball Daima (épisodes 1–4) · Sagas DBFR",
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
      "Dans Dragon Ball Daima (épisodes 7–12), le vieux Namek Neva explique avoir créé les trois Tamagami (Numéros 3, 2 et 1) afin de protéger les trois Dragon Balls du Royaume des Démons ; nul ne peut les réclamer sans vaincre leur gardien dans un duel loyal.",
    source: "Anime Dragon Ball Daima (épisodes 7–12) · Sagas DBFR",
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
      "Dans les épisodes 33 et 34 de Dragon Ball GT (documentés dans le Dragon Ball GT Perfect Files Vol. 1 & le Dragon Book GT), Goku, doté à nouveau de sa queue, contemple la Terre pleine depuis la planète Plant, devient un Singe Géant Doré (Golden Ōzaru) incontrôlable, puis retrouve sa raison grâce aux larmes de Pan pour condenser cette puissance en Super Saiyan 4.",
    source: "Anime Dragon Ball GT ép. 33–34 · Dragon Ball GT Perfect Files Vol. 1 · Dragon Book GT",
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
      "Dans l'arc final de Dragon Ball GT (épisodes 57 à 63, documentés dans le Dragon Ball GT Perfect Files Vol. 2), l'usage excessif des Dragon Balls engendre sept dragons maléfiques menés par Yi Shenron (1 étoile). Après avoir absorbé les six autres boules pour devenir Super Yi Shenron (Omega Shenron), il n'est vaincu que par le Genki Dama universel de Goku.",
    source: "Anime Dragon Ball GT ép. 57–63 · Dragon Ball GT Perfect Files Vol. 2",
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
      "Dans Dragon Ball Super (anime ép. 60–61 & manga DBS chap. 19–20), Zamasu, persuadé que les mortels ne font que répéter la violence et souiller la création divine, baptise son entreprise d'extermination « Ningen Zero Keikaku » (Plan Zéro Humain).",
    source: "Anime Dragon Ball Super ép. 60–61 · Manga DBS chap. 19–20",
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
